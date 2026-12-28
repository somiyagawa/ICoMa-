import React, { forwardRef, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Match } from '../types';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { SELECTION, isSameMatch, similarityColor } from './chartTheme';
import { formatE } from '../services/sia';
import { KeepGreek, VizPanel } from './VizUI';
import { useRefs } from '../services/workspace';
import { VerdictBadge } from './Review';

/**
 * Virtualised match table: only the rows in view (plus a small overscan) are in
 * the DOM, so 30,000 rows cost the same as 30. On a narrow screen (below Tailwind's
 * `sm`, 640 px) the same matches are cards, fifty at a time, sorted by a menu
 * (the author's answer of 2026-12-27: as the Findings' lists on phones).
 */
interface Props {
  matches: readonly Match[];
  selectedMatch: Match | null;
  onSelectMatch: (m: Match) => void;
  lang: Language;
  exports: { key: string; label: string; title?: string; run: () => void }[];
  help?: React.ReactNode;
}

type SortKey = 'rank' | 'sim' | 'alpha' | 'beta' | 'len' | 'alphaText' | 'betaText';

const ROW_H = 30;
const VIEW_H = 440;
const OVERSCAN = 8;
const COLS = '64px 64px 96px 96px 52px minmax(0,1fr) minmax(0,1fr)';
/** Cards added by each “Show … more”. */
const PAGE = 50;
const SORT_KEYS: SortKey[] = ['rank', 'sim', 'alpha', 'beta', 'len', 'alphaText', 'betaText'];
/** Similarity and length begin with the largest; the rest with the first. */
const firstDir = (key: SortKey): 1 | -1 => (key === 'sim' || key === 'len' ? -1 : 1);

const NARROW = '(max-width: 639.98px)';
/** True below Tailwind's `sm` breakpoint (phones), following the window as it is resized. */
function useNarrow(): boolean {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches;
  const [narrow, setNarrow] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(NARROW);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return narrow;
}

/** A value's name inside a card (the cards have no column headings). */
const CardLabel: React.FC<{ text: string }> = ({ text }) => (
  <span className="font-sans font-semibold text-[0.6875rem] text-slate-600">
    <KeepGreek text={text} />
  </span>
);

const MatchTable = forwardRef<HTMLDivElement, Props>(({ matches, selectedMatch, onSelectMatch, lang, exports, help }, ref) => {
  const { refA, refB } = useRefs();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rank', dir: 1 });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const narrow = useNarrow();
  const [limit, setLimit] = useState(PAGE);
  const cardsRef = useRef<HTMLOListElement>(null);
  const focusRow = useRef<number | null>(null);
  const sortId = useId();

  // rank = position in the list as the app currently orders it
  const rows = useMemo(() => {
    const idx = matches.map((_, i) => i);
    const { key, dir } = sort;
    if (key === 'rank') return dir === 1 ? idx : idx.reverse();
    const val = (i: number): number | string => {
      const m = matches[i];
      switch (key) {
        case 'sim':
          return m.similarity;
        case 'alpha':
          return m.sourcePosition;
        case 'beta':
          return m.targetPosition;
        case 'len':
          return m.length || 1;
        case 'alphaText':
          return m.sourcePhrase;
        case 'betaText':
          return m.targetPhrase;
        default:
          return i;
      }
    };
    const coll = new Intl.Collator(undefined, { sensitivity: 'base' });
    idx.sort((a, b) => {
      const va = val(a),
        vb = val(b);
      const c = typeof va === 'number' ? (va as number) - (vb as number) : coll.compare(va as string, vb as string);
      return c * dir || a - b;
    });
    return idx;
  }, [matches, sort]);

  const onScroll = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setScrollTop(scrollRef.current?.scrollTop ?? 0));
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Bring an externally selected match into view
  useEffect(() => {
    if (narrow || !selectedMatch || !scrollRef.current) return;
    const at = rows.findIndex(i => isSameMatch(selectedMatch, matches[i]));
    if (at < 0) return;
    const el = scrollRef.current;
    const top = at * ROW_H;
    if (top < el.scrollTop || top + ROW_H > el.scrollTop + el.clientHeight) {
      el.scrollTop = Math.max(0, top - el.clientHeight / 2 + ROW_H / 2);
    }
  }, [narrow, selectedMatch, rows, matches]);

  // Cards: fifty again whenever the matches or their order change …
  useEffect(() => setLimit(PAGE), [matches, sort]);
  // … but always as many as reach the selected match, which is scrolled into view inside the list
  // (not the page) and, after ↓ / ↑, given the focus.
  useEffect(() => {
    if (!narrow) return;
    const box = cardsRef.current;
    const at = selectedMatch ? rows.findIndex(i => isSameMatch(selectedMatch, matches[i])) : -1;
    if (at >= limit) {
      setLimit(Math.ceil((at + 1) / PAGE) * PAGE);
      return;
    }
    if (!box) return;
    if (focusRow.current !== null) {
      const f = box.querySelector<HTMLElement>(`[data-row="${focusRow.current}"]`);
      focusRow.current = null;
      f?.focus({ preventScroll: true });
    }
    if (at < 0) return;
    const el = box.querySelector<HTMLElement>(`[data-row="${at}"]`);
    if (!el) return;
    if (el.offsetTop < box.scrollTop || el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2);
    }
  }, [narrow, selectedMatch, rows, matches, limit]);

  const total = rows.length;
  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const last = Math.min(total, Math.ceil((scrollTop + VIEW_H) / ROW_H) + OVERSCAN);

  const header: { key: SortKey; label: string; align?: 'right' }[] = [
    { key: 'rank', label: tx(lang, 'table.rank'), align: 'right' },
    { key: 'sim', label: tx(lang, 'table.sim'), align: 'right' },
    { key: 'alpha', label: tx(lang, 'table.alpha'), align: 'right' },
    { key: 'beta', label: tx(lang, 'table.beta'), align: 'right' },
    { key: 'len', label: tx(lang, 'table.len'), align: 'right' },
    { key: 'alphaText', label: tx(lang, 'table.alphaText') },
    { key: 'betaText', label: tx(lang, 'table.betaText') },
  ];

  const toggleSort = (key: SortKey) =>
    setSort(s => (s.key === key ? { key, dir: (s.dir === 1 ? -1 : 1) as 1 | -1 } : { key, dir: firstDir(key) }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const at = selectedMatch ? rows.findIndex(i => isSameMatch(selectedMatch, matches[i])) : -1;
    const next = Math.min(total - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
    if (next >= 0 && next < total) onSelectMatch(matches[rows[next]]);
  };

  /** The cards: ↓ and ↑ select the next and the previous card and move the focus to it (one tab stop). */
  const selectedAt = selectedMatch ? rows.findIndex(i => isSameMatch(selectedMatch, matches[i])) : -1;
  const shown = Math.min(total, limit);
  const tabStop = selectedAt >= 0 && selectedAt < shown ? selectedAt : 0;
  const onCardsKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const from = selectedAt >= 0 ? selectedAt : e.key === 'ArrowDown' ? -1 : 1;
    const next = Math.min(total - 1, Math.max(0, from + (e.key === 'ArrowDown' ? 1 : -1)));
    if (next < 0 || next >= total) return;
    focusRow.current = next;
    if (next === selectedAt) {
      cardsRef.current?.querySelector<HTMLElement>(`[data-row="${next}"]`)?.focus();
      focusRow.current = null;
    } else onSelectMatch(matches[rows[next]]);
  };

  const place = (r: typeof refA, start: number, len: number) => (r ? r.span(start, len) : `${start + 1}–${start + len}`);

  const cards = (
    <div data-testid="match-cards">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 mb-2 font-sans">
        <label htmlFor={sortId} className="text-[0.75rem] font-semibold text-slate-600">
          {tx(lang, 'table.sortBy')}
        </label>
        <select
          id={sortId}
          data-testid="match-cards-sort"
          value={sort.key}
          onChange={e => {
            const key = e.target.value as SortKey;
            setSort({ key, dir: firstDir(key) });
          }}
          className="min-w-0 max-w-full text-[0.75rem] bg-white border border-gray-200 rounded-md px-2 py-1 text-gray-700 font-medium focus:border-academic-blue cursor-pointer"
        >
          {SORT_KEYS.map(k => (
            <option key={k} value={k}>
              {tx(lang, `table.ord.${k}`)}
            </option>
          ))}
        </select>
        <button
          type="button"
          data-testid="match-cards-dir"
          onClick={() => setSort(s => ({ key: s.key, dir: (s.dir === 1 ? -1 : 1) as 1 | -1 }))}
          title={tx(lang, 'table.dir.title')}
          className="px-2 py-1 rounded border border-gray-200 bg-white text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue"
        >
          <span aria-hidden="true">{sort.dir === 1 ? '▲' : '▼'}</span> {tx(lang, sort.dir === 1 ? 'table.dir.asc' : 'table.dir.desc')}
        </button>
      </div>
      {total === 0 ? (
        <div className="py-10 text-center text-[0.8125rem] text-slate-500 border border-gray-200 rounded-md">{tx(lang, 'table.empty')}</div>
      ) : (
        <ol
          ref={cardsRef}
          onKeyDown={onCardsKeyDown}
          aria-label={tx(lang, 'table.title')}
          className="relative max-h-[440px] overflow-y-auto custom-scrollbar border border-gray-200 rounded-md"
        >
          {rows.slice(0, shown).map((mi, i) => {
            const m = matches[mi];
            const sel = isSameMatch(selectedMatch, m);
            const L = Math.max(1, m.length || 1);
            const LB = m.targetLength ?? L;
            return (
              <li key={mi} className="border-b border-gray-100 last:border-b-0">
                <button
                  type="button"
                  data-testid="match-card"
                  data-row={i}
                  tabIndex={i === tabStop ? 0 : -1}
                  aria-pressed={sel}
                  onClick={() => onSelectMatch(m)}
                  className={`focus-ring-inset block w-full text-left px-3 py-2 font-sans ${sel ? 'bg-red-50' : 'bg-white hover:bg-slate-50'}`}
                  style={{ boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                >
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.75rem] text-slate-600">
                    <span className="font-mono tabular-nums flex items-center gap-1" data-testid="card-rank">
                      <VerdictBadge m={m} />#{mi + 1}
                    </span>
                    <span className="flex items-center gap-1" data-testid="card-sim">
                      <CardLabel text={tx(lang, 'table.sim')} />
                      <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: similarityColor(m.similarity) }} aria-hidden="true" />
                      <span className="font-mono tabular-nums text-slate-700">{m.similarity.toFixed(1)}</span>
                    </span>
                    {m.evalue !== undefined && (
                      <span className="font-mono tabular-nums" data-testid="card-e">
                        E = {formatE(m.evalue)}
                      </span>
                    )}
                    <span className="ml-auto flex items-center gap-1" data-testid="card-len">
                      <CardLabel text={tx(lang, 'table.len')} />
                      <span className="font-mono tabular-nums">{L}</span>
                    </span>
                  </span>
                  <span className="mt-1 grid grid-cols-2 gap-x-3 text-[0.75rem] text-slate-600">
                    <span className="min-w-0 truncate" data-testid="card-alpha">
                      <CardLabel text={tx(lang, 'table.alpha')} />{' '}
                      <span className={`${refA ? 'font-sans' : 'font-mono'} tabular-nums`}>{place(refA, m.sourcePosition, L)}</span>
                    </span>
                    <span className="min-w-0 truncate" data-testid="card-beta">
                      <CardLabel text={tx(lang, 'table.beta')} />{' '}
                      <span className={`${refB ? 'font-sans' : 'font-mono'} tabular-nums`}>{place(refB, m.targetPosition, LB)}</span>
                    </span>
                  </span>
                  <span className="mt-1 flex items-baseline gap-1.5 min-w-0" data-testid="card-alpha-text">
                    <span className="font-sans font-bold text-[0.6875rem] text-academic-blue shrink-0" aria-hidden="true">α</span>
                    <span className="sr-only">{tx(lang, 'table.alphaText')}: </span>
                    <span className="font-coptic text-[0.84375rem] leading-snug text-academic-blue line-clamp-2 break-words min-w-0">{m.sourcePhrase}</span>
                  </span>
                  <span className="mt-0.5 flex items-baseline gap-1.5 min-w-0" data-testid="card-beta-text">
                    <span className="font-sans font-bold text-[0.6875rem] text-[#8a4b0f] shrink-0" aria-hidden="true">β</span>
                    <span className="sr-only">{tx(lang, 'table.betaText')}: </span>
                    <span className="font-coptic text-[0.84375rem] leading-snug text-[#8a4b0f] line-clamp-2 break-words min-w-0">{m.targetPhrase}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {total > shown && (
        <button
          type="button"
          data-testid="match-cards-more"
          onClick={() => setLimit(l => l + PAGE)}
          className="mt-2 w-full py-1.5 rounded border border-dashed border-gray-300 text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue font-sans"
        >
          {tx(lang, 'more', { n: fmtInt(lang, Math.min(PAGE, total - shown)) })}
        </button>
      )}
      <div className="mt-1.5 text-[0.75rem] text-slate-500 font-sans" data-testid="match-cards-count">
        {tx(lang, 'table.cardsCount', { shown: fmtInt(lang, shown), n: fmtInt(lang, total) })}
      </div>
    </div>
  );

  return (
    <VizPanel
      ref={ref}
      title={tx(lang, 'table.title')}
      subtitle={tx(lang, narrow ? 'table.subCards' : 'table.sub')}
      help={help}
      tag="NEW"
      toolbar={
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <span className="text-[0.6875rem] uppercase tracking-widest font-bold text-slate-500 mr-0.5">{tx(lang, 'export.label')}</span>
          {exports.map(x => (
            <button
              key={x.key}
              onClick={x.run}
              disabled={total === 0}
              title={x.title}
              className="px-2 py-1 rounded border border-gray-200 bg-white text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue disabled:opacity-40"
            >
              {x.label}
            </button>
          ))}
        </div>
      }
    >
      {narrow ? cards : (
      <>
      <div className="border border-gray-200 rounded-md overflow-hidden font-sans" role="grid" aria-rowcount={total + 1} aria-colcount={7}>
        <div className="grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200" style={{ gridTemplateColumns: COLS }} role="row" aria-rowindex={1}>
          {header.map(h => (
            <button
              key={h.key}
              role="columnheader"
              aria-sort={sort.key === h.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
              onClick={() => toggleSort(h.key)}
              className={`text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500 hover:text-academic-blue flex items-center gap-0.5 min-w-0 ${h.align === 'right' ? 'justify-end' : ''}`}
            >
              <span className="truncate"><KeepGreek text={h.label} /></span>
              <span className="text-[0.6875rem] w-2">{sort.key === h.key ? (sort.dir === 1 ? '▲' : '▼') : ''}</span>
            </button>
          ))}
        </div>
        {total === 0 ? (
          <div className="py-10 text-center text-[0.8125rem] text-slate-500">{tx(lang, 'table.empty')}</div>
        ) : (
          <div
            ref={scrollRef}
            onScroll={onScroll}
            onKeyDown={onKeyDown}
            tabIndex={0}
            role="rowgroup"
            className="overflow-y-auto custom-scrollbar relative focus:outline-none focus-visible:ring-2 focus-visible:ring-academic-blue/30"
            style={{ height: Math.min(VIEW_H, total * ROW_H + 2) }}
          >
            <div role="presentation" style={{ height: total * ROW_H, position: 'relative' }}>
              {rows.slice(first, last).map((mi, k) => {
                const m = matches[mi];
                const i = first + k;
                const sel = isSameMatch(selectedMatch, m);
                const L = Math.max(1, m.length || 1);
                return (
                  <div
                    key={mi}
                    role="row"
                    aria-selected={sel}
                    aria-rowindex={i + 2}
                    onClick={() => onSelectMatch(m)}
                    className={`absolute left-0 right-0 grid gap-3 px-3 items-center cursor-pointer border-b border-gray-100 ${
                      sel ? 'bg-red-50' : i % 2 ? 'bg-slate-50/40 hover:bg-slate-100/70' : 'bg-white hover:bg-slate-100/70'
                    }`}
                    style={{ top: i * ROW_H, height: ROW_H, gridTemplateColumns: COLS, boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                  >
                    <span role="gridcell" className="font-mono text-[0.75rem] text-slate-600 text-right tabular-nums flex items-center justify-end gap-1">
                      <VerdictBadge m={m} compact />
                      {mi + 1}
                    </span>
                    <span role="gridcell" className="font-mono text-[0.75rem] text-right tabular-nums flex items-center justify-end gap-1 text-slate-700">
                      <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: similarityColor(m.similarity) }} />
                      <span title={m.evalue !== undefined ? `E = ${formatE(m.evalue)} · ${m.score ?? ''} ${tx(lang, 'md.bits')}` : undefined}>{m.similarity.toFixed(1)}</span>
                    </span>
                    <span role="gridcell" className={`${refA ? "font-sans" : "font-mono"} text-[0.75rem] text-slate-600 text-right tabular-nums truncate`} title={`${m.sourcePosition + 1}–${m.sourcePosition + L}`}>
                      {refA ? refA.span(m.sourcePosition, L) : `${m.sourcePosition + 1}–${m.sourcePosition + L}`}
                    </span>
                    <span role="gridcell" className={`${refB ? "font-sans" : "font-mono"} text-[0.75rem] text-slate-600 text-right tabular-nums truncate`} title={`${m.targetPosition + 1}–${m.targetPosition + (m.targetLength ?? L)}`}>
                      {refB ? refB.span(m.targetPosition, m.targetLength ?? L) : `${m.targetPosition + 1}–${m.targetPosition + (m.targetLength ?? L)}`}
                    </span>
                    <span role="gridcell" className="font-mono text-[0.75rem] text-slate-600 text-right tabular-nums">{L}</span>
                    <span role="gridcell" className="font-coptic text-[0.84375rem] text-academic-blue truncate" title={m.sourcePhrase}>
                      {m.sourcePhrase}
                    </span>
                    <span role="gridcell" className="font-coptic text-[0.84375rem] text-[#8a4b0f] truncate" title={m.targetPhrase}>
                      {m.targetPhrase}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="mt-1.5 text-[0.75rem] text-slate-500 font-sans">{tx(lang, 'table.rows', { n: fmtInt(lang, total) })}</div>
      </>
      )}
    </VizPanel>
  );
});
MatchTable.displayName = 'MatchTable';

export default MatchTable;
