import type { Match, Token } from '../types';
import { matchPath, pathMaps } from './alignPath';
import type { Passage } from './insights';
import type { RefIndex } from './refs';
import { joinWords } from './export/textDiff';

/**
 * Index locorum: the parallel passages arranged by their place in one witness, each with
 * the corresponding places in the other — the table a study of quotations ends with.
 *
 * Places are named by the witness's own references (line numbers, or the labels that open
 * its lines: "1:3", "Ps 26.4", "§ 5"); a witness without line breaks falls back to token
 * numbers. Passages that stand at the same reference are gathered into one entry.
 *
 * Where the key witness cites by labels (verses, sections), a passage that runs through
 * several of them is entered under each: an index locorum goes place by place.
 */
export type IndexSide = 'alpha' | 'beta';

export interface LocusParallel {
  /** Reference in the other witness. */
  ref: string;
  /** The passage this parallel is part of. */
  passage: Passage;
  /** Similarity of the parallel at this place. */
  sim: number;
  /** The match a click selects. */
  match: Match;
  /** The parallel is one verse (section) of a passage that runs through several. */
  part?: true;
}

export interface LocusEntry {
  /** Reference in the key witness. */
  ref: string;
  /** First token of the entry in the key witness (0-based). */
  pos: number;
  /** Places in the other witness, in its order. */
  parallels: LocusParallel[];
  /** Highest similarity among them. */
  maxSim: number;
  /** Wording in the key witness (longest passage of the entry, capped). */
  text: string;
}

/** 1-based token range for witnesses without line structure ("12–20"). */
export const tokenRange = (start: number, end: number) => (end - start > 1 ? `${start + 1}–${end}` : `${start + 1}`);

/** A stretch [start, end) of a witness as the index, the lists and the reports cite it: by the
 *  witness's reference (line, or the labels that open its lines) where it has lines, else by token
 *  numbers counted from 1 ("12–20"). */
export const citeSpan = (ref: RefIndex | null | undefined, start: number, end: number): string =>
  ref ? ref.span(start, Math.max(1, end - start)) : tokenRange(start, end);

/** Where the occurrences of a phrase begin (first tokens, 0-based): the reference of each, else its
 *  token number; a place named twice (two occurrences in one verse) is given once — the same place,
 *  not the same label: verse numbers that restart in each chapter stay apart. At most `max`
 *  places, then "…". */
export function citeSites(ref: RefIndex | null | undefined, sites: readonly number[], max: number): string {
  const out: string[] = [];
  const seen = new Set<number>();
  for (const s of sites) {
    const key = ref ? ref.anchor(s) : s;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ref ? ref.of(s) : String(s + 1));
    if (out.length > max) break;
  }
  return out.slice(0, max).join(', ') + (out.length > max ? '…' : '');
}

/** References of both sides of a passage (token ranges where a witness has no lines). */
export function passageRefs(p: Passage, refA: RefIndex | null | undefined, refB: RefIndex | null | undefined): { a: string; b: string } {
  return { a: citeSpan(refA, p.sStart, p.sEnd), b: citeSpan(refB, p.tStart, p.tEnd) };
}

const wording = (tokens: readonly Token[], s: number, e: number, cap: number) => {
  const out: string[] = [];
  const stop = Math.min(e, tokens.length, s + cap);
  for (let i = Math.max(0, s); i < stop; i++) out.push(tokens[i].text);
  return joinWords(out) + (e > stop ? ' …' : '');
};

interface Piece {
  p: Passage;
  ks: number;
  ke: number;
  os: number;
  oe: number;
  sim: number;
  match: Match;
  part?: true;
}

/**
 * A passage that runs through several citable units of the key witness (verses, sections), cut
 * into one piece per unit.
 *
 * Every match of the passage proposes, for each of its words, a place in the other witness
 * (along its own diagonal). Within a unit most proposals agree on one offset between the two
 * witnesses; each word takes the proposal closest to it, so a phrase that also occurs elsewhere
 * ("in principio" in the next verse) does not pull the unit's parallel over there. A unit is
 * entered when a match lies mostly within it or covers at least half of it — the last words of
 * a window that reaches into the next verse do not make an entry of their own.
 */
function splitByUnits(p: Passage, alpha: boolean, keyRef: RefIndex, keyLength: number, members: readonly Match[]): Piece[] | null {
  const ks = alpha ? p.sStart : p.tStart;
  const ke = alpha ? p.sEnd : p.tEnd;
  const n = ke - ks;
  if (n < 2 || members.length === 0) return null;
  // units of the passage's span
  const unitOf = new Int32Array(n);
  const unitStart: number[] = [];
  let prev = -1;
  for (let i = 0; i < n; i++) {
    const a = keyRef.anchor(ks + i);
    if (a !== prev) {
      unitStart.push(i);
      prev = a;
    }
    unitOf[i] = unitStart.length - 1;
  }
  const U = unitStart.length;
  if (U < 2) return null;
  // full length of each unit (the first and the last may reach beyond the passage)
  const unitLen = new Int32Array(U);
  for (let u = 0; u < U; u++) unitLen[u] = (u + 1 < U ? unitStart[u + 1] : n) - unitStart[u];
  const firstAnchor = keyRef.anchor(ks);
  for (let i = ks - 1; i >= 0 && keyRef.anchor(i) === firstAnchor; i--) unitLen[0]++;
  const lastAnchor = keyRef.anchor(ke - 1);
  for (let i = ke; i < keyLength && keyRef.anchor(i) === lastAnchor; i++) unitLen[U - 1]++;

  const span = (m: Match) => {
    const la = Math.max(1, m.length || 1);
    const lb = Math.max(1, m.targetLength ?? la);
    return alpha ? { s: m.sourcePosition, t: m.targetPosition, L: la, Lo: lb, m } : { s: m.targetPosition, t: m.sourcePosition, L: lb, Lo: la, m };
  };
  /**
   * Place in the other witness that a match gives its k-th word: read from its aligned path
   * where it has one (SIA), otherwise along its diagonal.
   */
  const places = new Map<Match, Int32Array | null>();
  const placeOf = (t: number, k: number, L: number, Lo: number, m?: Match) => {
    if (m) {
      let map = places.get(m);
      if (map === undefined) {
        const path = matchPath(m);
        map = path ? (alpha ? pathMaps(m, path).aToB : pathMaps(m, path).bToA) : null;
        places.set(m, map);
      }
      if (map && k < map.length) return map[k];
    }
    return t + Math.min(Lo - 1, Math.floor((k * Lo) / L));
  };

  // 1. which units are entered, and the offset most proposals of a unit agree on
  const valid = new Uint8Array(U);
  const offsets: Map<number, number>[] = Array.from({ length: U }, () => new Map());
  for (const m of members) {
    const { s, t, L, Lo, m: own } = span(m);
    let u = -1;
    let inUnit = 0;
    const close = () => {
      if (u >= 0 && (inUnit * 2 > L || inUnit * 2 >= unitLen[u])) valid[u] = 1;
    };
    for (let k = 0; k < L; k++) {
      const x = s + k - ks;
      if (x < 0 || x >= n) continue;
      if (unitOf[x] !== u) {
        close();
        u = unitOf[x];
        inUnit = 0;
      }
      inUnit++;
      const off = placeOf(t, k, L, Lo, own) - (s + k);
      offsets[u].set(off, (offsets[u].get(off) ?? 0) + m.similarity);
    }
    close();
  }
  const median = new Float64Array(U);
  for (let u = 0; u < U; u++) {
    if (!valid[u]) continue;
    const keys = [...offsets[u].keys()].sort((x, y) => x - y);
    let total = 0;
    for (const k of keys) total += offsets[u].get(k) as number;
    let acc = 0;
    for (const k of keys) {
      acc += offsets[u].get(k) as number;
      if (acc * 2 >= total) {
        median[u] = k;
        break;
      }
    }
  }

  // 2. every word takes the proposal closest to its unit's offset (then the more similar match)
  const dist = new Float64Array(n).fill(Infinity);
  const bestSim = new Float32Array(n);
  const bestAt = new Int32Array(n).fill(-1);
  const bestBy = new Int32Array(n).fill(-1);
  for (let mi = 0; mi < members.length; mi++) {
    const m = members[mi];
    const { s, t, L, Lo, m: own } = span(m);
    for (let k = 0; k < L; k++) {
      const x = s + k - ks;
      if (x < 0 || x >= n || !valid[unitOf[x]]) continue;
      const at = placeOf(t, k, L, Lo, own);
      const d = Math.abs(at - (s + k) - median[unitOf[x]]);
      if (d < dist[x] || (d === dist[x] && m.similarity > bestSim[x])) {
        dist[x] = d;
        bestSim[x] = m.similarity;
        bestAt[x] = at;
        bestBy[x] = mi;
      }
    }
  }

  const pieces: Piece[] = [];
  for (let u = 0; u < U; u++) {
    if (!valid[u]) continue;
    const from = unitStart[u];
    const to = u + 1 < U ? unitStart[u + 1] : n;
    // a word that only a far-off repetition covers is no part of this unit's parallel
    const far = Math.max(8, unitLen[u]);
    const at: number[] = [];
    const votes = new Map<number, number>();
    let first = -1;
    let last = -1;
    let sim = 0;
    for (let x = from; x < to; x++) {
      if (bestAt[x] < 0 || dist[x] > far) continue;
      if (first < 0) first = x;
      last = x;
      at.push(bestAt[x]);
      if (bestSim[x] > sim) sim = bestSim[x];
      votes.set(bestBy[x], (votes.get(bestBy[x]) ?? 0) + 1);
    }
    if (first < 0) continue;
    // the outermost places are the least certain (windows off the diagonal, unequal lengths)
    at.sort((x, y) => x - y);
    const trim = Math.min(2, Math.floor(at.length / 6));
    let lead = -1;
    for (const [mi, v] of votes) if (lead < 0 || v > (votes.get(lead) as number) || (v === votes.get(lead) && members[mi].similarity > members[lead].similarity)) lead = mi;
    pieces.push({ p, ks: ks + first, ke: ks + last + 1, os: at[trim], oe: at[at.length - 1 - trim] + 1, sim, match: members[lead], part: true });
  }
  return pieces.length ? pieces : null;
}

export function buildIndexLocorum(
  passages: readonly Passage[],
  tokensA: readonly Token[],
  tokensB: readonly Token[],
  refA: RefIndex | null | undefined,
  refB: RefIndex | null | undefined,
  by: IndexSide = 'alpha',
  textCap = 14,
  /** The matches the passages were built from: with them, passages are entered verse by verse. */
  matches?: readonly Match[]
): LocusEntry[] {
  const alpha = by === 'alpha';
  const keyRef = alpha ? refA : refB;
  const otherRef = alpha ? refB : refA;
  const keyTokens = alpha ? tokensA : tokensB;

  // matches by their place in the key witness, to find the members of a passage
  const split = !!matches && matches.length > 0 && keyRef?.kind === 'label';
  const kPos = (m: Match) => (alpha ? m.sourcePosition : m.targetPosition);
  const oPos = (m: Match) => (alpha ? m.targetPosition : m.sourcePosition);
  const sorted = split ? [...(matches as readonly Match[])].sort((x, y) => kPos(x) - kPos(y)) : [];
  const membersOf = (p: Passage): Match[] => {
    const ks = alpha ? p.sStart : p.tStart;
    const ke = alpha ? p.sEnd : p.tEnd;
    const os = alpha ? p.tStart : p.sStart;
    const oe = alpha ? p.tEnd : p.sEnd;
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (kPos(sorted[mid]) < ks) lo = mid + 1;
      else hi = mid;
    }
    const out: Match[] = [];
    for (let i = lo; i < sorted.length && kPos(sorted[i]) < ke; i++) {
      const o = oPos(sorted[i]);
      if (o >= os && o < oe) out.push(sorted[i]);
    }
    return out;
  };

  const pieces: Piece[] = [];
  for (const p of passages) {
    const ks = alpha ? p.sStart : p.tStart;
    const ke = alpha ? p.sEnd : p.tEnd;
    const cut = split && keyRef && ke - ks > 1 && keyRef.anchor(ks) !== keyRef.anchor(ke - 1) ? splitByUnits(p, alpha, keyRef, keyTokens.length, membersOf(p)) : null;
    if (cut) pieces.push(...cut);
    else pieces.push({ p, ks, ke, os: alpha ? p.tStart : p.sStart, oe: alpha ? p.tEnd : p.sEnd, sim: p.maxSim, match: p.best });
  }

  const items = pieces.map(({ p, ks, ke, os, oe, sim, match, part }) => ({
    p,
    ks,
    ke,
    os,
    sim,
    match,
    part,
    // same label on another line (verse numbers that restart) is another place
    key: keyRef ? `${keyRef.anchor(ks)}|${keyRef.span(ks, ke - ks)}` : `${ks}|${ke}`,
    ref: keyRef ? keyRef.span(ks, ke - ks) : tokenRange(ks, ke),
    oKey: otherRef ? `${otherRef.anchor(os)}|${otherRef.span(os, oe - os)}` : `${os}|${oe}`,
    oRef: otherRef ? otherRef.span(os, oe - os) : tokenRange(os, oe),
  }));
  items.sort((x, y) => x.ks - y.ks || x.os - y.os);

  type Building = LocusEntry & { longest: number; seen: Map<string, number>; starts: number[] };
  const byKey = new Map<string, Building>();
  const out: Building[] = [];
  for (const it of items) {
    let e = byKey.get(it.key);
    if (!e) {
      e = { ref: it.ref, pos: it.ks, parallels: [], maxSim: 0, text: '', longest: 0, seen: new Map(), starts: [] };
      byKey.set(it.key, e);
      out.push(e);
    }
    const len = it.ke - it.ks;
    if (len > e.longest) {
      e.longest = len;
      e.text = wording(keyTokens, it.ks, it.ke, textCap);
    }
    if (it.sim > e.maxSim) e.maxSim = it.sim;
    // two passages at one place of the other witness: keep the closer one
    const at = e.seen.get(it.oKey);
    const parallel: LocusParallel = { ref: it.oRef, passage: it.p, sim: it.sim, match: it.match, ...(it.part ? { part: true as const } : {}) };
    if (at === undefined) {
      e.seen.set(it.oKey, e.parallels.length);
      e.parallels.push(parallel);
      e.starts.push(it.os);
    } else if (it.sim > e.parallels[at].sim) e.parallels[at] = parallel;
  }
  return out.map(({ ref, pos, parallels, maxSim, text, starts }) => {
    const order = parallels.map((_, i) => i).sort((x, y) => starts[x] - starts[y]);
    return { ref, pos, parallels: order.map(i => parallels[i]), maxSim, text };
  });
}

/** "l. 3 (100 %); l. 17 (87 %)" */
export const parallelsText = (e: LocusEntry) => e.parallels.map(x => `${x.ref} (${x.sim.toFixed(0)} %)`).join('; ');

/** Rows for tables and files: reference, parallel places, best similarity, wording. */
export const indexRows = (entries: readonly LocusEntry[]): [string, string, string, string][] =>
  entries.map(e => [e.ref, parallelsText(e), e.maxSim.toFixed(1), e.text]);

/** Tab-separated table for the clipboard (pastes into Word and spreadsheets as a table). */
export function indexTSV(head: readonly string[], entries: readonly LocusEntry[]): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, ' ');
  return [head, ...indexRows(entries)].map(r => r.map(clean).join('\t')).join('\n');
}
