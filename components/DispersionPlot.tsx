import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import { CHROME, INK, SELECTION, WITNESS, addSwatchLabel, addText, clipText, drawSimilarityLegend, isSameMatch, similarityColor, styleSvgRoot } from './chartTheme';
import { useTx } from '../services/uiLang';

interface DispersionPlotProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

/** Above this many matches the tracks are aggregated per pixel column. */
const AGGREGATE_THRESHOLD = 1500;

/** One strip per match per witness track. */
type Strip = { m: Match; side: 'A' | 'B' };

/** How many tokens a match spans in one witness: `length` in α, `targetLength` in β
 *  (SIA's matches differ in length between the witnesses; until 3.13.4 β's strips and
 *  coverage were drawn with α's length). */
const spanOf = (m: Match, side: 'A' | 'B') => Math.max(1, (side === 'B' ? m.targetLength || m.length : m.length) || 1);

const DispersionPlot: React.FC<DispersionPlotProps> = ({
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
  const [hoveredMatch, setHoveredMatch] = useState<Match | null>(null);
  // Two fixed-height tracks: no point growing in fullscreen.
  const dims = useChartSize(containerRef, 164, { growInFullscreen: false });
  // Handles for the cheap hover pass (see the second effect below).
  const barsRef = useRef<d3.Selection<SVGRectElement, Strip, SVGGElement, unknown> | null>(null);
  const focusLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const layoutRef = useRef<{ width: number; y1: number; y2: number } | null>(null);

  // Exact token coverage for both witnesses (typed array, not a Set of numbers)
  const calcCoverage = (side: 'A' | 'B', totalLen: number) => {
    if (totalLen <= 0) return 0;
    const covered = new Uint8Array(totalLen);
    let count = 0;
    matches.forEach(m => {
      const start = side === 'A' ? m.sourcePosition : m.targetPosition;
      const len = spanOf(m, side);
      for (let i = start; i < Math.min(totalLen, start + len); i++)
        if (!covered[i]) {
          covered[i] = 1;
          count++;
        }
    });
    return (count / totalLen) * 100;
  };

  useEffect(() => {
    if (!containerRef.current || dims.width < 80 || sourceLength === 0 || targetLength === 0) return;
    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    // Left gutter holds the witness keys + coverage; tracks run to the right edge
    const longest = Math.max(witnessAlphaName.length, witnessBetaName.length);
    const gutter = dims.width < 640 ? 120 : Math.max(150, Math.min(280, 34 + longest * 6.3));
    const margin = { left: gutter, right: 4 };
    const width = Math.max(140, dims.width - margin.left - margin.right);
    const height = dims.height;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', dims.width)
      .attr('height', height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${margin.left},0)`);

    const barHeight = 22;
    const row1Y = 14;
    const row2Y = 74;

    const covA = calcCoverage('A', sourceLength);
    const covB = calcCoverage('B', targetLength);

    // Tracks
    [row1Y, row2Y].forEach(yy =>
      g.append('rect').attr('x', 0).attr('y', yy).attr('width', width).attr('height', barHeight).attr('rx', 3).attr('fill', CHROME.track)
    );

    // Keys in the gutter: name (ink) + coverage (muted)
    const keyW = gutter - 16;
    const key = (y: number, color: string, name: string, cov: number) => {
      addSwatchLabel(svg, 0, y + 6, color, clipText(name, keyW - 14), { size: 10.5 });
      addText(svg, 13, y + 20, L('viz.disp.covered', { p: cov.toFixed(1) }), { size: 10.5, weight: 500, color: INK.muted });
    };
    key(row1Y, WITNESS.alpha, witnessAlphaName, covA);
    key(row2Y, WITNESS.beta, witnessBetaName, covB);

    // Position ticks under the lower track + legend on the right
    [0, 25, 50, 75, 100].forEach(pct =>
      addText(g, (pct / 100) * width, row2Y + barHeight + 14, `${pct}%`, {
        anchor: pct === 0 ? 'start' : pct === 100 ? 'end' : 'middle',
        size: 10.5,
        weight: 500,
        color: INK.muted,
      })
    );
    drawSimilarityLegend(g, width, height - 19, { anchor: 'end' });

    // Connector layer for the selected / hovered match (filled by the hover effect)
    focusLayerRef.current = g.append('g').style('pointer-events', 'none');
    layoutRef.current = { width, y1: row1Y + barHeight, y2: row2Y };

    // ── Large results: aggregate per pixel column (≤ width rects per track instead of
    //    one rect per match); hover/click resolve the strongest match under the cursor.
    if (matches.length > AGGREGATE_THRESHOLD) {
      barsRef.current = null;
      const bestAt = (side: 'A' | 'B', total: number) => {
        const best = new Int32Array(total).fill(-1);
        matches.forEach((m, k) => {
          const start = side === 'A' ? m.sourcePosition : m.targetPosition;
          const len = spanOf(m, side);
          for (let i = start; i < Math.min(total, start + len); i++) if (best[i] < 0 || matches[best[i]].similarity < m.similarity) best[i] = k;
        });
        return best;
      };
      const tracks = [
        { side: 'A' as const, y: row1Y, total: sourceLength, best: bestAt('A', sourceLength) },
        { side: 'B' as const, y: row2Y, total: targetLength, best: bestAt('B', targetLength) },
      ];
      const cols = Math.max(1, Math.floor(width));
      tracks.forEach(tr => {
        const colSim = new Float32Array(cols).fill(-1);
        for (let i = 0; i < tr.total; i++) {
          const k = tr.best[i];
          if (k < 0) continue;
          const c = Math.min(cols - 1, Math.floor((i / tr.total) * cols));
          if (matches[k].similarity > colSim[c]) colSim[c] = matches[k].similarity;
        }
        const layer = g.append('g').style('pointer-events', 'none');
        for (let c = 0; c < cols; c++) {
          if (colSim[c] < 0) continue;
          layer.append('rect').attr('x', c).attr('y', tr.y + 1).attr('width', 1.25).attr('height', barHeight - 2).attr('fill', similarityColor(colSim[c])).attr('opacity', 0.85);
        }
        if (selectedMatch) {
          const start = tr.side === 'A' ? selectedMatch.sourcePosition : selectedMatch.targetPosition;
          const x0 = (start / tr.total) * width;
          const w = Math.max(3, (spanOf(selectedMatch, tr.side) / tr.total) * width);
          layer.append('rect').attr('x', Math.min(x0, width - w)).attr('y', tr.y).attr('width', w).attr('height', barHeight).attr('rx', 1.5).attr('fill', SELECTION.fill);
        }
        const matchNear = (event: MouseEvent) => {
          const [mx] = d3.pointer(event);
          const from = Math.max(0, Math.floor((mx / width) * tr.total));
          const to = Math.min(tr.total, Math.ceil(((mx + 1) / width) * tr.total) + 1);
          let bestK = -1;
          for (let i = from; i < to; i++) {
            const k = tr.best[i];
            if (k >= 0 && (bestK < 0 || matches[k].similarity > matches[bestK].similarity)) bestK = k;
          }
          return bestK >= 0 ? matches[bestK] : null;
        };
        g.append('rect')
          .attr('class', 'disp-bar')
          .attr('x', 0)
          .attr('y', tr.y)
          .attr('width', width)
          .attr('height', barHeight)
          .attr('fill', 'transparent')
          .style('cursor', 'pointer')
          .on('mousemove', event => {
            const m = matchNear(event);
            setHoveredMatch(m);
            setTooltip(m ? { visible: true, x: event.clientX, y: event.clientY, match: m, title: L('viz.disp.title') } : null);
          })
          .on('mouseleave', () => {
            setHoveredMatch(null);
            setTooltip(null);
          })
          .on('click', event => {
            event.stopPropagation();
            const m = matchNear(event);
            if (m) onSelectMatch(m);
          });
      });
      return;
    }

    // Render match strips (sorted ascending by similarity so strongest are on top).
    // Hovering no longer re-renders this effect: with thousands of matches every
    // mouseenter/mouseleave used to tear down and rebuild 2×N rects.
    const ordered = [...matches].sort((a, b) => a.similarity - b.similarity);
    const barsG = g.append('g');
    const track: Strip[] = ordered.flatMap(m => [
      { m, side: 'A' as const },
      { m, side: 'B' as const },
    ]);

    const bars = barsG
      .selectAll<SVGRectElement, Strip>('rect.disp-bar')
      .data(track)
      .join('rect')
      .attr('class', 'disp-bar')
      .attr('x', d => {
        const len = spanOf(d.m, d.side);
        const total = d.side === 'A' ? sourceLength : targetLength;
        const pos = d.side === 'A' ? d.m.sourcePosition : d.m.targetPosition;
        const w = Math.max(3, (len / total) * width);
        return Math.min((pos / total) * width, width - w); // keep min-width strips inside the track
      })
      .attr('y', d => (d.side === 'A' ? row1Y : row2Y) + 1)
      .attr('width', d => {
        const len = spanOf(d.m, d.side);
        const total = d.side === 'A' ? sourceLength : targetLength;
        return Math.max(3, (len / total) * width);
      })
      .attr('height', barHeight - 2)
      .attr('rx', 1.5)
      .attr('fill', d => (isSameMatch(selectedMatch, d.m) ? SELECTION.fill : similarityColor(d.m.similarity)))
      .style('cursor', 'pointer')
      .on('mouseenter', (event, d) => {
        setHoveredMatch(d.m);
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          match: d.m,
          title: L('viz.disp.title'),
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        setHoveredMatch(null);
        setTooltip(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectMatch(d.m);
      });

    barsRef.current = bars;
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, dims, L]);

  // Lightweight focus pass: opacity + connector curve for hovered/selected match.
  useEffect(() => {
    const bars = barsRef.current;
    const layer = focusLayerRef.current;
    const layout = layoutRef.current;
    if (!layer || !layout || sourceLength === 0 || targetLength === 0) return;

    const activeFocus = hoveredMatch || selectedMatch;
    bars?.attr('opacity', d => {
      const sel = isSameMatch(selectedMatch, d.m);
      const hov = isSameMatch(hoveredMatch, d.m);
      return sel || hov ? 1 : activeFocus ? 0.22 : 0.72;
    });

    layer.selectAll('*').remove();
    if (activeFocus) {
      const len = Math.max(1, activeFocus.length || 1);
      const cx1 = Math.min(layout.width, ((activeFocus.sourcePosition + len / 2) / sourceLength) * layout.width);
      const cx2 = Math.min(layout.width, ((activeFocus.targetPosition + (activeFocus.targetLength || len) / 2) / targetLength) * layout.width);
      const midY = (layout.y1 + layout.y2) / 2;
      layer
        .append('path')
        .attr('d', `M ${cx1} ${layout.y1} C ${cx1} ${midY}, ${cx2} ${midY}, ${cx2} ${layout.y2}`)
        .attr('fill', 'none')
        .attr('stroke', isSameMatch(selectedMatch, activeFocus) ? SELECTION.fill : INK.secondary)
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', hoveredMatch && !isSameMatch(selectedMatch, hoveredMatch) ? '3,2' : 'none');
    }
  }, [hoveredMatch, selectedMatch, matches, sourceLength, targetLength, dims, L]);

  return (
    <div className="w-full overflow-hidden">
      <div ref={containerRef} className="w-full min-w-[260px]" style={{ height: dims.height }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default DispersionPlot;
