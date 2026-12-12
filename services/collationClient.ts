/**
 * Main-thread client for the collation worker.
 *
 *   const result = await runCollation(a, b, config, { onProgress, signal });
 *
 * - Runs in a Web Worker (the UI never freezes, even on book-length witnesses).
 * - `signal.abort()` terminates the worker immediately (real cancellation, not a flag).
 * - Falls back to the main thread when workers are unavailable (e.g. some embedded
 *   webviews), yielding once first so the progress UI can paint.
 */
import type { AnalysisResult, Match } from '../types';
import { collate, mergeMatches, DEFAULT_MAX_MATCHES, type EngineConfig } from './collationEngine';

export interface CollationProgress {
  fraction: number;
  phase: string;
  /** Workers scanning α in parallel (1 = a single worker). */
  workers?: number;
}

export interface RunOptions {
  onProgress?: (p: CollationProgress) => void;
  signal?: AbortSignal;
  maxMatches?: number;
}

export class CollationAbortedError extends Error {
  constructor() {
    super('Collation was cancelled');
    this.name = 'AbortError';
  }
}

/**
 * Why a collation failed, as far as the message tells (3.13.2): the reader is told what to do
 * instead of being shown the engine's message alone.
 *
 *   memory  — the browser ran out of memory or of array/string length (very long texts)
 *   load    — a part of the program could not be loaded (after an update, offline): reload
 *   network — something to download (the ONNX model) could not be fetched
 *   generic — anything else
 */
export type RunErrorKind = 'memory' | 'load' | 'network' | 'generic';

export function classifyRunError(message: string): RunErrorKind {
  const m = message || '';
  if (/out of memory|allocation failed|invalid (typed )?array length|invalid string length|maximum call stack|too much recursion|array buffer allocation/i.test(m)) return 'memory';
  if (/dynamically imported module|importing a module script|failed to load module script|loading chunk|collation worker failed|worker script/i.test(m)) return 'load';
  if (/failed to fetch|networkerror|network error|load failed|err_internet|err_network|http (4|5)\d\d/i.test(m)) return 'network';
  return 'generic';
}

let seq = 0;

const makeWorker = () => new Worker(new URL('./collation.worker.ts', import.meta.url), { type: 'module' });

/**
 * How many workers to split α across. Each worker tokenises both texts and scans a
 * slice of α against all of β (results are identical to one worker); the split pays
 * off once α has some tens of thousands of words.
 */
export function parallelWorkers(textA: string, textB: string, config: EngineConfig): number {
  if (config.algorithm === 'smith-waterman' || config.algorithm === 'onnx-semantic' || config.algorithm === 'sia') return 1;
  if (textA.length + textB.length < 150_000) return 1;
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const bySize = Math.max(1, Math.floor(textA.length / 50_000)); // ≥ ~8k words of α per worker
  return Math.max(1, Math.min(cores - 1, 8, bySize));
}

/** SIA below this size (both texts, in characters) is quick in one worker; helpers would only add their start-up. */
export const SIA_HELPERS_MIN_CHARS = 30_000;
const SIA_HELPERS_MAX = 6;

/**
 * SIA: how many helper workers share the searches of one comparison (0: the whole comparison
 * runs in one worker). The worker that runs the comparison sends each helper its context (the
 * texts as classes, neighbours and sides) and hands out searches — null replicates, parts of the
 * search of α against β — as helpers become free; the result is the same. One core is left for
 * the page and the worker that coordinates them.
 */
export function siaHelpers(textA: string, textB: string, config: EngineConfig): number {
  if (config.algorithm !== 'sia') return 0;
  if (textA.length + textB.length < SIA_HELPERS_MIN_CHARS) return 0;
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  return cores >= 4 ? Math.min(SIA_HELPERS_MAX, cores - 1) : 0;
}

export function runCollation(textA: string, textB: string, config: EngineConfig, opts: RunOptions = {}): Promise<AnalysisResult> {
  if (opts.signal?.aborted) return Promise.reject(new CollationAbortedError());

  const H = siaHelpers(textA, textB, config);
  if (H > 0 && typeof MessageChannel !== 'undefined') {
    const ws: Worker[] = [];
    try {
      for (let k = 0; k <= H; k++) ws.push(makeWorker());
    } catch {
      ws.forEach(w => w.terminate());
      ws.length = 0;
    }
    if (ws.length === H + 1) return runWithHelpers(ws[0], ws.slice(1), textA, textB, config, opts);
  }

  const W = parallelWorkers(textA, textB, config);
  if (W > 1) {
    const pool: Worker[] = [];
    try {
      for (let k = 0; k < W; k++) pool.push(makeWorker());
    } catch {
      pool.forEach(w => w.terminate());
      pool.length = 0;
    }
    if (pool.length === W) return runParallel(pool, textA, textB, config, opts);
  }

  let worker: Worker | null = null;
  try {
    worker = makeWorker();
  } catch {
    worker = null;
  }

  if (!worker) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          resolve(
            collate(textA, textB, config, {
              maxMatches: opts.maxMatches,
              onProgress: (fraction, phase) => opts.onProgress?.({ fraction, phase }),
              shouldCancel: () => !!opts.signal?.aborted,
            }) as AnalysisResult
          );
        } catch (e) {
          reject(opts.signal?.aborted ? new CollationAbortedError() : e);
        }
      }, 30);
    });
  }

  const id = ++seq;
  const w = worker;
  return new Promise<AnalysisResult>((resolve, reject) => {
    const cleanup = () => {
      opts.signal?.removeEventListener('abort', onAbort);
      w.terminate();
    };
    const onAbort = () => {
      cleanup();
      reject(new CollationAbortedError());
    };
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    w.onmessage = (e: MessageEvent) => {
      const msg = e.data;
      if (msg.id !== id) return;
      if (msg.type === 'progress') opts.onProgress?.({ fraction: msg.fraction, phase: msg.phase });
      else if (msg.type === 'done') {
        cleanup();
        resolve(msg.result as AnalysisResult);
      } else if (msg.type === 'error') {
        cleanup();
        reject(new Error(msg.message));
      }
    };
    w.onerror = e => {
      cleanup();
      reject(new Error(e.message || 'Collation worker failed'));
    };
    w.postMessage({ id, textA, textB, config, maxMatches: opts.maxMatches });
  });
}

/**
 * SIA with helper workers: the first worker runs the comparison and hands searches to the
 * helpers through message ports (a helper that fails is replaced by the first worker itself).
 */
function runWithHelpers(main: Worker, helpers: Worker[], textA: string, textB: string, config: EngineConfig, opts: RunOptions): Promise<AnalysisResult> {
  const id = ++seq;
  const H = helpers.length;
  return new Promise<AnalysisResult>((resolve, reject) => {
    let settled = false;
    const stopAll = () => {
      main.terminate();
      helpers.forEach(w => w.terminate());
    };
    const finish = () => {
      settled = true;
      opts.signal?.removeEventListener('abort', onAbort);
      stopAll();
    };
    const fail = (err: Error) => {
      if (settled) return;
      finish();
      reject(err);
    };
    const onAbort = () => fail(new CollationAbortedError());
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    const channels = helpers.map(() => new MessageChannel());
    helpers.forEach((h, k) => {
      h.onerror = e => {
        e.preventDefault();
        h.terminate();
        if (!settled) main.postMessage({ id, type: 'helper-lost', k });
      };
      h.postMessage({ id, type: 'helper', port: channels[k].port2 }, [channels[k].port2]);
    });
    main.onmessage = (e: MessageEvent) => {
      const msg = e.data;
      if (msg.id !== id || settled) return;
      if (msg.type === 'progress') opts.onProgress?.({ fraction: msg.fraction, phase: msg.phase, workers: H });
      else if (msg.type === 'done') {
        finish();
        const result = msg.result as AnalysisResult;
        if (result.stats?.engine) result.stats.engine.workers = H;
        resolve(result);
      } else if (msg.type === 'error') fail(new Error(msg.message));
    };
    main.onerror = e => fail(new Error(e.message || 'Collation worker failed'));
    const ports = channels.map(c => c.port1);
    main.postMessage({ id, textA, textB, config, maxMatches: opts.maxMatches, helpers: ports }, ports);
  });
}

/** Split α across several workers, merge their matches, let the first one finish. */
function runParallel(pool: Worker[], textA: string, textB: string, config: EngineConfig, opts: RunOptions): Promise<AnalysisResult> {
  const id = ++seq;
  const W = pool.length;
  const budget = opts.maxMatches ?? DEFAULT_MAX_MATCHES;
  return new Promise<AnalysisResult>((resolve, reject) => {
    const fractions = new Array(W).fill(0);
    const parts: (Match[] | null)[] = new Array(W).fill(null);
    let found = 0;
    let mode: 'exhaustive' | 'indexed' = 'indexed';
    let remaining = W;
    let finishing = false;
    let settled = false;
    const stopAll = () => pool.forEach(w => w.terminate());
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      opts.signal?.removeEventListener('abort', onAbort);
      stopAll();
      reject(err);
    };
    const onAbort = () => fail(new CollationAbortedError());
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    pool.forEach((w, k) => {
      w.onerror = e => fail(new Error(e.message || 'Collation worker failed'));
      w.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg.id !== id || settled) return;
        if (msg.type === 'progress') {
          if (finishing) opts.onProgress?.({ fraction: msg.fraction, phase: msg.phase, workers: W });
          else {
            fractions[k] = Math.min(0.9, msg.fraction);
            const mean = fractions.reduce((a, b) => a + b, 0) / W;
            opts.onProgress?.({ fraction: mean, phase: msg.phase, workers: W });
          }
        } else if (msg.type === 'part-done') {
          parts[k] = msg.matches as Match[];
          found += msg.found;
          mode = msg.mode;
          fractions[k] = 0.9;
          if (k > 0) w.terminate();
          if (--remaining === 0) {
            finishing = true;
            opts.onProgress?.({ fraction: 0.91, phase: 'Merging', workers: W });
            const merged = mergeMatches(parts as Match[][], budget);
            pool[0].postMessage({ id, type: 'finish', config, maxMatches: opts.maxMatches, matches: merged, found, mode });
          }
        } else if (msg.type === 'done') {
          settled = true;
          opts.signal?.removeEventListener('abort', onAbort);
          stopAll();
          const result = msg.result as AnalysisResult;
          if (result.stats?.engine) result.stats.engine.workers = W;
          resolve(result);
        } else if (msg.type === 'error') fail(new Error(msg.message));
      };
      w.postMessage({ id, type: 'part', textA, textB, config, maxMatches: opts.maxMatches, from: k / W, to: (k + 1) / W, keep: k === 0 });
    });
  });
}
