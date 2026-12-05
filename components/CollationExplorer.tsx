import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

interface CollationExplorerProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

type ExplorerMode = 'quadrant' | 'drift';

const CollationExplorer: React.FC<CollationExplorerProps> = ({
  matches,
  sourceLength,
  targetLength,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ExplorerMode>('quadrant');
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 460, height: 300 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(260, el.clientHeight || 300);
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

  useEffect(() => {
    if (!containerRef.current || dims.width < 120) return;
    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { top: 20, right: 24, bottom: 38, left: 48 };
    const width = Math.max(160, dims.width - margin.left - margin.right);
    const height = Math.max(160, dims.height - margin.top - margin.bottom);

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', dims.width)
      .attr('height', dims.height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    if (matches.length === 0) {
      g.append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('font-size', '11px')
        .attr('fill', '#94a3b8')
        .text('No matches to plot.');
      return;
    }

    const ordered = [...matches].sort((a, b) => a.similarity - b.similarity);

    if (mode === 'quadrant') {
      // X: Character length of sourcePhrase (more granular than token windowSize), Y: Similarity %
      const maxLen = Math.max(20, d3.max(ordered, d => d.sourcePhrase.length) || 40);
      const minSim = Math.max(0, Math.floor(((d3.min(ordered, d => d.similarity) || 50) - 5) / 10) * 10);
      const x = d3.scaleLinear().domain([0, maxLen * 1.08]).range([0, width]);
      const y = d3.scaleLinear().domain([minSim, 102]).range([height, 0]);
      const rScale = d3.scaleSqrt().domain([1, d3.max(ordered, d => d.length || 4) || 10]).range([4, 12]);

      // Quadrant split lines
      const midLen = d3.median(ordered, d => d.sourcePhrase.length) || maxLen / 2;
      const midSim = 85;

      // Subtle quadrant shading
      g.append('rect')
        .attr('x', x(midLen))
        .attr('y', 0)
        .attr('width', Math.max(0, width - x(midLen)))
        .attr('height', Math.max(0, y(midSim)))
        .attr('fill', '#eff6ff')
        .attr('opacity', 0.65);

      g.append('line').attr('x1', x(midLen)).attr('x2', x(midLen)).attr('y1', 0).attr('y2', height).attr('stroke', '#cbd5e1').attr('stroke-dasharray', '4,3');
      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', y(midSim)).attr('y2', y(midSim)).attr('stroke', '#cbd5e1').attr('stroke-dasharray', '4,3');

      // Quadrant labels
      g.append('text').attr('x', width - 4).attr('y', 12).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#1e40af').attr('opacity', 0.7).text('LONG VERBATIM QUOTES');
      g.append('text').attr('x', 4).attr('y', 12).attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#2563eb').attr('opacity', 0.65).text('SHORT EXACT FORMULAE');
      g.append('text').attr('x', width - 4).attr('y', height - 6).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#0f766e').attr('opacity', 0.65).text('LONG PARAPHRASES');
      g.append('text').attr('x', 4).attr('y', height - 6).attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#b45309').attr('opacity', 0.65).text('FAINT ECHOES');

      // Axes
      const xAxis = g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(6));
      const yAxis = g.append('g').call(d3.axisLeft(y).ticks(5).tickFormat(d => `${d}%`));
      xAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      yAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      xAxis.selectAll('path, line').attr('stroke', '#cbd5e1');
      yAxis.selectAll('path, line').attr('stroke', '#cbd5e1');

      g.append('text').attr('x', width / 2).attr('y', height + 30).attr('text-anchor', 'middle').attr('font-size', '9.5px').attr('font-weight', '600').attr('fill', '#475569').text('Passage Length (characters)');
      g.append('text').attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', -36).attr('text-anchor', 'middle').attr('font-size', '9.5px').attr('font-weight', '600').attr('fill', '#475569').text('Similarity (%)');

      g.selectAll<SVGCircleElement, Match>('circle.pt')
        .data(ordered)
        .join('circle')
        .attr('class', 'pt')
        .attr('cx', d => x(d.sourcePhrase.length))
        .attr('cy', d => y(d.similarity))
        .attr('r', d => (isSameMatch(selectedMatch, d) ? rScale(d.length || 4) + 3 : rScale(d.length || 4)))
        .attr('fill', d => (isSameMatch(selectedMatch, d) ? '#c9302c' : getSimilarityColor(d.similarity)))
        .attr('fill-opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.2 : 0.72))
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? '#7f1d1d' : '#ffffff'))
        .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 2 : 1))
        .style('cursor', 'pointer')
        .on('mouseenter', function (event, d) {
          d3.select(this).raise().attr('fill-opacity', 1).attr('stroke', '#0f172a').attr('stroke-width', 2);
          setTooltip({ visible: true, x: event.clientX, y: event.clientY, match: d, title: 'Length vs. Similarity' });
        })
        .on('mousemove', event => setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null)))
        .on('mouseleave', function (_event, d) {
          const sel = isSameMatch(selectedMatch, d);
          d3.select(this)
            .attr('fill-opacity', selectedMatch && !sel ? 0.2 : 0.72)
            .attr('stroke', sel ? '#7f1d1d' : '#ffffff')
            .attr('stroke-width', sel ? 2 : 1);
          setTooltip(null);
        })
        .on('click', (event, d) => {
          event.stopPropagation();
          onSelectMatch(d);
        });
    } else {
      // Drift Mode: X = Source Position (%), Y = Target% - Source%
      const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
      const y = d3.scaleLinear().domain([-100, 100]).range([height, 0]);

      // Zero-drift linear band (±10%)
      g.append('rect')
        .attr('x', 0)
        .attr('y', y(10))
        .attr('width', width)
        .attr('height', y(-10) - y(10))
        .attr('fill', '#ecfdf5')
        .attr('opacity', 0.8);

      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#059669').attr('stroke-width', 1.4).attr('stroke-dasharray', '4,3');

      g.append('text').attr('x', width - 4).attr('y', 12).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#7c3aed').attr('opacity', 0.75).text('▲ APPEARS LATER IN TARGET');
      g.append('text').attr('x', width - 4).attr('y', y(0) - 4).attr('text-anchor', 'end').attr('font-size', '8px').attr('font-weight', '700').attr('fill', '#059669').text('LINEAR (0% DRIFT)');
      g.append('text').attr('x', width - 4).attr('y', height - 6).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-weight', '700').attr('fill', '#c2410c').attr('opacity', 0.75).text('▼ APPEARS EARLIER IN TARGET');

      const xAxis = g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(6).tickFormat(d => `${d}%`));
      const yAxis = g.append('g').call(d3.axisLeft(y).ticks(5).tickFormat(d => `${Number(d) > 0 ? '+' : ''}${d}%`));
      xAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      yAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      xAxis.selectAll('path, line').attr('stroke', '#cbd5e1');
      yAxis.selectAll('path, line').attr('stroke', '#cbd5e1');

      g.append('text').attr('x', width / 2).attr('y', height + 30).attr('text-anchor', 'middle').attr('font-size', '9.5px').attr('font-weight', '600').attr('fill', '#2563eb').text(`${witnessAlphaName} Position (%)`);
      g.append('text').attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', -36).attr('text-anchor', 'middle').attr('font-size', '9.5px').attr('font-weight', '600').attr('fill', '#475569').text('Positional Shift (T% − S%)');

      // Vertical stems to zero line for selected or high-drift points
      g.selectAll<SVGLineElement, Match>('line.stem')
        .data(ordered)
        .join('line')
        .attr('class', 'stem')
        .attr('x1', d => x((d.sourcePosition / Math.max(1, sourceLength)) * 100))
        .attr('x2', d => x((d.sourcePosition / Math.max(1, sourceLength)) * 100))
        .attr('y1', y(0))
        .attr('y2', d => {
          const sPct = (d.sourcePosition / Math.max(1, sourceLength)) * 100;
          const tPct = (d.targetPosition / Math.max(1, targetLength)) * 100;
          return y(tPct - sPct);
        })
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? '#c9302c' : '#cbd5e1'))
        .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 1.8 : 0.7))
        .attr('opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.15 : 0.55));

      g.selectAll<SVGCircleElement, Match>('circle.drift-pt')
        .data(ordered)
        .join('circle')
        .attr('class', 'drift-pt')
        .attr('cx', d => x((d.sourcePosition / Math.max(1, sourceLength)) * 100))
        .attr('cy', d => {
          const sPct = (d.sourcePosition / Math.max(1, sourceLength)) * 100;
          const tPct = (d.targetPosition / Math.max(1, targetLength)) * 100;
          return y(tPct - sPct);
        })
        .attr('r', d => (isSameMatch(selectedMatch, d) ? 8 : Math.max(4, Math.min(9, (d.length || 3) * 0.9))))
        .attr('fill', d => (isSameMatch(selectedMatch, d) ? '#c9302c' : getSimilarityColor(d.similarity)))
        .attr('fill-opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.2 : 0.8))
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? '#7f1d1d' : '#ffffff'))
        .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 2 : 1))
        .style('cursor', 'pointer')
        .on('mouseenter', function (event, d) {
          d3.select(this).raise().attr('fill-opacity', 1).attr('stroke', '#0f172a').attr('stroke-width', 2);
          const sPct = (d.sourcePosition / Math.max(1, sourceLength)) * 100;
          const tPct = (d.targetPosition / Math.max(1, targetLength)) * 100;
          const shift = tPct - sPct;
          setTooltip({
            visible: true,
            x: event.clientX,
            y: event.clientY,
            match: d,
            title: 'Transposition Drift',
            subtitle: `Shift: ${shift >= 0 ? '+' : ''}${shift.toFixed(1)}% (S:${sPct.toFixed(0)}% → T:${tPct.toFixed(0)}%)`,
          });
        })
        .on('mousemove', event => setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null)))
        .on('mouseleave', function (_event, d) {
          const sel = isSameMatch(selectedMatch, d);
          d3.select(this)
            .attr('fill-opacity', selectedMatch && !sel ? 0.2 : 0.8)
            .attr('stroke', sel ? '#7f1d1d' : '#ffffff')
            .attr('stroke-width', sel ? 2 : 1);
          setTooltip(null);
        })
        .on('click', (event, d) => {
          event.stopPropagation();
          onSelectMatch(d);
        });
    }
  }, [matches, sourceLength, targetLength, selectedMatch, mode, witnessAlphaName, witnessBetaName, dims]);

  return (
    <div className="w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[10px]">
        <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded">
          <button
            onClick={() => setMode('quadrant')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              mode === 'quadrant' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500'
            }`}
          >
            Length vs. Similarity
          </button>
          <button
            onClick={() => setMode('drift')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              mode === 'drift' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500'
            }`}
          >
            Transposition Drift
          </button>
        </div>
        <span className="text-[9px] text-gray-400 font-mono">Bubble size = token length</span>
      </div>
      <div ref={containerRef} className="w-full h-[290px] viz-canvas-bg rounded border border-gray-100" />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default CollationExplorer;
