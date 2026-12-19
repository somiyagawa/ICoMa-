import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import {
  CHROME,
  INK,
  SELECTION,
  TYPE,
  addText,
  clipWitness,
  drawSimilarityLegend,
  isSameMatch,
  similarityColor,
  styleAxis,
  styleSvgRoot,
} from './chartTheme';
import { ChartControlsRow, SegmentedControl } from './VizUI';
import { useTx } from '../services/uiLang';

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

const MAX_POINTS = 2000;

const CollationExplorer: React.FC<CollationExplorerProps> = ({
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
  const [mode, setMode] = useState<ExplorerMode>('quadrant');
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const dims = useChartSize(containerRef, 300);

  useEffect(() => {
    if (!containerRef.current || dims.width < 120) return;
    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    const margin = { top: 28, right: 12, bottom: 40, left: 46 };
    const width = Math.max(160, dims.width - margin.left - margin.right);
    const height = Math.max(150, dims.height - margin.top - margin.bottom);

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', dims.width)
      .attr('height', dims.height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    if (matches.length === 0) {
      addText(g, width / 2, height / 2, 'No matches to plot.', { anchor: 'middle', size: 11, color: INK.muted });
      return;
    }

    // Large results: plot the strongest MAX_POINTS (+ the selection) — beyond a few
    // thousand dots the scatter is saturated anyway and SVG becomes the bottleneck.
    let ordered = [...matches].sort((a, b) => a.similarity - b.similarity);
    if (ordered.length > MAX_POINTS) {
      ordered = ordered.slice(ordered.length - MAX_POINTS);
      if (selectedMatch && !ordered.some(d => isSameMatch(selectedMatch, d))) {
        const sel = matches.find(d => isSameMatch(selectedMatch, d));
        if (sel) ordered.push(sel);
      }
    }
    const rScale = d3.scaleSqrt().domain([1, d3.max(ordered, d => d.length || 4) || 10]).range([3, 8]);

    const drawAxes = (
      x: d3.ScaleLinear<number, number>,
      y: d3.ScaleLinear<number, number>,
      xFormat: (d: d3.NumberValue) => string,
      yFormat: (d: d3.NumberValue) => string,
      xTitle: string,
      yTitle: string
    ) => {
      // Hairline grid first, then axes on top
      g.append('g').selectAll('line').data(y.ticks(5)).join('line')
        .attr('x1', 0).attr('x2', width).attr('y1', d => y(d)).attr('y2', d => y(d)).attr('stroke', CHROME.grid);
      const xAxis = g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(6).tickSize(4).tickFormat(xFormat));
      const yAxis = g.append('g').call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(6).tickFormat(yFormat));
      styleAxis(xAxis);
      styleAxis(yAxis, { hideDomain: true });
      addText(g, width / 2, height + 32, xTitle, { anchor: 'middle', size: TYPE.label, color: INK.secondary });
      addText(g.append('g').attr('transform', `translate(${-36},${height / 2}) rotate(-90)`), 0, 0, yTitle, { anchor: 'middle', size: TYPE.label, color: INK.secondary });
    };

    const fillOf = (d: Match) => (isSameMatch(selectedMatch, d) ? SELECTION.fill : similarityColor(d.similarity));
    const restOpacity = (d: Match) => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.18 : 0.78);

    const bindPoints = (sel: d3.Selection<SVGCircleElement, Match, SVGGElement, unknown>, title: (d: Match) => Partial<TooltipState>) =>
      sel
        .attr('fill', fillOf)
        .attr('fill-opacity', restOpacity)
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? SELECTION.ring : CHROME.surface))
        .attr('stroke-width', 1.5)
        .style('cursor', 'pointer')
        .on('mouseenter', function (event, d) {
          d3.select(this).raise().attr('fill-opacity', 1).attr('stroke', INK.primary).attr('stroke-width', 1.5);
          setTooltip({ visible: true, x: event.clientX, y: event.clientY, match: d, ...title(d) });
        })
        .on('mousemove', event => setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null)))
        .on('mouseleave', function (_event, d) {
          d3.select(this)
            .attr('fill-opacity', restOpacity(d))
            .attr('stroke', isSameMatch(selectedMatch, d) ? SELECTION.ring : CHROME.surface);
          setTooltip(null);
        })
        .on('click', (event, d) => {
          event.stopPropagation();
          onSelectMatch(d);
        });

    if (mode === 'quadrant') {
      // X: passage length in characters (finer than the token window), Y: similarity
      const maxLen = Math.max(20, d3.max(ordered, d => d.sourcePhrase.length) || 40);
      const midSim = 85;
      // Keep the 85% split inside the plot even for exact-only results
      const minSim = Math.min(midSim - 5, Math.max(0, Math.floor(((d3.min(ordered, d => d.similarity) ?? 50) - 5) / 10) * 10));
      const x = d3.scaleLinear().domain([0, maxLen * 1.06]).range([0, width]);
      const y = d3.scaleLinear().domain([minSim, 104]).range([height, 0]);
      const midLen = d3.median(ordered, d => d.sourcePhrase.length) || maxLen / 2;

      // Quadrant field: the "verbatim quotation" corner gets a faint wash
      g.append('rect').attr('x', x(midLen)).attr('y', 0).attr('width', Math.max(0, width - x(midLen))).attr('height', Math.max(0, y(midSim))).attr('fill', '#f3f7fb');
      drawAxes(x, y, d => String(d), d => `${d}%`, L('viz.ex.xLen'), L('viz.similarity'));
      g.append('line').attr('x1', x(midLen)).attr('x2', x(midLen)).attr('y1', 0).attr('y2', height).attr('stroke', CHROME.axis);
      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', y(midSim)).attr('y2', y(midSim)).attr('stroke', CHROME.axis);

      // Quadrant names: top pair in the margin (exact matches crowd the top edge)
      const q = { size: TYPE.annotation, weight: 600, color: INK.secondary };
      addText(g, 0, -10, L('viz.ex.q1'), q);
      addText(g, width, -10, L('viz.ex.q2'), { ...q, anchor: 'end' });
      addText(g, 6, height - 7, L('viz.ex.q3'), { ...q, color: INK.muted });
      addText(g, width - 6, height - 7, L('viz.ex.q4'), { ...q, anchor: 'end', color: INK.muted });

      bindPoints(
        g.append('g').selectAll<SVGCircleElement, Match>('circle.pt').data(ordered).join('circle')
          .attr('class', 'pt')
          .attr('cx', d => x(d.sourcePhrase.length))
          .attr('cy', d => y(d.similarity))
          .attr('r', d => rScale(d.length || 4) + (isSameMatch(selectedMatch, d) ? 2 : 0)),
        () => ({ title: L('viz.ex.quadrant') })
      );
    } else {
      // Drift: X = position in α (%), Y = position in β minus position in α (percentage points)
      const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
      const y = d3.scaleLinear().domain([-100, 100]).range([height, 0]);
      const sPct = (d: Match) => (d.sourcePosition / Math.max(1, sourceLength)) * 100;
      const tPct = (d: Match) => (d.targetPosition / Math.max(1, targetLength)) * 100;

      g.append('rect').attr('x', 0).attr('y', y(10)).attr('width', width).attr('height', y(-10) - y(10)).attr('fill', '#f3f7fb');
      drawAxes(x, y, d => `${d}%`, d => `${Number(d) > 0 ? '+' : ''}${d}`, L('viz.ex.xPos', { w: clipWitness(witnessAlphaName, width - 80) }), L('viz.ex.yShift'));
      g.append('line').attr('x1', 0).attr('x2', width).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', CHROME.reference);

      const q = { size: TYPE.annotation, weight: 600, color: INK.secondary };
      addText(g, 6, 12, L('viz.ex.later'), q);
      addText(g, 6, height - 7, L('viz.ex.earlier'), q);
      addText(g, width - 6, y(0) - 5, L('viz.ex.linear'), { anchor: 'end', size: 10.5, color: INK.muted });
      drawSimilarityLegend(g, width, -16, { anchor: 'end', width: 84 });

      g.append('g').selectAll<SVGLineElement, Match>('line.stem').data(ordered).join('line')
        .attr('class', 'stem')
        .attr('x1', d => x(sPct(d))).attr('x2', d => x(sPct(d)))
        .attr('y1', y(0)).attr('y2', d => y(tPct(d) - sPct(d)))
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? SELECTION.fill : CHROME.axis))
        .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 1.5 : 1))
        .attr('opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.25 : 0.7))
        .style('pointer-events', 'none');

      bindPoints(
        g.append('g').selectAll<SVGCircleElement, Match>('circle.drift-pt').data(ordered).join('circle')
          .attr('class', 'drift-pt')
          .attr('cx', d => x(sPct(d)))
          .attr('cy', d => y(tPct(d) - sPct(d)))
          .attr('r', d => rScale(d.length || 4) + (isSameMatch(selectedMatch, d) ? 2 : 0)),
        d => {
          const shift = tPct(d) - sPct(d);
          return {
            title: L('viz.ex.drift'),
            subtitle: L('viz.ex.shift', { s: `${shift >= 0 ? '+' : ''}${shift.toFixed(1)}`, a: sPct(d).toFixed(0), b: tPct(d).toFixed(0) }),
          };
        }
      );
    }

    g.selectAll<SVGCircleElement, Match>('circle').filter(d => !!d && isSameMatch(selectedMatch, d as Match)).raise();
  }, [matches, sourceLength, targetLength, selectedMatch, mode, witnessAlphaName, witnessBetaName, dims, L]);

  return (
    <div className="w-full flex flex-col">
      <ChartControlsRow
        left={
          <SegmentedControl<ExplorerMode>
            ariaLabel={L('viz.ex.view')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'quadrant', label: L('viz.ex.quadrant') },
              { value: 'drift', label: L('viz.ex.drift') },
            ]}
          />
        }
        right={
          <>
            {matches.length > MAX_POINTS && (
              <span className="tabular-nums">
                {L('viz.ex.strongestShown', { n: MAX_POINTS.toLocaleString(), m: matches.length.toLocaleString() })}
              </span>
            )}
            <span>{L('viz.ex.dot')}</span>
          </>
        }
      />
      <div ref={containerRef} className="w-full" style={{ height: dims.height }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default CollationExplorer;
