/**
 * Capture a chart panel as a standalone SVG (vector, with any canvas layer embedded
 * as an image) and as a PNG raster. Used by every report format and the figure ZIP.
 */

export interface Figure {
  slug: string; // file-safe id, e.g. "alignment-flow"
  label: string; // caption
  svg: string; // standalone SVG document
  png: string; // data:image/png;base64,…
  width: number; // CSS pixels
  height: number;
}

/** The chart is the largest SVG in the panel (skips icon SVGs in toolbars). */
export function findChartSVG(container: HTMLElement): SVGSVGElement | null {
  let best: SVGSVGElement | null = null;
  let bestArea = 0;
  container.querySelectorAll('svg').forEach(s => {
    const r = s.getBoundingClientRect();
    let area = r.width * r.height;
    const vb = s.getAttribute('viewBox');
    if (vb) {
      const p = vb.split(/[\s,]+/).map(Number);
      if (p.length === 4) area = Math.max(area, p[2] * p[3]);
    }
    if (area > bestArea) {
      bestArea = area;
      best = s as SVGSVGElement;
    }
  });
  return best;
}

/** Canvas layers (large heatmaps, minimaps) drawn over the SVG become <image> elements. */
export function embedCanvases(container: HTMLElement, svg: SVGSVGElement, clone: SVGElement) {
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

const FONT_STACK = "'EB Garamond','Noto Sans Coptic','Noto Sans','Noto Sans JP','Noto Sans SC','Noto Sans Syriac','Noto Sans Devanagari',serif";

export function serializeChart(container: HTMLElement): { svg: string; width: number; height: number } | null {
  const svg = findChartSVG(container);
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  let w = Math.round(rect.width) || parseInt(svg.getAttribute('width') || '0') || 0;
  let h = Math.round(rect.height) || parseInt(svg.getAttribute('height') || '0') || 0;
  const vb = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number);
  if ((!w || !h) && vb && vb.length === 4) {
    w = w || Math.round(vb[2]);
    h = h || Math.round(vb[3]);
  }
  if (!w || !h) return null;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  // White ground + a font stack, so the file looks the same outside the app
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', '#ffffff');
  clone.insertBefore(bg, clone.firstChild);
  // Text inherits its font from the page; carry the computed font over so the
  // standalone file keeps it (charts that set their own font are unaffected).
  const cs = getComputedStyle(svg);
  clone.setAttribute('font-family', `${cs.fontFamily || ''},${FONT_STACK}`.replace(/^,/, ''));
  if (!clone.getAttribute('font-size') && cs.fontSize) clone.setAttribute('font-size', cs.fontSize);
  embedCanvases(container, svg, clone);
  // hover-only decorations should not end up in a figure
  clone.querySelectorAll('[data-export-ignore]').forEach(n => n.remove());
  return { svg: '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone), width: w, height: h };
}

export function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<string | null> {
  return new Promise(resolve => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    const done = (v: string | null) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    const timer = setTimeout(() => done(null), 10000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const c = document.createElement('canvas');
        c.width = Math.round(width * scale);
        c.height = Math.round(height * scale);
        const ctx = c.getContext('2d');
        if (!ctx) return done(null);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const png = c.toDataURL('image/png');
        done(png && png !== 'data:,' ? png : null);
      } catch {
        done(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    img.src = url;
  });
}

export async function captureFigure(container: HTMLElement, slug: string, label: string): Promise<Figure | null> {
  const s = serializeChart(container);
  if (!s) return null;
  const png = await svgToPng(s.svg, s.width, s.height, 2);
  if (!png) return null;
  return { slug, label, svg: s.svg, png, width: s.width, height: s.height };
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
