/// <reference lib="webworker" />
/**
 * Runs the collation engine off the main thread, so the page stays responsive on
 * large witnesses. Progress is throttled to ~10 messages per second. Cancellation is
 * done by the client terminating the worker.
 *
 * Modes:
 *   run     the whole collation in this worker; for SIA, with `helpers` (ports to helper
 *           workers), the searches are shared out among them (`runSiaParallel`)
 *   helper  wait on `port` for the SIA context this worker builds (`siaContextData`), then
 *           run the jobs that arrive there
 *   part    scan one slice of α (several workers in parallel); the first worker keeps
 *           its prepared witnesses and later receives `finish` with the merged matches
 *           to build the word alignments and statistics
 */
import { collate, collateParallel, findMatches, finishCollation, prepareCollation, type EngineConfig, type PreparedCollation } from './collationEngine';
import { execSiaJob, siaContextFrom, type SiaContext, type SiaContextData, type SiaJob, type SiaJobResult, type SiaPool } from './sia';
import type { Match } from '../types';

type Message =
  | { type?: 'run'; id: number; textA: string; textB: string; config: EngineConfig; maxMatches?: number; helpers?: MessagePort[] }
  | { type: 'part'; id: number; textA: string; textB: string; config: EngineConfig; maxMatches?: number; from: number; to: number; keep: boolean }
  | { type: 'finish'; id: number; config: EngineConfig; maxMatches?: number; matches: Match[]; found: number; mode: 'exhaustive' | 'indexed' }
  | { type: 'helper'; id: number; port: MessagePort }
  | { type: 'helper-lost'; id: number; k: number };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let kept: PreparedCollation | null = null;
let pool: PortPool | null = null;

const progress = (id: number) => {
  let last = 0;
  return (fraction: number, phase: string) => {
    const now = Date.now();
    if (now - last < 100 && fraction < 1) return;
    last = now;
    ctx.postMessage({ id, type: 'progress', fraction, phase });
  };
};

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Helper workers reached through message ports. A job goes to a helper that is free (each
 * does one at a time, so none waits while another is idle); a helper that fails or is lost
 * has its job refused, and the driver does that job itself.
 */
class PortPool implements SiaPool {
  private idle: number[] = [];
  private alive: boolean[];
  private queue: { job: SiaJob; resolve: (r: SiaJobResult) => void; reject: (e: Error) => void }[] = [];
  private inflight = new Map<number, { k: number; resolve: (r: SiaJobResult) => void; reject: (e: Error) => void }>();
  private seq = 0;
  constructor(private ports: MessagePort[]) {
    this.alive = ports.map(() => true);
    ports.forEach((p, k) => {
      this.idle.push(k);
      p.onmessage = (ev: MessageEvent) => this.reply(k, ev.data);
      p.onmessageerror = () => this.lost(k);
    });
  }
  get size() {
    return this.alive.filter(Boolean).length;
  }
  /** The context goes first on every port: a helper reads its messages in order. */
  init(data: SiaContextData) {
    this.ports.forEach((p, k) => {
      if (!this.alive[k]) return;
      try {
        p.postMessage({ context: data });
      } catch {
        this.lost(k);
      }
    });
  }
  run(job: SiaJob): Promise<SiaJobResult> {
    return new Promise((resolve, reject) => {
      this.queue.push({ job, resolve, reject });
      this.pump();
    });
  }
  private pump() {
    while (this.idle.length && this.queue.length) {
      const k = this.idle.shift()!;
      const t = this.queue.shift()!;
      const jid = ++this.seq;
      this.inflight.set(jid, { k, resolve: t.resolve, reject: t.reject });
      try {
        this.ports[k].postMessage({ jid, job: t.job });
      } catch (err) {
        this.inflight.delete(jid);
        t.reject(new Error(messageOf(err)));
        this.lost(k);
      }
    }
    if (this.size === 0) for (const t of this.queue.splice(0)) t.reject(new Error('No helper workers left'));
  }
  private reply(k: number, data: { jid: number; res?: SiaJobResult; error?: string }) {
    const f = this.inflight.get(data.jid);
    if (!f) return;
    this.inflight.delete(data.jid);
    if (this.alive[k]) this.idle.push(k);
    if (data.error !== undefined || !data.res) f.reject(new Error(data.error || 'Helper failed'));
    else f.resolve(data.res);
    this.pump();
  }
  lost(k: number) {
    if (!this.alive[k]) return;
    this.alive[k] = false;
    this.idle = this.idle.filter(x => x !== k);
    this.inflight.forEach((f, jid) => {
      if (f.k !== k) return;
      this.inflight.delete(jid);
      f.reject(new Error('Helper worker lost'));
    });
    try {
      this.ports[k].close();
    } catch {
      /* already closed */
    }
    this.pump();
  }
  close() {
    this.ports.forEach(p => {
      try {
        p.close();
      } catch {
        /* already closed */
      }
    });
  }
}

/** A helper: the context the main worker sends first, then the jobs, in the order they come. */
function startHelper(msg: Extract<Message, { type: 'helper' }>) {
  let sctx: SiaContext | null = null;
  let failure = 'No context';
  const port = msg.port;
  port.onmessage = (ev: MessageEvent<{ context: SiaContextData } | { jid: number; job: SiaJob }>) => {
    const data = ev.data;
    if ('context' in data) {
      try {
        sctx = siaContextFrom(data.context);
      } catch (err) {
        sctx = null;
        failure = messageOf(err);
      }
      return;
    }
    const { jid, job } = data;
    if (!sctx) {
      port.postMessage({ jid, error: failure });
      return;
    }
    try {
      const res = execSiaJob(sctx, job);
      port.postMessage({ jid, res }, 'scores' in res ? [res.scores.buffer] : []);
    } catch (err) {
      port.postMessage({ jid, error: messageOf(err) });
    }
  };
}

ctx.onmessage = (e: MessageEvent<Message>) => {
  const msg = e.data;
  const { id } = msg;
  if (msg.type === 'helper') {
    startHelper(msg);
    return;
  }
  if (msg.type === 'helper-lost') {
    pool?.lost(msg.k);
    return;
  }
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
    } else if (msg.helpers && msg.helpers.length && msg.config.algorithm === 'sia') {
      const p = (pool = new PortPool(msg.helpers));
      collateParallel(msg.textA, msg.textB, msg.config, { maxMatches: msg.maxMatches, onProgress: progress(id) }, p)
        .then(result => ctx.postMessage({ id, type: 'done', result }))
        .catch(err => ctx.postMessage({ id, type: 'error', message: messageOf(err) }))
        .finally(() => {
          p.close();
          if (pool === p) pool = null;
        });
    } else {
      const result = collate(msg.textA, msg.textB, msg.config, { maxMatches: msg.maxMatches, onProgress: progress(id) });
      ctx.postMessage({ id, type: 'done', result });
    }
  } catch (err) {
    ctx.postMessage({ id, type: 'error', message: messageOf(err) });
  }
};
