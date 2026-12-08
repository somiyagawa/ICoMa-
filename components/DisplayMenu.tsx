import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';

/** Font, size and layout preferences behind one header button. */
const DisplayMenu: React.FC<{
  lang: Language;
  fonts: { value: string; label: string }[];
  fontFamily: string;
  setFontFamily: (v: string) => void;
  fontSize: number;
  setFontSize: (f: (s: number) => number) => void;
  autoCollapse: boolean;
  setAutoCollapse: (v: boolean) => void;
}> = ({ lang, fonts, fontFamily, setFontFamily, fontSize, setFontSize, autoCollapse, setAutoCollapse }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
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
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-[11px] font-semibold transition-colors"
      >
        <span className="font-serif text-[13px] leading-none">Aa</span>
        <span className="hidden lg:inline">{tx(lang, 'disp.button')}</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 z-50 w-[260px] bg-white text-academic-blue border border-gray-200 rounded-md shadow-xl p-3 flex flex-col gap-3 font-sans" data-testid="display-panel">
          <label className="flex flex-col gap-1 text-[11px] font-semibold">
            {tx(lang, 'disp.font')}
            <select value={fontFamily} onChange={e => setFontFamily(e.target.value)} className="p-1.5 border border-gray-200 rounded text-[12px] font-normal">
              {fonts.map(f => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between text-[11px] font-semibold">
            {tx(lang, 'disp.size')}
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setFontSize(s => Math.max(10, s - 1))} className="w-7 h-7 rounded border border-gray-200 hover:border-academic-blue" aria-label="−">
                −
              </button>
              <span className="w-8 text-center font-mono text-[12px]">{fontSize}</span>
              <button type="button" onClick={() => setFontSize(s => Math.min(24, s + 1))} className="w-7 h-7 rounded border border-gray-200 hover:border-academic-blue" aria-label="+">
                +
              </button>
            </div>
          </div>
          <label className="flex items-start gap-2 text-[11px] cursor-pointer">
            <input type="checkbox" checked={autoCollapse} onChange={e => setAutoCollapse(e.target.checked)} className="mt-0.5 accent-academic-gold" data-testid="auto-collapse" />
            <span>
              <span className="font-semibold block">{tx(lang, 'disp.autoCollapse')}</span>
              <span className="text-gray-500 text-[10px]">{tx(lang, 'disp.autoCollapse.note')}</span>
            </span>
          </label>
        </div>
      )}
    </div>
  );
};

export default DisplayMenu;
