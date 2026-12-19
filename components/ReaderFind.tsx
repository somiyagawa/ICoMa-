import React, { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Match, Token } from '../types';
import { findOccurrences, HIT_CAP, isRtl, kwic, type FindForm, type SideHits } from '../services/concordance';
import { NORMALIZE_KEYS, type NormalizeOptions } from '../services/normalize';
import { useTx } from '../services/uiLang';
import { useRefs } from '../services/workspace';
import { similarityColor } from './chartTheme';
import { toCSV } from '../services/export/dataExports';
import { saveBlob } from '../services/export/exportService';

/**
 * Find in the witnesses: the search box of the parallel reader, the marks it leaves on the
 * words, and the concordance (keyword in context) of every occurrence.
 *
 * The reader mounts its text block by block, so the browser's own find-in-page cannot see
 * words that have not been scrolled to; this search works on the tokens themselves.
 * Marks are set as classes on the word elements (as the hover cross-links are), not through
 * React state, so typing a query never re-renders the text.
 *
 * Two options: how words are compared — case and diacritics ignored (the default), the exact
 * form (case and diacritics count), or normalised as the collation was (its profiles, case
 * ignored); remembered in this browser — and the witness searched (both, α only, β only; for
 * this visit). The witness left out is still counted, so that "none in α" can say how many
 * there are in β.
 */
export type Side = 'A' | 'B';
/** The witnesses searched. */
export type FindScope = 'both' | Side;

export interface FindHits {
  query: string;
  /** Occurrences in α and β (empty for the witness the scope leaves out). */
  a: SideHits;
  b: SideHits;
  total: number;
  /** Occurrences in the witness the scope leaves out (null when both are searched). */
  hidden: SideHits | null;
  scope: FindScope;
  exact: boolean;
  form: FindForm;
}

export interface ReaderFind {
  query: string;
  setQuery: (q: string) => void;
  hits: FindHits | null;
  /** Index of the current occurrence in α-then-β order (−1: none yet). */
  cur: number;
  go: (delta: 1 | -1) => void;
  goTo: (k: number) => void;
  locate: (k: number) => { side: Side; start: number; len: number };
  exact: boolean;
  setExact: (v: boolean) => void;
  /** Normalised as the collation was (its profiles; case ignored). */
  collated: boolean;
  setCollated: (v: boolean) => void;
  form: FindForm;
  /** The normalisation of the collation shown (null: none). */
  norm: NormalizeOptions | null;
  scope: FindScope;
  setScope: (s: FindScope) => void;
}

/** 'true' when the exact form is chosen (3.13.5; still written, for that version). */
const EXACT_KEY = 'icoma-find-exact';
/** How words are compared: 'folded' | 'collated' | 'exact' (3.13.6). */
const FORM_KEY = 'icoma-find-form';
const isForm = (v: unknown): v is FindForm => v === 'folded' || v === 'collated' || v === 'exact';
const NO_HITS: SideHits = { starts: new Int32Array(0), len: 0, capped: false };

export function useReaderFind(o: {
  tokensA: Token[];
  tokensB: Token[];
  rootA: RefObject<HTMLDivElement | null>;
  rootB: RefObject<HTMLDivElement | null>;
  /** Tokens per text block of the reader. */
  chunk: number;
  mountBlocks: (side: Side, blocks: number[]) => void;
  /** Values that change whenever React may have rewritten the classes of the words. */
  repaint: readonly unknown[];
}): ReaderFind {
  const { refA, refB, norm: normRaw } = useRefs();
  const norm = normRaw ?? null;
  const [query, setQuery] = useState('');
  const [cur, setCur] = useState(-1);
  const [nav, setNav] = useState(0); // bumped on every jump, so repeating a jump scrolls again
  const [form, setFormState] = useState<FindForm>(() => {
    try {
      const f = localStorage.getItem(FORM_KEY);
      if (isForm(f)) return f;
      return localStorage.getItem(EXACT_KEY) === 'true' ? 'exact' : 'folded';
    } catch {
      return 'folded';
    }
  });
  const setForm = useCallback((f: FindForm) => {
    setFormState(f);
    try {
      localStorage.setItem(FORM_KEY, f);
      localStorage.setItem(EXACT_KEY, String(f === 'exact'));
    } catch {
      /* storage unavailable: the option lasts for this visit */
    }
  }, []);
  const exact = form === 'exact';
  const collated = form === 'collated';
  const setExact = useCallback((v: boolean) => setForm(v ? 'exact' : 'folded'), [setForm]);
  const setCollated = useCallback((v: boolean) => setForm(v ? 'collated' : 'folded'), [setForm]);
  const [scope, setScope] = useState<FindScope>('both');

  const hits = useMemo<FindHits | null>(() => {
    // searched as typed: a pass over both witnesses takes a few milliseconds even at 100,000 words each
    const q = query.trim();
    if (!q) return null;
    let a = findOccurrences(o.tokensA, q, HIT_CAP, form, norm);
    let b = findOccurrences(o.tokensB, q, HIT_CAP, form, norm);
    if (a.starts.length + b.starts.length === 0) {
      // not a word of either text: perhaps a reference ("1:3", "§ 5") — go to the lines that bear it
      const at = (ref: typeof refA): SideHits => {
        const starts = ref?.kind === 'label' ? ref.locate(q) : [];
        return { starts: Int32Array.from(starts), len: starts.length ? 1 : 0, capped: false };
      };
      a = at(refA);
      b = at(refB);
    }
    const hidden = scope === 'A' ? b : scope === 'B' ? a : null;
    if (scope === 'A') b = NO_HITS;
    else if (scope === 'B') a = NO_HITS;
    return { query: q, a, b, total: a.starts.length + b.starts.length, hidden, scope, exact: form === 'exact', form };
  }, [query, o.tokensA, o.tokensB, refA, refB, form, norm, scope]);
  useEffect(() => setCur(-1), [hits]);

  const locate = useCallback(
    (k: number) => {
      const na = hits ? hits.a.starts.length : 0;
      return k < na ? { side: 'A' as Side, start: hits!.a.starts[k], len: hits!.a.len } : { side: 'B' as Side, start: hits!.b.starts[k - na], len: hits!.b.len };
    },
    [hits]
  );
  const go = useCallback(
    (delta: 1 | -1) => {
      if (!hits || hits.total === 0) return;
      setCur(c => (c < 0 ? (delta > 0 ? 0 : hits.total - 1) : (c + delta + hits.total) % hits.total));
      setNav(n => n + 1);
    },
    [hits]
  );
  const goTo = useCallback((k: number) => {
    setCur(k);
    setNav(n => n + 1);
  }, []);

  // The word elements of a block, in token order (verse numbers stand between them, so not `children`)
  const wordsOf = (block: HTMLElement | undefined) => (block ? block.querySelectorAll<HTMLElement>('[data-token-index]') : null);
  const elementOf = (side: Side, token: number): { root: HTMLDivElement; el: HTMLElement | undefined } | null => {
    const root = side === 'A' ? o.rootA.current : o.rootB.current;
    if (!root) return null;
    const words = wordsOf(root.querySelectorAll<HTMLElement>('.pv-block')[Math.floor(token / o.chunk)]);
    return { root, el: words?.[token % o.chunk] };
  };

  // Marks on the mounted words; repeated whenever blocks mount or React rewrites classes
  const marked = useRef<HTMLElement[]>([]);
  useEffect(() => {
    for (const el of marked.current) el.classList.remove('pv-find', 'pv-find-cur');
    marked.current = [];
    if (!hits || hits.total === 0) return;
    const current = cur >= 0 && cur < hits.total ? locate(cur) : null;
    const paint = (side: Side, h: SideHits) => {
      const root = side === 'A' ? o.rootA.current : o.rootB.current;
      if (!root || h.starts.length === 0) return;
      const blocks = root.querySelectorAll<HTMLElement>('.pv-block');
      const words = new Map<number, NodeListOf<HTMLElement> | null>();
      for (let i = 0; i < h.starts.length; i++) {
        const s = h.starts[i];
        const isCur = !!current && current.side === side && current.start === s;
        for (let t = s; t < s + h.len; t++) {
          const b = Math.floor(t / o.chunk);
          if (!words.has(b)) words.set(b, wordsOf(blocks[b]));
          const el = words.get(b)?.[t % o.chunk];
          if (!el) continue; // its block has not mounted yet
          el.classList.add('pv-find');
          if (isCur) el.classList.add('pv-find-cur');
          marked.current.push(el);
        }
      }
    };
    paint('A', hits.a);
    paint('B', hits.b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hits, cur, ...o.repaint]);
  useEffect(
    () => () => {
      for (const el of marked.current) el.classList.remove('pv-find', 'pv-find-cur');
    },
    []
  );

  // Bring the current occurrence to the middle of its pane (mounting its block first)
  useEffect(() => {
    if (!hits || cur < 0 || cur >= hits.total) return;
    const { side, start } = locate(cur);
    o.mountBlocks(side, [Math.floor(start / o.chunk)]);
    let tries = 0;
    let id = requestAnimationFrame(function step() {
      const at = elementOf(side, start);
      if (!at) return;
      if (!at.el) {
        if (tries++ < 8) id = requestAnimationFrame(step);
        return;
      }
      const offset = at.el.getBoundingClientRect().top - at.root.getBoundingClientRect().top;
      at.root.scrollTo({ top: at.root.scrollTop + offset - at.root.clientHeight / 2 + at.el.clientHeight / 2, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav]);

  return { query, setQuery, hits, cur, go, goTo, locate, exact, setExact, collated, setCollated, form, norm, scope, setScope };
}

/** The profiles of the collation's normalisation, by their names under Advanced settings (or “none”). */
export const normRules = (L: (k: string, v?: Record<string, string | number>) => string, norm: NormalizeOptions | null) =>
  NORMALIZE_KEYS.filter(k => norm?.[k])
    .map(k => L(`norm.ui.${k}`))
    .join(', ') || L('find.collated.none');

const countText = (h: SideHits) => `${h.starts.length.toLocaleString()}${h.capped ? '+' : ''}`;

/** The search box in the reader's control bar. */
export const FindInput: React.FC<{ find: ReaderFind }> = ({ find }) => {
  const L = useTx();
  return (
    <div role="search" className="order-last sm:order-none basis-full sm:basis-0 sm:flex-1 sm:max-w-[24rem] min-w-0 relative font-sans normal-case tracking-normal font-normal">
      <svg className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        value={find.query}
        onChange={e => find.setQuery(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            find.go(e.shiftKey ? -1 : 1);
          } else if (e.key === 'Escape') {
            if (find.query) find.setQuery('');
            else (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={`${L('find.placeholder')}  F`}
        aria-label={L('find.label')}
        title={L('find.hint')}
        data-testid="reader-find"
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        className="w-full pl-7 pr-2 py-1 text-[0.8125rem] text-academic-blue bg-white border border-gray-200 rounded-md focus:border-academic-blue focus:outline-none"
      />
    </div>
  );
};

const SIGLUM = { A: 'α', B: 'β' } as const;
const SIGLUM_COLOR = { A: '#1d4ed8', B: '#b45309' } as const;

/** Shown under the control bar while a search is on: counts, previous / next, the concordance switch, the options. */
export const FindStatus: React.FC<{ find: ReaderFind; listOpen: boolean; setListOpen: (v: boolean) => void; nameA?: string; nameB?: string }> = ({
  find,
  listOpen,
  setListOpen,
  nameA = '',
  nameB = '',
}) => {
  const L = useTx();
  const { hits, cur } = find;
  if (!hits) return null;
  const btn = 'shrink-0 h-[1.625rem] min-w-[1.625rem] px-1.5 rounded border border-violet-200 bg-white text-slate-700 hover:border-violet-500 hover:text-violet-800 font-semibold';
  const on = '!bg-violet-700 !text-white !border-violet-700';
  const sideCount = (s: Side, h: SideHits) => (
    <>
      <span style={{ color: SIGLUM_COLOR[s] }}>{SIGLUM[s]}</span> {countText(h)}
    </>
  );
  // the witness searched, and the one left out (when only one is searched)
  const shown: Side | null = hits.scope === 'both' ? null : hits.scope;
  // “Witness α only (Psalms, Sahidic)”; a witness without a name of its own is not named twice
  const scopeTitle = (s: Side) => {
    const name = s === 'A' ? nameA : nameB;
    return !name || name === L(s === 'A' ? 'wit.a' : 'wit.b') ? L(`find.scope.${s}0`) : L(`find.scope.${s}`, { name });
  };
  const other: Side | null = shown === 'A' ? 'B' : shown === 'B' ? 'A' : null;
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 border-b border-violet-100 bg-violet-50 font-sans text-[0.75rem] text-slate-700" data-testid="find-status">
      <span data-testid="find-count" aria-live="polite" className="tabular-nums whitespace-nowrap font-semibold">
        {hits.total === 0 ? (
          shown ? L('find.noneIn', { w: SIGLUM[shown] }) : L('find.none')
        ) : shown ? (
          sideCount(shown, shown === 'A' ? hits.a : hits.b)
        ) : (
          <>
            {sideCount('A', hits.a)} · {sideCount('B', hits.b)}
          </>
        )}
      </span>
      {hits.total === 0 ? (
        other && hits.hidden && hits.hidden.starts.length > 0 ? (
          <button type="button" className={btn} onClick={() => find.setScope('both')} data-testid="find-in-other">
            {L('find.inOther', { n: countText(hits.hidden), w: SIGLUM[other] })}
          </button>
        ) : (
          <span className="text-slate-600" data-testid="find-none-hint">
            {hits.form === 'collated' ? L('find.noneHint.collated', { rules: normRules(L, find.norm) }) : L(hits.exact ? 'find.noneHint.exact' : 'find.noneHint')}
          </span>
        )
      ) : (
        <>
          <button type="button" className={btn} onClick={() => find.go(-1)} title={`${L('find.prev')} (Shift+Enter)`} aria-label={L('find.prev')} data-testid="find-prev">
            ‹
          </button>
          <span className="shrink-0 tabular-nums text-slate-700 min-w-[2.75rem] text-center" data-testid="find-pos">
            {cur >= 0 ? `${cur + 1}/${hits.total}` : `–/${hits.total}`}
          </span>
          <button type="button" className={btn} onClick={() => find.go(1)} title={`${L('find.next')} (Enter)`} aria-label={L('find.next')} data-testid="find-next">
            ›
          </button>
          <button
            type="button"
            className={`${btn} ${listOpen ? '!bg-violet-700 !text-white !border-violet-700' : ''}`}
            onClick={() => setListOpen(!listOpen)}
            aria-pressed={listOpen}
            title={L('find.list.hint')}
            data-testid="find-list-toggle"
          >
            <span aria-hidden="true">≡</span> {L('find.list')}
          </button>
        </>
      )}
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:pl-2 sm:border-l sm:border-violet-200" data-testid="find-options">
        <button
          type="button"
          className={`${btn} ${find.exact ? on : ''}`}
          onClick={() => find.setExact(!find.exact)}
          aria-pressed={find.exact}
          title={L('find.exact.hint')}
          data-testid="find-exact"
        >
          <span aria-hidden="true" className="font-serif">
            Aá
          </span>{' '}
          {L('find.exact')}
        </button>
        <button
          type="button"
          className={`${btn} ${find.collated ? on : ''}`}
          onClick={() => find.setCollated(!find.collated)}
          aria-pressed={find.collated}
          title={L('find.collated.hint', { rules: normRules(L, find.norm) })}
          data-testid="find-collated"
        >
          <span aria-hidden="true">≈</span> {L('find.collated')}
        </button>
        <span className="flex items-center gap-1.5">
          <span className="text-slate-600 hidden sm:inline">{L('find.scope')}</span>
          <span role="group" aria-label={L('find.scope')} className="inline-flex" data-testid="find-scope">
            {(['both', 'A', 'B'] as FindScope[]).map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => find.setScope(s)}
                aria-pressed={find.scope === s}
                title={s === 'both' ? L('find.scope.both') : scopeTitle(s)}
                data-testid={`find-scope-${s}`}
                className={`${btn} ${i === 0 ? 'rounded-r-none' : i === 2 ? 'rounded-l-none -ml-px' : 'rounded-none -ml-px'} ${find.scope === s ? on : ''}`}
              >
                {s === 'both' ? 'α + β' : SIGLUM[s]}
              </button>
            ))}
          </span>
        </span>
      </span>
      {hits.total > 0 && <span className="hidden 2xl:inline text-slate-600">{L('find.keys')}</span>}
      <button
        type="button"
        onClick={() => find.setQuery('')}
        aria-label={L('find.clear')}
        title={`${L('find.clear')} (Esc)`}
        data-testid="find-clear"
        className="ml-auto w-6 h-6 rounded text-slate-600 hover:text-academic-red font-bold"
      >
        ✕
      </button>
    </div>
  );
};

const PAGE = 100;

/** Keyword-in-context list of the occurrences, with references; a row jumps to its place. */
export const ConcordanceList: React.FC<{
  find: ReaderFind;
  tokensA: Token[];
  tokensB: Token[];
  /** Per token: index into `matches` of the match that covers it (−1: none). */
  matchAtA: Int32Array;
  matchAtB: Int32Array;
  matches: Match[];
  nameA: string;
  nameB: string;
  fontSize: number;
  onSelectMatch: (m: Match) => void;
}> = ({ find, tokensA, tokensB, matchAtA, matchAtB, matches, nameA, nameB, fontSize, onSelectMatch }) => {
  const L = useTx();
  const { refA, refB } = useRefs();
  const hits = find.hits!;
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [hits]);
  // keep the current occurrence in the rendered part of the list
  useEffect(() => {
    if (find.cur >= limit) setLimit(Math.ceil((find.cur + 1) / PAGE) * PAGE);
  }, [find.cur, limit]);

  const { locate } = find;
  const row = useCallback(
    (k: number) => {
      const { side, start, len } = locate(k);
      const tokens = side === 'A' ? tokensA : tokensB;
      const ref = (side === 'A' ? refA : refB)?.of(start) ?? `#${start + 1}`;
      const mi = (side === 'A' ? matchAtA : matchAtB)[start];
      return { k, side, start, ref, ...kwic(tokens, start, len), match: mi >= 0 ? matches[mi] : null };
    },
    [locate, tokensA, tokensB, refA, refB, matchAtA, matchAtB, matches]
  );
  const rows = useMemo(() => Array.from({ length: Math.min(limit, hits.total) }, (_, k) => row(k)), [limit, hits, row]);

  // show the current occurrence's row once per jump (not again when the list re-renders)
  const listRef = useRef<HTMLUListElement>(null);
  const shown = useRef(-1);
  useEffect(() => {
    if (find.cur < 0) {
      shown.current = -1;
      return;
    }
    if (shown.current === find.cur) return;
    const el = listRef.current?.querySelector(`[data-k="${find.cur}"]`);
    if (!el) return; // its page of rows is not rendered yet
    shown.current = find.cur;
    el.scrollIntoView({ block: 'nearest' });
  }, [find.cur, rows]);

  const saveCsv = () => {
    const all = Array.from({ length: hits.total }, (_, k) => row(k));
    const csv = toCSV(
      ['witness', 'name', 'reference', 'token', 'left', 'keyword', 'right', 'parallel_similarity'],
      all.map(r => [r.side === 'A' ? 'alpha' : 'beta', r.side === 'A' ? nameA : nameB, r.ref, r.start + 1, r.left, r.keyword, r.right, r.match ? r.match.similarity.toFixed(1) : ''])
    );
    const stem = hits.query.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'query';
    saveBlob({ name: `icoma-concordance-${stem}.csv`, blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }) });
  };

  const capped = hits.a.capped || hits.b.capped;
  const size = Math.max(12, fontSize);
  return (
    <div className="shrink-0 max-h-[10.5rem] md:max-h-[42%] min-h-[5.5rem] flex flex-col border-b border-gray-200 bg-white" data-testid="concordance">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1 bg-slate-50 border-b border-gray-200 font-sans text-[0.75rem] text-slate-700">
        <span data-testid="conc-summary">
          {L(capped ? 'find.summary.capped' : 'find.summary', { n: hits.total.toLocaleString(), q: hits.query })}
          {hits.scope !== 'both' && ` · ${L('find.only', { w: SIGLUM[hits.scope] })}`}
          {hits.exact && ` · ${L('find.exact')}`}
          {hits.form === 'collated' && ` · ${L('find.collated')}`}
        </span>
        <span className="flex items-center gap-1.5">
          <button type="button" onClick={saveCsv} title={L('find.csv.hint')} data-testid="conc-csv" className="px-2 py-0.5 rounded border border-gray-300 bg-white text-slate-700 font-semibold hover:border-academic-blue hover:text-academic-blue">
            ↓ CSV
          </button>
        </span>
      </div>
      <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar" aria-label={L('find.list')}>
        {rows.map(r => {
          const on = r.k === find.cur;
          return (
            <li key={r.k} data-k={r.k} className={`flex items-stretch border-b border-gray-100 last:border-b-0 ${on ? 'bg-violet-50' : ''}`} style={on ? { boxShadow: 'inset 3px 0 0 #6d28d9' } : undefined}>
              <button
                type="button"
                onClick={() => find.goTo(r.k)}
                aria-current={on ? 'true' : undefined}
                data-testid="conc-row"
                data-side={r.side}
                className="flex-1 min-w-0 flex items-baseline gap-2 px-3 py-1 text-left hover:bg-slate-50 focus-ring-inset"
              >
                <span className="shrink-0 w-3.5 text-center font-sans font-bold text-[0.75rem]" style={{ color: r.side === 'A' ? '#2563eb' : '#b45309' }}>
                  {r.side === 'A' ? 'α' : 'β'}
                </span>
                <span className="shrink-0 w-[4.25rem] truncate font-sans tabular-nums text-[0.71875rem] text-slate-600" title={r.ref} data-testid="conc-ref">
                  {r.ref}
                </span>
                <span
                  dir={isRtl(r.keyword) ? 'rtl' : 'ltr'}
                  className="flex-1 min-w-0 grid gap-1.5 items-baseline font-coptic leading-snug"
                  style={{ gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', fontSize: `${size}px` }}
                >
                  <span className="flex justify-end overflow-hidden whitespace-nowrap text-slate-600 conc-before">
                    <span className="shrink-0">{r.left}</span>
                  </span>
                  <span className="font-semibold text-academic-blue bg-violet-100 rounded px-1 whitespace-nowrap" data-testid="conc-kw">
                    {r.keyword}
                  </span>
                  <span className="overflow-hidden whitespace-nowrap text-ellipsis text-slate-600">{r.right}</span>
                </span>
              </button>
              {r.match && (
                <button
                  type="button"
                  onClick={() => onSelectMatch(r.match!)}
                  title={L('find.inMatch', { p: r.match.similarity.toFixed(0) })}
                  data-testid="conc-match"
                  className="shrink-0 px-2.5 flex items-center gap-1 border-l border-gray-100 font-sans tabular-nums text-[0.71875rem] text-slate-600 hover:bg-slate-50 hover:text-academic-blue"
                >
                  <span className="inline-block w-2 h-2 rounded-full" style={{ background: similarityColor(r.match.similarity) }} aria-hidden="true" />
                  {r.match.similarity.toFixed(0)}%
                </button>
              )}
            </li>
          );
        })}
        {hits.total > limit && (
          <li className="p-2">
            <button type="button" onClick={() => setLimit(l => l + PAGE)} className="w-full py-1.5 rounded border border-dashed border-gray-300 font-sans text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue" data-testid="conc-more">
              {L('more', { n: Math.min(PAGE, hits.total - limit).toLocaleString() })}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
};
