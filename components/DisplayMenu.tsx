import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';
import { useKeepInViewport } from './useKeepInViewport';

/** Interface sizes offered (CSS --ui-scale: every rem-based size scales with it). */
export const UI_SCALES = [0.9, 1, 1.12, 1.25] as const;

/** Font, size and layout preferences behind one header button. */
const DisplayMenu: React.FC<{
  lang: Language;
  fonts: { value: string; label: string }[];
  fontFamily: string;
  setFontFamily: (v: string) => void;
  fontSize: number;
  setFontSize: (f: (s: number) => number) => void;
  uiScale: number;
  setUiScale: (v: number) => void;
  onReset: () => void;
  autoCollapse: boolean;
  setAutoCollapse: (v: boolean) => void;
}> = ({ lang, fonts, fontFamily, setFontFamily, fontSize, setFontSize, uiScale, setUiScale, onReset, autoCollapse, setAutoCollapse }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useKeepInViewport(panel, open);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        data-testid="display-menu"
        title={tx(lang, 'disp.title')}
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-[0.75rem] font-semibold transition-colors"
      >
        <span className="font-serif text-[0.875rem] leading-none">Aa</span>
        <span className="hidden lg:inline">{tx(lang, 'disp.button')}</span>
      </button>
      {open && (
        <div ref={panel} className="absolute left-0 mt-1.5 z-50 w-[18rem] max-w-[calc(100vw-1rem)] overflow-y-auto bg-white text-academic-blue border border-gray-200 rounded-md shadow-xl p-3 flex flex-col gap-3 font-sans" data-testid="display-panel">
          <div className="flex flex-col gap-1.5 text-[0.75rem] font-semibold">
            <span id="ui-scale-label">{tx(lang, 'disp.uiScale')}</span>
            <div role="radiogroup" aria-labelledby="ui-scale-label" className="grid grid-cols-4 rounded-md bg-slate-100 p-0.5" data-testid="ui-scale">
              {UI_SCALES.map(s => {
                const on = Math.abs(s - uiScale) < 0.001;
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-scale={s}
                    onClick={() => setUiScale(s)}
                    className={`py-1 rounded text-[0.75rem] font-medium tabular-nums transition-colors ${on ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {Math.round(s * 100)}%
                  </button>
                );
              })}
            </div>
            <span className="text-gray-500 font-normal text-[0.71875rem]">{tx(lang, 'disp.uiScale.note')}</span>
          </div>
          <label className="flex flex-col gap-1 text-[0.75rem] font-semibold">
            {tx(lang, 'disp.font')}
            <select value={fontFamily} onChange={e => setFontFamily(e.target.value)} className="p-1.5 border border-gray-200 rounded text-[0.8125rem] font-normal">
              {fonts.map(f => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between text-[0.75rem] font-semibold">
            {tx(lang, 'disp.size')}
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setFontSize(s => Math.max(10, s - 1))} className="w-7 h-7 rounded border border-gray-200 hover:border-academic-blue" aria-label={tx(lang, 'cmd.smaller')} data-testid="text-smaller">
                −
              </button>
              <span className="w-8 text-center font-mono text-[0.8125rem]">{fontSize}</span>
              <button type="button" onClick={() => setFontSize(s => Math.min(24, s + 1))} className="w-7 h-7 rounded border border-gray-200 hover:border-academic-blue" aria-label={tx(lang, 'cmd.bigger')} data-testid="text-bigger">
                +
              </button>
            </div>
          </div>
          <label className="flex items-start gap-2 text-[0.75rem] cursor-pointer">
            <input type="checkbox" checked={autoCollapse} onChange={e => setAutoCollapse(e.target.checked)} className="mt-0.5 accent-academic-gold" data-testid="auto-collapse" />
            <span>
              <span className="font-semibold block">{tx(lang, 'disp.autoCollapse')}</span>
              <span className="text-gray-500 text-[0.71875rem]">{tx(lang, 'disp.autoCollapse.note')}</span>
            </span>
          </label>
          <button type="button" onClick={onReset} className="self-end text-[0.71875rem] text-gray-600 hover:text-academic-blue underline underline-offset-2" data-testid="display-reset">
            {tx(lang, 'disp.reset')}
          </button>
        </div>
      )}
    </div>
  );
};

export default DisplayMenu;
