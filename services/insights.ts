/**
 * Scholarly read-outs derived from a collation result.
 *
 * Every function here is linear or n·log n in the number of matches / tokens and
 * allocates typed arrays rather than per-token objects, so it stays cheap at the
 * engine's ceiling (100k tokens per witness, 30k kept matches).
 *
 * Terminology
 *   window match — one hit as the engine reports it (n-gram windows overlap, so a
 *                  20-token quotation with n = 4 yields 17 window matches);
 *   passage      — maximal run of overlapping window matches on the same diagonal
 *                  (β offset − α offset constant), i.e. one parallel stretch of text.
 */
import type { Match, Token } from '../types';

// ─────────────────────────────────────────────────────────────── passages ──

export interface Passage {
  id: number;
  sStart: number; // α token index (inclusive)
  sEnd: number; // α token index (exclusive)
  tStart: number; // β token index (inclusive)
  tEnd: number; // β token index (exclusive)
  maxSim: number;
  meanSim: number;
  windows: number; // number of window matches merged
  best: Match; // highest-similarity member — what gets selected on click
  /** Words the two spans share (multiset intersection of normalised forms). */
  shared?: number;
  /** Information carried by the shared words, Σ −log₂ p(w) — rare words weigh more. */
  bits?: number;
  bitsPerWord?: number;
  /** Few shared words, mostly frequent ones: possibly a common formula. */
  formulaic?: boolean;
  /** SIA: smallest E-value among the passage's alignments, and its best score in bits. */
  evalue?: number;
  score?: number;
}

const lenOf = (m: Match) => Math.max(1, m.length || 1);
const lenOfB = (m: Match) => Math.max(1, m.targetLength || m.length || 1);

/**
 * Merge window matches into passages. Two windows belong to one passage when they
 * overlap in α *and* in β: consecutive n-gram windows on a diagonal, and also the
 * fuzzy "neighbour" hits one or two tokens off the diagonal that approximate
 * matching produces for the same stretch of text. Sweep over α with a short list
 * of open passages: O(M log M + M·A), A = passages open at one α position.
 */
export function buildPassages(matches: readonly Match[]): Passage[] {
  if (matches.length === 0) return [];
  const order = matches.map((_, i) => i);
  order.sort((x, y) => matches[x].sourcePosition - matches[y].sourcePosition || matches[x].targetPosition - matches[y].targetPosition);

  type Open = Passage & { simSum: number; dead: boolean };
  const keepSig = (host: Open, e?: number, s?: number) => {
    if (e !== undefined && (host.evalue === undefined || e < host.evalue)) host.evalue = e;
    if (s !== undefined && (host.score === undefined || s > host.score)) host.score = s;
  };
  const all: Open[] = [];
  let active: Open[] = [];
  for (const k of order) {
    const m = matches[k];
    const L = lenOf(m);
    const s0 = m.sourcePosition,
      s1 = s0 + L,
      t0 = m.targetPosition,
      t1 = t0 + lenOfB(m);
    active = active.filter(p => !p.dead && p.sEnd > s0);
    let host: Open | null = null;
    for (const p of active) {
      if (p.tStart < t1 && t0 < p.tEnd) {
        if (!host) host = p;
        else {
          // this window bridges two open passages: fold the second into the first
          host.sStart = Math.min(host.sStart, p.sStart);
          host.sEnd = Math.max(host.sEnd, p.sEnd);
          host.tStart = Math.min(host.tStart, p.tStart);
          host.tEnd = Math.max(host.tEnd, p.tEnd);
          host.windows += p.windows;
          host.simSum += p.simSum;
          keepSig(host, p.evalue, p.score);
          if (p.maxSim > host.maxSim) {
            host.maxSim = p.maxSim;
            host.best = p.best;
          }
          p.dead = true;
        }
      }
    }
    if (host) {
      host.sEnd = Math.max(host.sEnd, s1);
      host.tStart = Math.min(host.tStart, t0);
      host.tEnd = Math.max(host.tEnd, t1);
      host.windows++;
      host.simSum += m.similarity;
      keepSig(host, m.evalue, m.score);
      if (m.similarity > host.maxSim) {
        host.maxSim = m.similarity;
        host.best = m;
      }
    } else {
      const p: Open = { id: 0, sStart: s0, sEnd: s1, tStart: t0, tEnd: t1, maxSim: m.similarity, meanSim: 0, windows: 1, best: m, simSum: m.similarity, dead: false, evalue: m.evalue, score: m.score };
      all.push(p);
      active.push(p);
    }
  }

  const out: Passage[] = [];
  for (const p of all) {
    if (p.dead) continue;
    const q: Passage = { id: 0, sStart: p.sStart, sEnd: p.sEnd, tStart: p.tStart, tEnd: p.tEnd, maxSim: p.maxSim, meanSim: p.simSum / p.windows, windows: p.windows, best: p.best };
    if (p.evalue !== undefined) q.evalue = p.evalue;
    if (p.score !== undefined) q.score = p.score;
    out.push(q);
  }
  out.sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart);
  out.forEach((p, i) => (p.id = i));
  return out;
}

// ────────────────────────────────────────────────────────── order / LIS ──

export interface DisplacedPassage {
  passage: Passage;
  /** Signed relative drift: β position share − α position share (−1 … 1). */
  drift: number;
}

export interface OrderAnalysis {
  passages: number;
  inOrder: number; // passages on the longest order-preserving chain
  inOrderTokens: number; // α tokens covered by that chain
  totalTokens: number; // α tokens covered by all passages (with multiplicity)
  /** Share of matched text (by α tokens) that keeps the same relative order in β. */
  orderShare: number;
  displaced: DisplacedPassage[]; // largest first
  /** Kendall-type concordance of passage order, −1 … 1 (sampled above 3k passages). */
  tau: number;
}

/** Fenwick tree over prefix maxima with arg-max tracking. */
class MaxFenwick {
  private val: Float64Array;
  private arg: Int32Array;
  constructor(private n: number) {
    this.val = new Float64Array(n + 1);
    this.arg = new Int32Array(n + 1).fill(-1);
  }
  update(i: number, v: number, a: number) {
    for (i++; i <= this.n; i += i & -i) {
      if (v > this.val[i]) {
        this.val[i] = v;
        this.arg[i] = a;
      }
    }
  }
  /** max over [0, i) */
  query(i: number): [number, number] {
    let best = 0,
      arg = -1;
    for (; i > 0; i -= i & -i) {
      if (this.val[i] > best) {
        best = this.val[i];
        arg = this.arg[i];
      }
    }
    return [best, arg];
  }
}

/**
 * Weighted longest increasing subsequence over passages (weight = α length):
 * the largest body of shared text whose sequence is the same in both witnesses.
 * Everything off that chain has been moved — a transposition.
 */
export function analyseOrder(passages: readonly Passage[], lenA: number, lenB: number): OrderAnalysis {
  const P = passages.length;
  const empty: OrderAnalysis = { passages: 0, inOrder: 0, inOrderTokens: 0, totalTokens: 0, orderShare: 1, displaced: [], tau: 1 };
  if (P === 0) return empty;

  // passages are sorted by sStart already; compress β starts
  const tSorted = Array.from(new Set(passages.map(p => p.tStart))).sort((a, b) => a - b);
  const rank = new Map<number, number>();
  tSorted.forEach((t, i) => rank.set(t, i));

  const fw = new MaxFenwick(tSorted.length);
  const score = new Float64Array(P);
  const parent = new Int32Array(P).fill(-1);
  let i = 0;
  while (i < P) {
    // passages sharing an α start must not chain onto each other
    let j = i;
    while (j < P && passages[j].sStart === passages[i].sStart) j++;
    for (let k = i; k < j; k++) {
      const [best, arg] = fw.query(rank.get(passages[k].tStart)!);
      score[k] = best + (passages[k].sEnd - passages[k].sStart);
      parent[k] = arg;
    }
    for (let k = i; k < j; k++) fw.update(rank.get(passages[k].tStart)!, score[k], k);
    i = j;
  }

  let end = 0;
  for (let k = 1; k < P; k++) if (score[k] > score[end]) end = k;
  const onChain = new Uint8Array(P);
  let inOrder = 0;
  for (let k = end; k >= 0; k = parent[k]) {
    onChain[k] = 1;
    inOrder++;
  }

  let totalTokens = 0,
    inOrderTokens = 0;
  const displaced: DisplacedPassage[] = [];
  for (let k = 0; k < P; k++) {
    const p = passages[k];
    const len = p.sEnd - p.sStart;
    totalTokens += len;
    if (onChain[k]) inOrderTokens += len;
    else displaced.push({ passage: p, drift: p.tStart / Math.max(1, lenB) - p.sStart / Math.max(1, lenA) });
  }
  displaced.sort((a, b) => b.passage.sEnd - b.passage.sStart - (a.passage.sEnd - a.passage.sStart) || b.passage.maxSim - a.passage.maxSim);

  // Kendall tau over passage starts (exact ≤ 3000 passages, otherwise a fixed stride sample)
  const stride = Math.max(1, Math.ceil(P / 3000));
  const sample: Passage[] = [];
  for (let k = 0; k < P; k += stride) sample.push(passages[k]);
  let conc = 0,
    disc = 0;
  for (let a = 0; a < sample.length; a++) {
    const pa = sample[a];
    for (let b = a + 1; b < sample.length; b++) {
      const pb = sample[b];
      const ds = pb.sStart - pa.sStart;
      const dt = pb.tStart - pa.tStart;
      if (ds === 0 || dt === 0) continue;
      if (ds > 0 === dt > 0) conc++;
      else disc++;
    }
  }
  const tau = conc + disc > 0 ? (conc - disc) / (conc + disc) : 1;

  return {
    passages: P,
    inOrder,
    inOrderTokens,
    totalTokens,
    orderShare: totalTokens > 0 ? inOrderTokens / totalTokens : 1,
    displaced,
    tau,
  };
}

// ───────────────────────────────────────────────────── unique material ──

export interface Span {
  start: number;
  end: number; // exclusive
}

export interface UniqueMaterial {
  uncoveredA: number; // tokens in α without any match
  uncoveredB: number;
  spansA: Span[]; // longest uncovered runs, longest first
  spansB: Span[];
}

function uncoveredRuns(len: number, mark: Uint8Array, minLen: number, keep: number): { total: number; spans: Span[] } {
  let total = 0;
  const spans: Span[] = [];
  let i = 0;
  while (i < len) {
    if (mark[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < len && !mark[j]) j++;
    total += j - i;
    if (j - i >= minLen) spans.push({ start: i, end: j });
    i = j;
  }
  spans.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  return { total, spans: spans.slice(0, keep) };
}

/** Material present in one witness only: the longest stretches no match touches. */
export function findUniqueMaterial(matches: readonly Match[], lenA: number, lenB: number, minLen = 3, keep = 25): UniqueMaterial {
  const a = new Uint8Array(lenA);
  const b = new Uint8Array(lenB);
  for (const m of matches) {
    const L = lenOf(m);
    a.fill(1, Math.max(0, m.sourcePosition), Math.min(lenA, m.sourcePosition + L));
    b.fill(1, Math.max(0, m.targetPosition), Math.min(lenB, m.targetPosition + lenOfB(m)));
  }
  const ra = uncoveredRuns(lenA, a, minLen, keep);
  const rb = uncoveredRuns(lenB, b, minLen, keep);
  return { uncoveredA: ra.total, uncoveredB: rb.total, spansA: ra.spans, spansB: rb.spans };
}

// ─────────────────────────────────────────────────── recurring formulae ──

export interface Formula {
  text: string; // α wording
  length: number; // tokens
  occurrencesA: number; // separate places in α (overlapping windows count once)
  occurrencesB: number; // separate places in β
  sitesA: number[]; // first token of each place in α
  sitesB: number[];
  positionsA: number[]; // every α window start (for matching a selection)
  positionsB: number[];
  example: Match; // a member match, for selection
}

/** Start of each run of positions closer than n tokens (i.e. overlapping windows). */
function sites(sorted: number[], n: number): number[] {
  const out: number[] = [];
  let last = -Infinity;
  for (const x of sorted) {
    if (x - last >= n) out.push(x);
    last = x;
  }
  return out;
}

const normPhrase = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Phrases that recur — matched more than once in at least one witness (formulae,
 * refrains, stock epithets). Overlapping windows of one long recurring phrase are
 * chained back into a single entry by following the (+1, +1) shift of all positions.
 */
export function findRecurringFormulae(matches: readonly Match[], tokensA: readonly Token[], keep = 40): Formula[] {
  if (matches.length === 0) return [];
  interface G {
    key: string;
    S: number[];
    T: number[];
    n: number;
    example: Match;
  }
  const groups = new Map<string, { S: Set<number>; T: Set<number>; n: number; example: Match }>();
  for (const m of matches) {
    const key = normPhrase(m.sourcePhrase);
    let g = groups.get(key);
    if (!g) {
      g = { S: new Set(), T: new Set(), n: lenOf(m), example: m };
      groups.set(key, g);
    }
    g.S.add(m.sourcePosition);
    g.T.add(m.targetPosition);
    if (m.similarity > g.example.similarity) g.example = m;
  }

  const recurring: G[] = [];
  for (const [key, g] of groups) {
    if (g.S.size + g.T.size < 3) continue; // a single α↔β pair is a parallel, not a formula
    const S = [...g.S].sort((a, b) => a - b);
    const T = [...g.T].sort((a, b) => a - b);
    // A fuzzy window also matches its neighbours one token over; those are one place, not a repetition.
    if (sites(S, g.n).length + sites(T, g.n).length < 3) continue;
    recurring.push({ key, S, T, n: g.n, example: g.example });
  }
  if (recurring.length === 0) return [];

  // Chain windows of one longer recurring phrase: same α places shifted by one token,
  // same number of β places (β offsets may wobble by a token under fuzzy matching).
  const sitesOf = (g: G) => ({ a: sites(g.S, g.n), b: sites(g.T, g.n) });
  const key = (S: number[], shift: number, nb: number) => S.map(x => x + shift).join(',') + '|' + nb;
  const byKey = new Map<string, G>();
  const info = new Map<G, { a: number[]; b: number[] }>();
  for (const g of recurring) {
    const si = sitesOf(g);
    info.set(g, si);
    byKey.set(key(g.S, 0, si.b.length), g);
  }

  const out: Formula[] = [];
  for (const g of recurring) {
    const si = info.get(g)!;
    if (byKey.has(key(g.S, -1, si.b.length))) continue; // continuation of a longer chain
    let extra = 0;
    let example = g.example;
    for (let next = byKey.get(key(g.S, 1, si.b.length)); next; next = byKey.get(key(g.S, extra + 1, si.b.length))) {
      extra++;
      if (next.example.similarity > example.similarity) example = next.example;
    }
    const length = g.n + extra;
    const s0 = g.S[0];
    const text = tokensA
      .slice(s0, Math.min(tokensA.length, s0 + length))
      .map(t => t.text)
      .join(' ');
    out.push({
      text,
      length,
      occurrencesA: si.a.length,
      occurrencesB: si.b.length,
      sitesA: si.a,
      sitesB: si.b,
      positionsA: g.S,
      positionsB: g.T,
      example,
    });
  }
  out.sort((a, b) => b.occurrencesA + b.occurrencesB - (a.occurrencesA + a.occurrencesB) || b.length - a.length);
  return out.slice(0, keep);
}

// ───────────────────────────────────────────────────────────── summary ──

export interface CollationInsights {
  passages: Passage[];
  order: OrderAnalysis;
  unique: UniqueMaterial;
  formulae: Formula[];
  longest: Passage | null;
  verbatimShare: number; // share of passages whose best window ≥ 95 %
  /** Mean information of a word in the two texts (bits), the yardstick for bitsPerWord. */
  entropy: number;
  elapsedMs: number;
}

/**
 * Significance of each passage as the self-information of the words its two spans
 * share: Σ −log₂ p(w), with p estimated from both texts (add-½ smoothing). A long run
 * of common words carries less evidence of dependence than a few rare ones, which is
 * how formulae are told apart from borrowings. O(total passage length).
 */
export function scorePassages(passages: Passage[], tokensA: readonly Token[], tokensB: readonly Token[]): number {
  const ids = new Map<string, number>();
  const idOf = (tk: Token) => {
    const k = tk.normalized ?? tk.text.toLowerCase();
    let v = ids.get(k);
    if (v === undefined) ids.set(k, (v = ids.size));
    return v;
  };
  const a = Int32Array.from(tokensA, idOf);
  const b = Int32Array.from(tokensB, idOf);
  const freq = new Float64Array(ids.size);
  for (const x of a) freq[x]++;
  for (const x of b) freq[x]++;
  const N = a.length + b.length;
  const denom = N + 0.5 * ids.size;
  const info = new Float64Array(ids.size);
  let entropy = 0;
  for (let w = 0; w < ids.size; w++) {
    info[w] = -Math.log2((freq[w] + 0.5) / denom);
    entropy += (freq[w] / Math.max(1, N)) * info[w];
  }
  const counts = new Map<number, number>();
  for (const p of passages) {
    counts.clear();
    for (let i = p.sStart; i < p.sEnd && i < a.length; i++) counts.set(a[i], (counts.get(a[i]) ?? 0) + 1);
    let shared = 0,
      bits = 0;
    for (let j = p.tStart; j < p.tEnd && j < b.length; j++) {
      const c = counts.get(b[j]);
      if (c) {
        counts.set(b[j], c - 1);
        shared++;
        bits += info[b[j]];
      }
    }
    p.shared = shared;
    p.bits = bits;
    p.bitsPerWord = shared ? bits / shared : 0;
    p.formulaic = shared > 0 && shared < 8 && p.bitsPerWord < 0.8 * entropy;
  }
  return entropy;
}

export function computeInsights(matches: readonly Match[], tokensA: readonly Token[], tokensB: readonly Token[]): CollationInsights {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const passages = buildPassages(matches);
  const entropy = scorePassages(passages, tokensA, tokensB);
  const order = analyseOrder(passages, tokensA.length, tokensB.length);
  const unique = findUniqueMaterial(matches, tokensA.length, tokensB.length);
  const formulae = findRecurringFormulae(matches, tokensA);
  let longest: Passage | null = null;
  let verbatim = 0;
  for (const p of passages) {
    if (!longest || p.sEnd - p.sStart > longest.sEnd - longest.sStart) longest = p;
    if (p.maxSim >= 95) verbatim++;
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    passages,
    order,
    unique,
    formulae,
    longest,
    verbatimShare: passages.length ? verbatim / passages.length : 0,
    entropy,
    elapsedMs: t1 - t0,
  };
}

/** Text of a token range, for previews (capped so huge spans stay cheap). */
export function spanText(tokens: readonly Token[], start: number, end: number, cap = 40): string {
  const stop = Math.min(end, start + cap, tokens.length);
  const words: string[] = [];
  for (let i = Math.max(0, start); i < stop; i++) words.push(tokens[i].text);
  return words.join(' ') + (end > stop ? ' …' : '');
}
