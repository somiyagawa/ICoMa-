import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import { CHROME, INK, SELECTION, WITNESS, addSwatchLabel, addText, clipWitness, styleSvgRoot } from './chartTheme';
import { ChartControlsRow, SegmentedControl } from './VizUI';
import { useTx } from '../services/uiLang';

interface DensityBin {
  idx: number;
  pct: number;
  densityA: number;
  densityB: number;
  bestA: Match | null;
  bestB: Match | null;
}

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
  const L = useTx();
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [binsCount, setBinsCount] = useState<number>(40);
  const dims = useChartSize(containerRef, 300);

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

  // Density per slice is O(bins × matches × length): compute it once per data change,
  // not on every selection click or resize.
  const binData = useMemo<DensityBin[]>(() => {
    if (sourceLength === 0 || targetLength === 0) return [];
    // Linear time: mark covered tokens (and the strongest match per token) once,
    // then sum per slice — O(matches × length + tokens), independent of the bin count.
    const perToken = (side: 'A' | 'B', total: number) => {
      const best = new Int32Array(total).fill(-1);
      matches.forEach((m, k) => {
        const start = side === 'A' ? m.sourcePosition : m.targetPosition;
        const len = Math.max(1, m.length || 1);
        for (let p = start; p < Math.min(total, start + len); p++)
          if (best[p] < 0 || matches[best[p]].similarity < m.similarity) best[p] = k;
      });
      return best;
    };
    const bestA = perToken('A', sourceLength);
    const bestB = perToken('B', targetLength);
    const slice = (best: Int32Array, total: number, idx: number) => {
      const start = Math.floor((idx / binsCount) * total);
      const end = Math.max(start + 1, Math.ceil(((idx + 1) / binsCount) * total));
      let covered = 0;
      let top = -1;
      for (let p = start; p < Math.min(total, end); p++) {
        const k = best[p];
        if (k < 0) continue;
        covered++;
        if (top < 0 || matches[k].similarity > matches[top].similarity) top = k;
      }
      return { density: Math.min(100, (covered / (end - start)) * 100), best: top >= 0 ? matches[top] : null };
    };
    return Array.from({ length: binsCount }, (_, idx): DensityBin => {
      const a = slice(bestA, sourceLength, idx);
      const b = slice(bestB, targetLength, idx);
      return { idx, pct: ((idx + 0.5) / binsCount) * 100, densityA: a.density, densityB: b.density, bestA: a.best, bestB: b.best };
    });
  }, [matches, sourceLength, targetLength, binsCount]);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 120 || binData.length === 0) return;
    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    // Witness keys get their own rows (top: α, bottom: β), ticks sit under the plot.
    const margin = { top: 24, right: 8, bottom: 40, left: 38 };
    const width = Math.max(160, dims.width - margin.left - margin.right);
    const height = Math.max(140, dims.height - margin.top - margin.bottom);
    const midY = height / 2;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', dims.width)
      .attr('height', dims.height)
      .style('display', 'block');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
    const yA = d3.scaleLinear().domain([0, 100]).range([midY - 1, 2]);
    const yB = d3.scaleLinear().domain([0, 100]).range([midY + 1, height - 2]);

    // Hairline guides at 50% and 100% on both sides, spine at 0
    [50, 100].forEach(v => {
      [yA(v), yB(v)].forEach(yy => g.append('line').attr('x1', 0).attr('x2', width).attr('y1', yy).attr('y2', yy).attr('stroke', CHROME.grid));
    });
    [
      { y: yA(100), t: '100%' },
      { y: yA(50), t: '50%' },
      { y: midY, t: '0' },
      { y: yB(50), t: '50%' },
      { y: yB(100), t: '100%' },
    ].forEach(l => addText(g, -6, l.y, l.t, { anchor: 'end', size: 10.5, weight: 500, color: INK.muted, baseline: 'middle' }));

    type Bin = (typeof binData)[number];
    const curve = d3.curveMonotoneX;
    const areaA = d3.area<Bin>().x(d => x(d.pct)).y0(midY).y1(d => yA(d.densityA)).curve(curve);
    const lineA = d3.line<Bin>().x(d => x(d.pct)).y(d => yA(d.densityA)).curve(curve);
    const areaB = d3.area<Bin>().x(d => x(d.pct)).y0(midY).y1(d => yB(d.densityB)).curve(curve);
    const lineB = d3.line<Bin>().x(d => x(d.pct)).y(d => yB(d.densityB)).curve(curve);

    // Pad the series to the plot edges so the shape starts at 0% and ends at 100%
    const padded: Bin[] = [{ ...binData[0], pct: 0 }, ...binData, { ...binData[binData.length - 1], pct: 100 }];

    g.append('path').datum(padded).attr('d', areaA).attr('fill', WITNESS.alpha).attr('fill-opacity', 0.14);
    g.append('path').datum(padded).attr('d', lineA).attr('fill', 'none').attr('stroke', WITNESS.alpha).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    g.append('path').datum(padded).attr('d', areaB).attr('fill', WITNESS.beta).attr('fill-opacity', 0.14);
    g.append('path').datum(padded).attr('d', lineB).attr('fill', 'none').attr('stroke', WITNESS.beta).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    g.append('line').attr('x1', 0).attr('x2', width).attr('y1', midY).attr('y2', midY).attr('stroke', CHROME.axis);

    // Selected match: where it sits in each witness
    if (selectedMatch) {
      const sx = x((selectedMatch.sourcePosition / sourceLength) * 100);
      const tx = x((selectedMatch.targetPosition / targetLength) * 100);
      g.append('line').attr('x1', sx).attr('x2', sx).attr('y1', 0).attr('y2', midY).attr('stroke', SELECTION.fill).attr('stroke-width', 1.5);
      g.append('line').attr('x1', tx).attr('x2', tx).attr('y1', midY).attr('y2', height).attr('stroke', SELECTION.fill).attr('stroke-width', 1.5);
      g.append('circle').attr('cx', sx).attr('cy', midY).attr('r', 3).attr('fill', SELECTION.fill);
      g.append('circle').attr('cx', tx).attr('cy', midY).attr('r', 3).attr('fill', SELECTION.fill);
    }

    // Position ticks (under the plot) and witness keys
    [0, 25, 50, 75, 100].forEach(p =>
      addText(g, x(p), height + 13, `${p}%`, { anchor: p === 0 ? 'start' : p === 100 ? 'end' : 'middle', size: 10.5, weight: 500, color: INK.muted })
    );
    addSwatchLabel(g, 0, -13, WITNESS.alpha, clipWitness(witnessAlphaName, width - 120), { suffix: L('viz.densUp'), size: 10 });
    addSwatchLabel(g, 0, height + 30, WITNESS.beta, clipWitness(witnessBetaName, width - 120), { suffix: L('viz.densDown'), size: 10 });

    // Hover readout + click-to-jump
    const hoverLine = g.append('line').attr('y1', 0).attr('y2', height).attr('stroke', INK.secondary).attr('stroke-width', 1).attr('opacity', 0.5).style('display', 'none').style('pointer-events', 'none');
    const binAt = (mx: number) => {
      const pct = Math.max(0, Math.min(99.9, x.invert(mx)));
      return { pct, b: binData[Math.min(binsCount - 1, Math.floor((pct / 100) * binsCount))] };
    };
    g.append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove', event => {
        const [mx] = d3.pointer(event);
        const { pct, b } = binAt(mx);
        hoverLine.attr('x1', mx).attr('x2', mx).style('display', null);
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: L('viz.around', { p: Math.round(pct) }),
          lines: [
            { label: witnessAlphaName, value: L('viz.reused', { p: b.densityA.toFixed(0) }), color: '#93c5fd' },
            { label: witnessBetaName, value: L('viz.reused', { p: b.densityB.toFixed(0) }), color: '#fcd34d' },
            ...(b.bestA || b.bestB ? [{ label: L('viz.click'), value: L('viz.selectStrongest'), color: '#cbd5e1' }] : []),
          ],
        });
      })
      .on('mouseleave', () => {
        hoverLine.style('display', 'none');
        setTooltip(null);
      })
      .on('click', event => {
        const [mx, my] = d3.pointer(event);
        const { b } = binAt(mx);
        const target = my < midY ? b.bestA || b.bestB : b.bestB || b.bestA;
        if (target) onSelectMatch(target);
      });
  }, [binData, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, binsCount, dims, L]);

  const linearityLabel =
    linearity === null
      ? L('viz.lin.na')
      : linearity > 0.75
      ? L('viz.lin.strong')
      : linearity > 0.3
      ? L('viz.lin.moderate')
      : linearity < -0.3
      ? L('viz.lin.inverted')
      : L('viz.lin.patchwork');

  return (
    <div className="w-full flex flex-col">
      <ChartControlsRow
        left={
          <span className="text-[0.75rem] text-slate-600 font-sans" title={L('viz.linearity.hint')}>
            {L('viz.linearity')} <span className="font-semibold text-slate-800 tabular-nums">r = {linearity !== null ? linearity.toFixed(2) : '—'}</span>
            <span className="text-slate-500"> · {linearityLabel}</span>
          </span>
        }
        right={
          <>
            <span>{L('viz.resolution')}</span>
            <SegmentedControl<string>
              ariaLabel={L('viz.slices')}
              value={String(binsCount)}
              onChange={v => setBinsCount(Number(v))}
              options={[20, 40, 80].map(n => ({ value: String(n), label: String(n) }))}
            />
          </>
        }
      />
      <div ref={containerRef} className="w-full" style={{ height: dims.height }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default ReuseDensityLandscape;
