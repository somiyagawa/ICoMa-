import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';

interface ReuseDensityLandscapeProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

const ReuseDensityLandscape: React.FC<ReuseDensityLandscapeProps> = ({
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
  const [binsCount, setBinsCount] = useState<number>(40);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 480, height: 260 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(230, el.clientHeight || 260);
      setDims(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute structural linearity (Pearson r between normalized source & target positions)
  const linearity = useMemo(() => {
    if (matches.length < 2 || sourceLength === 0 || targetLength === 0) return null;
    const xs = matches.map(m => m.sourcePosition / sourceLength);
    const ys = matches.map(m => m.targetPosition / targetLength);
    const mx = d3.mean(xs) || 0;
    const my = d3.mean(ys) || 0;
    let num = 0, denX = 0, denY = 0;
    for (let i = 0; i < xs.length; i++) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const denom = Math.sqrt(denX * denY);
    return denom > 0 ? num / denom : 0;
  }, [matches, sourceLength, targetLength]);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 120) return;
    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { top: 22, right: 20, bottom: 26, left: 42 };
    const width = Math.max(160, dims.width - margin.left - margin.right);
    const height = Math.max(160, dims.height - margin.top - margin.bottom);
    const midY = height / 2;

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', dims.width)
      .attr('height', dims.height)
      .style('display', 'block');

    const defs = svg.append('defs');
    const gradA = defs.append('linearGradient').attr('id', 'ridgeGradA').attr('x1', '0').attr('y1', '0').attr('x2', '0').attr('y2', '1');
    gradA.append('stop').attr('offset', '0%').attr('stop-color', '#1d4ed8').attr('stop-opacity', 0.85);
    gradA.append('stop').attr('offset', '100%').attr('stop-color', '#60a5fa').attr('stop-opacity', 0.15);

    const gradB = defs.append('linearGradient').attr('id', 'ridgeGradB').attr('x1', '0').attr('y1', '0').attr('x2', '0').attr('y2', '1');
    gradB.append('stop').attr('offset', '0%').attr('stop-color', '#fbbf24').attr('stop-opacity', 0.15);
    gradB.append('stop').attr('offset', '100%').attr('stop-color', '#d97706').attr('stop-opacity', 0.85);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Build per-bin density (0–100% token coverage per slice) + best match per bin
    const binData = Array.from({ length: binsCount }, (_, idx) => {
      const startPct = idx / binsCount;
      const endPct = (idx + 1) / binsCount;
      const aStart = Math.floor(startPct * sourceLength);
      const aEnd = Math.max(aStart + 1, Math.ceil(endPct * sourceLength));
      const bStart = Math.floor(startPct * targetLength);
      const bEnd = Math.max(bStart + 1, Math.ceil(endPct * targetLength));

      const covA = new Set<number>();
      const covB = new Set<number>();
      let bestA: Match | null = null;
      let bestB: Match | null = null;

      matches.forEach(m => {
        const len = Math.max(1, m.length || 1);
        const mAEnd = m.sourcePosition + len;
        if (mAEnd > aStart && m.sourcePosition < aEnd) {
          for (let p = Math.max(aStart, m.sourcePosition); p < Math.min(aEnd, mAEnd); p++) covA.add(p);
          if (!bestA || m.similarity > bestA.similarity) bestA = m;
        }
        const mBEnd = m.targetPosition + len;
        if (mBEnd > bStart && m.targetPosition < bEnd) {
          for (let p = Math.max(bStart, m.targetPosition); p < Math.min(bEnd, mBEnd); p++) covB.add(p);
          if (!bestB || m.similarity > bestB.similarity) bestB = m;
        }
      });

      return {
        idx,
        pct: ((idx + 0.5) / binsCount) * 100,
        densityA: Math.min(100, (covA.size / (aEnd - aStart)) * 100),
        densityB: Math.min(100, (covB.size / (bEnd - bStart)) * 100),
        bestA,
        bestB,
      };
    });

    const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
    const yA = d3.scaleLinear().domain([0, 100]).range([midY - 2, 4]);
    const yB = d3.scaleLinear().domain([0, 100]).range([midY + 2, height - 4]);

    // Subtle horizontal guide lines
    [50, 100].forEach(v => {
      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', yA(v)).attr('y2', yA(v)).attr('stroke', '#f1f5f9');
      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', yB(v)).attr('y2', yB(v)).attr('stroke', '#f1f5f9');
    });

    // Center spine
    g.append('line').attr('x1', 0).attr('x2', width).attr('y1', midY).attr('y2', midY).attr('stroke', '#cbd5e1').attr('stroke-width', 1.2);

    // Upper area (Source)
    const areaA = d3.area<typeof binData[0]>()
      .x(d => x(d.pct))
      .y0(midY - 1)
      .y1(d => yA(d.densityA))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(binData).attr('d', areaA).attr('fill', 'url(#ridgeGradA)');
    g.append('path')
      .datum(binData)
      .attr('d', d3.line<typeof binData[0]>().x(d => x(d.pct)).y(d => yA(d.densityA)).curve(d3.curveMonotoneX))
      .attr('fill', 'none')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 1.8);

    // Lower mirrored area (Target)
    const areaB = d3.area<typeof binData[0]>()
      .x(d => x(d.pct))
      .y0(midY + 1)
      .y1(d => yB(d.densityB))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(binData).attr('d', areaB).attr('fill', 'url(#ridgeGradB)');
    g.append('path')
      .datum(binData)
      .attr('d', d3.line<typeof binData[0]>().x(d => x(d.pct)).y(d => yB(d.densityB)).curve(d3.curveMonotoneX))
      .attr('fill', 'none')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 1.8);

    // Selected match markers
    if (selectedMatch) {
      const sx = x((selectedMatch.sourcePosition / sourceLength) * 100);
      const tx = x((selectedMatch.targetPosition / targetLength) * 100);
      g.append('line').attr('x1', sx).attr('x2', sx).attr('y1', 0).attr('y2', midY).attr('stroke', '#c9302c').attr('stroke-width', 2).attr('stroke-dasharray', '3,2');
      g.append('line').attr('x1', tx).attr('x2', tx).attr('y1', midY).attr('y2', height).attr('stroke', '#c9302c').attr('stroke-width', 2).attr('stroke-dasharray', '3,2');
    }

    // Y-axis labels
    g.append('text').attr('x', -6).attr('y', 10).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-family', 'monospace').attr('fill', '#2563eb').text('100%');
    g.append('text').attr('x', -6).attr('y', midY + 3).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-family', 'monospace').attr('fill', '#94a3b8').text('0%');
    g.append('text').attr('x', -6).attr('y', height - 4).attr('text-anchor', 'end').attr('font-size', '8.5px').attr('font-family', 'monospace').attr('fill', '#d97706').text('100%');

    // Top/bottom witness labels
    g.append('text').attr('x', 4).attr('y', -6).attr('font-size', '9.5px').attr('font-weight', '700').attr('fill', '#2563eb').text(`▲ ${witnessAlphaName} Density`);
    g.append('text').attr('x', 4).attr('y', height + 18).attr('font-size', '9.5px').attr('font-weight', '700').attr('fill', '#d97706').text(`▼ ${witnessBetaName} Density`);

    // X-axis percentage ticks
    [0, 25, 50, 75, 100].forEach(pct => {
      g.append('text')
        .attr('x', x(pct))
        .attr('y', -6)
        .attr('text-anchor', pct === 0 ? 'start' : pct === 100 ? 'end' : 'middle')
        .attr('font-size', '8px')
        .attr('font-family', 'monospace')
        .attr('fill', '#94a3b8')
        .text(pct === 0 ? '' : `${pct}%`);
    });

    // Interactive hover cursor & click overlay
    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .attr('stroke', '#334155')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none')
      .style('pointer-events', 'none');

    g.append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove', event => {
        const [mx] = d3.pointer(event);
        const pct = Math.max(0, Math.min(99.9, x.invert(mx)));
        const bIdx = Math.min(binsCount - 1, Math.floor((pct / 100) * binsCount));
        const b = binData[bIdx];
        hoverLine.attr('x1', mx).attr('x2', mx).style('display', null);
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: `Text Region ~${Math.round(pct)}%`,
          badge: {
            label: `Peak ${Math.max(b.densityA, b.densityB).toFixed(0)}%`,
            color: b.densityA >= b.densityB ? '#2563eb' : '#d97706',
          },
          lines: [
            { label: `${witnessAlphaName} Reuse`, value: `${b.densityA.toFixed(0)}%`, color: '#93c5fd' },
            { label: `${witnessBetaName} Reuse`, value: `${b.densityB.toFixed(0)}%`, color: '#fcd34d' },
            ...(b.bestA || b.bestB ? [{ label: 'Click region', value: 'Jump to peak match', color: '#e2e8f0' }] : []),
          ],
        });
      })
      .on('mouseleave', () => {
        hoverLine.style('display', 'none');
        setTooltip(null);
      })
      .on('click', event => {
        const [mx, my] = d3.pointer(event);
        const pct = Math.max(0, Math.min(99.9, x.invert(mx)));
        const bIdx = Math.min(binsCount - 1, Math.floor((pct / 100) * binsCount));
        const b = binData[bIdx];
        const target = my < midY ? (b.bestA || b.bestB) : (b.bestB || b.bestA);
        if (target) onSelectMatch(target);
      });
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, binsCount, dims]);

  const linearityLabel =
    linearity === null
      ? 'N/A'
      : linearity > 0.75
      ? 'Strong Linear Order'
      : linearity > 0.3
      ? 'Moderate Linear Order'
      : linearity < -0.3
      ? 'Inverted Order'
      : 'Reordered / Patchwork';

  return (
    <div className="w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[10px]">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-semibold border border-slate-200">
            Structural Linearity r = {linearity !== null ? linearity.toFixed(2) : '—'}
          </span>
          <span className="text-[10px] text-gray-500 font-medium">{linearityLabel}</span>
        </div>
        <div className="flex items-center gap-1 text-[9px] text-gray-500 font-mono">
          <span>Resolution:</span>
          {[20, 40, 80].map(n => (
            <button
              key={n}
              onClick={() => setBinsCount(n)}
              className={`px-1.5 py-0.5 rounded border ${
                binsCount === n ? 'bg-academic-blue text-white border-academic-blue' : 'bg-white text-gray-500 border-gray-200'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div ref={containerRef} className="w-full h-[250px] viz-canvas-bg rounded border border-gray-100" />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default ReuseDensityLandscape;
