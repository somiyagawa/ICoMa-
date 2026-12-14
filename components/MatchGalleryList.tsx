import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Match } from '../types';
import { Language, t } from '../services/i18n';
import DiffView from './DiffView';
import { INK, similarityBandColor } from './chartTheme';
import { useTx } from '../services/uiLang';
import { useWorkspace } from '../services/workspace';
import { matchRefs } from '../services/refs';
import { matchKey } from '../services/review';
import { VerdictBadge } from './Review';

/**
 * Match Gallery list — scale-safe.
 *
 * - Progressive rendering: the first PAGE cards render immediately; more are added as
 *   the user scrolls (IntersectionObserver on a sentinel). 30 000 matches no longer
 *   means 30 000 DiffViews in the DOM.
 * - Cards are memoised, so selecting a match re-renders two cards, not all of them.
 * - Selecting a match elsewhere extends the window to include it and scrolls *only the
 *   gallery* to it (the old scrollIntoView also scrolled the whole page).
 */
const PAGE = 60;

interface Props {
  matches: Match[];
  selectedMatch: Match | null;
  onSelect: (m: Match) => void;
  onInspect: (m: Match) => void;
  fontSize: number;
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  mode: 'compact' | 'ranking';
  zoom: number;
  scrollRootRef: React.RefObject<HTMLDivElement | null>;
  emptyHint: React.ReactNode;
}

const CompactCard = memo(function CompactCard({
  m,
  idx,
  selected,
  fontSize,
  witnessAlphaName,
  witnessBetaName,
  onSelect,
  onInspect,
}: {
  m: Match;
  idx: number;
  selected: boolean;
  fontSize: number;
  witnessAlphaName: string;
  witnessBetaName: string;
  onSelect: (m: Match) => void;
  onInspect: (m: Match) => void;
}) {
  const L = useTx();
  const { refA, refB, reviews } = useWorkspace();
  const refs = matchRefs(m, refA, refB);
  const rejected = reviews[matchKey(m)]?.v === 'no';
  return (
    <div
      data-match-index={idx}
      tabIndex={0}
      aria-current={selected ? 'true' : undefined}
      aria-label={`#${idx + 1} · ${m.similarity.toFixed(1)}%`}
      onClick={() => onSelect(m)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (e.key === 'Enter' && selected) onInspect(m);
          else onSelect(m);
        }
      }}
      className={`group p-3 rounded-md border cursor-pointer transition-colors duration-150 hover:shadow-md ${
        selected ? 'border-academic-red bg-red-50/40 ring-1 ring-academic-red' : 'border-gray-200 bg-white hover:border-academic-gold'
      } ${rejected && !selected ? '!border-dashed !bg-slate-50' : ''}`}
    >
      <div className="flex justify-between items-center mb-1.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[0.71875rem] font-mono font-bold text-gray-500">#{idx + 1}</span>
          <span className={`text-[0.6875rem] text-gray-500 truncate ${refs.a || refs.b ? "font-sans tabular-nums" : "font-mono"}`} title={`α ${m.sourcePosition + 1} ↔ β ${m.targetPosition + 1}`} data-testid="card-refs">
            {refs.a || refs.b ? `${refs.a ?? m.sourcePosition + 1} ↔ ${refs.b ?? m.targetPosition + 1}` : `α ${m.sourcePosition + 1} ↔ β ${m.targetPosition + 1}`}
          </span>
          <VerdictBadge m={m} compact />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-14 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${m.similarity}%`, backgroundColor: similarityBandColor(m.similarity) }} />
          </div>
          <span className="text-[0.75rem] font-mono font-bold" style={{ color: INK.primary }}>
            {m.similarity.toFixed(1)}%
          </span>
          <button
            onClick={e => {
              e.stopPropagation();
              onInspect(m);
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100 text-[0.6875rem] font-semibold px-1.5 py-0.5 rounded bg-gray-100 hover:bg-academic-blue hover:text-white text-gray-700 transition-all"
            title={L('gal.inspect.hint')}
          >
            {L('gal.inspect')}
          </button>
        </div>
      </div>
      <DiffView
        source={m.sourcePhrase}
        target={m.targetPhrase}
        similarity={m.similarity}
        fontSize={Math.max(11, fontSize - 2)}
        witnessAlphaName={witnessAlphaName}
        witnessBetaName={witnessBetaName}
      />
    </div>
  );
});

const MEDALS = ['#FFD700', '#C0C0C0', '#CD7F32'];

const RankCard = memo(function RankCard({
  m,
  idx,
  selected,
  fontSize,
  witnessAlphaName,
  witnessBetaName,
  lang,
  onSelect,
}: {
  m: Match;
  idx: number;
  selected: boolean;
  fontSize: number;
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  onSelect: (m: Match) => void;
}) {
  const isTop3 = idx < 3;
  return (
    <div
      data-match-index={idx}
      onClick={() => onSelect(m)}
      className={`rounded-lg border-2 cursor-pointer transition-colors duration-200 hover:shadow-lg ${
        selected ? 'border-red-500 ring-2 ring-red-300 shadow-lg' : 'border-gray-200 hover:border-academic-gold'
      }`}
      style={{ background: selected ? '#fef2f2' : '#fff' }}
    >
      <div
        className="flex items-center justify-between px-5 py-3 border-b"
        style={{ borderColor: selected ? '#fecaca' : '#f3f4f6', background: isTop3 ? `${MEDALS[idx]}11` : undefined }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center rounded-full font-bold text-white shrink-0"
            style={{
              width: isTop3 ? '36px' : '28px',
              height: isTop3 ? '36px' : '28px',
              fontSize: isTop3 ? '15px' : '11px',
              background: isTop3 ? MEDALS[idx] : '#6b7280',
              boxShadow: isTop3 ? `0 2px 8px ${MEDALS[idx]}66` : undefined,
            }}
          >
            {idx + 1}
          </div>
          <span className="text-[0.71875rem] font-bold uppercase tracking-wider text-gray-500">
            {t(lang, 'Rank')} #{idx + 1} {idx === 0 && `— ${t(lang, 'Best Match')}`}
            {idx === 1 && '— 2nd'}
            {idx === 2 && '— 3rd'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${m.similarity}%`, background: similarityBandColor(m.similarity) }} />
          </div>
          <span className="font-mono font-bold text-lg" style={{ color: INK.primary }}>
            {m.similarity.toFixed(1)}%
          </span>
        </div>
      </div>
      <div className="px-5 py-4">
        <DiffView
          source={m.sourcePhrase}
          target={m.targetPhrase}
          similarity={m.similarity}
          fontSize={Math.max(18, fontSize + 6)}
          witnessAlphaName={witnessAlphaName}
          witnessBetaName={witnessBetaName}
        />
        <div className="flex gap-4 mt-3 text-xs text-gray-500 font-mono">
          <span title={witnessAlphaName} className="truncate" style={{ maxWidth: '180px' }}>
            {witnessAlphaName} {t(lang, 'pos')}: {m.sourcePosition}
          </span>
          <span title={witnessBetaName} className="truncate" style={{ maxWidth: '180px' }}>
            {witnessBetaName} {t(lang, 'pos')}: {m.targetPosition}
          </span>
          {m.length && (
            <span>
              {t(lang, 'Length')}: {m.length} {t(lang, 'tokens')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

const MatchGalleryList: React.FC<Props> = ({
  matches,
  selectedMatch,
  onSelect,
  onInspect,
  fontSize,
  witnessAlphaName,
  witnessBetaName,
  lang,
  mode,
  zoom,
  scrollRootRef,
  emptyHint,
}) => {
  const [limit, setLimit] = useState(PAGE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLimit(PAGE), [matches]);

  const selIdx = useMemo(() => (selectedMatch ? matches.indexOf(selectedMatch) : -1), [matches, selectedMatch]);

  // A match selected in another panel must exist in the list before we can scroll to it
  useEffect(() => {
    if (selIdx >= limit) setLimit(Math.min(matches.length, selIdx + 20));
  }, [selIdx, limit, matches.length]);

  // Scroll only the gallery (not the page) to the selected card
  useEffect(() => {
    const root = scrollRootRef.current;
    if (selIdx < 0 || !root || selIdx >= limit) return;
    const card = root.querySelector(`[data-match-index="${selIdx}"]`) as HTMLElement | null;
    if (!card) return;
    const offset = (card.getBoundingClientRect().top - root.getBoundingClientRect().top) / (zoom || 1);
    root.scrollTo({ top: root.scrollTop + offset - 8, behavior: 'smooth' });
  }, [selIdx, limit, zoom, scrollRootRef]);

  // Load the next page when the sentinel approaches the viewport
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || limit >= matches.length) return;
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setLimit(l => Math.min(matches.length, l + PAGE));
      },
      { root: scrollRootRef.current, rootMargin: '800px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [limit, matches.length, scrollRootRef]);

  if (matches.length === 0) return <>{emptyHint}</>;

  const shown = matches.slice(0, limit);
  const more = matches.length - shown.length;

  return (
    <div className={mode === 'ranking' ? 'max-w-5xl mx-auto space-y-4' : 'space-y-2.5'}>
      {shown.map((m, idx) =>
        mode === 'ranking' ? (
          <RankCard
            key={`${m.sourcePosition}:${m.targetPosition}:${idx}`}
            m={m}
            idx={idx}
            selected={m === selectedMatch}
            fontSize={fontSize}
            witnessAlphaName={witnessAlphaName}
            witnessBetaName={witnessBetaName}
            lang={lang}
            onSelect={onSelect}
          />
        ) : (
          <CompactCard
            key={`${m.sourcePosition}:${m.targetPosition}:${idx}`}
            m={m}
            idx={idx}
            selected={m === selectedMatch}
            fontSize={fontSize}
            witnessAlphaName={witnessAlphaName}
            witnessBetaName={witnessBetaName}
            onSelect={onSelect}
            onInspect={onInspect}
          />
        )
      )}
      {more > 0 && (
        <div ref={sentinelRef} className="py-3 text-center text-[0.75rem] text-gray-500 font-sans tabular-nums">
          Showing {shown.length.toLocaleString()} of {matches.length.toLocaleString()} ·{' '}
          <button type="button" className="underline hover:text-academic-blue" onClick={() => setLimit(l => Math.min(matches.length, l + PAGE * 5))}>
            load more
          </button>
        </div>
      )}
    </div>
  );
};

export default MatchGalleryList;
