import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import { CHROME, INK, SELECTION, TYPE, addText, isSameMatch, similarityColor, styleAxis, styleSvgRoot, topRoundedBar } from './chartTheme';
import { useTx } from '../services/uiLang';

interface SimilarityHistogramProps {
  matches: Match[];
  selectedMatch?: Match | null;
  onSelectMatch?: (match: Match | null) => void;
  threshold?: number;
  /** Title of the lower strip (localised by the caller). */
  survivalLabel?: string;
}

const SimilarityHistogram: React.FC<SimilarityHistogramProps> = ({
  matches,
  selectedMatch,
  onSelectMatch,
  threshold,
  survivalLabel = 'Matches kept at each threshold',
}) => {
  const L = useTx();
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const dims = useChartSize(containerRef, 414);

  useEffect(() => {
    if (!containerRef.current || dims.width < 80) return;
    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    const margin = { top: 30, right: 14, bottom: 38, left: 40 };
    const width = Math.max(120, dims.width - margin.left - margin.right);
    const plotH = Math.max(190, dims.height - margin.top - margin.bottom);
    // Two stacked plots on one x scale: the histogram, and below it the share of
    // matches that survive each threshold (no second y axis on the same plot).
    const survH = 58;
    const survGap = 34;
    const height = plotH - survH - survGap;
    const survTop = height + survGap;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', width + margin.left + margin.right)
      .attr('height', plotH + margin.top + margin.bottom)
      .style('display', 'block')
      .on('click', () => onSelectMatch?.(null));
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Lower bound: the lower of the current threshold and the lowest score present
    // (the slider can move after a run; matches below the domain must not vanish).
    const dataMin = matches.length > 0 ? d3.min(matches, m => m.similarity) ?? 100 : 100;
    const floorScore = Math.min(threshold ?? dataMin, dataMin);
    const minScore = Math.max(0, Math.min(90, Math.floor(floorScore / 10) * 10 - 10));
    const x = d3.scaleLinear().domain([minScore, 100]).range([0, width]);

    // Thresholds exclude the domain maximum, so 100% lands in the last real bin
    // instead of a zero-width [100, 100] bin.
    const histogram = d3
      .bin<Match, number>()
      .value(d => d.similarity)
      .domain(x.domain() as [number, number])
      .thresholds(x.ticks(20).filter(t => t > minScore && t < 100));
    const bins = histogram(matches);
    const maxCount = d3.max(bins, d => d.length) || 1;
    const y = d3.scaleLinear().domain([0, maxCount]).nice(4).range([height, 0]);

    // Region below the current threshold (only visible if the slider moved after the run)
    if (threshold !== undefined && threshold > minScore) {
      g.append('rect').attr('x', 0).attr('y', 0).attr('width', x(Math.min(100, threshold))).attr('height', height).attr('fill', CHROME.track);
      addText(g, x(Math.min(100, threshold)) - 4, height - 6, L('viz.hist.below'), { anchor: 'end', size: 10.5, color: INK.muted });
    }

    // Hairline grid + axes
    g.append('g').selectAll('line').data(y.ticks(4)).join('line')
      .attr('x1', 0).attr('x2', width).attr('y1', d => y(d)).attr('y2', d => y(d)).attr('stroke', CHROME.grid);
    const xTicks = Math.min(10, Math.floor(width / 55));
    const xAxis = g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(xTicks).tickSize(3).tickFormat(() => ''));
    const yAxis = g.append('g').call(d3.axisLeft(y).ticks(4).tickSize(0).tickPadding(6).tickFormat(d3.format('d')));
    styleAxis(xAxis);
    styleAxis(yAxis, { hideDomain: true });

    // ── Survival strip: share of matches with similarity ≥ x ──
    const sorted = matches.map(m => m.similarity).sort((a, b) => a - b);
    const n = sorted.length;
    const keptAt = (v: number) => n - d3.bisectLeft(sorted, v);
    const sy = d3.scaleLinear().domain([0, 1]).range([survTop + survH, survTop]);
    const sg = g.append('g').attr('class', 'hist-survival');
    addText(sg, 0, survTop - 9, survivalLabel, { size: 10.5, weight: 600, color: INK.secondary });
    sg.append('g').selectAll('line').data([0, 0.5, 1]).join('line')
      .attr('x1', 0).attr('x2', width).attr('y1', d => sy(d)).attr('y2', d => sy(d)).attr('stroke', CHROME.grid);
    const sAxis = sg.append('g').call(d3.axisLeft(sy).tickValues([0, 0.5, 1]).tickSize(0).tickPadding(6).tickFormat(d => `${Math.round(+d * 100)}%`));
    styleAxis(sAxis, { hideDomain: true });
    if (n > 0) {
      const [d0, d1] = x.domain();
      const steps = Math.max(40, Math.min(400, Math.round(width / 2)));
      const pts = d3.range(steps + 1).map(i => {
        const v = d0 + ((d1 - d0) * i) / steps;
        return [v, keptAt(v) / n] as [number, number];
      });
      sg.append('path')
        .datum(pts)
        .attr('d', d3.area<[number, number]>().x(d => x(d[0])).y0(sy(0)).y1(d => sy(d[1])).curve(d3.curveStepAfter))
        .attr('fill', similarityColor(70))
        .attr('opacity', 0.16);
      sg.append('path')
        .datum(pts)
        .attr('d', d3.line<[number, number]>().x(d => x(d[0])).y(d => sy(d[1])).curve(d3.curveStepAfter))
        .attr('fill', 'none')
        .attr('stroke', similarityColor(90))
        .attr('stroke-width', 2);
      const cross = sg.append('line').attr('y1', survTop).attr('y2', survTop + survH).attr('stroke', INK.secondary).attr('stroke-width', 1).style('display', 'none').style('pointer-events', 'none');
      const dot = sg.append('circle').attr('r', 4).attr('fill', similarityColor(90)).attr('stroke', CHROME.surface).attr('stroke-width', 2).style('display', 'none').style('pointer-events', 'none');
      sg.append('rect')
        .attr('class', 'hist-survival-hit')
        .attr('x', 0).attr('y', survTop - 4).attr('width', width).attr('height', survH + 8)
        .attr('fill', 'transparent')
        .on('mousemove', event => {
          const [mx] = d3.pointer(event);
          const v = Math.round(Math.max(d0, Math.min(d1, x.invert(mx))));
          const kept = keptAt(v);
          cross.attr('x1', x(v)).attr('x2', x(v)).style('display', null);
          dot.attr('cx', x(v)).attr('cy', sy(kept / n)).style('display', null);
          setTooltip({
            visible: true,
            x: event.clientX,
            y: event.clientY,
            title: L('viz.hist.atLeast', { v }),
            badge: { label: `${((kept / n) * 100).toFixed(1)}%`, color: similarityColor(Math.max(60, v)) },
            lines: [{ label: L('viz.hist.kept'), value: L('viz.hist.keptOf', { k: kept.toLocaleString(), n: n.toLocaleString() }) }],
          });
        })
        .on('mouseleave', () => {
          cross.style('display', 'none');
          dot.style('display', 'none');
          setTooltip(null);
        })
        .on('click', event => event.stopPropagation());
    }
    const bAxis = g.append('g').attr('transform', `translate(0,${survTop + survH})`).call(d3.axisBottom(x).ticks(xTicks).tickSize(4).tickFormat(d => `${d}%`));
    styleAxis(bAxis);
    addText(g, width / 2, survTop + survH + 32, L('viz.similarity'), { anchor: 'middle', size: TYPE.label, color: INK.secondary });
    addText(g, 0, -16, `n = ${matches.length}`, { size: TYPE.annotation, weight: 600, color: INK.secondary });

    const selectedBinIndex = selectedMatch
      ? bins.findIndex(bin => bin.some(m => isSameMatch(selectedMatch, m)))
      : -1;
    const binMid = (d: d3.Bin<Match, number>) => ((d.x0 ?? 0) + (d.x1 ?? 0)) / 2;
    const restOpacity = (i: number) => (selectedBinIndex >= 0 && i !== selectedBinIndex ? 0.35 : 1);

    // Bars: 2px surface gap, 4px rounded data-end, square baseline
    g.append('g')
      .selectAll<SVGPathElement, d3.Bin<Match, number>>('path.hist-bar')
      .data(bins)
      .join('path')
      .attr('class', 'hist-bar')
      .attr('d', d => {
        const x0 = x(d.x0 ?? 0) + 1;
        const w = Math.max(1, x(d.x1 ?? 0) - x(d.x0 ?? 0) - 2);
        return topRoundedBar(x0, y(d.length), w, height - y(d.length), 3);
      })
      .attr('fill', (d, i) => (i === selectedBinIndex ? SELECTION.fill : similarityColor(binMid(d))))
      .attr('opacity', (_d, i) => restOpacity(i))
      .style('cursor', onSelectMatch ? 'pointer' : 'default');

    // Full-height hit targets so short bars are easy to hover and click
    g.append('g')
      .selectAll<SVGRectElement, d3.Bin<Match, number>>('rect.hist-hit')
      .data(bins)
      .join('rect')
      .attr('class', 'hist-hit')
      .attr('x', d => x(d.x0 ?? 0))
      .attr('y', 0)
      .attr('width', d => Math.max(1, x(d.x1 ?? 0) - x(d.x0 ?? 0)))
      .attr('height', height)
      .attr('fill', 'transparent')
      .style('cursor', d => (onSelectMatch && d.length ? 'pointer' : 'default'))
      .on('mouseenter', (event, d) => {
        const i = bins.indexOf(d);
        g.selectAll<SVGPathElement, d3.Bin<Match, number>>('path.hist-bar').attr('opacity', (_b, j) => (j === i ? 1 : 0.35));
        const pct = matches.length > 0 ? ((d.length / matches.length) * 100).toFixed(1) : '0.0';
        const best = d.length > 0 ? d.reduce((a, b) => (a.similarity > b.similarity ? a : b)) : null;
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: L('viz.hist.simRange', { a: (d.x0 ?? 0).toFixed(0), b: (d.x1 ?? 0).toFixed(0) }),
          badge: { label: `${d.length}`, color: similarityColor(binMid(d)) },
          lines: [
            { label: L('viz.hist.share'), value: `${pct}%` },
            ...(best ? [{ label: L('viz.hist.strongest'), value: best.sourcePhrase.slice(0, 26) + (best.sourcePhrase.length > 26 ? '…' : ''), color: '#cbd5e1' }] : []),
          ],
        });
      })
      .on('mousemove', event => setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null)))
      .on('mouseleave', () => {
        g.selectAll<SVGPathElement, d3.Bin<Match, number>>('path.hist-bar').attr('opacity', (_b, j) => restOpacity(j));
        setTooltip(null);
      })
      .on('click', (event, d) => {
        if (!onSelectMatch || d.length === 0) return;
        event.stopPropagation();
        onSelectMatch(d.reduce((a, b) => (a.similarity > b.similarity ? a : b)));
      });

    // Mean & median: solid hairlines, labels above the plot (stacked when close)
    if (matches.length > 0) {
      const scores = matches.map(m => m.similarity);
      const meanVal = d3.mean(scores) || 0;
      const medianVal = d3.median(scores) || 0;
      const close = Math.abs(x(medianVal) - x(meanVal)) < 70;
      const refs = [
        { v: meanVal, label: L('viz.hist.mean', { v: meanVal.toFixed(1) }), dy: -4 },
        { v: medianVal, label: L('viz.hist.median', { v: medianVal.toFixed(1) }), dy: close ? -16 : -4 },
      ];
      refs.forEach(r => {
        const rx = x(r.v);
        g.append('line').attr('x1', rx).attr('x2', rx).attr('y1', r.dy + 2).attr('y2', height).attr('stroke', INK.secondary).attr('stroke-width', 1).attr('opacity', 0.7).style('pointer-events', 'none');
        const anchor = rx > width - 60 ? 'end' : rx < 60 ? 'start' : 'middle';
        addText(g, rx + (anchor === 'end' ? -3 : anchor === 'start' ? 3 : 0), r.dy, r.label, { anchor, size: 10.5, weight: 600, color: INK.secondary });
      });
    }

    if (selectedMatch) {
      const sx = x(selectedMatch.similarity);
      g.append('line').attr('x1', sx).attr('x2', sx).attr('y1', 0).attr('y2', height).attr('stroke', SELECTION.fill).attr('stroke-width', 1.5).style('pointer-events', 'none');
      g.append('line').attr('x1', sx).attr('x2', sx).attr('y1', survTop).attr('y2', survTop + survH).attr('stroke', SELECTION.fill).attr('stroke-width', 1.5).style('pointer-events', 'none');
    }
  }, [matches, selectedMatch, threshold, dims, survivalLabel, L]);

  return (
    <div className="w-full">
      <div ref={containerRef} className="w-full min-w-[260px]" style={{ height: dims.height }} />
      <ChartTooltip tooltip={tooltip} />
    </div>
  );
};

export default SimilarityHistogram;
