/**
 * Optional normalisation profiles for matching.
 *
 * They change only the comparison key of each token (Token.normalized); the text
 * shown, exported and cited stays exactly as transcribed. With no profile switched
 * on, tokens are compared case-folded, as in every earlier version.
 *
 *   marks     diacritics, accents, breathings, supralinear strokes, Hebrew/Arabic/
 *             Syriac vowel points (Indic vowel signs are letters and are kept)
 *   coptic    ϯ = ⲧⲓ, ⲑ = ⲧϩ, ⲫ = ⲡϩ, ⲭ = ⲕϩ, ⲯ = ⲡⲥ, ⲝ = ⲕⲥ, ⲉⲓ = ⲓ
 *   latin     u = v, i = j, æ = ae, œ = oe, ſ = s
 *   semitic   Hebrew final forms; Arabic alef variants, alef maqṣūra, tāʾ marbūṭa
 */
export interface NormalizeOptions {
  marks?: boolean;
  coptic?: boolean;
  latin?: boolean;
  semitic?: boolean;
}

export const NORMALIZE_KEYS: (keyof NormalizeOptions)[] = ['marks', 'coptic', 'latin', 'semitic'];

export const hasNormalization = (o?: NormalizeOptions | null): o is NormalizeOptions => !!o && NORMALIZE_KEYS.some(k => o[k]);

/** Combining marks that are diacritics, not letters (Indic matras are left alone). */
const MARKS =
  /[\u0300-\u036f\u0483-\u0489\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0730-\u074a\u1dc0-\u1dff\u20d0-\u20ff\u2cef-\u2cf1\ufe20-\ufe2f]/g;

const COPTIC: [RegExp, string][] = [
  [/\u03ef/g, '\u2ca7\u2c93'], // ϯ → ⲧⲓ
  [/\u2c91/g, '\u2ca7\u03e9'], // ⲑ → ⲧϩ
  [/\u2cab/g, '\u2ca1\u03e9'], // ⲫ → ⲡϩ
  [/\u2cad/g, '\u2c95\u03e9'], // ⲭ → ⲕϩ
  [/\u2caf/g, '\u2ca1\u2ca5'], // ⲯ → ⲡⲥ
  [/\u2c9d/g, '\u2c95\u2ca5'], // ⲝ → ⲕⲥ
  [/\u2c89\u2c93/g, '\u2c93'], // ⲉⲓ → ⲓ
];

const LATIN: [RegExp, string][] = [
  [/v/g, 'u'],
  [/j/g, 'i'],
  [/\u00e6/g, 'ae'],
  [/\u0153/g, 'oe'],
  [/\u017f/g, 's'],
];

const SEMITIC: [RegExp, string][] = [
  [/\u05da/g, '\u05db'], // ך → כ
  [/\u05dd/g, '\u05de'], // ם → מ
  [/\u05df/g, '\u05e0'], // ן → נ
  [/\u05e3/g, '\u05e4'], // ף → פ
  [/\u05e5/g, '\u05e6'], // ץ → צ
  [/[\u0622\u0623\u0625\u0671]/g, '\u0627'], // آ أ إ ٱ → ا
  [/\u0649/g, '\u064a'], // ى → ي
  [/\u0629/g, '\u0647'], // ة → ه
  [/\u0640/g, ''], // tatweel
];

/** The comparison key of one (already lower-cased) token. */
export function normalizeKey(word: string, o?: NormalizeOptions | null): string {
  if (!hasNormalization(o)) return word;
  let s = word;
  if (o.marks) s = s.normalize('NFD').replace(MARKS, '').replace(/\u03c2/g, '\u03c3').normalize('NFC');
  if (o.coptic) for (const [re, to] of COPTIC) s = s.replace(re, to);
  if (o.latin) for (const [re, to] of LATIN) s = s.replace(re, to);
  if (o.semitic) for (const [re, to] of SEMITIC) s = s.replace(re, to);
  return s || word;
}

/** Short human-readable summary for reports, e.g. "marks, coptic". */
export const describeNormalization = (o?: NormalizeOptions | null) => (hasNormalization(o) ? NORMALIZE_KEYS.filter(k => o[k]).join(', ') : '');
