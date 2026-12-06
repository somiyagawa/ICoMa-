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

/** One aligned unit: text in α and/or β. */
export interface DiffUnit {
  kind: DiffKind;
  alpha: string[]; // original spellings
  beta: string[];
  /** Same after normalisation but spelt differently (orthographic variant). */
  orthographic?: boolean;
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
  let out = '';
  for (const w of words) out += out && needsSpace(out, w) ? ' ' + w : w;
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
