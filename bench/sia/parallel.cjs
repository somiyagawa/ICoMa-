// Does SIA shared among helper workers give the result of one worker, and how long would it take
// on several cores? (3.13.0)
//
//   npx esbuild bench/sia/parallel_entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/parallel.bundle.cjs
//   node bench/sia/parallel.cjs [set,...] [--estimate]
//
// Runs the examples of the app, the complete texts of public/examples and the sets named (default:
// the local sets of gen_local.py that exist) once in one worker and once with 1 to 6 simulated
// helpers (context and jobs cloned as a message would carry them, replies in a random order, and
// in one run in four, helpers that refuse jobs), with SIA's defaults and some variants, and says
// whether every result is identical (matches, scores, E-values, paths, word alignments, engine
// statistics). With --estimate it times every job of the complete texts on its own and simulates
// how the jobs would be shared out among 2, 3, 4 and 6 helpers, each on a core of its own (an
// estimate: it leaves out what cores share, such as memory bandwidth). Exit code 1 when any
// result differs.
const fs = require('fs');
const path = require('path');
const E = require(path.join(__dirname, 'parallel.bundle.cjs'));

const args = process.argv.slice(2);
const estimate = args.includes('--estimate');
const pos = args.filter(a => !a.startsWith('--'));
const root = path.join(__dirname, '..', '..');
const setDir = path.join(__dirname, 'sets');
const names = pos[0] ? pos[0].split(',') : ['z800', 'z3k', 'z20k', 'z100k'].filter(n => fs.existsSync(path.join(setDir, `${n}.json`)));

const app = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
const start = app.indexOf('const EXAMPLES = {');
const examples = new Function(`return ${app.slice(start + 'const EXAMPLES = '.length, app.indexOf('\n};', start) + 2)}`)();
const cases = Object.entries(examples).map(([k, v]) => ({ name: `ex-${k}`, a: v.a, b: v.b, small: true }));
const longIds = ['coptic_gospels', 'greek_gospels', 'english_bibles', 'coptic_psalter'];
for (const id of longIds) {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'public', 'examples', `${id}.json`), 'utf8'));
  cases.push({ name: id, a: d.a, b: d.b, small: false, long: true });
}
for (const n of names) {
  const S = JSON.parse(fs.readFileSync(path.join(setDir, `${n}.json`), 'utf8'));
  cases.push({ name: n, a: S.a, b: S.b, small: S.a.length < 400_000 });
}
const variants = [
  ['default', {}],
  ['no-second-pass', { sia: { anchored: false } }],
  ['no-learning', { sia: { learn: false } }],
  ['bigram-null', { sia: { nullModel: 'bigram' } }],
  ['no-merge', { sia: { maxMerge: 1 } }],
];
const cfg = { windowSize: 4, threshold: 0, algorithm: 'sia', scriptMode: 'auto' };
const key = r => JSON.stringify({ m: r.matches, a: r.alignments, s: r.stats?.engine?.sia ?? null });

(async () => {
  let same = 0,
    differ = 0,
    k = 0;
  for (const c of cases) {
    for (const [vn, opts] of variants) {
      if (vn !== 'default' && !c.small) continue;
      const want = key(E.collate(c.a, c.b, cfg, opts));
      const helpers = 1 + (k % 6);
      const failEvery = k % 4 === 3 ? 3 : 0;
      k++;
      const got = key(await E.collateHelpers(c.a, c.b, cfg, opts, helpers, k, failEvery));
      const ok = want === got;
      ok ? same++ : differ++;
      console.log(JSON.stringify({ case: c.name, variant: vn, helpers, refused: failEvery ? 'every third job' : 'none', identical: ok }));
    }
  }
  console.log(JSON.stringify({ identical: same, different: differ }));
  if (estimate) {
    for (const c of cases.filter(x => x.long)) {
      let t = performance.now();
      E.collate(c.a, c.b, cfg, {});
      const one = performance.now() - t;
      const { jobs, mainMs } = await E.traceJobs(c.a, c.b, cfg, {});
      jobs.sort((x, y) => x.t - y.t);
      // batches: the jobs handed out before the last of the previous batch was done
      const batches = [];
      for (const j of jobs) {
        const last = batches[batches.length - 1];
        if (!last || j.t > last.end) batches.push({ start: j.t, end: j.done, jobs: [j] });
        else {
          last.jobs.push(j);
          last.end = Math.max(last.end, j.done);
        }
      }
      const out = { case: c.name, one_worker_ms: Math.round(one), coordinating_ms: Math.round(mainMs), jobs: jobs.length, job_ms: Math.round(jobs.reduce((s, j) => s + j.dur, 0)) };
      for (const H of [2, 3, 4, 6]) {
        let total = 0,
          prevEnd = 0;
        for (const bt of batches) {
          total += bt.start - prevEnd; // the coordinating worker alone between batches
          const free = new Array(H).fill(0);
          let span = 0;
          for (const j of bt.jobs) {
            free.sort((x, y) => x - y);
            free[0] = Math.max(free[0], j.t - bt.start) + j.dur;
            span = Math.max(span, free[0]);
          }
          total += span;
          prevEnd = bt.end;
        }
        out[`est_${H}_helpers_ms`] = Math.round(total + mainMs - prevEnd);
      }
      console.log(JSON.stringify(out));
    }
  }
  process.exit(differ ? 1 : 0);
})();
