import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import {
  CHROME,
  INK,
  SELECTION,
  WITNESS,
  addSwatchLabel,
  addText,
  clipWitness,
  drawSimilarityLegend,
  drawTranspositionLegend,
  estTextW,
  isSameMatch,
  positionalShift,
  similarityColor,
  styleSvgRoot,
  transpositionColor,
} from './chartTheme';
import { ChartControlsRow, SegmentedControl } from './VizUI';
import { useTx } from '../services/uiLang';
import { useRefs } from '../services/workspace';
import { placeScale, placeTicks, type PlaceLevel, type PlaceTickSet } from '../services/placeTicks';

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

const MAX_RIBBONS = 350;
const RIBBON_OPACITY = 0.22;

const AlignmentFlow: React.FC<AlignmentFlowProps> = ({
  matches,
  sourceLength,
  targetLength,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const L = useTx();
  const { refA, refB } = useRefs();
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>('similarity');
  const dims = useChartSize(containerRef, 280);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 100) return;

    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    const W = dims.width;
    const H = dims.height;
    const padX = 2;
    const width = Math.max(200, W - padX * 2);
    const barH = 8;
    const yTopBar = 40;
    const yBotBar = H - 40 - barH;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', W)
      .attr('height', H)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${padX},0)`);

    const xA = d3.scaleLinear().domain([0, sourceLength]).range([0, width]);
    const xB = d3.scaleLinear().domain([0, targetLength]).range([0, width]);

    // ---- Each track marked by its witness's places (3.14.10) ------------------
    // Chapters (1, 2 … 16), else its verses or sections, else its lines; shares (0 %, 25 % …)
    // only for a witness without line breaks, as until 3.14.9 for every witness.
    const tickSize = 10.5;
    const need = (a: string, b: string) => (estTextW(a, tickSize) + estTextW(b, tickSize)) / 2 + 12;
    const scaleA = placeScale(refA, sourceLength);
    const scaleB = placeScale(refB, targetLength);
    const ticksA = scaleA ? placeTicks(scaleA, 0, sourceLength, width, need) : null;
    const ticksB = scaleB ? placeTicks(scaleB, 0, targetLength, width, need) : null;
    const unitOf = (level: PlaceLevel) => L(level === 'chapter' ? 'viz.axis.chapters' : level === 'label' ? 'viz.axis.places' : 'viz.axis.lines');

    // ---- Witness keys (ink text + identity swatch) and legend ----------------
    // The key names what the marks count where it fits beside the legend (the tooltip always does).
    const legendW = colorMode === 'similarity' ? 170 : 250;
    const labelRoom = Math.max(120, width - legendW - 24);
    const keySuffix = (n: number, t: PlaceTickSet | null, room: number, name: string) => {
      const plain = L('viz.nTokens', { n });
      if (!t) return plain;
      const full = `${plain} · ${L('viz.ticksBy', { u: unitOf(t.level) })}`;
      return estTextW(`${name}  ${full}`, 11.5) + 20 <= room ? full : plain;
    };
    const nameA = clipWitness(witnessAlphaName, labelRoom - 80);
    const nameB = clipWitness(witnessBetaName, width - 100);
    addSwatchLabel(g, 0, 10, WITNESS.alpha, nameA, { suffix: keySuffix(sourceLength, ticksA, labelRoom, nameA) }).attr('data-testid', 'flow-key-alpha');
    addSwatchLabel(g, 0, H - 9, WITNESS.beta, nameB, { suffix: keySuffix(targetLength, ticksB, width, nameB) }).attr('data-testid', 'flow-key-beta');

    if (colorMode === 'similarity') drawSimilarityLegend(g, width, 4, { anchor: 'end' });
    else drawTranspositionLegend(g, width, 10, { anchor: 'end' });

    // ---- Tracks + ticks ------------------------------------------------------
    const percent = [0, 0.25, 0.5, 0.75, 1];
    const drawTrack = (y: number, labelY: number, side: 'alpha' | 'beta', ticks: PlaceTickSet | null, x: d3.ScaleLinear<number, number>) => {
      g.append('rect').attr('x', 0).attr('y', y).attr('width', width).attr('height', barH).attr('rx', barH / 2).attr('fill', CHROME.track);
      const tg = g.append('g').attr('data-testid', `flow-ticks-${side}`).attr('data-level', ticks?.level ?? 'percent').style('pointer-events', 'none');
      if (!ticks) {
        percent.forEach(p =>
          addText(tg, p * width, labelY, `${Math.round(p * 100)}%`, {
            anchor: p === 0 ? 'start' : p === 1 ? 'end' : 'middle',
            size: tickSize,
            weight: 500,
            color: INK.muted,
          })
        );
        return;
      }
      const markY0 = side === 'alpha' ? y - 4 : y + barH;
      ticks.ticks.forEach(t => {
        const px = x(t.pos);
        const half = estTextW(t.text, tickSize) / 2;
        const anchor = px - half < 0 ? 'start' : px + half > width ? 'end' : 'middle';
        tg.append('line').attr('x1', px).attr('x2', px).attr('y1', markY0).attr('y2', markY0 + 4).attr('stroke', CHROME.axis).attr('stroke-width', 1);
        addText(tg, anchor === 'start' ? Math.max(0, px) : anchor === 'end' ? Math.min(width, px) : px, labelY, t.text, { anchor, size: tickSize, weight: 500, color: INK.muted })
          .attr('data-pos', t.pos)
          .attr('class', 'flow-tick');
      });
    };
    drawTrack(yTopBar, yTopBar - 7, 'alpha', ticksA, xA);
    drawTrack(yBotBar, yBotBar + barH + 14, 'beta', ticksB, xB);

    // ---- Matches (cap for very large results, never dropping the selection) ---
    const displayMatches =
      matches.length > MAX_RIBBONS
        ? [...matches].sort((a, b) => b.similarity - a.similarity).slice(0, MAX_RIBBONS).reverse()
        : [...matches].sort((a, b) => a.similarity - b.similarity);
    if (selectedMatch && !displayMatches.some(d => isSameMatch(selectedMatch, d))) {
      const sel = matches.find(d => isSameMatch(selectedMatch, d));
      if (sel) displayMatches.push(sel); // a selection made in another panel must stay visible here
    }

    const span = (d: Match) => {
      const len = Math.max(1, d.length || 2);
      const a0 = xA(d.sourcePosition);
      const a1 = Math.max(a0 + 2, xA(Math.min(sourceLength, d.sourcePosition + len)));
      const b0 = xB(d.targetPosition);
      const b1 = Math.max(b0 + 2, xB(Math.min(targetLength, d.targetPosition + (d.targetLength || len))));
      return { a0, a1, b0, b1 };
    };

    // Coverage marks on the tracks: overlapping marks darken where reuse is dense.
    const coverage = g.append('g').style('pointer-events', 'none');
    displayMatches.forEach(d => {
      const { a0, a1, b0, b1 } = span(d);
      coverage.append('rect').attr('x', a0).attr('y', yTopBar).attr('width', a1 - a0).attr('height', barH).attr('fill', WITNESS.alpha).attr('opacity', 0.32);
      coverage.append('rect').attr('x', b0).attr('y', yBotBar).attr('width', b1 - b0).attr('height', barH).attr('fill', WITNESS.beta).attr('opacity', 0.32);
    });

    const yTop = yTopBar + barH + 2;
    const yBot = yBotBar - 2;
    const midY = (yTop + yBot) / 2;
    const ribbonPath = (d: Match) => {
      const { a0, a1, b0, b1 } = span(d);
      return `M${a0},${yTop}C${a0},${midY} ${b0},${midY} ${b0},${yBot}L${b1},${yBot}C${b1},${midY} ${a1},${midY} ${a1},${yTop}Z`;
    };

    const baseFill = (d: Match) =>
      colorMode === 'similarity'
        ? similarityColor(d.similarity)
        : transpositionColor(positionalShift(d.sourcePosition, d.targetPosition, sourceLength, targetLength));
    const fillOf = (d: Match) => (isSameMatch(selectedMatch, d) ? SELECTION.fill : baseFill(d));
    const restingOpacity = (d: Match) => (selectedMatch ? (isSameMatch(selectedMatch, d) ? 0.9 : 0.07) : RIBBON_OPACITY);

    const ribbons = g
      .append('g')
      .selectAll<SVGPathElement, Match>('path.ribbon')
      .data(displayMatches)
      .join('path')
      .attr('class', 'ribbon')
      .attr('d', ribbonPath)
      .attr('fill', fillOf)
      .attr('fill-opacity', restingOpacity)
      .attr('stroke', d => (isSameMatch(selectedMatch, d) ? SELECTION.ring : 'none'))
      .attr('stroke-width', 1)
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d) {
        ribbons.attr('fill-opacity', r => (r === d ? 0.85 : isSameMatch(selectedMatch, r) ? 0.6 : 0.05));
        d3.select(this).raise();

        const shift =
          (d.targetPosition / Math.max(1, targetLength) - d.sourcePosition / Math.max(1, sourceLength)) * 100;
        const shiftLabel =
          Math.abs(shift) < 5
            ? L('viz.linear')
            : shift > 0
            ? L('viz.later', { p: shift.toFixed(0), w: witnessBetaName })
            : L('viz.earlier', { p: Math.abs(shift).toFixed(0), w: witnessBetaName });

        setTooltip({ visible: true, x: event.clientX, y: event.clientY, match: d, title: L('viz.alignment'), subtitle: shiftLabel });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        ribbons.attr('fill-opacity', restingOpacity);
        ribbons.filter(r => isSameMatch(selectedMatch, r)).raise();
        setTooltip(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectMatch(d);
      });

    // Selected span: emphasise on both tracks
    if (selectedMatch) {
      const sel = displayMatches.find(d => isSameMatch(selectedMatch, d));
      if (sel) {
        const { a0, a1, b0, b1 } = span(sel);
        g.append('rect').attr('x', a0).attr('y', yTopBar - 1).attr('width', a1 - a0).attr('height', barH + 2).attr('rx', 1.5).attr('fill', SELECTION.fill).style('pointer-events', 'none');
        g.append('rect').attr('x', b0).attr('y', yBotBar - 1).attr('width', b1 - b0).attr('height', barH + 2).attr('rx', 1.5).attr('fill', SELECTION.fill).style('pointer-events', 'none');
      }
    }

    ribbons.filter(d => isSameMatch(selectedMatch, d)).raise();
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, colorMode, dims, L, refA, refB]);

  return (
    <div className="w-full flex flex-col">
      <ChartControlsRow
        left={
          <SegmentedControl<ColorMode>
            ariaLabel={L('viz.colourRibbons')}
            value={colorMode}
            onChange={setColorMode}
            options={[
              { value: 'similarity', label: L('viz.similarity') },
              { value: 'transposition', label: L('viz.transposition') },
            ]}
          />
        }
        right={
          <>
            <span className="tabular-nums">
              {L('viz.nOfM', { n: Math.min(matches.length, MAX_RIBBONS), m: matches.length })}
            </span>
            <span className="text-slate-300">·</span>
            <span>{L('viz.clickRibbon')}</span>
          </>
        }
      />
      <div ref={containerRef} className="w-full min-w-[300px]" style={{ height: dims.height }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default AlignmentFlow;
