// Do two builds of the engine give the same SIA results, and how long does each take? (3.11.1)
//
//   node compare.cjs <before.cjs> <after.cjs> [set,...] [--rounds N]
//
// Runs both bundles (made with `npx esbuild bench/sia/entry.ts --bundle --platform=node
// --format=cjs --outfile=…`) on the examples of the app and on the sets named (default: the
// local sets of gen_local.py that exist), with SIA's defaults and without the second pass and
// without learning. Prints one line per run and a summary: how many results are identical
// (matches with their scores, E-values, paths and the engine statistics) and the median times.
// Exit code 1 when any result differs.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const rounds = args.includes('--rounds') ? Number(args[args.indexOf('--rounds') + 1]) : 1;
const pos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--rounds');
const [before, after] = pos.slice(0, 2).map(p => require(path.resolve(p)));
const setDir = path.join(__dirname, 'sets');
const names = pos[2] ? pos[2].split(',') : ['z800', 'z3k', 'z20k', 'z100k'].filter(n => fs.existsSync(path.join(setDir, `${n}.json`)));

// the examples of the app, read from App.tsx
const app = fs.readFileSync(path.join(__dirname, '..', '..', 'App.tsx'), 'utf8');
const start = app.indexOf('const EXAMPLES = {');
const examples = new Function(`return ${app.slice(start + 'const EXAMPLES = '.length, app.indexOf('\n};', start) + 2)}`)();

const cases = Object.entries(examples).map(([k, v]) => ({ name: `ex-${k}`, a: v.a, b: v.b, small: true }));
for (const n of names) {
  const S = JSON.parse(fs.readFileSync(path.join(setDir, `${n}.json`), 'utf8'));
  cases.push({ name: n, a: S.a, b: S.b, small: S.a.length < 400_000 });
}
const variants = [
  ['default', {}],
  ['no-second-pass', { sia: { anchored: false } }],
  ['no-learning', { sia: { learn: false } }],
];
const cfg = { windowSize: 4, threshold: 0, algorithm: 'sia', scriptMode: 'auto' };
const run = (E, c, opts) => {
  const t0 = process.hrtime.bigint();
  const r = E.collate(c.a, c.b, cfg, opts);
  return { ms: Number(process.hrtime.bigint() - t0) / 1e6, out: JSON.stringify({ m: r.matches, s: r.stats?.engine?.sia ?? null }), n: r.matches.length };
};
const median = xs => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];
let same = 0,
  differ = 0;
const times = {};
for (const c of cases) {
  for (const [vn, opts] of variants) {
    if (!c.small && vn !== 'default') continue;
    const tb = [],
      ta = [];
    let ob, oa, n;
    for (let r = 0; r < rounds; r++) {
      const x = run(before, c, opts);
      const y = run(after, c, opts);
      tb.push(x.ms);
      ta.push(y.ms);
      ob = x.out;
      oa = y.out;
      n = y.n;
    }
    const ok = ob === oa;
    ok ? same++ : differ++;
    times[`${c.name}/${vn}`] = { before: median(tb), after: median(ta) };
    console.log(JSON.stringify({ case: c.name, variant: vn, matches: n, identical: ok, before_ms: Math.round(median(tb)), after_ms: Math.round(median(ta)) }));
  }
}
console.log(JSON.stringify({ identical: same, different: differ, rounds }));
process.exit(differ ? 1 : 0);
