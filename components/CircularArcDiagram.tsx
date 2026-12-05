import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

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

const CircularArcDiagram: React.FC<CircularArcDiagramProps> = ({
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
  const [colorMode, setColorMode] = useState<ColorMode>('similarity');
  const [minSim, setMinSim] = useState<number>(0);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 420, height: 380 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(340, el.clientHeight || 380);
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

  const getTranspositionColor = (m: Match) => {
    const normA = m.sourcePosition / Math.max(1, sourceLength);
    const normB = m.targetPosition / Math.max(1, targetLength);
    const delta = Math.abs(normA - normB);
    if (delta < 0.12) return '#059669';
    if (delta < 0.3) return '#2563eb';
    return '#9333ea';
  };

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 120) return;
    d3.select(containerRef.current).selectAll('*').remove();

    const width = dims.width;
    const height = dims.height;
    const outerR = Math.max(90, Math.min(width, height) / 2 - 42);
    const innerR = outerR - 14;
    const densityR = outerR + 10;

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);

    // Left semicircle = Source (from -PI*0.92 to -PI*0.08, top-to-bottom left)
    // Right semicircle = Target (from +PI*0.08 to +PI*0.92, top-to-bottom right)
    // Using D3 arc angles where 0 is 12 o'clock, clockwise!
    const gap = 0.14; // radians gap at top & bottom
    const angleA = d3.scaleLinear().domain([0, sourceLength]).range([-gap, -(Math.PI - gap)]);
    const angleB = d3.scaleLinear().domain([0, targetLength]).range([gap, Math.PI - gap]);

    // Helper: polar to cartesian (D3 angle convention: 0 = 12 o'clock)
    const polar = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];

    // Base arcs
    const arcGen = d3.arc<any>().innerRadius(innerR).outerRadius(outerR).cornerRadius(4);

    g.append('path')
      .attr('d', arcGen({ startAngle: -(Math.PI - gap), endAngle: -gap }) || '')
      .attr('fill', '#eff6ff')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 1.5);

    g.append('path')
      .attr('d', arcGen({ startAngle: gap, endAngle: Math.PI - gap }) || '')
      .attr('fill', '#fffbeb')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 1.5);

    // Outer density heat ring (binned 24 segments per side)
    const bins = 24;
    const densityA = new Array(bins).fill(0);
    const densityB = new Array(bins).fill(0);
    const filtered = matches
      .filter(m => m.similarity >= minSim)
      .sort((a, b) => a.similarity - b.similarity);

    filtered.forEach(m => {
      const bA = Math.min(bins - 1, Math.floor((m.sourcePosition / Math.max(1, sourceLength)) * bins));
      const bB = Math.min(bins - 1, Math.floor((m.targetPosition / Math.max(1, targetLength)) * bins));
      densityA[bA] += 1;
      densityB[bB] += 1;
    });
    const maxDens = Math.max(1, ...densityA, ...densityB);

    const drawDensityRing = (dens: number[], scale: d3.ScaleLinear<number, number>, len: number, color: string) => {
      for (let i = 0; i < bins; i++) {
        if (dens[i] === 0) continue;
        const a0 = scale((i / bins) * len);
        const a1 = scale(((i + 1) / bins) * len);
        const barH = 3 + (dens[i] / maxDens) * 11;
        const dArc = d3.arc<any>()
          .innerRadius(outerR + 2)
          .outerRadius(outerR + 2 + barH);
        g.append('path')
          .attr('d', dArc({ startAngle: Math.min(a0, a1), endAngle: Math.max(a0, a1) }) || '')
          .attr('fill', color)
          .attr('opacity', 0.25 + (dens[i] / maxDens) * 0.65);
      }
    };

    drawDensityRing(densityA, angleA, sourceLength, '#2563eb');
    drawDensityRing(densityB, angleB, targetLength, '#d97706');

    // Radial percentage ticks
    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
      const aA = angleA(pct * sourceLength);
      const [x1A, y1A] = polar(outerR + 1, aA);
      const [x2A, y2A] = polar(outerR + 6, aA);
      const [lxA, lyA] = polar(densityR + 13, aA);
      g.append('line').attr('x1', x1A).attr('y1', y1A).attr('x2', x2A).attr('y2', y2A).attr('stroke', '#93c5fd');
      g.append('text')
        .attr('x', lxA)
        .attr('y', lyA + 3)
        .attr('text-anchor', 'middle')
        .attr('font-size', '8px')
        .attr('font-family', 'monospace')
        .attr('fill', '#64748b')
        .text(`${Math.round(pct * 100)}%`);

      const aB = angleB(pct * targetLength);
      const [x1B, y1B] = polar(outerR + 1, aB);
      const [x2B, y2B] = polar(outerR + 6, aB);
      const [lxB, lyB] = polar(densityR + 13, aB);
      g.append('line').attr('x1', x1B).attr('y1', y1B).attr('x2', x2B).attr('y2', y2B).attr('stroke', '#fcd34d');
      g.append('text')
        .attr('x', lxB)
        .attr('y', lyB + 3)
        .attr('text-anchor', 'middle')
        .attr('font-size', '8px')
        .attr('font-family', 'monospace')
        .attr('fill', '#64748b')
        .text(`${Math.round(pct * 100)}%`);
    });

    // Side labels
    const shortA = witnessAlphaName.length > 20 ? witnessAlphaName.slice(0, 18) + '…' : witnessAlphaName;
    const shortB = witnessBetaName.length > 20 ? witnessBetaName.slice(0, 18) + '…' : witnessBetaName;

    g.append('text')
      .attr('x', -outerR * 0.55)
      .attr('y', -outerR - 22)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .attr('fill', '#2563eb')
      .text(`◀ ${shortA}`);

    g.append('text')
      .attr('x', outerR * 0.55)
      .attr('y', -outerR - 22)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .attr('fill', '#d97706')
      .text(`${shortB} ▶`);

    // Cap chords for performance while keeping highest similarity
    const displayMatches = filtered.length > 260 ? filtered.slice(filtered.length - 260) : filtered;

    const getFill = (d: Match) => {
      if (isSameMatch(selectedMatch, d)) return '#c9302c';
      return colorMode === 'similarity' ? getSimilarityColor(d.similarity) : getTranspositionColor(d);
    };

    // Draw smooth quadratic bezier chords through center (0,0)
    const chordG = g.append('g');
    const chords = chordG
      .selectAll<SVGPathElement, Match>('path.chord')
      .data(displayMatches)
      .join('path')
      .attr('class', 'chord')
      .attr('d', d => {
        const len = Math.max(1, d.length || 2);
        const a1 = angleA(d.sourcePosition);
        const a2 = angleA(Math.min(sourceLength, d.sourcePosition + len));
        const b1 = angleB(d.targetPosition);
        const b2 = angleB(Math.min(targetLength, d.targetPosition + len));

        const [sx1, sy1] = polar(innerR, a1);
        const [sx2, sy2] = polar(innerR, Math.abs(a2 - a1) < 0.015 ? a1 - 0.015 : a2);
        const [tx1, ty1] = polar(innerR, b1);
        const [tx2, ty2] = polar(innerR, Math.abs(b2 - b1) < 0.015 ? b1 + 0.015 : b2);

        return `M ${sx1} ${sy1}
                Q 0 0 ${tx1} ${ty1}
                L ${tx2} ${ty2}
                Q 0 0 ${sx2} ${sy2}
                Z`;
      })
      .attr('fill', getFill)
      .attr('fill-opacity', d => {
        if (selectedMatch) return isSameMatch(selectedMatch, d) ? 0.88 : 0.07;
        return 0.32;
      })
      .attr('stroke', getFill)
      .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 1.5 : 0.4))
      .attr('stroke-opacity', d => (selectedMatch ? (isSameMatch(selectedMatch, d) ? 1 : 0.1) : 0.5))
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d) {
        chords.attr('fill-opacity', r => (r === d || isSameMatch(selectedMatch, r) ? 0.9 : 0.05));
        d3.select(this).raise().attr('stroke-width', 1.8).attr('stroke-opacity', 1);
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          match: d,
          title: 'Circos Intertextual Chord',
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        chords
          .attr('fill-opacity', r => (selectedMatch ? (isSameMatch(selectedMatch, r) ? 0.88 : 0.07) : 0.32))
          .attr('stroke-width', r => (isSameMatch(selectedMatch, r) ? 1.5 : 0.4))
          .attr('stroke-opacity', r => (selectedMatch ? (isSameMatch(selectedMatch, r) ? 1 : 0.1) : 0.5));
        setTooltip(null);
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectMatch(d);
      });

    chords.filter(d => isSameMatch(selectedMatch, d)).raise();

    // Center summary badge
    g.append('circle').attr('r', 24).attr('fill', 'rgba(255,255,255,0.88)').attr('stroke', '#e2e8f0');
    g.append('text')
      .attr('y', -2)
      .attr('text-anchor', 'middle')
      .attr('font-size', '12px')
      .attr('font-weight', '700')
      .attr('fill', '#2c3e50')
      .text(displayMatches.length);
    g.append('text')
      .attr('y', 10)
      .attr('text-anchor', 'middle')
      .attr('font-size', '7.5px')
      .attr('fill', '#64748b')
      .text('chords');
  }, [matches, sourceLength, targetLength, selectedMatch, witnessAlphaName, witnessBetaName, colorMode, minSim, dims]);

  return (
    <div className="w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[10px]">
        <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded">
          <button
            onClick={() => setColorMode('similarity')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              colorMode === 'similarity' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500'
            }`}
          >
            Similarity
          </button>
          <button
            onClick={() => setColorMode('transposition')}
            className={`px-2 py-0.5 rounded font-semibold transition-all ${
              colorMode === 'transposition' ? 'bg-white text-academic-blue shadow-sm' : 'text-gray-500'
            }`}
          >
            Transposition
          </button>
        </div>
        <label className="flex items-center gap-1.5 text-[9px] text-gray-500 font-mono">
          <span>Min Sim: {minSim}%</span>
          <input
            type="range"
            min={0}
            max={95}
            step={5}
            value={minSim}
            onChange={e => setMinSim(Number(e.target.value))}
            className="w-20 h-1.5 cursor-pointer"
          />
        </label>
      </div>
      <div ref={containerRef} className="w-full h-[360px] viz-canvas-bg rounded border border-gray-100" />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default CircularArcDiagram;
