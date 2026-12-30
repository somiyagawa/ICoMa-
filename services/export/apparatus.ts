/**
 * A negative critical apparatus from the word-level passage comparison.
 *
 * Base text is witness α; every place where β differs inside a parallel passage
 * becomes one entry, keyed to α's place — its reference (verse, section or line) where
 * α has one, with a raised numeral when the lemma occurs more than once in that place,
 * as editions write it — or, where α has no line breaks, to the α word number (1-based
 * token position):
 *
 *   12:3 ⲛϯⲛⲁⲣϩⲟⲧⲉ ] ⲉϣⲱⲡⲉ β        substitution        (12 … by word number)
 *   12:3 ⲁⲩⲱ² ] om. β               omission in β (the second ⲁⲩⲱ of 12:3)
 *   12:4 post ⲡⲉϫⲁϥ add. ⲛⲁϥ β       addition in β (ante … when nothing precedes)
 *   l. 21 ⲡⲛⲟⲩⲧⲉ ] ⲡⲛⲟⲩϯ β (orth.)   same word, different spelling (α cited by lines)
 *
 * The Latin abbreviations are the conventional ones and are not translated.
 */
import type { Token } from '../../types';
import type { Passage } from '../insights';
import { citeSpan } from '../locorum';
import type { RefIndex } from '../refs';
import { joinWords, type DiffUnit, type ScribalCause, type VariantType } from './textDiff';

export type AppKind = 'variant' | 'transposition' | 'omission' | 'addition' | 'orthographic';
export const APP_KINDS: AppKind[] = ['variant', 'transposition', 'omission', 'addition', 'orthographic'];
/** Substitution types shown as a second filter (orthographic and transposition are kinds of their own). */
export const SUB_TYPES = ['spelling', 'form', 'lexical'] as const;
export type SubType = (typeof SUB_TYPES)[number];

/** Conventional abbreviations for the mechanical causes. */
export const CAUSE_ABBR: Record<ScribalCause, string> = {
  homoeoteleuton: 'homoeot.',
  homoeoarcton: 'homoeoarct.',
  haplography: 'haplogr.',
  dittography: 'dittogr.',
};

export interface AppEntry {
  kind: AppKind;
  /** First α token of the lemma (0-based); for additions, the anchor word. */
  pos: number;
  /** Number of α words in the lemma (1 for additions: the anchor). */
  len: number;
  lemma: string;
  reading: string;
  /** Additions only: placed after (post) or before (ante) the anchor word. */
  anchor?: 'post' | 'ante';
  /** Substitutions: spelling, form or lexical. */
  type?: VariantType;
  /** Omissions/additions: a mechanical explanation that fits. */
  cause?: ScribalCause;
}

export type KindCounts = Record<AppKind, number>;
export const zeroCounts = (): KindCounts => ({ variant: 0, transposition: 0, omission: 0, addition: 0, orthographic: 0 });

/** Entries for one passage; `sStart` is the passage's first α token. */
export function apparatusEntries(units: readonly DiffUnit[], sStart: number): AppEntry[] {
  const out: AppEntry[] = [];
  let pos = sStart;
  for (let k = 0; k < units.length; k++) {
    const u = units[k];
    if (u.kind === 'same') {
      if (u.orthographic) out.push({ kind: 'orthographic', pos, len: u.alpha.length, lemma: joinWords(u.alpha), reading: joinWords(u.beta) });
    } else if (u.kind === 'variant') {
      out.push({ kind: u.transposed ? 'transposition' : 'variant', pos, len: u.alpha.length, lemma: joinWords(u.alpha), reading: joinWords(u.beta), type: u.type });
    } else if (u.kind === 'alphaOnly') {
      out.push({ kind: 'omission', pos, len: u.alpha.length, lemma: joinWords(u.alpha), reading: '', cause: u.cause });
    } else {
      // betaOnly: anchor on the preceding α word, or the following one at the start
      const prev = lastWord(units, k - 1, -1);
      if (prev) out.push({ kind: 'addition', pos: pos - 1, len: 1, lemma: prev, reading: joinWords(u.beta), anchor: 'post', cause: u.cause });
      else out.push({ kind: 'addition', pos, len: 1, lemma: lastWord(units, k + 1, 1) ?? '', reading: joinWords(u.beta), anchor: 'ante', cause: u.cause });
    }
    pos += u.alpha.length;
  }
  return out;
}

function lastWord(units: readonly DiffUnit[], from: number, step: 1 | -1): string | undefined {
  for (let k = from; k >= 0 && k < units.length; k += step) {
    const a = units[k].alpha;
    if (a.length) return step === -1 ? a[a.length - 1] : a[0];
  }
  return undefined;
}

export function countKinds(entries: readonly AppEntry[], into: KindCounts = zeroCounts()): KindCounts {
  for (const e of entries) into[e.kind]++;
  return into;
}

/** "12" or "12–14" (1-based α word numbers). */
export const entryRef = (e: AppEntry) => (e.len > 1 ? `${e.pos + 1}–${e.pos + e.len}` : `${e.pos + 1}`);

/** Where an entry stands, as the apparatus cites it. */
export interface EntryPlace {
  /** α's reference ("1:3", "l. 12", "1:3–4"), or the α word numbers ("12", "12–14") where α has no lines. */
  ref: string;
  /** Which occurrence of the lemma within that place it is (1, 2 …), when the lemma occurs there more
   *  than once; 0 otherwise (and always where α is cited by word numbers, which are unique). */
  occ: number;
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** 2 → "²", 12 → "¹²". */
export const superscript = (n: number) => String(n).replace(/\d/g, d => SUPERSCRIPT[Number(d)]);

/** Places longer than this (in words) are not searched for repeated lemmata. */
const OCC_SCAN_MAX = 5000;

/**
 * How the apparatus cites its entries. Where α has references (the labels that open its lines, or
 * its line numbers), an entry is cited by the place of its lemma ("1:3", "l. 12"; "1:3–4" for a
 * lemma that runs on), and a lemma that occurs more than once in that place gets the raised number
 * of its occurrence ("et²": the second et of the verse), as critical editions write it. Words are
 * compared as the collation compares them. Where α has no references, entries keep the α word
 * numbers. The places' bounds are found once each.
 */
export function entryCiter(tokensA: readonly Token[], refA: RefIndex | null | undefined): (e: AppEntry) => EntryPlace {
  const n = tokensA.length;
  if (!refA || n === 0) return e => ({ ref: entryRef(e), occ: 0 });
  const key = (i: number) => tokensA[i].normalized || tokensA[i].text.toLowerCase();
  // the tokens of a place are those whose reference begins on the same line (`anchor`, which never
  // decreases along the text): [from, to), found by bisection and kept
  const bounds = new Map<number, [number, number]>();
  const placeOf = (i: number): [number, number] => {
    const a = refA.anchor(i);
    const known = bounds.get(a);
    if (known) return known;
    let lo = 0;
    let hi = i;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (refA.anchor(mid) < a) lo = mid + 1;
      else hi = mid;
    }
    const from = lo;
    lo = i + 1;
    hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (refA.anchor(mid) <= a) lo = mid + 1;
      else hi = mid;
    }
    const b: [number, number] = [from, lo];
    bounds.set(a, b);
    return b;
  };
  const same = (x: number, y: number, len: number) => {
    for (let k = 0; k < len; k++) if (key(x + k) !== key(y + k)) return false;
    return true;
  };
  return e => {
    const pos = Math.max(0, Math.min(n - 1, e.pos));
    const len = Math.max(1, Math.min(e.len, n - pos));
    const ref = refA.span(pos, len);
    if (!e.lemma) return { ref, occ: 0 };
    const [from, to] = placeOf(pos);
    if (pos + len > to || to - from > OCC_SCAN_MAX) return { ref, occ: 0 };
    let total = 0;
    let occ = 0;
    for (let j = from; j + len <= to; j++)
      if (same(j, pos, len)) {
        total++;
        if (j === pos) occ = total;
      }
    return { ref, occ: total > 1 ? occ : 0 };
  };
}

/** One entry as a line of the plain-text apparatus; `place` from `entryCiter` (α word numbers without it). */
export function formatEntry(e: AppEntry, siglum = 'β', place?: EntryPlace): string {
  const cause = e.cause ? ` (${CAUSE_ABBR[e.cause]})` : '';
  const ref = place?.ref ?? entryRef(e);
  const lemma = e.lemma + (place?.occ ? superscript(place.occ) : '');
  switch (e.kind) {
    case 'variant':
      return `${ref} ${lemma} ] ${e.reading} ${siglum}`;
    case 'transposition':
      return `${ref} ${lemma} ] ${e.reading} ${siglum} (tr.)`;
    case 'orthographic':
      return `${ref} ${lemma} ] ${e.reading} ${siglum} (orth.)`;
    case 'omission':
      return `${ref} ${lemma} ] om. ${siglum}${cause}`;
    case 'addition':
      return `${ref} ${e.anchor ?? 'post'} ${lemma} add. ${e.reading} ${siglum}${cause}`;
  }
}

/** "§3  α 1:3–5 | β 2:1–4": each witness by its references where it has them, else by word numbers
 *  ("α 120–134"; 1-based, both ends included). */
export const passageHeading = (n: number, p: Passage, refA?: RefIndex | null, refB?: RefIndex | null) =>
  `§${n}  α ${citeSpan(refA, p.sStart, p.sEnd)} | β ${citeSpan(refB, p.tStart, p.tEnd)}`;

export interface ApparatusTextInput {
  passages: readonly Passage[];
  diffs: ReadonlyMap<number, DiffUnit[]>;
  header: string[];
  kinds?: ReadonlySet<AppKind>;
  /** Substitution types to keep (all when absent). */
  types?: ReadonlySet<string>;
  /** α's words and the references of both witnesses: entries and passages are then cited by place
   *  (`entryCiter`, `passageHeading`); without them, by word numbers. */
  tokensA?: readonly Token[];
  refA?: RefIndex | null;
  refB?: RefIndex | null;
}

/** Does an entry pass the kind and substitution-type filters? */
export const entryVisible = (e: AppEntry, kinds?: ReadonlySet<string>, types?: ReadonlySet<string>) =>
  (!kinds || kinds.has(e.kind)) && (e.kind !== 'variant' || !types || !e.type || types.has(e.type));

/** Plain-text apparatus, one passage block after another, in α order. */
export function apparatusText({ passages, diffs, header, kinds, types, tokensA, refA, refB }: ApparatusTextInput): string {
  const lines = [...header, ''];
  const cite = entryCiter(tokensA ?? [], tokensA ? refA : null);
  const ordered = [...passages].sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart);
  ordered.forEach((p, i) => {
    const units = diffs.get(p.id);
    if (!units) return;
    const entries = apparatusEntries(units, p.sStart).filter(e => entryVisible(e, kinds, types));
    if (!entries.length) return;
    lines.push(passageHeading(i + 1, p, refA, refB));
    for (const e of entries) lines.push('  ' + formatEntry(e, 'β', cite(e)));
    lines.push('');
  });
  return lines.join('\n');
}

/** Header lines for the plain-text apparatus (title, sigla, key); `byPlaces` when α is cited by its
 *  references, which the key then explains instead of word numbers. */
export function apparatusHeader(t: (key: string) => string, witnessA: string, witnessB: string, stamp: string, byPlaces = false): string[] {
  return [t('app.title'), '', `α = ${witnessA}`, `β = ${witnessB}`, '', t('app.key'), t(byPlaces ? 'app.places' : 'app.numbers'), stamp];
}
