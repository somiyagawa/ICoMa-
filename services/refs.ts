import type { Match, Token } from '../types';

/**
 * Citable references for token positions: the line of the witness a token stands on, or —
 * when most lines open with a reference label ("1:1", "12", "[3]", "Ps 26.4", "§ 5") — that
 * label, carried forward to unlabelled continuation lines. Built once per witness.
 *
 * Such labels are citations, not text: the collation leaves their tokens out
 * (`labelTokenMask`), and the reader shows them as verse numbers (`openings`).
 */
export interface RefIndex {
  /** 'label' when line-initial reference labels were found, else 'line'. */
  kind: 'label' | 'line';
  /** Reference of the line a token stands on ("l. 12" or "1:3"). */
  of(tokenIndex: number): string;
  /** Reference span of `len` tokens from `start` ("l. 3–5", "1:1–3"). */
  span(start: number, len: number): string;
  /** Line (0-based) on which the reference of a token begins: its own line, or — for a label
   *  carried forward to continuation lines — the line that bears the label. Two places that
   *  happen to carry the same label (verse numbers restarting in each chapter) differ here. */
  anchor(tokenIndex: number): number;
  /** Labels by the token that opens their line (empty for 'line' references, and for results
   *  of earlier versions, in which the labels are themselves tokens). */
  openings: ReadonlyMap<number, string>;
  /** First tokens of the lines that bear this label ("1:3", "§ 5"; several when labels repeat). */
  locate(label: string): number[];
  /** The tokens that stand at a place, as half-open ranges [from, to) in text order (empty when
   *  the witness has no such place). A place is written as the cards cite it: a label ("1:3"),
   *  a chapter of labels ("3" for 3:1, 3:2 …; "12" also takes 12a, 12b), a span ("1:3–5",
   *  "3–4", "1:3–2:4"); in a witness cited by lines, a line ("l. 12", "12") or lines ("ll. 3–5"). */
  ranges(place: string): [number, number][];
}

/** Ranges sorted and joined where they touch or overlap. */
function mergeRanges(rs: [number, number][]): [number, number][] {
  rs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out: [number, number][] = [];
  for (const r of rs) {
    if (r[1] <= r[0]) continue;
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

/** "1:3–5" → ["1:3", "1:5"]; "3–4", "ll. 3–5" → ["3", "4"], ["ll. 3", "5"]; no span → [place]. The end
 *  may leave out what it shares with the start (its last components only). */
function splitSpan(place: string): [string, string?] {
  const m = /^(.+?)\s*[–—-]\s*(.+)$/.exec(place.trim());
  if (!m) return [place.trim()];
  const px = m[1].split(/([.:,])/);
  const py = m[2].split(/([.:,])/);
  return [m[1], py.length < px.length ? px.slice(0, px.length - py.length).join('') + m[2] : m[2]];
}

const LABEL = /^\s*(?:§\s*)?[[(]?(?:[A-Za-z]{1,6}\.?\s?)?\d+[a-z]?(?:[.:,]\d+[a-z]?){0,3}[\])]?(?=[\s.)\]]|$)/;

/** Characters taken by the reference label that opens `line` ("1:3", "§ 5", "Ps 26.4"; 0: none). Only
 *  the first 40 characters are looked at, as by `scanLines`. */
export function lineLabelLength(line: string): number {
  const m = LABEL.exec(line.length > 40 ? line.slice(0, 40) : line);
  return m ? m[0].length : 0;
}

/** The lines of a witness and the reference labels that open them. */
export interface LineScan {
  /** Offset of each line's first character. */
  starts: number[];
  /** Label that opens each line (null: none). */
  labels: (string | null)[];
  /** Offset just past each line's label (−1: none). */
  labelEnds: Int32Array;
  nonEmpty: number;
  /** At least two lines are labelled, and at least 60 % of the non-empty ones. */
  useLabels: boolean;
}

/** `text` must be in the form the tokens were made from (NFC). */
export function scanLines(text: string): LineScan {
  const starts: number[] = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  let nonEmpty = 0;
  let labelled = 0;
  const labels: (string | null)[] = new Array(starts.length).fill(null);
  const labelEnds = new Int32Array(starts.length).fill(-1);
  for (let l = 0; l < starts.length; l++) {
    const end = l + 1 < starts.length ? starts[l + 1] - 1 : text.length;
    if (end - starts[l] <= 0) continue;
    // look at the first 40 characters of the line only
    const head = text.slice(starts[l], Math.min(end, starts[l] + 40));
    if (!head.trim()) continue;
    nonEmpty++;
    const m = LABEL.exec(head);
    if (m) {
      labels[l] = m[0].trim().replace(/^[[(]|[\])]$/g, '');
      labelEnds[l] = starts[l] + m[0].length;
      labelled++;
    }
  }
  return { starts, labels, labelEnds, nonEmpty, useLabels: labelled >= 2 && nonEmpty > 0 && labelled / nonEmpty >= 0.6 };
}

/**
 * Which tokens belong to a line-initial reference label (1 = label). Null when the witness
 * does not cite by labels. `text` must be the NFC text the tokens were made from.
 */
export function labelTokenMask(text: string, tokens: readonly Token[]): Uint8Array | null {
  if (!text || tokens.length === 0) return null;
  const scan = scanLines(text);
  if (!scan.useLabels) return null;
  const mask = new Uint8Array(tokens.length);
  let any = false;
  let l = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    while (l + 1 < scan.starts.length && scan.starts[l + 1] <= t.start) l++;
    // a token that begins inside the label belongs to it ("1:3", "§ 5", "Ps 26.4")
    if (t.start < scan.labelEnds[l]) {
      mask[i] = 1;
      any = true;
    }
  }
  return any ? mask : null;
}

/**
 * Line-initial reference labels are citations, not text: where a witness cites by them, their
 * tokens are left out (and the rest re-numbered). Otherwise verse numbers would align with
 * verse numbers, and labels would turn up inside the wording of the parallels. A witness that
 * is nothing but labels keeps them. `nfcText` must be the text the tokens were made from.
 */
export function dropLabelTokens<T extends Token>(nfcText: string, tokens: T[]): { tokens: T[]; dropped: number } {
  const mask = labelTokenMask(nfcText, tokens);
  if (!mask) return { tokens, dropped: 0 };
  const kept: T[] = [];
  for (let i = 0; i < tokens.length; i++) if (!mask[i]) kept.push(tokens[i]);
  if (kept.length === 0) return { tokens, dropped: 0 };
  kept.forEach((t, i) => (t.index = i));
  return { tokens: kept, dropped: tokens.length - kept.length };
}

const labelKey = (s: string) => s.toLowerCase().replace(/[\s§[\]()]+/g, '').replace(/[.,]/g, ':');

/** Null when the witness has fewer than two non-empty lines (nothing to cite by). */
export function buildRefIndex(rawText: string, tokens: readonly Token[]): RefIndex | null {
  if (!rawText || tokens.length === 0) return null;
  // token offsets refer to the NFC form of the witness
  const text = rawText.normalize('NFC');
  const { starts, labels, labelEnds, nonEmpty, useLabels } = scanLines(text);
  if (nonEmpty < 2) return null;

  const lineOfOffset = (off: number): number => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= off) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const lineOf = (tokenIndex: number): number => {
    const tok = tokens[Math.max(0, Math.min(tokens.length - 1, tokenIndex))];
    return lineOfOffset(tok ? tok.start : 0);
  };

  // Labels by the first token that follows them — only where the label is not itself a token.
  // A label that stands alone on its line opens the next line of text.
  const openings = new Map<number, string>();
  const byLabel = new Map<string, number[]>();
  if (useLabels) {
    let i = 0;
    for (let l = 0; l < starts.length; l++) {
      if (labels[l] === null) continue;
      while (i < tokens.length && tokens[i].start < starts[l]) i++;
      if (i >= tokens.length) break;
      if (tokens[i].start < labelEnds[l]) continue; // the label is a token (results of earlier versions; labels collated as text)
      // the next labelled line begins before any text: this label has no text of its own
      let next = l + 1;
      while (next < starts.length && labels[next] === null) next++;
      if (next < starts.length && tokens[i].start >= starts[next]) continue;
      openings.set(i, labels[l] as string);
      const k = labelKey(labels[l] as string);
      const at = byLabel.get(k);
      if (at) at.push(i);
      else byLabel.set(k, [i]);
    }
  }

  // carry labels forward to continuation lines, remembering the line each label stands on
  const carried = labels.slice();
  const origin = new Int32Array(starts.length);
  for (let l = 0; l < carried.length; l++) origin[l] = l;
  if (useLabels)
    for (let l = 1; l < carried.length; l++)
      if (carried[l] === null) {
        carried[l] = carried[l - 1];
        origin[l] = origin[l - 1];
      }

  const name = (line: number) => (useLabels ? carried[line] ?? carried.find(x => x !== null) ?? String(line + 1) : String(line + 1));
  const of = (i: number) => (useLabels ? name(lineOf(i)) : `l. ${lineOf(i) + 1}`);
  const span = (start: number, len: number) => {
    const a = lineOf(start);
    const b = lineOf(start + Math.max(1, len) - 1);
    if (a === b) return of(start);
    if (!useLabels) return `ll. ${a + 1}–${b + 1}`;
    const x = name(a);
    const y = name(b);
    if (x === y) return x;
    // "1:1–1:3" → "1:1–3" when the prefix is shared
    const px = x.split(/([.:,])/);
    const py = y.split(/([.:,])/);
    if (px.length === py.length && px.length > 1 && px.slice(0, -1).join('') === py.slice(0, -1).join('')) return `${x}–${py[py.length - 1]}`;
    return `${x}–${y}`;
  };
  // ── places → token ranges (the filter of the matches) ──
  /** First token at or after a line's first character (tokens.length past the last). */
  const firstTokenOfLine = (l: number) => {
    if (l >= starts.length) return tokens.length;
    let lo = 0;
    let hi = tokens.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].start < starts[l]) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  let openAt: number[] | null = null;
  /** A label's tokens: from the token that opens its line to the next label's. */
  const extent = (i: number): [number, number] => {
    if (!openAt) openAt = [...openings.keys()].sort((x, y) => x - y);
    let lo = 0;
    let hi = openAt.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (openAt[mid] <= i) lo = mid + 1;
      else hi = mid;
    }
    return [i, lo < openAt.length ? openAt[lo] : tokens.length];
  };
  const one = (place: string): [number, number][] => {
    if (useLabels) {
      const k = labelKey(place);
      if (!k) return [];
      const out: [number, number][] = [];
      for (const i of byLabel.get(k) ?? []) out.push(extent(i));
      // a chapter ("3" → 3:1, 3:2 …) and the parts of a verse ("12" → 12a, 12b)
      const digitEnd = /\d$/.test(k);
      for (const [key, at] of byLabel)
        if (key.length > k.length && key.startsWith(k) && (key[k.length] === ':' || (digitEnd && /^[a-z]$/.test(key.slice(k.length))))) for (const i of at) out.push(extent(i));
      return mergeRanges(out);
    }
    const m = /^(?:ll?\.?\s*)?(\d+)$/i.exec(place.trim());
    if (!m) return [];
    const n = Number(m[1]);
    if (n < 1 || n > starts.length) return [];
    return mergeRanges([[firstTokenOfLine(n - 1), firstTokenOfLine(n)]]);
  };
  const ranges = (place: string): [number, number][] => {
    const [from, to] = splitSpan(place);
    const xs = one(from);
    if (to === undefined || xs.length === 0) return xs;
    const ys = one(to);
    const out: [number, number][] = [];
    for (const x of xs) {
      const y = ys.find(r => r[0] >= x[0]);
      if (y) out.push([x[0], Math.max(x[1], y[1])]);
    }
    return mergeRanges(out);
  };

  return {
    kind: useLabels ? 'label' : 'line',
    of,
    span,
    anchor: (i: number) => origin[lineOf(i)],
    openings,
    locate: (label: string) => byLabel.get(labelKey(label)) ?? [],
    ranges,
  };
}

/** α and β reference spans of a match (undefined where the witness has no lines). */
export function matchRefs(m: Match, refA: RefIndex | null | undefined, refB: RefIndex | null | undefined): { a?: string; b?: string } {
  const la = m.length || 1;
  const lb = m.targetLength ?? la;
  return { a: refA?.span(m.sourcePosition, la), b: refB?.span(m.targetPosition, lb) };
}

/** A match's place in both witnesses, for its card and the reader's bar: each witness by its
 *  reference where it has one, else by its siglum and the number of the match's first word,
 *  counted from 1 ("1:3 ↔ β 31", "α 13 ↔ β 31"); a bare number would read as a reference. */
export function placeOfMatch(m: Match, refA: RefIndex | null | undefined, refB: RefIndex | null | undefined): string {
  const r = matchRefs(m, refA, refB);
  return `${r.a ?? `α ${m.sourcePosition + 1}`} ↔ ${r.b ?? `β ${m.targetPosition + 1}`}`;
}

/** Plain-text citation of a match for the clipboard: similarity (and E), then each witness
 *  with its reference (line or label) and token span. */
export function citeMatch(
  m: Match,
  witnessA: string,
  witnessB: string,
  refA: RefIndex | null | undefined,
  refB: RefIndex | null | undefined,
  evalueText?: string
): string {
  const la = m.length || 1;
  const lb = m.targetLength ?? la;
  const r = matchRefs(m, refA, refB);
  const where = (ref: string | undefined, start: number, len: number) =>
    `${ref ? `${ref}, ` : ''}tokens ${start + 1}–${start + len}`;
  return (
    `[${m.similarity.toFixed(1)}% similarity${evalueText ? `, E = ${evalueText}` : ''}]\n` +
    `${witnessA} (${where(r.a, m.sourcePosition, la)}): "${m.sourcePhrase}"\n` +
    `${witnessB} (${where(r.b, m.targetPosition, lb)}): "${m.targetPhrase}"`
  );
}
