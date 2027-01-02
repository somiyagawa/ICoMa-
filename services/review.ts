import type { Match } from '../types';

/**
 * The scholar's review of candidate matches: accepted, uncertain or rejected, with a note.
 * Reviews are keyed by the match's spans, so they survive re-runs with other parameters
 * wherever the same alignment is found again, and are stored per pair of witnesses.
 */
export type Verdict = 'yes' | 'maybe' | 'no';
export interface Review {
  v?: Verdict;
  note?: string;
  /** last change (ms) */
  t: number;
}
export type Reviews = Record<string, Review>;

export const VERDICTS: Verdict[] = ['yes', 'maybe', 'no'];

export const matchKey = (m: Match): string => {
  const la = m.length || 1;
  return `${m.sourcePosition}+${la}:${m.targetPosition}+${m.targetLength ?? la}`;
};

/** FNV-1a over both witnesses (sampled beyond 400k characters each, with lengths). */
export function witnessesHash(a: string, b: string): string {
  let h = 0x811c9dc5;
  const feed = (s: string) => {
    const n = s.length;
    const step = n > 400_000 ? Math.ceil(n / 400_000) : 1;
    for (let i = 0; i < n; i += step) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= n;
    h = Math.imul(h, 0x01000193);
  };
  feed(a);
  h ^= 0xff;
  feed(b);
  return (h >>> 0).toString(36) + '-' + a.length.toString(36) + '-' + b.length.toString(36);
}

/**
 * Reviews are keyed by token positions, so they belong to one way of counting tokens: with the
 * line-initial reference labels of the witnesses left out (the default since 3.10: `labelFree`),
 * or with the labels counted as words (earlier versions; "collate labels as text"). The two
 * are stored apart, so a verdict can never land on another stretch of text.
 */
export const reviewStoreKey = (a: string, b: string, labelFree: boolean, markFree = false): string =>
  witnessesHash(a, b) + (labelFree ? '~L' : '') + (markFree ? '~O' : '');
// `markFree` (3.14.12): the paragraph marks ○ at the start or end of lines of Chinese and Japanese texts are
// not tokens. Only results that left such marks out are stored under this key; every other pair keeps its key.

/**
 * Carry reviews from one way of counting to the other. `maskA`/`maskB` mark the label tokens
 * among all tokens of a witness (null: none). 'drop': positions that count the labels → positions
 * without them; 'restore': the reverse. Spans that consist of labels only are left behind.
 */
export function remapReviews(reviews: Reviews, maskA: Uint8Array | null, maskB: Uint8Array | null, dir: 'drop' | 'restore'): Reviews {
  const side = (mask: Uint8Array | null) => {
    if (!mask) return (s: number, len: number): [number, number] | null => [s, len];
    const n = mask.length;
    if (dir === 'drop') {
      const pre = new Int32Array(n + 1); // label tokens among the first i tokens
      for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + mask[i];
      return (s: number, len: number): [number, number] | null => {
        if (s < 0 || len < 1 || s + len > n) return null;
        const kept = len - (pre[s + len] - pre[s]);
        return kept > 0 ? [s - pre[s], kept] : null;
      };
    }
    const at: number[] = []; // position, among all tokens, of each token that is not a label
    for (let i = 0; i < n; i++) if (!mask[i]) at.push(i);
    return (s: number, len: number): [number, number] | null => {
      if (s < 0 || len < 1 || s + len > at.length) return null;
      return [at[s], at[s + len - 1] - at[s] + 1];
    };
  };
  const mapA = side(maskA);
  const mapB = side(maskB);
  const out: Reviews = {};
  for (const [key, r] of Object.entries(reviews)) {
    const m = /^(\d+)\+(\d+):(\d+)\+(\d+)$/.exec(key);
    if (!m) continue;
    const a = mapA(+m[1], +m[2]);
    const b = mapB(+m[3], +m[4]);
    if (!a || !b) continue;
    const k = `${a[0]}+${a[1]}:${b[0]}+${b[1]}`;
    if (!out[k] || out[k].t < r.t) out[k] = r;
  }
  return out;
}

/**
 * Carry reviews between two ways of counting the same tokens. `from*` and `to*` mark, among all tokens of
 * a witness counted in the fullest way, those each way leaves out (null: none): positions are restored
 * to the full count, then the tokens the target way leaves out are dropped.
 */
export function carryReviews(
  reviews: Reviews,
  fromA: Uint8Array | null,
  fromB: Uint8Array | null,
  toA: Uint8Array | null,
  toB: Uint8Array | null
): Reviews {
  return remapReviews(remapReviews(reviews, fromA, fromB, 'restore'), toA, toB, 'drop');
}

/** Either mask (1 where `x` or `y` is 1); null when both are null. */
export function unionMask(x: Uint8Array | null, y: Uint8Array | null): Uint8Array | null {
  if (!x) return y;
  if (!y) return x;
  const out = new Uint8Array(Math.max(x.length, y.length));
  for (let i = 0; i < out.length; i++) out[i] = (x[i] || 0) | (y[i] || 0);
  return out;
}

const STORE = 'icoma-reviews';
const KEEP = 30;

type Store = Record<string, { r: Reviews; t: number }>;

function readStore(): Store {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '{}') as Store;
  } catch {
    return {};
  }
}

export function loadReviews(hash: string): Reviews {
  return readStore()[hash]?.r ?? {};
}

/** Keeps the reviews of the last 30 pairs of witnesses. False when the browser's storage is full
 *  or unavailable: the reviews then stay in memory for this visit only (the caller says so). */
export function saveReviews(hash: string, reviews: Reviews): boolean {
  try {
    const store = readStore();
    if (Object.keys(reviews).length === 0) delete store[hash];
    else store[hash] = { r: reviews, t: Date.now() };
    const keys = Object.keys(store).sort((x, y) => store[y].t - store[x].t);
    for (const k of keys.slice(KEEP)) delete store[k];
    localStorage.setItem(STORE, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export interface ReviewCounts {
  yes: number;
  maybe: number;
  no: number;
  reviewed: number;
  total: number;
}

export function countReviews(matches: readonly Match[], reviews: Reviews): ReviewCounts {
  const c: ReviewCounts = { yes: 0, maybe: 0, no: 0, reviewed: 0, total: matches.length };
  for (const m of matches) {
    const v = reviews[matchKey(m)]?.v;
    if (v) {
      c[v]++;
      c.reviewed++;
    }
  }
  return c;
}

export type ReviewFilter = 'all' | 'open' | Verdict;

export function passesReview(m: Match, reviews: Reviews, f: ReviewFilter): boolean {
  if (f === 'all') return true;
  const v = reviews[matchKey(m)]?.v;
  return f === 'open' ? !v : v === f;
}

export const VERDICT_STYLE: Record<Verdict, { icon: string; fg: string; bg: string; border: string }> = {
  yes: { icon: '✓', fg: '#166534', bg: '#dcfce7', border: '#86efac' },
  maybe: { icon: '?', fg: '#92400e', bg: '#fef3c7', border: '#fcd34d' },
  no: { icon: '✕', fg: '#991b1b', bg: '#fee2e2', border: '#fca5a5' },
};
