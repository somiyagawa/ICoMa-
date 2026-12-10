import { RefObject, useLayoutEffect } from 'react';

/**
 * Keeps an absolutely positioned popover (menu, panel, listbox) inside the
 * window. The popover is anchored to its button with CSS (`left-0` or
 * `right-0`); when that would push part of it past the left or right edge —
 * a button near the edge, a narrow window, a larger interface size — it is
 * shifted sideways just enough to fit, and its height is capped at the space
 * left below it so the end of a long panel can be scrolled to.
 *
 * Writes to the element's own style (transform, max-height), so it does not
 * re-render the component. Re-measures on window resize.
 */
export function useKeepInViewport(ref: RefObject<HTMLElement | null>, open: boolean, margin = 8): void {
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = ref.current;
      if (!el) return;
      el.style.transform = '';
      el.style.maxHeight = '';
      const r = el.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      let dx = 0;
      if (r.left < margin) dx = margin - r.left;
      else if (r.right > vw - margin) dx = Math.max(margin - r.left, vw - margin - r.right);
      if (dx) el.style.transform = `translateX(${Math.round(dx)}px)`;
      const room = vh - Math.max(r.top, margin) - margin;
      if (r.height > room) el.style.maxHeight = `${Math.max(160, Math.floor(room))}px`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, ref, margin]);
}
