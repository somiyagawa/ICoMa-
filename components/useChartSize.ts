import { RefObject, useEffect, useState } from 'react';

export interface ChartSize {
  width: number;
  height: number;
}

/**
 * Width-driven chart sizing shared by all D3 panels.
 *
 * - Width follows the container (ResizeObserver).
 * - Height is a fixed base value so the SVG never feeds back into its own
 *   container height (the vertical ResizeObserver loop fixed in c7a5aae).
 * - When the panel is shown in native fullscreen, the height grows to fill the
 *   space below the chart, so "Full" mode no longer leaves half the screen empty.
 *   This is safe from feedback loops because the value depends on the
 *   fullscreen element and the chart's top offset, not on the chart's own height.
 */
export function useChartSize(
  ref: RefObject<HTMLElement | null>,
  baseHeight: number,
  { growInFullscreen = true, minWidth = 80, reserveBottom = 84 } = {}
): ChartSize {
  const [size, setSize] = useState<ChartSize>({ width: 0, height: baseHeight });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const w = Math.floor(el.clientWidth);
      let h = baseHeight;
      const fs = document.fullscreenElement as HTMLElement | null;
      if (growInFullscreen && fs && fs !== el && fs.contains(el)) {
        const top = el.getBoundingClientRect().top - fs.getBoundingClientRect().top + fs.scrollTop;
        h = Math.max(baseHeight, Math.floor(fs.clientHeight - top - reserveBottom));
      }
      if (w > minWidth) {
        setSize(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    // Fullscreen layout settles a frame after the event fires.
    const onFullscreenChange = () => requestAnimationFrame(measure);

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      ro.disconnect();
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [ref, baseHeight, growInFullscreen, minWidth, reserveBottom]);

  return size;
}

export default useChartSize;
