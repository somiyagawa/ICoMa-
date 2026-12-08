// Usage: node run.cjs <engine.cjs> <set,...> <algo,...> <window,...> <threshold,...> [extra JSON opts]
const fs = require('fs');
const E = require(require('path').resolve(process.argv[2]));
const sets = process.argv[3].split(',');
const algos = process.argv[4].split(',');
const wins = process.argv[5].split(',').map(Number);
const thrs = process.argv[6].split(',').map(Number);
const extra = process.argv[7] ? JSON.parse(process.argv[7]) : {};

function overlap(a0, a1, b0, b1) { return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)); }

function scoreSynthetic(S, P) {
  const G = S.gold;
  const det = new Uint8Array(G.length);
  let tp = 0;
  // α/β token coverage of gold through detecting passages
  const covA = new Uint8Array(S.nA), covB = new Uint8Array(S.nB), anyA = new Uint8Array(S.nA), anyB = new Uint8Array(S.nB);
  for (const p of P) {
    let ok = false;
    for (let g = 0; g < G.length; g++) {
      const ga = G[g].a, gb = G[g].b;
      if (overlap(p.sStart, p.sEnd, ga[0], ga[1]) > 0 && overlap(p.tStart, p.tEnd, gb[0], gb[1]) > 0) {
        ok = true; det[g] = 1;
        for (let i = Math.max(p.sStart, ga[0]); i < Math.min(p.sEnd, ga[1]); i++) covA[i] = 1;
        for (let j = Math.max(p.tStart, gb[0]); j < Math.min(p.tEnd, gb[1]); j++) covB[j] = 1;
      }
    }
    if (ok) tp++;
    for (let i = p.sStart; i < p.sEnd && i < S.nA; i++) anyA[i] = 1;
    for (let j = p.tStart; j < p.tEnd && j < S.nB; j++) anyB[j] = 1;
  }
  const sum = a => a.reduce((x, y) => x + y, 0);
  const goldA = G.reduce((s, g) => s + g.a[1] - g.a[0], 0), goldB = G.reduce((s, g) => s + g.b[1] - g.b[0], 0);
  const R = sum(det) / G.length, Pr = P.length ? tp / P.length : 0;
  const tR = (sum(covA) / goldA + sum(covB) / goldB) / 2;
  const tP = ((sum(anyA) ? sum(covA) / sum(anyA) : 0) + (sum(anyB) ? sum(covB) / sum(anyB) : 0)) / 2;
  return { R: +R.toFixed(3), P: +Pr.toFixed(3), F1: +(R + Pr ? (2 * R * Pr) / (R + Pr) : 0).toFixed(3), tR: +tR.toFixed(3), tP: +tP.toFixed(3), tF1: +(tR + tP ? (2 * tR * tP) / (tR + tP) : 0).toFixed(3), passages: P.length };
}

function scoreVerses(S, P) {
  const vA = S.verseA, vB = S.verseB;
  const okA = new Uint8Array(S.nA), okB = new Uint8Array(S.nB);
  let cA = 0, cB = 0, nA = 0, nB = 0;
  for (const p of P) {
    const setB = new Set(), setA = new Set();
    for (let j = p.tStart; j < p.tEnd && j < S.nB; j++) if (vB[j]) setB.add(vB[j]);
    for (let i = p.sStart; i < p.sEnd && i < S.nA; i++) if (vA[i]) setA.add(vA[i]);
    for (let i = p.sStart; i < p.sEnd && i < S.nA; i++) { nA++; if (vA[i] && setB.has(vA[i])) { cA++; okA[i] = 1; } }
    for (let j = p.tStart; j < p.tEnd && j < S.nB; j++) { nB++; if (vB[j] && setA.has(vB[j])) { cB++; okB[j] = 1; } }
  }
  const tot = (v) => v.filter(x => x).length;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const R = (sum(okA) / tot(vA) + sum(okB) / tot(vB)) / 2;
  const Pr = ((nA ? cA / nA : 0) + (nB ? cB / nB : 0)) / 2;
  return { R: +R.toFixed(3), P: +Pr.toFixed(3), F1: +(R + Pr ? (2 * R * Pr) / (R + Pr) : 0).toFixed(3), passages: P.length };
}

for (const name of sets) {
  const S = JSON.parse(fs.readFileSync(require("path").join(__dirname, "sets", `${name}.json`), 'utf8'));
  for (const algo of algos)
    for (const w of wins)
      for (const t of thrs) {
        const t0 = Date.now();
        const cfg = { windowSize: w, threshold: t, algorithm: algo, scriptMode: 'auto', ...(extra.cfg || {}) };
        const r = E.collate(S.a, S.b, cfg, extra.opts || {});
        const ms = Date.now() - t0;
        const P = E.buildPassages(r.matches);
        const sc = S.kind === 'synthetic' ? scoreSynthetic(S, P) : scoreVerses(S, P);
        console.log(JSON.stringify({ set: name, algo, w, t, ms, matches: r.matches.length, ...sc }));
      }
}
