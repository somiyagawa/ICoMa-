/**
 * Ticks for the position axes of the figures in each witness's own places (3.14.10), instead of
 * word numbers (heatmap: 0, 2,000, 4,000 …) or shares (alignment flow: 0 %, 25 % …):
 *
 *   chapters   where the witness's labels have chapters (1:1, 1:2 … 2:1 → 1, 2 …; Ps 26.4 → Ps 26);
 *   places     its labels themselves (1:3, § 5, 12a) — when fewer than three chapters are in view
 *              (zoomed in), or when the labels have no chapters;
 *   lines      the numbers of its lines, for a witness cited by lines (l. 12 → 12).
 *
 * A witness without line breaks has no places (`placeScale` returns null): its figures keep word
 * positions. Ticks are thinned by a round step (every 1, 2, 5, 10, 20, 25, 50 … chapters, verses or
 * lines) until their labels no longer collide; the first of a numbering (chapter 1, verse 1 of a
 * chapter, line 1) is added where it fits.
 */
import type { RefIndex } from './refs';

export type PlaceLevel = 'chapter' | 'label' | 'line';

export interface PlaceTick {
  /** Index of the first token of the place. */
  pos: number;
  /** What the axis writes: the chapter ("3"), the label ("3:16") or the line ("120"). */
  text: string;
}

export interface PlaceTickSet {
  level: PlaceLevel;
  ticks: PlaceTick[];
}

interface Entry {
  pos: number;
  text: string;
  /** The number the step is taken on (the chapter's, the verse's, the line's); NaN when the
   *  place does not end in a plain number (12b, iv). */
  num: number;
}

export interface PlaceScale {
  /** Where each chapter begins (null when the labels have no chapters). */
  chapters: Entry[] | null;
  /** Where each label or line begins. */
  places: Entry[];
  /** How the places are written: labels, or the numbers of lines. */
  kind: 'label' | 'line';
}

/** "1:3" → 3, "Ps 26" → 26, "12a" → 12, "[3]" → 3, "12b" → NaN, "§ 5" → 5. */
function lastNumber(text: string): number {
  const m = /(\d+)([a-z]?)[\])]?$/.exec(text);
  if (!m) return NaN;
  return m[2] && m[2] !== 'a' ? NaN : Number(m[1]);
}

/** "1:3" → "1", "Ps 26.4" → "Ps 26", "1.2.3" → "1.2"; null for a label without a chapter ("12", "§ 5"). */
function chapterOf(label: string): string | null {
  const t = label.replace(/^[[(]|[\])]$/g, '');
  const i = Math.max(t.lastIndexOf(':'), t.lastIndexOf('.'), t.lastIndexOf(','));
  if (i <= 0 || i >= t.length - 1) return null;
  const head = t.slice(0, i).trim();
  return /\d/.test(head) ? head : null;
}

const cache = new WeakMap<RefIndex, { total: number; scale: PlaceScale }>();

/** The places of a witness along its words (cached per reference index). Null without references. */
export function placeScale(ref: RefIndex | null | undefined, total: number): PlaceScale | null {
  if (!ref || total <= 0) return null;
  const hit = cache.get(ref);
  if (hit && hit.total === total) return hit.scale;
  const places: Entry[] = [];
  let prev = -1;
  for (let i = 0; i < total; i++) {
    const a = ref.anchor(i);
    if (a === prev) continue;
    prev = a;
    const text = ref.kind === 'label' ? ref.of(i) : String(a + 1);
    places.push({ pos: i, text, num: lastNumber(text) });
  }
  let chapters: Entry[] | null = null;
  if (ref.kind === 'label' && places.length) {
    const keys = places.map(p => chapterOf(p.text));
    const withKey = keys.filter(k => k !== null).length;
    if (withKey >= places.length * 0.6) {
      const out: Entry[] = [];
      let last: string | null = null;
      places.forEach((p, k) => {
        const key = keys[k];
        if (key === null || key === last) return;
        last = key;
        out.push({ pos: p.pos, text: key, num: lastNumber(key) });
      });
      if (out.length >= 2) chapters = out;
    }
  }
  const scale: PlaceScale = { chapters, places, kind: ref.kind };
  cache.set(ref, { total, scale });
  return scale;
}

/** The widest text any level of the scale may write on its axis (for the room beside the axis). */
export function widestPlace(scale: PlaceScale, measure: (s: string) => number): number {
  let w = 0;
  for (const e of scale.places) w = Math.max(w, measure(e.text));
  for (const e of scale.chapters ?? []) w = Math.max(w, measure(e.text));
  return w;
}

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000];

/** Entries whose first token lies in [from, to]. */
function inView(es: Entry[], from: number, to: number): Entry[] {
  let lo = 0;
  let hi = es.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (es[mid].pos < from) lo = mid + 1;
    else hi = mid;
  }
  const out: Entry[] = [];
  for (let i = lo; i < es.length && es[i].pos <= to; i++) out.push(es[i]);
  return out;
}

/**
 * The ticks of an axis that shows the tokens [from, to] over `px` pixels. `need(a, b)` is the
 * least distance in pixels between the positions of two neighbouring ticks with the texts a and b
 * (half their widths and a gap across; the height of a line and a gap down).
 */
export function placeTicks(scale: PlaceScale, from: number, to: number, px: number, need: (a: string, b: string) => number): PlaceTickSet {
  const perTok = px / Math.max(1e-9, to - from);
  const fits = (xs: Entry[]) => {
    for (let i = 1; i < xs.length; i++) if ((xs[i].pos - xs[i - 1].pos) * perTok < need(xs[i - 1].text, xs[i].text)) return false;
    return true;
  };
  /** Ticks every `step`, then the first of each numbering where it leaves room on both sides. */
  const thin = (vis: Entry[]): Entry[] => {
    const numbered = vis.filter(e => Number.isFinite(e.num));
    let kept: Entry[] | null = null;
    for (const s of STEPS) {
      const xs = numbered.filter(e => e.num % s === 0);
      if (fits(xs)) {
        kept = xs;
        break;
      }
    }
    if (!kept) {
      // uneven places (two short chapters side by side at every step): keep what has room, in order
      kept = [];
      for (const e of numbered) if (!kept.length || fits([kept[kept.length - 1], e])) kept.push(e);
    }
    for (const e of numbered) {
      if (e.num !== 1 || kept.includes(e)) continue;
      const at = kept.findIndex(k => k.pos > e.pos);
      const before = at < 0 ? kept[kept.length - 1] : kept[at - 1];
      const after = at < 0 ? undefined : kept[at];
      if ((!before || fits([before, e])) && (!after || fits([e, after]))) kept.splice(at < 0 ? kept.length : at, 0, e);
    }
    return kept;
  };
  const finer: PlaceLevel = scale.kind === 'line' ? 'line' : 'label';
  if (scale.chapters) {
    const vis = inView(scale.chapters, from, to);
    if (vis.length >= 3) return { level: 'chapter', ticks: thin(vis).map(({ pos, text }) => ({ pos, text })) };
  }
  return { level: finer, ticks: thin(inView(scale.places, from, to)).map(({ pos, text }) => ({ pos, text })) };
}
