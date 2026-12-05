import React from 'react';
import { Match } from '../types';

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

export const getSimilarityColor = (sim: number): string => {
  if (sim >= 95) return '#1e3a8a'; // Deep royal indigo
  if (sim >= 85) return '#2563eb'; // Vibrant blue
  if (sim >= 70) return '#0d9488'; // Teal
  return '#d97706'; // Warm amber
};

export const getSimilarityBg = (sim: number): string => {
  if (sim >= 95) return '#eef2ff';
  if (sim >= 85) return '#eff6ff';
  if (sim >= 70) return '#f0fdfa';
  return '#fffbeb';
};

/**
 * Rich floating HTML tooltip for all D3 visualizations.
 * Positioned via fixed coordinates so it never clips inside overflow:hidden containers.
 */
const ChartTooltip: React.FC<ChartTooltipProps> = ({
  tooltip,
  witnessAlphaName = 'Source',
  witnessBetaName = 'Target',
}) => {
  if (!tooltip || !tooltip.visible) return null;

  // Keep tooltip within viewport bounds
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const maxWidth = 300;
  const left = tooltip.x + 16 + maxWidth > vw ? Math.max(8, tooltip.x - maxWidth - 12) : tooltip.x + 14;
  const top = tooltip.y + 160 > vh ? Math.max(8, tooltip.y - 140) : tooltip.y + 14;

  const m = tooltip.match;

  return (
    <div
      className="fixed z-[9999] pointer-events-none transition-opacity duration-75"
      style={{ left, top, maxWidth }}
    >
      <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-md shadow-2xl border border-slate-700/80 px-3 py-2.5 text-[11px] leading-snug">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-slate-700/70">
          <span className="font-bold text-slate-100 truncate">
            {tooltip.title || (m ? 'Parallel Match' : '')}
          </span>
          {(tooltip.badge || m) && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0"
              style={{
                backgroundColor: tooltip.badge ? tooltip.badge.color : getSimilarityColor(m!.similarity),
                color: '#fff',
              }}
            >
              {tooltip.badge ? tooltip.badge.label : `${m!.similarity.toFixed(1)}%`}
            </span>
          )}
        </div>

        {tooltip.subtitle && (
          <div className="text-[10px] text-slate-300 mb-1.5">{tooltip.subtitle}</div>
        )}

        {/* Match phrases */}
        {m && (
          <div className="space-y-1.5">
            <div className="bg-slate-800/80 rounded px-2 py-1 border-l-2 border-blue-400">
              <div className="flex justify-between text-[9px] text-blue-300 font-semibold mb-0.5">
                <span className="truncate max-w-[160px]">{witnessAlphaName}</span>
                <span className="font-mono opacity-80">pos {m.sourcePosition}</span>
              </div>
              <div className="font-coptic text-[11px] text-slate-100 line-clamp-2 break-words">
                "{m.sourcePhrase}"
              </div>
            </div>
            <div className="bg-slate-800/80 rounded px-2 py-1 border-l-2 border-amber-400">
              <div className="flex justify-between text-[9px] text-amber-300 font-semibold mb-0.5">
                <span className="truncate max-w-[160px]">{witnessBetaName}</span>
                <span className="font-mono opacity-80">pos {m.targetPosition}</span>
              </div>
              <div className="font-coptic text-[11px] text-slate-100 line-clamp-2 break-words">
                "{m.targetPhrase}"
              </div>
            </div>
            <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5 font-mono">
              <span>{m.length ? `${m.length} tokens` : ''}</span>
              <span>Click to inspect</span>
            </div>
          </div>
        )}

        {/* Custom key-value lines */}
        {tooltip.lines && tooltip.lines.length > 0 && (
          <div className="space-y-1 mt-1">
            {tooltip.lines.map((line, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-[10px]">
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
};

export default ChartTooltip;
