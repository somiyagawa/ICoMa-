import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Match } from '../types';
import ChartTooltip, { TooltipState, getSimilarityColor } from './ChartTooltip';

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
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const simulationRef = useRef<d3.Simulation<any, undefined> | null>(null);
  const nodesDataRef = useRef<any[]>([]);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const linkSelectionRef = useRef<any>(null);
  const nodeSelectionRef = useRef<any>(null);
  const labelSelectionRef = useRef<any>(null);
  const labelBgSelectionRef = useRef<any>(null);

  const [isEmpty, setIsEmpty] = useState(false);
  const [maxEdges, setMaxEdges] = useState<number>(60);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 340 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = Math.max(300, el.clientHeight || 340);
      setDims(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleResetView = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(450).ease(d3.easeCubicInOut).call(zoomBehaviorRef.current.transform as any, d3.zoomIdentity);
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
      d3.select(containerRef.current).selectAll('*').remove();
      return;
    }
    setIsEmpty(false);

    d3.select(containerRef.current).selectAll('*').remove();
    const width = dims.width;
    const height = dims.height;

    const svg = d3
      .select(containerRef.current)
      .append('svg')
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
      .on('zoom', event => g.attr('transform', event.transform));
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

    const radiusFor = (d: any) => Math.min(16, 6 + Math.sqrt(d.degree) * 2.4);

    const simulation = d3
      .forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(85))
      .force('charge', d3.forceManyBody().strength(-240))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.05))
      .force('y', d3.forceY(height / 2).strength(0.05))
      .force('collide', d3.forceCollide((d: any) => radiusFor(d) + 18));

    simulationRef.current = simulation;
    setIsPaused(false);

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
      .attr('stroke', (d: any) => getSimilarityColor(d.value))
      .attr('stroke-opacity', 0.45)
      .attr('stroke-width', (d: any) => Math.max(1.2, (d.value - 40) / 14))
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d: any) {
        d3.select(this).attr('stroke-opacity', 1).attr('stroke-width', 3.5);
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
      .on('mouseleave', function (_event, d: any) {
        d3.select(this)
          .attr('stroke-opacity', 0.45)
          .attr('stroke-width', Math.max(1.2, (d.value - 40) / 14));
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
      .attr('fill', (d: any) => (d.group === 'alpha' ? '#2563eb' : '#d97706'))
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseenter', function (event, d: any) {
        node.attr('opacity', (n: any) =>
          n.id === d.id || adjacency.has(`${d.id}|${n.id}`) ? 1 : 0.18
        );
        link.attr('stroke-opacity', (l: any) =>
          l.source.id === d.id || l.target.id === d.id ? 0.95 : 0.06
        );
        setTooltip({
          visible: true,
          x: event.clientX,
          y: event.clientY,
          title: d.group === 'alpha' ? witnessAlphaName : witnessBetaName,
          subtitle: `"${d.label}"`,
          badge: {
            label: `${d.maxSim.toFixed(1)}%`,
            color: d.group === 'alpha' ? '#2563eb' : '#d97706',
          },
          lines: [
            { label: 'Connections (degree)', value: String(d.degree) },
            { label: 'Click node', value: 'Inspect best match', color: '#93c5fd' },
          ],
        });
      })
      .on('mousemove', event => {
        setTooltip(prev => (prev ? { ...prev, x: event.clientX, y: event.clientY } : null));
      })
      .on('mouseleave', () => {
        if (!selectedMatch) {
          node.attr('opacity', 1);
          link.attr('stroke-opacity', 0.45);
        }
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
            if (!event.active) simulation.alphaTarget(0.3).restart();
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

    const labelBg = g
      .append('g')
      .selectAll('rect')
      .data(nodes)
      .join('rect')
      .attr('fill', 'rgba(255,255,255,0.88)')
      .attr('rx', 3)
      .style('pointer-events', 'none')
      .style('display', showLabels ? null : 'none');

    labelBgSelectionRef.current = labelBg;

    const label = g
      .append('g')
      .selectAll('text')
      .data(nodes)
      .join('text')
      .text((d: any) => (d.label.length > 16 ? d.label.substring(0, 14) + '…' : d.label))
      .attr('font-size', '8.5px')
      .attr('fill', '#334155')
      .attr('text-anchor', 'middle')
      .style('pointer-events', 'none')
      .style('display', showLabels ? null : 'none');

    labelSelectionRef.current = label;

    const labelWidths = new Map<string, { w: number; h: number }>();
    label.each(function (this: SVGTextElement, d: any) {
      const bbox = this.getBBox();
      labelWidths.set(d.id, { w: bbox.width + 6, h: bbox.height + 2 });
    });

    labelBg
      .attr('width', (d: any) => labelWidths.get(d.id)?.w || 0)
      .attr('height', (d: any) => labelWidths.get(d.id)?.h || 0);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);
      node.attr('cx', (d: any) => d.x).attr('cy', (d: any) => d.y);
      label.attr('x', (d: any) => d.x).attr('y', (d: any) => d.y + radiusFor(d) + 11);
      labelBg
        .attr('x', (d: any) => d.x - (labelWidths.get(d.id)?.w || 0) / 2)
        .attr('y', (d: any) => d.y + radiusFor(d) + 2);
    });

    // Compact legend
    const legend = svg.append('g').attr('transform', `translate(12, 14)`);
    legend.append('circle').attr('cx', 0).attr('cy', 0).attr('r', 5).attr('fill', '#2563eb');
    legend
      .append('text')
      .attr('x', 10)
      .attr('y', 3.5)
      .text(witnessAlphaName.length > 18 ? witnessAlphaName.slice(0, 16) + '…' : witnessAlphaName)
      .attr('font-size', '9px')
      .attr('fill', '#2563eb')
      .attr('font-weight', 'bold');
    legend.append('circle').attr('cx', 0).attr('cy', 16).attr('r', 5).attr('fill', '#d97706');
    legend
      .append('text')
      .attr('x', 10)
      .attr('y', 19.5)
      .text(witnessBetaName.length > 18 ? witnessBetaName.slice(0, 16) + '…' : witnessBetaName)
      .attr('font-size', '9px')
      .attr('fill', '#d97706')
      .attr('font-weight', 'bold');

    return () => {
      simulation.stop();
    };
  }, [matches, witnessAlphaName, witnessBetaName, maxEdges, dims]);

  // Toggle labels without restarting simulation
  useEffect(() => {
    if (labelSelectionRef.current) labelSelectionRef.current.style('display', showLabels ? null : 'none');
    if (labelBgSelectionRef.current) labelBgSelectionRef.current.style('display', showLabels ? null : 'none');
  }, [showLabels]);

  // Highlight selected match & auto-zoom
  useEffect(() => {
    if (!nodeSelectionRef.current || !linkSelectionRef.current || !labelSelectionRef.current) return;

    const alphaId = selectedMatch ? `A::${selectedMatch.sourcePhrase}` : null;
    const betaId = selectedMatch ? `B::${selectedMatch.targetPhrase}` : null;
    const isSelected = (d: any) => alphaId && (d.id === alphaId || d.id === betaId);

    nodeSelectionRef.current
      .transition()
      .duration(350)
      .attr('stroke', (d: any) => (isSelected(d) ? '#c9302c' : '#ffffff'))
      .attr('stroke-width', (d: any) => (isSelected(d) ? 3.5 : 2))
      .attr('opacity', (d: any) => (!selectedMatch ? 1 : isSelected(d) ? 1 : 0.16));

    const isMatchedLink = (d: any) => {
      if (!selectedMatch) return false;
      const md = d.matchData;
      return md && md.sourcePhrase === selectedMatch.sourcePhrase && md.targetPhrase === selectedMatch.targetPhrase;
    };
    const isConnectedLink = (d: any) => {
      const srcId = typeof d.source === 'object' ? d.source.id : d.source;
      const tgtId = typeof d.target === 'object' ? d.target.id : d.target;
      return srcId === alphaId || tgtId === betaId || srcId === betaId || tgtId === alphaId;
    };

    linkSelectionRef.current
      .transition()
      .duration(350)
      .attr('stroke', (d: any) => {
        if (!selectedMatch) return getSimilarityColor(d.value);
        if (isMatchedLink(d)) return '#c9302c';
        if (isConnectedLink(d)) return '#f87171';
        return '#cbd5e1';
      })
      .attr('stroke-opacity', (d: any) => {
        if (!selectedMatch) return 0.45;
        if (isMatchedLink(d)) return 1;
        if (isConnectedLink(d)) return 0.6;
        return 0.06;
      })
      .attr('stroke-width', (d: any) => {
        if (selectedMatch && isMatchedLink(d)) return 4;
        return Math.max(1.2, (d.value - 40) / 14);
      });

    labelSelectionRef.current
      .transition()
      .duration(350)
      .attr('fill', (d: any) => (isSelected(d) ? '#c9302c' : '#334155'))
      .attr('font-weight', (d: any) => (isSelected(d) ? 'bold' : 'normal'))
      .attr('opacity', (d: any) => (!selectedMatch ? 1 : isSelected(d) ? 1 : 0.16));

    if (selectedMatch && svgRef.current && zoomBehaviorRef.current && nodesDataRef.current.length > 0) {
      if (simulationRef.current) simulationRef.current.stop();
      setTimeout(() => {
        if (!svgRef.current || !zoomBehaviorRef.current) return;
        const alphaNodeZ = nodesDataRef.current.find((n: any) => n.id === alphaId);
        const betaNodeZ = nodesDataRef.current.find((n: any) => n.id === betaId);
        const foundNodes = [alphaNodeZ, betaNodeZ].filter(
          (n: any) => n && typeof n.x === 'number' && !isNaN(n.x) && typeof n.y === 'number' && !isNaN(n.y)
        );
        if (foundNodes.length > 0) {
          const svg = d3.select(svgRef.current);
          const width = dims.width || 600;
          const height = dims.height || 340;
          let cx: number, cy: number, targetScale: number;
          if (foundNodes.length === 2) {
            cx = (foundNodes[0].x + foundNodes[1].x) / 2;
            cy = (foundNodes[0].y + foundNodes[1].y) / 2;
            const dist = Math.hypot(foundNodes[0].x - foundNodes[1].x, foundNodes[0].y - foundNodes[1].y);
            targetScale = Math.min(2.6, Math.max(1.2, 180 / Math.max(dist, 1)));
          } else {
            cx = foundNodes[0].x;
            cy = foundNodes[0].y;
            targetScale = 2.0;
          }
          const transform = d3.zoomIdentity.translate(width / 2, height / 2).scale(targetScale).translate(-cx, -cy);
          svg.transition().duration(650).ease(d3.easeCubicInOut).call(zoomBehaviorRef.current.transform as any, transform);
        }
      }, 80);
    }

    if (!selectedMatch && svgRef.current && zoomBehaviorRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition().duration(450).ease(d3.easeCubicInOut).call(zoomBehaviorRef.current.transform as any, d3.zoomIdentity);
    }
  }, [selectedMatch, dims]);

  return (
    <div className="relative w-full h-[350px] viz-canvas-bg rounded border border-gray-100 overflow-hidden">
      {/* Floating Control Overlay */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-1 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-md px-1.5 py-1 shadow-sm text-[9px]">
        <select
          value={maxEdges}
          onChange={e => setMaxEdges(Number(e.target.value))}
          className="bg-transparent text-gray-600 font-mono font-semibold focus:outline-none cursor-pointer pr-1"
          title="Maximum top matches to display"
        >
          <option value={30}>Top 30</option>
          <option value={60}>Top 60</option>
          <option value={120}>Top 120</option>
        </select>
        <div className="w-px h-3 bg-gray-200" />
        <button
          onClick={() => setShowLabels(s => !s)}
          className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
            showLabels ? 'bg-academic-blue text-white' : 'text-gray-500 hover:bg-gray-100'
          }`}
          title="Toggle phrase labels"
        >
          Labels
        </button>
        <button
          onClick={handleTogglePause}
          className="px-1.5 py-0.5 rounded text-gray-600 hover:bg-gray-100 font-semibold"
          title={isPaused ? 'Resume physics' : 'Pause physics'}
        >
          {isPaused ? '▶' : '⏸'}
        </button>
        <button onClick={() => handleZoomBy(1.3)} className="px-1.5 py-0.5 rounded text-gray-600 hover:bg-gray-100 font-bold" title="Zoom in">+</button>
        <button onClick={() => handleZoomBy(0.75)} className="px-1.5 py-0.5 rounded text-gray-600 hover:bg-gray-100 font-bold" title="Zoom out">−</button>
        <button onClick={handleResetView} className="px-1.5 py-0.5 rounded text-gray-600 hover:bg-gray-100 font-semibold" title="Reset view">Fit</button>
      </div>

      <div ref={containerRef} className="w-full h-full" />
      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-gray-50/70 text-xs">
          No significant reuse clusters detected.
        </div>
      )}
      <ChartTooltip tooltip={tooltip} witnessAlphaName={witnessAlphaName} witnessBetaName={witnessBetaName} />
    </div>
  );
};

export default NetworkGraph;
