/**
 * SIA — Significance-tested, Information-weighted Alignment.
 *
 * (Sia, the Egyptian personification of perception, of the triad Hu–Sia–Heka.)
 *
 * A collation algorithm for text reuse in historical languages. Instead of comparing
 * fixed n-word windows, it aligns variable-length stretches of the two witnesses and
 * asks how unlikely each alignment would be by chance:
 *
 *  1. Comparison classes. Each word is mapped to a class by ICoMa's phonetic folding
 *     (vowel interchange, iotacism, aspirates, ϯ = ⲧⲓ, …); supralinear contractions of
 *     nomina sacra (ⲓ̅ⲥ̅, ⲡⲛ̅ⲧ̅ⲉ̅, θ̅ς̅, …) are expanded first.
 *  2. Information weights. A class weighs I(c) = −log₂ p(c) bits, p estimated from both
 *     witnesses (add-½). Sharing a rare word is strong evidence; sharing ⲁⲩⲱ is not.
 *  3. Scoring. Aligning words a, b scores s·(Ī − δ) − (1 − s)·μ, where s ∈ [0, 1] is the
 *     orthographic similarity of their classes (1 if equal, graded by edit distance
 *     otherwise), Ī their mean information, δ the cost of assuming a copy and μ the
 *     penalty for unrelated words; gaps cost affine penalties (omissions, additions).
 *     The score is in bits: roughly the log-likelihood ratio of "copied" against
 *     "independent".
 *  4. Segmentation tolerance. The dynamic programme may align two or three words of
 *     one witness with one word of the other (ⲛⲛⲉ ϣ ⲡⲁⲓ ↔ ⲛⲛⲉϣⲡⲁⲓ, ⲉⲡⲏⲓ ⲙⲡϫⲱⲱⲣⲉ ↔
 *     ⲉⲡⲏⲓⲙⲡϫⲱⲱⲣⲉ), so editions that divide bound groups differently still align.
 *  5. Search. Seeds are shared rare classes and orthographically similar rare words,
 *     chosen rarest first within a budget; each seed is extended without gaps (X-drop),
 *     nearby extensions on neighbouring diagonals are clustered, and promising clusters
 *     are aligned with a banded, gapped local alignment (Smith–Waterman–Gotoh).
 *  6. Significance. The same search is run against β shuffled so that every word
 *     *bigram* is kept (Altschul & Erickson 1985; uniform Euler path by Wilson's
 *     algorithm): local word order and two-word formulae survive, borrowing does not.
 *     The chance alignments give the tail of the null distribution (exponential,
 *     fitted by maximum likelihood), so every alignment receives an E-value — the
 *     number of alignments at least as strong expected by chance in a comparison of
 *     this size — and only those with E ≤ the chosen level are reported.
 *  7. Pieces. A significant alignment is reported in pieces. It is cut where one witness
 *     has `gapSplit` or more words the other lacks and where `bridge` or more steps in
 *     a row match nothing (what lies between belongs to neither piece). At such a cut an
 *     edge is taken back to the lowest point its running score reaches before `trim`
 *     bits have been matched — but only an edge of `trimLen` steps or more, or one where
 *     α begins a new sentence or verse — so that a piece ends with the parallel and not
 *     with the words that merely stand beside it. Of two pieces that share words on both
 *     sides the stronger stands whole and the other keeps what lies outside it: no two
 *     reported matches overlap, and nothing is lost where two search regions meet.
 *  8. Aligned path. Every piece carries its path (`ops`, one character per step: the
 *     same word, a similar word, different words set opposite each other, a word one
 *     witness has alone, words divided differently). See services/alignPath.ts.
 *  9. Second pass. The gaps between neighbouring pieces that follow each other in both
 *     witnesses are aligned in full (no seeds needed). Its null is the same stretches of
 *     α aligned with words drawn at random from β; the tail is fitted on these scores
 *     (never flatter than the first pass's, lowered to a one-sided 95 % bound), and the
 *     E-value counts chance alignments in these gaps only. Such pieces are marked
 *     `anchored`.
 *
 * Correspondence learning (word pairs that the significant alignments keep setting
 * opposite each other are treated as similar in a second search) precedes steps 7–9.
 *
 * DOM-free; used by collationEngine (Web Worker and Node).
 */
import type { Token } from '../types';
import { phoneticFold } from './export/textDiff';
import { BitEdit, bitEditSimilarity } from './bitEdit';

export interface SiaParams {
  /** Bits subtracted from every aligned pair (a copy is not certain). */
  delta: number;
  /** Penalty for aligning unrelated words. */
  mismatch: number;
  gapOpen: number;
  gapExtend: number;
  /** Extra cost of aligning several words with one (different word division). */
  segPenalty: number;
  /** Most words merged on one side (1 disables segmentation tolerance). */
  maxMerge: number;
  /** Report alignments with E ≤ eValue. */
  eValue: number;
  /** Shuffled replicates for the null distribution (0: theoretical λ = ln 2). */
  nulls: number;
  /** Seeds examined (rarest first). */
  seedBudget: number;
  /** Ungapped-extension score that triggers a gapped alignment. */
  trigger: number;
  /** Chaining of ungapped pieces: largest gap (words) and diagonal drift between two pieces. */
  chainGap: number;
  chainDrift: number;
  /** Report an alignment in pieces where one witness has this many words the other lacks. */
  gapSplit: number;
  /** Cut an alignment where this many steps in a row match nothing (0: never). */
  bridge: number;
  /** Smallest piece reported (bits). */
  pieceMin: number;
  /** At a cut, an edge is trimmed of unmatched words until this many bits have been matched (0: no trimming). */
  trim: number;
  /** …but only an edge of at least this many steps: a word or two beside a gap stay with the piece. */
  trimLen: number;
  /** Expand supralinear nomina sacra. */
  nominaSacra: boolean;
  /** Fixed seed for the shuffles (reproducible E-values). */
  rngSeed: number;
  /** Null model: β's words in random order ('words'), or with its word bigrams kept ('bigram'). */
  nullModel: 'words' | 'bigram';
  /** Learn word correspondences (dialect, translation, spelling habits) from the strongest alignments and search again. */
  learn: boolean;
  /** Align the gaps between neighbouring parallels exhaustively, with a significance of their own. */
  anchored: boolean;
  /** Longest side of a gap searched that way (words). */
  anchoredSide: number;
}

export const SIA_DEFAULTS: SiaParams = {
  delta: 1,
  mismatch: 2,
  gapOpen: 5,
  gapExtend: 1,
  segPenalty: 1,
  maxMerge: 3,
  eValue: 0.01,
  nulls: 3,
  seedBudget: 0,
  trigger: 18,
  chainGap: 40,
  chainDrift: 24,
  gapSplit: 4,
  bridge: 10,
  pieceMin: 4,
  trim: 6,
  trimLen: 4,
  nominaSacra: true,
  rngSeed: 1,
  nullModel: 'words',
  learn: true,
  anchored: true,
  anchoredSide: 120,
};

export interface SiaHit {
  sa: number; // α start (inclusive)
  ea: number; // α end (inclusive)
  sb: number;
  eb: number;
  score: number; // bits
  similarity: number; // 0–100: share of the two spans' information accounted for
  evalue: number;
  /**
   * The aligned path from (sa, sb), one character per step: `=` same word (class), `~` similar
   * word (spelling, learned correspondence), `x` different words set opposite each other,
   * `a` a word of α alone, `b` a word of β alone, `2`/`3` two/three words of α written as one
   * in β, `B`/`C` one word of α written as two/three in β.
   */
  ops?: string;
  /** Found in the second pass, between two neighbouring parallels (its E-value counts that search only). */
  anchored?: true;
}

export interface SiaStats {
  seeds: number;
  regions: number;
  cells: number;
  nullHsps: number;
  lambda: number; // fitted decay of the null tail (per bit)
  u: number; // tail threshold (bits)
  rateU: number; // chance alignments ≥ u per comparison
  scoreAtE: number; // score needed for the chosen E level
  reported: number;
  candidates: number;
  /** Correspondences learned from the alignments (second pass), strongest first. */
  learned?: { a: string; b: string; n: number; s: number }[];
  passes?: number;
  /** The search between neighbouring parallels: gaps aligned, their cells, alignments found and
   *  reported, shuffles used, and the score needed at the chosen E level. */
  anchored?: { regions: number; cells: number; candidates: number; reported: number; nulls: number; scoreAtE: number };
}

export interface SiaOptions {
  params?: Partial<SiaParams>;
  /** breaksA[i] = 1 when a sentence, verse or line ends after α token i. */
  breaksA?: Uint8Array;
  onProgress?: (fraction: number, phase: string) => void;
  shouldCancel?: () => boolean;
  cancelled?: () => Error;
}

/** E-values for display: 0.034, 2.1 × 10⁻⁷, < 10⁻³⁰⁰. */
export function formatE(e: number | undefined): string {
  if (e === undefined || !isFinite(e)) return '';
  if (e <= 0) return '< 10⁻³⁰⁰';
  if (e >= 0.001) return e >= 100 ? e.toExponential(1) : String(+e.toPrecision(2));
  const exp = Math.floor(Math.log10(e));
  const mant = e / Math.pow(10, exp);
  const sup = String(exp).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
  return `${mant.toFixed(1)} × 10${sup}`;
}

/** The E-value levels offered in the interface. */
export const SIA_LEVELS = [1, 0.1, 0.01, 0.001, 1e-6] as const;

// ─────────────────────────────────────────────────────────── nomina sacra ──
const NS: Record<string, string> = {
  // Coptic (Sahidic and Bohairic)
  ⲓⲥ: 'ⲓⲏⲥⲟⲩⲥ',
  ⲓⲏⲥ: 'ⲓⲏⲥⲟⲩⲥ',
  ⲓⲏⲩ: 'ⲓⲏⲥⲟⲩⲥ',
  ⲭⲥ: 'ⲭⲣⲓⲥⲧⲟⲥ',
  ⲭⲣⲥ: 'ⲭⲣⲓⲥⲧⲟⲥ',
  ⲡⲉⲭⲥ: 'ⲡⲉⲭⲣⲓⲥⲧⲟⲥ',
  ⲛⲧⲉ: 'ⲛⲟⲩⲧⲉ',
  ⲛⲧ: 'ⲛⲟⲩⲧⲉ',
  ⲛⲟⲩⲧⲉ: 'ⲛⲟⲩⲧⲉ',
  ϯ: 'ⲛⲟⲩϯ',
  ⲫϯ: 'ⲫⲛⲟⲩϯ',
  ϫⲥ: 'ϫⲟⲉⲓⲥ',
  ϫⲟⲥ: 'ϫⲟⲉⲓⲥ',
  ⲟⲥ: 'ϭⲟⲓⲥ',
  ⲡⲟⲥ: 'ⲡϭⲟⲓⲥ',
  ⲡⲛⲁ: 'ⲡⲛⲉⲩⲙⲁ',
  ⲡⲛⲓⲕⲟⲛ: 'ⲡⲛⲉⲩⲙⲁⲧⲓⲕⲟⲛ',
  ⲓⲥⲗ: 'ⲓⲥⲣⲁⲏⲗ',
  ⲓⲗⲏⲙ: 'ⲓⲉⲣⲟⲩⲥⲁⲗⲏⲙ',
  ⲑⲓⲗⲏⲙ: 'ⲑⲓⲉⲣⲟⲩⲥⲁⲗⲏⲙ',
  ⲥⲣⲟⲥ: 'ⲥⲧⲁⲩⲣⲟⲥ',
  ⲥⲧⲣⲟⲥ: 'ⲥⲧⲁⲩⲣⲟⲥ',
  ⲇⲁⲇ: 'ⲇⲁⲩⲉⲓⲇ',
  ⲙⲁⲣⲓⲁ: 'ⲙⲁⲣⲓⲁ',
  // Greek
  ις: 'ιησους',
  ιυ: 'ιησου',
  ιν: 'ιησουν',
  ιης: 'ιησους',
  χς: 'χριστος',
  χυ: 'χριστου',
  χω: 'χριστω',
  χν: 'χριστον',
  χρς: 'χριστος',
  θς: 'θεος',
  θυ: 'θεου',
  θω: 'θεω',
  θν: 'θεον',
  κς: 'κυριος',
  κυ: 'κυριου',
  κω: 'κυριω',
  κν: 'κυριον',
  πνα: 'πνευμα',
  πνς: 'πνευματος',
  πνι: 'πνευματι',
  ανος: 'ανθρωπος',
  ανου: 'ανθρωπου',
  ανω: 'ανθρωπω',
  ανον: 'ανθρωπον',
  ουνος: 'ουρανος',
  ουνου: 'ουρανου',
  ουνω: 'ουρανω',
  πηρ: 'πατηρ',
  προς: 'πατρος',
  πρι: 'πατρι',
  μηρ: 'μητηρ',
  υς: 'υιος',
  υυ: 'υιου',
  σηρ: 'σωτηρ',
  σρς: 'σωτηρος',
  στρος: 'σταυρος',
  δαδ: 'δαυιδ',
  ιηλ: 'ισραηλ',
  ιλημ: 'ιερουσαλημ',
};

/** Supralinear strokes and the like that mark a contraction. */
const isStroke = (cp: number) => cp === 0x305 || cp === 0x304 || cp === 0x33f || (cp >= 0xfe24 && cp <= 0xfe26) || cp === 0x2cef;
const isMark = (cp: number) => (cp >= 0x300 && cp <= 0x36f) || (cp >= 0xfe20 && cp <= 0xfe2f) || (cp >= 0x2cef && cp <= 0x2cf1);

/**
 * Expands a supralinear contraction inside a word (ⲡⲛ̅ⲧ̅ⲉ̅ → ⲡⲛⲟⲩⲧⲉ, ⲛ̄ⲓ̄ⲥ̄ → ⲛⲓⲏⲥⲟⲩⲥ).
 * Returns null when the word has no stroked run that is a known contraction, so that
 * a stroke over a syllabic ⲛ or ⲙ (ⲛ̅ⲧⲟϥ) is left alone.
 */
export function expandNominaSacra(word: string): string | null {
  const s = word.normalize('NFD').toLowerCase();
  const letters: string[] = [];
  const stroked: boolean[] = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (isMark(cp)) {
      if (isStroke(cp) && letters.length) stroked[letters.length - 1] = true;
      continue;
    }
    letters.push(ch);
    stroked.push(false);
  }
  let out: string | null = null;
  let k = 0;
  while (k < letters.length) {
    if (!stroked[k]) {
      k++;
      continue;
    }
    let e = k;
    while (e < letters.length && stroked[e]) e++;
    // the stroke often leaves the last letter or the first one bare: try the run and its neighbours
    const tries: [number, number][] = [
      [k, e],
      [k, Math.min(letters.length, e + 1)],
      [Math.max(0, k - 1), e],
    ];
    for (const [a, b] of tries) {
      const run = letters.slice(a, b).join('');
      if (b - a >= 2 && NS[run]) {
        out = letters.slice(0, a).join('') + NS[run] + letters.slice(b).join('');
        break;
      }
    }
    if (out) break;
    k = e;
  }
  return out;
}

// ──────────────────────────────────────────────────────────── utilities ──
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Random sequence with exactly the same word bigrams as `seq` (and so the same words,
 * first and last word): a uniformly chosen Euler path of the bigram multigraph
 * (Altschul & Erickson 1985; Kandel et al. 1996), its last-exit arborescence drawn with
 * Wilson's loop-erased random walks.
 */
export function bigramShuffle(seq: Int32Array, rnd: () => number): Int32Array {
  const n = seq.length;
  if (n < 4) return seq.slice();
  let V = 0;
  for (let k = 0; k < n; k++) if (seq[k] + 1 > V) V = seq[k] + 1;
  const outDeg = new Int32Array(V);
  for (let k = 0; k + 1 < n; k++) outDeg[seq[k]]++;
  const start = new Int32Array(V + 1);
  for (let v = 0; v < V; v++) start[v + 1] = start[v] + outDeg[v];
  const fill = start.slice(0, V);
  const target = new Int32Array(n - 1);
  for (let k = 0; k + 1 < n; k++) target[fill[seq[k]]++] = seq[k + 1];
  const root = seq[n - 1];
  const inTree = new Uint8Array(V);
  inTree[root] = 1;
  const nextEdge = new Int32Array(V).fill(-1);
  const present = new Uint8Array(V);
  for (let k = 0; k < n; k++) present[seq[k]] = 1;
  let steps = 0;
  const LIMIT = 50 * n + 100_000;
  for (let v = 0; v < V; v++) {
    if (!present[v] || inTree[v]) continue;
    let u = v;
    while (!inTree[u]) {
      const d = outDeg[u];
      if (d === 0) return fisherYates(seq, rnd); // cannot happen in a path graph
      const e = start[u] + Math.floor(rnd() * d);
      nextEdge[u] = e;
      u = target[e];
      if (++steps > LIMIT) return fisherYates(seq, rnd);
    }
    u = v;
    while (!inTree[u]) {
      inTree[u] = 1;
      u = target[nextEdge[u]];
    }
  }
  // order every vertex's exits: the others shuffled, the last-exit edge last
  const order = new Int32Array(n - 1);
  for (let v = 0; v < V; v++) {
    const a = start[v],
      b = start[v + 1];
    if (a === b) continue;
    const last = nextEdge[v];
    let w = a;
    for (let e = a; e < b; e++) if (e !== last) order[w++] = target[e];
    for (let i = w - 1; i > a; i--) {
      const j = a + Math.floor(rnd() * (i - a + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    if (last >= 0) order[w++] = target[last];
  }
  const ptr = start.slice(0, V);
  const out = new Int32Array(n);
  let cur = seq[0];
  out[0] = cur;
  for (let k = 1; k < n; k++) {
    if (ptr[cur] >= start[cur + 1]) return fisherYates(seq, rnd); // defensive
    cur = order[ptr[cur]++];
    out[k] = cur;
  }
  return out;
}

function fisherYates(seq: Int32Array, rnd: () => number): Int32Array {
  const out = seq.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

// ─────────────────────────────────────────────────────────────── engine ──
/**
 * Strings compared by the kernel: the comparison classes (ids 0 … C−1, with their
 * information) followed by the concatenations used for the merge moves.
 */
class Lexicon {
  str: string[] = [];
  private id = new Map<string, number>();
  intern(s: string): number {
    let v = this.id.get(s);
    if (v === undefined) {
      v = this.str.length;
      this.str.push(s);
      this.id.set(s, v);
    }
    return v;
  }
}

interface Classes {
  lex: Lexicon;
  C: number;
  /** a surface form for each class (first seen), for reports */
  surface: string[];
  cA: Int32Array;
  cB: Int32Array;
  info: Float64Array;
}

function classify(tokensA: readonly Token[], tokensB: readonly Token[], nominaSacra: boolean): Classes {
  const lex = new Lexicon();
  const memo = new Map<string, number>();
  const surface: string[] = [];
  const classOf = (t: Token) => {
    const memoKey = t.text + '\u0000' + t.normalized;
    let c = memo.get(memoKey);
    if (c !== undefined) return c;
    const ns = nominaSacra ? expandNominaSacra(t.text) : null;
    c = lex.intern(phoneticFold(ns ?? t.normalized));
    if (surface[c] === undefined) surface[c] = t.text;
    memo.set(memoKey, c);
    return c;
  };
  const cA = Int32Array.from(tokensA, classOf);
  const cB = Int32Array.from(tokensB, classOf);
  const C = lex.str.length;
  const freq = new Int32Array(C);
  for (const c of cA) freq[c]++;
  for (const c of cB) freq[c]++;
  const N = cA.length + cB.length;
  const denom = N + 0.5 * C;
  const info = new Float64Array(C);
  for (let c = 0; c < C; c++) info[c] = -Math.log2((freq[c] + 0.5) / denom);
  return { lex, C, surface, cA, cB, info };
}

interface Hsp {
  sa: number;
  ea: number;
  sb: number;
  eb: number;
  score: number;
  /** E-value of the whole alignment this piece belongs to (set after calibration). */
  parent?: number;
  /** information of the words matched on both sides (bits), for the similarity */
  matched?: number;
  /** the aligned path of a piece (see SiaHit.ops) */
  ops?: string;
  /** a piece's steps: those of its alignment, from … to */
  steps?: Step[];
  from?: number;
  to?: number;
}

/** Orthographic similarity of two lexicon strings in [0, 1] (graded above 60 % edit similarity). */
class Kernel {
  private be = new BitEdit();
  private len = new Int32Array(0);
  private mask = new Int32Array(0);
  /** first UTF-16 unit of each string, −1 for the empty string */
  private first = new Int32Array(0);
  private known = 0;
  constructor(private lex: Lexicon) {}
  /** Lengths and 32-bucket letter masks (a lower bound on the edit distance comes for free). */
  private extend() {
    const N = this.lex.str.length;
    if (N <= this.known) return;
    if (N > this.len.length) {
      const cap = Math.max(N, this.len.length * 2, 1024);
      const l = new Int32Array(cap),
        mk = new Int32Array(cap),
        fc = new Int32Array(cap);
      l.set(this.len.subarray(0, this.known));
      mk.set(this.mask.subarray(0, this.known));
      fc.set(this.first.subarray(0, this.known));
      this.len = l;
      this.mask = mk;
      this.first = fc;
    }
    for (let x = this.known; x < N; x++) {
      const s = this.lex.str[x];
      let mk = 0;
      for (let k = 0; k < s.length; k++) mk |= 1 << (Math.imul(s.charCodeAt(k), 2654435761) >>> 27);
      this.len[x] = s.length;
      this.mask[x] = mk;
      this.first[x] = s.length ? s.charCodeAt(0) : -1;
    }
    this.known = N;
  }
  /**
   * Lengths and first letters of every string of the lexicon as it is now, for the inner loop of
   * the alignment (no word is added to the lexicon while one search runs).
   */
  tables(): { len: Int32Array; first: Int32Array } {
    this.extend();
    return { len: this.len, first: this.first };
  }
  /** Merge moves: a word and a run of words joined; they must at least begin alike. */
  joined(x: number, y: number): number {
    const a = this.lex.str[x],
      b = this.lex.str[y];
    if (a.charCodeAt(0) !== b.charCodeAt(0)) return 0;
    return this.pair(x, y);
  }
  length(x: number): number {
    if (x >= this.known) this.extend();
    return this.len[x];
  }
  /**
   * Computed afresh at every call. A memo keyed by the two classes was dropped in 3.11.1: its keys
   * lie beyond the small-integer range, and looking them up cost more than the bit-parallel edit
   * distance itself (the pattern is usually the one of the previous call). The value is the same:
   * the distance is symmetric.
   */
  pair(x: number, y: number): number {
    if (x === y) return 1;
    if (x >= this.known || y >= this.known) this.extend();
    const la = this.len[x],
      lb = this.len[y];
    const mx = la > lb ? la : lb;
    if (la < 3 || lb < 3 || (la < lb ? la : lb) < 0.6 * mx) return 0;
    // letters (buckets) of one word missing from the other each need an edit
    const ma = this.mask[x],
      mb = this.mask[y];
    const miss = Math.max(popcount(ma & ~mb), popcount(mb & ~ma));
    if (miss > 0.4 * mx) return 0;
    return this.graded(x, y);
  }
  private graded(x: number, y: number): number {
    const sim = bitEditSimilarity(this.be, this.lex.str[x], this.lex.str[y], 60) / 100;
    return sim >= 0.6 ? (sim - 0.6) / 0.4 : 0;
  }
}

/**
 * For every class of α, the classes of β it resembles (s > 0), found through shared
 * letter trigrams and verified by edit distance. Turns the kernel into an array lookup
 * inside the dynamic programme.
 */
class Neighbors {
  start: Int32Array;
  ys: Int32Array;
  ss: Float32Array;
  /** One bit (of 128, four words per class) per neighbour, a hash of its class: a clear bit means "not a neighbour" without a lookup. */
  bloom: Int32Array = new Int32Array(0);
  /** (x, y) → s for every neighbour, in an open-addressing table (the first entry of a pair in list order wins, as a scan of the list would find it). */
  private hx: Int32Array = new Int32Array(0);
  private hy: Int32Array = new Int32Array(0);
  private hv: Float32Array = new Float32Array(0);
  private hshift = 32;
  constructor(C: number, str: string[], kernel: Kernel, inA: Uint8Array, inB: Uint8Array) {
    // letter trigrams of '#word#' as numbers (three UTF-16 units), each once per word
    const grams = (w: string, out: number[]) => {
      out.length = 0;
      const L = w.length + 2;
      const unit = (k: number) => (k === 0 || k === L - 1 ? 35 : w.charCodeAt(k - 1)); // '#'
      for (let k = 0; k + 3 <= L; k++) {
        const g = unit(k) * 4294967296 + unit(k + 1) * 65536 + unit(k + 2);
        if (out.indexOf(g) < 0) out.push(g);
      }
      return out;
    };
    const gram = new Map<number, number[]>();
    const gs: number[] = [];
    for (let c = 0; c < C; c++) {
      if (!inB[c] || str[c].length < 3) continue;
      for (const g of grams(str[c], gs)) {
        let l = gram.get(g);
        if (!l) gram.set(g, (l = []));
        l.push(c);
      }
    }
    const ys: number[] = [],
      ss: number[] = [];
    this.start = new Int32Array(C + 1);
    // shared trigrams per β class, and the classes met, in the order first met
    const count = new Int32Array(C);
    const met: number[] = [];
    for (let c = 0; c < C; c++) {
      this.start[c] = ys.length;
      if (!inA[c] || str[c].length < 3) continue;
      met.length = 0;
      for (const g of grams(str[c], gs)) {
        const l = gram.get(g);
        if (!l || l.length > 600) continue;
        for (let t = 0; t < l.length; t++) {
          const y = l[t];
          if (count[y]++ === 0) met.push(y);
        }
      }
      const need = str[c].length <= 4 ? 1 : 2;
      const found: [number, number][] = [];
      for (let t = 0; t < met.length; t++) {
        const y = met[t];
        const cnt = count[y];
        count[y] = 0;
        if (y === c || cnt < need) continue;
        const v = kernel.pair(c, y);
        if (v > 0) found.push([y, v]);
      }
      found.sort((a, b) => b[1] - a[1]);
      for (const [y, v] of found.slice(0, 32)) {
        ys.push(y);
        ss.push(v);
      }
    }
    this.start[C] = ys.length;
    this.ys = Int32Array.from(ys);
    this.ss = Float32Array.from(ss);
    this.bloom = Neighbors.bloomOf(this.start, this.ys);
    this.buildTable();
  }
  private static slot(x: number, y: number, shift: number): number {
    return (Math.imul(x, 0x9e3779b1) ^ Math.imul(y + 0x7f4a7c15, 0x85ebca77)) >>> shift;
  }
  private buildTable() {
    const C = this.start.length - 1;
    const E = this.ys.length;
    let bits = 4;
    while (1 << bits < 2 * E + 16) bits++;
    const size = 1 << bits,
      mask = size - 1;
    this.hshift = 32 - bits;
    this.hx = new Int32Array(size).fill(-1);
    this.hy = new Int32Array(size);
    this.hv = new Float32Array(size);
    for (let x = 0; x < C; x++)
      for (let k = this.start[x], e = this.start[x + 1]; k < e; k++) {
        const y = this.ys[k];
        let pos = Neighbors.slot(x, y, this.hshift);
        let dup = false;
        while (this.hx[pos] !== -1) {
          if (this.hx[pos] === x && this.hy[pos] === y) {
            dup = true;
            break;
          }
          pos = (pos + 1) & mask;
        }
        if (dup) continue;
        this.hx[pos] = x;
        this.hy[pos] = y;
        this.hv[pos] = this.ss[k];
      }
  }
  private static bloomOf(start: Int32Array, ys: Int32Array): Int32Array {
    const C = start.length - 1;
    const bloom = new Int32Array(Math.max(0, 4 * C));
    for (let x = 0; x < C; x++)
      for (let k = start[x], e = start[x + 1]; k < e; k++) {
        const hv = Math.imul(ys[k], 2654435761);
        bloom[4 * x + (hv >>> 30)] |= 1 << ((hv >>> 25) & 31);
      }
    return bloom;
  }
  sim(x: number, y: number): number {
    if (x === y) return 1;
    // most pairs met while extending a seed are not neighbours: settle them without the table
    const hv = Math.imul(y, 2654435761);
    if ((this.bloom[4 * x + (hv >>> 30)] & (1 << ((hv >>> 25) & 31))) === 0) return 0;
    const hx = this.hx,
      mask = hx.length - 1;
    for (let pos = Neighbors.slot(x, y, this.hshift); ; pos = (pos + 1) & mask) {
      const v = hx[pos];
      if (v === -1) return 0;
      if (v === x && this.hy[pos] === y) return this.hv[pos];
    }
  }
  /** The table as arrays (to send to another worker), and back (`fromArrays`). */
  toArrays(): { start: Int32Array; ys: Int32Array; ss: Float32Array } {
    return { start: this.start, ys: this.ys, ss: this.ss };
  }
  static fromArrays(a: { start: Int32Array; ys: Int32Array; ss: Float32Array }): Neighbors {
    const out = Object.create(Neighbors.prototype) as Neighbors;
    out.start = a.start;
    out.ys = a.ys;
    out.ss = a.ss;
    out.bloom = Neighbors.bloomOf(out.start, out.ys);
    out.buildTable();
    return out;
  }
  /** A copy with learned correspondences added (or raised). */
  withExtra(extra: Map<number, Map<number, number>>): Neighbors {
    const C = this.start.length - 1;
    const out = Object.create(Neighbors.prototype) as Neighbors;
    const ys: number[] = [],
      ss: number[] = [];
    out.start = new Int32Array(C + 1);
    for (let x = 0; x < C; x++) {
      out.start[x] = ys.length;
      const add = extra.get(x);
      const seen = new Set<number>();
      for (let k = this.start[x]; k < this.start[x + 1]; k++) {
        const y = this.ys[k];
        seen.add(y);
        ys.push(y);
        ss.push(Math.max(this.ss[k], add?.get(y) ?? 0));
      }
      if (add)
        add.forEach((s, y) => {
          if (seen.has(y)) return;
          ys.push(y);
          ss.push(s);
        });
    }
    out.start[C] = ys.length;
    out.ys = Int32Array.from(ys);
    out.ss = Float32Array.from(ss);
    out.bloom = Neighbors.bloomOf(out.start, out.ys);
    out.buildTable();
    return out;
  }
}

function popcount(v: number): number {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
}

interface Side {
  c: Int32Array;
  /** cat[q-2][i]: lexicon id of classes i-q+1 … i joined (q = 2 … maxMerge), −1 at the start */
  cat: Int32Array[];
  /**
   * catF[i·(maxMerge−1) + q−2]: first UTF-16 unit of that joined string (−1 if empty, −2 where
   * there is none), catL: its length — the merge-move filter of the alignment reads these
   * instead of looking the joined words up.
   */
  catF: Int32Array;
  catL: Int32Array;
  /**
   * mm[i]: one bit (of 16) for the first letter of word i, and above them one bit for the first
   * letter of each joined run ending at i — the alignment tries merge moves only where a bit
   * meets one of its row's (a necessary condition for the letters to be equal).
   */
  mm: Int32Array;
  /** prefix sums of max(0, I − δ), for self-scores */
  selfPrefix: Float64Array;
  /** prefix sums of I, for the similarity */
  infoPrefix: Float64Array;
}

function makeSide(c: Int32Array, cls: Classes, P: SiaParams): Side {
  const cat: Int32Array[] = [];
  const s = cls.lex.str;
  const K1 = Math.max(0, P.maxMerge - 1);
  const catF = new Int32Array(c.length * K1).fill(-2),
    catL = new Int32Array(c.length * K1);
  for (let q = 2; q <= P.maxMerge; q++) {
    const row = new Int32Array(c.length).fill(-1);
    for (let i = q - 1; i < c.length; i++) {
      let joined = '';
      for (let t = i - q + 1; t <= i; t++) joined += s[c[t]];
      row[i] = cls.lex.intern(joined);
      catF[i * K1 + q - 2] = joined.length ? joined.charCodeAt(0) : -1;
      catL[i * K1 + q - 2] = joined.length;
    }
    cat.push(row);
  }
  const mm = new Int32Array(c.length);
  for (let i = 0; i < c.length; i++) {
    const w = s[c[i]];
    let v = letterBit(w.length ? w.charCodeAt(0) : -1);
    for (let q = 2; q <= P.maxMerge; q++) {
      const f = catF[i * K1 + q - 2];
      if (f !== -2) v |= letterBit(f) << 16;
    }
    mm[i] = v;
  }
  const selfPrefix = new Float64Array(c.length + 1);
  const infoPrefix = new Float64Array(c.length + 1);
  for (let i = 0; i < c.length; i++) {
    selfPrefix[i + 1] = selfPrefix[i] + Math.max(0, cls.info[c[i]] - P.delta);
    infoPrefix[i + 1] = infoPrefix[i] + cls.info[c[i]];
  }
  return { c, cat, catF, catL, mm, selfPrefix, infoPrefix };
}

/** One of 16 bits for a first letter (−1: empty word). */
function letterBit(code: number): number {
  return 1 << (Math.imul(code, 0x9e3779b1) >>> 28);
}

interface SearchControl {
  cancel: () => void;
  progress?: (f: number) => void;
  /** α token i ends a sentence, verse or line (preferred cut points for long alignments). */
  breaksA?: Uint8Array;
  /** Split long alignments into pieces (real search only). */
  split: boolean;
  /** Collect the word pairs of alignments scoring ≥ learnMin (for substitution learning). */
  learned?: Learned[];
  learnMin?: number;
  /** Align these rectangles (α [a0, a1) × β [b0, b1)) exhaustively instead of searching by seeds. */
  regions?: readonly Region[];
  /** Alignments below this score are not cut into pieces (they can never be reported, and their paths need not be kept). */
  pieceFloor?: number;
  /** Stop after the seeds and clusters, and return them (`searchPlan`). */
  planOnly?: boolean;
  /** Seeds and clusters worked out before (by `searchPlan`, in another worker): not searched again. */
  plan?: SearchPlan;
  /** Align only these units — clusters of the plan, or the given regions — in ascending order, and return what each gave (`searchUnits`). */
  units?: readonly number[];
}

/**
 * Where a search will align, worked out once and shared by the workers that align it in parts:
 * the clusters (α i0 … i1) and the ungapped pieces each is made of (pieces of cluster k:
 * segs[segStart[k] … segStart[k+1]), indices into sI0, sI1, sD).
 */
export interface SearchPlan {
  seeds: number;
  i0: Int32Array;
  i1: Int32Array;
  segStart: Int32Array;
  segs: Int32Array;
  sI0: Int32Array;
  sI1: Int32Array;
  sD: Int32Array;
}

/** What aligning one unit (a cluster or a region) of a search gave, in the order the whole search would have collected it. */
export interface UnitOut {
  q: number;
  cells: number;
  hsps: Hsp[];
  pieces: Hsp[];
  learned: Learned[];
}

/** The result of one search. */
interface SearchOut {
  hsps: Hsp[];
  pieces: Hsp[];
  seeds: number;
  regions: number;
  cells: number;
}

/** A search stops looking for more once its alignments have filled this many cells. */
const CELL_BUDGET = 300_000_000;

interface Region {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

/** Words aligned opposite each other in one alignment (α position, α class, β class). */
interface Learned {
  score: number;
  pos: number[];
  xs: number[];
  ys: number[];
}

/** One step of an aligned path: the words of α and β it covers (a1 < a0 or b1 < b0: none), its score, the information matched, its kind (SiaHit.ops). */
interface Step {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  s: number;
  m?: number;
  o: string;
}

/** One search (α against β or a shuffled β): seeds → ungapped → clusters → gapped alignments. */
function search(A: Side, B: Side, cls: Classes, kernel: Kernel, nb: Neighbors, P: SiaParams, minReport: number, ctl: SearchControl): SearchOut {
  return searchAny(A, B, cls, kernel, nb, P, minReport, ctl) as SearchOut;
}

/** The seeds and clusters of a search, for workers that align them in parts (`searchUnits`). */
function searchPlan(A: Side, B: Side, cls: Classes, kernel: Kernel, nb: Neighbors, P: SiaParams, ctl: SearchControl): SearchPlan {
  return searchAny(A, B, cls, kernel, nb, P, 0, { ...ctl, planOnly: true }) as SearchPlan;
}

/** Aligns the units listed (clusters of `ctl.plan`, or regions of `ctl.regions`): one part of a search. */
function searchUnits(A: Side, B: Side, cls: Classes, kernel: Kernel, nb: Neighbors, P: SiaParams, minReport: number, ctl: SearchControl): UnitOut[] {
  return searchAny(A, B, cls, kernel, nb, P, minReport, ctl) as UnitOut[];
}

/**
 * The parts of a search put together: the units in their order, up to where the whole search
 * would have stopped (the cell budget), then sorted and de-duplicated as it does. Gives the
 * same result as `search` itself.
 */
function mergeUnits(parts: readonly UnitOut[][], nUnits: number, regionMode: boolean, split: boolean, seeds: number): SearchOut & { learned: Learned[] } {
  const byQ: (UnitOut | undefined)[] = new Array(nUnits);
  for (const part of parts) for (const u of part) byQ[u.q] = u;
  const hsps: Hsp[] = [],
    pieceList: Hsp[] = [],
    learned: Learned[] = [];
  let cells = 0;
  for (let q = 0; q < nUnits; q++) {
    const u = byQ[q];
    if (!u) {
      // a part stops only past the budget, and so would the whole search before this unit
      if (!regionMode && cells > CELL_BUDGET) break;
      throw new Error(`SIA: unit ${q} of ${nUnits} missing`);
    }
    for (const h of u.hsps) hsps.push(h);
    for (const p of u.pieces) pieceList.push(p);
    for (const l of u.learned) learned.push(l);
    cells += u.cells;
    if (!regionMode && cells > CELL_BUDGET) break;
  }
  if (split) pieceList.sort((x, y) => (y.parent ?? 0) - (x.parent ?? 0) || y.score - x.score || x.sa - y.sa);
  return { hsps: dedupe(hsps, (x, y) => y.score - x.score), pieces: split ? pieceList : [], seeds, regions: nUnits, cells, learned };
}

function searchAny(A: Side, B: Side, cls: Classes, kernel: Kernel, nb: Neighbors, P: SiaParams, minReport: number, ctl: SearchControl): SearchOut | SearchPlan | UnitOut[] {
  const n = A.c.length,
    m = B.c.length;
  const info = cls.info;
  const str = cls.lex.str;
  const C = cls.C;
  const sigma = (x: number, y: number): number => {
    const s = nb.sim(x, y);
    if (s <= 0) return -P.mismatch;
    return s * ((info[x] + info[y]) / 2 - P.delta) - (1 - s) * P.mismatch;
  };

  // Ungapped pieces (α start, α end, diagonal, score), the clusters chained from them, seeds used
  type Cluster = { i0: number; i1: number; s: number; segs: number[] };
  const clusters: Cluster[] = [];
  // (typed arrays that grow: a search of two long texts makes over a million of them)
  let segN = 0,
    segI0 = new Int32Array(0),
    segI1 = new Int32Array(0),
    segD = new Int32Array(0),
    segS = new Float64Array(0);
  const reserveSegs = (more: number) => {
    if (segN + more <= segI0.length) return;
    const cap = Math.max(segN + more, segI0.length * 2, 1024);
    const g32 = (a: Int32Array) => {
      const b = new Int32Array(cap);
      b.set(a.subarray(0, segN));
      return b;
    };
    segI0 = g32(segI0);
    segI1 = g32(segI1);
    segD = g32(segD);
    const sc = new Float64Array(cap);
    sc.set(segS.subarray(0, segN));
    segS = sc;
  };
  const addSeg = (i0: number, i1: number, d: number, s: number) => {
    if (segN === segI0.length) reserveSegs(1);
    segI0[segN] = i0;
    segI1[segN] = i1;
    segD[segN] = d;
    segS[segN] = s;
    segN++;
  };
  let S = 0;
  // (with given regions nothing is searched for: the rectangles are aligned as they are)
  if (ctl.plan) {
    const pl = ctl.plan;
    S = pl.seeds;
    reserveSegs(pl.sI0.length);
    for (let k = 0; k < pl.sI0.length; k++) addSeg(pl.sI0[k], pl.sI1[k], pl.sD[k], 0);
    for (let k = 0; k < pl.i0.length; k++) clusters.push({ i0: pl.i0[k], i1: pl.i1[k], s: 0, segs: Array.from(pl.segs.subarray(pl.segStart[k], pl.segStart[k + 1])) });
  } else if (!ctl.regions) {
    // ── seeds: class pairs, rarest first, within the budget ──
    const fA = new Int32Array(C),
      fB = new Int32Array(C);
    for (const c of A.c) fA[c]++;
    for (const c of B.c) fB[c]++;
    const startA = new Int32Array(C + 1),
      startB = new Int32Array(C + 1);
    for (let c = 0; c < C; c++) {
      startA[c + 1] = startA[c] + fA[c];
      startB[c + 1] = startB[c] + fB[c];
    }
    const posA = new Int32Array(n),
      posB = new Int32Array(m);
    {
      const fa = startA.slice(0, C),
        fb = startB.slice(0, C);
      for (let i = 0; i < n; i++) posA[fa[A.c[i]]++] = i;
      for (let j = 0; j < m; j++) posB[fb[B.c[j]]++] = j;
    }
    const budget = P.seedBudget > 0 ? P.seedBudget : Math.min(2_400_000, Math.max(60_000, 6 * (n + m)));
    const px: number[] = [],
      py: number[] = [],
      pc: number[] = [];
    for (let c = 0; c < C; c++)
      if (fA[c] && fB[c]) {
        px.push(c);
        py.push(c);
        pc.push(fA[c] * fB[c]);
      }
    // orthographically similar rarer classes
    const RARE = Math.max(8, Math.ceil((n + m) * 0.001));
    for (let c = 0; c < C; c++) {
      if (!fA[c] || fA[c] > RARE) continue;
      for (let k = nb.start[c], e = nb.start[c + 1], added = 0; k < e && added < 8; k++) {
        const y = nb.ys[k];
        if (!fB[y] || fB[y] > RARE || nb.ss[k] < 0.4) continue;
        px.push(c);
        py.push(y);
        pc.push(fA[c] * fB[y]);
        added++;
      }
    }
    const porder = Array.from({ length: px.length }, (_, k) => k).sort((a, b) => pc[a] - pc[b] || info[px[b]] - info[px[a]]);
    let used = 0;
    let take = 0;
    for (const k of porder) {
      if (used + pc[k] > budget && used > 0) break;
      used += pc[k];
      take++;
    }
    // seeds packed as i·(m+1) + j and sorted numerically (α order, then β)
    const keysSeed = new Float64Array(used);
    for (let q = 0; q < take; q++) {
      const k = porder[q];
      const x = px[k],
        y = py[k];
      for (let a = startA[x]; a < startA[x + 1]; a++) {
        const base = posA[a] * (m + 1);
        for (let b = startB[y]; b < startB[y + 1]; b++) keysSeed[S++] = base + posB[b];
      }
    }
    keysSeed.sort();

    // ── ungapped X-drop extension, skipping seeds inside an earlier extension ──
    reserveSegs(S + 1024);
    const X = 10;
    // diagonal d = j − i (−n < d < m) → last α index covered, −1 where none yet
    const covered = new Int32Array(n + m).fill(-1);
    for (let k = 0; k < S; k++) {
      if ((k & 4095) === 0) ctl.cancel();
      const key = keysSeed[k];
      const i = Math.floor(key / (m + 1)),
        j = key - i * (m + 1);
      const d = j - i;
      if (covered[d + n] >= i) continue;
      let best = 0,
        sc = 0,
        bestR = 0;
      for (let t = 0; i + t < n && j + t < m; t++) {
        sc += sigma(A.c[i + t], B.c[j + t]);
        if (sc > best) {
          best = sc;
          bestR = t;
        } else if (best - sc > X) break;
      }
      let bestL = 0,
        scL = 0,
        lBest = 0;
      for (let t = 1; i - t >= 0 && j - t >= 0; t++) {
        scL += sigma(A.c[i - t], B.c[j - t]);
        if (scL > bestL) {
          bestL = scL;
          lBest = t;
        } else if (bestL - scL > X) break;
      }
      const total = best + bestL;
      const i1 = i + bestR;
      covered[d + n] = Math.max(i1, i);
      if (total <= 0) continue;
      addSeg(i - lBest, i1, d, total);
    }

    // ── segmentation seeds: a rare word of one witness written as two or three words in the other ──
    if (P.maxMerge > 1) {
      const ext = (i: number, j: number, dir: 1 | -1) => {
        let best = 0,
          sc = 0,
          len = 0;
        for (let t = 0; i + dir * t >= 0 && i + dir * t < n && j + dir * t >= 0 && j + dir * t < m; t++) {
          sc += sigma(A.c[i + dir * t], B.c[j + dir * t]);
          if (sc > best) {
            best = sc;
            len = t + 1;
          } else if (best - sc > X) break;
        }
        return { best, len };
      };
      const posOf = (cat: Int32Array[], len: number) => {
        const mp = new Map<number, number[]>();
        for (let q = 0; q < cat.length; q++)
          for (let j = 0; j < len; j++) {
            const id = cat[q][j];
            if (id < 0 || id >= C) continue; // only joins that spell a word of the other witness
            let l = mp.get(id);
            if (!l) mp.set(id, (l = []));
            if (l.length <= RARE) l.push(j * 8 + q + 2);
          }
        return mp;
      };
      // α word = several β words
      const catB = posOf(B.cat, m);
      catB.forEach((list, x) => {
        if (!fA[x] || fA[x] > RARE || list.length > RARE || str[x].length < 4) return;
        for (let a = startA[x]; a < startA[x + 1]; a++) {
          const i = posA[a];
          for (const code of list) {
            const j = code >> 3,
              q = code & 7;
            const core = info[x] - P.delta - P.segPenalty;
            const L = ext(i - 1, j - q, -1),
              R = ext(i + 1, j + 1, 1);
            addSeg(i - L.len, i + R.len, j - q + 1 - i, core + L.best + R.best);
          }
        }
      });
      // several α words = one β word
      const catA = posOf(A.cat, n);
      catA.forEach((list, y) => {
        if (!fB[y] || fB[y] > RARE || list.length > RARE || str[y].length < 4) return;
        for (let b = startB[y]; b < startB[y + 1]; b++) {
          const j = posB[b];
          for (const code of list) {
            const i = code >> 3,
              q = code & 7;
            const core = info[y] - P.delta - P.segPenalty;
            const L = ext(i - q, j - 1, -1),
              R = ext(i + 1, j + 1, 1);
            addSeg(i - q + 1 - L.len, i + R.len, j - (i - q + 1), core + L.best + R.best);
          }
        }
      });
    }

    // ── co-linear chaining of the extensions (a parallel = ungapped pieces on drifting diagonals) ──
    const G = segN;
    const segOrder = orderByStartDiagonal(segI0.subarray(0, G), segD.subarray(0, G));
    const f = new Float64Array(G);
    const prev = new Int32Array(G).fill(-1);
    const MAXGAP = P.chainGap,
      MAXDRIFT = P.chainDrift,
      LOOKBACK = 96;
    // the pieces copied into that order, so that the look-back reads memory in sequence
    const oI0 = new Int32Array(G),
      oI1 = new Int32Array(G),
      oD = new Int32Array(G),
      oS = new Float64Array(G),
      oF = new Float64Array(G);
    // gS[x]: the first piece of x's group (the pieces that begin at the same α word, which the
    // order sorts by diagonal)
    const gS = new Int32Array(G);
    for (let x = 0; x < G; x++) {
      const g = segOrder[x];
      oI0[x] = segI0[g];
      oI1[x] = segI1[g];
      oD[x] = segD[g];
      oS[x] = segS[g];
      gS[x] = x > 0 && oI0[x] === oI0[x - 1] ? gS[x - 1] : x;
    }
    for (let x = 0; x < G; x++) {
      const i0 = oI0[x],
        i1 = oI1[x],
        dg = oD[x],
        sg = oS[x];
      let bestF = sg,
        bestY = -1;
      // the LOOKBACK pieces before x, latest first, as one loop over them would take them; only
      // those within MAXDRIFT diagonals can join, and in each group they are found by bisection
      const yLo = Math.max(0, x - LOOKBACK),
        dLoW = dg - MAXDRIFT,
        dHiW = dg + MAXDRIFT;
      for (let top = x - 1; top >= yLo; ) {
        if (i0 - oI0[top] > MAXGAP + 400) break;
        const gs = gS[top] > yLo ? gS[top] : yLo;
        // the last piece of the group (up to `top`) on a diagonal ≤ dHiW
        let lo = gs,
          hi = top + 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (oD[mid] <= dHiW) lo = mid + 1;
          else hi = mid;
        }
        for (let y = lo - 1; y >= gs && oD[y] >= dLoW; y--) {
          const e = oI1[y];
          if (e >= i1 || i0 - e > MAXGAP) continue;
          const dd = Math.abs(dg - oD[y]);
          if (dd === 0 && e >= i0) continue;
          const cand = oF[y] + sg - 0.5 * dd - 0.1 * Math.max(0, i0 - e);
          if (cand > bestF) {
            bestF = cand;
            bestY = y;
          }
        }
        top = gS[top] - 1;
      }
      oF[x] = bestF;
      const g = segOrder[x];
      f[g] = bestF;
      prev[g] = bestY < 0 ? -1 : segOrder[bestY];
    }
    const usedSeg = new Uint8Array(G);
    // chains are read from their best end down; ends below the trigger never start one, so only
    // the others are sorted (in the same order as before: by score, ties by index)
    const byF: number[] = [];
    for (let g = 0; g < G; g++) if (f[g] >= P.trigger) byF.push(g);
    byF.sort((a, b) => f[b] - f[a]);
    for (const end of byF) {
      if (usedSeg[end]) continue;
      const segs: number[] = [];
      let g = end,
        floor = 0;
      while (g >= 0 && !usedSeg[g]) {
        usedSeg[g] = 1;
        segs.push(g);
        g = prev[g];
      }
      if (g >= 0) floor = f[g]; // joined an earlier chain: count only the new part
      const s = f[end] - floor;
      if (s < P.trigger) continue;
      let i0 = Infinity,
        i1 = -Infinity;
      for (const x of segs) {
        i0 = Math.min(i0, segI0[x]);
        i1 = Math.max(i1, segI1[x]);
      }
      clusters.push({ i0, i1, s, segs });
    }
    clusters.sort((x, y) => y.s - x.s);
  }
  if (ctl.planOnly) {
    // the clusters and the pieces they use, renumbered in order of first use
    const K = clusters.length;
    const remap = new Map<number, number>();
    const sI0: number[] = [],
      sI1: number[] = [],
      sD: number[] = [];
    const i0 = new Int32Array(K),
      i1 = new Int32Array(K),
      segStart = new Int32Array(K + 1);
    const segs: number[] = [];
    for (let k = 0; k < K; k++) {
      const cl = clusters[k];
      i0[k] = cl.i0;
      i1[k] = cl.i1;
      segStart[k] = segs.length;
      for (const g of cl.segs) {
        let r = remap.get(g);
        if (r === undefined) {
          r = sI0.length;
          remap.set(g, r);
          sI0.push(segI0[g]);
          sI1.push(segI1[g]);
          sD.push(segD[g]);
        }
        segs.push(r);
      }
    }
    segStart[K] = segs.length;
    return { seeds: S, i0, i1, segStart, segs: Int32Array.from(segs), sI0: Int32Array.from(sI0), sI1: Int32Array.from(sI1), sD: Int32Array.from(sD) };
  }

  // ── banded, gapped local alignment (Gotoh, with merge moves) ──
  const MARGIN = 24,
    BANDM = 12,
    CHUNK = 320,
    OVERLAP = 96;
  const NEG = -1e9;
  const K = P.maxMerge;
  let bufSize = 0;
  let H = new Float64Array(0),
    E = new Float64Array(0),
    F = new Float64Array(0);
  // where the best alignment into each cell began, as a key of this call (see `align`)
  let oH = new Int32Array(0),
    oE = new Int32Array(0),
    oF = new Int32Array(0);
  let tbH = new Uint8Array(0),
    tbE = new Uint8Array(0),
    tbF = new Uint8Array(0);
  const ensure = (size: number) => {
    if (size <= bufSize) return;
    bufSize = Math.max(size, bufSize * 2);
    H = new Float64Array(bufSize);
    E = new Float64Array(bufSize);
    F = new Float64Array(bufSize);
    oH = new Int32Array(bufSize);
    oE = new Int32Array(bufSize);
    oF = new Int32Array(bufSize);
    tbH = new Uint8Array(bufSize);
    tbE = new Uint8Array(bufSize);
    tbF = new Uint8Array(bufSize);
  };
  let cells = 0;
  const rowSim = new Float32Array(cls.lex.str.length + 1);
  const rowJF = new Int32Array(K + 1),
    rowJL = new Int32Array(K + 1),
    rowJX = new Int32Array(K + 1);
  // The best alignment that has reached each origin (α start, β start) in the current call of
  // `align`: slots in the order of first arrival, found through a small open-addressing table.
  // (A cell scoring at least `minReport` is met tens of millions of times in a long comparison;
  // a Map of fresh objects cost more than the recurrence itself.)
  let slotCap = 0,
    slotN = 0,
    sKey = new Int32Array(0),
    sEa = new Int32Array(0),
    sEb = new Int32Array(0),
    sCi = new Int32Array(0),
    sPos = new Int32Array(0),
    sScore = new Float64Array(0);
  let hashBits = 6,
    hashTab = new Int32Array(1 << hashBits); // slot + 1; 0 = empty
  const growSlots = () => {
    const cap = Math.max(64, slotCap * 2);
    const g32 = (a: Int32Array) => {
      const b = new Int32Array(cap);
      b.set(a.subarray(0, slotN));
      return b;
    };
    sKey = g32(sKey);
    sEa = g32(sEa);
    sEb = g32(sEb);
    sCi = g32(sCi);
    sPos = g32(sPos);
    const sc = new Float64Array(cap);
    sc.set(sScore.subarray(0, slotN));
    sScore = sc;
    slotCap = cap;
  };
  const hashOf = (key: number) => Math.imul(key, 0x9e3779b1) >>> (32 - hashBits);
  const rehash = () => {
    hashBits++;
    hashTab = new Int32Array(1 << hashBits);
    const mask = (1 << hashBits) - 1;
    for (let t = 0; t < slotN; t++) {
      let pos = hashOf(sKey[t]);
      while (hashTab[pos] !== 0) pos = (pos + 1) & mask;
      hashTab[pos] = t + 1;
      sPos[t] = pos;
    }
  };
  const mergeScore = (s: number, inf: number) => s * (inf - P.delta) - (1 - s) * P.mismatch - P.segPenalty;

  /**
   * Aligns rows [r0, r1) × diagonals [dLo, dHi]; returns the best alignments (non-overlapping).
   * With jMin/jMax/iMin the alignments stay inside β [jMin, jMax) and start no earlier than α iMin.
   */
  const align = (r0: number, r1: number, dLo: number, dHi: number, jMin = 0, jMax = m, iMin = 0) => {
    const W = dHi - dLo + 1;
    const rows = r1 - r0;
    ensure(rows * W);
    cells += rows * W;
    slotN = 0;
    // An alignment begins at a cell of the band, or — by a merge move from nothing — up to K−1
    // rows above one or K−1 diagonals beside the band: (α hi, β hj) is the key
    // (hi − r0 + KO)·WW + (hj − hi − dLo + KO), one number instead of two in every cell.
    const KO = K - 1,
      WW = W + 2 * KO;
    // paths are traced only from real searches (pieces, learning); a null search needs none
    const keepPath = ctl.split || !!ctl.learned;
    let lastKey = -1,
      lastSlot = -1;
    // merge moves need lengths and first letters of joined words: read from arrays, not strings
    const { len: KL, first: KF } = kernel.tables();
    const K1 = K - 1,
      AX = A.cat,
      AF = A.catF,
      AL = A.catL,
      BF = B.catF,
      BL = B.catL,
      BM = B.mm;
    for (let ii = 0; ii < rows; ii++) {
      const i = r0 + ii;
      const ca = A.c[i];
      // this row's joined α words (q = 2 … K): first letter (−2: none), length, lexicon id
      const fca = KF[ca],
        la = KL[ca],
        tolA = Math.max(2, la >> 2);
      let rowMask = letterBit(fca) << 16;
      for (let q = 2; q <= K; q++) {
        const x = i - q + 1 >= iMin ? AX[q - 2][i] : -1;
        rowJF[q] = x >= 0 ? AF[i * K1 + q - 2] : -2;
        rowJL[q] = AL[i * K1 + q - 2];
        rowJX[q] = x;
        if (x >= 0) rowMask |= letterBit(rowJF[q]);
      }
      // this row's similarities, as an array indexed by β class
      const ia = info[ca];
      const n0 = nb.start[ca],
        n1 = nb.start[ca + 1];
      rowSim[ca] = 1;
      for (let t = n0; t < n1; t++) rowSim[nb.ys[t]] = nb.ss[t];
      const rowKey = (ii + KO) * WW + KO; // key of (i, i + dLo + k) is rowKey + k
      for (let k = 0; k < W; k++) {
        const j = i + dLo + k;
        const idx = ii * W + k;
        if (j < jMin || j >= jMax) {
          H[idx] = 0;
          E[idx] = NEG;
          F[idx] = NEG;
          oH[idx] = oE[idx] = oF[idx] = rowKey + k;
          if (keepPath) tbH[idx] = 0;
          continue;
        }
        const cb = B.c[j];
        let h = 0,
          ho = rowKey + k,
          tb = 0;
        const sv = rowSim[cb];
        const sd = sv > 0 ? sv * ((ia + info[cb]) / 2 - P.delta) - (1 - sv) * P.mismatch : -P.mismatch;
        const pd = ii > 0 ? H[idx - W] : 0;
        if ((pd > 0 ? pd : 0) + sd > 0) {
          h = (pd > 0 ? pd : 0) + sd;
          tb = 1;
          if (pd > 0) ho = oH[idx - W];
        }
        let e = NEG,
          eo = rowKey + k,
          te = 0;
        if (k > 0) {
          const p = idx - 1;
          const open = H[p] - P.gapOpen,
            ext = E[p] - P.gapExtend;
          if (open >= ext) {
            e = open;
            eo = oH[p];
          } else {
            e = ext;
            eo = oE[p];
            te = 1;
          }
        }
        let f = NEG,
          fo = rowKey + k,
          tf = 0;
        if (ii > 0 && k + 1 < W) {
          const p = idx - W + 1;
          const open = H[p] - P.gapOpen,
            ext = F[p] - P.gapExtend;
          if (open >= ext) {
            f = open;
            fo = oH[p];
          } else {
            f = ext;
            fo = oF[p];
            tf = 1;
          }
        }
        if (e > h) {
          h = e;
          ho = eo;
          tb = 2;
        }
        if (f > h) {
          h = f;
          ho = fo;
          tb = 3;
        }
        if (K > 1 && (BM[j] & rowMask) !== 0) {
          const fcb = KF[cb],
            jb = j * K1 - 2;
          for (let q = 2; q <= K; q++) {
            // α words i-q+1 … i ↔ β word j
            if (rowJF[q] === fcb) {
              const lb = KL[cb];
              if (Math.abs(rowJL[q] - lb) <= Math.max(2, lb >> 2)) {
                const s = kernel.joined(rowJX[q], cb);
                if (s >= 0.5) {
                  const pr = ii - q,
                    pk = k + q - 1;
                  const prev = pr >= 0 && pk < W ? H[pr * W + pk] : 0;
                  const v = (prev > 0 ? prev : 0) + mergeScore(s, info[cb]);
                  if (v > h) {
                    h = v;
                    tb = 10 + q;
                    // begun at (i − q + 1, j) if not before
                    ho = prev > 0 ? oH[pr * W + pk] : rowKey + k + q - 1 - (q - 1) * WW;
                  }
                }
              }
            }
            // α word i ↔ β words j-q+1 … j
            if (BF[jb + q] === fca && j - q + 1 >= jMin && Math.abs(BL[jb + q] - la) <= tolA) {
              const xb = B.cat[q - 2][j];
              const s = kernel.joined(ca, xb);
              if (s >= 0.5) {
                const pr = ii - 1,
                  pk = k - q + 1;
                const prev = pr >= 0 && pk >= 0 ? H[pr * W + pk] : 0;
                const v = (prev > 0 ? prev : 0) + mergeScore(s, info[ca]);
                if (v > h) {
                  h = v;
                  tb = 20 + q;
                  // begun at (i, j − q + 1) if not before
                  ho = prev > 0 ? oH[pr * W + pk] : rowKey + k - q + 1;
                }
              }
            }
          }
        }
        if (h <= 0) {
          h = 0;
          ho = rowKey + k;
          tb = 0;
        }
        H[idx] = h;
        oH[idx] = ho;
        E[idx] = e;
        oE[idx] = eo;
        F[idx] = f;
        oF[idx] = fo;
        if (keepPath) {
          tbH[idx] = tb;
          tbE[idx] = te;
          tbF[idx] = tf;
        }
        if (h >= minReport) {
          // keep the best cell per origin (as a Map keyed by the origin would, in the same order)
          let t = -1;
          if (ho === lastKey) t = lastSlot;
          else {
            const mask = (1 << hashBits) - 1;
            let pos = hashOf(ho);
            for (;;) {
              const v = hashTab[pos];
              if (v === 0) break;
              if (sKey[v - 1] === ho) {
                t = v - 1;
                break;
              }
              pos = (pos + 1) & mask;
            }
            if (t < 0) {
              if (slotN === slotCap) growSlots();
              t = slotN++;
              sKey[t] = ho;
              sScore[t] = -Infinity;
              hashTab[pos] = t + 1;
              sPos[t] = pos;
              if (slotN * 2 > 1 << hashBits) rehash();
            }
            lastKey = ho;
            lastSlot = t;
          }
          if (h > sScore[t]) {
            sScore[t] = h;
            sEa[t] = i;
            sEb[t] = j;
            sCi[t] = idx;
          }
        }
      }
      rowSim[ca] = 0;
      for (let t = n0; t < n1; t++) rowSim[nb.ys[t]] = 0;
    }
    const cand: (Hsp & { ci: number })[] = new Array(slotN);
    for (let t = 0; t < slotN; t++) {
      const key = sKey[t];
      const row = Math.floor(key / WW);
      const hi = row - KO + r0;
      cand[t] = { sa: hi, sb: hi + (key - row * WW) - KO + dLo, ea: sEa[t], eb: sEb[t], score: sScore[t], ci: sCi[t] };
      hashTab[sPos[t]] = 0;
    }
    cand.sort((x, y) => y.score - x.score);
    const out: (Hsp & { ci: number })[] = [];
    for (const c of cand) if (!out.some(o => overlapBoth(o, c))) out.push(c);
    return { out, W, r0, dLo };
  };

  /** Path of an alignment ending at buffer cell ci: aligned steps with their scores. */
  const trace = (ci: number, W: number, r0: number, dLo: number) => {
    const steps: Step[] = [];
    let state = 0; // 0 H, 1 E, 2 F
    let idx = ci;
    for (let guard = 0; guard < 1_000_000; guard++) {
      const ii = Math.floor(idx / W),
        k = idx - ii * W;
      const i = r0 + ii,
        j = i + dLo + k;
      if (state === 0) {
        const t = tbH[idx];
        if (t === 0) break;
        if (t === 1) {
          const sv = nb.sim(A.c[i], B.c[j]);
          steps.push({ a0: i, a1: i, b0: j, b1: j, s: sigma(A.c[i], B.c[j]), m: sv > 0 ? sv * (info[A.c[i]] + info[B.c[j]]) : 0, o: sv >= 1 ? '=' : sv > 0 ? '~' : 'x' });
          if (ii === 0 || H[idx - W] <= 0) break;
          idx -= W;
        } else if (t === 2) state = 1;
        else if (t === 3) state = 2;
        else if (t > 20) {
          const q = t - 20;
          const xb = B.cat[q - 2][j];
          const sj = kernel.joined(A.c[i], xb);
          let infB = 0;
          for (let t2 = j - q + 1; t2 <= j; t2++) infB += info[B.c[t2]];
          steps.push({ a0: i, a1: i, b0: j - q + 1, b1: j, s: mergeScore(sj, info[A.c[i]]), m: sj * (info[A.c[i]] + infB), o: String.fromCharCode(64 + q) });
          const pr = ii - 1,
            pk = k - q + 1;
          if (pr < 0 || pk < 0 || H[pr * W + pk] <= 0) break;
          idx = pr * W + pk;
        } else {
          const q = t - 10;
          const xa = A.cat[q - 2][i];
          const sj = kernel.joined(xa, B.c[j]);
          let infA = 0;
          for (let t2 = i - q + 1; t2 <= i; t2++) infA += info[A.c[t2]];
          steps.push({ a0: i - q + 1, a1: i, b0: j, b1: j, s: mergeScore(sj, info[B.c[j]]), m: sj * (infA + info[B.c[j]]), o: String(q) });
          const pr = ii - q,
            pk = k + q - 1;
          if (pr < 0 || pk >= W || H[pr * W + pk] <= 0) break;
          idx = pr * W + pk;
        }
      } else if (state === 1) {
        // β word j unmatched (gap in α)
        const ext = tbE[idx] === 1;
        steps.push({ a0: i + 1, a1: i, b0: j, b1: j, s: -(ext ? P.gapExtend : P.gapOpen), o: 'b' });
        idx -= 1;
        state = ext ? 1 : 0;
      } else {
        const ext = tbF[idx] === 1;
        steps.push({ a0: i, a1: i, b0: j + 1, b1: j, s: -(ext ? P.gapExtend : P.gapOpen), o: 'a' });
        idx -= W - 1;
        state = ext ? 2 : 0;
      }
    }
    return steps.reverse();
  };

  /**
   * An alignment is reported as pieces. It is cut where one witness has GAP_SPLIT or more words
   * the other lacks (a commentary between two quotations, say); long ones are also cut at
   * sentence or verse ends (or every MAXP words). Pieces keep the whole alignment's E-value.
   *
   * At a cut of the first kind the two edges are trimmed: what the path set opposite each
   * other on its way into and out of the gap — unrelated words, a chance "erat" — belongs to
   * neither quotation. An edge is taken back to the lowest point of the running score, but not
   * past TRIM bits of matched words: in two versions of one text the words beside a gap differ
   * but do correspond, and stay. (The ends of the alignment itself need no trimming: a local
   * alignment never begins or ends with a loss.)
   */
  const LONG = 60,
    TARGET = 18,
    MAXP = 120,
    GAP_SPLIT = P.gapSplit,
    PIECE_MIN = P.pieceMin,
    TRIM = P.trim,
    TRIM_LEN = P.trimLen,
    BRIDGE = P.bridge;
  const pieces = (h: Hsp, steps: Step[]): Hsp[] => {
    if (!ctl.split || steps.length === 0) return [h];
    const long = h.ea - h.sa + 1 > LONG;
    const out: Hsp[] = [];
    /** Steps from … to (both pairs) as a piece. */
    const finish = (from: number, to: number, trimStart: boolean, trimEnd: boolean) => {
      if (trimStart) {
        // begin after the lowest point the running score reaches before TRIM bits have been matched
        let run = 0,
          min = 0,
          pos = 0,
          at = from;
        let words = 0,
          cut = 0;
        for (let k = from; k <= to && pos < TRIM; k++) {
          const v = steps[k].s;
          run += v;
          if (v > 0) pos += v;
          words++;
          if (run <= min && pos < TRIM) {
            min = run;
            at = k + 1;
            cut = words;
          }
        }
        // a long weak edge, or one after which α begins a new sentence or verse
        if (cut >= TRIM_LEN || (cut > 0 && at <= to && ctl.breaksA && ctl.breaksA[steps[at].a0 - 1])) from = at;
      }
      if (trimEnd && from <= to) {
        // and end likewise, read from the other side
        let run = 0,
          min = 0,
          pos = 0,
          at = to;
        let words = 0,
          cut = 0;
        for (let k = to; k >= from && pos < TRIM; k--) {
          const v = steps[k].s;
          run += v;
          if (v > 0) pos += v;
          words++;
          if (run <= min && pos < TRIM) {
            min = run;
            at = k - 1;
            cut = words;
          }
        }
        if (cut >= TRIM_LEN || (cut > 0 && at >= from && ctl.breaksA && ctl.breaksA[steps[at].a1])) to = at;
      }
      if (from > to) return;
      let score = 0,
        matched = 0,
        pairs = 0,
        ops = '';
      for (let k = from; k <= to; k++) {
        const st = steps[k];
        score += st.s;
        matched += st.m ?? 0;
        if (st.a1 >= st.a0 && st.b1 >= st.b0) pairs++;
        ops += st.o;
      }
      if (score >= PIECE_MIN && pairs >= 2) out.push({ sa: steps[from].a0, sb: steps[from].b0, ea: steps[to].a1, eb: steps[to].b1, score, matched, ops, steps, from, to });
    };
    /** The steps lo … hi as pieces; `edgeL`/`edgeR`: the stretch begins/ends at a cut. */
    const stretch = (lo: number, hi: number, edgeL: boolean, edgeR: boolean) => {
      let start = -1, // first step of the piece being gathered
        last = -1, // its last pair so far
        afterGap = edgeL, // it began after a cut at a gap
        gapA = 0, // words of α (β) alone since the last pair
        gapB = 0;
      for (let k = lo; k <= hi; k++) {
        const st = steps[k];
        const onlyB = st.a1 < st.a0,
          onlyA = st.b1 < st.b0;
        if (onlyA || onlyB) {
          if (start >= 0) {
            if (onlyB) gapB++;
            else gapA++;
          }
          continue;
        }
        if (start >= 0 && (gapA >= GAP_SPLIT || gapB >= GAP_SPLIT)) {
          finish(start, last, afterGap, true);
          start = -1;
          afterGap = true;
        }
        if (start < 0) start = k;
        gapA = gapB = 0;
        last = k;
        const len = st.a1 - steps[start].a0 + 1;
        if ((long && len >= TARGET && ctl.breaksA && ctl.breaksA[st.a1]) || len >= MAXP) {
          finish(start, last, afterGap, false);
          start = -1;
          afterGap = false;
        }
      }
      if (start >= 0) finish(start, last, afterGap, edgeR);
    };
    // Bridges: BRIDGE or more steps in a row without a word that matches (words set opposite
    // each other that have nothing in common, words of one witness alone). A local alignment
    // crosses such a stretch when what lies on both sides is strong enough to pay for it — two
    // quotations with other matter between them. The bridge belongs to neither.
    let lo = 0,
      run = 0,
      runStart = 0,
      cutBefore = false;
    for (let k = 0; k < steps.length; k++) {
      const st = steps[k];
      if (st.s > 0 && st.a1 >= st.a0 && st.b1 >= st.b0) {
        if (BRIDGE > 0 && run >= BRIDGE && runStart > lo) {
          stretch(lo, runStart - 1, cutBefore, true);
          lo = k;
          cutBefore = true;
        }
        run = 0;
      } else {
        if (run === 0) runStart = k;
        run++;
      }
    }
    stretch(lo, steps.length - 1, cutBefore, false);
    return out;
  };

  const hsps: Hsp[] = [];
  const pieceList: Hsp[] = [];
  const emit = (res: ReturnType<typeof align>) => {
    for (const h of res.out) {
      hsps.push({ sa: h.sa, ea: h.ea, sb: h.sb, eb: h.eb, score: h.score });
      const wantLearn = !!ctl.learned && h.score >= (ctl.learnMin ?? 25);
      const steps = (ctl.split && h.score >= (ctl.pieceFloor ?? 0)) || wantLearn ? trace(h.ci, res.W, res.r0, res.dLo) : [];
      if (wantLearn) {
        const rec: Learned = { score: h.score, pos: [], xs: [], ys: [] };
        for (const st of steps)
          if (st.a0 === st.a1 && st.b0 === st.b1) {
            rec.pos.push(st.a0);
            rec.xs.push(A.c[st.a0]);
            rec.ys.push(B.c[st.b0]);
          }
        ctl.learned!.push(rec);
      }
      if (ctl.split && h.score >= (ctl.pieceFloor ?? 0)) {
        const ps = pieces(h, steps);
        for (const p of ps) {
          p.parent = h.score; // the evidence is the whole alignment's score
          pieceList.push(p);
        }
      }
    }
  };
  // given rectangles: every cell of each (the band of diagonals that covers it, clipped to it)
  const alignRegion = (g: number) => {
    const r = ctl.regions![g];
    if (r.a1 <= r.a0 || r.b1 <= r.b0) return;
    emit(align(r.a0, r.a1, r.b0 - (r.a1 - 1), r.b1 - 1 - r.a0, r.b0, r.b1, r.a0));
  };
  const alignCluster = (cl: Cluster) => {
    if (cl.i1 - cl.i0 < CHUNK) {
      // short cluster (most are chance hits): tight region first, wider only if the best alignment reaches its edge
      let d0 = Infinity,
        d1 = -Infinity;
      for (const g of cl.segs) {
        d0 = Math.min(d0, segD[g]);
        d1 = Math.max(d1, segD[g]);
      }
      let r0 = Math.max(0, cl.i0 - 12),
        r1 = Math.min(n, cl.i1 + 13),
        dLo = d0 - 8,
        dHi = d1 + 8;
      let res = align(r0, r1, dLo, dHi);
      const top = res.out[0];
      if (top && top.score >= P.trigger && ((top.sa <= r0 && r0 > 0) || (top.ea >= r1 - 1 && r1 < n) || top.sb - top.sa <= dLo || top.eb - top.ea >= dHi)) {
        r0 = Math.max(0, cl.i0 - 4 * MARGIN);
        r1 = Math.min(n, cl.i1 + 4 * MARGIN + 1);
        dLo = d0 - 2 * BANDM;
        dHi = d1 + 2 * BANDM;
        res = align(r0, r1, dLo, dHi);
      }
      emit(res);
      return;
    }
    const lo = Math.max(0, cl.i0 - MARGIN),
      hi = Math.min(n, cl.i1 + MARGIN + 1);
    for (let a = lo; a < hi; a += CHUNK) {
      const b = Math.min(hi, a + CHUNK + OVERLAP);
      let d0 = Infinity,
        d1 = -Infinity;
      for (const g of cl.segs)
        if (segI1[g] >= a - MARGIN && segI0[g] <= b + MARGIN) {
          d0 = Math.min(d0, segD[g]);
          d1 = Math.max(d1, segD[g]);
        }
      if (!isFinite(d0)) continue;
      let dLo = d0 - BANDM,
        dHi = d1 + BANDM;
      if (dHi - dLo > 800) {
        const mid = Math.round((d0 + d1) / 2);
        dLo = mid - 400;
        dHi = mid + 400;
      }
      emit(align(a, b, dLo, dHi));
      if (b >= hi) break;
    }
  };
  if (ctl.units) {
    // one part of a search: the units listed, each with what it gave
    const out: UnitOut[] = [];
    const L = ctl.learned;
    for (let t = 0; t < ctl.units.length; t++) {
      if ((t & 15) === 0) ctl.cancel();
      const q = ctl.units[t];
      const h0 = hsps.length,
        p0 = pieceList.length,
        l0 = L ? L.length : 0,
        c0 = cells;
      if (ctl.regions) alignRegion(q);
      else alignCluster(clusters[q]);
      out.push({ q, cells: cells - c0, hsps: hsps.slice(h0), pieces: pieceList.slice(p0), learned: L ? L.slice(l0) : [] });
      // past the budget the whole search has stopped too, at this unit or before it
      if (!ctl.regions && cells > CELL_BUDGET) break;
    }
    return out;
  }
  if (ctl.regions)
    for (let g = 0; g < ctl.regions.length; g++) {
      if ((g & 15) === 0) ctl.cancel();
      alignRegion(g);
    }
  for (let q = 0; q < clusters.length; q++) {
    if ((q & 31) === 0) {
      ctl.cancel();
      ctl.progress?.(q / Math.max(1, clusters.length));
    }
    alignCluster(clusters[q]);
    if (cells > CELL_BUDGET) break;
  }
  // pieces: strongest alignment first; where two describe the same words, `Tidy` keeps the
  // stronger whole and of the other what lies outside it (the same parallel is found more than
  // once: clusters overlap, and long ones are aligned in overlapping chunks)
  if (ctl.split) pieceList.sort((x, y) => (y.parent ?? 0) - (x.parent ?? 0) || y.score - x.score || x.sa - y.sa);
  return { hsps: dedupe(hsps, (x, y) => y.score - x.score), pieces: ctl.split ? pieceList : [], seeds: S, regions: ctl.regions ? ctl.regions.length : clusters.length, cells };
}

/**
 * Keeps reported pieces apart. Pieces are added strongest first; of a piece that shares words
 * with one already kept — in both witnesses — only the steps that lie outside it stay, as
 * pieces of their own if they still align two words or more. So no word pair is reported
 * twice, and what a weaker alignment has beyond the stronger one (the first words of a text
 * before a chunk begins, the end of a verse) is not lost with it.
 */
class Tidy {
  private bucket = new Map<number, Hsp[]>();
  private static BK = 64;
  constructor(private pieceMin: number) {}
  add(h: Hsp): Hsp[] {
    if (!h.steps || h.from === undefined || h.to === undefined) {
      // no path (not cut into pieces): kept unless it repeats a stronger one
      if (this.near(h).some(o => overlapBoth(o, h))) return [];
      this.index(h);
      return [h];
    }
    let parts: [number, number][] = [[h.from, h.to]];
    for (const o of this.near(h)) {
      if (o.ea < h.sa || o.sa > h.ea || o.eb < h.sb || o.sb > h.eb) continue;
      const next: [number, number][] = [];
      for (const [f, t] of parts) {
        let run = -1;
        for (let k = f; k <= t; k++) {
          const st = h.steps[k];
          const inA = st.a1 >= st.a0 && st.a0 <= o.ea && st.a1 >= o.sa;
          const inB = st.b1 >= st.b0 && st.b0 <= o.eb && st.b1 >= o.sb;
          if (inA || inB) {
            if (run >= 0) next.push([run, k - 1]);
            run = -1;
          } else if (run < 0) run = k;
        }
        if (run >= 0) next.push([run, t]);
      }
      parts = next;
      if (parts.length === 0) return [];
    }
    const out: Hsp[] = [];
    for (let [f, t] of parts) {
      const whole = f === h.from && t === h.to;
      if (!whole) {
        // a new edge begins and ends with words that match
        const weak = (k: number) => {
          const st = h.steps![k];
          return st.a1 < st.a0 || st.b1 < st.b0 || st.s <= 0;
        };
        if (f !== h.from) while (f <= t && weak(f)) f++;
        if (t !== h.to) while (t >= f && weak(t)) t--;
        if (f > t) continue;
      }
      let score = 0,
        matched = 0,
        pairs = 0,
        ops = '';
      for (let k = f; k <= t; k++) {
        const st = h.steps[k];
        score += st.s;
        matched += st.m ?? 0;
        if (st.a1 >= st.a0 && st.b1 >= st.b0) pairs++;
        ops += st.o;
      }
      if (!whole && (pairs < 2 || score < this.pieceMin)) continue;
      const piece: Hsp = { sa: h.steps[f].a0, sb: h.steps[f].b0, ea: h.steps[t].a1, eb: h.steps[t].b1, score, matched, ops, parent: h.parent, steps: h.steps, from: f, to: t };
      this.index(piece);
      out.push(piece);
    }
    return out;
  }
  private near(h: Hsp): Hsp[] {
    const seen = new Set<Hsp>();
    for (let b = (h.sa / Tidy.BK) | 0; b <= ((h.ea / Tidy.BK) | 0); b++) for (const o of this.bucket.get(b) ?? []) seen.add(o);
    return [...seen];
  }
  private index(h: Hsp) {
    for (let b = (h.sa / Tidy.BK) | 0; b <= ((h.ea / Tidy.BK) | 0); b++) {
      let l = this.bucket.get(b);
      if (!l) this.bucket.set(b, (l = []));
      l.push(h);
    }
  }
}

/** Removes alignments that repeat a stronger one (regions and chunks overlap). */
/**
 * Indices of the ungapped pieces ordered by α start, then diagonal, then index — the order of
 * a stable sort on (start, diagonal). The three are packed into one number below 2⁵³ and sorted
 * as a typed array, which is several times faster than a comparator; when they do not fit
 * (witnesses of millions of words), the comparator is used.
 */
export function orderByStartDiagonal(i0: ArrayLike<number>, d: ArrayLike<number>): Int32Array {
  const G = i0.length;
  const out = new Int32Array(G);
  if (G === 0) return out;
  let minI = Infinity,
    maxI = -Infinity,
    minD = Infinity,
    maxD = -Infinity;
  for (let g = 0; g < G; g++) {
    if (i0[g] < minI) minI = i0[g];
    if (i0[g] > maxI) maxI = i0[g];
    if (d[g] < minD) minD = d[g];
    if (d[g] > maxD) maxD = d[g];
  }
  const W = maxD - minD + 1;
  if ((maxI - minI + 1) * W * G <= Number.MAX_SAFE_INTEGER) {
    const keys = new Float64Array(G);
    for (let g = 0; g < G; g++) keys[g] = ((i0[g] - minI) * W + (d[g] - minD)) * G + g;
    keys.sort();
    for (let g = 0; g < G; g++) out[g] = keys[g] % G;
    return out;
  }
  const idx = Array.from({ length: G }, (_, g) => g).sort((a, b) => i0[a] - i0[b] || d[a] - d[b]);
  for (let g = 0; g < G; g++) out[g] = idx[g];
  return out;
}

function dedupe(list: Hsp[], cmp: (x: Hsp, y: Hsp) => number): Hsp[] {
  list.sort(cmp);
  const kept: Hsp[] = [];
  const bucket = new Map<number, Hsp[]>();
  const BK = 64;
  for (const h of list) {
    let dup = false;
    for (let b = (h.sa / BK) | 0; b <= ((h.ea / BK) | 0) && !dup; b++) {
      const l = bucket.get(b);
      if (l)
        for (const o of l)
          if (overlapBoth(o, h)) {
            dup = true;
            break;
          }
    }
    if (dup) continue;
    kept.push(h);
    for (let b = (h.sa / BK) | 0; b <= ((h.ea / BK) | 0); b++) {
      let l = bucket.get(b);
      if (!l) bucket.set(b, (l = []));
      l.push(h);
    }
  }
  return kept;
}

/** Two alignments describe the same parallel when each overlaps the other by half on both sides. */
function overlapBoth(a: Hsp, b: Hsp): boolean {
  const oa = Math.min(a.ea, b.ea) - Math.max(a.sa, b.sa) + 1;
  if (oa <= 0) return false;
  const ob = Math.min(a.eb, b.eb) - Math.max(a.sb, b.sb) + 1;
  if (ob <= 0) return false;
  const la = Math.min(a.ea - a.sa, b.ea - b.sa) + 1;
  const lb = Math.min(a.eb - a.sb, b.eb - b.sb) + 1;
  return oa >= 0.5 * la && ob >= 0.5 * lb;
}

interface NullModel {
  lambda: number;
  u: number;
  rateU: number;
  scores: number[];
  /** replicates, in units of the real search space */
  R: number;
}

/** Null-tail model: E(S) from shuffled searches (empirical where dense, exponential tail beyond). */
function fitNull(scores: number[], R: number): NullModel {
  scores.sort((a, b) => b - a);
  const K = Math.min(scores.length, 200);
  if (K < 10) {
    // too few chance alignments to fit: theoretical log-odds decay, anchored conservatively
    const u = scores.length ? scores[scores.length - 1] : 12;
    return { lambda: Math.LN2, u, rateU: Math.max(1, scores.length) / R, scores, R };
  }
  const u = scores[K - 1];
  let mean = 0;
  for (let k = 0; k < K - 1; k++) mean += scores[k] - u;
  mean /= Math.max(1, K - 1);
  const lambda = Math.max(0.15, Math.min(1.5, 1 / Math.max(1e-6, mean)));
  return { lambda, u, rateU: K / R, scores, R };
}

function eValueOf(S: number, model: NullModel, _R?: number) {
  if (S >= model.u || model.scores.length < 10) return model.rateU * Math.exp(-model.lambda * (S - model.u));
  let lo = 0,
    hi = model.scores.length; // sorted descending
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (model.scores[mid] >= S) lo = mid + 1;
    else hi = mid;
  }
  return lo / model.R;
}

/**
 * Correspondences learned from the alignments themselves, as substitution matrices are
 * learned from aligned blocks in biology: two words of different classes that the
 * significant alignments (E ≤ 10⁻³) set opposite each other at least three times, and
 * in at least a quarter of either word's aligned occurrences, become similar
 * (s = 0.4 + 0.5 · that share, at most 0.9). Captures dialect pairs (ⲁⲩⲱ ~ ⲟⲩⲟϩ),
 * synonyms and a scribe's spelling habits that the orthographic kernel cannot see.
 */
function learnCorrespondences(recs: Learned[], model: NullModel, R: number, cls: Classes, nb: Neighbors, n: number) {
  const seen = new Uint8Array(n);
  const cx = new Map<number, number>(),
    cy = new Map<number, number>(),
    cxy = new Map<number, number>();
  const BIG = 16777216;
  recs.sort((a, b) => b.score - a.score);
  for (const r of recs) {
    if (eValueOf(r.score, model, R) > 1e-3) continue;
    for (let k = 0; k < r.pos.length; k++) {
      if (seen[r.pos[k]]) continue;
      seen[r.pos[k]] = 1;
      const x = r.xs[k],
        y = r.ys[k];
      cx.set(x, (cx.get(x) || 0) + 1);
      cy.set(y, (cy.get(y) || 0) + 1);
      if (x !== y) cxy.set(x * BIG + y, (cxy.get(x * BIG + y) || 0) + 1);
    }
  }
  const pairs = new Map<number, Map<number, number>>();
  const list: { a: string; b: string; n: number; s: number }[] = [];
  cxy.forEach((c, key) => {
    if (c < 3) return;
    const x = Math.floor(key / BIG),
      y = key - x * BIG;
    const share = c / Math.min(cx.get(x) || 1, cy.get(y) || 1);
    if (share < 0.25) return;
    const s = Math.min(0.9, 0.4 + 0.5 * share);
    if (nb.sim(x, y) >= s) return;
    let m = pairs.get(x);
    if (!m) pairs.set(x, (m = new Map()));
    m.set(y, s);
    list.push({ a: cls.surface[x] ?? cls.lex.str[x], b: cls.surface[y] ?? cls.lex.str[y], n: c, s: Math.round(s * 100) / 100 });
  });
  list.sort((p, q) => q.n - p.n || q.s - p.s);
  return { pairs, list: list.slice(0, 60) };
}

/**
 * The rectangles between neighbouring parallels: the heaviest chain of reported alignments
 * that advance in both witnesses (by score), and what lies between each two of them — also
 * before the first and after the last. Only gaps with at least two words on both sides and at
 * most `maxSide` on either are kept.
 */
function gapRegions(hits: readonly SiaHit[], nA: number, nB: number, maxSide: number): Region[] {
  const H = hits.length;
  const order = Array.from({ length: H }, (_, i) => i).sort((x, y) => hits[x].sa - hits[y].sa || hits[x].sb - hits[y].sb);
  const f = new Float64Array(H);
  const prev = new Int32Array(H).fill(-1);
  const LOOKBACK = 400;
  let end = -1;
  for (let x = 0; x < H; x++) {
    const h = hits[order[x]];
    let best = 0,
      bp = -1;
    for (let y = x - 1; y >= 0 && x - y <= LOOKBACK; y--) {
      const o = hits[order[y]];
      if (o.ea < h.sa && o.eb < h.sb && f[y] > best) {
        best = f[y];
        bp = y;
      }
    }
    f[x] = best + h.score;
    prev[x] = bp;
    if (end < 0 || f[x] > f[end]) end = x;
  }
  const chain: SiaHit[] = [];
  for (let x = end; x >= 0; x = prev[x]) chain.push(hits[order[x]]);
  chain.reverse();
  const out: Region[] = [];
  const add = (a0: number, a1: number, b0: number, b1: number) => {
    const la = a1 - a0,
      lb = b1 - b0;
    if (la >= 2 && lb >= 2 && la <= maxSide && lb <= maxSide) out.push({ a0, a1, b0, b1 });
  };
  let pa = 0,
    pb = 0;
  for (const h of chain) {
    add(pa, h.sa, pb, h.sb);
    pa = h.ea + 1;
    pb = h.eb + 1;
  }
  add(pa, nA, pb, nB);
  return out;
}

/**
 * Chance model of the second pass: how many alignments of at least S the gaps yield per
 * shuffle. Where enough chance alignments were seen, the decay of their scores is fitted as in
 * the first pass (maximum likelihood) and then lowered to the bottom of its one-sided 95 %
 * interval, so that a tail estimated from few scores errs on the side of caution; it is never
 * taken below the decay of the first pass (in a small rectangle chance scores fall off faster
 * than in the whole comparison). With fewer, the first pass's decay is used as it is. The rate
 * is never put below one alignment in all shuffles together.
 */
function fitAnchoredNull(scores: number[], R: number, lambdaMain: number, floor: number): NullModel {
  scores.sort((a, b) => b - a);
  const K = Math.min(scores.length, 200);
  if (K === 0) return { lambda: lambdaMain, u: floor, rateU: 1 / R, scores: [], R };
  const u = scores[K - 1];
  let lambda = lambdaMain;
  if (K >= 30) {
    let mean = 0;
    for (let k = 0; k < K - 1; k++) mean += scores[k] - u;
    mean /= K - 1;
    const fit = (1 / Math.max(1e-6, mean)) * (1 - 1.645 / Math.sqrt(K));
    lambda = Math.max(lambdaMain, Math.min(1.5, fit));
  }
  // from the K-th highest chance score on, an exponential tail; below it, the counts themselves
  return { lambda, u, rateU: K / R, scores, R };
}

// ─────────────────────────────────────────────────────────── the comparison ──
//
// A comparison is a few searches whose order is fixed: the search of α against β and, in the
// same pass, the null replicates (α against β shuffled); after learning, the same again; then
// the gaps between neighbouring parallels and their chance alignments. `siaSteps` is that
// order, written once. It hands out the searches batch by batch — those of a batch do not
// depend on each other — and the drivers below run them: `runSia` one after another in this
// thread, `runSiaParallel` on helper workers (each holding the same context, built from the
// same texts), the search of α against β split by its clusters. Both give the same result:
// the random draws are fixed (one stream per pass, replayed by whichever worker runs a
// replicate), the parts of a search are put back together in the order of its units, and
// nothing a search finds depends on which worker found it.

/** What every worker taking part in one comparison builds for itself, from the same texts. */
export interface SiaContext {
  P: SiaParams;
  cls: Classes;
  kernel: Kernel;
  nb: Neighbors;
  A: Side;
  B: Side;
  pieceFloor: number;
  breaksA?: Uint8Array;
  /** the neighbours with learned correspondences, and the list they were made from */
  extraKey?: string;
  nbExtra?: Neighbors;
  /** the null replicates' sides (the same in both passes: the shuffles are drawn afresh from the same seed) */
  nullSides?: { An: Side; Bn: Side }[];
  /** the second pass's chance draws: β words drawn at random for its regions, by replicate */
  drawCache?: { key: string; sides: Map<number, Side> };
}

const MIN_BITS = 8; // bits: anything weaker is never significant
const NULL_MAX = 25_000;

export function siaContext(tokensA: readonly Token[], tokensB: readonly Token[], params: Partial<SiaParams> = {}, breaksA?: Uint8Array): SiaContext {
  const P: SiaParams = { ...SIA_DEFAULTS, ...params };
  const cls = classify(tokensA, tokensB, P.nominaSacra);
  const kernel = new Kernel(cls.lex);
  const inA = new Uint8Array(cls.C),
    inB = new Uint8Array(cls.C);
  for (const c of cls.cA) inA[c] = 1;
  for (const c of cls.cB) inB[c] = 1;
  const nb = new Neighbors(cls.C, cls.lex.str, kernel, inA, inB);
  const A = makeSide(cls.cA, cls, P);
  const B = makeSide(cls.cB, cls, P);
  // In a large comparison far more is needed: the score at E ≤ 1 lies near 0.8 · log₂(n·m) bits
  // (Karlin–Altschul), so nothing below half of log₂(n·m) is ever reported.
  const pieceFloor = Math.max(MIN_BITS, 0.5 * Math.log2(Math.max(4, tokensA.length * tokensB.length)));
  return { P, cls, kernel, nb, A, B, pieceFloor, breaksA };
}

/**
 * A context as data that can be posted to a helper worker: typed arrays, the lexicon as one
 * string with the lengths of its entries, and the parameters. The helper rebuilds the same
 * context from it (`siaContextFrom`) instead of tokenising and classifying the texts again.
 */
export interface SiaContextData {
  P: SiaParams;
  lexText: string;
  lexLen: Int32Array;
  C: number;
  cA: Int32Array;
  cB: Int32Array;
  info: Float64Array;
  nb: { start: Int32Array; ys: Int32Array; ss: Float32Array };
  A: Side;
  B: Side;
  pieceFloor: number;
  breaksA?: Uint8Array;
}

export function siaContextData(ctx: SiaContext): SiaContextData {
  const str = ctx.cls.lex.str;
  const lexLen = new Int32Array(str.length);
  for (let k = 0; k < str.length; k++) lexLen[k] = str[k].length;
  return {
    P: ctx.P,
    lexText: str.join(''),
    lexLen,
    C: ctx.cls.C,
    cA: ctx.cls.cA,
    cB: ctx.cls.cB,
    info: ctx.cls.info,
    nb: ctx.nb.toArrays(),
    A: ctx.A,
    B: ctx.B,
    pieceFloor: ctx.pieceFloor,
    breaksA: ctx.breaksA,
  };
}

export function siaContextFrom(d: SiaContextData): SiaContext {
  const lex = new Lexicon();
  for (let k = 0, at = 0; k < d.lexLen.length; k++) {
    lex.intern(d.lexText.slice(at, at + d.lexLen[k]));
    at += d.lexLen[k];
  }
  const cls: Classes = { lex, C: d.C, surface: [], cA: d.cA, cB: d.cB, info: d.info };
  return { P: d.P, cls, kernel: new Kernel(lex), nb: Neighbors.fromArrays(d.nb), A: d.A, B: d.B, pieceFloor: d.pieceFloor, breaksA: d.breaksA };
}

/** Learned correspondences as a flat list (x, y, s, x, y, s …), in the order they were found. */
function flattenExtra(pairs: Map<number, Map<number, number>>): number[] {
  const out: number[] = [];
  pairs.forEach((m, x) => m.forEach((v, y) => out.push(x, y, v)));
  return out;
}

/** The neighbours a job searches with: the first pass's, or those with the learned correspondences. */
function neighborsFor(ctx: SiaContext, extra: readonly number[] | undefined): Neighbors {
  if (!extra || extra.length === 0) return ctx.nb;
  const key = extra.join(',');
  if (ctx.extraKey !== key || !ctx.nbExtra) {
    const pairs = new Map<number, Map<number, number>>();
    for (let k = 0; k + 2 < extra.length; k += 3) {
      let m = pairs.get(extra[k]);
      if (!m) pairs.set(extra[k], (m = new Map()));
      m.set(extra[k + 1], extra[k + 2]);
    }
    ctx.nbExtra = ctx.nb.withExtra(pairs);
    ctx.extraKey = key;
  }
  return ctx.nbExtra;
}

/** α and β (or a random stretch of α against at most NULL_MAX words of β shuffled) for every null replicate. */
function nullSidesOf(ctx: SiaContext): { An: Side; Bn: Side }[] {
  if (ctx.nullSides) return ctx.nullSides;
  const { P, cls, A } = ctx;
  const rnd = mulberry32(P.rngSeed * 2654435761);
  const nA = A.c.length,
    nB = cls.cB.length;
  const subA = Math.min(nA, NULL_MAX),
    subB = Math.min(nB, NULL_MAX);
  const out: { An: Side; Bn: Side }[] = [];
  for (let r = 0; r < P.nulls; r++) {
    let shuffled = P.nullModel === 'bigram' ? bigramShuffle(cls.cB, rnd) : fisherYates(cls.cB, rnd);
    if (subB < nB) shuffled = shuffled.slice(0, subB);
    const Bn = makeSide(shuffled, cls, P);
    let An = A;
    if (subA < nA) {
      const s0 = Math.floor(rnd() * (nA - subA + 1));
      An = makeSide(cls.cA.slice(s0, s0 + subA), cls, P);
    }
    out.push({ An, Bn });
  }
  return (ctx.nullSides = out);
}

/** The second pass's chance replicate r: β words drawn at random, as many as its regions span (one stream for all replicates). */
function drawSide(ctx: SiaContext, r: number, total: number): Side {
  const { P, cls } = ctx;
  const key = `${P.rngSeed}:${total}`;
  if (!ctx.drawCache || ctx.drawCache.key !== key) ctx.drawCache = { key, sides: new Map() };
  const hit = ctx.drawCache.sides.get(r);
  if (hit) return hit;
  const rnd2 = mulberry32((P.rngSeed + 104729) * 2654435761);
  const nB = cls.cB.length;
  // the replicates before this one used `total` draws each
  for (let k = 0, skip = r * total; k < skip; k++) rnd2();
  const draw = new Int32Array(total);
  for (let j = 0; j < total; j++) draw[j] = cls.cB[Math.floor(rnd2() * nB)];
  const side = makeSide(draw, cls, P);
  ctx.drawCache.sides.set(r, side);
  return side;
}

/** A search as the comparison asks for it (`siaSteps`); the drivers decide where it runs. */
type SiaTask =
  | { kind: 'real'; learn: boolean }
  | { kind: 'null'; r: number }
  | { kind: 'found'; regions: Region[] }
  | { kind: 'draw'; r: number; mapped: Region[]; total: number };
type SiaTaskResult = (SearchOut & { learned?: Learned[] }) | { scores: Float64Array };
interface SiaBatch {
  tasks: SiaTask[];
  /** learned correspondences in force (absent: none) */
  extra?: number[];
  /** progress: where the batch begins, and how much each of its tasks adds */
  base: number;
  span: number;
}

/** A job sent to a helper worker (and what it sends back). Everything in it can be cloned. */
export type SiaJob =
  | { kind: 'null'; r: number; extra?: number[] }
  | { kind: 'draw'; r: number; mapped: Region[]; total: number; extra?: number[] }
  | { kind: 'units'; mode: 'real' | 'found'; plan?: SearchPlan; regions?: Region[]; units: number[]; learn: boolean; extra?: number[] };
export type SiaJobResult = { scores: Float64Array } | { units: UnitOut[] };

const noCancel = () => {};

/** Runs one job (in a helper, or here when no helper can). */
export function execSiaJob(ctx: SiaContext, job: SiaJob, cancel: () => void = noCancel): SiaJobResult {
  const { P, cls, kernel, A, B } = ctx;
  const nbUse = neighborsFor(ctx, job.extra);
  if (job.kind === 'null') {
    const { An, Bn } = nullSidesOf(ctx)[job.r];
    const res = search(An, Bn, cls, kernel, nbUse, P, MIN_BITS, { cancel, split: false });
    return { scores: Float64Array.from(res.hsps, h => h.score) };
  }
  if (job.kind === 'draw') {
    const res = search(A, drawSide(ctx, job.r, job.total), cls, kernel, nbUse, P, MIN_BITS, { cancel, split: false, regions: job.mapped });
    return { scores: Float64Array.from(res.hsps, h => h.score) };
  }
  const learned: Learned[] | undefined = job.learn ? [] : undefined;
  const ctl: SearchControl =
    job.mode === 'real'
      ? { cancel, split: true, breaksA: ctx.breaksA, pieceFloor: ctx.pieceFloor, learned, learnMin: 25, plan: job.plan, units: job.units }
      : { cancel, split: true, breaksA: ctx.breaksA, regions: job.regions, units: job.units };
  return { units: searchUnits(A, B, cls, kernel, nbUse, P, MIN_BITS, ctl) };
}

/** Runs a task here, whole. */
function runTask(ctx: SiaContext, task: SiaTask, extra: number[] | undefined, cancel: () => void, progress?: (f: number) => void): SiaTaskResult {
  const { P, cls, kernel, A, B } = ctx;
  if (task.kind === 'real') {
    const learned: Learned[] | undefined = task.learn ? [] : undefined;
    const res = search(A, B, cls, kernel, neighborsFor(ctx, extra), P, MIN_BITS, {
      cancel,
      split: true,
      breaksA: ctx.breaksA,
      pieceFloor: ctx.pieceFloor,
      learned,
      learnMin: 25,
      progress,
    });
    return { ...res, learned };
  }
  if (task.kind === 'found') return search(A, B, cls, kernel, neighborsFor(ctx, extra), P, MIN_BITS, { cancel, split: true, breaksA: ctx.breaksA, regions: task.regions });
  return execSiaJob(ctx, { ...task, extra }, cancel) as { scores: Float64Array };
}

/** The comparison, as batches of searches (see above). */
function* siaSteps(ctx: SiaContext, options: SiaOptions): Generator<SiaBatch, { hits: SiaHit[]; stats: SiaStats }, SiaTaskResult[]> {
  const { P, cls, nb, A, B } = ctx;
  const R = P.nulls;
  // long witnesses: calibrate on random stretches of at most NULL_MAX words and scale the
  // expected counts by the search space (local-alignment E-values grow with n·m)
  const nA = A.c.length,
    nB = B.c.length;
  const scale = (nA / Math.min(nA, NULL_MAX)) * (nB / Math.min(nB, NULL_MAX));
  const passes = P.learn ? 2 : 1;
  const span = 0.85 / passes / (1 + R);
  let base = 0.08;

  function* runPass(learn: boolean, extra?: number[]): Generator<SiaBatch, { real: SearchOut; learned?: Learned[]; model: NullModel; nullCount: number }, SiaTaskResult[]> {
    const tasks: SiaTask[] = [{ kind: 'real', learn }];
    for (let r = 0; r < R; r++) tasks.push({ kind: 'null', r });
    const res = yield { tasks, extra, base, span };
    const real = res[0] as SearchOut & { learned?: Learned[] };
    const nullScores: number[] = [];
    for (let r = 0; r < R; r++) for (const v of (res[1 + r] as { scores: Float64Array }).scores) nullScores.push(v);
    base += span * (1 + R);
    return { real, learned: learn ? real.learned : undefined, model: fitNull(nullScores, Math.max(1, R) / scale), nullCount: nullScores.length };
  }

  let pass = yield* runPass(P.learn);
  let passCount = 1;
  let extra: number[] | undefined;
  let learnedOut: { a: string; b: string; n: number; s: number }[] | undefined;
  if (P.learn && pass.learned) {
    // ── substitution learning: words that the significant alignments keep putting opposite each other ──
    const L = learnCorrespondences(pass.learned, pass.model, Math.max(1, R), cls, nb, A.c.length);
    if (L.pairs.size >= 3) {
      extra = flattenExtra(L.pairs);
      pass = yield* runPass(false, extra);
      passCount = 2;
      learnedOut = L.list;
    }
  }
  const { real, model } = pass;
  // similarity: share of the two spans' information carried by the words matched across them
  const similarityOf = (h: Hsp) => {
    const infoBoth = A.infoPrefix[h.ea + 1] - A.infoPrefix[h.sa] + (B.infoPrefix[h.eb + 1] - B.infoPrefix[h.sb]);
    return h.matched !== undefined
      ? Math.max(0, Math.min(100, (100 * h.matched) / Math.max(1e-9, infoBoth)))
      : Math.max(0, Math.min(100, (100 * h.score) / Math.max(1e-9, (A.selfPrefix[h.ea + 1] - A.selfPrefix[h.sa] + B.selfPrefix[h.eb + 1] - B.selfPrefix[h.sb]) / 2)));
  };
  const hits: SiaHit[] = [];
  const tidy = new Tidy(P.pieceMin);
  for (const h of real.pieces) {
    const evalue = eValueOf(h.parent ?? h.score, model, Math.max(1, R));
    if (evalue > P.eValue) continue;
    for (const p of tidy.add(h)) hits.push({ sa: p.sa, ea: p.ea, sb: p.sb, eb: p.eb, score: p.score, similarity: similarityOf(p), evalue, ...(p.ops ? { ops: p.ops } : {}) });
  }
  hits.sort((x, y) => x.sa - y.sa || x.sb - y.sb);

  // ── second pass: the gaps between neighbouring parallels ──
  // Two parallels that follow each other in both witnesses bound a small rectangle: what α has
  // between them against what β has between them. Where the witnesses run side by side
  // (versions, dialects, a commentary that quotes in order) the missing parallels lie there,
  // too weak for a search of everything against everything. Each rectangle is aligned in
  // full, and so are the same stretches of α against random words of β; the chance scores of
  // these give the second pass a significance of its own. Its search space is thousands of
  // times smaller, so a much weaker alignment is already unlikely by chance.
  let anchoredStats: SiaStats['anchored'];
  if (P.anchored && hits.length > 0) {
    // smallest gaps first, up to a budget of cells (every cell is aligned once more per shuffle)
    const cellsOf = (g: Region) => (g.a1 - g.a0) * (g.a1 - g.a0 + g.b1 - g.b0 - 1);
    const regions: Region[] = [];
    let cellsR = 0;
    for (const g of gapRegions(hits, A.c.length, B.c.length, P.anchoredSide).sort((x, y) => cellsOf(x) - cellsOf(y))) {
      if (cellsR + cellsOf(g) > 600_000) break;
      cellsR += cellsOf(g);
      regions.push(g);
    }
    regions.sort((x, y) => x.a0 - y.a0);
    if (regions.length > 0) {
      // chance: the same stretches of α against words drawn at random from β
      const R2 = Math.max(8, Math.min(40, Math.floor(1_200_000 / Math.max(1, cellsR))));
      let total = 0;
      const mapped: Region[] = regions.map(g => {
        const r = { a0: g.a0, a1: g.a1, b0: total, b1: total + (g.b1 - g.b0) };
        total = r.b1;
        return r;
      });
      const tasks: SiaTask[] = [{ kind: 'found', regions }];
      for (let r = 0; r < R2; r++) tasks.push({ kind: 'draw', r, mapped, total });
      const res = yield { tasks, extra, base: 0.94, span: 0 };
      const found = res[0] as SearchOut;
      const nullScores: number[] = [];
      for (let r = 0; r < R2; r++) for (const v of (res[1 + r] as { scores: Float64Array }).scores) nullScores.push(v);
      const model2 = fitAnchoredNull(nullScores, R2, model.lambda, MIN_BITS);
      let reported = 0;
      for (const h of found.pieces) {
        const evalue = eValueOf(h.parent ?? h.score, model2);
        if (evalue > P.eValue) continue;
        for (const p of tidy.add(h)) {
          hits.push({ sa: p.sa, ea: p.ea, sb: p.sb, eb: p.eb, score: p.score, similarity: similarityOf(p), evalue, ...(p.ops ? { ops: p.ops } : {}), anchored: true });
          reported++;
        }
      }
      hits.sort((x, y) => x.sa - y.sa || x.sb - y.sb);
      let at = model2.u + Math.log(model2.rateU / P.eValue) / model2.lambda;
      if (!isFinite(at)) at = 0;
      anchoredStats = { regions: regions.length, cells: cellsR, candidates: found.hsps.length, reported, nulls: R2, scoreAtE: Math.max(at, MIN_BITS) };
    }
  }
  let scoreAtE = model.u + Math.log(model.rateU / P.eValue) / model.lambda;
  if (!isFinite(scoreAtE)) scoreAtE = 0;
  options.onProgress?.(0.95, 'Aligning');
  return {
    hits,
    stats: {
      seeds: real.seeds,
      regions: real.regions,
      cells: real.cells,
      nullHsps: pass.nullCount,
      lambda: model.lambda,
      u: model.u,
      rateU: model.rateU,
      scoreAtE,
      reported: hits.length,
      candidates: real.hsps.length,
      learned: learnedOut,
      passes: passCount,
      ...(anchoredStats ? { anchored: anchoredStats } : {}),
    },
  };
}

const cancelOf = (options: SiaOptions) => () => {
  if (options.shouldCancel?.()) throw options.cancelled ? options.cancelled() : new Error('cancelled');
};

/** The comparison in this thread, one search after another. */
export function runSia(tokensA: readonly Token[], tokensB: readonly Token[], options: SiaOptions = {}): { hits: SiaHit[]; stats: SiaStats } {
  options.onProgress?.(0.05, 'Classes and weights');
  const ctx = siaContext(tokensA, tokensB, options.params, options.breaksA);
  const cancel = cancelOf(options);
  const steps = siaSteps(ctx, options);
  let step = steps.next();
  while (!step.done) {
    const { tasks, extra, base, span } = step.value as SiaBatch;
    const out: SiaTaskResult[] = [];
    for (let k = 0; k < tasks.length; k++) {
      const t = tasks[k];
      const phase = t.kind === 'null' ? 'Calibrating significance' : 'Aligning';
      if (t.kind !== 'draw') options.onProgress?.(base + span * k, phase);
      out.push(runTask(ctx, t, extra, cancel, span > 0 ? f => options.onProgress?.(base + span * (k + f), phase) : undefined));
    }
    step = steps.next(out);
  }
  return step.value;
}

/** Helper workers, each holding the same context (`siaContext`), that run `execSiaJob`. */
export interface SiaPool {
  /** helpers that can take jobs now */
  size: number;
  /** Gives every helper the context (before its first job). */
  init(data: SiaContextData): void;
  run(job: SiaJob): Promise<SiaJobResult>;
}

/**
 * The comparison on helper workers: the null replicates and chance draws are jobs of their own;
 * the search of α against β (and that of the second pass) is planned here and aligned in parts.
 * A job a helper cannot do is done here. Same result as `runSia`.
 */
export async function runSiaParallel(tokensA: readonly Token[], tokensB: readonly Token[], options: SiaOptions, pool: SiaPool): Promise<{ hits: SiaHit[]; stats: SiaStats }> {
  options.onProgress?.(0.05, 'Classes and weights');
  const ctx = siaContext(tokensA, tokensB, options.params, options.breaksA);
  const cancel = cancelOf(options);
  const { P, cls, kernel, A, B } = ctx;
  if (pool.size > 0) pool.init(siaContextData(ctx));
  const job = (j: SiaJob): Promise<SiaJobResult> =>
    pool.size > 0
      ? pool.run(j).catch(err => {
          if (options.shouldCancel?.()) throw err;
          return execSiaJob(ctx, j, cancel);
        })
      : Promise.resolve().then(() => execSiaJob(ctx, j, cancel));
  const steps = siaSteps(ctx, options);
  let step = steps.next();
  while (!step.done) {
    const { tasks, extra, base, span } = step.value as SiaBatch;
    let done = 0;
    const weight = (t: SiaTask) => (t.kind === 'draw' ? 0 : 1);
    const totalW = Math.max(1, tasks.reduce((s, t) => s + weight(t), 0));
    // the null replicates run alongside the search itself here
    const phase = tasks.some(t => t.kind === 'null') ? 'Aligning and calibrating' : 'Aligning';
    const tick = (t: SiaTask) => {
      done += weight(t);
      cancel();
      if (span > 0) options.onProgress?.(base + span * tasks.length * (done / totalW), phase);
    };
    options.onProgress?.(base, phase);
    // jobs that need nothing more go out first; the searches are planned meanwhile
    const pending: Promise<SiaTaskResult>[] = new Array(tasks.length);
    tasks.forEach((t, k) => {
      if (t.kind === 'null') pending[k] = job({ kind: 'null', r: t.r, extra }).then(r => (tick(t), r as SiaTaskResult));
      else if (t.kind === 'draw') pending[k] = job({ kind: 'draw', r: t.r, mapped: t.mapped, total: t.total, extra }).then(r => (tick(t), r as SiaTaskResult));
    });
    // more parts than helpers, so that a helper on a slower core takes fewer of them
    const nParts = Math.max(1, pool.size * 3);
    tasks.forEach((t, k) => {
      if (t.kind !== 'real' && t.kind !== 'found') return;
      let nUnits: number, seeds: number;
      let plan: SearchPlan | undefined;
      if (t.kind === 'real') {
        plan = searchPlan(A, B, cls, kernel, neighborsFor(ctx, extra), P, { cancel, split: true });
        nUnits = plan.i0.length;
        seeds = plan.seeds;
      } else {
        nUnits = t.regions.length;
        seeds = 0;
      }
      // units dealt out in turn (clusters come strongest first, so every part gets some of the long ones)
      const lists: number[][] = Array.from({ length: Math.min(nParts, Math.max(1, nUnits)) }, () => []);
      for (let q = 0; q < nUnits; q++) lists[q % lists.length].push(q);
      const parts = lists.map(units =>
        job(t.kind === 'real' ? { kind: 'units', mode: 'real', plan, units, learn: t.learn, extra } : { kind: 'units', mode: 'found', regions: t.regions, units, learn: false, extra }).then(r => (r as { units: UnitOut[] }).units)
      );
      pending[k] = Promise.all(parts).then(outs => {
        tick(t);
        const merged = mergeUnits(outs, nUnits, t.kind === 'found', true, seeds);
        return t.kind === 'real' ? { ...merged, learned: t.learn ? merged.learned : undefined } : merged;
      });
    });
    const out = await Promise.all(pending);
    step = steps.next(out);
  }
  return step.value;
}
