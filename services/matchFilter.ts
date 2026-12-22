import type { Match } from '../types';
import { foldText } from './concordance';
import type { RefIndex } from './refs';

/**
 * The filter of the matches (the box above the gallery, the table and the reader).
 *
 * A match passes when its wording in α or β contains the query, compared as the reader's
 * search compares words by default (case and diacritics ignored: θεος finds θεὸς, ⲛⲟⲩⲧⲉ finds
 * ⲛⲟⲩⲧⲉ with a stroke), or when it lies at the place the query names, written as the cards
 * cite places: a label (1:3), a chapter (3 → 3:1, 3:2 …), a span (1:3–5), a line of a witness
 * cited by lines (l. 12, 12). A siglum before the place (α 1:3, β 12) looks in that witness
 * only; there, a witness without lines is cited by the number of its words, counted from 1
 * (β 31, as on the cards).
 */
export type Side = 'A' | 'B';

export interface PlaceHit {
  side: Side;
  /** Token ranges [from, to) of the place in that witness. */
  ranges: [number, number][];
  /** The place as found, for the note under the filter ("3:1–36", "l. 12", "31"). */
  label: string;
}

export interface MatchFilter {
  query: string;
  /** The query as compared with the wording ('' when it has nothing to compare). */
  words: string;
  /** The witnesses in which the query names a place. */
  places: PlaceHit[];
  test(m: Match): boolean;
}

/** Chinese characters and kana are words of their own, and engines join them with or without
 *  spaces ("基 督 福 音", "基督福音"): the spaces between them do not count. */
const squeeze = (s: string) => s.replace(/([\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])\s+(?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])/gu, '$1');

const foldedA = new WeakMap<Match, string>();
const foldedB = new WeakMap<Match, string>();
const folded = (cache: WeakMap<Match, string>, m: Match, phrase: string) => {
  let f = cache.get(m);
  if (f === undefined) cache.set(m, (f = squeeze(foldText(phrase))));
  return f;
};

const overlaps = (ranges: readonly [number, number][], start: number, len: number) => {
  const end = start + Math.max(1, len);
  for (const [a, b] of ranges) if (a < end && start < b) return true;
  return false;
};

/** The query is written as a place (1:3, 3, 1:3–5, l. 12, β 31, Ps 26.4), whether or not the
 *  witnesses have it: the note under the filter then says that neither has it. */
export const looksLikePlace = (q: string) =>
  /^(?:[αβ]\s*)?(?:(?:ll?\.?|§)\s*)?(?:[A-Za-z]{1,6}\.?\s?)?\d+[a-z]?(?:[.:,]\d+[a-z]?){0,3}(?:\s*[–—-]\s*(?:[A-Za-z]{1,6}\.?\s?)?\d+[a-z]?(?:[.:,]\d+[a-z]?){0,3})?$/.test(q.trim());

export function buildMatchFilter(
  query: string,
  refA: RefIndex | null | undefined,
  refB: RefIndex | null | undefined,
  /** Tokens of α and β (to bound word numbers). */
  lenA: number,
  lenB: number
): MatchFilter | null {
  const q = query.normalize('NFC').trim();
  if (!q) return null;
  // a siglum, then a place: "α 1:3", "β12" (not the first letter of a Greek word: αρχη)
  const sig = /^([αβ])(?:\s+|(?=\d))(.+)$/.exec(q);
  const sides: Side[] = sig ? [sig[1] === 'α' ? 'A' : 'B'] : ['A', 'B'];
  const place = sig ? sig[2].trim() : q;
  const places: PlaceHit[] = [];
  for (const side of sides) {
    const ref = side === 'A' ? refA : refB;
    const len = side === 'A' ? lenA : lenB;
    let ranges: [number, number][] = [];
    let label = '';
    if (ref) {
      ranges = ref.ranges(place);
      if (ranges.length) label = ref.span(ranges[0][0], ranges[0][1] - ranges[0][0]);
    } else if (sig) {
      // a witness without lines: its words by number, as the cards cite it
      const w = /^(\d+)(?:\s*[–—-]\s*(\d+))?$/.exec(place);
      if (w) {
        const a = Number(w[1]);
        const b = Math.min(len, w[2] ? Number(w[2]) : a);
        if (a >= 1 && a <= b) {
          ranges = [[a - 1, b]];
          label = a === b ? String(a) : `${a}–${b}`;
        }
      }
    }
    if (ranges.length) places.push({ side, ranges, label: ranges.length > 1 ? `${label} (+${ranges.length - 1})` : label });
  }
  // "α 1:3" names a place only; a query without a siglum is also looked for in the wording
  const words = sig && places.length ? '' : squeeze(foldText(q));
  return {
    query: q,
    words,
    places,
    test(m: Match) {
      if (words && (folded(foldedA, m, m.sourcePhrase).includes(words) || folded(foldedB, m, m.targetPhrase).includes(words))) return true;
      for (const p of places) {
        const hit = p.side === 'A' ? overlaps(p.ranges, m.sourcePosition, m.length || 1) : overlaps(p.ranges, m.targetPosition, m.targetLength ?? (m.length || 1));
        if (hit) return true;
      }
      return false;
    },
  };
}
