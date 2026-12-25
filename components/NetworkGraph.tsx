import React, { useEffect, useId, useRef, useState } from 'react';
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
  // Where each node stood (offset from the centre of the canvas), so that a new layout — after the
  // filters, the number shown, the size or the language change — starts from the old one.
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  // The wording that holds the graph's one tab stop (kept across layouts while it is shown)
  const kbIdRef = useRef<string | null>(null);
  const kbdHintId = useId();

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
  const syncTabStopRef = useRef<(() => void) | null>(null);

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
      syncTabStopRef.current = null;
      d3.select(containerRef.current).selectAll('*').remove();
      return;
    }
    setIsEmpty(false);

    // a wording that had the keyboard focus gets it back in the new layout (after a resize, say)
    const hadFocus = containerRef.current.contains(document.activeElement);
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

    // Labels stand on a layer of their own above the graph, in screen coordinates: they keep their
    // size at every zoom (they used to scale with it — 21 px in a small graph framed at 2×, 5 px in a
    // large one at 0.5×) and are placed beside their own node, clear of the others.
    let zoomT = d3.zoomIdentity;
    let labelFrame = 0;
    // The wording reached by the keyboard: ringed, with a tooltip, both following the view (set below)
    let kbNode: any = null;
    let placeRing: () => void = () => {};
    let followKb: () => void = () => {};
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 6])
      .on('zoom', event => {
        g.attr('transform', event.transform);
        zoomT = event.transform;
        // one placement per frame, however many zoom events arrive
        if (!labelFrame) labelFrame = requestAnimationFrame(() => { labelFrame = 0; updateLabelsRef.current?.(); followKb(); });
      });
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

    // Start from the previous layout: nodes that stay take their old places; a new node is put beside
    // a partner that has one, or else on a ring just outside the kept cloud. The physics then settles
    // the new nodes only (see below), so the graph keeps its shape when a filter changes.
    const cx0 = width / 2;
    const cy0 = height / 2;
    const saved = positionsRef.current;
    let kept = 0;
    nodes.forEach((n: any) => {
      const p = saved.get(n.id);
      if (p) {
        n.x = cx0 + p.x;
        n.y = cy0 + p.y;
        kept++;
      }
    });
    // Too little of the old layout left (another comparison): lay the graph out afresh
    if (kept > 0 && kept < Math.max(2, 0.3 * nodes.length)) {
      nodes.forEach((n: any) => {
        delete n.x;
        delete n.y;
      });
      kept = 0;
    }
    if (kept > 0 && kept < nodes.length) {
      const partners = new Map<string, any[]>();
      const byId = new Map(nodes.map((n: any) => [n.id, n]));
      links.forEach(l => {
        const a = byId.get(l.source);
        const b = byId.get(l.target);
        if (!a || !b) return;
        (partners.get(a.id) || partners.set(a.id, []).get(a.id)!).push(b);
        (partners.get(b.id) || partners.set(b.id, []).get(b.id)!).push(a);
      });
      let rx = 0;
      let ry = 0;
      nodes.forEach((n: any) => {
        if (n.x === undefined) return;
        rx = Math.max(rx, Math.abs(n.x - cx0));
        ry = Math.max(ry, Math.abs(n.y - cy0));
      });
      let ring = 0;
      nodes.forEach((n: any, i: number) => {
        if (n.x !== undefined) return;
        const p = (partners.get(n.id) || []).find((q: any) => q.x !== undefined);
        const a = (i + 1) * 2.399963; // golden angle: spread, and the same for the same input
        if (p) {
          n.x = p.x + 30 * Math.cos(a);
          n.y = p.y + 30 * Math.sin(a);
        } else {
          const b = ring++ * 2.399963;
          n.x = cx0 + (rx + 40) * Math.cos(b);
          n.y = cy0 + (ry + 40) * Math.sin(b);
        }
      });
    }
    const savePositions = () => {
      if (saved.size > 1500) saved.clear();
      nodes.forEach((n: any) => {
        if (Number.isFinite(n.x) && Number.isFinite(n.y)) saved.set(n.id, { x: n.x - cx0, y: n.y - cy0 });
      });
    };

    const radiusFor = (d: any) => Math.min(12, 4.5 + Math.sqrt(d.degree) * 1.8);
    // Link weight follows similarity (1px at ≤60%, 2.5px at 100%)
    const linkWidth = (d: any) => 1 + Math.max(0, Math.min(1, (d.value - 60) / 40)) * 1.5;

    // Layout tuned for typical results (dozens of mostly disjoint α–β pairs).
    // The former strong, unbounded repulsion (−240) spread 60 pairs over ~1450×1450 px,
    // so on a 650×350 canvas only ~1 node in 8 was visible. Bounded charge plus
    // aspect-aware centring keeps the cloud compact and canvas-shaped.
    const aspect = width / Math.max(1, height);
    // (on a canvas taller than wide — a phone — the cloud is drawn tall, not round in the middle)
    const strengthY = Math.max(0.03, Math.min(0.16, 0.16 * aspect * aspect));
    const strengthX = Math.max(0.03, Math.min(0.16, 0.16 / (aspect * aspect)));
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
    // Nodes that keep their places are held there while the new ones find room among them (with
    // nothing new, nothing moves); ▶ runs the physics over all of them again.
    if (kept > 0) {
      nodes.forEach((n: any) => {
        if (saved.has(n.id)) {
          n.fx = n.x;
          n.fy = n.y;
        }
      });
    }
    const startAlpha = kept === 0 ? 1 : kept < nodes.length ? 0.5 : 0;
    simulation.alpha(startAlpha);
    const settleTicks = startAlpha > 0 ? Math.ceil(Math.log(simulation.alphaMin() / startAlpha) / Math.log(1 - simulation.alphaDecay())) : 0;
    for (let i = 0; i < settleTicks; i++) simulation.tick();
    nodes.forEach((n: any) => {
      n.fx = null;
      n.fy = null;
    });
    savePositions();
    simulation.on('end', () => {
      setIsPaused(true);
      savePositions();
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
          title: L('viz.tip.match'),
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
      .attr('data-group', (d: any) => d.group)
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d: any) {
        highlightAround(d);
        setTooltip(nodeTip(d, event.clientX, event.clientY, false));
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
            savePositions();
          })
      );

    nodeSelectionRef.current = node;

    // A wording and its neighbours stand out, the rest fade (pointer and keyboard alike)
    function highlightAround(d: any) {
      node.attr('opacity', (n: any) => (n.id === d.id || adjacency.has(`${d.id}|${n.id}`) ? 1 : 0.18));
      link.attr('stroke-opacity', (l: any) => (l.source.id === d.id || l.target.id === d.id ? 0.95 : 0.06));
      hoverIds = new Set(nodes.filter((n: any) => n.id === d.id || adjacency.has(`${d.id}|${n.id}`)).map((n: any) => n.id));
      updateLabels();
    }
    function nodeTip(d: any, x: number, y: number, keyboard: boolean): TooltipState {
      return {
        visible: true,
        x,
        y,
        title: d.group === 'alpha' ? witnessAlphaName : witnessBetaName,
        subtitle: `"${d.label}"`,
        badge: {
          label: `${d.maxSim.toFixed(1)}%`,
          color: d.group === 'alpha' ? WITNESS.alpha : WITNESS.beta,
        },
        lines: [
          { label: L('viz.net.degree'), value: String(d.degree) },
          { label: keyboard ? L('viz.net.enterKey') : L('viz.net.clickNode'), value: L('viz.net.inspectBest'), color: '#93c5fd' },
        ],
      };
    }

    // Labels carry a white halo (paint-order: stroke) instead of boxed backgrounds. They are drawn on
    // a layer of their own (screen coordinates, above the graph, below the keys' plates).
    const shortLabel = (d: any) => (d.label.length > 18 ? d.label.substring(0, 16) + '…' : d.label);
    const LABEL_SIZE = 10.5;
    const LABEL_H = 14;
    const labelLayer = svg.append('g').attr('class', 'net-labels').style('pointer-events', 'none');
    const label = labelLayer
      .selectAll('text')
      .data(nodes)
      .join('text')
      .attr('class', 'net-label')
      .text(shortLabel)
      .attr('font-size', LABEL_SIZE)
      .attr('font-weight', 500)
      .attr('fill', INK.secondary)
      .attr('text-anchor', 'start')
      .attr('stroke', CHROME.surface)
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round')
      .style('paint-order', 'stroke')
      .style('pointer-events', 'none')
      .style('display', 'none');

    labelSelectionRef.current = label;

    // Every node in view may be named; the selection and the hovered neighbourhood come first, then
    // phrases shared by several matches. Zooming in makes room for more.
    let hoverIds = new Set<string>();
    // Label boxes in screen pixels, measured once (estimated where the figure is not laid out); bold,
    // for the selection, is a little wider: 8 % allowed
    const labelW = new Map<string, number>();
    label.style('display', null).each(function (d: any) {
      let w = 0;
      try {
        w = (this as SVGTextElement).getComputedTextLength();
      } catch {
        w = 0;
      }
      const est = estTextW(shortLabel(d), LABEL_SIZE);
      labelW.set(d.id, (w > 0 ? Math.max(w, est * 0.5) : est) * 1.08 + 6);
    });
    label.style('display', 'none');
    // Areas a label must leave free: the witness keys (top) and the similarity legend (bottom)
    let reserved: number[][] = [];
    const sx = (d: any) => zoomT.applyX(d.x ?? 0);
    const sy = (d: any) => zoomT.applyY(d.y ?? 0);
    const boxHitsCircle = (b: number[], x: number, y: number, r: number) => {
      const qx = Math.max(b[0], Math.min(x, b[2]));
      const qy = Math.max(b[1], Math.min(y, b[3]));
      return (qx - x) * (qx - x) + (qy - y) * (qy - y) < r * r;
    };
    // labels keep a little air between them (4 px across, 2 px down), so that a column of labels
    // does not read as one block
    const boxesMeet = (a: number[], b: number[]) => a[0] < b[2] + 4 && a[2] + 4 > b[0] && a[1] < b[3] + 2 && a[3] + 2 > b[1];
    // does the segment (x1,y1)–(x2,y2) pass through the box? (Liang–Barsky)
    const segHitsBox = (b: number[], x1: number, y1: number, x2: number, y2: number) => {
      if (Math.max(x1, x2) < b[0] || Math.min(x1, x2) > b[2] || Math.max(y1, y2) < b[1] || Math.min(y1, y2) > b[3]) return false;
      const dx = x2 - x1;
      const dy = y2 - y1;
      let t0 = 0;
      let t1 = 1;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - b[0], b[2] - x1, y1 - b[1], b[3] - y1];
      for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return false;
          continue;
        }
        const t = q[i] / p[i];
        if (p[i] < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
        if (t0 > t1) return false;
      }
      return true;
    };
    // Greedy placement, in screen pixels: the selection and the hovered neighbourhood first, then the
    // most connected and most similar phrases. Each label tries eight places around its own node —
    // below, above, right, left, then the four corners — and takes the first that covers no node, no
    // other label and no key, preferring one that no link crosses. A label without room stays hidden,
    // unless it must be shown (it then takes the place with the fewest collisions).
    const updateLabels = () => {
      const sel = selectedRef.current;
      const selIds = sel ? new Set([`A::${sel.sourcePhrase}`, `B::${sel.targetPhrase}`]) : new Set<string>();
      if (!showLabelsRef.current) {
        label.style('display', 'none');
        return;
      }
      const k = zoomT.k;
      const force = (d: any) => selIds.has(d.id) || hoverIds.has(d.id);
      const circles = (nodes as any[]).map(d => ({ x: sx(d), y: sy(d), r: radiusFor(d) * k + 2 }));
      const segs = (links as any[]).map(l => [sx(l.source), sy(l.source), sx(l.target), sy(l.target)]);
      const inView = (d: any, i: number) => {
        const c = circles[i];
        return c.x > -c.r && c.x < width + c.r && c.y > -c.r && c.y < height + c.r;
      };
      const idx = new Map((nodes as any[]).map((d, i) => [d.id, i]));
      const cand = (nodes as any[]).filter((d, i) => inView(d, i));
      cand.sort((a, b) => (force(b) ? 1 : 0) - (force(a) ? 1 : 0) || b.degree - a.degree || b.maxSim - a.maxSim);
      const placed: number[][] = reserved.slice();
      const show = new Set<string>();
      for (const d of cand) {
        const own = idx.get(d.id)!;
        const { x, y, r } = circles[own];
        const R = r - 2;
        const w = labelW.get(d.id)!;
        const h = LABEL_H;
        const dg = R * 0.75;
        // [left, top, anchor]: a label left of its node ends at the node, one to the right begins
        // there, one above or below is centred on it (so that the text, not only its box, is close)
        const spots: [number, number, 'start' | 'middle' | 'end'][] = [
          [x - w / 2, y + R + 2, 'middle'],
          [x - w / 2, y - R - 2 - h, 'middle'],
          [x + R + 4, y - h / 2, 'start'],
          [x - R - 4 - w, y - h / 2, 'end'],
          [x + dg + 2, y + dg, 'start'],
          [x - dg - 2 - w, y + dg, 'end'],
          [x + dg + 2, y - dg - h, 'start'],
          [x - dg - 2 - w, y - dg - h, 'end'],
        ];
        let best: number[] | null = null;
        let bestAnchor: 'start' | 'middle' | 'end' = 'middle';
        let bestCost = Infinity;
        let fallback: number[] | null = null;
        let fallbackAnchor: 'start' | 'middle' | 'end' = 'middle';
        let fallbackCost = Infinity;
        for (let s = 0; s < spots.length; s++) {
          const b = [spots[s][0], spots[s][1], spots[s][0] + w, spots[s][1] + h];
          // collisions: the edge of the canvas, labels already placed, nodes (counted in full only for
          // a label that must be shown, which may need the least bad place)
          const must = force(d);
          let hard = b[0] < 0 || b[2] > width || b[1] < 0 || b[3] > height ? 1 : 0;
          for (let j = 0; j < placed.length && (must || !hard); j++) if (boxesMeet(b, placed[j])) hard++;
          // (the eight places stand clear of the label's own node by construction)
          for (let j = 0; j < circles.length && (must || !hard); j++) if (j !== own && boxHitsCircle(b, circles[j].x, circles[j].y, circles[j].r)) hard++;
          if (hard > 0) {
            if (hard < fallbackCost) {
              fallbackCost = hard;
              fallback = b;
              fallbackAnchor = spots[s][2];
            }
            continue;
          }
          let crossings = 0;
          for (const sg of segs) if (segHitsBox(b, sg[0], sg[1], sg[2], sg[3])) crossings++;
          const cost = crossings + s * 0.01;
          if (cost < bestCost) {
            bestCost = cost;
            best = b;
            bestAnchor = spots[s][2];
          }
          if (crossings === 0) break;
        }
        const b = best || (force(d) ? fallback : null);
        if (!b) continue;
        const anchor = best ? bestAnchor : fallbackAnchor;
        placed.push(b);
        d.la = anchor;
        d.lx = (anchor === 'start' ? b[0] + 3 : anchor === 'end' ? b[2] - 3 : (b[0] + b[2]) / 2) - x;
        d.ly = b[1] - y;
        show.add(d.id);
      }
      label
        .style('display', (d: any) => (show.has(d.id) ? null : 'none'))
        .attr('text-anchor', (d: any) => d.la || 'middle')
        .attr('x', (d: any) => (show.has(d.id) ? sx(d) + d.lx : 0))
        .attr('y', (d: any) => (show.has(d.id) ? sy(d) + d.ly + 10.5 : 0));
      placeRing();
    };
    // Between two placements (while the physics runs) a label keeps its place beside its node
    const followNodes = () => {
      label
        .filter((d: any) => d.lx !== undefined)
        .attr('x', (d: any) => sx(d) + d.lx)
        .attr('y', (d: any) => sy(d) + d.ly + 10.5);
      placeRing();
    };
    updateLabelsRef.current = updateLabels;


    let tickN = 0;
    const ticked = () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);
      node.attr('cx', (d: any) => d.x).attr('cy', (d: any) => d.y);
      if (++tickN % 6 === 0) updateLabels();
      else followNodes();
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
        x0 = Math.min(x0, n.x - r);
        x1 = Math.max(x1, n.x + r);
        y0 = Math.min(y0, n.y - r);
        y1 = Math.max(y1, n.y + r);
      });
      // labels keep their size in pixels: leave room for them around the nodes
      const labelsOn = showLabelsRef.current;
      const padX = 14 + (labelsOn ? Math.min(60, width * 0.1, Math.max(0, ...Array.from(labelW.values())) / 2) : 0);
      const padY = 14 + (labelsOn ? LABEL_H + 2 : 0);
      const availW = Math.max(40, width - 2 * padX);
      const availH = Math.max(40, height - TOP_RESERVED - BOTTOM_RESERVED - 2 * padY);
      const k = Math.max(0.2, Math.min(2, availW / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0)));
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
      node.attr('aria-pressed', (d: any) => (isSelected(d) ? 'true' : 'false'));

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

    // --- Keyboard -------------------------------------------------------------
    // The graph is one tab stop (a roving tabindex): Tab enters at the wording last visited, else at
    // the selected match's α wording, else at the strongest. The arrow keys move to the nearest
    // wording in that direction (the view follows), Home to the strongest; Enter or Space selects its
    // strongest match, as a click does; Esc clears the selection. The wording so reached is ringed,
    // named with its neighbours and described in a tooltip; screen readers read its name.
    const nodeById = new Map<string, any>((nodes as any[]).map(n => [n.id, n]));
    const witnessOf = (d: any) => (d.group === 'alpha' ? witnessAlphaName : witnessBetaName);
    svg
      .attr('role', 'group')
      .attr('aria-label', L('viz.net.graphAria', { n: nodes.length, m: links.length }))
      .attr('aria-describedby', kbdHintId);
    node
      .attr('role', 'button')
      .attr('data-node-id', (d: any) => d.id)
      .attr('aria-label', (d: any) => L('viz.net.nodeAria', { w: witnessOf(d), p: d.label, n: d.degree, s: d.maxSim.toFixed(1) }))
      // the ring below marks the focus at every zoom (an outline would be the node's box)
      .style('outline', 'none', 'important');
    const setTabStop = (id: string | null) => {
      const sel = selectedRef.current;
      const selA = sel ? `A::${sel.sourcePhrase}` : null;
      const target = id && nodeById.has(id) ? id : selA && nodeById.has(selA) ? selA : (nodes[0] as any).id;
      kbIdRef.current = target;
      node.attr('tabindex', (d: any) => (d.id === target ? 0 : -1));
    };
    setTabStop(kbIdRef.current);
    // a match selected elsewhere: Tab enters the graph at its α wording
    syncTabStopRef.current = () => {
      const sel = selectedRef.current;
      if (!sel || (svg.node() as SVGSVGElement).contains(document.activeElement)) return;
      setTabStop(`A::${sel.sourcePhrase}`);
    };
    const ring = svg
      .append('circle')
      .attr('class', 'net-focus-ring')
      .attr('fill', 'none')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 2.5)
      .style('pointer-events', 'none')
      .style('display', 'none');
    placeRing = () => {
      if (!kbNode) return;
      ring.attr('cx', sx(kbNode)).attr('cy', sy(kbNode)).attr('r', radiusFor(kbNode) * zoomT.k + 4);
    };
    const tipPoint = (d: any) => {
      const r = (svg.node() as SVGSVGElement).getBoundingClientRect();
      const fx = r.width / width || 1;
      const fy = r.height / height || 1;
      return { x: r.left + (sx(d) + radiusFor(d) * zoomT.k) * fx, y: r.top + sy(d) * fy };
    };
    followKb = () => {
      if (!kbNode) return;
      placeRing();
      const p = tipPoint(kbNode);
      setTooltip(prev => (prev ? { ...prev, x: p.x, y: p.y } : prev));
    };
    // Bring a wording that lies outside the frame (or under the keys) into view, at the same zoom
    const reveal = (d: any) => {
      const x = sx(d);
      const y = sy(d);
      const m = 30;
      if (x >= m && x <= width - m && y >= TOP_RESERVED + m && y <= height - BOTTOM_RESERVED - m) return;
      const k = zoomT.k;
      applyTransform(d3.zoomIdentity.translate(width / 2 - k * d.x, (TOP_RESERVED + height - BOTTOM_RESERVED) / 2 - k * d.y).scale(k), 300);
    };
    // The nearest wording in a direction: ahead of this one, the distance ahead plus twice and a half
    // the distance aside (so that a wording straight ahead wins over a nearer one far to the side)
    const nearestToward = (d: any, ux: number, uy: number) => {
      let best: any = null;
      let bestCost = Infinity;
      for (const n of nodes as any[]) {
        if (n === d) continue;
        const dx = n.x - d.x;
        const dy = n.y - d.y;
        const ahead = dx * ux + dy * uy;
        if (ahead <= 0.5) continue;
        const cost = ahead + 2.5 * Math.abs(dx * uy - dy * ux);
        if (cost < bestCost) {
          bestCost = cost;
          best = n;
        }
      }
      return best;
    };
    const DIRS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    node
      .on('focus', function (_event: FocusEvent, d: any) {
        setTabStop(d.id);
        // a click also focuses the node: the ring and the tooltip are for the keyboard only
        let byKeyboard = true;
        try {
          byKeyboard = (this as Element).matches(':focus-visible');
        } catch {
          byKeyboard = true;
        }
        if (!byKeyboard) return;
        kbNode = d;
        ring.style('display', null);
        placeRing();
        highlightAround(d);
        reveal(d);
        const p = tipPoint(d);
        setTooltip(nodeTip(d, p.x, p.y, true));
      })
      .on('blur', () => {
        if (!kbNode) return;
        kbNode = null;
        ring.style('display', 'none');
        hoverIds = new Set();
        applySelectionRef.current?.(false);
        setTooltip(null);
      })
      .on('keydown', (event: KeyboardEvent, d: any) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        let next: any = null;
        const dir = DIRS[event.key];
        if (dir) next = nearestToward(d, dir[0], dir[1]);
        else if (event.key === 'Home') next = nodes[0];
        else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          if (d.bestMatch) onSelectMatch(d.bestMatch);
          return;
        } else if (event.key === 'Escape') {
          if (!selectedRef.current) return;
          event.preventDefault();
          event.stopPropagation();
          onSelectMatch(null);
          return;
        } else return;
        // the page's arrow keys step through the matches: not while a wording has the focus
        event.preventDefault();
        event.stopPropagation();
        if (!next || next === d) return;
        const el = node.filter((n: any) => n === next).node() as SVGCircleElement | null;
        el?.focus({ preventScroll: true });
      });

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
      reserved.push([bb.x - 6, bb.y - 5, bb.x + bb.width + 6, bb.y + bb.height + 5]);
    }
    svg.attr('data-kept-positions', kept);

    // Initial view: keep an existing selection highlighted (e.g. after changing
    // "Top N" or resizing), otherwise frame the whole graph.
    applySelection(false);
    if (selectedRef.current) focusOn(selectedRef.current, 0);
    else fitToContent(0);
    updateLabels();
    if (hadFocus) {
      const el = node.filter((n: any) => n.id === kbIdRef.current).node() as SVGCircleElement | null;
      el?.focus({ preventScroll: true });
    }

    return () => {
      simulation.stop();
      savePositions();
      if (labelFrame) cancelAnimationFrame(labelFrame);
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
    syncTabStopRef.current?.();
    if (selectedMatch) focusRef.current?.(selectedMatch, 650);
    else fitRef.current?.(450);
  }, [selectedMatch]);

  const iconBtn =
    'w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 text-[0.75rem] font-sans';

  return (
    <div className="w-full flex flex-col" data-testid="network-graph">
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
      {/* how to use the graph from the keyboard (also the graph's description for screen readers) */}
      <div id={kbdHintId} className="hidden sm:block mt-0.5 text-[0.75rem] text-slate-500 font-sans" data-testid="network-kbd-hint">
        {L('viz.net.keys')}
      </div>
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default NetworkGraph;
