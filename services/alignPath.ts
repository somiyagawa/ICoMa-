import type { Match } from '../types';

/**
 * The aligned path of a match, word by word.
 *
 * SIA reports with every match how it set the words of the two witnesses against each other
 * (`Match.ops`, one character per step). This module reads that string: as steps with token
 * positions, as links between words, and as a map from the words of one witness to the places
 * of the other. Matches of the other algorithms carry no path; every function then returns null.
 *
 * DOM-free: used by the engine (word links), the index locorum, the reader, and the exports.
 */

export type StepKind =
  /** the same word (comparison class) */
  | 'same'
  /** a similar word: spelling, or a correspondence learned from the texts */
  | 'similar'
  /** different words set opposite each other */
  | 'different'
  /** a word of α that β lacks */
  | 'alphaOnly'
  /** a word of β that α lacks */
  | 'betaOnly'
  /** several words of one witness written as one in the other */
  | 'division';

/** One step: the tokens of α (a0 … a1) and of β (b0 … b1) it covers; a1 < a0 or b1 < b0 means none. */
export interface PathStep {
  kind: StepKind;
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

type WithPath = Pick<Match, 'ops' | 'sourcePosition' | 'targetPosition' | 'length' | 'targetLength'>;

/** The steps of a match's path, or null when it has none (or one that does not fit its spans). */
export function matchPath(m: WithPath): PathStep[] | null {
  const ops = m.ops;
  if (!ops) return null;
  const out: PathStep[] = [];
  let i = m.sourcePosition;
  let j = m.targetPosition;
  for (let k = 0; k < ops.length; k++) {
    const ch = ops[k];
    const c = ops.charCodeAt(k);
    if (ch === '=' || ch === '~' || ch === 'x') {
      out.push({ kind: ch === '=' ? 'same' : ch === '~' ? 'similar' : 'different', a0: i, a1: i, b0: j, b1: j });
      i++;
      j++;
    } else if (ch === 'a') {
      out.push({ kind: 'alphaOnly', a0: i, a1: i, b0: j, b1: j - 1 });
      i++;
    } else if (ch === 'b') {
      out.push({ kind: 'betaOnly', a0: i, a1: i - 1, b0: j, b1: j });
      j++;
    } else if (c >= 50 && c <= 57) {
      // '2' … '9': that many words of α written as one in β
      const q = c - 48;
      out.push({ kind: 'division', a0: i, a1: i + q - 1, b0: j, b1: j });
      i += q;
      j++;
    } else if (c >= 66 && c <= 90) {
      // 'B' … 'Z': one word of α written as 2 … 26 in β
      const q = c - 64;
      out.push({ kind: 'division', a0: i, a1: i, b0: j, b1: j + q - 1 });
      i++;
      j += q;
    } else return null;
  }
  const la = m.length || 1;
  const lb = m.targetLength ?? la;
  // a path that does not end where the match ends is not this match's path
  if (i - m.sourcePosition !== la || j - m.targetPosition !== lb) return null;
  return out;
}

/** How many steps of each kind a path has. */
export function countKinds(steps: readonly PathStep[]): Record<StepKind, number> {
  const n: Record<StepKind, number> = { same: 0, similar: 0, different: 0, alphaOnly: 0, betaOnly: 0, division: 0 };
  for (const s of steps) n[s.kind]++;
  return n;
}

/**
 * The words the path joins: every word of α with the word(s) of β it corresponds to. Words that
 * merely stand opposite each other ('different') are not linked unless `withDifferent` is set.
 */
export function pathLinks(steps: readonly PathStep[], withDifferent = false): { a: number; b: number; kind: StepKind }[] {
  const out: { a: number; b: number; kind: StepKind }[] = [];
  for (const s of steps) {
    if (s.kind === 'alphaOnly' || s.kind === 'betaOnly') continue;
    if (s.kind === 'different' && !withDifferent) continue;
    for (let a = s.a0; a <= s.a1; a++) for (let b = s.b0; b <= s.b1; b++) out.push({ a, b, kind: s.kind });
  }
  return out;
}

/**
 * For every word of the match in α the place in β it stands against, and the reverse
 * (`aToB[k]` belongs to token `sourcePosition + k`). A word that one witness has alone takes
 * the place of the word aligned before it (or, at the start, after it).
 */
export function pathMaps(m: WithPath, steps: readonly PathStep[]): { aToB: Int32Array; bToA: Int32Array } {
  const la = m.length || 1;
  const lb = m.targetLength ?? la;
  const aToB = new Int32Array(la).fill(-1);
  const bToA = new Int32Array(lb).fill(-1);
  for (const s of steps) {
    if (s.a1 < s.a0 || s.b1 < s.b0) continue;
    for (let a = s.a0; a <= s.a1; a++) aToB[a - m.sourcePosition] = s.b0;
    for (let b = s.b0; b <= s.b1; b++) bToA[b - m.targetPosition] = s.a0;
  }
  const fill = (v: Int32Array, first: number) => {
    let last = -1;
    for (let k = 0; k < v.length; k++) {
      if (v[k] >= 0) last = v[k];
      else if (last >= 0) v[k] = last;
    }
    // words alone before the first aligned one
    let next = first;
    for (let k = v.length - 1; k >= 0; k--) {
      if (v[k] >= 0) next = v[k];
      else v[k] = next;
    }
  };
  fill(aToB, m.targetPosition);
  fill(bToA, m.sourcePosition);
  return { aToB, bToA };
}

/** The sign shown for a step in the aligned view and written to the alignment table. */
export const STEP_SIGN: Record<StepKind, string> = { same: '=', similar: '≈', different: '≠', alphaOnly: '+', betaOnly: '+', division: '⌣' };
