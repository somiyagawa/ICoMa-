// Finds sentences that take part in natural parallels between carriers (and between carriers and sources).
// in: JSON {lists: {name: [[words...], ...]}, pairs: [[nameX, nameY], ...]}; out: {name: [sentence indices to drop]}
const fs = require('fs'); const E = require(process.env.ENGINE || './engine.cjs');
const inp = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const build = (sents) => { const text = []; const sentOf = []; let tok = 0; sents.forEach((s, k) => { for (const w of s) { text.push(w); sentOf.push(k); } }); return { text: text.join(' '), sentOf }; };
const drop = {}; for (const n of Object.keys(inp.lists)) drop[n] = new Set();
for (const [x, y] of inp.pairs) {
  const X = build(inp.lists[x]), Y = build(inp.lists[y]);
  const runs = [
    E.collate(X.text, Y.text, { windowSize: 4, threshold: 0, algorithm: 'sia', scriptMode: 'auto' }, { sia: { eValue: 1 } }),
    E.collate(X.text, Y.text, { windowSize: 4, threshold: 80, algorithm: 'coptic-aware', scriptMode: 'auto' }, {}),
  ];
  for (const r of runs) for (const p of E.buildPassages(r.matches)) {
    for (let i = p.sStart; i < p.sEnd; i++) if (X.sentOf[i] !== undefined) drop[x].add(X.sentOf[i]);
    for (let j = p.tStart; j < p.tEnd; j++) if (Y.sentOf[j] !== undefined) drop[y].add(Y.sentOf[j]);
  }
  console.error(x, y, 'dropping so far', drop[x].size, drop[y].size);
}
const out = {}; for (const n of Object.keys(drop)) out[n] = [...drop[n]].sort((a, b) => a - b);
fs.writeFileSync(process.argv[3], JSON.stringify(out));
