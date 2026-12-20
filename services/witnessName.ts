import type { Language } from './i18n';
import { tx } from './i18nExtra';

/**
 * The names of the two witnesses.
 *
 * A witness the reader has not named has no name of its own (an empty string in the state, the
 * draft, the History, a link and a package). Wherever a name is shown — the figures, the reader,
 * the reports, the exports — it is then called “Witness α” / “Witness β” in the language of the
 * interface (or of the report), and follows that language when it changes.
 *
 * ICoMa up to 3.13.5 filled an unnamed witness with the English names “Source Text” and “Target
 * Text”. These were never chosen by the reader, so wherever they are read back — a draft, a link,
 * and since 3.13.7 (decided by the author on 2026-12-19) a session of the History and a package —
 * they count as no name. Nothing stored is rewritten: the old names are only read as none.
 */
export type WitnessSide = 'a' | 'b';

/** The name shown for a witness: its own, or “Witness α / β” in `lang`. */
export const witnessName = (lang: Language, side: WitnessSide, name?: string | null): string =>
  (typeof name === 'string' ? name.trim() : '') || tx(lang, side === 'a' ? 'wit.a' : 'wit.b');

/** The default names of ICoMa ≤ 3.13.5 for an unnamed witness. */
export const OLD_DEFAULT_NAME: Record<WitnessSide, string> = { a: 'Source Text', b: 'Target Text' };

/** A name read back (draft, link, History, package): the old default of its side counts as no name. */
export const ownName = (side: WitnessSide, name?: string | null): string => {
  if (typeof name !== 'string') return '';
  return name === OLD_DEFAULT_NAME[side] ? '' : name;
};

/**
 * The label of a session of the History as shown. ICoMa ≤ 3.13.5 labelled a session of unnamed
 * witnesses “Source Text ↔ Target Text — <date>”; the old default names in such a label are shown
 * as “Witness α / β” in `lang`. Any other label (one the reader wrote, names of their own) is
 * shown as stored. The stored label itself is not changed.
 */
export const shownLabel = (lang: Language, label: string): string => {
  const m = /^(.*?) ↔ (.*?) — (.*)$/s.exec(label);
  if (!m) return label;
  const a = m[1] === OLD_DEFAULT_NAME.a ? witnessName(lang, 'a', '') : m[1];
  const b = m[2] === OLD_DEFAULT_NAME.b ? witnessName(lang, 'b', '') : m[2];
  return a === m[1] && b === m[2] ? label : `${a} ↔ ${b} — ${m[3]}`;
};
