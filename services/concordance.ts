import type { Token } from '../types';
import { normalizeKey } from './normalize';
import { joinWords } from './export/textDiff';

/**
 * Search inside the witnesses, for the reader's find box and its concordance.
 *
 * A query is one or more words. Each must equal a word of the text, compared without
 * regard to case and diacritics (accents, breathings, supralinear strokes, vowel points);
 * `*` stands for any run of letters (ⲛⲟⲩⲧⲉ*, *tio*), and a lone `*` for any one word
 * ("in * erat"). Several words must follow one another. In texts written without spaces
 * (Chinese, Japanese) every character is a word, and the query is read the same way.
 *
 * With `exact`, a word must be written as in the query: case and diacritics count (θεός
 * is not θεὸς, ϩⲛ̄ is not ϩⲛ). Forms are compared in Unicode NFC, so a precomposed letter
 * equals the same letter with a combining mark.
 */

/** Hits kept per witness; more than this is reported as "at least". */
export const HIT_CAP = 5000;

const foldCache = new WeakMap<readonly Token[], string[]>();
// eslint-disable-next-line no-control-regex
const ASCII = /^[\x00-\x7f]*$/;
/** Lower-cased and stripped of diacritics (plain ASCII needs only the first). */
const foldForm = (s: string) => (ASCII.test(s) ? s.toLowerCase() : normalizeKey(s.toLowerCase(), { marks: true }));

/** Case- and diacritic-folded forms of a witness's tokens (computed once per result). */
export function foldedForms(tokens: readonly Token[]): string[] {
  let f = foldCache.get(tokens);
  if (!f) {
    f = new Array(tokens.length);
    for (let i = 0; i < tokens.length; i++) f[i] = foldForm(tokens[i].text);
    foldCache.set(tokens, f);
  }
  return f;
}

const exactCache = new WeakMap<readonly Token[], string[]>();
/** A form as written, in NFC (plain ASCII is left as it is). */
const asWritten = (s: string) => (ASCII.test(s) ? s : s.normalize('NFC'));

/** The forms of a witness's tokens as written (NFC), for the exact search. */
export function exactForms(tokens: readonly Token[]): string[] {
  let f = exactCache.get(tokens);
  if (!f) {
    f = new Array(tokens.length);
    for (let i = 0; i < tokens.length; i++) f[i] = asWritten(tokens[i].text);
    exactCache.set(tokens, f);
  }
  return f;
}

/** A witness tokenised character by character (predominantly CJK). */
export function isCharTokenised(tokens: readonly Token[]): boolean {
  const n = Math.min(tokens.length, 400);
  if (n === 0) return false;
  for (let i = 0; i < n; i++) if (tokens[i].end - tokens[i].start !== 1) return false;
  return true;
}

type Matcher = (form: string) => boolean;

/** One matcher per word of the query, or null when the query has no word. */
export function parseQuery(query: string, charMode: boolean, exact = false): Matcher[] | null {
  const q = query.normalize('NFC');
  const fold = exact ? asWritten : foldForm;
  const terms: Matcher[] = [];
  if (charMode) {
    // as the tokeniser does it: every code unit but white space and 、。，：；「」 is a token
    for (let i = 0; i < q.length; i++) {
      const ch = q[i];
      if (ch === '*') terms.push(() => true);
      else if (!/\s/.test(ch) && !/、|。|，|：|；|「|」/.test(ch)) {
        const want = fold(ch);
        terms.push(f => f === want);
      }
    }
  } else {
    const pieces = q.match(/[\p{L}\p{M}\p{N}*]+/gu) ?? [];
    for (const piece of pieces) {
      if (/^\*+$/.test(piece)) terms.push(() => true);
      else if (piece.includes('*')) {
        const re = new RegExp(
          '^' +
            piece
              .split('*')
              .map(part => fold(part).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
              .join('.*') +
            '$',
          'u'
        );
        terms.push(f => re.test(f));
      } else {
        const want = fold(piece);
        terms.push(f => f === want);
      }
    }
  }
  // a query of wildcards alone would match everything
  return terms.length && !/^[\s*]*$/.test(q) ? terms : null;
}

export interface SideHits {
  /** First token of each occurrence. */
  starts: Int32Array;
  /** Words per occurrence (the query's length for this witness). */
  len: number;
  /** More occurrences exist than were kept. */
  capped: boolean;
}

export function findOccurrences(tokens: readonly Token[], query: string, cap = HIT_CAP, exact = false): SideHits {
  const terms = parseQuery(query, isCharTokenised(tokens), exact);
  if (!terms) return { starts: new Int32Array(0), len: 0, capped: false };
  const forms = exact ? exactForms(tokens) : foldedForms(tokens);
  const k = terms.length;
  const first = terms[0];
  const found: number[] = [];
  let capped = false;
  for (let i = 0; i + k <= forms.length; i++) {
    if (!first(forms[i])) continue;
    let ok = true;
    for (let j = 1; j < k; j++)
      if (!terms[j](forms[i + j])) {
        ok = false;
        break;
      }
    if (!ok) continue;
    if (found.length >= cap) {
      capped = true;
      break;
    }
    found.push(i);
    i += k - 1; // occurrences do not overlap
  }
  return { starts: Int32Array.from(found), len: k, capped };
}

export interface Kwic {
  left: string;
  keyword: string;
  right: string;
}

/** Keyword in context: `ctx` words on either side. */
export function kwic(tokens: readonly Token[], start: number, len: number, ctx = 7): Kwic {
  const words = (s: number, e: number) => {
    const out: string[] = [];
    for (let i = Math.max(0, s); i < Math.min(tokens.length, e); i++) out.push(tokens[i].text);
    return joinWords(out);
  };
  return { left: words(start - ctx, start), keyword: words(start, start + len), right: words(start + len, start + len + ctx) };
}

/** Right-to-left scripts (Hebrew, Arabic, Syriac …): the context before a keyword stands to its right. */
export const isRtl = (s: string) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s);
