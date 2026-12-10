import type { Match, Token } from '../types';

/**
 * Citable references for token positions: the line of the witness a token stands on, or —
 * when most lines open with a reference label ("1:1", "12", "[3]", "Ps 26.4", "§ 5") — that
 * label, carried forward to unlabelled continuation lines. Built once per witness.
 */
export interface RefIndex {
  /** 'label' when line-initial reference labels were found, else 'line'. */
  kind: 'label' | 'line';
  /** Reference of the line a token stands on ("l. 12" or "1:3"). */
  of(tokenIndex: number): string;
  /** Reference span of `len` tokens from `start` ("l. 3–5", "1:1–3"). */
  span(start: number, len: number): string;
}

const LABEL = /^\s*(?:§\s*)?[[(]?(?:[A-Za-z]{1,6}\.?\s?)?\d+[a-z]?(?:[.:,]\d+[a-z]?){0,3}[\])]?(?=[\s.)\]]|$)/;

/** Null when the witness has fewer than two non-empty lines (nothing to cite by). */
export function buildRefIndex(text: string, tokens: readonly Token[]): RefIndex | null {
  if (!text || tokens.length === 0) return null;
  const starts: number[] = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  let nonEmpty = 0;
  let labelled = 0;
  const labels: (string | null)[] = new Array(starts.length).fill(null);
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
      labelled++;
    }
  }
  if (nonEmpty < 2) return null;
  const useLabels = labelled >= 2 && labelled / nonEmpty >= 0.6;
  // carry labels forward to continuation lines
  if (useLabels) for (let l = 1; l < labels.length; l++) if (labels[l] === null) labels[l] = labels[l - 1];

  const lineOf = (tokenIndex: number): number => {
    const tok = tokens[Math.max(0, Math.min(tokens.length - 1, tokenIndex))];
    const off = tok ? tok.start : 0;
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= off) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const name = (line: number) => (useLabels ? labels[line] ?? labels.find(x => x !== null) ?? String(line + 1) : String(line + 1));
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
  return { kind: useLabels ? 'label' : 'line', of, span };
}

/** α and β reference spans of a match (undefined where the witness has no lines). */
export function matchRefs(m: Match, refA: RefIndex | null | undefined, refB: RefIndex | null | undefined): { a?: string; b?: string } {
  const la = m.length || 1;
  const lb = m.targetLength ?? la;
  return { a: refA?.span(m.sourcePosition, la), b: refB?.span(m.targetPosition, lb) };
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
