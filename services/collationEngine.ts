/**
 * ICoMa collation engine — scale-safe implementation of every lexical algorithm.
 *
 * Design (why it does not freeze or run out of memory on large witnesses):
 *
 *  1. Two regimes.
 *     • Small inputs (window pairs ≤ EXHAUSTIVE_PAIR_LIMIT) are compared exhaustively,
 *       exactly as before, so results on short texts are unchanged.
 *     • Large inputs use *indexed candidate search*: every window of β is indexed by
 *       its rare word types; for each window of α only the β windows that share rare
 *       (or, for spelling-sensitive algorithms, orthographically similar) words are
 *       verified with the real similarity measure. Identical windows made only of
 *       frequent words are still found through an exact-window hash. This is the
 *       strategy of passim/TRACER-style text-reuse detection.
 *  2. A match budget. At most `maxMatches` matches are kept (strongest first); the
 *     effective threshold rises once the budget is full, so memory stays bounded no
 *     matter how repetitive the texts are. The UI is told how many were found.
 *  3. Typed arrays and interned word ids instead of nested JS arrays and strings;
 *     normalisation (incl. the Coptic/Greek folding) is computed once per word type,
 *     not once per comparison.
 *  4. Smith–Waterman runs on a typed matrix when it fits (≤ SW_FULL_CELLS) and as
 *     seeded, banded local alignment around shared rare words otherwise.
 *  5. Progress is reported through a callback so a Web Worker can stream it.
 *
 * This module is DOM-free so it runs unchanged inside a Web Worker or in Node.
 */
import { hasNormalization, normalizeKey, type NormalizeOptions } from './normalize';
import { BitEdit, bitEditSimilarity } from './bitEdit';
import { runSia, runSiaParallel, SIA_DEFAULTS as SIA_LEVEL, type SiaHit, type SiaParams, type SiaPool, type SiaStats } from './sia';
import { dropLabelTokens, lineLabelLength } from './refs';
import { matchPath, pathLinks } from './alignPath';
import { Alignment, AlgorithmType, Match, ScriptMode, Token } from '../types';

// ─── Limits ──────────────────────────────────────────────────────────────────
export const DEFAULT_MAX_MATCHES = 30000;
const EXHAUSTIVE_PAIR_LIMIT = 250_000; // window pairs compared exhaustively below this
// Verified β windows per α window (indexed mode): fewer on very long inputs, where
// verification dominates the run time (32 → 12 roughly halves it at ~5% recall cost).
const candidatesPerWindow = (windowsB: number) => (windowsB <= 20_000 ? 32 : windowsB <= 60_000 ? 20 : 12);
const SAME_WINDOW_GROUP_CAP = 60; // pairs taken from one group of identical windows
const MAX_ALIGNMENTS = 200_000;
const SW_FULL_CELLS = 4_000_000; // 16 MB Int32 matrix
const SW_REGION_MAX = 800; // max side of a seeded Smith–Waterman region (reuse rarely spans more)

export interface EngineConfig {
  windowSize: number;
  threshold: number;
  algorithm: AlgorithmType;
  scriptMode: ScriptMode;
  normalize?: NormalizeOptions;
  /** SIA: E-value level. */
  significance?: number;
  /** SIA: substitution learning. */
  learn?: boolean;
  /** SIA: second pass between neighbouring parallels. */
  anchored?: boolean;
  /** Collate line-initial reference labels as text (default: citations, left out). */
  labelsAsText?: boolean;
}

export interface EngineOptions {
  maxMatches?: number;
  /** Window pairs compared exhaustively below this (tests/benchmarks may override). */
  exhaustivePairLimit?: number;
  onProgress?: (fraction: number, phase: string) => void;
  shouldCancel?: () => boolean;
  /** Part of α to scan, as fractions of its windows (parallel workers); default all. */
  range?: { from: number; to: number };
  /** Experiments: absolute ceiling on anchor-word frequency in β. */
  anchorCap?: number;
  /** Experiments: ceiling on the β frequency of spelling-variant types used as anchors. */
  variantCap?: number;
  /** SIA parameters (significance level, segmentation tolerance …). */
  sia?: Partial<SiaParams>;
}

export interface EngineInfo {
  mode: 'exhaustive' | 'indexed';
  totalFound: number;
  kept: number;
  truncated: boolean;
  maxMatches: number;
  elapsedMs: number;
  tokensA: number;
  tokensB: number;
  /** Workers that shared the comparison: slices of α scanned in parallel, or (SIA) helpers that took searches (absent or 1: one worker). */
  workers?: number;
  /** SIA: search and significance model. */
  sia?: SiaStats & { eValue: number };
  /** Tokens of line-initial reference labels left out of the collation (absent: none). */
  labels?: { a: number; b: number };
  /** Paragraph marks ○ at the start or end of lines left out of the collation (3.14.12; absent: none). */
  marks?: { a: number; b: number };
}

export class CollationCancelled extends Error {
  constructor() {
    super('Collation cancelled');
    this.name = 'CollationCancelled';
  }
}

// ─── Tokenisation (unchanged behaviour) ─────────────────────────────────────
const RANGES = {
  coptic: { start: 0x2c80, end: 0x2cff },
  copticSupplement: { start: 0x03e2, end: 0x03ef },
  greek: { start: 0x0370, end: 0x03ff },
  greekExtended: { start: 0x1f00, end: 0x1fff },
  cjk: { start: 0x4e00, end: 0x9fff },
  kana: { start: 0x3040, end: 0x30ff },
  hebrew: { start: 0x0590, end: 0x05ff },
  arabic: { start: 0x0600, end: 0x06ff },
  syriac: { start: 0x0700, end: 0x074f },
  ethiopic: { start: 0x1200, end: 0x137f },
  devanagari: { start: 0x0900, end: 0x097f },
};
const inRange = (char: string, r: { start: number; end: number }) => {
  const c = char.charCodeAt(0);
  return c >= r.start && c <= r.end;
};
const isCoptic = (ch: string) => inRange(ch, RANGES.coptic) || inRange(ch, RANGES.copticSupplement);
const isGreek = (ch: string) => inRange(ch, RANGES.greek) || inRange(ch, RANGES.greekExtended);
const isCJK = (ch: string) => inRange(ch, RANGES.cjk);
/** Hiragana and katakana (3.14.0): Japanese written mostly in kana is tokenised by character, as
 *  Chinese is; before, a modern Japanese text fell below the 30 % of Chinese characters and each run of
 *  kana and kanji between punctuation marks became one "word". */
const isKana = (ch: string) => inRange(ch, RANGES.kana);

/** ○ (U+25CB WHITE CIRCLE): the paragraph mark of Chinese texts (the Wenli Union Version of Wikisource
 *  closes 85 verses of Mark with one); inside a line it also stands for the zero of numerals (二○○八). */
export const PARAGRAPH_MARK = '\u25cb';
/** A numeral that a ○ directly beside it continues as a zero (一九○○, 2○○8). */
const NUMERAL = /[0-9\uff10-\uff19\u3007零一二三四五六七八九十百千萬万億亿兩两]/;
const quietChar = (ch: string) => ch === PARAGRAPH_MARK || /\s/.test(ch) || /\p{P}/u.test(ch);

/**
 * Which characters of `text` (NFC) are paragraph marks ○ at the edge of a line (the author's answer of
 * 2027-01-01): those with only spaces, punctuation or other ○ between them and the line's end, or between
 * them and its start or the reference label that opens it ("1:3 ○ …"). A ○ directly beside a numeral at
 * that edge is read as a zero of the numeral (“一九○○” at the end of a line) and stays a character;
 * so does every ○ inside a line. Null: none.
 */
export function edgeParagraphMarks(text: string): Uint8Array | null {
  if (text.indexOf(PARAGRAPH_MARK) === -1) return null;
  const out = new Uint8Array(text.length);
  let any = false;
  const mark = (from: number, to: number) => {
    for (let k = from; k < to; k++)
      if (text[k] === PARAGRAPH_MARK) {
        out[k] = 1;
        any = true;
      }
  };
  for (let ls = 0; ls <= text.length; ) {
    let le = text.indexOf('\n', ls);
    if (le === -1) le = text.length;
    if (text.slice(ls, le).indexOf(PARAGRAPH_MARK) !== -1) {
      const from = ls + lineLabelLength(text.slice(ls, Math.min(le, ls + 40)));
      let i = from;
      while (i < le && quietChar(text[i])) i++;
      if (i === le) mark(from, le); // nothing but spaces, punctuation and ○ after the label
      else {
        // at the start: a ○ right before a numeral is its zero
        let s = i;
        if (NUMERAL.test(text[i])) while (s > from && text[s - 1] === PARAGRAPH_MARK) s--;
        mark(from, s);
        let j = le - 1;
        while (j > i && quietChar(text[j])) j--;
        // at the end: a ○ right after a numeral is its zero
        let e = j + 1;
        if (NUMERAL.test(text[j])) while (e < le && text[e] === PARAGRAPH_MARK) e++;
        mark(e, le);
      }
    }
    ls = le + 1;
  }
  return any ? out : null;
}

export interface TokenizeOptions {
  /** Count the paragraph marks ○ at line edges as characters, as ICoMa ≤ 3.14.11 did (to carry reviews over). */
  keepMarks?: boolean;
  /** Filled with the number of paragraph marks left out. */
  stats?: { marks: number };
}

export const tokenize = (text: string, _mode: ScriptMode = 'auto', norm?: NormalizeOptions | null, opts?: TokenizeOptions): Token[] => {
  const normalizedText = text.normalize('NFC');
  let cjkCount = 0;
  for (const char of normalizedText) if (isCJK(char) || isKana(char)) cjkCount++;
  const isPredominantlyCJK = cjkCount > normalizedText.length * 0.3;
  const tokens: Token[] = [];
  let marks = 0;

  if (isPredominantlyCJK) {
    // the paragraph marks ○ at the start or end of lines are no words (3.14.12); a ○ inside a line is
    const edge = opts?.keepMarks ? null : edgeParagraphMarks(normalizedText);
    let index = 0;
    for (let i = 0; i < normalizedText.length; i++) {
      const char = normalizedText[i];
      if (edge && edge[i]) {
        marks++;
        continue;
      }
      // punctuation is no word (3.14.0: every mark, not only 、。，：；「」 — ？ ！ 《》 『』 （） ・ were tokens)
      if (!/\s/.test(char) && !/\p{P}/u.test(char)) {
        tokens.push({ text: char, normalized: normalizeKey(char, norm), start: i, end: i + 1, type: 'mixed', index: index++ });
      }
    }
  } else {
    const wordPattern = /[\p{L}\p{M}\p{N}]+/gu;
    let match: RegExpExecArray | null;
    let index = 0;
    while ((match = wordPattern.exec(normalizedText)) !== null) {
      const txt = match[0];
      const first = txt[0];
      let type: Token['type'] = 'latin';
      if (isCoptic(first)) type = 'coptic';
      else if (isGreek(first)) type = 'greek';
      else if (
        inRange(first, RANGES.hebrew) ||
        inRange(first, RANGES.arabic) ||
        inRange(first, RANGES.syriac) ||
        inRange(first, RANGES.ethiopic) ||
        inRange(first, RANGES.devanagari)
      )
        type = 'mixed';
      else if (/\d/.test(first)) type = 'number';
      tokens.push({ text: txt, normalized: normalizeKey(txt.toLowerCase(), norm), start: match.index, end: match.index + txt.length, type, index: index++ });
    }
  }
  if (opts?.stats) opts.stats.marks = marks;
  return tokens;
};

/** Which of `tokens` (made with `keepMarks` from the NFC `text`) the present tokeniser leaves out as
 *  paragraph marks (1 = mark). Null: none. */
export function paragraphMarkMask(text: string, tokens: readonly Token[]): Uint8Array | null {
  const edge = edgeParagraphMarks(text);
  if (!edge) return null;
  const mask = new Uint8Array(tokens.length);
  let any = false;
  for (let i = 0; i < tokens.length; i++)
    if (edge[tokens[i].start] && tokens[i].end - tokens[i].start === 1) {
      mask[i] = 1;
      any = true;
    }
  return any ? mask : null;
}

// ─── String similarity primitives ───────────────────────────────────────────
/** Levenshtein distance with early exit once the distance must exceed maxDist. */
export const levenshteinDistance = (a: string, b: string, maxDist = Infinity): number => {
  if (a === b) return 0;
  if (a.length > b.length) [a, b] = [b, a];
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb - la > maxDist) return maxDist + 1;
  let v0 = new Int32Array(lb + 1);
  let v1 = new Int32Array(lb + 1);
  for (let j = 0; j <= lb; j++) v0[j] = j;
  for (let i = 0; i < la; i++) {
    v1[0] = i + 1;
    let rowMin = v1[0];
    const c = a.charCodeAt(i);
    for (let j = 0; j < lb; j++) {
      const del = v0[j + 1] + 1;
      const ins = v1[j] + 1;
      const sub = v0[j] + (c === b.charCodeAt(j) ? 0 : 1);
      const v = del < ins ? (del < sub ? del : sub) : ins < sub ? ins : sub;
      v1[j + 1] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const t = v0;
    v0 = v1;
    v1 = t;
  }
  return v0[lb];
};

/** Edit similarity (0–100); returns 0 as soon as `minSim` becomes unreachable. */
export const editSimilarity = (a: string, b: string, minSim = 0): number => {
  if (a === b) return 100;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 100;
  // + 1e-9: 25 × (1 − 0.8) is 4.999… in floating point, which wrongly excluded
  // pairs sitting exactly on the threshold.
  const maxDist = Math.floor((maxLen * (100 - minSim)) / 100 + 1e-9);
  if (Math.abs(a.length - b.length) > maxDist) return 0;
  const d = levenshteinDistance(a, b, maxDist);
  if (d > maxDist) return 0;
  return (1 - d / maxLen) * 100;
};

/** Coptic / Greek / Semitic orthographic folding used by the Coptic-aware measures. */
export const copticFold = (s: string): string =>
  s
    .toLowerCase()
    .replace(/ⲛ̄/g, 'ⲛ')
    .replace(/ⲙ̄/g, 'ⲙ')
    .replace(/[̀-֑ͯ-ׇً-ْܰ-݊]/g, '')
    .replace(/[άἀἁἂἃἄἅἆἇὰάᾀᾁᾂᾃᾄᾅᾆᾇᾰᾱᾲᾳᾴᾶᾷΆἈἉἊἋἌἍἎἏᾈᾉᾊᾋᾌᾍᾎᾏᾸᾹᾺΆᾼ]/g, 'α')
    .replace(/[έἐἑἒἓἔἕὲέῈΈΈἘἙἚἛἜἝ]/g, 'ε')
    .replace(/[ήἠἡἢἣἤἥἦἧὴήᾐᾑᾒᾓᾔᾕᾖᾗῂῃῄῆῇΉἨἩἪἫἬἭἮἯᾘᾙᾚᾛᾜᾝᾞᾟῊΉῌ]/g, 'η')
    .replace(/[ίἰἱἲἳἴἵἶἷὶίῐῑῒΐῖῗΊἸἹἺἻἼἽἾἿῘῙῚΊ]/g, 'ι')
    .replace(/[όὀὁὂὃὄὅὸόΌὈὉὊὋὌὍῸΌ]/g, 'ο')
    .replace(/[ύὐὑὒὓὔὕὖὗὺύῠῡῢΰῦῧΎὙὛὝὟῨῩῪΎ]/g, 'υ')
    .replace(/[ώὠὡὢὣὤὥὦὧὼώᾠᾡᾢᾣᾤᾥᾦᾧῲῳῴῶῷΏὨὩὪὫὬὭὮὯᾨᾩᾪᾫᾬᾭᾮᾯΏῼ]/g, 'ω')
    .normalize('NFC');

/** editSimilarity() through the bit-parallel distance (same result; pattern = a, cached). */
const sharedBitEdit = new BitEdit();
export const fastEditSimilarity = (a: string, b: string, minSim = 0): number => bitEditSimilarity(sharedBitEdit, a, b, minSim);

/** Coptic-aware similarity of two arbitrary strings (folds, then edit similarity). */
export const copticSimilarity = (a: string, b: string, minSim = 0): number => fastEditSimilarity(copticFold(a), copticFold(b), minSim);

// ─── Interned representation ────────────────────────────────────────────────
interface Interned {
  idsA: Int32Array;
  idsB: Int32Array;
  types: string[]; // normalised (lower-case) form per id
  freqA: Int32Array;
  freqB: Int32Array;
  posB: Int32Array[]; // β positions per type id
}

function intern(tokensA: Token[], tokensB: Token[]): Interned {
  const map = new Map<string, number>();
  const types: string[] = [];
  const idOf = (s: string) => {
    let id = map.get(s);
    if (id === undefined) {
      id = types.length;
      map.set(s, id);
      types.push(s);
    }
    return id;
  };
  const idsA = new Int32Array(tokensA.length);
  const idsB = new Int32Array(tokensB.length);
  for (let i = 0; i < tokensA.length; i++) idsA[i] = idOf(tokensA[i].normalized);
  for (let j = 0; j < tokensB.length; j++) idsB[j] = idOf(tokensB[j].normalized);
  const V = types.length;
  const freqA = new Int32Array(V);
  const freqB = new Int32Array(V);
  idsA.forEach(id => freqA[id]++);
  idsB.forEach(id => freqB[id]++);
  const posBLists: number[][] = Array.from({ length: V }, () => []);
  idsB.forEach((id, j) => posBLists[id].push(j));
  return { idsA, idsB, types, freqA, freqB, posB: posBLists.map(l => Int32Array.from(l)) };
}

// ─── Match budget ────────────────────────────────────────────────────────────
class MatchCollector {
  private items: Match[] = [];
  found = 0;
  floor: number; // effective threshold (rises once the budget is full)
  constructor(private budget: number, threshold: number) {
    this.floor = threshold;
  }
  add(m: Match) {
    this.found++;
    if (m.similarity < this.floor) return;
    this.items.push(m);
    if (this.items.length >= this.budget * 2) this.prune();
  }
  private prune() {
    this.items.sort((a, b) => b.similarity - a.similarity || (b.length || 0) - (a.length || 0));
    this.items.length = this.budget;
    this.floor = Math.max(this.floor, this.items[this.items.length - 1].similarity);
  }
  result(): Match[] {
    if (this.items.length > this.budget) this.prune();
    return this.items;
  }
}

// ─── Window-based algorithms ────────────────────────────────────────────────
interface Windows {
  count: number;
  text: string[]; // space-joined surface text (sourcePhrase)
}

const buildWindowText = (tokens: Token[], n: number, joiner: string): string[] => {
  const count = tokens.length - n + 1;
  const out: string[] = new Array(Math.max(0, count));
  for (let i = 0; i < count; i++) {
    let s = tokens[i].text;
    for (let k = 1; k < n; k++) s += joiner + tokens[i + k].text;
    out[i] = s;
  }
  return out;
};

/** Sorted unique code points — used for character-set Jaccard. */
const charSet = (s: string): Int32Array => {
  const set = new Set<number>();
  for (let i = 0; i < s.length; i++) set.add(s.charCodeAt(i));
  return Int32Array.from(set).sort();
};
const sortedJaccard = (a: Int32Array, b: Int32Array): number => {
  let i = 0;
  let j = 0;
  let inter = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      inter++;
      i++;
      j++;
    } else if (a[i] < b[j]) i++;
    else j++;
  }
  const union = a.length + b.length - inter;
  return union === 0 ? 0 : inter / union;
};

/** Sparse vector (sorted ids + weights) and dot product, for fastText/word2vec. */
interface SparseVec {
  ids: Int32Array;
  w: Float64Array;
}
const toSparse = (m: Map<number, number>): SparseVec => {
  const ids = Int32Array.from(m.keys()).sort();
  const w = new Float64Array(ids.length);
  ids.forEach((id, k) => (w[k] = m.get(id)!));
  return { ids, w };
};
const sparseDot = (a: SparseVec, b: SparseVec): number => {
  let i = 0;
  let j = 0;
  let s = 0;
  while (i < a.ids.length && j < b.ids.length) {
    if (a.ids[i] === b.ids[j]) s += a.w[i++] * b.w[j++];
    else if (a.ids[i] < b.ids[j]) i++;
    else j++;
  }
  return s;
};

interface PairScorer {
  /** Similarity 0–100 of α window i and β window j, or 0 if below `minSim`. */
  score(i: number, j: number, minSim: number): number;
  phraseA(i: number): string;
  phraseB(j: number): string;
  /** Pre-filter used by the original algorithms in exhaustive mode. */
  exhaustiveFilter: 'shared-word' | 'none';
}

function buildScorer(
  algo: AlgorithmType,
  tokensA: Token[],
  tokensB: Token[],
  n: number,
  I: Interned,
  normalized = false
): PairScorer {
  // β windows are precomputed (random access); α windows are built one at a time —
  // candidates always come grouped by α window — so a worker scanning part of α
  // holds only its own strings, and memory stays flat on book-length witnesses.
  const textB = buildWindowText(tokensB, n, ' ');
  const WA = Math.max(0, tokensA.length - n + 1);
  const WB = textB.length;
  const phraseOf = (tokens: Token[], i: number, joiner: string) => {
    let s = tokens[i].text;
    for (let k = 1; k < n; k++) s += joiner + tokens[i + k].text;
    return s;
  };
  /** Memoise a per-α-window value for the current window. */
  const lazyA = <T,>(make: (i: number) => T) => {
    let last = -1;
    let value: T;
    return (i: number): T => {
      if (i !== last) {
        value = make(i);
        last = i;
      }
      return value;
    };
  };
  const textA = lazyA(i => phraseOf(tokensA, i, ' '));

  const foldCache = new Map<(s: string) => string, Map<number, string>>();
  const folder = (fold: (s: string) => string) => {
    let m = foldCache.get(fold);
    if (!m) foldCache.set(fold, (m = new Map()));
    const cache = m;
    return (id: number) => {
      let s = cache.get(id);
      if (s === undefined) {
        s = fold(I.types[id]);
        cache.set(id, s);
      }
      return s;
    };
  };
  const windowKey = (ids: Int32Array, i: number, f: (id: number) => string, joiner: string) => {
    let s = f(ids[i]);
    for (let k = 1; k < n; k++) s += joiner + f(ids[i + k]);
    return s;
  };
  const normWindows = (ids: Int32Array, count: number, fold: (s: string) => string, joiner: string) => {
    const f = folder(fold);
    const out: string[] = new Array(count);
    for (let i = 0; i < count; i++) out[i] = windowKey(ids, i, f, joiner);
    return out;
  };
  const normWindowA = (fold: (s: string) => string, joiner: string) => {
    const f = folder(fold);
    return lazyA(i => windowKey(I.idsA, i, f, joiner));
  };
  const identity = (s: string) => s;

  // Edit similarities use the bit-parallel distance; the α window is the encoded
  // pattern, re-encoded only when the α window changes (candidates come grouped by α).
  const be = new BitEdit();
  const edit = (a: string, b: string, m: number) => bitEditSimilarity(be, a, b, m);

  switch (algo) {
    case 'levenshtein': {
      const nA = normWindowA(identity, '');
      const nB = normWindows(I.idsB, WB, identity, '');
      return { score: (i, j, m) => edit(nA(i), nB[j], m), phraseA: textA, phraseB: j => textB[j], exhaustiveFilter: 'shared-word' };
    }
    case 'coptic-aware': {
      // Original: copticSimilarity(window text with spaces) — folded once per type here.
      const fA = normWindowA(copticFold, ' ');
      const fB = normWindows(I.idsB, WB, copticFold, ' ');
      return { score: (i, j, m) => edit(fA(i), fB[j], m), phraseA: textA, phraseB: j => textB[j], exhaustiveFilter: 'shared-word' };
    }
    case 'char-ngram': {
      // Original: phrases joined without spaces, Coptic-aware similarity
      const pA = lazyA(i => phraseOf(tokensA, i, ''));
      const pB = buildWindowText(tokensB, n, '');
      // with a normalisation profile, compare the normalised forms (folding is per character, so per type is the same)
      const fA = normalized ? normWindowA(copticFold, '') : lazyA(i => copticFold(pA(i)));
      const fB = normalized ? normWindows(I.idsB, WB, copticFold, '') : pB.map(copticFold);
      return { score: (i, j, m) => edit(fA(i), fB[j], m), phraseA: pA, phraseB: j => pB[j], exhaustiveFilter: 'none' };
    }
    case 'word-ngram': {
      const setOf = (ids: Int32Array, i: number) => Int32Array.from(new Set(ids.subarray(i, i + n))).sort();
      const sA = lazyA(i => setOf(I.idsA, i));
      const sB = Array.from({ length: WB }, (_, j) => setOf(I.idsB, j));
      return {
        score: (i, j, m) => {
          const s = sortedJaccard(sA(i), sB[j]) * 100;
          return s >= m ? s : 0;
        },
        phraseA: textA,
        phraseB: j => textB[j],
        exhaustiveFilter: 'shared-word',
      };
    }
    case 'jaccard': {
      const nwA = normWindowA(identity, ' ');
      const cA = lazyA(i => charSet(normalized ? nwA(i) : textA(i)));
      const cB = (normalized ? normWindows(I.idsB, WB, identity, ' ') : textB).map(charSet);
      // As in the original: windows with the same words (ignoring case and order) score 100
      const bag = (ids: Int32Array, i: number) => ids.slice(i, i + n).sort().join(',');
      const bagA = lazyA(i => bag(I.idsA, i));
      const bagB = Array.from({ length: WB }, (_, j) => bag(I.idsB, j));
      return {
        score: (i, j, m) => {
          if (bagA(i) === bagB[j]) return 100;
          const s = sortedJaccard(cA(i), cB[j]) * 100;
          return s >= m ? s : 0;
        },
        phraseA: textA,
        phraseB: j => textB[j],
        exhaustiveFilter: 'shared-word',
      };
    }
    case 'fasttext':
    case 'word2vec': {
      // Type vectors (subword n-grams for fastText, ±2 context words for word2vec);
      // window·window dot = Σ type·type dots, cached per type pair.
      const typeVec: SparseVec[] = new Array(I.types.length);
      if (algo === 'fasttext') {
        const gram = new Map<string, number>();
        const gid = (g: string) => {
          let id = gram.get(g);
          if (id === undefined) {
            id = gram.size;
            gram.set(g, id);
          }
          return id;
        };
        I.types.forEach((w, t) => {
          const m = new Map<number, number>();
          const padded = `<${w}>`;
          for (let len = 3; len <= 6; len++)
            for (let k = 0; k <= padded.length - len; k++) {
              const id = gid(padded.slice(k, k + len));
              m.set(id, (m.get(id) || 0) + 1);
            }
          // Whole-word feature shares the n-gram key space, as in the original implementation
          const wid = gid(w);
          m.set(wid, (m.get(wid) || 0) + 1);
          typeVec[t] = toSparse(m);
        });
      } else {
        const ctx: Map<number, number>[] = Array.from({ length: I.types.length }, () => new Map());
        const addCtx = (ids: Int32Array) => {
          for (let i = 0; i < ids.length; i++)
            for (let j = Math.max(0, i - 2); j <= Math.min(ids.length - 1, i + 2); j++)
              if (i !== j) ctx[ids[i]].set(ids[j], (ctx[ids[i]].get(ids[j]) || 0) + 1);
        };
        addCtx(I.idsA);
        addCtx(I.idsB);
        ctx.forEach((m, t) => (typeVec[t] = toSparse(m)));
      }
      const V = I.types.length;
      const dotCache = new Map<number, number>();
      const tdot = (a: number, b: number) => {
        if (a > b) [a, b] = [b, a];
        const key = a * V + b;
        let v = dotCache.get(key);
        if (v === undefined) {
          v = sparseDot(typeVec[a], typeVec[b]);
          if (dotCache.size < 4_000_000) dotCache.set(key, v);
        }
        return v;
      };
      const winNorm = (ids: Int32Array, count: number) => {
        const out = new Float64Array(count);
        for (let i = 0; i < count; i++) {
          let s = 0;
          for (let k = 0; k < n; k++) for (let l = 0; l < n; l++) s += tdot(ids[i + k], ids[i + l]);
          out[i] = Math.sqrt(s);
        }
        return out;
      };
      const normA = winNorm(I.idsA, WA);
      const normB = winNorm(I.idsB, WB);
      const isW2V = algo === 'word2vec';
      return {
        score: (i, j, m) => {
          let dot = 0;
          for (let k = 0; k < n; k++) for (let l = 0; l < n; l++) dot += tdot(I.idsA[i + k], I.idsB[j + l]);
          const den = normA[i] * normB[j];
          let s = den === 0 ? 0 : (dot / den) * 100;
          if (isW2V && s === 0) {
            // original fallback for very short texts: word-set Jaccard
            const a = new Set(I.idsA.subarray(i, i + n));
            const b = new Set(I.idsB.subarray(j, j + n));
            let inter = 0;
            a.forEach(x => b.has(x) && inter++);
            s = (inter / (a.size + b.size - inter)) * 100;
          }
          return s >= m ? s : 0;
        },
        phraseA: textA,
        phraseB: j => textB[j],
        exhaustiveFilter: 'none',
      };
    }
    default:
      throw new Error(`Unsupported algorithm for window engine: ${algo}`);
  }
}

/** Types in β that are orthographically close to a type in α (for spelling variants). */
function similarTypeIndex(I: Interned, foldFn: (s: string) => string, minSim: number, anchorTypesB: Uint8Array) {
  // Index β anchor types by their 3-grams; candidate types share ≥ 2 grams.
  const folded = I.types.map(foldFn);
  const gramIndex = new Map<string, number[]>();
  for (let t = 0; t < I.types.length; t++) {
    if (!anchorTypesB[t]) continue;
    const s = `#${folded[t]}#`;
    if (s.length < 5) continue; // ≤ 2-letter words: exact matching only
    const seen = new Set<string>();
    for (let k = 0; k + 3 <= s.length; k++) {
      const g = s.slice(k, k + 3);
      if (seen.has(g)) continue;
      seen.add(g);
      const l = gramIndex.get(g);
      if (l) l.push(t);
      else gramIndex.set(g, [t]);
    }
  }
  const cache = new Map<number, Int32Array>();
  return (typeA: number): Int32Array => {
    let hit = cache.get(typeA);
    if (hit) return hit;
    const s = `#${folded[typeA]}#`;
    const counts = new Map<number, number>();
    if (s.length >= 5) {
      const seen = new Set<string>();
      for (let k = 0; k + 3 <= s.length; k++) {
        const g = s.slice(k, k + 3);
        if (seen.has(g)) continue;
        seen.add(g);
        const l = gramIndex.get(g);
        if (!l || l.length > 400) continue; // ubiquitous gram: no signal
        for (const t of l) counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    const out: number[] = [];
    counts.forEach((c, t) => {
      if (t !== typeA && c >= 2 && fastEditSimilarity(folded[typeA], folded[t], minSim) >= minSim) out.push(t);
    });
    hit = Int32Array.from(out.slice(0, 12));
    cache.set(typeA, hit);
    return hit;
  };
}

function runWindowAlgorithm(
  tokensA: Token[],
  tokensB: Token[],
  cfg: EngineConfig,
  I: Interned,
  collector: MatchCollector,
  opts: EngineOptions
): 'exhaustive' | 'indexed' {
  const n = Math.max(1, cfg.windowSize);
  const WA = tokensA.length - n + 1;
  const WB = tokensB.length - n + 1;
  if (WA <= 0 || WB <= 0) return 'exhaustive';
  const scorer = buildScorer(cfg.algorithm, tokensA, tokensB, n, I, hasNormalization(cfg.normalize));
  // the slice of α windows this run scans (all of them unless split across workers)
  const i0 = opts.range ? Math.floor(WA * opts.range.from) : 0;
  const i1 = opts.range ? (opts.range.to >= 1 ? WA : Math.floor(WA * opts.range.to)) : WA;
  const span = Math.max(1, i1 - i0);
  const report = (i: number) => {
    if ((i & 63) === 0) {
      if (opts.shouldCancel?.()) throw new CollationCancelled();
      opts.onProgress?.(0.05 + 0.85 * ((i - i0) / span), 'Comparing passages');
    }
  };
  const push = (i: number, j: number, sim: number) =>
    collector.add({
      sourceIndex: i,
      targetIndex: j,
      sourcePhrase: scorer.phraseA(i),
      targetPhrase: scorer.phraseB(j),
      similarity: sim,
      sourcePosition: i,
      targetPosition: j,
      length: n,
    });

  // ── Exhaustive regime: identical semantics to the original implementation ──
  if (WA * WB <= (opts.exhaustivePairLimit ?? EXHAUSTIVE_PAIR_LIMIT)) {
    // Window → set of type ids, for the "shares at least one word" pre-filter
    const typesOfWindowB: Set<number>[] =
      scorer.exhaustiveFilter === 'shared-word' ? Array.from({ length: WB }, (_, j) => new Set(I.idsB.subarray(j, j + n))) : [];
    for (let i = i0; i < i1; i++) {
      report(i);
      const ownTypes = scorer.exhaustiveFilter === 'shared-word' ? new Set(I.idsA.subarray(i, i + n)) : null;
      for (let j = 0; j < WB; j++) {
        if (ownTypes) {
          let shared = false;
          for (const t of ownTypes)
            if (typesOfWindowB[j].has(t)) {
              shared = true;
              break;
            }
          if (!shared) continue;
        }
        const sim = scorer.score(i, j, collector.floor);
        if (sim >= collector.floor) push(i, j, sim);
      }
    }
    return 'exhaustive';
  }

  // ── Indexed regime ──
  // Anchor words: types that are not ubiquitous in β.
  const posCap = Math.min(opts.anchorCap ?? Infinity, Math.max(8, Math.ceil(tokensB.length * 0.002)));
  const V = I.types.length;
  const anchorB = new Uint8Array(V);
  for (let t = 0; t < V; t++) if (I.freqB[t] > 0 && I.freqB[t] <= posCap) anchorB[t] = 1;
  const spellingSensitive = cfg.algorithm !== 'word-ngram';
  // On very long β, spelling variants of frequent words are weak evidence that crowds
  // out better candidates: only variant types seen at most 64 times in β are used as
  // anchors (at 300k tokens this halves the run and keeps the same strongest matches).
  const variantCap = opts.variantCap ?? (WB > 60_000 ? 64 : Infinity);
  const similarTypes = spellingSensitive
    ? similarTypeIndex(I, cfg.algorithm === 'levenshtein' ? s => s : copticFold, Math.max(50, cfg.threshold - 10), anchorB)
    : () => new Int32Array(0);

  // Exact-window hash: finds identical windows even when every word is frequent.
  const keyOf = (ids: Int32Array, i: number) => {
    let k = '';
    for (let t = 0; t < n; t++) k += ids[i + t] + ',';
    return k;
  };
  const sameWindows = new Map<string, number[]>();
  for (let j = 0; j < WB; j++) {
    const k = keyOf(I.idsB, j);
    const l = sameWindows.get(k);
    if (l) {
      if (l.length < SAME_WINDOW_GROUP_CAP) l.push(j);
    } else sameWindows.set(k, [j]);
  }

  const score = new Float32Array(WB);
  const touched = new Int32Array(WB);
  let nTouched = 0;
  const bump = (q: number, w: number) => {
    const lo = Math.max(0, q - n + 1);
    const hi = Math.min(WB - 1, q);
    for (let j = lo; j <= hi; j++) {
      if (score[j] === 0) touched[nTouched++] = j;
      score[j] += w;
    }
  };
  const K = candidatesPerWindow(WB);
  // Top-K selection without sorting every touched window: a min-heap of size K keyed by
  // (score, first-touched order) — the same set a stable sort would keep.
  const heapJ = new Int32Array(K);
  const heapS = new Float32Array(K);
  const heapO = new Int32Array(K);
  let heapN = 0;
  const worse = (a: number, b: number) => heapS[a] < heapS[b] || (heapS[a] === heapS[b] && heapO[a] > heapO[b]);
  const siftDown = (x: number) => {
    for (;;) {
      const l = 2 * x + 1,
        r = l + 1;
      let w = x;
      if (l < heapN && worse(l, w)) w = l;
      if (r < heapN && worse(r, w)) w = r;
      if (w === x) return;
      const tj = heapJ[x], ts = heapS[x], to = heapO[x];
      heapJ[x] = heapJ[w]; heapS[x] = heapS[w]; heapO[x] = heapO[w];
      heapJ[w] = tj; heapS[w] = ts; heapO[w] = to;
      x = w;
    }
  };
  const siftUp = (x: number) => {
    while (x > 0) {
      const p = (x - 1) >> 1;
      if (!worse(x, p)) return;
      const tj = heapJ[x], ts = heapS[x], to = heapO[x];
      heapJ[x] = heapJ[p]; heapS[x] = heapS[p]; heapO[x] = heapO[p];
      heapJ[p] = tj; heapS[p] = ts; heapO[p] = to;
      x = p;
    }
  };
  const seen = new Int32Array(WB); // stamp: α window index + 1 when β window j was verified

  for (let i = i0; i < i1; i++) {
    report(i);
    nTouched = 0;
    for (let k = 0; k < n; k++) {
      const t = I.idsA[i + k];
      if (anchorB[t]) {
        // rarer words weigh more (idf-like)
        const w = 1 + 1 / I.freqB[t];
        const pos = I.posB[t];
        for (let p = 0; p < pos.length; p++) bump(pos[p], w);
      }
      if (spellingSensitive) {
        const sims = similarTypes(t);
        for (let s = 0; s < sims.length; s++) {
          if (I.freqB[sims[s]] > variantCap) continue;
          const pos = I.posB[sims[s]];
          for (let p = 0; p < pos.length; p++) bump(pos[p], 0.75);
        }
      }
    }
    // Top-K candidates by anchor score
    heapN = 0;
    for (let x = 0; x < nTouched; x++) {
      const j = touched[x],
        s = score[j];
      if (heapN < K) {
        heapJ[heapN] = j;
        heapS[heapN] = s;
        heapO[heapN] = x;
        siftUp(heapN++);
      } else if (s > heapS[0]) {
        heapJ[0] = j;
        heapS[0] = s;
        heapO[0] = x;
        siftDown(0);
      }
    }
    const stamp = i + 1;
    const exact = sameWindows.get(keyOf(I.idsA, i));
    if (exact)
      for (const j of exact) {
        seen[j] = stamp;
        const sim = scorer.score(i, j, collector.floor);
        if (sim >= collector.floor) push(i, j, sim);
      }
    for (let h = 0; h < heapN; h++) {
      const j = heapJ[h];
      if (seen[j] === stamp) continue;
      const sim = scorer.score(i, j, collector.floor);
      if (sim >= collector.floor) push(i, j, sim);
    }
    for (let x = 0; x < nTouched; x++) score[touched[x]] = 0;
  }
  return 'indexed';
}

// ─── Smith–Waterman ─────────────────────────────────────────────────────────
function runSmithWaterman(
  tokensA: Token[],
  tokensB: Token[],
  cfg: EngineConfig,
  I: Interned,
  collector: MatchCollector,
  opts: EngineOptions
): 'exhaustive' | 'indexed' {
  const m = tokensA.length;
  const nB = tokensB.length;
  if (m === 0 || nB === 0) return 'exhaustive';
  const MATCH = 3;
  const MISMATCH = -1;
  const GAP = -2;
  const V = I.types.length;
  const folded = I.types.map(copticFold);
  const simCache = new Map<number, boolean>();
  const tokSim = (a: number, b: number) => {
    if (a === b) return true;
    const key = a < b ? a * V + b : b * V + a;
    let v = simCache.get(key);
    if (v === undefined) {
      v = fastEditSimilarity(folded[a], folded[b], 80) >= 80;
      if (simCache.size < 3_000_000) simCache.set(key, v);
    }
    return v;
  };

  // One scoring buffer reused across seeded regions (avoids allocating MBs per region)
  let bufH = new Int32Array(0);
  let bufUsed = new Uint8Array(0);
  const alignRegion = (a0: number, a1: number, b0: number, b1: number) => {
    const rows = a1 - a0;
    const cols = b1 - b0;
    const W = cols + 1;
    const size = (rows + 1) * W;
    if (bufH.length < size) {
      bufH = new Int32Array(size);
      bufUsed = new Uint8Array(size);
    }
    const H = bufH.subarray(0, size);
    H.fill(0);
    for (let i = 1; i <= rows; i++) {
      if ((i & 127) === 0 && opts.shouldCancel?.()) throw new CollationCancelled();
      const ta = I.idsA[a0 + i - 1];
      for (let j = 1; j <= cols; j++) {
        const s = tokSim(ta, I.idsB[b0 + j - 1]) ? MATCH : MISMATCH;
        const d = H[(i - 1) * W + j - 1] + s;
        const u = H[(i - 1) * W + j] + GAP;
        const l = H[i * W + j - 1] + GAP;
        let v = d > u ? d : u;
        if (l > v) v = l;
        H[i * W + j] = v > 0 ? v : 0;
      }
    }
    // Peaks: diagonal ends (score ≥ 6 and not continued by the next diagonal cell)
    const peaks: number[] = [];
    for (let i = 1; i <= rows; i++)
      for (let j = 1; j <= cols; j++) {
        const v = H[i * W + j];
        if (v < 6) continue;
        if (i < rows && j < cols && H[(i + 1) * W + j + 1] > v) continue;
        peaks.push(i * W + j);
      }
    peaks.sort((x, y) => H[y] - H[x]);
    const used = bufUsed.subarray(0, size);
    used.fill(0);
    const out: { sa: number; ea: number; sb: number; eb: number; len: number; score: number }[] = [];
    for (const p of peaks) {
      if (used[p]) continue;
      let i = Math.floor(p / W);
      let j = p % W;
      const top = H[p];
      const pathA: number[] = [];
      const pathB: number[] = [];
      while (i > 0 && j > 0 && H[i * W + j] > 0 && !used[i * W + j]) {
        const cur = H[i * W + j];
        used[i * W + j] = 1;
        const isSim = tokSim(I.idsA[a0 + i - 1], I.idsB[b0 + j - 1]);
        const s = isSim ? MATCH : MISMATCH;
        if (cur === H[(i - 1) * W + j - 1] + s || isSim) {
          pathA.push(i - 1);
          pathB.push(j - 1);
          i--;
          j--;
        } else if (cur === H[(i - 1) * W + j] + GAP) i--;
        else j--;
      }
      if (pathA.length > 0) {
        out.push({
          sa: a0 + pathA[pathA.length - 1],
          ea: a0 + pathA[0],
          sb: b0 + pathB[pathB.length - 1],
          eb: b0 + pathB[0],
          len: pathA.length,
          score: top,
        });
      }
    }
    return out;
  };

  const emit = (r: { sa: number; ea: number; sb: number; eb: number; len: number }) => {
    const phraseA = tokensA
      .slice(r.sa, r.ea + 1)
      .map(t => t.text)
      .join(' ');
    const phraseB = tokensB
      .slice(r.sb, r.eb + 1)
      .map(t => t.text)
      .join(' ');
    const norm = hasNormalization(cfg.normalize);
    const keyA = norm ? tokensA.slice(r.sa, r.ea + 1).map(t => t.normalized).join(' ') : phraseA;
    const keyB = norm ? tokensB.slice(r.sb, r.eb + 1).map(t => t.normalized).join(' ') : phraseB;
    const sim = copticSimilarity(keyA.slice(0, 4000), keyB.slice(0, 4000), collector.floor);
    if (sim >= collector.floor)
      collector.add({
        sourceIndex: r.sa,
        targetIndex: r.sb,
        sourcePhrase: phraseA,
        targetPhrase: phraseB,
        similarity: sim,
        sourcePosition: r.sa,
        targetPosition: r.sb,
        length: r.len,
      });
  };

  if (m * nB <= EXHAUSTIVE_PAIR_LIMIT) {
    // Original algorithm (global-maximum peaks, traced cells zeroed) on a typed matrix
    opts.onProgress?.(0.1, 'Aligning (Smith–Waterman)');
    const W = nB + 1;
    const H = new Int32Array((m + 1) * W);
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= nB; j++) {
        const s = tokSim(I.idsA[i - 1], I.idsB[j - 1]) ? MATCH : MISMATCH;
        H[i * W + j] = Math.max(0, H[(i - 1) * W + j - 1] + s, H[(i - 1) * W + j] + GAP, H[i * W + j - 1] + GAP);
      }
    for (;;) {
      if (opts.shouldCancel?.()) throw new CollationCancelled();
      let maxVal = 0;
      let maxI = -1;
      let maxJ = -1;
      for (let i = 1; i <= m; i++)
        for (let j = 1; j <= nB; j++)
          if (H[i * W + j] > maxVal) {
            maxVal = H[i * W + j];
            maxI = i;
            maxJ = j;
          }
      if (maxVal < 6) break;
      let i = maxI;
      let j = maxJ;
      const pathA: number[] = [];
      const pathB: number[] = [];
      while (i > 0 && j > 0 && H[i * W + j] > 0) {
        const current = H[i * W + j];
        const isSim = tokSim(I.idsA[i - 1], I.idsB[j - 1]);
        const s = isSim ? MATCH : MISMATCH;
        H[i * W + j] = 0;
        if (current === H[(i - 1) * W + j - 1] + s || (isSim && current > 0)) {
          pathA.unshift(i - 1);
          pathB.unshift(j - 1);
          i--;
          j--;
        } else if (current === H[(i - 1) * W + j] + GAP) i--;
        else j--;
      }
      if (pathA.length > 0)
        emit({ sa: pathA[0], ea: pathA[pathA.length - 1], sb: pathB[0], eb: pathB[pathB.length - 1], len: pathA.length });
    }
    return 'exhaustive';
  }

  if (m * nB <= SW_FULL_CELLS) {
    opts.onProgress?.(0.1, 'Aligning (Smith–Waterman)');
    alignRegion(0, m, 0, nB).forEach(emit);
    return 'indexed';
  }

  // Seeded, banded regime. Seeds are shared rare *bigrams* (two consecutive words
  // that occur at most a few times in each witness) plus shared near-hapax words;
  // single frequent-ish words produced millions of chance seeds on long texts.
  const seeds: [number, number][] = [];
  const bigramKey = (x: number, y: number) => x * V + y;
  const bigramsB = new Map<number, number[]>();
  for (let j = 0; j + 1 < nB; j++) {
    const k = bigramKey(I.idsB[j], I.idsB[j + 1]);
    const l = bigramsB.get(k);
    if (l) {
      if (l.length <= 4) l.push(j);
    } else bigramsB.set(k, [j]);
  }
  const bigramFreqA = new Map<number, number>();
  for (let i = 0; i + 1 < m; i++) {
    const k = bigramKey(I.idsA[i], I.idsA[i + 1]);
    bigramFreqA.set(k, (bigramFreqA.get(k) || 0) + 1);
  }
  for (let i = 0; i + 1 < m; i++) {
    const k = bigramKey(I.idsA[i], I.idsA[i + 1]);
    const l = bigramsB.get(k);
    if (!l || l.length > 4 || (bigramFreqA.get(k) || 0) > 4) continue;
    for (const j of l) seeds.push([i, j], [i + 1, j + 1]);
  }
  for (let i = 0; i < m; i++) {
    const t = I.idsA[i];
    if (I.freqB[t] === 0 || I.freqB[t] > 2 || I.freqA[t] > 2) continue;
    const pos = I.posB[t];
    for (let p = 0; p < pos.length; p++) seeds.push([i, pos[p]]);
  }
  const BAND = 32;
  seeds.sort((x, y) => Math.floor((x[1] - x[0]) / BAND) - Math.floor((y[1] - y[0]) / BAND) || x[0] - y[0]);
  const regions: [number, number, number, number, number][] = []; // a0, a1, b0, b1, seedCount
  let cur: [number, number, number, number, number] | null = null;
  let curBand = NaN;
  const flush = () => {
    if (cur && cur[4] >= 2) regions.push(cur);
  };
  for (const [i, j] of seeds) {
    const band = Math.floor((j - i) / BAND);
    if (cur && band === curBand && i - cur[1] <= 40 && cur[1] - cur[0] < SW_REGION_MAX) {
      cur[1] = Math.max(cur[1], i);
      cur[2] = Math.min(cur[2], j);
      cur[3] = Math.max(cur[3], j);
      cur[4]++;
    } else {
      flush();
      cur = [i, i, j, j, 1];
      curBand = band;
    }
  }
  flush();
  // Work budget: strongest regions first, at most ~150 M matrix cells in total
  regions.sort((x, y) => y[4] - x[4]);
  let cellBudget = 150_000_000;

  const seen = new Set<string>();
  regions.forEach((r, k) => {
    if ((k & 15) === 0) {
      if (opts.shouldCancel?.()) throw new CollationCancelled();
      opts.onProgress?.(0.05 + 0.85 * (k / Math.max(1, regions.length)), 'Aligning (seeded Smith–Waterman)');
    }
    const MARGIN = 12;
    const a0 = Math.max(0, r[0] - MARGIN);
    const a1 = Math.min(m, r[1] + MARGIN + 1);
    const b0 = Math.max(0, r[2] - MARGIN);
    const b1 = Math.min(nB, r[3] + MARGIN + 1);
    cellBudget -= (a1 - a0) * (b1 - b0);
    if (cellBudget < 0) return;
    alignRegion(a0, a1, b0, b1).forEach(hit => {
      const key = `${hit.sa}:${hit.sb}:${hit.len}`;
      if (seen.has(key)) return;
      seen.add(key);
      emit(hit);
    });
  });
  return 'indexed';
}

// ─── Token-level alignments (for the Parallel Viewer) ───────────────────────
function buildAlignments(tokensA: Token[], tokensB: Token[], matches: Match[], I: Interned, exhaustive: boolean): Alignment[] {
  const alignments: Alignment[] = [];
  const TB = tokensB.length;
  if (exhaustive) {
    // Original behaviour on small inputs: every equal word pair + near matches ≥ 40%
    const lenBuckets = new Map<number, number[]>();
    for (let j = 0; j < TB; j++) {
      const len = tokensB[j].normalized.length;
      for (let d = -2; d <= 2; d++) {
        const key = len + d;
        if (key <= 0) continue;
        const l = lenBuckets.get(key);
        if (l) l.push(j);
        else lenBuckets.set(key, [j]);
      }
    }
    for (let i = 0; i < tokensA.length && alignments.length < MAX_ALIGNMENTS; i++) {
      const tA = tokensA[i];
      const pos = I.posB[I.idsA[i]];
      for (let p = 0; p < pos.length; p++) alignments.push({ sourceIndex: i, targetIndex: pos[p], similarity: 100, sourceText: tA.text, targetText: tokensB[pos[p]].text });
    }
    for (let i = 0; i < tokensA.length && alignments.length < MAX_ALIGNMENTS; i++) {
      const tA = tokensA[i];
      const c = lenBuckets.get(tA.normalized.length);
      if (!c) continue;
      for (const j of c) {
        const tB = tokensB[j];
        if (tA.normalized === tB.normalized) continue;
        const sim = fastEditSimilarity(tA.normalized, tB.normalized, 40);
        if (sim >= 40) alignments.push({ sourceIndex: i, targetIndex: j, similarity: sim, sourceText: tA.text, targetText: tB.text });
      }
    }
    return alignments;
  }
  // Large inputs: align words only inside matched passages (bounded, and more meaningful)
  const seen = new Set<number>();
  const ordered = [...matches].sort((a, b) => b.similarity - a.similarity);
  for (const mt of ordered) {
    if (alignments.length >= MAX_ALIGNMENTS) break;
    // SIA says how it aligned the words: link exactly those
    const path = matchPath(mt);
    if (path) {
      for (const l of pathLinks(path)) {
        if (l.a >= tokensA.length || l.b >= TB) continue;
        const key = l.a * TB + l.b;
        if (seen.has(key)) continue;
        seen.add(key);
        const similarity = l.kind === 'same' ? 100 : l.kind === 'division' ? 90 : Math.max(70, fastEditSimilarity(tokensA[l.a].normalized, tokensB[l.b].normalized, 70));
        alignments.push({ sourceIndex: l.a, targetIndex: l.b, similarity, sourceText: tokensA[l.a].text, targetText: tokensB[l.b].text });
      }
      continue;
    }
    const len = Math.max(1, mt.length || 1);
    const lenB = Math.max(1, mt.targetLength || len);
    for (let k = 0; k < len; k++) {
      const i = mt.sourcePosition + k;
      if (i >= tokensA.length) break;
      let best = -1;
      let bestSim = 0;
      // unequal spans (SIA): look near the proportional position only
      const l0 = lenB === len ? 0 : Math.max(0, Math.floor((k * lenB) / len) - 6);
      const l1 = lenB === len ? lenB : Math.min(lenB, Math.floor((k * lenB) / len) + 7);
      for (let l = l0; l < l1; l++) {
        const j = mt.targetPosition + l;
        if (j >= TB) break;
        const s = I.idsA[i] === I.idsB[j] ? 100 : fastEditSimilarity(tokensA[i].normalized, tokensB[j].normalized, 60);
        if (s > bestSim) {
          bestSim = s;
          best = j;
        }
      }
      if (best < 0) continue;
      const key = i * TB + best;
      if (seen.has(key)) continue;
      seen.add(key);
      alignments.push({ sourceIndex: i, targetIndex: best, similarity: bestSim, sourceText: tokensA[i].text, targetText: tokensB[best].text });
    }
  }
  return alignments;
}

// ─── Entry points ───────────────────────────────────────────────────────────
export interface PreparedCollation {
  tokensA: Token[];
  tokensB: Token[];
  I: Interned;
  t0: number;
  /** Tokens of line-initial reference labels left out of each witness. */
  labels?: { a: number; b: number };
  /** Paragraph marks ○ at line edges left out of each witness. */
  marks?: { a: number; b: number };
  /** α tokens followed by a sentence/verse/line end (SIA cuts long alignments there). */
  breaksA?: Uint8Array;
}

/** Sentence, verse and line ends between consecutive tokens. */
const BREAK_CHARS = /[\n.;:!?\u00b7\u0387\u037e\u0589\u061f\u06d4\u0700-\u0702\u1362\u1367\u2cf9-\u2cfe\u3002\uff01\uff1f\u2e3c]/;
function sentenceBreaks(text: string, tokens: Token[]): Uint8Array {
  const out = new Uint8Array(tokens.length);
  for (let i = 0; i + 1 < tokens.length; i++) if (BREAK_CHARS.test(text.slice(tokens[i].end, tokens[i + 1].start))) out[i] = 1;
  if (tokens.length) out[tokens.length - 1] = 1;
  return out;
}

export interface PartialMatches {
  matches: Match[];
  found: number;
  mode: 'exhaustive' | 'indexed';
  sia?: SiaStats & { eValue: number };
}

/** Tokenise and intern both witnesses (every worker does this for itself). */
export function prepareCollation(textA: string, textB: string, cfg: EngineConfig, opts: EngineOptions = {}): PreparedCollation {
  const t0 = Date.now();
  opts.onProgress?.(0, 'Tokenising');
  const nfcA = textA.normalize('NFC');
  const marksA = { marks: 0 };
  const marksB = { marks: 0 };
  let tokensA = tokenize(textA, cfg.scriptMode, cfg.normalize, { stats: marksA });
  let tokensB = tokenize(textB, cfg.scriptMode, cfg.normalize, { stats: marksB });
  // line-initial reference labels ("1:3", "§ 5") are citations, not text
  const a = cfg.labelsAsText ? { tokens: tokensA, dropped: 0 } : dropLabelTokens(nfcA, tokensA);
  const b = cfg.labelsAsText ? { tokens: tokensB, dropped: 0 } : dropLabelTokens(textB.normalize('NFC'), tokensB);
  tokensA = a.tokens;
  tokensB = b.tokens;
  if (opts.shouldCancel?.()) throw new CollationCancelled();
  const I = intern(tokensA, tokensB);
  opts.onProgress?.(0.04, 'Indexing');
  const breaksA = cfg.algorithm === 'sia' ? sentenceBreaks(nfcA, tokensA) : undefined;
  return {
    tokensA,
    tokensB,
    I,
    t0,
    breaksA,
    labels: a.dropped || b.dropped ? { a: a.dropped, b: b.dropped } : undefined,
    marks: marksA.marks || marksB.marks ? { a: marksA.marks, b: marksB.marks } : undefined,
  };
}

/** SIA's parameters for this configuration (every worker of one comparison works them out alike). */
export function siaParamsFor(cfg: EngineConfig, opts: EngineOptions = {}): Partial<SiaParams> {
  const params: Partial<SiaParams> = { ...(opts.sia || {}) };
  if (cfg.significance && cfg.significance > 0) params.eValue = cfg.significance;
  if (cfg.learn === false) params.learn = false;
  if (cfg.anchored === false) params.anchored = false;
  return params;
}

const siaOptionsFor = (prep: PreparedCollation, cfg: EngineConfig, opts: EngineOptions) => ({
  params: siaParamsFor(cfg, opts),
  breaksA: prep.breaksA,
  onProgress: opts.onProgress,
  shouldCancel: opts.shouldCancel,
  cancelled: () => new CollationCancelled(),
});

/** Find matches for all of α, or for `opts.range` of it. */
export function findMatches(prep: PreparedCollation, cfg: EngineConfig, opts: EngineOptions = {}): PartialMatches {
  if (cfg.algorithm === 'sia') {
    const o = siaOptionsFor(prep, cfg, opts);
    return siaMatches(prep, cfg, opts, o.params, runSia(prep.tokensA, prep.tokensB, o));
  }
  const collector = new MatchCollector(opts.maxMatches ?? DEFAULT_MAX_MATCHES, cfg.threshold);
  const mode =
    cfg.algorithm === 'smith-waterman'
      ? runSmithWaterman(prep.tokensA, prep.tokensB, cfg, prep.I, collector, opts)
      : runWindowAlgorithm(prep.tokensA, prep.tokensB, cfg, prep.I, collector, opts);
  return { matches: collector.result(), found: collector.found, mode };
}

/** `findMatches` for SIA with helper workers (see `runSiaParallel`): the same matches. */
export async function findMatchesParallel(prep: PreparedCollation, cfg: EngineConfig, opts: EngineOptions, pool: SiaPool): Promise<PartialMatches> {
  if (cfg.algorithm !== 'sia') return findMatches(prep, cfg, opts);
  const o = siaOptionsFor(prep, cfg, opts);
  return siaMatches(prep, cfg, opts, o.params, await runSiaParallel(prep.tokensA, prep.tokensB, o, pool));
}

/** `collate` for SIA with helper workers: the same result. */
export async function collateParallel(textA: string, textB: string, cfg: EngineConfig, opts: EngineOptions, pool: SiaPool) {
  const prep = prepareCollation(textA, textB, cfg, opts);
  return finishCollation(prep, cfg, await findMatchesParallel(prep, cfg, opts, pool), opts);
}

function siaMatches(prep: PreparedCollation, cfg: EngineConfig, opts: EngineOptions, params: Partial<SiaParams>, res: { hits: SiaHit[]; stats: SiaStats }): PartialMatches {
  const collector = new MatchCollector(opts.maxMatches ?? DEFAULT_MAX_MATCHES, 0);
  const { tokensA, tokensB } = prep;
  {
    const phrase = (tokens: Token[], s: number, e: number) => {
      const out: string[] = [];
      for (let k = s; k <= e && k < tokens.length && out.length < 400; k++) out.push(tokens[k].text);
      return out.join(' ');
    };
    for (const h of res.hits)
      collector.add({
        sourceIndex: h.sa,
        targetIndex: h.sb,
        sourcePhrase: phrase(tokensA, h.sa, h.ea),
        targetPhrase: phrase(tokensB, h.sb, h.eb),
        similarity: Math.round(h.similarity * 10) / 10,
        sourcePosition: h.sa,
        targetPosition: h.sb,
        length: h.ea - h.sa + 1,
        targetLength: h.eb - h.sb + 1,
        score: Math.round(h.score * 10) / 10,
        evalue: h.evalue,
        ...(h.ops ? { ops: h.ops } : {}),
        ...(h.anchored ? { anchored: true } : {}),
      });
    return { matches: collector.result(), found: collector.found, mode: 'indexed', sia: { ...res.stats, eValue: { ...SIA_LEVEL, ...params }.eValue } };
  }
}

/** The strongest `budget` matches of several parts (same order as one collector would keep). */
export function mergeMatches(parts: readonly Match[][], budget = DEFAULT_MAX_MATCHES): Match[] {
  const all: Match[] = [];
  for (const p of parts) for (const m of p) all.push(m);
  if (all.length <= budget) return all; // parts arrive in α order, as one collector would hold them
  all.sort((a, b) => b.similarity - a.similarity || (b.length || 0) - (a.length || 0));
  all.length = budget;
  return all;
}

export function collate(textA: string, textB: string, cfg: EngineConfig, opts: EngineOptions = {}) {
  const prep = prepareCollation(textA, textB, cfg, opts);
  return finishCollation(prep, cfg, findMatches(prep, cfg, opts), opts);
}

/** Word alignments and statistics for the final set of matches. */
export function finishCollation(prep: PreparedCollation, cfg: EngineConfig, part: PartialMatches, opts: EngineOptions = {}) {
  const { tokensA, tokensB, I, t0 } = prep;
  const maxMatches = opts.maxMatches ?? DEFAULT_MAX_MATCHES;
  const matches = part.matches;
  const mode = part.mode;
  const collector = { found: part.found };
  opts.onProgress?.(0.92, 'Aligning words');
  const alignments = buildAlignments(tokensA, tokensB, matches, I, mode === 'exhaustive' && tokensA.length * tokensB.length <= 4_000_000);

  // Statistics
  const coveredA = new Uint8Array(tokensA.length);
  const coveredB = new Uint8Array(tokensB.length);
  let simSum = 0;
  for (const mt of matches) {
    simSum += mt.similarity;
    const len = mt.length || cfg.windowSize;
    const lenB = mt.targetLength || len;
    for (let k = 0; k < len; k++) if (mt.sourcePosition + k < tokensA.length) coveredA[mt.sourcePosition + k] = 1;
    for (let k = 0; k < lenB; k++) if (mt.targetPosition + k < tokensB.length) coveredB[mt.targetPosition + k] = 1;
  }
  let cA = 0;
  let cB = 0;
  coveredA.forEach(v => (cA += v));
  coveredB.forEach(v => (cB += v));
  const uniq = new Set<string>();
  for (const mt of matches) {
    uniq.add(mt.sourcePhrase);
    uniq.add(mt.targetPhrase);
  }

  const engine: EngineInfo = {
    mode,
    totalFound: collector.found,
    kept: matches.length,
    truncated: collector.found > matches.length && matches.length >= maxMatches,
    maxMatches,
    elapsedMs: Date.now() - t0,
    tokensA: tokensA.length,
    tokensB: tokensB.length,
  };
  if (part.sia) engine.sia = part.sia;
  if (prep.labels) engine.labels = prep.labels;
  if (prep.marks) engine.marks = prep.marks;
  opts.onProgress?.(1, 'Done');

  return {
    tokensA,
    tokensB,
    matches,
    alignments,
    stats: {
      totalAlignments: matches.length,
      meanSimilarity: matches.length ? simSum / matches.length : 0,
      coverage: tokensA.length + tokensB.length === 0 ? 0 : ((cA + cB) / (tokensA.length + tokensB.length)) * 100,
      uniqueNgrams: uniq.size,
      engine,
    },
  };
}
