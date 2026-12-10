import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
 * the DOM, so 30,000 rows cost the same as 30.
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

const MatchTable = forwardRef<HTMLDivElement, Props>(({ matches, selectedMatch, onSelectMatch, lang, exports, help }, ref) => {
  const { refA, refB } = useRefs();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rank', dir: 1 });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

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
    if (!selectedMatch || !scrollRef.current) return;
    const at = rows.findIndex(i => isSameMatch(selectedMatch, matches[i]));
    if (at < 0) return;
    const el = scrollRef.current;
    const top = at * ROW_H;
    if (top < el.scrollTop || top + ROW_H > el.scrollTop + el.clientHeight) {
      el.scrollTop = Math.max(0, top - el.clientHeight / 2 + ROW_H / 2);
    }
  }, [selectedMatch, rows, matches]);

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
    setSort(s => (s.key === key ? { key, dir: (s.dir === 1 ? -1 : 1) as 1 | -1 } : { key, dir: key === 'sim' || key === 'len' ? -1 : 1 }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const at = selectedMatch ? rows.findIndex(i => isSameMatch(selectedMatch, matches[i])) : -1;
    const next = Math.min(total - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
    if (next >= 0 && next < total) onSelectMatch(matches[rows[next]]);
  };

  return (
    <VizPanel
      ref={ref}
      title={tx(lang, 'table.title')}
      subtitle={tx(lang, 'table.sub')}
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
                    <span role="gridcell" className="font-mono text-[0.75rem] text-slate-500 text-right tabular-nums flex items-center justify-end gap-1">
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
    </VizPanel>
  );
});
MatchTable.displayName = 'MatchTable';

export default MatchTable;
