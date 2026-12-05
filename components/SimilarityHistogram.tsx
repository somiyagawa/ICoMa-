import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

interface SimilarityHistogramProps {
  matches: Match[];
  selectedMatch?: Match | null;
  onSelectMatch?: (match: Match | null) => void;
  threshold?: number;
}

const SimilarityHistogram: React.FC<SimilarityHistogramProps> = ({
  matches,
  selectedMatch,
  onSelectMatch,
  threshold,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 220 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(190, el.clientHeight || 220);
      setDims(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!containerRef.current || dims.width < 80) return;
    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { top: 22, right: 24, bottom: 36, left: 38 };
    const width = Math.max(120, dims.width - margin.left - margin.right);
    const height = Math.max(110, dims.height - margin.top - margin.bottom);

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .style('display', 'block')
      .on('click', () => onSelectMatch?.(null));

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const minScore = threshold !== undefined ? Math.max(0, Math.floor(threshold / 10) * 10 - 10) : 0;
    const x = d3.scaleLinear().domain([minScore, 100]).range([0, width]);

    const binCount = 20;
    const histogram = d3
      .bin<Match, number>()
      .value(d => d.similarity)
      .domain(x.domain() as [number, number])
      .thresholds(x.ticks(binCount));

    const bins = histogram(matches);
    const maxCount = d3.max(bins, d => d.length) || 1;
    const y = d3.scaleLinear().domain([0, maxCount * 1.12]).range([height, 0]);

    // Horizontal gridlines
    g.append('g')
      .selectAll('line')
      .data(y.ticks(4))
      .join('line')
      .attr('x1', 0)
      .attr('x2', width)
      .attr('y1', d => y(d))
      .attr('y2', d => y(d))
      .attr('stroke', '#f1f5f9')
      .attr('stroke-width', 1);

    // Axes
    const xAxis = g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(8).tickFormat(d => `${d}%`));
    xAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
    xAxis.selectAll('path, line').attr('stroke', '#cbd5e1');

    const yAxis = g.append('g').call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('d')));
    yAxis.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
    yAxis.selectAll('path, line').attr('stroke', '#cbd5e1');

    // X-axis label
    g.append('text')
      .attr('x', width / 2)
      .attr('y', height + 30)
      .attr('text-anchor', 'middle')
      .attr('fill', '#475569')
      .attr('font-size', '9.5px')
      .attr('font-weight', '600')
      .text('Similarity Score (%)');

    const selectedBinIndex = selectedMatch
      ? bins.findIndex(bin => bin.some(m => m === selectedMatch || (m.sourcePosition === selectedMatch.sourcePosition && m.targetPosition === selectedMatch.targetPosition)))
      : -1;

    // Bars
    g.selectAll('rect.hist-bar')
      .data(bins)
      .join('rect')
      .attr('class', 'hist-bar')
      .attr('x', d => x(d.x0 || 0) + 1)
      .attr('y', d => y(d.length))
      .attr('width', d => Math.max(1, x(d.x1 || 0) - x(d.x0 || 0) - 2))
      .attr('height', d => Math.max(0, height - y(d.length)))
      .attr('rx', 2)
      .attr('fill', (d, i) => {
        if (selectedBinIndex >= 0 && i === selectedBinIndex) return '#c9302c';
        if (selectedBinIndex >= 0) return '#cbd5e1';
        const mid = ((d.x0 || 0) + (d.x1 || 0)) / 2;
        return getSimilarityColor(mid);
      })
      .attr('opacity', (_d, i) => (selectedBinIndex >= 0 && i !== selectedBinIndex ? 0.45 : 0.85))
      .style('cursor', onSelectMatch ? 'pointer' : 'default')
      .on('mouseenter', function (event, d) {
        d3.select(this).attr('opacity', 1);
        const pct = matches.length > 0 ? ((d.length / matches.length) * 100).toFixed(1) : '0.0';
        const best = d.length > 0 ? d.reduce((a, b) => (a.similarity > b.similarity ? a : b)) : null;
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: `${(d.x0 || 0).toFixed(0)}% – ${(d.x1 || 0).toFixed(0)}% Similarity`,
          badge: { label: `${d.length} matches`, color: getSimilarityColor(((d.x0 || 0) + (d.x1 || 0)) / 2) },
          lines: [
            { label: 'Share of matches', value: `${pct}%` },
            ...(best ? [{ label: 'Top phrase', value: best.sourcePhrase.slice(0, 26) + (best.sourcePhrase.length > 26 ? '…' : ''), color: '#93c5fd' }] : []),
          ],
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', function (_event, d) {
        const i = bins.indexOf(d);
        d3.select(this).attr('opacity', selectedBinIndex >= 0 && i !== selectedBinIndex ? 0.45 : 0.85);
        setTooltip(null);
      })
      .on('click', (event, d) => {
        if (!onSelectMatch || d.length === 0) return;
        event.stopPropagation();
        const best = d.reduce((a, b) => (a.similarity > b.similarity ? a : b));
        onSelectMatch(best);
      });

    // Smooth trend / envelope curve over bin midpoints
    if (bins.length > 2 && matches.length > 0) {
      const lineGen = d3
        .line<d3.Bin<Match, number>>()
        .x(d => x(((d.x0 || 0) + (d.x1 || 0)) / 2))
        .y(d => y(d.length))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(bins)
        .attr('fill', 'none')
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 1.5)
        .attr('stroke-opacity', 0.35)
        .attr('d', lineGen)
        .style('pointer-events', 'none');
    }

    // Mean & Median reference lines
    if (matches.length > 0) {
      const scores = matches.map(m => m.similarity).sort((a, b) => a - b);
      const meanVal = d3.mean(scores) || 0;
      const medianVal = d3.median(scores) || 0;

      g.append('line')
        .attr('x1', x(meanVal))
        .attr('x2', x(meanVal))
        .attr('y1', 0)
        .attr('y2', height)
        .attr('stroke', '#0f766e')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '3,3');

      g.append('text')
        .attr('x', x(meanVal))
        .attr('y', -6)
        .attr('text-anchor', 'middle')
        .attr('font-size', '8.5px')
        .attr('font-weight', 'bold')
        .attr('fill', '#0f766e')
        .text(`μ ${meanVal.toFixed(1)}%`);

      if (Math.abs(x(medianVal) - x(meanVal)) > 36) {
        g.append('line')
          .attr('x1', x(medianVal))
          .attr('x2', x(medianVal))
          .attr('y1', 0)
          .attr('y2', height)
          .attr('stroke', '#7c3aed')
          .attr('stroke-width', 1.2)
          .attr('stroke-dasharray', '2,2');

        g.append('text')
          .attr('x', x(medianVal))
          .attr('y', -6)
          .attr('text-anchor', 'middle')
          .attr('font-size', '8.5px')
          .attr('font-weight', 'bold')
          .attr('fill', '#7c3aed')
          .text(`M ${medianVal.toFixed(1)}%`);
      }
    }

    // Selected match vertical line
    if (selectedMatch) {
      g.append('line')
        .attr('x1', x(selectedMatch.similarity))
        .attr('x2', x(selectedMatch.similarity))
        .attr('y1', 0)
        .attr('y2', height)
        .attr('stroke', '#c9302c')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '4,2');

      g.append('text')
        .attr('x', x(selectedMatch.similarity))
        .attr('y', 11)
        .attr('text-anchor', 'middle')
        .attr('font-size', '9px')
        .attr('fill', '#c9302c')
        .attr('font-weight', 'bold')
        .text(`★ ${selectedMatch.similarity.toFixed(1)}%`);
    }

    // Total n badge
    g.append('text')
      .attr('x', width)
      .attr('y', -6)
      .attr('text-anchor', 'end')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .attr('fill', '#64748b')
      .text(`n=${matches.length}`);
  }, [matches, selectedMatch, threshold, dims]);

  return (
    <div className="w-full overflow-hidden">
      <div ref={containerRef} className="w-full h-[220px] min-w-[260px]" />
      <ChartTooltip tooltip={tooltip} />
    </div>
  );
};

export default SimilarityHistogram;
