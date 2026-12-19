import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState } from './ChartTooltip';
import useChartSize from './useChartSize';
import { CHROME, INK, SELECTION, WITNESS, addSwatchLabel, clipWitness, drawSimilarityLegend, estTextW, similarityColor, styleSvgRoot } from './chartTheme';
import { ChartControlsRow, ChipToggle, SegmentedControl } from './VizUI';
import { useTx } from '../services/uiLang';

interface NetworkGraphProps {
  matches: Match[];
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

const NetworkGraph: React.FC<NetworkGraphProps> = ({
  matches,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
}) => {
  const L = useTx();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const simulationRef = useRef<d3.Simulation<any, undefined> | null>(null);
  const nodesDataRef = useRef<any[]>([]);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const linkSelectionRef = useRef<any>(null);
  const nodeSelectionRef = useRef<any>(null);
  const labelSelectionRef = useRef<any>(null);

  const [isEmpty, setIsEmpty] = useState(false);
  const [maxEdges, setMaxEdges] = useState<number>(60);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const dims = useChartSize(containerRef, 380);

  // D3 handlers are created once per layout, so they must read the *current*
  // selection through a ref. (They used to close over the selection at build time:
  // hovering a node after selecting a match wiped the highlight.)
  const selectedRef = useRef<Match | null>(selectedMatch);
  selectedRef.current = selectedMatch;
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const updateLabelsRef = useRef<(() => void) | null>(null);
  const applySelectionRef = useRef<((animate: boolean) => void) | null>(null);
  const fitRef = useRef<((duration: number) => void) | null>(null);
  const focusRef = useRef<((m: Match, duration: number) => void) | null>(null);

  const handleResetView = () => {
    // "Fit" = frame the whole graph (the identity transform left most nodes off-canvas)
    fitRef.current?.(450);
  };

  const handleZoomBy = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(250).call(zoomBehaviorRef.current.scaleBy as any, factor);
  };

  const handleTogglePause = () => {
    if (!simulationRef.current) return;
    if (isPaused) {
      simulationRef.current.alpha(0.3).restart();
      setIsPaused(false);
    } else {
      simulationRef.current.stop();
      setIsPaused(true);
    }
  };

  useEffect(() => {
    if (!containerRef.current || dims.width < 80) return;

    const relevantMatches = [...matches]
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, maxEdges);

    if (relevantMatches.length === 0) {
      setIsEmpty(true);
      applySelectionRef.current = null;
      fitRef.current = null;
      focusRef.current = null;
      d3.select(containerRef.current).selectAll('*').remove();
      return;
    }
    setIsEmpty(false);

    d3.select(containerRef.current).selectAll('*').remove();
    // The hovered element is about to be destroyed, so its mouseleave will never
    // fire: drop the tooltip here or it stays pinned on screen.
    setTooltip(null);
    const width = dims.width;
    const height = dims.height;

    const svg = styleSvgRoot(d3.select(containerRef.current).append('svg'))
      .attr('width', '100%')
      .attr('height', height)
      .attr('viewBox', [0, 0, width, height])
      .style('display', 'block')
      .on('click', () => onSelectMatch(null));

    svgRef.current = svg.node();
    const g = svg.append('g');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 6])
      .on('zoom', event => {
        g.attr('transform', event.transform);
        zoomK = event.transform.k;
        updateLabelsRef.current?.();
      });
    let zoomK = 1;
    svg.call(zoom);
    zoomBehaviorRef.current = zoom;

    const nodeMap = new Map<string, any>();
    relevantMatches.forEach(m => {
      const alphaId = `A::${m.sourcePhrase}`;
      const betaId = `B::${m.targetPhrase}`;
      if (!nodeMap.has(alphaId)) {
        nodeMap.set(alphaId, { id: alphaId, label: m.sourcePhrase, group: 'alpha', degree: 0, maxSim: m.similarity, bestMatch: m });
      }
      if (!nodeMap.has(betaId)) {
        nodeMap.set(betaId, { id: betaId, label: m.targetPhrase, group: 'beta', degree: 0, maxSim: m.similarity, bestMatch: m });
      }
      const aNode = nodeMap.get(alphaId);
      const bNode = nodeMap.get(betaId);
      aNode.degree += 1;
      bNode.degree += 1;
      if (m.similarity > aNode.maxSim) { aNode.maxSim = m.similarity; aNode.bestMatch = m; }
      if (m.similarity > bNode.maxSim) { bNode.maxSim = m.similarity; bNode.bestMatch = m; }
    });

    const nodes = Array.from(nodeMap.values());
    const links = relevantMatches.map(m => ({
      source: `A::${m.sourcePhrase}`,
      target: `B::${m.targetPhrase}`,
      value: m.similarity,
      matchData: m,
    }));

    nodesDataRef.current = nodes;

    const radiusFor = (d: any) => Math.min(12, 4.5 + Math.sqrt(d.degree) * 1.8);
    // Link weight follows similarity (1px at ≤60%, 2.5px at 100%)
    const linkWidth = (d: any) => 1 + Math.max(0, Math.min(1, (d.value - 60) / 40)) * 1.5;

    // Layout tuned for typical results (dozens of mostly disjoint α–β pairs).
    // The former strong, unbounded repulsion (−240) spread 60 pairs over ~1450×1450 px,
    // so on a 650×350 canvas only ~1 node in 8 was visible. Bounded charge plus
    // aspect-aware centring keeps the cloud compact and canvas-shaped.
    const aspect = width / Math.max(1, height);
    const strengthY = 0.16;
    const strengthX = Math.max(0.03, Math.min(strengthY, strengthY / (aspect * aspect)));
    const simulation = d3
      .forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(55))
      .force('charge', d3.forceManyBody().strength(-60).distanceMax(150))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(strengthX))
      .force('y', d3.forceY(height / 2).strength(strengthY))
      .force('collide', d3.forceCollide((d: any) => radiusFor(d) + 14));

    simulationRef.current = simulation;

    // Settle the layout synchronously before the first paint (a few ms for ≤240
    // nodes), so it can be framed immediately instead of drifting off-canvas while
    // the live simulation cools down. Dragging or ▶ still re-runs the physics.
    simulation.stop();
    const settleTicks = Math.ceil(Math.log(simulation.alphaMin()) / Math.log(1 - simulation.alphaDecay()));
    for (let i = 0; i < settleTicks; i++) simulation.tick();
    simulation.on('end', () => {
      setIsPaused(true);
      updateLabelsRef.current?.();
    });
    setIsPaused(true);

    // Adjacency lookup for hover highlighting
    const adjacency = new Set<string>();
    links.forEach(l => {
      adjacency.add(`${l.source}|${l.target}`);
      adjacency.add(`${l.target}|${l.source}`);
    });

    const link = g
      .append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', (d: any) => similarityColor(d.value))
      .attr('stroke-opacity', 0.55)
      .attr('stroke-width', linkWidth)
      .attr('stroke-linecap', 'round')
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d: any) {
        d3.select(this).attr('stroke-opacity', 1).attr('stroke-width', 3);
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          match: d.matchData,
          title: 'Cluster Link',
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        applySelectionRef.current?.(false);
        setTooltip(null);
      })
      .on('click', (event, d: any) => {
        event.stopPropagation();
        onSelectMatch(d.matchData);
      });

    linkSelectionRef.current = link;

    const node = g
      .append('g')
      .selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('r', radiusFor)
      .attr('fill', (d: any) => (d.group === 'alpha' ? WITNESS.alpha : WITNESS.beta))
      .attr('stroke', CHROME.surface)
      .attr('stroke-width', 1.5)
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d: any) {
        node.attr('opacity', (n: any) =>
          n.id === d.id || adjacency.has(`${d.id}|${n.id}`) ? 1 : 0.18
        );
        link.attr('stroke-opacity', (l: any) =>
          l.source.id === d.id || l.target.id === d.id ? 0.95 : 0.06
        );
        hoverIds = new Set(nodes.filter((n: any) => n.id === d.id || adjacency.has(`${d.id}|${n.id}`)).map((n: any) => n.id));
        updateLabels();
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: d.group === 'alpha' ? witnessAlphaName : witnessBetaName,
          subtitle: `"${d.label}"`,
          badge: {
            label: `${d.maxSim.toFixed(1)}%`,
            color: d.group === 'alpha' ? WITNESS.alpha : WITNESS.beta,
          },
          lines: [
            { label: L('viz.net.degree'), value: String(d.degree) },
            { label: L('viz.net.clickNode'), value: L('viz.net.inspectBest'), color: '#93c5fd' },
          ],
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        hoverIds = new Set();
        applySelectionRef.current?.(false);
        updateLabels();
        setTooltip(null);
      })
      .on('click', (event, d: any) => {
        event.stopPropagation();
        if (d.bestMatch) onSelectMatch(d.bestMatch);
      })
      .call(
        d3
          .drag<any, any>()
          .on('start', (event, d) => {
            if (!event.active) {
              simulation.alphaTarget(0.3).restart();
              setIsPaused(false);
            }
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    nodeSelectionRef.current = node;

    // Labels carry a white halo (paint-order: stroke) instead of boxed backgrounds
    const label = g
      .append('g')
      .selectAll('text')
      .data(nodes)
      .join('text')
      .attr('class', 'net-label')
      .text((d: any) => (d.label.length > 18 ? d.label.substring(0, 16) + '…' : d.label))
      .attr('font-size', 10.5)
      .attr('font-weight', 500)
      .attr('fill', INK.secondary)
      .attr('text-anchor', 'middle')
      .attr('stroke', CHROME.surface)
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round')
      .style('paint-order', 'stroke')
      .style('pointer-events', 'none')
      .style('display', showLabels ? null : 'none');

    labelSelectionRef.current = label;

    // Semantic zoom for labels: at the fitted overview only phrases shared by several
    // matches (degree ≥ 2), the selection and the hovered neighbourhood are named;
    // zooming in past 1.3× reveals every label.
    let hoverIds = new Set<string>();
    // Label boxes in graph coordinates (labels scale with the zoom, so overlaps do not depend on it)
    const labelBox = new Map<string, { w: number; h: number }>();
    nodes.forEach((d: any) => {
      const s = d.label.length > 18 ? d.label.substring(0, 16) + '…' : d.label;
      labelBox.set(d.id, { w: estTextW(s, 10.5) + 6, h: 14 });
    });
    // A label stands below its node — or above it, where a label that must be shown (the two
    // phrases of the selected match, the hovered neighbourhood) would otherwise cover another.
    const labelY = (d: any) => (d.labelAbove ? d.y - radiusFor(d) - 6 : d.y + radiusFor(d) + 10);
    // Greedy placement: the selection and the hovered neighbourhood first, then the most connected
    // and most similar phrases; a label that would overlap one already placed stays hidden.
    const updateLabels = () => {
      const sel = selectedRef.current;
      const selIds = sel ? new Set([`A::${sel.sourcePhrase}`, `B::${sel.targetPhrase}`]) : new Set<string>();
      if (!showLabelsRef.current) {
        label.style('display', 'none');
        return;
      }
      const force = (d: any) => selIds.has(d.id) || hoverIds.has(d.id);
      const cand = (nodes as any[]).filter(d => zoomK >= 1.3 || d.degree >= 2 || force(d));
      cand.sort((a, b) => (force(b) ? 1 : 0) - (force(a) ? 1 : 0) || b.degree - a.degree || b.maxSim - a.maxSim);
      const placed: number[][] = [];
      const show = new Set<string>();
      for (const d of cand) {
        const s = labelBox.get(d.id)!;
        const x0 = (d.x ?? 0) - s.w / 2;
        const x1 = x0 + s.w;
        const hits = (y0: number) => placed.some(p => x0 < p[2] && x1 > p[0] && y0 < p[3] && y0 + s.h > p[1]);
        const below = (d.y ?? 0) + radiusFor(d) + 10 - s.h + 3;
        const above = (d.y ?? 0) - radiusFor(d) - 6 - s.h + 3;
        let y0 = below;
        d.labelAbove = false;
        if (hits(below)) {
          if (!force(d)) continue;
          if (!hits(above)) {
            y0 = above;
            d.labelAbove = true;
          }
        }
        placed.push([x0, y0, x1, y0 + s.h]);
        show.add(d.id);
      }
      label.style('display', (d: any) => (show.has(d.id) ? null : 'none')).attr('y', labelY);
    };
    updateLabelsRef.current = updateLabels;


    let tickN = 0;
    const ticked = () => {
      if (++tickN % 6 === 0) updateLabels();
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);
      node.attr('cx', (d: any) => d.x).attr('cy', (d: any) => d.y);
      label.attr('x', (d: any) => d.x).attr('y', labelY);
    };
    simulation.on('tick', ticked);
    ticked();

    // --- View helpers -------------------------------------------------------
    const TOP_RESERVED = 24; // witness keys
    const BOTTOM_RESERVED = 26; // similarity legend
    const applyTransform = (t: d3.ZoomTransform, duration: number) => {
      if (duration > 0) svg.transition().duration(duration).ease(d3.easeCubicInOut).call(zoom.transform, t);
      else svg.call(zoom.transform, t);
    };

    const fitToContent = (duration: number) => {
      if (nodes.length === 0) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      nodes.forEach((n: any) => {
        const r = radiusFor(n);
        const half = Math.max(r, (showLabels ? labelBox.get(n.id)?.w || 0 : 0) / 2);
        x0 = Math.min(x0, n.x - half);
        x1 = Math.max(x1, n.x + half);
        y0 = Math.min(y0, n.y - r);
        y1 = Math.max(y1, n.y + r + (showLabels ? 16 : 0));
      });
      const pad = 14;
      const availH = Math.max(40, height - TOP_RESERVED - BOTTOM_RESERVED - 2 * pad);
      const k = Math.max(0.2, Math.min(2, (width - 2 * pad) / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0)));
      const tx = width / 2 - (k * (x0 + x1)) / 2;
      const ty = (TOP_RESERVED + height - BOTTOM_RESERVED) / 2 - (k * (y0 + y1)) / 2;
      applyTransform(d3.zoomIdentity.translate(tx, ty).scale(k), duration);
    };

    const focusOn = (m: Match, duration: number) => {
      const found = [
        nodes.find((n: any) => n.id === `A::${m.sourcePhrase}`),
        nodes.find((n: any) => n.id === `B::${m.targetPhrase}`),
      ].filter((n: any) => n && Number.isFinite(n.x) && Number.isFinite(n.y));
      if (found.length === 0) return;
      // Freeze physics so the target does not drift away during the camera move
      if (simulationRef.current) {
        simulationRef.current.stop();
        setIsPaused(true);
      }
      let cx: number, cy: number, k: number;
      if (found.length === 2) {
        cx = (found[0].x + found[1].x) / 2;
        cy = (found[0].y + found[1].y) / 2;
        const dist = Math.hypot(found[0].x - found[1].x, found[0].y - found[1].y);
        k = Math.min(2.6, Math.max(1.2, 180 / Math.max(dist, 1)));
      } else {
        cx = found[0].x;
        cy = found[0].y;
        k = 2.0;
      }
      applyTransform(d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-cx, -cy), duration);
    };

    const applySelection = (animate: boolean) => {
      const sel = selectedRef.current;
      const alphaId = sel ? `A::${sel.sourcePhrase}` : null;
      const betaId = sel ? `B::${sel.targetPhrase}` : null;
      const isSelected = (d: any) => !!alphaId && (d.id === alphaId || d.id === betaId);
      const isMatchedLink = (d: any) =>
        !!sel && d.matchData && d.matchData.sourcePhrase === sel.sourcePhrase && d.matchData.targetPhrase === sel.targetPhrase;
      const isConnectedLink = (d: any) => {
        const srcId = typeof d.source === 'object' ? d.source.id : d.source;
        const tgtId = typeof d.target === 'object' ? d.target.id : d.target;
        return srcId === alphaId || tgtId === betaId || srcId === betaId || tgtId === alphaId;
      };
      const tr = (selection: any) => (animate ? selection.transition().duration(350) : selection.interrupt());

      tr(node)
        .attr('stroke', (d: any) => (isSelected(d) ? SELECTION.fill : CHROME.surface))
        .attr('stroke-width', (d: any) => (isSelected(d) ? 3 : 1.5))
        .attr('opacity', (d: any) => (!sel ? 1 : isSelected(d) ? 1 : 0.16));
      tr(link)
        .attr('stroke', (d: any) => {
          if (!sel) return similarityColor(d.value);
          if (isMatchedLink(d)) return SELECTION.fill;
          if (isConnectedLink(d)) return '#f87171';
          return '#cbd5e1';
        })
        .attr('stroke-opacity', (d: any) => {
          if (!sel) return 0.55;
          if (isMatchedLink(d)) return 1;
          if (isConnectedLink(d)) return 0.6;
          return 0.06;
        })
        .attr('stroke-width', (d: any) => (sel && isMatchedLink(d) ? 3.5 : linkWidth(d)));
      tr(label)
        .attr('fill', (d: any) => (isSelected(d) ? SELECTION.ring : INK.secondary))
        .attr('font-weight', (d: any) => (isSelected(d) ? 700 : 500))
        .attr('opacity', (d: any) => (!sel ? 1 : isSelected(d) ? 1 : 0.16));
    };

    fitRef.current = fitToContent;
    focusRef.current = focusOn;
    applySelectionRef.current = (animate: boolean) => {
      applySelection(animate);
      updateLabels();
    };

    // Initial view: keep an existing selection highlighted (e.g. after changing
    // "Top N" or resizing), otherwise frame the whole graph.
    applySelection(false);
    updateLabels();
    if (selectedRef.current) focusOn(selectedRef.current, 0);
    else fitToContent(0);

    // Keys (top-left) and similarity legend (bottom-left) stay fixed while the graph pans
    const keys = svg.append('g').style('pointer-events', 'none');
    const witnessKeys = keys.append('g');
    const keyA = addSwatchLabel(witnessKeys, 4, 10, WITNESS.alpha, clipWitness(witnessAlphaName, width / 2 - 40), { size: 10 });
    const keyAWidth = (keyA.node() as SVGGElement | null)?.getBBox().width ?? 120;
    addSwatchLabel(witnessKeys, 4 + keyAWidth + 16, 10, WITNESS.beta, clipWitness(witnessBetaName, width / 2 - 40), { size: 10 });
    const legend = keys.append('g');
    drawSimilarityLegend(legend, 4, height - 18, { caption: L('viz.net.linkSim') });
    // a plate behind each, so nodes and labels that pan beneath do not run into their text
    for (const g of [witnessKeys, legend]) {
      const bb = (g.node() as SVGGElement | null)?.getBBox();
      if (!bb || !bb.width) continue;
      g.insert('rect', ':first-child')
        .attr('x', bb.x - 4)
        .attr('y', bb.y - 3)
        .attr('width', bb.width + 8)
        .attr('height', bb.height + 6)
        .attr('rx', 3)
        .attr('fill', CHROME.surface)
        .attr('fill-opacity', 0.92);
    }

    return () => {
      simulation.stop();
      svg.interrupt();
    };
    // showLabels is read for the initial fit only; toggling labels must not rebuild the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches, witnessAlphaName, witnessBetaName, maxEdges, dims, L]);

  // Toggle labels without restarting simulation
  useEffect(() => {
    updateLabelsRef.current?.();
  }, [showLabels]);

  // Highlight selected match & auto-zoom (layout rebuilds re-apply this themselves)
  useEffect(() => {
    if (!applySelectionRef.current) return;
    applySelectionRef.current(true);
    if (selectedMatch) focusRef.current?.(selectedMatch, 650);
    else fitRef.current?.(450);
  }, [selectedMatch]);

  const iconBtn =
    'w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 text-[0.75rem] font-sans';

  return (
    <div className="w-full flex flex-col">
      <ChartControlsRow
        left={
          <>
            <span className="text-[0.75rem] text-slate-600 font-sans">{L('viz.net.strongest')}</span>
            <SegmentedControl<string>
              ariaLabel={L('viz.net.count')}
              value={String(maxEdges)}
              onChange={v => setMaxEdges(Number(v))}
              options={[30, 60, 120].map(n => ({ value: String(n), label: String(n) }))}
            />
            <ChipToggle active={showLabels} onClick={() => setShowLabels(s => !s)} title={L('viz.net.labelsHint')}>
              {L('viz.net.labels')}
            </ChipToggle>
          </>
        }
        right={
          <div className="flex items-center gap-1">
            <button type="button" onClick={handleTogglePause} className={iconBtn} title={isPaused ? L('viz.net.rerun') : L('viz.net.pause')} aria-label={isPaused ? L('viz.net.rerun') : L('viz.net.pause')}>
              {isPaused ? '▶' : '❚❚'}
            </button>
            <button type="button" onClick={() => handleZoomBy(1.3)} className={iconBtn} title={L('viz.zoomIn')} aria-label={L('viz.zoomIn')}>+</button>
            <button type="button" onClick={() => handleZoomBy(0.75)} className={iconBtn} title={L('viz.zoomOut')} aria-label={L('viz.zoomOut')}>−</button>
            <button type="button" onClick={handleResetView} className={`${iconBtn} w-auto px-2`} title={L('viz.net.fitHint')}>{L('viz.net.fit')}</button>
          </div>
        }
      />
      <div className="relative w-full overflow-hidden" style={{ height: dims.height }}>
        <div ref={containerRef} className="w-full h-full" />
        {isEmpty && (
          <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-xs font-sans">
            {L('viz.net.empty')}
          </div>
        )}
      </div>
      <div className="mt-1 text-[0.75rem] text-slate-500 font-sans">
        {L('viz.net.hint')}
      </div>
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default NetworkGraph;
