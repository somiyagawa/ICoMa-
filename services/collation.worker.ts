/// <reference lib="webworker" />
/**
 * Runs the collation engine off the main thread, so the page stays responsive on
 * large witnesses. Progress is throttled to ~10 messages per second. Cancellation is
 * done by the client terminating the worker.
 *
 * Two modes:
 *   run     the whole collation in this worker
 *   part    scan one slice of α (several workers in parallel); the first worker keeps
 *           its prepared witnesses and later receives `finish` with the merged matches
 *           to build the word alignments and statistics
 */
import { collate, findMatches, finishCollation, prepareCollation, type EngineConfig, type PreparedCollation } from './collationEngine';
import type { Match } from '../types';

type Message =
  | { type?: 'run'; id: number; textA: string; textB: string; config: EngineConfig; maxMatches?: number }
  | { type: 'part'; id: number; textA: string; textB: string; config: EngineConfig; maxMatches?: number; from: number; to: number; keep: boolean }
  | { type: 'finish'; id: number; config: EngineConfig; maxMatches?: number; matches: Match[]; found: number; mode: 'exhaustive' | 'indexed' };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let kept: PreparedCollation | null = null;

const progress = (id: number) => {
  let last = 0;
  return (fraction: number, phase: string) => {
    const now = Date.now();
    if (now - last < 100 && fraction < 1) return;
    last = now;
    ctx.postMessage({ id, type: 'progress', fraction, phase });
  };
};

ctx.onmessage = (e: MessageEvent<Message>) => {
  const msg = e.data;
  const { id } = msg;
  try {
    if (msg.type === 'part') {
      const prep = prepareCollation(msg.textA, msg.textB, msg.config, { onProgress: progress(id) });
      const part = findMatches(prep, msg.config, { maxMatches: msg.maxMatches, range: { from: msg.from, to: msg.to }, onProgress: progress(id) });
      kept = msg.keep ? prep : null;
      ctx.postMessage({ id, type: 'part-done', matches: part.matches, found: part.found, mode: part.mode });
    } else if (msg.type === 'finish') {
      if (!kept) throw new Error('No prepared collation to finish');
      const result = finishCollation(kept, msg.config, { matches: msg.matches, found: msg.found, mode: msg.mode }, { maxMatches: msg.maxMatches, onProgress: progress(id) });
      kept = null;
      ctx.postMessage({ id, type: 'done', result });
    } else {
      const result = collate(msg.textA, msg.textB, msg.config, { maxMatches: msg.maxMatches, onProgress: progress(id) });
      ctx.postMessage({ id, type: 'done', result });
    }
  } catch (err) {
    ctx.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
