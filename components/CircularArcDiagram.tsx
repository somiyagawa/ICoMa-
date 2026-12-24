import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import {
  INK,
  SELECTION,
  WITNESS,
  addSwatchLabel,
  addText,
  clipWitness,
  drawSimilarityLegend,
  drawTranspositionLegend,
  isSameMatch,
  positionalShift,
  similarityColor,
  styleSvgRoot,
  transpositionColor,
} from './chartTheme';
import { ChartControlsRow, RangeControl, SegmentedControl } from './VizUI';
import { useTx } from '../services/uiLang';

interface CircularArcDiagramProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

type ColorMode = 'similarity' | 'transposition';

const MAX_CHORDS = 260;
const CHORD_OPACITY = 0.2;

const CircularArcDiagram: React.FC<CircularArcDiagramProps> = ({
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
  const [colorMode, setColorMode] = useState<ColorMode>('similarity');
  const [minSim, setMinSim] = useState<number>(0);
  const dims = useChartSize(containerRef, 380);

  const visibleCount = Math.min(MAX_CHORDS, matches.filter(m => m.similarity >= minSim).length);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 120) return;
    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    const width = dims.width;
    const height = dims.height;
    // Room for corner labels (top) and the legend (bottom) on narrow panels
    const outerR = Math.max(90, Math.min(width, height) / 2 - (width < height + 260 ? 50 : 34));
    const ringW = 6;
    const innerR = outerR - ringW;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', width)
      .attr('height', height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);

    // α on the left half, β on the right half; both read top → bottom.
    // D3 arc convention: angle 0 = 12 o'clock, clockwise positive.
    const gap = 0.14;
    const angleA = d3.scaleLinear().domain([0, sourceLength]).range([-gap, -(Math.PI - gap)]);
    const angleB = d3.scaleLinear().domain([0, targetLength]).range([gap, Math.PI - gap]);
    const polar = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];

    // ---- Witness rings ------------------------------------------------------
    const ring = d3.arc<any>().innerRadius(innerR).outerRadius(outerR).cornerRadius(ringW / 2);
    g.append('path').attr('d', ring({ startAngle: -(Math.PI - gap), endAngle: -gap }) || '').attr('fill', WITNESS.alpha);
    g.append('path').attr('d', ring({ startAngle: gap, endAngle: Math.PI - gap }) || '').attr('fill', WITNESS.beta);

    // ---- Reuse density (outer histogram ring) -------------------------------
    const bins = 36;
    const densityA = new Array(bins).fill(0);
    const densityB = new Array(bins).fill(0);
    const filtered = matches.filter(m => m.similarity >= minSim).sort((a, b) => a.similarity - b.similarity);
    filtered.forEach(m => {
      densityA[Math.min(bins - 1, Math.floor((m.sourcePosition / Math.max(1, sourceLength)) * bins))] += 1;
      densityB[Math.min(bins - 1, Math.floor((m.targetPosition / Math.max(1, targetLength)) * bins))] += 1;
    });
    const maxDens = Math.max(1, ...densityA, ...densityB);
    const densityG = g.append('g').style('pointer-events', 'none');
    const drawDensity = (dens: number[], scale: d3.ScaleLinear<number, number>, len: number, color: string) => {
      for (let i = 0; i < bins; i++) {
        if (dens[i] === 0) continue;
        const a0 = scale((i / bins) * len);
        const a1 = scale(((i + 1) / bins) * len);
        const h = 2 + (dens[i] / maxDens) * 12;
        const pad = 0.004; // hairline gap between bins
        densityG
          .append('path')
          .attr('d', d3.arc<any>().innerRadius(outerR + 3).outerRadius(outerR + 3 + h)({
            startAngle: Math.min(a0, a1) + pad,
            endAngle: Math.max(a0, a1) - pad,
          }) || '')
          .attr('fill', color)
          .attr('opacity', 0.45);
      }
    };
    drawDensity(densityA, angleA, sourceLength, WITNESS.alpha);
    drawDensity(densityB, angleB, targetLength, WITNESS.beta);

    // ---- Position ticks (quartiles) ------------------------------------------
    // Labels sit just outside the density ring; on the flanks they are anchored
    // away from the circle so they never overlap the density bars.
    const tickR = outerR + 21;
    [0, 0.25, 0.5, 0.75, 1].forEach(p => {
      [angleA(p * sourceLength), angleB(p * targetLength)].forEach(a => {
        const [lx, ly] = polar(tickR, a);
        const side = Math.sin(a);
        const anchor = Math.abs(side) < 0.5 ? 'middle' : side > 0 ? 'start' : 'end';
        addText(g, lx, ly, `${Math.round(p * 100)}%`, { anchor, size: 10.5, weight: 500, color: INK.muted, baseline: 'middle' });
      });
    });

    // ---- Corner keys + legend (inside the SVG so exported figures keep them) -
    const keyRoom = width / 2 - 70;
    addSwatchLabel(svg, 6, 12, WITNESS.alpha, clipWitness(witnessAlphaName, keyRoom - 60), { suffix: L('viz.nTok', { n: sourceLength }) });
    addSwatchLabel(svg, width - 6, 12, WITNESS.beta, clipWitness(witnessBetaName, keyRoom - 60), { anchor: 'end', suffix: L('viz.nTok', { n: targetLength }) });
    if (colorMode === 'similarity') drawSimilarityLegend(svg, 6, height - 18);
    else drawTranspositionLegend(svg, 6, height - 12);

    // ---- Chords ----------------------------------------------------------------
    const displayMatches = filtered.length > MAX_CHORDS ? filtered.slice(filtered.length - MAX_CHORDS) : filtered.slice();
    if (selectedMatch && !displayMatches.some(d => isSameMatch(selectedMatch, d))) {
      const sel = matches.find(d => isSameMatch(selectedMatch, d));
      if (sel) displayMatches.push(sel); // never drop the cross-panel selection
    }

    const baseFill = (d: Match) =>
      colorMode === 'similarity'
        ? similarityColor(d.similarity)
        : transpositionColor(positionalShift(d.sourcePosition, d.targetPosition, sourceLength, targetLength));
    const fillOf = (d: Match) => (isSameMatch(selectedMatch, d) ? SELECTION.fill : baseFill(d));
    const restingOpacity = (d: Match) => (selectedMatch ? (isSameMatch(selectedMatch, d) ? 0.9 : 0.05) : CHORD_OPACITY);

    const chordR = innerR - 2;
    const chords = g
      .append('g')
      .selectAll<SVGPathElement, Match>('path.chord')
      .data(displayMatches)
      .join('path')
      .attr('class', 'chord')
      .attr('d', d => {
        const len = Math.max(1, d.length || 2);
        const a1 = angleA(d.sourcePosition);
        const a2r = angleA(Math.min(sourceLength, d.sourcePosition + len));
        const b1 = angleB(d.targetPosition);
        const b2r = angleB(Math.min(targetLength, d.targetPosition + (d.targetLength || len)));
        const a2 = Math.abs(a2r - a1) < 0.012 ? a1 - 0.012 : a2r;
        const b2 = Math.abs(b2r - b1) < 0.012 ? b1 + 0.012 : b2r;
        const [sx1, sy1] = polar(chordR, a1);
        const [sx2, sy2] = polar(chordR, a2);
        const [tx1, ty1] = polar(chordR, b1);
        const [tx2, ty2] = polar(chordR, b2);
        // Follow the ring between the two edges of each end, then curve through the centre
        return `M${sx1},${sy1}Q0,0 ${tx1},${ty1}A${chordR},${chordR} 0 0 1 ${tx2},${ty2}Q0,0 ${sx2},${sy2}A${chordR},${chordR} 0 0 1 ${sx1},${sy1}Z`;
      })
      .attr('fill', fillOf)
      .attr('fill-opacity', restingOpacity)
      .attr('stroke', d => (isSameMatch(selectedMatch, d) ? SELECTION.ring : 'none'))
      .attr('stroke-width', 1)
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d) {
        chords.attr('fill-opacity', r => (r === d ? 0.85 : isSameMatch(selectedMatch, r) ? 0.6 : 0.04));
        d3.select(this).raise();
        // the same wording as the alignment flow's (“Appears 12% later in β”), in the interface language
        const shift = (d.targetPosition / Math.max(1, targetLength) - d.sourcePosition / Math.max(1, sourceLength)) * 100;
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          match: d,
          title: L('viz.tip.match'),
          subtitle:
            Math.abs(shift) < 5
              ? L('viz.linear')
              : shift > 0
              ? L('viz.later', { p: shift.toFixed(0), w: witnessBetaName })
              : L('viz.earlier', { p: Math.abs(shift).toFixed(0), w: witnessBetaName }),
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        chords.attr('fill-opacity', restingOpacity);
        chords.filter(r => isSameMatch(selectedMatch, r)).raise();
        setTooltip(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectMatch(d);
      });

    chords.filter(d => isSameMatch(selectedMatch, d)).raise();

    // ---- Centre count ----------------------------------------------------------
    const centre = g.append('g').style('pointer-events', 'none');
    centre.append('circle').attr('r', 23).attr('fill', 'rgba(255,255,255,0.92)');
    addText(centre, 0, -1, String(displayMatches.length), { anchor: 'middle', size: 15, weight: 600, color: INK.primary });
    addText(centre, 0, 11, L('viz.chords'), { anchor: 'middle', size: 10, weight: 500, color: INK.muted });
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, colorMode, minSim, dims, L]);

  return (
    <div className="w-full flex flex-col" data-testid="circos">
      <ChartControlsRow
        left={
          <SegmentedControl<ColorMode>
            ariaLabel={L('viz.colourChords')}
            value={colorMode}
            onChange={setColorMode}
            options={[
              { value: 'similarity', label: L('viz.similarity') },
              { value: 'transposition', label: L('viz.transposition') },
            ]}
          />
        }
        right={<RangeControl label={L('viz.minSim')} value={minSim} min={0} max={95} step={5} format={v => `${v}%`} onChange={setMinSim} />}
      />
      <div ref={containerRef} className="w-full" style={{ height: dims.height }} />
      <div className="mt-1 text-[0.75rem] text-slate-500 font-sans tabular-nums">
        {visibleCount < matches.length ? L('viz.nOfMShown', { n: visibleCount, m: matches.length }) : L('viz.nMatches', { n: matches.length })} · {L('viz.outerRing')}
      </div>
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default CircularArcDiagram;
