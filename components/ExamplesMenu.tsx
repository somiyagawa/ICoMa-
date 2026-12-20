import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { sizeKey, type LongExampleMeta } from '../services/longExamples';
import { useKeepInViewport } from './useKeepInViewport';

/** The sample texts, in a compact menu instead of a wall of buttons: short ones that are part of
 *  the page, and complete texts that are fetched when chosen. */
type Example = { label: string; alphaName?: string; betaName?: string };

const ExamplesMenu: React.FC<{
  lang: Language;
  examples: Record<string, Example>;
  long: readonly LongExampleMeta[];
  active: string | null;
  /** Id of the long example being fetched. */
  loading: string | null;
  onPick: (key: string) => void;
  onPickLong: (id: string) => void;
}> = ({ lang, examples, long, active, loading, onPick, onPickLong }) => {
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
  const activeLabel = active ? examples[active]?.label ?? long.find(e => e.id === active)?.label : undefined;
  const loadingLabel = loading ? long.find(e => e.id === loading)?.label : undefined;
  const header = 'px-3 pt-2 pb-1 text-[0.6875rem] font-bold uppercase tracking-wider text-academic-blue';
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-busy={!!loading}
        data-testid="examples-menu"
        className="text-[0.75rem] px-3 py-1.5 bg-white border border-gray-200 hover:border-academic-blue text-gray-800 hover:text-academic-blue rounded-md font-semibold transition-colors flex items-center gap-1.5 max-w-[320px]"
      >
        <span className="text-gray-700 font-normal">{tx(lang, 'ex.button')}:</span>
        {loading ? (
          <span className="truncate flex items-center gap-1.5" data-testid="examples-loading">
            <span className="inline-block w-3 h-3 shrink-0 rounded-full border-2 border-academic-blue border-t-transparent animate-spin" aria-hidden="true" />
            {tx(lang, 'ex.loading', { name: loadingLabel ?? '' })}
          </span>
        ) : (
          <span className="truncate">{activeLabel ?? tx(lang, 'ex.choose')}</span>
        )}
        <span className="text-gray-700 text-[0.6875rem]" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div
          ref={list}
          role="listbox"
          aria-label={tx(lang, 'ex.button')}
          className="absolute z-40 mt-1 left-0 w-[360px] md:w-[720px] max-w-[calc(100vw-1rem)] bg-white border border-gray-200 rounded-md shadow-xl py-1 max-h-[75vh] overflow-auto grid grid-cols-1 md:grid-cols-2"
        >
          {/* the complete texts first: they show what the methods can do */}
          <div role="group" aria-label={tx(lang, 'ex.long')} data-testid="examples-long" className="border-b md:border-b-0 md:border-r border-gray-200 pb-1">
            <div className={header} aria-hidden="true">
              {tx(lang, 'ex.long')}
            </div>
            <p className="px-3 pb-1 text-[0.71875rem] leading-snug text-gray-800" aria-hidden="true">
              {tx(lang, 'ex.long.hint')}
            </p>
            {long.map(ex => (
              <button
                key={ex.id}
                type="button"
                role="option"
                aria-selected={active === ex.id}
                aria-disabled={!!loading}
                data-long={ex.id}
                onClick={() => {
                  if (loading) return;
                  onPickLong(ex.id);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 hover:bg-amber-50 ${active === ex.id ? 'bg-amber-50/70' : ''}`}
              >
                <div className="text-[0.8125rem] font-semibold text-academic-blue">{ex.label}</div>
                <div className="text-[0.75rem] text-gray-800 truncate">
                  {ex.alphaName} ↔ {ex.betaName}
                </div>
                <div className="text-[0.71875rem] text-gray-800">
                  {tx(lang, sizeKey(ex), { a: fmtInt(lang, ex.words[0]), b: fmtInt(lang, ex.words[1]) })} · {ex.license}
                </div>
                <div className="text-[0.71875rem] leading-snug text-gray-800">{tx(lang, `exl.${ex.id}`)}</div>
              </button>
            ))}
          </div>
          <div role="group" aria-label={tx(lang, 'ex.short')} data-testid="examples-short" className="pt-1 md:pt-0">
            <div className={header} aria-hidden="true">
              {tx(lang, 'ex.short')}
            </div>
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
                  <div className="text-[0.75rem] text-gray-800 truncate">
                    {ex.alphaName} ↔ {ex.betaName}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamplesMenu;
