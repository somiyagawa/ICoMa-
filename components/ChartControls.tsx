import React, { useState, useEffect, useCallback } from 'react';
import { useTx } from '../services/uiLang';

interface DownloadButtonsProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
}

interface FullscreenButtonProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
}

interface ZoomControlsProps {
  zoom: number;
  onZoomChange: (zoom: number) => void;
}

interface ChartToolbarProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  className?: string;
}

const DownloadIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 8L2 4h3V1h2v3h3L6 8z" fill="currentColor" />
    <path d="M1 10h10v1H1z" fill="currentColor" />
  </svg>
);

const ExpandIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);

const CollapseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" />
    <line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);

const ZoomInIcon = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    <line x1="11" y1="8" x2="11" y2="14" /><line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

const ZoomOutIcon = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

export const ZoomControls: React.FC<ZoomControlsProps> = ({ zoom, onZoomChange }) => {
  const L = useTx();
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 2.0;
  const STEP = 0.1;

  const zoomIn = () => onZoomChange(Math.min(MAX_ZOOM, Math.round((zoom + STEP) * 10) / 10));
  const zoomOut = () => onZoomChange(Math.max(MIN_ZOOM, Math.round((zoom - STEP) * 10) / 10));
  const resetZoom = () => onZoomChange(1.0);

  return (
    <div className="flex items-center gap-0.5">
      <button
        onClick={zoomOut}
        disabled={zoom <= MIN_ZOOM}
        className="text-gray-500 hover:text-academic-blue disabled:opacity-30 disabled:cursor-not-allowed transition-colors p-0.5 rounded-sm hover:bg-gray-100"
        title={L('viz.zoomOut')}
        aria-label={L('viz.zoomOut')}
      >
        <ZoomOutIcon />
      </button>
      <button
        onClick={resetZoom}
        className="text-[0.6875rem] font-bold text-gray-500 hover:text-academic-blue transition-colors px-1 py-0.5 rounded-sm hover:bg-gray-100 min-w-[32px] text-center tabular-nums"
        title={L('viz.zoomReset')}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        onClick={zoomIn}
        disabled={zoom >= MAX_ZOOM}
        className="text-gray-500 hover:text-academic-blue disabled:opacity-30 disabled:cursor-not-allowed transition-colors p-0.5 rounded-sm hover:bg-gray-100"
        title={L('viz.zoomIn')}
        aria-label={L('viz.zoomIn')}
      >
        <ZoomInIcon />
      </button>
    </div>
  );
};

/**
 * Find the largest SVG inside a container, skipping tiny icon SVGs
 * from HelpButton, ZoomControls, DownloadButtons, etc.
 */
function findChartSVG(container: HTMLElement): SVGSVGElement | null {
  const allSvgs = container.querySelectorAll('svg');
  if (allSvgs.length === 0) return null;
  if (allSvgs.length === 1) return allSvgs[0] as SVGSVGElement;
  let best: SVGSVGElement | null = null;
  let bestArea = 0;
  allSvgs.forEach(s => {
    const r = s.getBoundingClientRect();
    const area = r.width * r.height;
    const vb = s.getAttribute('viewBox');
    let vbArea = 0;
    if (vb) {
      const parts = vb.split(/[\s,]+/).map(Number);
      if (parts.length === 4) vbArea = parts[2] * parts[3];
    }
    const maxArea = Math.max(area, vbArea);
    if (maxArea > bestArea) {
      bestArea = maxArea;
      best = s as SVGSVGElement;
    }
  });
  return best;
}

/**
 * Large charts paint marks on a <canvas> layered over the SVG. Exports serialise only
 * the SVG, so copy each overlapping canvas into the clone as an <image>.
 */
function embedCanvases(container: HTMLElement, svg: SVGSVGElement, clone: SVGElement) {
  const svgRect = svg.getBoundingClientRect();
  container.querySelectorAll('canvas').forEach(cv => {
    const r = cv.getBoundingClientRect();
    if (r.width === 0 || r.right < svgRect.left || r.left > svgRect.right || r.bottom < svgRect.top || r.top > svgRect.bottom) return;
    try {
      const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      img.setAttribute('x', String(r.left - svgRect.left));
      img.setAttribute('y', String(r.top - svgRect.top));
      img.setAttribute('width', String(r.width));
      img.setAttribute('height', String(r.height));
      img.setAttribute('href', cv.toDataURL('image/png'));
      clone.appendChild(img);
    } catch {
      /* tainted canvas — skip */
    }
  });
}

export const DownloadButtons: React.FC<DownloadButtonsProps> = ({ containerRef, filename }) => {
  const L = useTx();
  const downloadSVG = () => {
    if (!containerRef.current) return;
    const svg = findChartSVG(containerRef.current);
    if (!svg) return;

    const svgClone = svg.cloneNode(true) as SVGElement;
    if (!svgClone.getAttribute('xmlns')) {
      svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    embedCanvases(containerRef.current, svg, svgClone);
    // Force absolute pixel dimensions
    const rect = svg.getBoundingClientRect();
    if (rect.width > 0) svgClone.setAttribute('width', String(Math.round(rect.width)));
    if (rect.height > 0) svgClone.setAttribute('height', String(Math.round(rect.height)));

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgClone);
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadPNG = () => {
    if (!containerRef.current) return;
    const svg = findChartSVG(containerRef.current);
    if (!svg) return;

    const svgClone = svg.cloneNode(true) as SVGElement;
    svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    embedCanvases(containerRef.current, svg, svgClone);

    const bbox = svg.getBoundingClientRect();
    const scale = 2;
    const w = bbox.width * scale;
    const h = bbox.height * scale;

    svgClone.setAttribute('width', String(Math.round(bbox.width)));
    svgClone.setAttribute('height', String(Math.round(bbox.height)));

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgClone);
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${filename}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(pngUrl);
      });
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <div className="flex items-center gap-0.5">
      <button
        onClick={downloadSVG}
        className="text-[0.6875rem] uppercase font-bold text-gray-500 hover:text-academic-blue transition-colors px-1.5 py-0.5 rounded-sm hover:bg-gray-100 flex items-center gap-1"
        title={L('viz.dlSvg')}
      >
        <DownloadIcon /> SVG
      </button>
      <button
        onClick={downloadPNG}
        className="text-[0.6875rem] uppercase font-bold text-gray-500 hover:text-academic-blue transition-colors px-1.5 py-0.5 rounded-sm hover:bg-gray-100 flex items-center gap-1"
        title={L('viz.dlPng')}
      >
        <DownloadIcon /> PNG
      </button>
    </div>
  );
};

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({ containerRef }) => {
  const L = useTx();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!isFullscreen) {
        if (containerRef.current.requestFullscreen) {
          await containerRef.current.requestFullscreen();
          setIsFullscreen(true);
        }
      } else {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          setIsFullscreen(false);
        }
      }
    } catch (error) {
      console.error('Fullscreen error:', error);
    }
  };

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Also handle Escape key in fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.fullscreenElement) {
        document.exitFullscreen();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isFullscreen]);

  return (
    <>
      <button
        onClick={toggleFullscreen}
        className="text-[0.6875rem] uppercase font-bold text-gray-500 hover:text-academic-blue transition-colors px-1.5 py-0.5 rounded-sm hover:bg-gray-100 flex items-center gap-1"
        title={isFullscreen ? `${L('viz.exitFull')} (Esc)` : L('viz.fullscreen')}
      >
        {isFullscreen ? <CollapseIcon /> : <ExpandIcon />}
        {isFullscreen ? L('viz.exit') : L('viz.full')}
      </button>
      {/* Prominent floating exit bar at bottom when in fullscreen */}
      {isFullscreen && (
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 2147483647,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '10px 0',
            background: 'linear-gradient(0deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.0) 100%)',
            pointerEvents: 'none',
          }}
        >
          <button
            onClick={toggleFullscreen}
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 32px',
              background: '#c9302c',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 700,
              letterSpacing: '0.05em',
              textTransform: 'uppercase' as const,
              cursor: 'pointer',
              boxShadow: '0 -2px 20px rgba(0,0,0,0.4)',
            }}
            title={`${L('viz.exitFull')} (Esc)`}
          >
            <CollapseIcon /> {L('viz.exitFull')}
            <span style={{ fontSize: '10px', opacity: 0.7, marginLeft: '4px', fontWeight: 400 }}>(Esc)</span>
          </button>
        </div>
      )}
    </>
  );
};

const ChartToolbar: React.FC<ChartToolbarProps> = ({ containerRef, filename, className = '' }) => {
  const [zoom, setZoom] = useState(1.0);

  const applyZoom = useCallback((newZoom: number) => {
    setZoom(newZoom);
    if (!containerRef.current) return;
    const container = containerRef.current;

    // Save the original natural height of the container on first zoom
    if (!container.dataset.originalHeight && newZoom !== 1) {
      container.dataset.originalHeight = String(container.getBoundingClientRect().height);
    }

    // Apply zoom to all children except the first (header/h3)
    const children = container.children;
    for (let i = 1; i < children.length; i++) {
      const el = children[i] as HTMLElement;
      if (newZoom !== 1) {
        el.style.transform = `scale(${newZoom})`;
        el.style.transformOrigin = 'top left';
        el.style.width = `${100 / newZoom}%`;
      } else {
        el.style.transform = '';
        el.style.transformOrigin = '';
        el.style.width = '';
      }
    }

    // Constrain the parent container so zoom doesn't cover siblings below.
    // Set a fixed height + overflow:auto so content scrolls within the panel.
    if (newZoom !== 1) {
      const origH = parseFloat(container.dataset.originalHeight || '0');
      if (origH > 0) {
        container.style.maxHeight = `${origH}px`;
        container.style.overflow = 'auto';
      }
    } else {
      container.style.maxHeight = '';
      container.style.overflow = '';
      delete container.dataset.originalHeight;
    }
  }, [containerRef]);

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <ZoomControls zoom={zoom} onZoomChange={applyZoom} />
      <div className="w-px h-3 bg-gray-200"></div>
      <DownloadButtons containerRef={containerRef} filename={filename} />
      <div className="w-px h-3 bg-gray-200"></div>
      <FullscreenButton containerRef={containerRef} />
    </div>
  );
};

export default ChartToolbar;
