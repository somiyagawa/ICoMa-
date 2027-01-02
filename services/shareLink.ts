import { Inflate, deflateSync, strFromU8, strToU8 } from 'fflate';
import type { AnalysisConfig } from '../types';
import { isLongExampleId } from './longExamples';
import type { Review, Reviews, Verdict } from './review';
import { ownName } from './witnessName';

/**
 * A comparison in a link: both witnesses, their names, the settings and the review,
 * deflated and written into the fragment of the page's address (…/#c=…).
 *
 * Browsers do not send the fragment to the server, so the texts travel with the link
 * and nowhere else. A link is for short and medium texts; long ones belong in the
 * research package.
 */
export interface SharedState {
  a: string;
  b: string;
  an: string;
  bn: string;
  /** Settings (applied only where valid, like those of a package). */
  c?: Partial<AnalysisConfig>;
  /** Review of the matches, keyed by their spans. */
  r?: Reviews;
  /** 1: the spans of the review count tokens without the reference labels of the witnesses. */
  x?: 1;
  /** 1: … and without the paragraph marks ○ at the start or end of lines (3.14.12). */
  o?: 1;
  /** The texts are those of this long example, fetched from ICoMa when the link is opened: the link
   *  carries no text then (`a` and `b` are empty). */
  e?: string;
}

/** Addresses longer than this are not written out (browsers manage more; this is where links stop being links). */
export const SHARE_MAX = 100_000;
/** From here on a note warns that mail and chat programs may cut the link. */
export const SHARE_LONG = 8_000;
/** Texts longer than this in total are not even compressed for a link. */
export const SHARE_TEXT_MAX = 1_200_000;
const INFLATE_MAX = 8 * 1024 * 1024;
const NAME_MAX = 200;
const NOTE_MAX = 5000;

function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeShare(state: SharedState): string {
  return toBase64Url(deflateSync(strToU8(JSON.stringify({ v: 1, ...state })), { level: 9 }));
}

/** The address of this page with the comparison in its fragment. */
export function shareUrl(state: SharedState, base = `${window.location.origin}${window.location.pathname}`): string {
  return `${base}#c=${encodeShare(state)}`;
}

/** The value of `c` in a fragment ("#c=…"), or null. */
export function readShareParam(hash: string): string | null {
  const m = /(?:^#|&)c=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? m[1] : null;
}

const KEY = /^\d{1,9}\+\d{1,9}:\d{1,9}\+\d{1,9}$/;
const VERDICTS: Verdict[] = ['yes', 'maybe', 'no'];

function cleanReviews(r: unknown): Reviews | undefined {
  if (!r || typeof r !== 'object') return undefined;
  const out: Reviews = {};
  let n = 0;
  for (const [k, v] of Object.entries(r as Record<string, unknown>)) {
    if (!KEY.test(k) || !v || typeof v !== 'object' || n >= 50_000) continue;
    const src = v as { v?: unknown; note?: unknown; t?: unknown };
    const rev: Review = { t: typeof src.t === 'number' && Number.isFinite(src.t) ? src.t : 0 };
    if (VERDICTS.includes(src.v as Verdict)) rev.v = src.v as Verdict;
    if (typeof src.note === 'string' && src.note) rev.note = src.note.slice(0, NOTE_MAX);
    if (!rev.v && !rev.note) continue;
    out[k] = rev;
    n++;
  }
  return n ? out : undefined;
}

/** The comparison written in a link, or null when the value is damaged, cut short or not ICoMa's. */
export function decodeShare(param: string): SharedState | null {
  try {
    const chunks: Uint8Array[] = [];
    let total = 0;
    const inflate = new Inflate(chunk => {
      total += chunk.length;
      if (total > INFLATE_MAX) throw new Error('too large');
      chunks.push(chunk);
    });
    inflate.push(fromBase64Url(param), true);
    const bytes = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      bytes.set(c, off);
      off += c.length;
    }
    const o = JSON.parse(strFromU8(bytes)) as Record<string, unknown>;
    if (!o || typeof o !== 'object' || o.v !== 1 || typeof o.a !== 'string' || typeof o.b !== 'string') return null;
    const example = isLongExampleId(o.e) ? o.e : undefined;
    if (o.e !== undefined && !example) return null; // an example this version does not know
    if (!example && !o.a.trim() && !o.b.trim()) return null;
    const name = (x: unknown, d: string) => (typeof x === 'string' && x.trim() ? x.slice(0, NAME_MAX) : d);
    return {
      a: example ? '' : o.a,
      b: example ? '' : o.b,
      ...(example ? { e: example } : {}),
      // no name: “Witness α / β” in the interface language (also for the English defaults of ≤ 3.13.5)
      an: ownName('a', name(o.an, '')),
      bn: ownName('b', name(o.bn, '')),
      c: o.c && typeof o.c === 'object' ? (o.c as Partial<AnalysisConfig>) : undefined,
      r: cleanReviews(o.r),
      ...(o.x === 1 ? { x: 1 as const } : {}),
      ...(o.o === 1 ? { o: 1 as const } : {}),
    };
  } catch {
    return null;
  }
}
