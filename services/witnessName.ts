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
 * Text”. In a draft or a link these were never chosen by the reader, so they are read as no name;
 * a saved session or a package keeps whatever names it was saved with.
 */
export type WitnessSide = 'a' | 'b';

/** The name shown for a witness: its own, or “Witness α / β” in `lang`. */
export const witnessName = (lang: Language, side: WitnessSide, name?: string | null): string =>
  (typeof name === 'string' ? name.trim() : '') || tx(lang, side === 'a' ? 'wit.a' : 'wit.b');

/** The default names of ICoMa ≤ 3.13.5 for an unnamed witness. */
export const OLD_DEFAULT_NAME: Record<WitnessSide, string> = { a: 'Source Text', b: 'Target Text' };

/** A name read from a draft or a link: the old default of its side counts as no name. */
export const ownName = (side: WitnessSide, name?: string | null): string => {
  if (typeof name !== 'string') return '';
  return name === OLD_DEFAULT_NAME[side] ? '' : name;
};
