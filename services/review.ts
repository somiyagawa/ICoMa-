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

/** Keeps the reviews of the last 30 pairs of witnesses. */
export function saveReviews(hash: string, reviews: Reviews): void {
  try {
    const store = readStore();
    if (Object.keys(reviews).length === 0) delete store[hash];
    else store[hash] = { r: reviews, t: Date.now() };
    const keys = Object.keys(store).sort((x, y) => store[y].t - store[x].t);
    for (const k of keys.slice(KEEP)) delete store[k];
    localStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    /* storage full or unavailable: reviews stay in memory for this visit */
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
