/**
 * Word-level comparison of two token runs, for synopses and the TEI apparatus.
 *
 * Tokens are compared after normalisation (NFD, combining marks removed, case-folded),
 * so a supralinear stroke or an accent does not split an agreement; the original
 * spellings are kept for display. LCS is O(n·m) and is only used on passage-sized
 * runs — longer runs are compared in aligned blocks so cost stays bounded.
 */
import type { Token } from '../../types';

export type DiffKind = 'same' | 'variant' | 'alphaOnly' | 'betaOnly';

/**
 * What kind of difference a variant is (heuristic, script-aware):
 *   orthographic   identical after normalisation (accents, strokes, case, profile)
 *   spelling       identical after phonetic folding (vowel interchange, iotacism,
 *                  aspirates, doubled letters, matres lectionis …)
 *   form           another form of the same word (shared stem, ≥ 50 % similar)
 *   lexical        a different word or phrase
 *   transposition  the same words in another order
 */
export type VariantType = 'orthographic' | 'spelling' | 'form' | 'lexical' | 'transposition';
/** A mechanical explanation that fits an omission or addition (not a proof of it). */
export type ScribalCause = 'homoeoteleuton' | 'homoeoarcton' | 'haplography' | 'dittography';

/** One aligned unit: text in α and/or β. */
export interface DiffUnit {
  kind: DiffKind;
  alpha: string[]; // original spellings
  beta: string[];
  /** Same after normalisation but spelt differently (orthographic variant). */
  orthographic?: boolean;
  /** Variants: kind of difference. */
  type?: VariantType;
  /** Variants: the same words in a different order. */
  transposed?: boolean;
  /** Omissions/additions: a mechanism that would explain them. */
  cause?: ScribalCause;
}

const MARKS = /[\u0300-\u036f\u0483-\u0489\u0591-\u05c7\u064b-\u065f\u0670\u0730-\u074a\u0f71-\u0f84\ufe20-\ufe2f]/g;
export const normWord = (s: string) => s.normalize('NFD').replace(MARKS, '').toLowerCase().normalize('NFC');

const MAX_CELLS = 250_000;

/** Scripts written without spaces between words: tokens there are single characters. */
const SCRIPTIO_CONTINUA = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;
export const needsSpace = (prev: string, next: string) =>
  !(prev && next && SCRIPTIO_CONTINUA.test(prev[prev.length - 1]) && SCRIPTIO_CONTINUA.test(next[0]));
/** Join tokens as they would be written: no space between CJK characters. */
export function joinWords(words: readonly string[]): string {
  // compare with the previous word, not the growing string: indexing a concatenated
  // string flattens it, which made long joins quadratic
  let out = '';
  let last = '';
  for (const w of words) {
    out += out && needsSpace(last || out, w) ? ' ' + w : w;
    if (w) last = w;
  }
  return out;
}

function lcsOps(a: string[], b: string[]): ('=' | '-' | '+')[] {
  const n = a.length,
    m = b.length;
  // DP table of LCS lengths (Uint16 suffices for block-limited inputs)
  const w = m + 1;
  const dp = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const ops: ('=' | '-' | '+')[] = [];
  let i = 0,
    j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push('=');
      i++;
      j++;
    } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) {
      ops.push('-');
      i++;
    } else {
      ops.push('+');
      j++;
    }
  }
  while (i++ < n) ops.push('-');
  while (j++ < m) ops.push('+');
  return ops;
}

/** Compare two word lists; returns aligned units (adjacent deletions + insertions become one variant). */
export function diffWords(alphaWords: readonly string[], betaWords: readonly string[], keysA?: readonly string[], keysB?: readonly string[]): DiffUnit[] {
  // comparison keys: the engine's normalised forms when given (they carry any normalisation profile)
  const a = (keysA ?? alphaWords).map(normWord);
  const b = (keysB ?? betaWords).map(normWord);
  // Bound the DP: compare in proportional blocks if the product is large
  let ops: ('=' | '-' | '+')[] = [];
  if (a.length * b.length <= MAX_CELLS) ops = lcsOps(a, b);
  else {
    const blocks = Math.ceil((a.length * b.length) / MAX_CELLS);
    const per = Math.ceil(Math.sqrt(blocks));
    for (let k = 0; k < per; k++) {
      const a0 = Math.floor((a.length * k) / per),
        a1 = Math.floor((a.length * (k + 1)) / per);
      const b0 = Math.floor((b.length * k) / per),
        b1 = Math.floor((b.length * (k + 1)) / per);
      ops = ops.concat(lcsOps(a.slice(a0, a1), b.slice(b0, b1)));
    }
  }

  const units: DiffUnit[] = [];
  let i = 0,
    j = 0,
    k = 0;
  while (k < ops.length) {
    if (ops[k] === '=') {
      const alpha: string[] = [],
        beta: string[] = [];
      let ortho = false;
      while (k < ops.length && ops[k] === '=') {
        alpha.push(alphaWords[i]);
        beta.push(betaWords[j]);
        if (alphaWords[i] !== betaWords[j]) ortho = true;
        i++;
        j++;
        k++;
      }
      // split orthographic differences into their own units so they can be marked
      if (!ortho) units.push({ kind: 'same', alpha, beta });
      else {
        for (let x = 0; x < alpha.length; x++) {
          const last = units[units.length - 1];
          const same = alpha[x] === beta[x];
          if (same && last && last.kind === 'same' && !last.orthographic) {
            last.alpha.push(alpha[x]);
            last.beta.push(beta[x]);
          } else units.push({ kind: 'same', alpha: [alpha[x]], beta: [beta[x]], orthographic: !same || undefined });
        }
      }
    } else {
      const alpha: string[] = [],
        beta: string[] = [];
      while (k < ops.length && ops[k] !== '=') {
        if (ops[k] === '-') alpha.push(alphaWords[i++]);
        else beta.push(betaWords[j++]);
        k++;
      }
      units.push({ kind: alpha.length && beta.length ? 'variant' : alpha.length ? 'alphaOnly' : 'betaOnly', alpha, beta });
    }
  }
  return annotate(detectTranspositions(refineVariants(units)));
}

// ─────────────────────────── variant typology ───────────────────────────

/**
 * Phonetic folding for classifying a difference as a spelling variant. It is far
 * coarser than the matching profiles and is used only to describe variants:
 *   Coptic  ⲉ/ⲏ/ⲓ/ⲉⲓ/ⲟⲓ and consonantal-position ⲩ; ⲟ/ⲱ; ⲅ = ⲕ, ⲇ = ⲧ, ⲍ = ⲥ;
 *           aspirates ⲫ ⲑ ⲭ = ⲡ ⲧ ⲕ; ϧ = ϩ, ϭ = ϫ, ⲣ = ⲗ; word-initial ϩ; ⲙ = ⲛ before labials
 *   Greek   η ι υ ει οι υι = ι; ω = ο; αι = ε; ς = σ; μ = ν before labials
 *   Latin   ae oe = e; y = i; ph = f; th = t; ch = c; k = c; ti + vowel = ci; h; v = u; j = i
 *   Semitic Hebrew/Syriac matres lectionis inside a word; Arabic alef/hamza/yāʾ/tāʾ forms
 *   all     doubled letters written once
 */
const PROTECT_OU = /\u2c9f\u2ca9/g; // ⲟⲩ
const COPTIC_DIPH = /([\u2c81\u2c89\u2c8f])\u2ca9/g; // ⲁⲩ ⲉⲩ ⲏⲩ
const GREEK_DIPH = /([αεηο])υ/g;
const FOLD_RULES: [RegExp, string][] = [
  // Coptic: ligatures and double letters spelt out first
  [/\u03ef/g, '\u2ca7\u2c93'], // ϯ → ⲧⲓ
  [/\u2caf/g, '\u2ca1\u2ca5'], // ⲯ → ⲡⲥ
  [/\u2c9d/g, '\u2c95\u2ca5'], // ⲝ → ⲕⲥ
  [/\u2c89\u2c93|\u2c9f\u2c93/g, '\u2c93'], // ⲉⲓ ⲟⲓ → ⲓ
  [/[\u2c89\u2c8f\u2ca9]/g, '\u2c93'], // ⲉ ⲏ ⲩ → ⲓ (front vowels)
  [/\u2cb1/g, '\u2c9f'], // ⲱ → ⲟ
  [/\u2c85/g, '\u2c95'], // ⲅ → ⲕ
  [/\u2c87/g, '\u2ca7'], // ⲇ → ⲧ
  [/\u2c8d/g, '\u2ca5'], // ⲍ → ⲥ
  [/\u2cab/g, '\u2ca1'], // ⲫ → ⲡ
  [/\u2c91/g, '\u2ca7'], // ⲑ → ⲧ
  [/\u2cad/g, '\u2c95'], // ⲭ → ⲕ
  [/\u03e7/g, '\u03e9'], // ϧ → ϩ
  [/\u03ed/g, '\u03eb'], // ϭ → ϫ
  [/\u2ca3/g, '\u2c97'], // ⲣ → ⲗ
  [/^\u03e9(?=[\u2c81\u2c89\u2c8f\u2c93\u2c9f\u2cb1])/, ''], // word-initial ϩ before a vowel
  [/\u2c99(?=[\u2ca1\u2c83\u2c99\u2cab])/g, '\u2c9b'], // ⲙ → ⲛ before labials
  // Greek
  [/ει|οι|υι/g, 'ι'],
  [/[ηυ]/g, 'ι'],
  [/ω/g, 'ο'],
  [/αι/g, 'ε'],
  [/ς/g, 'σ'],
  [/μ(?=[πβφψμ])/g, 'ν'],
  // Latin
  [/ae|oe/g, 'e'],
  [/y/g, 'i'],
  [/ph/g, 'f'],
  [/th/g, 't'],
  [/ch|k/g, 'c'],
  [/ti(?=[aeiou])/g, 'ci'],
  [/h/g, ''],
  [/v/g, 'u'],
  [/j/g, 'i'],
  // Hebrew / Syriac: matres lectionis inside the word
  [/(?<=.)[\u05d5\u05d9\u0718\u071d]/g, ''],
  [/[\u05da]/g, '\u05db'],
  [/[\u05dd]/g, '\u05de'],
  [/[\u05df]/g, '\u05e0'],
  [/[\u05e3]/g, '\u05e4'],
  [/[\u05e5]/g, '\u05e6'],
  // Arabic
  [/[\u0622\u0623\u0625\u0671]/g, '\u0627'],
  [/\u0649/g, '\u064a'],
  [/\u0629/g, '\u0647'],
  [/\u0624/g, '\u0648'],
  [/\u0626/g, '\u064a'],
  [/[\u0621\u0640]/g, ''],
];

export function phoneticFold(word: string): string {
  let s = normWord(word)
    .replace(PROTECT_OU, '\u0001')
    .replace(COPTIC_DIPH, '$1\u0002')
    .replace(GREEK_DIPH, '$1\u0003');
  for (const [re, to] of FOLD_RULES) s = s.replace(re, to);
  s = s.replace(/(.)\1+/gu, '$1');
  return s || word;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array(b.length + 1);
  let cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

function longestCommonSubstring(a: string, b: string): number {
  let best = 0;
  const row = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (row[j] > best) best = row[j];
      diag = tmp;
    }
  }
  return best;
}

/** Similarity of two words after phonetic folding (0–1). */
export function wordSimilarity(a: string, b: string): number {
  const fa = phoneticFold(a),
    fb = phoneticFold(b);
  if (fa === fb) return 1;
  return 1 - levenshtein(fa, fb) / Math.max(fa.length, fb.length);
}

/** Classify a one-word (or one-phrase) substitution. */
export function classifyPair(alpha: readonly string[], beta: readonly string[]): VariantType {
  const a = joinWords(alpha),
    b = joinWords(beta);
  if (normWord(a) === normWord(b)) return 'orthographic';
  const fa = phoneticFold(a.replace(/\s+/g, '')),
    fb = phoneticFold(b.replace(/\s+/g, ''));
  if (fa === fb) return 'spelling';
  if (alpha.length !== 1 || beta.length !== 1) return 'lexical';
  const sim = 1 - levenshtein(fa, fb) / Math.max(fa.length, fb.length);
  const shortest = Math.min(fa.length, fb.length);
  // shared stem: three letters, or all but one letter of a short word (ⲛⲁⲩ/ⲛⲁϥ)
  if (shortest >= 2 && sim >= 0.5 && longestCommonSubstring(fa, fb) >= Math.min(3, shortest - (shortest <= 3 ? 1 : 0))) return 'form';
  return 'lexical';
}

const PAIRABLE = 0.5;
const MAX_REFINE_CELLS = 400;

/**
 * Inside a multi-word substitution, pair the words that are forms or spellings of
 * each other (order-preserving maximum-similarity alignment), so the apparatus reads
 * "ⲁ ] ⲁʹ β; ⲃ om. β" rather than one undivided phrase.
 */
function refineVariants(units: DiffUnit[]): DiffUnit[] {
  const out: DiffUnit[] = [];
  for (const u of units) {
    const m = u.alpha.length,
      n = u.beta.length;
    if (u.kind !== 'variant' || (m === 1 && n === 1) || m * n > MAX_REFINE_CELLS) {
      out.push(u);
      continue;
    }
    const sim: number[][] = u.alpha.map(a => u.beta.map(b => wordSimilarity(a, b)));
    // dp[i][j]: best total similarity aligning alpha[i:] with beta[j:]
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--)
      for (let j = n - 1; j >= 0; j--) {
        let best = Math.max(dp[i + 1][j], dp[i][j + 1]);
        if (sim[i][j] >= PAIRABLE) best = Math.max(best, sim[i][j] + dp[i + 1][j + 1]);
        dp[i][j] = best;
      }
    if (dp[0][0] === 0) {
      out.push(u); // no word pairs: a lexical phrase substitution
      continue;
    }
    let i = 0,
      j = 0;
    let restA: string[] = [],
      restB: string[] = [];
    const flush = () => {
      if (restA.length || restB.length)
        out.push({ kind: restA.length && restB.length ? 'variant' : restA.length ? 'alphaOnly' : 'betaOnly', alpha: restA, beta: restB });
      restA = [];
      restB = [];
    };
    while (i < m || j < n) {
      if (i < m && j < n && sim[i][j] >= PAIRABLE && dp[i][j] === sim[i][j] + dp[i + 1][j + 1]) {
        flush();
        out.push({ kind: 'variant', alpha: [u.alpha[i]], beta: [u.beta[j]] });
        i++;
        j++;
      } else if (i < m && (j >= n || dp[i][j] === dp[i + 1][j])) restA.push(u.alpha[i++]);
      else restB.push(u.beta[j++]);
    }
    flush();
  }
  return out;
}

const keysOf = (ws: readonly string[]) => ws.map(normWord).join('\u0000');

/**
 * A word that LCS reports as omitted on one side and added a little further on
 * (with only agreeing words between) is a transposition: merge into one unit.
 */
function detectTranspositions(units: DiffUnit[]): DiffUnit[] {
  const out: DiffUnit[] = [];
  let k = 0;
  while (k < units.length) {
    const u = units[k];
    let merged = false;
    if (u.kind === 'alphaOnly' || u.kind === 'betaOnly') {
      const want = u.kind === 'alphaOnly' ? 'betaOnly' : 'alphaOnly';
      const key = keysOf(u.kind === 'alphaOnly' ? u.alpha : u.beta);
      let between = 0;
      for (let j = k + 1; j < units.length && j <= k + 4; j++) {
        const v = units[j];
        if (v.kind === want && keysOf(want === 'alphaOnly' ? v.alpha : v.beta) === key) {
          const alpha: string[] = [],
            beta: string[] = [];
          for (let x = k; x <= j; x++) {
            alpha.push(...units[x].alpha);
            beta.push(...units[x].beta);
          }
          out.push({ kind: 'variant', alpha, beta, transposed: true, type: 'transposition' });
          k = j + 1;
          merged = true;
          break;
        }
        if (v.kind !== 'same') break;
        between += v.alpha.length;
        if (between > 6) break;
      }
    }
    if (!merged) {
      out.push(u);
      k++;
    }
  }
  return out;
}

const suffixLen = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
};
const prefixLen = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
};
const sameEnding = (a: string, b: string) => {
  const x = phoneticFold(a),
    y = phoneticFold(b);
  return x === y || (Math.min(x.length, y.length) >= 3 && suffixLen(x, y) >= 3);
};
const sameBeginning = (a: string, b: string) => {
  const x = phoneticFold(a),
    y = phoneticFold(b);
  return x === y || (Math.min(x.length, y.length) >= 3 && prefixLen(x, y) >= 3);
};
const eqKeys = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((w, i) => normWord(w) === normWord(b[i]));

/** Variant types for substitutions; mechanical causes for omissions and additions. */
function annotate(units: DiffUnit[]): DiffUnit[] {
  const flatA: string[] = [],
    flatB: string[] = [],
    startA: number[] = [],
    startB: number[] = [];
  for (const u of units) {
    startA.push(flatA.length);
    startB.push(flatB.length);
    flatA.push(...u.alpha);
    flatB.push(...u.beta);
  }
  units.forEach((u, k) => {
    if (u.kind === 'same') {
      if (u.orthographic) u.type = 'orthographic';
    } else if (u.kind === 'variant') {
      if (!u.type) u.type = classifyPair(u.alpha, u.beta);
    } else if (u.kind === 'alphaOnly') {
      const S = u.alpha,
        s0 = startA[k],
        len = S.length;
      const before = flatA.slice(Math.max(0, s0 - len), s0),
        after = flatA.slice(s0 + len, s0 + 2 * len);
      const prev = flatA[s0 - 1],
        next = flatA[s0 + len];
      if (eqKeys(S, before) || eqKeys(S, after)) u.cause = 'haplography';
      else if (prev && (len >= 2 || normWord(prev) === normWord(S[len - 1])) && sameEnding(prev, S[len - 1])) u.cause = 'homoeoteleuton';
      // the same eye-skip, aligned one word later: the omission starts with the word that follows it
      else if (next && len >= 2 && normWord(next) === normWord(S[0])) u.cause = 'homoeoteleuton';
      else if (next && len >= 2 && sameBeginning(S[0], next)) u.cause = 'homoeoarcton';
    } else {
      const B = u.beta,
        b0 = startB[k],
        len = B.length;
      const before = flatB.slice(Math.max(0, b0 - len), b0),
        after = flatB.slice(b0 + len, b0 + 2 * len);
      if (eqKeys(B, before) || eqKeys(B, after)) u.cause = 'dittography';
    }
  });
  return units;
}

export function diffTokenRanges(tokensA: readonly Token[], s0: number, s1: number, tokensB: readonly Token[], t0: number, t1: number): DiffUnit[] {
  const a: string[] = [],
    ka: string[] = [];
  for (let i = Math.max(0, s0); i < Math.min(s1, tokensA.length); i++) {
    a.push(tokensA[i].text);
    ka.push(tokensA[i].normalized ?? tokensA[i].text);
  }
  const b: string[] = [],
    kb: string[] = [];
  for (let i = Math.max(0, t0); i < Math.min(t1, tokensB.length); i++) {
    b.push(tokensB[i].text);
    kb.push(tokensB[i].normalized ?? tokensB[i].text);
  }
  return diffWords(a, b, ka, kb);
}

/** Share of α words that agree (after normalisation) — a passage-level agreement rate. */
export function agreement(units: readonly DiffUnit[]): number {
  let same = 0,
    total = 0;
  for (const u of units) {
    total += Math.max(u.alpha.length, u.beta.length);
    if (u.kind === 'same') same += u.alpha.length;
  }
  return total ? same / total : 1;
}
