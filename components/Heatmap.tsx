import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import { Language } from '../services/i18n';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import {
  CHROME,
  INK,
  SELECTION,
  WITNESS,
  addSwatchLabel,
  TYPE,
  clipWitness,
  drawSimilarityLegend,
  estTextW,
  isSameMatch,
  similarityColor,
  styleAxis,
  styleSvgRoot,
} from './chartTheme';
import { ChartControlsRow, ChipToggle } from './VizUI';
import { useLang, useTx } from '../services/uiLang';
import { getHelpContent } from '../services/helpContent';
import { useRefs } from '../services/workspace';
import { placeScale, placeTicks, widestPlace, type PlaceLevel } from '../services/placeTicks';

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

/** The "?" of an axis, named by its topic like the other "?" buttons (before 3.13.4 both were named "Help"). */
const HelpButton = ({ topic, onClick }: { topic: string; onClick: (topic: string) => void }) => {
  const L = useTx();
  const lang = useLang();
  const title = getHelpContent(lang)[topic]?.title;
  const name = title ? L('help.of', { t: title }) : L('viz.help');
  return (
  <button
    type="button"
    onClick={() => onClick(topic)}
    className="text-gray-500 hover:text-academic-blue transition-colors"
    title={name}
    aria-label={name}
    aria-haspopup="dialog"
    data-testid={`help-${topic}`}
  >
    <svg className="w-3.5 h-3.5 inline-block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </button>
  );
};

/**
 * Position-correspondence matrix: one cell per match at (α position, β position),
 * with marginal reuse histograms. Panel chrome (title, export, fullscreen) is
 * provided by the surrounding VizPanel.
 */
/** Above this many matches, cells are drawn on a canvas instead of as SVG rects. */
const CANVAS_THRESHOLD = 1500;

const Heatmap: React.FC<HeatmapProps> = ({
  matches,
  sourceLength,
  targetLength,
  onSelectMatch,
  selectedMatch,
  onHelpClick,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const L = useTx();
  const { refA, refB } = useRefs();
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [showDiagonal, setShowDiagonal] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const zoomResetRef = useRef<(() => void) | null>(null);
  // Width-driven sizing (fixed base height; grows only in native fullscreen)
  const { width: widthPx, height: CHART_HEIGHT } = useChartSize(containerRef, 404, { minWidth: 60 });

  // The SVG is rebuilt whenever the selection changes (clicking a cell). Keep the
  // user's zoom/pan across those rebuilds; reset it only when the data changes.
  const zoomTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const zoomScopeRef = useRef<{ matches: Match[]; layout: string } | null>(null);

  useEffect(() => {
    if (!containerRef.current || sourceLength === 0 || targetLength === 0 || widthPx < 60) return;

    // Pixel transforms are only meaningful for the same data and plot size.
    const layout = `${sourceLength}|${targetLength}|${widthPx}|${CHART_HEIGHT}`;
    const scope = zoomScopeRef.current;
    if (!scope || scope.matches !== matches || scope.layout !== layout) {
      zoomTransformRef.current = d3.zoomIdentity;
    }
    zoomScopeRef.current = { matches, layout };

    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);

    // The axes are marked by each witness's places (chapters, then verses or sections when zoomed
    // in; lines) where it has them, else by word positions (3.14.10). The room left of the plot is
    // that of the widest mark β's axis can write, then β's name beside it, reading downwards: until
    // 3.14.9 the name stood 34 px out and ran over marks such as “10,000”.
    const scaleA = placeScale(refA, sourceLength);
    const scaleB = placeScale(refB, targetLength);
    const tickW = (s: string) => estTextW(s, TYPE.tick);
    const yTickW = Math.min(72, scaleB ? widestPlace(scaleB, tickW) : tickW(d3.format(',')(targetLength)));
    const yTitleX = -(4 + 3 + yTickW + 6 + 6);
    const left = Math.max(30, Math.ceil(-yTitleX + 9));
    const width = Math.max(120, widthPx - left - 30);

    // Axis titles: the witness's name and what its marks count (chapters, places, lines, or word
    // positions), followed as the zoom changes the level. β's reads downwards, as β runs. Each name is
    // clipped so that the name and the longest suffix its axis can take stay clear of the similarity
    // key (α, under the plot) and of the plot's height (β); where α's name would have to shrink below
    // its first word or so to share the line with the key (a phone: they ran together), the key takes
    // a line of its own below it.
    const unitOf = (level: PlaceLevel | null) =>
      `${level === 'chapter' ? L('viz.axis.chapters') : level === 'label' ? L('viz.axis.places') : level === 'line' ? L('viz.axis.lines') : L('viz.tokenPos').replace(/\s*→\s*$/, '')} →`;
    const levelsOf = (sc: typeof scaleA): (PlaceLevel | null)[] => (!sc ? [null] : sc.kind === 'line' ? ['line'] : sc.chapters ? ['chapter', 'label'] : ['label']);
    const titleW = (t: string) => estTextW(t, 10 * 1.12);
    const suffixW = (sc: typeof scaleA) => Math.max(...levelsOf(sc).map(l => titleW(`  ${unitOf(l)}`)));
    const legendW = estTextW(L('viz.similarity'), TYPE.annotation) + 8 + 84;
    const besideKey = width + 30 - 4 - legendW - 12 - 13 - suffixW(scaleA);
    const keyBelow = besideKey < Math.min(titleW(witnessAlphaName), 110);
    const margin = { top: 30, right: 30, bottom: keyBelow ? 76 : 58, left };
    const height = Math.max(160, CHART_HEIGHT - margin.top - margin.bottom);
    const roomA = Math.max(40, keyBelow ? width + margin.right - 4 - 13 - suffixW(scaleA) : besideKey);
    const roomB = Math.max(40, height - 6 - 13 - suffixW(scaleB));

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .style('display', 'block');

    const clipId = `heatmap-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg.append('defs').append('clipPath').attr('id', clipId).append('rect').attr('width', width).attr('height', height);

    const rootG = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, sourceLength]).range([0, width]);
    const y = d3.scaleLinear().domain([0, targetLength]).range([0, height]);

    // ---- Marginal reuse histograms (top = α, right = β) ----------------------
    const mBins = Math.max(12, Math.min(40, Math.round(width / 18)));
    const histX = new Array(mBins).fill(0);
    const histY = new Array(mBins).fill(0);
    matches.forEach(m => {
      histX[Math.min(mBins - 1, Math.floor((m.sourcePosition / Math.max(1, sourceLength)) * mBins))]++;
      histY[Math.min(mBins - 1, Math.floor((m.targetPosition / Math.max(1, targetLength)) * mBins))]++;
    });
    const maxHX = Math.max(1, ...histX);
    const maxHY = Math.max(1, ...histY);
    const stripH = 18;

    const topG = rootG.append('g').attr('transform', `translate(0, ${-stripH - 5})`).style('pointer-events', 'none');
    const bwX = width / mBins;
    histX.forEach((cnt, i) => {
      if (!cnt) return;
      const bh = Math.max(1.5, (cnt / maxHX) * stripH);
      topG.append('rect').attr('x', i * bwX + 1).attr('y', stripH - bh).attr('width', Math.max(1, bwX - 2)).attr('height', bh).attr('rx', 1).attr('fill', WITNESS.alpha).attr('opacity', 0.5);
    });
    const rightG = rootG.append('g').attr('transform', `translate(${width + 5}, 0)`).style('pointer-events', 'none');
    const bhY = height / mBins;
    histY.forEach((cnt, i) => {
      if (!cnt) return;
      const bw = Math.max(1.5, (cnt / maxHY) * stripH);
      rightG.append('rect').attr('x', 0).attr('y', i * bhY + 1).attr('width', bw).attr('height', Math.max(1, bhY - 2)).attr('rx', 1).attr('fill', WITNESS.beta).attr('opacity', 0.5);
    });

    // ---- Large results: cells are painted on a canvas above the plot -------------
    // (tens of thousands of SVG rects re-joined on every zoom event froze the page).
    // Hover/click use a quadtree in data space; the plot background receives the events.
    const useCanvas = matches.length > CANVAS_THRESHOLD;
    const dpr = window.devicePixelRatio || 1;
    const canvas = useCanvas
      ? d3
          .select(containerRef.current)
          .style('position', 'relative')
          .append('canvas')
          .attr('width', Math.round(width * dpr))
          .attr('height', Math.round(height * dpr))
          .style('position', 'absolute')
          .style('left', `${margin.left}px`)
          .style('top', `${margin.top}px`)
          .style('width', `${width}px`)
          .style('height', `${height}px`)
          .style('pointer-events', 'none')
          .node()
      : null;
    const ctx = canvas?.getContext('2d') ?? null;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tree = useCanvas
      ? d3.quadtree<Match>().x(d => d.sourcePosition).y(d => d.targetPosition).addAll(matches)
      : null;
    let curX = d3.scaleLinear().domain([0, sourceLength]).range([0, width]);
    let curY = d3.scaleLinear().domain([0, targetLength]).range([0, height]);
    const nearest = (event: MouseEvent): Match | null => {
      if (!tree) return null;
      const [px, py] = d3.pointer(event, rootG.node());
      const x0 = curX.invert(px);
      const y0 = curY.invert(py);
      const r = Math.max(Math.abs(curX.invert(px + 7) - x0), Math.abs(curY.invert(py + 7) - y0));
      return tree.find(x0, y0, r) ?? null;
    };

    // ---- Plot frame, grid, axes -------------------------------------------------
    rootG
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', CHROME.surface)
      .attr('stroke', CHROME.axis)
      .attr('stroke-width', 1)
      .style('cursor', 'crosshair')
      .on('click', event => {
        const hit = nearest(event);
        onSelectMatch(hit);
      })
      .on('mousemove', event => {
        if (!useCanvas) return;
        const hit = nearest(event);
        if (!hit) {
          crosshairG.style('display', 'none');
          setTooltip(null);
          return;
        }
        crossV.attr('x1', curX(hit.sourcePosition)).attr('x2', curX(hit.sourcePosition));
        crossH.attr('y1', curY(hit.targetPosition)).attr('y2', curY(hit.targetPosition));
        crosshairG.style('display', null);
        setTooltip({ visible: true, x: event.clientX, y: event.clientY, match: hit, title: L('viz.posCorr') });
      })
      .on('mouseleave', () => {
        if (!useCanvas) return;
        crosshairG.style('display', 'none');
        setTooltip(null);
      });

    const gridG = rootG.append('g').attr('clip-path', `url(#${clipId})`).style('pointer-events', 'none');
    const plotG = rootG.append('g').attr('clip-path', `url(#${clipId})`);
    const xAxisG = rootG.append('g').attr('transform', `translate(0,${height})`).attr('data-testid', 'heatmap-axis-alpha');
    const yAxisG = rootG.append('g').attr('data-testid', 'heatmap-axis-beta');

    const crosshairG = rootG.append('g').attr('clip-path', `url(#${clipId})`).style('pointer-events', 'none').style('display', 'none');
    const crossV = crosshairG.append('line').attr('y1', 0).attr('y2', height).attr('stroke', INK.muted).attr('stroke-width', 1).attr('opacity', 0.6);
    const crossH = crosshairG.append('line').attr('x1', 0).attr('x2', width).attr('stroke', INK.muted).attr('stroke-width', 1).attr('opacity', 0.6);

    // 1 : 1 reference — where a perfectly linear re-use would fall
    const diagLine = plotG
      .append('line')
      .attr('stroke', CHROME.reference)
      .attr('stroke-width', 1)
      .style('pointer-events', 'none')
      .style('display', showDiagonal ? null : 'none');

    // Ascending similarity, so strong matches paint on top
    const orderedMatches = [...matches].sort((a, b) => a.similarity - b.similarity);

    const titleA = addSwatchLabel(rootG, 0, height + 34, WITNESS.alpha, clipWitness(witnessAlphaName, roomA, 10 * 1.12), { suffix: unitOf(null), size: 10 }).attr('data-testid', 'heatmap-title-alpha');
    const titleB = addSwatchLabel(rootG.append('g').attr('transform', `translate(${yTitleX}, 0) rotate(90)`), 0, 0, WITNESS.beta, clipWitness(witnessBetaName, roomB, 10 * 1.12), {
      suffix: unitOf(null),
      size: 10,
    }).attr('data-testid', 'heatmap-title-beta');
    const setTitle = (t: ReturnType<typeof addSwatchLabel>, name: string, level: PlaceLevel | null) => {
      const unit = unitOf(level);
      t.select('text tspan:nth-of-type(2)').text(`  ${unit}`);
      t.select('text title').text(`${name} — ${unit}`);
    };

    const draw = (zx: d3.ScaleLinear<number, number>, zy: d3.ScaleLinear<number, number>, k: number) => {
      const [xa, xb] = zx.domain();
      const [ya, yb] = zy.domain();
      const tx = scaleA ? placeTicks(scaleA, xa, xb, width, (a, b) => (tickW(a) + tickW(b)) / 2 + 12) : null;
      const ty = scaleB ? placeTicks(scaleB, ya, yb, height, () => 17) : null;
      const xAxis = d3.axisBottom(zx).tickSize(4).tickSizeOuter(0);
      const yAxis = d3.axisLeft(zy).tickSize(4).tickSizeOuter(0);
      if (tx) xAxis.tickValues(tx.ticks.map(t => t.pos)).tickFormat((_, i) => tx.ticks[i]?.text ?? '');
      else xAxis.ticks(Math.min(8, Math.floor(width / 60)));
      if (ty) yAxis.tickValues(ty.ticks.map(t => t.pos)).tickFormat((_, i) => ty.ticks[i]?.text ?? '');
      else yAxis.ticks(Math.min(7, Math.floor(height / 40)));
      xAxisG.call(xAxis).attr('data-level', tx?.level ?? 'tokens');
      yAxisG.call(yAxis).attr('data-level', ty?.level ?? 'tokens');
      styleAxis(xAxisG, { hideDomain: true });
      styleAxis(yAxisG, { hideDomain: true });
      setTitle(titleA, witnessAlphaName, tx?.level ?? null);
      setTitle(titleB, witnessBetaName, ty?.level ?? null);

      gridG.selectAll('*').remove();
      const gx = tx ? tx.ticks.map(t => t.pos) : zx.ticks(Math.min(8, Math.floor(width / 60)));
      const gy = ty ? ty.ticks.map(t => t.pos) : zy.ticks(Math.min(7, Math.floor(height / 40)));
      gridG.selectAll('line.gx').data(gx).enter().append('line')
        .attr('x1', d => zx(d)).attr('x2', d => zx(d)).attr('y1', 0).attr('y2', height).attr('stroke', CHROME.grid);
      gridG.selectAll('line.gy').data(gy).enter().append('line')
        .attr('x1', 0).attr('x2', width).attr('y1', d => zy(d)).attr('y2', d => zy(d)).attr('stroke', CHROME.grid);

      diagLine.attr('x1', zx(0)).attr('y1', zy(0)).attr('x2', zx(sourceLength)).attr('y2', zy(targetLength));

      // Cells grow gently with zoom so isolated matches stay findable
      const baseCellW = Math.max(useCanvas ? 2 : 4, (width / sourceLength) * 2 * Math.sqrt(k));
      const baseCellH = Math.max(useCanvas ? 2 : 4, (height / targetLength) * 2 * Math.sqrt(k));
      curX = zx;
      curY = zy;

      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        let sel: Match | null = null;
        for (const d of orderedMatches) {
          const x0 = zx(d.sourcePosition);
          const y0 = zy(d.targetPosition);
          if (x0 > width || y0 > height) continue;
          const w = Math.max(baseCellW, Math.abs(zx(d.sourcePosition + (d.length || 1)) - x0));
          const h = Math.max(baseCellH, Math.abs(zy(d.targetPosition + (d.targetLength || d.length || 1)) - y0));
          if (x0 + w < 0 || y0 + h < 0) continue;
          if (isSameMatch(selectedMatch, d)) sel = d;
          ctx.globalAlpha = selectedMatch ? 0.3 : 0.88;
          ctx.fillStyle = similarityColor(d.similarity);
          ctx.fillRect(x0, y0, w, h);
        }
        if (sel) {
          const x0 = zx(sel.sourcePosition);
          const y0 = zy(sel.targetPosition);
          const w = Math.max(baseCellW + 2, Math.abs(zx(sel.sourcePosition + (sel.length || 1)) - x0));
          const h = Math.max(baseCellH + 2, Math.abs(zy(sel.targetPosition + (sel.targetLength || sel.length || 1)) - y0));
          ctx.globalAlpha = 1;
          ctx.fillStyle = SELECTION.fill;
          ctx.fillRect(x0, y0, w, h);
          ctx.strokeStyle = SELECTION.ring;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x0, y0, w, h);
        }
        ctx.globalAlpha = 1;
        return;
      }

      plotG
        .selectAll<SVGRectElement, Match>('rect.match-cell')
        .data(orderedMatches)
        .join('rect')
        .attr('class', 'match-cell')
        .attr('x', d => zx(d.sourcePosition))
        .attr('y', d => zy(d.targetPosition))
        .attr('width', d => Math.max(baseCellW, Math.abs(zx(d.sourcePosition + (d.length || 1)) - zx(d.sourcePosition))))
        .attr('height', d => Math.max(baseCellH, Math.abs(zy(d.targetPosition + (d.targetLength || d.length || 1)) - zy(d.targetPosition))))
        .attr('rx', 1)
        .attr('fill', d => (isSameMatch(selectedMatch, d) ? SELECTION.fill : similarityColor(d.similarity)))
        .attr('stroke', d => (isSameMatch(selectedMatch, d) ? SELECTION.ring : 'none'))
        .attr('stroke-width', 1.5)
        .attr('opacity', d => (selectedMatch && !isSameMatch(selectedMatch, d) ? 0.3 : 0.88))
        .style('cursor', 'pointer')
        .on('mouseenter', function (event, d) {
          d3.select(this).raise().attr('stroke', INK.primary).attr('stroke-width', 1).attr('opacity', 1);
          const cx = zx(d.sourcePosition);
          const cy = zy(d.targetPosition);
          crossV.attr('x1', cx).attr('x2', cx);
          crossH.attr('y1', cy).attr('y2', cy);
          crosshairG.style('display', null);
          setTooltip({ visible: true, x: event.clientX, y: event.clientY, match: d, title: L('viz.posCorr') });
        })
        .on('mousemove', event => {
          setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
        })
        .on('mouseleave', function (_event, d) {
          const sel = isSameMatch(selectedMatch, d);
          d3.select(this)
            .attr('stroke', sel ? SELECTION.ring : 'none')
            .attr('stroke-width', 1.5)
            .attr('opacity', selectedMatch && !sel ? 0.3 : 0.88);
          crosshairG.style('display', 'none');
          setTooltip(null);
        })
        .on('click', (event, d) => {
          event.stopPropagation();
          onSelectMatch(d);
        });

      plotG.selectAll<SVGRectElement, Match>('rect.match-cell').filter(d => isSameMatch(selectedMatch, d)).raise();
    };

    draw(x, y, 1);

    // ---- Zoom & pan --------------------------------------------------------------
    // Bound to the plot group (not the <svg>) so pointer coordinates are in plot
    // space; on the <svg> the wheel focus drifted by (k − 1) × margin.
    const zoom = d3
      .zoom<SVGGElement, unknown>()
      .scaleExtent([1, 10])
      .extent([[0, 0], [width, height]])
      .translateExtent([[0, 0], [width, height]])
      .on('zoom', event => {
        const tZoom = event.transform as d3.ZoomTransform;
        zoomTransformRef.current = tZoom;
        setZoomLevel(tZoom.k);
        draw(tZoom.rescaleX(x), tZoom.rescaleY(y), tZoom.k);
      });

    rootG.call(zoom);
    if (zoomTransformRef.current.k !== 1 || zoomTransformRef.current.x !== 0 || zoomTransformRef.current.y !== 0) {
      rootG.call(zoom.transform, zoomTransformRef.current);
    } else {
      setZoomLevel(1);
    }
    zoomResetRef.current = () => {
      rootG.transition().duration(350).call(zoom.transform, d3.zoomIdentity);
    };

    // ---- Legend (inside the SVG so exports keep it; the axis titles are drawn above) ----
    drawSimilarityLegend(rootG, width + margin.right - 4, height + (keyBelow ? 52 : 30), { anchor: 'end', width: 84 });
  }, [matches, sourceLength, targetLength, selectedMatch, showDiagonal, widthPx, CHART_HEIGHT, witnessAlphaName, witnessBetaName, L, refA, refB]);

  return (
    <div className="w-full flex flex-col min-w-0">
      <ChartControlsRow
        left={
          <>
            <ChipToggle active={showDiagonal} onClick={() => setShowDiagonal(d => !d)} title={L('viz.diagHint')}>
              {L('viz.diag')}
            </ChipToggle>
            {zoomLevel > 1.05 && (
              <button
                type="button"
                onClick={() => zoomResetRef.current?.()}
                className="px-2 py-1 rounded-md text-[0.75rem] font-medium font-sans border border-slate-200 text-slate-600 hover:border-slate-300 tabular-nums"
              >
                {L('viz.resetZoomN', { z: zoomLevel.toFixed(1) })}
              </button>
            )}
          </>
        }
        right={
          <>
            <span className="hidden sm:inline">{L('viz.zoomPan')}</span>
            {onHelpClick && (
              <span className="flex items-center gap-1.5">
                <span className="text-slate-300">·</span> {L('viz.axes')}
                <HelpButton topic="heatmapAxisAlpha" onClick={onHelpClick} />
                <HelpButton topic="heatmapAxisBeta" onClick={onHelpClick} />
              </span>
            )}
          </>
        }
      />
      <div ref={containerRef} className="w-full overflow-hidden shrink-0" style={{ minWidth: 0, height: CHART_HEIGHT }} />
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default Heatmap;
