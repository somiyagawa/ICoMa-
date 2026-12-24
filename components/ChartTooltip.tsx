import React from 'react';
import { createPortal } from 'react-dom';
import { color as d3color } from 'd3';
import { Match } from '../types';
import { similarityColor } from './chartTheme';
import { useTx } from '../services/uiLang';
import { useRefs } from '../services/workspace';
import { matchRefs } from '../services/refs';

export interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  match?: Match;
  title?: string;
  subtitle?: string;
  badge?: { label: string; color: string };
  lines?: { label: string; value: string; color?: string }[];
}

interface ChartTooltipProps {
  tooltip: TooltipState | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
}

/** @deprecated kept for existing imports — use `similarityColor` from ./chartTheme. */
export const getSimilarityColor = (sim: number): string => similarityColor(sim);

export const getSimilarityBg = (sim: number): string => {
  // Very light tint of the same teal ramp (for chips / row backgrounds)
  const c = d3color(similarityColor(sim));
  if (!c) return '#f0faf8';
  c.opacity = 0.12;
  return c.formatRgb();
};

/** Text colour that stays legible on a similarity-ramp fill. */
const onSimilarityFill = (sim: number) => (sim < 70 ? '#0b2f29' : '#ffffff');

/**
 * Rich floating HTML tooltip for all D3 visualizations.
 * Positioned via fixed (viewport) coordinates so it never clips inside overflow:hidden containers.
 *
 * Rendered through a portal: any ancestor with a CSS transform (the results
 * container's fade-in animation, the per-panel zoom `scale()`) turns
 * `position: fixed` into "fixed to that ancestor", which pushed tooltips far
 * off-screen once the page was scrolled. In native fullscreen the portal
 * target is the fullscreen element, because anything outside it is hidden.
 */
const ChartTooltip: React.FC<ChartTooltipProps> = ({
  tooltip,
  witnessAlphaName = 'Source',
  witnessBetaName = 'Target',
}) => {
  const L = useTx();
  const { refA, refB } = useRefs();
  if (!tooltip || !tooltip.visible) return null;

  // Keep tooltip within viewport bounds
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const maxWidth = 300;
  const left = tooltip.x + 16 + maxWidth > vw ? Math.max(8, tooltip.x - maxWidth - 12) : tooltip.x + 14;
  const top = tooltip.y + 160 > vh ? Math.max(8, tooltip.y - 140) : tooltip.y + 14;

  const m = tooltip.match;
  // Each witness's place as the cards cite it: by its references (1:3, l. 12, 1:3–5) where it has
  // them, else by the siglum and the number of the first word, counted from 1 (it was the token
  // index, counted from 0: “pos 12”).
  const refs = m ? matchRefs(m, refA, refB) : {};
  const placeA = m ? refs.a ?? `α ${m.sourcePosition + 1}` : '';
  const placeB = m ? refs.b ?? `β ${m.targetPosition + 1}` : '';

  const portalTarget =
    typeof document !== 'undefined'
      ? ((document.fullscreenElement as HTMLElement | null) || document.body)
      : null;

  const node = (
    <div
      className="fixed z-[9999] pointer-events-none transition-opacity duration-75 font-sans"
      style={{ left, top, maxWidth }}
    >
      <div data-testid="chart-tooltip" className="bg-slate-900/95 backdrop-blur-md text-white rounded-md shadow-2xl border border-slate-700/80 px-3 py-2.5 text-[0.75rem] leading-snug">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-slate-700/70">
          <span className="font-bold text-slate-100 truncate">
            {tooltip.title || (m ? L('viz.tip.match') : '')}
          </span>
          {(tooltip.badge || m) && (
            <span
              className="px-1.5 py-0.5 rounded text-[0.71875rem] font-mono font-bold shrink-0"
              style={{
                backgroundColor: tooltip.badge ? tooltip.badge.color : similarityColor(m!.similarity),
                color: tooltip.badge ? '#fff' : onSimilarityFill(m!.similarity),
              }}
            >
              {tooltip.badge ? tooltip.badge.label : `${m!.similarity.toFixed(1)}%`}
            </span>
          )}
        </div>

        {tooltip.subtitle && (
          <div className="text-[0.71875rem] text-slate-300 mb-1.5">{tooltip.subtitle}</div>
        )}

        {/* Match phrases */}
        {m && (
          <div className="space-y-1.5">
            <div className="bg-slate-800/80 rounded px-2 py-1 border-l-2 border-blue-400">
              <div className="flex justify-between text-[0.6875rem] text-blue-300 font-semibold mb-0.5">
                <span className="truncate max-w-[160px]">{witnessAlphaName}</span>
                <span className={`opacity-80 shrink-0 ${refs.a ? 'font-sans tabular-nums' : 'font-mono'}`} data-testid="tip-place-a">{placeA}</span>
              </div>
              <div className="font-coptic text-[0.75rem] text-slate-100 line-clamp-2 break-words">
                "{m.sourcePhrase}"
              </div>
            </div>
            <div className="bg-slate-800/80 rounded px-2 py-1 border-l-2 border-amber-400">
              <div className="flex justify-between text-[0.6875rem] text-amber-300 font-semibold mb-0.5">
                <span className="truncate max-w-[160px]">{witnessBetaName}</span>
                <span className={`opacity-80 shrink-0 ${refs.b ? 'font-sans tabular-nums' : 'font-mono'}`} data-testid="tip-place-b">{placeB}</span>
              </div>
              <div className="font-coptic text-[0.75rem] text-slate-100 line-clamp-2 break-words">
                "{m.targetPhrase}"
              </div>
            </div>
            <div className="flex items-center justify-between text-[0.6875rem] text-slate-400 pt-0.5 font-mono">
              <span>{m.length ? L('viz.nTokens', { n: m.length }) : ''}</span>
              <span>{L('viz.clickInspect')}</span>
            </div>
          </div>
        )}

        {/* Custom key-value lines */}
        {tooltip.lines && tooltip.lines.length > 0 && (
          <div className="space-y-1 mt-1">
            {tooltip.lines.map((line, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-[0.71875rem]">
                <span className="text-slate-400">{line.label}</span>
                <span className="font-mono font-semibold" style={{ color: line.color || '#f8fafc' }}>
                  {line.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return portalTarget ? createPortal(node, portalTarget) : node;
};

export default ChartTooltip;
