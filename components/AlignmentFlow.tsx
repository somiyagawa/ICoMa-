import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

interface AlignmentFlowProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

type ColorMode = 'similarity' | 'transposition';

const AlignmentFlow: React.FC<AlignmentFlowProps> = ({
  matches,
  sourceLength,
  targetLength,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>('similarity');
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 280 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(240, el.clientHeight || 280);
      setDims(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isSameMatch = (a: Match | null, b: Match) =>
    !!a &&
    (a === b ||
      (a.sourcePosition === b.sourcePosition &&
        a.targetPosition === b.targetPosition &&
        a.sourcePhrase === b.sourcePhrase));

  const getTranspositionColor = (m: Match) => {
    const normA = m.sourcePosition / Math.max(1, sourceLength);
    const normB = m.targetPosition / Math.max(1, targetLength);
    const delta = Math.abs(normA - normB);
    if (delta < 0.12) return '#059669'; // Linear / parallel (emerald)
    if (delta < 0.3) return '#2563eb'; // Moderate shift (blue)
    return '#9333ea'; // Major transposition (purple)
  };

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 100) return;

    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { top: 46, right: 24, bottom: 48, left: 24 };
    const width = Math.max(200, dims.width - margin.left - margin.right);
    const height = Math.max(150, dims.height - margin.top - margin.bottom);

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xScaleA = d3.scaleLinear().domain([0, sourceLength]).range([0, width]);
    const xScaleB = d3.scaleLinear().domain([0, targetLength]).range([0, width]);

    const barH = 12;

    // === Source Bar (Top) ===
    g.append('text')
      .attr('x', width / 2)
      .attr('y', -28)
      .attr('text-anchor', 'middle')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', '#2563eb')
      .text(`${witnessAlphaName} (${sourceLength} tokens)`);

    g.append('rect')
      .attr('width', width)
      .attr('height', barH)
      .attr('fill', '#eff6ff')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 1.5)
      .attr('rx', 4);

    // Position ticks on Source bar
    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
      const tx = pct * width;
      g.append('line')
        .attr('x1', tx)
        .attr('x2', tx)
        .attr('y1', -4)
        .attr('y2', 0)
        .attr('stroke', '#93c5fd');
      g.append('text')
        .attr('x', tx)
        .attr('y', -8)
        .attr('text-anchor', pct === 0 ? 'start' : pct === 1 ? 'end' : 'middle')
        .attr('font-size', '8.5px')
        .attr('font-family', 'monospace')
        .attr('fill', '#64748b')
        .text(pct === 0 ? '0%' : pct === 1 ? '100%' : `${Math.round(pct * 100)}%`);
    });

    // === Target Bar (Bottom) ===
    g.append('rect')
      .attr('y', height - barH)
      .attr('width', width)
      .attr('height', barH)
      .attr('fill', '#fffbeb')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 1.5)
      .attr('rx', 4);

    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
      const tx = pct * width;
      g.append('line')
        .attr('x1', tx)
        .attr('x2', tx)
        .attr('y1', height)
        .attr('y2', height + 4)
        .attr('stroke', '#fcd34d');
      g.append('text')
        .attr('x', tx)
        .attr('y', height + 14)
        .attr('text-anchor', pct === 0 ? 'start' : pct === 1 ? 'end' : 'middle')
        .attr('font-size', '8.5px')
        .attr('font-family', 'monospace')
        .attr('fill', '#64748b')
        .text(pct === 0 ? '0%' : pct === 1 ? '100%' : `${Math.round(pct * 100)}%`);
    });

    g.append('text')
      .attr('x', width / 2)
      .attr('y', height + 32)
      .attr('text-anchor', 'middle')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('fill', '#d97706')
      .text(`${witnessBetaName} (${targetLength} tokens)`);

    // Filter down if massive dataset, keeping highest similarity + selectedMatch
    const displayMatches =
      matches.length > 350
        ? [...matches]
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, 350)
            .reverse()
        : [...matches].sort((a, b) => a.similarity - b.similarity);

    // Draw filled Sankey-style ribbons
    const ribbonG = g.append('g');

    const ribbonPath = (d: Match) => {
      const len = Math.max(1, d.length || 2);
      const x1a = xScaleA(d.sourcePosition);
      const x1b = Math.max(x1a + 2.5, xScaleA(Math.min(sourceLength, d.sourcePosition + len)));
      const x2a = xScaleB(d.targetPosition);
      const x2b = Math.max(x2a + 2.5, xScaleB(Math.min(targetLength, d.targetPosition + len)));

      const yTop = barH;
      const yBot = height - barH;
      const midY = (yTop + yBot) / 2;

      return `M ${x1a} ${yTop}
              C ${x1a} ${midY}, ${x2a} ${midY}, ${x2a} ${yBot}
              L ${x2b} ${yBot}
              C ${x2b} ${midY}, ${x1b} ${midY}, ${x1b} ${yTop}
              Z`;
    };

    const getFill = (d: Match) => {
      if (isSameMatch(selectedMatch, d)) return '#c9302c';
      return colorMode === 'similarity' ? getSimilarityColor(d.similarity) : getTranspositionColor(d);
    };

    const ribbons = ribbonG
      .selectAll<SVGPathElement, Match>('path.ribbon')
      .data(displayMatches)
      .join('path')
      .attr('class', 'ribbon')
      .attr('d', ribbonPath)
      .attr('fill', getFill)
      .attr('fill-opacity', d => {
        if (selectedMatch) return isSameMatch(selectedMatch, d) ? 0.85 : 0.12;
        return 0.32;
      })
      .attr('stroke', d => (isSameMatch(selectedMatch, d) ? '#991b1b' : getFill(d)))
      .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 1.5 : 0.4))
      .attr('stroke-opacity', d => (selectedMatch ? (isSameMatch(selectedMatch, d) ? 1 : 0.15) : 0.45))
      .style('cursor', 'pointer')
      .style('transition', 'fill-opacity 120ms ease')
      .on('mouseenter', function (event, d) {
        ribbons.attr('fill-opacity', r => (r === d || isSameMatch(selectedMatch, r) ? 0.85 : 0.08));
        d3.select(this).raise().attr('stroke-width', 1.6).attr('stroke-opacity', 1);

        const normA = (d.sourcePosition / Math.max(1, sourceLength)) * 100;
        const normB = (d.targetPosition / Math.max(1, targetLength)) * 100;
        const shift = normB - normA;
        const shiftLabel =
          Math.abs(shift) < 5
            ? 'Linear correspondence'
            : shift > 0
            ? `Shifted +${shift.toFixed(0)}% later in Target`
            : `Shifted ${shift.toFixed(0)}% earlier in Target`;

        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          match: d,
          title: 'Alignment Flow',
          subtitle: shiftLabel,
        });
      })
      .on('mousemove', (event, d) => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', function (_event, d) {
        ribbons
          .attr('fill-opacity', r => {
            if (selectedMatch) return isSameMatch(selectedMatch, r) ? 0.85 : 0.12;
            return 0.32;
          })
          .attr('stroke-width', r => (isSameMatch(selectedMatch, r) ? 1.5 : 0.4))
          .attr('stroke-opacity', r => (selectedMatch ? (isSameMatch(selectedMatch, r) ? 1 : 0.15) : 0.45));
        setTooltip(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectMatch(d);
      });

    // Render colored segment markers on top and bottom bars for matches
    displayMatches.forEach(d => {
      const len = Math.max(1, d.length || 2);
      const x1 = xScaleA(d.sourcePosition);
      const w1 = Math.max(2, xScaleA(Math.min(sourceLength, d.sourcePosition + len)) - x1);
      const x2 = xScaleB(d.targetPosition);
      const w2 = Math.max(2, xScaleB(Math.min(targetLength, d.targetPosition + len)) - x2);
      const sel = isSameMatch(selectedMatch, d);
      const col = sel ? '#c9302c' : '#2563eb';
      const colB = sel ? '#c9302c' : '#d97706';

      g.append('rect')
        .attr('x', x1)
        .attr('y', 0)
        .attr('width', w1)
        .attr('height', barH)
        .attr('fill', col)
        .attr('opacity', sel ? 1 : 0.35)
        .attr('rx', 1)
        .style('pointer-events', 'none');

      g.append('rect')
        .attr('x', x2)
        .attr('y', height - barH)
        .attr('width', w2)
        .attr('height', barH)
        .attr('fill', colB)
        .attr('opacity', sel ? 1 : 0.35)
        .attr('rx', 1)
        .style('pointer-events', 'none');
    });

    // Bring selected ribbon to front
    ribbons.filter(d => isSameMatch(selectedMatch, d)).raise();
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, colorMode, dims]);

  return (
    <div className="w-full bg-white rounded-md overflow-hidden flex flex-col">
      {/* Mode & Legend bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-2 text-[10px]">
        <div className="flex items-center gap-1.5 bg-gray-100 p-0.5 rounded">
          <button
            onClick={() => setColorMode('similarity')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              colorMode === 'similarity' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Color: Similarity
          </button>
          <button
            onClick={() => setColorMode('transposition')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              colorMode === 'transposition' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Color: Transposition
          </button>
        </div>

        <div className="flex items-center gap-3 text-[9px] text-gray-500 font-mono">
          {colorMode === 'similarity' ? (
            <>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#1e3a8a]" /> 95%+</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#2563eb]" /> 85-94%</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#0d9488]" /> 70-84%</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#d97706]" /> &lt;70%</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#059669]" /> Parallel</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#2563eb]" /> Shifted</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2 rounded-sm bg-[#9333ea]" /> Transposed</span>
            </>
          )}
          {matches.length > 350 && (
            <span className="text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
              Top 350 / {matches.length}
            </span>
          )}
        </div>
      </div>

      <div ref={containerRef} className="w-full h-[270px] min-w-[300px] viz-canvas-bg rounded border border-gray-100" />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default AlignmentFlow;
