import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Token, Alignment, Match } from '../types';
import { getSimilarityColor } from './ChartTooltip';

interface ParallelViewerProps {
  tokensA: Token[];
  tokensB: Token[];
  alignments: Alignment[];
  matches: Match[];
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
  fontSize?: number;
  onInspectMatch?: (match: Match) => void;
}

const ParallelViewer: React.FC<ParallelViewerProps> = ({
  tokensA,
  tokensB,
  alignments,
  matches,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
  fontSize = 15,
  onInspectMatch,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<{ side: 'A' | 'B'; index: number } | null>(null);
  const [syncScroll, setSyncScroll] = useState<boolean>(false);
  const [focusMatchesOnly, setFocusMatchesOnly] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const containerARef = useRef<HTMLDivElement>(null);
  const containerBRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef<boolean>(false);

  // Sync scroll to selected match
  useEffect(() => {
    if (selectedMatch) {
      const scrollContainerToToken = (container: HTMLDivElement | null, tokenIndex: number) => {
        if (!container) return;
        const tokenEl = container.querySelector(`[data-token-index="${tokenIndex}"]`) as HTMLElement;
        if (tokenEl) {
          const containerRect = container.getBoundingClientRect();
          const tokenRect = tokenEl.getBoundingClientRect();
          const offset = tokenRect.top - containerRect.top;
          container.scrollTo({
            top: container.scrollTop + offset - container.clientHeight / 2 + tokenEl.clientHeight / 2,
            behavior: 'smooth',
          });
        }
      };
      scrollContainerToToken(containerARef.current, selectedMatch.sourcePosition);
      scrollContainerToToken(containerBRef.current, selectedMatch.targetPosition);
    }
  }, [selectedMatch]);

  // Proportional synchronized scrolling between Source and Target
  const handlePaneScroll = (source: 'A' | 'B') => {
    if (!syncScroll || isSyncingRef.current) return;
    const from = source === 'A' ? containerARef.current : containerBRef.current;
    const to = source === 'A' ? containerBRef.current : containerARef.current;
    if (!from || !to) return;
    const maxFrom = from.scrollHeight - from.clientHeight;
    const maxTo = to.scrollHeight - to.clientHeight;
    if (maxFrom <= 0 || maxTo <= 0) return;
    isSyncingRef.current = true;
    to.scrollTop = (from.scrollTop / maxFrom) * maxTo;
    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  };

  const alignmentMapA = useMemo(() => {
    const map = new Map<number, Alignment[]>();
    alignments.forEach(a => {
      if (!map.has(a.sourceIndex)) map.set(a.sourceIndex, []);
      map.get(a.sourceIndex)?.push(a);
    });
    return map;
  }, [alignments]);

  const alignmentMapB = useMemo(() => {
    const map = new Map<number, Alignment[]>();
    alignments.forEach(a => {
      if (!map.has(a.targetIndex)) map.set(a.targetIndex, []);
      map.get(a.targetIndex)?.push(a);
    });
    return map;
  }, [alignments]);

  const handleTokenClick = (index: number, side: 'A' | 'B') => {
    const candidates = matches.filter(m => {
      const start = side === 'A' ? m.sourcePosition : m.targetPosition;
      const len = m.length || 1;
      return index >= start && index < start + len;
    });
    if (candidates.length > 0) {
      const bestMatch = candidates.reduce((prev, curr) => (prev.similarity > curr.similarity ? prev : curr));
      onSelectMatch(bestMatch);
    }
  };

  const handleCopyMatch = () => {
    if (!selectedMatch) return;
    const text = `[${selectedMatch.similarity.toFixed(1)}% Similarity]\n${witnessAlphaName} (pos ${selectedMatch.sourcePosition}): "${selectedMatch.sourcePhrase}"\n${witnessBetaName} (pos ${selectedMatch.targetPosition}): "${selectedMatch.targetPhrase}"`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const getStyle = (tokenIdx: number, side: 'A' | 'B') => {
    if (selectedMatch) {
      const len = selectedMatch.length || 1;
      const start = side === 'A' ? selectedMatch.sourcePosition : selectedMatch.targetPosition;
      if (tokenIdx >= start && tokenIdx < start + len) {
        return 'bg-academic-red text-white px-1 rounded-sm shadow-sm border-b-2 border-red-900 z-10 font-bold ring-2 ring-red-300/60';
      }
    }
    const map = side === 'A' ? alignmentMapA : alignmentMapB;
    const currentAlignments = map.get(tokenIdx);
    if (!currentAlignments || currentAlignments.length === 0) {
      return focusMatchesOnly
        ? 'border-transparent text-gray-400/40 hover:text-gray-700 transition-opacity'
        : 'border-transparent text-gray-700/80 hover:text-gray-950';
    }

    const bestAlignment = currentAlignments.reduce((prev, curr) => (prev.similarity > curr.similarity ? prev : curr));
    let isConnected = false;
    if (hoveredIdx) {
      if (hoveredIdx.side === side && hoveredIdx.index === tokenIdx) isConnected = true;
      else if (hoveredIdx.side !== side) {
        const otherMap = hoveredIdx.side === 'A' ? alignmentMapA : alignmentMapB;
        if (otherMap.get(hoveredIdx.index)?.some(m => (side === 'A' ? m.sourceIndex : m.targetIndex) === tokenIdx)) {
          isConnected = true;
        }
      }
    }

    const baseClass = 'cursor-pointer transition-all duration-150 border-b-[2px] rounded-t-sm px-0.5 ';
    const connectionClass = isConnected ? 'bg-amber-300/60 text-slate-900 font-bold ring-1 ring-amber-500/60 z-20 ' : '';
    const scoreClass =
      bestAlignment.similarity >= 95
        ? 'border-indigo-900/70 bg-indigo-50/70'
        : bestAlignment.similarity >= 80
        ? 'border-blue-500/70 bg-blue-50/60'
        : 'border-teal-500/50 bg-teal-50/40 border-dotted';
    return baseClass + connectionClass + scoreClass;
  };

  const renderMinimap = (side: 'A' | 'B', tokens: Token[]) => {
    if (tokens.length === 0) return null;
    return (
      <div
        className="w-3 bg-gray-100/90 relative h-full group-hover:w-4 transition-all overflow-hidden border-r border-gray-200 cursor-crosshair shrink-0"
        title="Click colored markers to jump to parallel passages"
      >
        {matches.map((m, idx) => {
          const pos = side === 'A' ? m.sourcePosition : m.targetPosition;
          const topPercent = (pos / tokens.length) * 100;
          const heightPercent = Math.max(0.9, ((m.length || 1) / tokens.length) * 100);
          const isSelected =
            selectedMatch &&
            (selectedMatch === m ||
              (selectedMatch.sourcePosition === m.sourcePosition && selectedMatch.targetPosition === m.targetPosition));
          return (
            <div
              key={idx}
              className={`absolute left-0 w-full transition-all ${isSelected ? 'z-30 shadow-sm' : 'opacity-65 hover:opacity-100 hover:z-20'}`}
              style={{
                top: `${topPercent}%`,
                height: `${heightPercent}%`,
                backgroundColor: isSelected ? '#c9302c' : getSimilarityColor(m.similarity),
              }}
              onClick={() => onSelectMatch(m)}
              title={`Jump to match (${m.similarity.toFixed(0)}%)`}
            />
          );
        })}
      </div>
    );
  };

  const renderTokens = (tokens: Token[], side: 'A' | 'B') => {
    let lastPos = 0;
    return (
      <div
        className="font-coptic leading-relaxed text-justify p-1"
        style={{ fontSize: `${Math.max(12, fontSize + 1)}px` }}
      >
        {tokens.map((token, i) => {
          const spacing = token.start > lastPos ? ' ' : '';
          lastPos = token.end;
          return (
            <React.Fragment key={i}>
              {spacing}
              <span
                data-token-index={i}
                className={`inline-block relative select-text ${getStyle(i, side)}`}
                onMouseEnter={() => setHoveredIdx({ side, index: i })}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => handleTokenClick(i, side)}
              >
                {token.text}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Reader Control Bar */}
      <div className="bg-slate-50 px-4 py-2 border-b border-gray-200 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-2 font-bold uppercase tracking-widest text-academic-blue">
          <svg className="w-3.5 h-3.5 text-academic-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Parallel Text Reader
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSyncScroll(s => !s)}
            className={`px-2 py-1 rounded border font-semibold transition-colors flex items-center gap-1 ${
              syncScroll
                ? 'bg-academic-blue text-white border-academic-blue'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
            title="Synchronize scrolling between Source and Target panes"
          >
            <span>⇅</span> Sync Scroll
          </button>
          <button
            onClick={() => setFocusMatchesOnly(f => !f)}
            className={`px-2 py-1 rounded border font-semibold transition-colors flex items-center gap-1 ${
              focusMatchesOnly
                ? 'bg-academic-gold text-white border-academic-gold'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
            title="Dim unmatched text so parallel passages stand out"
          >
            <span>◉</span> Focus Matches
          </button>
        </div>
      </div>

      {/* Dual Text Columns */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 overflow-hidden min-h-0">
        {/* Source Column */}
        <div className="flex border-b md:border-b-0 md:border-r border-gray-200 overflow-hidden h-full group">
          {renderMinimap('A', tokensA)}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <div className="bg-blue-50/50 px-4 py-2.5 border-b border-gray-200 shrink-0 flex justify-between items-center">
              <span className="font-bold text-[11px] tracking-wide flex items-center gap-2 truncate" style={{ color: '#2563eb' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#2563eb' }} />
                <span className="truncate">{witnessAlphaName}</span>
              </span>
              <span className="text-gray-500 font-mono text-[9px] bg-white px-2 py-0.5 border border-gray-200 rounded-full shrink-0">
                {tokensA.length} tokens
              </span>
            </div>
            <div
              ref={containerARef}
              onScroll={() => handlePaneScroll('A')}
              className="overflow-y-auto flex-1 p-5 sm:p-6 bg-white custom-scrollbar"
            >
              {renderTokens(tokensA, 'A')}
            </div>
          </div>
        </div>

        {/* Target Column */}
        <div className="flex overflow-hidden h-full group">
          {renderMinimap('B', tokensB)}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <div className="bg-amber-50/50 px-4 py-2.5 border-b border-gray-200 shrink-0 flex justify-between items-center">
              <span className="font-bold text-[11px] tracking-wide flex items-center gap-2 truncate" style={{ color: '#d97706' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#d97706' }} />
                <span className="truncate">{witnessBetaName}</span>
              </span>
              <span className="text-gray-500 font-mono text-[9px] bg-white px-2 py-0.5 border border-gray-200 rounded-full shrink-0">
                {tokensB.length} tokens
              </span>
            </div>
            <div
              ref={containerBRef}
              onScroll={() => handlePaneScroll('B')}
              className="overflow-y-auto flex-1 p-5 sm:p-6 bg-white custom-scrollbar"
            >
              {renderTokens(tokensB, 'B')}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Status Footer */}
      <div className="bg-gray-50 border-t border-gray-200 px-4 py-2.5 min-h-[52px] flex items-center justify-between gap-3 shrink-0">
        {selectedMatch ? (
          <>
            <div className="flex items-center gap-3 text-xs min-w-0 flex-1">
              <span className="px-2 py-1 bg-academic-red text-white font-bold rounded text-[11px] font-mono shrink-0">
                {selectedMatch.similarity.toFixed(1)}%
              </span>
              <span className="text-[10px] font-mono text-gray-500 shrink-0 hidden sm:inline">
                S:{selectedMatch.sourcePosition} ↔ T:{selectedMatch.targetPosition}
              </span>
              <div className="truncate font-coptic text-academic-blue flex-1 bg-white px-3 py-1 border border-gray-200 rounded italic text-xs">
                "{selectedMatch.sourcePhrase}"
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleCopyMatch}
                className="px-2.5 py-1 text-[10px] font-semibold bg-white border border-gray-200 rounded hover:border-academic-blue text-gray-600 hover:text-academic-blue transition-colors"
                title="Copy citation to clipboard"
              >
                {copied ? '✓ Copied' : 'Copy'}
              </button>
              {onInspectMatch && (
                <button
                  onClick={() => onInspectMatch(selectedMatch)}
                  className="px-2.5 py-1 text-[10px] font-semibold bg-academic-blue text-white rounded hover:bg-academic-lightBlue transition-colors"
                >
                  Inspect Diff
                </button>
              )}
              <button
                onClick={() => onSelectMatch(null)}
                className="px-2 py-1 text-[10px] font-semibold text-gray-400 hover:text-academic-red transition-colors"
                title="Clear selection"
              >
                ✕
              </button>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[10px] text-gray-400 font-sans uppercase tracking-wider">
            <span>Click highlighted text or minimap strips to jump</span>
            <span className="opacity-40">•</span>
            <span>Hover words to reveal cross-links</span>
            <span className="opacity-40">•</span>
            <span>Use ← / → keys to step matches</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ParallelViewer;
