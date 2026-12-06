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
import { AnalysisResult } from '../types';
import { collate, EngineConfig } from './collationEngine';

export interface CollationProgress {
  fraction: number;
  phase: string;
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

let seq = 0;

export function runCollation(textA: string, textB: string, config: EngineConfig, opts: RunOptions = {}): Promise<AnalysisResult> {
  if (opts.signal?.aborted) return Promise.reject(new CollationAbortedError());

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./collation.worker.ts', import.meta.url), { type: 'module' });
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
