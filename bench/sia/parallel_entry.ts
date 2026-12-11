// SIA shared among helper workers, simulated in one process (3.13.0): `parallel.cjs` checks that it
// gives the result of one worker, and estimates the time on several cores.
//
//   npx esbuild bench/sia/parallel_entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/parallel.bundle.cjs
import { collate, collateParallel } from '../../services/collationEngine';
import { execSiaJob, siaContextFrom, type SiaContext, type SiaContextData, type SiaJob, type SiaJobResult, type SiaPool } from '../../services/sia';

export { collate };

/**
 * The comparison with `helpers` simulated helpers: each gets the context and every job as a
 * structured clone (as a message to a worker would carry them), replies come back in a random
 * order, and with `failEvery` > 0 every so many jobs are refused (the driver must do those itself).
 */
export async function collateHelpers(a: string, b: string, cfg: any, opts: any, helpers: number, seed = 1, failEvery = 0) {
  let ctxs: SiaContext[] = [];
  let next = 0;
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pool: SiaPool = {
    size: helpers,
    init(data: SiaContextData) {
      ctxs = Array.from({ length: helpers }, () => siaContextFrom(structuredClone(data)));
    },
    run(job: SiaJob) {
      const n = next++;
      return new Promise<SiaJobResult>((resolve, reject) =>
        setTimeout(() => {
          if (failEvery > 0 && n % failEvery === failEvery - 1) return reject(new Error('helper lost'));
          try {
            resolve(structuredClone(execSiaJob(ctxs[n % helpers], structuredClone(job))));
          } catch (e) {
            reject(e);
          }
        }, Math.floor(rnd() * 3))
      );
    },
  };
  return collateParallel(a, b, cfg, opts, pool);
}

/**
 * The jobs of a comparison, each run alone (as on a helper of its own) and timed: what the driver
 * hands out when, and how long each takes; `mainMs` is the time of the worker that coordinates.
 */
export async function traceJobs(a: string, b: string, cfg: any, opts: any) {
  let ctx: SiaContext | null = null;
  const jobs: { kind: string; t: number; dur: number; done: number }[] = [];
  const t0 = performance.now();
  let paused = 0;
  const now = () => performance.now() - t0 - paused;
  const pool: SiaPool = {
    size: 4,
    init(data) {
      const t = performance.now();
      ctx = siaContextFrom(structuredClone(data));
      paused += performance.now() - t;
    },
    run(job: SiaJob) {
      const t = now();
      return new Promise<SiaJobResult>((resolve, reject) =>
        setTimeout(() => {
          const s0 = performance.now();
          try {
            const res = structuredClone(execSiaJob(ctx!, structuredClone(job)));
            const dur = performance.now() - s0;
            paused += dur;
            jobs.push({ kind: job.kind, t, dur, done: now() });
            resolve(res);
          } catch (e) {
            reject(e);
          }
        }, 0)
      );
    },
  };
  await collateParallel(a, b, cfg, opts, pool);
  return { jobs, mainMs: now() };
}
