import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';
import { useKeepInViewport } from './useKeepInViewport';

/** The sample texts, in a compact menu instead of a wall of buttons. */
type Example = { label: string; alphaName?: string; betaName?: string };

const ExamplesMenu: React.FC<{
  lang: Language;
  examples: Record<string, Example>;
  active: string | null;
  onPick: (key: string) => void;
}> = ({ lang, examples, active, onPick }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useKeepInViewport(list, open);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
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
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid="examples-menu"
        className="text-[0.75rem] px-3 py-1.5 bg-white border border-gray-200 hover:border-academic-blue text-gray-700 hover:text-academic-blue rounded-md font-semibold transition-colors flex items-center gap-1.5 max-w-[320px]"
      >
        <span className="text-gray-500 font-normal">{tx(lang, 'ex.button')}:</span>
        <span className="truncate">{active ? examples[active]?.label : tx(lang, 'ex.choose')}</span>
        <span className="text-gray-500 text-[0.6875rem]">▾</span>
      </button>
      {open && (
        <div ref={list} role="listbox" className="absolute z-40 mt-1 left-0 w-[340px] max-w-[calc(100vw-1rem)] bg-white border border-gray-200 rounded-md shadow-xl py-1 max-h-[60vh] overflow-auto">
          {(Object.entries(examples) as [string, Example][]).map(([key, ex]) => (
            <button
              key={key}
              type="button"
              role="option"
              aria-selected={active === key}
              onClick={() => {
                onPick(key);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 hover:bg-amber-50 ${active === key ? 'bg-amber-50/70' : ''}`}
            >
              <div className="text-[0.8125rem] font-semibold text-academic-blue">{ex.label}</div>
              {ex.alphaName && ex.betaName && (
                <div className="text-[0.75rem] text-gray-500 truncate">
                  {ex.alphaName} ↔ {ex.betaName}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExamplesMenu;
