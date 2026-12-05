import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import { Language, t } from '../services/i18n';
import ChartToolbar from './ChartControls';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

interface HeatmapProps {
  matches: Match[];
  sourceLength: number;
  targetLength: number;
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  onHelpClick?: (topic: string) => void;
  lang?: Language;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

const HelpButton = ({ topic, onClick }: { topic: string; onClick: (topic: string) => void }) => (
  <button
    onClick={() => onClick(topic)}
    className="text-gray-400 hover:text-academic-blue transition-colors ml-1 focus:outline-none"
    title="Help"
  >
    <svg className="w-3.5 h-3.5 inline-block" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </button>
);

const Heatmap: React.FC<HeatmapProps> = ({
  matches,
  sourceLength,
  targetLength,
  onSelectMatch,
  selectedMatch,
  onHelpClick,
  lang = 'en' as Language,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [showDiagonal, setShowDiagonal] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const zoomResetRef = useRef<(() => void) | null>(null);

  // Responsive ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(260, el.clientHeight || 320);
      setDims(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || dims.width < 60) return;

    d3.select(containerRef.current).selectAll('*').remove();

    const margin = { top: 34, right: 36, bottom: 32, left: 46 };
    const width = Math.max(120, dims.width - margin.left - margin.right);
    const height = Math.max(180, dims.height - margin.top - margin.bottom);

    const svg = d3
      .select(containerRef.current)
      .append('svg')
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .style('display', 'block');

    const clipId = `heatmap-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg
      .append('defs')
      .append('clipPath')
      .attr('id', clipId)
      .append('rect')
      .attr('width', width)
      .attr('height', height);

    const rootG = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, sourceLength]).range([0, width]);
    const y = d3.scaleLinear().domain([0, targetLength]).range([0, height]);

    // Marginal density histograms (Top = Source density, Right = Target density)
    const mBins = 24;
    const histX = new Array(mBins).fill(0);
    const histY = new Array(mBins).fill(0);
    matches.forEach(m => {
      const bx = Math.min(mBins - 1, Math.floor((m.sourcePosition / Math.max(1, sourceLength)) * mBins));
      const by = Math.min(mBins - 1, Math.floor((m.targetPosition / Math.max(1, targetLength)) * mBins));
      histX[bx]++;
      histY[by]++;
    });
    const maxHX = Math.max(1, ...histX);
    const maxHY = Math.max(1, ...histY);

    const topStripH = 22;
    const rightStripW = 22;
    const topG = rootG.append('g').attr('transform', `translate(0, ${-topStripH - 4})`);
    histX.forEach((cnt, i) => {
      if (cnt === 0) return;
      const bw = width / mBins;
      const bh = (cnt / maxHX) * topStripH;
      topG.append('rect')
        .attr('x', i * bw + 0.5)
        .attr('y', topStripH - bh)
        .attr('width', Math.max(1, bw - 1))
        .attr('height', bh)
        .attr('rx', 1)
        .attr('fill', '#2563eb')
        .attr('opacity', 0.45);
    });

    const rightG = rootG.append('g').attr('transform', `translate(${width + 4}, 0)`);
    histY.forEach((cnt, i) => {
      if (cnt === 0) return;
      const bh = height / mBins;
      const bw = (cnt / maxHY) * rightStripW;
      rightG.append('rect')
        .attr('x', 0)
        .attr('y', i * bh + 0.5)
        .attr('width', bw)
        .attr('height', Math.max(1, bh - 1))
        .attr('rx', 1)
        .attr('fill', '#d97706')
        .attr('opacity', 0.45);
    });

    // Subtle background & grid
    rootG
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', '#fafaf9')
      .attr('stroke', '#e5e7eb')
      .attr('rx', 2)
      .style('cursor', 'crosshair')
      .on('click', () => onSelectMatch(null));

    const gridG = rootG.append('g').attr('clip-path', `url(#${clipId})`);
    const plotG = rootG.append('g').attr('clip-path', `url(#${clipId})`);

    const xAxisG = rootG
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .attr('class', 'text-gray-400');

    const yAxisG = rootG.append('g').attr('class', 'text-gray-400');

    // Crosshair group
    const crosshairG = rootG
      .append('g')
      .attr('clip-path', `url(#${clipId})`)
      .style('pointer-events', 'none')
      .style('display', 'none');

    const crossV = crosshairG
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3');

    const crossH = crosshairG
      .append('line')
      .attr('x1', 0)
      .attr('x2', width)
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3');

    // Diagonal reference line (linear correspondence)
    const diagLine = plotG
      .append('line')
      .attr('stroke', '#cbd5e1')
      .attr('stroke-width', 1.2)
      .attr('stroke-dasharray', '5,4')
      .style('pointer-events', 'none')
      .style('display', showDiagonal ? null : 'none');

    // Sort matches ascending by similarity so high-similarity matches render on top
    const orderedMatches = [...matches].sort((a, b) => a.similarity - b.similarity);

    const isSameMatch = (a: Match | null, b: Match) =>
      !!a &&
      (a === b ||
        (a.sourcePosition === b.sourcePosition &&
          a.targetPosition === b.targetPosition &&
          a.sourcePhrase === b.sourcePhrase));

    const draw = (zx: d3.ScaleLinear<number, number>, zy: d3.ScaleLinear<number, number>, k: number) => {
      xAxisG.call(d3.axisBottom(zx).ticks(Math.min(8, Math.floor(width / 55))).tickSizeOuter(0));
      yAxisG.call(d3.axisLeft(zy).ticks(Math.min(7, Math.floor(height / 40))).tickSizeOuter(0));
      xAxisG.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      yAxisG.selectAll('text').attr('font-size', '9px').attr('fill', '#64748b');
      xAxisG.selectAll('path, line').attr('stroke', '#cbd5e1');
      yAxisG.selectAll('path, line').attr('stroke', '#cbd5e1');

      // Subtle gridlines
      gridG.selectAll('*').remove();
      gridG
        .selectAll('line.gx')
        .data(zx.ticks(6))
        .enter()
        .append('line')
        .attr('class', 'gx')
        .attr('x1', d => zx(d))
        .attr('x2', d => zx(d))
        .attr('y1', 0)
        .attr('y2', height)
        .attr('stroke', '#f1f5f9')
        .attr('stroke-width', 1);
      gridG
        .selectAll('line.gy')
        .data(zy.ticks(5))
        .enter()
        .append('line')
        .attr('class', 'gy')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', d => zy(d))
        .attr('y2', d => zy(d))
        .attr('stroke', '#f1f5f9')
        .attr('stroke-width', 1);

      diagLine
        .attr('x1', zx(0))
        .attr('y1', zy(0))
        .attr('x2', zx(sourceLength))
        .attr('y2', zy(targetLength));

      const baseCellW = Math.max(5, ((width / sourceLength) * 2.5) * Math.sqrt(k));
      const baseCellH = Math.max(5, ((height / targetLength) * 2.5) * Math.sqrt(k));

      const cells = plotG.selectAll<SVGRectElement, Match>('rect.match-cell').data(orderedMatches);

      cells
        .join('rect')
        .attr('class', 'match-cell')
        .attr('x', d => zx(d.sourcePosition))
        .attr('y', d => zy(d.targetPosition))
        .attr('width', d => Math.max(baseCellW, Math.abs(zx(d.sourcePosition + (d.length || 1)) - zx(d.sourcePosition))))
        .attr('height', d => Math.max(baseCellH, Math.abs(zy(d.targetPosition + (d.length || 1)) - zy(d.targetPosition))))
        .attr('rx', 1.5)
        .attr('fill', d => (isSameMatch(selectedMatch, d) ? '#c9302c' : getSimilarityColor(d.similarity)))
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? '#7f1d1d' : '#ffffff'))
        .attr('stroke-width', d => (isSameMatch(selectedMatch, d) ? 2 : 0.5))
        .attr('opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.28 : 0.88))
        .style('cursor', 'pointer')
        .on('mouseenter', function (event, d) {
          d3.select(this)
            .raise()
            .attr('stroke', '#0f172a')
            .attr('stroke-width', 1.8)
            .attr('opacity', 1);
          const cx = zx(d.sourcePosition);
          const cy = zy(d.targetPosition);
          crossV.attr('x1', cx).attr('x2', cx);
          crossH.attr('y1', cy).attr('y2', cy);
          crosshairG.style('display', null);
          setTooltip({
            visible: true,
            x: event.clientX,
            y: event.clientY,
            match: d,
            title: 'Position Correspondence',
          });
        })
        .on('mousemove', (event, d) => {
          setTooltip({
            visible: true,
            x: event.clientX,
            y: event.clientY,
            match: d,
            title: 'Position Correspondence',
          });
        })
        .on('mouseleave', function (_event, d) {
          const sel = isSameMatch(selectedMatch, d);
          d3.select(this)
            .attr('stroke', sel ? '#7f1d1d' : '#ffffff')
            .attr('stroke-width', sel ? 2 : 0.5)
            .attr('opacity', selectedMatch && !sel ? 0.28 : 0.88);
          crosshairG.style('display', 'none');
          setTooltip(null);
        })
        .on('click', (event, d) => {
          event.stopPropagation();
          onSelectMatch(d);
        });

      // Bring selected match to front
      plotG.selectAll<SVGRectElement, Match>('rect.match-cell').filter(d => isSameMatch(selectedMatch, d)).raise();
    };

    draw(x, y, 1);

    // D3 Zoom & Pan
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 10])
      .translateExtent([
        [0, 0],
        [width + margin.left + margin.right, height + margin.top + margin.bottom],
      ])
      .on('zoom', event => {
        const tZoom = event.transform;
        setZoomLevel(tZoom.k);
        const zx = tZoom.rescaleX(x);
        const zy = tZoom.rescaleY(y);
        draw(zx, zy, tZoom.k);
      });

    svg.call(zoom);
    zoomResetRef.current = () => {
      svg.transition().duration(350).call(zoom.transform, d3.zoomIdentity);
    };

    // Axis labels
    rootG
      .append('text')
      .attr('x', width / 2)
      .attr('y', height + 26)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('font-weight', '600')
      .attr('fill', '#2563eb')
      .text(`${witnessAlphaName} (Token Pos)`);

    rootG
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -height / 2)
      .attr('y', -34)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('font-weight', '600')
      .attr('fill', '#d97706')
      .text(`${witnessBetaName} (Token Pos)`);
  }, [matches, sourceLength, targetLength, selectedMatch, showDiagonal, dims, witnessAlphaName, witnessBetaName]);

  return (
    <div ref={wrapperRef} className="bg-white border border-gray-200 rounded-md shadow-sm flex flex-col overflow-hidden h-full min-h-[340px]">
      <div className="bg-academic-paper px-4 py-2.5 border-b border-gray-200 shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[11px] font-bold uppercase text-academic-blue tracking-widest flex items-center">
            {t(lang, 'Position Correspondence (Heatmap)')}
            {onHelpClick && <HelpButton topic="heatmapView" onClick={onHelpClick} />}
          </span>
          {/* Color Legend */}
          <div className="flex items-center gap-1.5 text-[9px] text-gray-500 font-mono">
            <span>Low</span>
            <div
              className="w-16 h-2 rounded-full"
              style={{ background: 'linear-gradient(90deg, #d97706 0%, #0d9488 45%, #2563eb 75%, #1e3a8a 100%)' }}
            />
            <span>100%</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDiagonal(d => !d)}
            className={`text-[9px] font-semibold px-2 py-0.5 rounded border transition-colors ${
              showDiagonal
                ? 'bg-academic-blue text-white border-academic-blue'
                : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
            }`}
            title="Toggle 1:1 diagonal correspondence reference line"
          >
            Diagonal
          </button>
          {zoomLevel > 1.05 && (
            <button
              onClick={() => zoomResetRef.current?.()}
              className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              Reset {zoomLevel.toFixed(1)}×
            </button>
          )}
          <ChartToolbar containerRef={wrapperRef} filename="icoma-heatmap" />
        </div>
      </div>

      {/* Axis legend strip */}
      <div className="px-4 py-1 bg-gray-50/70 border-b border-gray-100 flex items-center justify-between text-[9px] text-gray-500 shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-sm bg-blue-600" />
            X: {witnessAlphaName}
            {onHelpClick && <HelpButton topic="heatmapAxisAlpha" onClick={onHelpClick} />}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-sm bg-amber-600" />
            Y: {witnessBetaName}
            {onHelpClick && <HelpButton topic="heatmapAxisBeta" onClick={onHelpClick} />}
          </span>
        </div>
        <span className="text-[9px] text-gray-400 hidden sm:inline">Scroll to zoom • Drag to pan</span>
      </div>

      {/* Chart Container */}
      <div ref={containerRef} className="w-full flex-1 min-h-[260px] px-1 py-1" style={{ minWidth: 0 }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default Heatmap;
