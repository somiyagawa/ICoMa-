/**
 * A negative critical apparatus from the word-level passage comparison.
 *
 * Base text is witness α; every place where β differs inside a parallel passage
 * becomes one entry, keyed to the α word number (1-based token position):
 *
 *   12 ⲛϯⲛⲁⲣϩⲟⲧⲉ ] ⲉϣⲱⲡⲉ β          substitution
 *   15 ⲁⲩⲱ ] om. β                  omission in β
 *   18 post ⲡⲉϫⲁϥ add. ⲛⲁϥ β         addition in β (ante … when nothing precedes)
 *   21 ⲡⲛⲟⲩⲧⲉ ] ⲡⲛⲟⲩϯ β (orth.)      same word, different spelling
 *
 * The Latin abbreviations are the conventional ones and are not translated.
 */
import type { Passage } from '../insights';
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

export function formatEntry(e: AppEntry, siglum = 'β'): string {
  const cause = e.cause ? ` (${CAUSE_ABBR[e.cause]})` : '';
  switch (e.kind) {
    case 'variant':
      return `${entryRef(e)} ${e.lemma} ] ${e.reading} ${siglum}`;
    case 'transposition':
      return `${entryRef(e)} ${e.lemma} ] ${e.reading} ${siglum} (tr.)`;
    case 'orthographic':
      return `${entryRef(e)} ${e.lemma} ] ${e.reading} ${siglum} (orth.)`;
    case 'omission':
      return `${entryRef(e)} ${e.lemma} ] om. ${siglum}${cause}`;
    case 'addition':
      return `${entryRef(e)} ${e.anchor ?? 'post'} ${e.lemma} add. ${e.reading} ${siglum}${cause}`;
  }
}

/** "§3  α 120–134 | β 98–110" (1-based, both ends included). */
export const passageHeading = (n: number, p: Passage) => `§${n}  α ${p.sStart + 1}–${p.sEnd} | β ${p.tStart + 1}–${p.tEnd}`;

export interface ApparatusTextInput {
  passages: readonly Passage[];
  diffs: ReadonlyMap<number, DiffUnit[]>;
  header: string[];
  kinds?: ReadonlySet<AppKind>;
  /** Substitution types to keep (all when absent). */
  types?: ReadonlySet<string>;
}

/** Does an entry pass the kind and substitution-type filters? */
export const entryVisible = (e: AppEntry, kinds?: ReadonlySet<string>, types?: ReadonlySet<string>) =>
  (!kinds || kinds.has(e.kind)) && (e.kind !== 'variant' || !types || !e.type || types.has(e.type));

/** Plain-text apparatus, one passage block after another, in α order. */
export function apparatusText({ passages, diffs, header, kinds, types }: ApparatusTextInput): string {
  const lines = [...header, ''];
  const ordered = [...passages].sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart);
  ordered.forEach((p, i) => {
    const units = diffs.get(p.id);
    if (!units) return;
    const entries = apparatusEntries(units, p.sStart).filter(e => entryVisible(e, kinds, types));
    if (!entries.length) return;
    lines.push(passageHeading(i + 1, p));
    for (const e of entries) lines.push('  ' + formatEntry(e));
    lines.push('');
  });
  return lines.join('\n');
}

/** Header lines for the plain-text apparatus (title, sigla, key). */
export function apparatusHeader(t: (key: string) => string, witnessA: string, witnessB: string, stamp: string): string[] {
  return [t('app.title'), '', `α = ${witnessA}`, `β = ${witnessB}`, '', t('app.key'), t('app.numbers'), stamp];
}
