import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

interface DispersionPlotProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

const DispersionPlot: React.FC<DispersionPlotProps> = ({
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
  const [hoveredMatch, setHoveredMatch] = useState<Match | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 140 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(132, el.clientHeight || 140);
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

  // Compute exact coverage for both witnesses
  const calcCoverage = (side: 'A' | 'B', totalLen: number) => {
    if (totalLen <= 0) return 0;
    const covered = new Set<number>();
    matches.forEach(m => {
      const start = side === 'A' ? m.sourcePosition : m.targetPosition;
      const len = Math.max(1, m.length || 1);
      for (let i = start; i < Math.min(totalLen, start + len); i++) covered.add(i);
    });
    return (covered.size / totalLen) * 100;
  };

  useEffect(() => {
    if (!containerRef.current || dims.width < 80 || sourceLength === 0 || targetLength === 0) return;
    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { left: 8, right: 8 };
    const width = Math.max(140, dims.width - margin.left - margin.right);
    const height = dims.height;

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', dims.width)
      .attr('height', height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${margin.left},0)`);

    const barHeight = 24;
    const row1Y = 22;
    const row2Y = 82;

    const covA = calcCoverage('A', sourceLength);
    const covB = calcCoverage('B', targetLength);

    // Track backgrounds
    g.append('rect')
      .attr('x', 0)
      .attr('y', row1Y)
      .attr('width', width)
      .attr('height', barHeight)
      .attr('fill', '#f8fafc')
      .attr('stroke', '#cbd5e1')
      .attr('rx', 3);

    g.append('rect')
      .attr('x', 0)
      .attr('y', row2Y)
      .attr('width', width)
      .attr('height', barHeight)
      .attr('fill', '#f8fafc')
      .attr('stroke', '#cbd5e1')
      .attr('rx', 3);

    // Track labels + coverage badges
    g.append('text')
      .attr('x', 0)
      .attr('y', row1Y - 6)
      .text(`${witnessAlphaName}`)
      .attr('font-size', '10px')
      .attr('fill', '#2563eb')
      .attr('font-weight', '700');

    g.append('text')
      .attr('x', width)
      .attr('y', row1Y - 6)
      .attr('text-anchor', 'end')
      .text(`Coverage: ${covA.toFixed(1)}%`)
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('fill', '#64748b');

    g.append('text')
      .attr('x', 0)
      .attr('y', row2Y - 6)
      .text(`${witnessBetaName}`)
      .attr('font-size', '10px')
      .attr('fill', '#d97706')
      .attr('font-weight', '700');

    g.append('text')
      .attr('x', width)
      .attr('y', row2Y - 6)
      .attr('text-anchor', 'end')
      .text(`Coverage: ${covB.toFixed(1)}%`)
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('fill', '#64748b');

    // Bottom percentage ticks
    [0, 25, 50, 75, 100].forEach(pct => {
      const tx = (pct / 100) * width;
      g.append('text')
        .attr('x', tx)
        .attr('y', row2Y + barHeight + 13)
        .attr('text-anchor', pct === 0 ? 'start' : pct === 100 ? 'end' : 'middle')
        .attr('font-size', '8.5px')
        .attr('font-family', 'monospace')
        .attr('fill', '#94a3b8')
        .text(`${pct}%`);
    });

    const activeFocus = hoveredMatch || selectedMatch;

    // Connecting curve between Source and Target for active/hovered match
    if (activeFocus) {
      const len = Math.max(1, activeFocus.length || 1);
      const cx1 = ((activeFocus.sourcePosition + len / 2) / sourceLength) * width;
      const cx2 = ((activeFocus.targetPosition + len / 2) / targetLength) * width;
      const y1 = row1Y + barHeight;
      const y2 = row2Y;
      const midY = (y1 + y2) / 2;

      g.append('path')
        .attr('d', `M ${cx1} ${y1} C ${cx1} ${midY}, ${cx2} ${midY}, ${cx2} ${y2}`)
        .attr('fill', 'none')
        .attr('stroke', isSameMatch(selectedMatch, activeFocus) ? '#c9302c' : '#2563eb')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', hoveredMatch && !isSameMatch(selectedMatch, hoveredMatch) ? '3,2' : 'none')
        .style('pointer-events', 'none');
    }

    // Render match strips (sorted ascending by similarity so strongest are on top)
    const ordered = [...matches].sort((a, b) => a.similarity - b.similarity);
    const barsG = g.append('g');

    ordered.forEach(match => {
      const len = Math.max(1, match.length || 1);
      const x1 = (match.sourcePosition / sourceLength) * width;
      const w1 = Math.max(3, (len / sourceLength) * width);

      const x2 = (match.targetPosition / targetLength) * width;
      const w2 = Math.max(3, (len / targetLength) * width);

      const sel = isSameMatch(selectedMatch, match);
      const hov = isSameMatch(hoveredMatch, match);
      const color = sel ? '#c9302c' : getSimilarityColor(match.similarity);
      const opacity = sel || hov ? 1 : activeFocus ? 0.22 : 0.72;

      const attachHandlers = (el: d3.Selection<SVGRectElement, unknown, null, undefined>) => {
        el.style('cursor', 'pointer')
          .on('mouseenter', event => {
            setHoveredMatch(match);
            setTooltip({
              visible: true,
              x: event.clientX,
              y: event.clientY,
              match,
              title: 'Witness Dispersion',
            });
          })
          .on('mousemove', event => {
            setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
          })
          .on('mouseleave', () => {
            setHoveredMatch(null);
            setTooltip(null);
          })
          .on('click', event => {
            event.stopPropagation();
            onSelectMatch(match);
          });
      };

      const r1 = barsG
        .append('rect')
        .attr('x', x1)
        .attr('y', row1Y + 1)
        .attr('width', w1)
        .attr('height', barHeight - 2)
        .attr('rx', 1.5)
        .attr('fill', color)
        .attr('opacity', opacity);
      attachHandlers(r1);

      const r2 = barsG
        .append('rect')
        .attr('x', x2)
        .attr('y', row2Y + 1)
        .attr('width', w2)
        .attr('height', barHeight - 2)
        .attr('rx', 1.5)
        .attr('fill', color)
        .attr('opacity', opacity);
      attachHandlers(r2);
    });
  }, [matches, sourceLength, targetLength, selectedMatch, hoveredMatch, witnessAlphaName, witnessBetaName, dims]);

  return (
    <div className="w-full overflow-hidden">
      <div ref={containerRef} className="w-full h-[140px] min-w-[260px]" />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default DispersionPlot;
