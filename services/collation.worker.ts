/// <reference lib="webworker" />
/**
 * Runs the collation engine off the main thread, so the page stays responsive on
 * large witnesses. Progress is throttled to ~10 messages per second. Cancellation is
 * done by the client terminating the worker.
 */
import { collate, EngineConfig } from './collationEngine';

interface RunMessage {
  id: number;
  textA: string;
  textB: string;
  config: EngineConfig;
  maxMatches?: number;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (e: MessageEvent<RunMessage>) => {
  const { id, textA, textB, config, maxMatches } = e.data;
  let last = 0;
  try {
    const result = collate(textA, textB, config, {
      maxMatches,
      onProgress: (fraction, phase) => {
        const now = Date.now();
        if (now - last < 100 && fraction < 1) return;
        last = now;
        ctx.postMessage({ id, type: 'progress', fraction, phase });
      },
    });
    ctx.postMessage({ id, type: 'done', result });
  } catch (err) {
    ctx.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
