import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';

export interface Command {
  id: string;
  label: string;
  group: string;
  /** Shortcut shown on the right (display only). */
  keys?: string;
  /** Extra words that should find the command. */
  hint?: string;
  /** What the command will do, shown on the right in small type (“α 1:6 · β 1:6”). */
  detail?: string;
  run: () => void;
  disabled?: boolean;
}

/** Commands made from what is typed (“Go to 1:6” when a place is typed), shown before the others,
 *  and a note when what is typed reads as a place that neither witness has. */
export interface DynamicCommands {
  commands: Command[];
  note?: string;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Subsequence match with a bonus for word starts and contiguous runs; −1 if no match. */
function score(query: string, text: string): number {
  if (!query) return 0;
  const q = norm(query),
    t = norm(text);
  const at = t.indexOf(q);
  if (t === q) return 2000; // exact label
  if (at >= 0) return 1000 - at - Math.min(50, t.length - q.length) / 100; // plain substring first, shorter labels ahead
  let s = 0,
    i = 0,
    run = 0;
  for (let k = 0; k < t.length && i < q.length; k++) {
    if (t[k] === q[i]) {
      i++;
      run++;
      s += 1 + run + (k === 0 || /\W/.test(t[k - 1]) ? 4 : 0);
    } else run = 0;
  }
  return i === q.length ? s : -1;
}

/** Options moved by Page Up / Page Down. */
const PAGE = 8;

/**
 * Every action in one searchable list (⌘K / Ctrl+K, or ?): run, examples, presets,
 * views, exports, history, language … with their keyboard shortcuts.
 *
 * For screen readers the input is a combobox whose list is always open (WAI-ARIA 1.2): the highlighted
 * command is its active descendant, so ↑ ↓ read it out while the focus stays in the input; the groups of the
 * unfiltered list are named groups; the number of commands found is said after typing. The options are not
 * tab stops, and Tab stays in the input (the palette's only control).
 */
const CommandPalette: React.FC<{
  lang: Language;
  commands: Command[];
  onClose: () => void;
  /** Commands for what is typed (a place: go to it in the reader, filter the matches by it); only with a result. */
  dynamic?: (query: string) => DynamicCommands | null;
}> = ({ lang, commands, onClose, dynamic }) => {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => input.current?.focus(), []);

  const extra = useMemo(() => (dynamic && q.trim() ? dynamic(q) : null), [q, dynamic]);
  const shown = useMemo(() => {
    const avail = commands.filter(c => !c.disabled);
    if (!q.trim()) return avail;
    const found = avail
      .map(c => ({ c, s: Math.max(score(q, c.label), score(q, `${c.group} ${c.label} ${c.hint ?? ''}`) - 50) }))
      .filter(x => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .map(x => x.c);
    return extra ? [...extra.commands.filter(c => !c.disabled), ...found] : found;
  }, [q, commands, extra]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    list.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  // The number of commands found, said once typing pauses (not on every key)
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!q.trim()) {
      setSaid('');
      return;
    }
    const n = shown.length;
    const id = window.setTimeout(() => setSaid(n === 0 ? tx(lang, 'cmd.none') : n === 1 ? tx(lang, 'cmd.count1') : tx(lang, 'cmd.count', { n })), 450);
    return () => window.clearTimeout(id);
  }, [q, shown.length, lang]);

  const run = (c: Command | undefined) => {
    if (!c) return;
    onClose();
    // after the palette has closed, so focus and scrolling go where the command sends them
    requestAnimationFrame(() => c.run());
  };

  // Without a query the commands stand in their groups (consecutive runs of one group), each a named group
  const grouped = !q.trim();
  const runs: { group: string; items: { c: Command; i: number }[] }[] = [];
  shown.forEach((c, i) => {
    const last = runs[runs.length - 1];
    if (grouped && last && last.group === c.group) last.items.push({ c, i });
    else runs.push({ group: c.group, items: [{ c, i }] });
  });
  const optionId = (i: number) => `command-opt-${i}`;
  const active = shown[sel] ? optionId(sel) : undefined;

  const option = (c: Command, i: number) => (
    <button
      key={c.id}
      type="button"
      role="option"
      id={optionId(i)}
      tabIndex={-1}
      aria-selected={i === sel}
      data-idx={i}
      data-cmd={c.id}
      onMouseMove={() => setSel(i)}
      onMouseDown={e => e.preventDefault() /* the focus stays in the input */}
      onClick={() => run(c)}
      className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-[0.84375rem] ${i === sel ? 'bg-academic-blue text-white' : 'text-academic-blue'}`}
    >
      <span className="truncate">
        {!grouped && <span className={`text-[0.71875rem] mr-1.5 ${i === sel ? 'text-white/70' : 'text-gray-500'}`}>{c.group} ›</span>}
        {c.label}
      </span>
      {c.detail && (
        <span className={`shrink-0 max-w-[45%] truncate text-[0.71875rem] font-mono tabular-nums ${i === sel ? 'text-white/90' : 'text-slate-600'}`} data-testid="command-detail">
          {c.detail}
        </span>
      )}
      {c.keys && <kbd className={`shrink-0 text-[0.71875rem] font-mono rounded px-1.5 border ${i === sel ? 'border-white/40 text-white/90' : 'border-gray-200 text-gray-500'}`}>{c.keys}</kbd>}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[90] bg-slate-900/40 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-3" onMouseDown={onClose} data-testid="command-palette">
      <div
        className="w-full max-w-[560px] bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden"
        onMouseDown={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={tx(lang, 'cmd.title')}
      >
        <div className="flex items-center gap-2 px-3 border-b border-gray-100">
          <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={input}
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown' || e.key === 'PageDown') {
                e.preventDefault();
                setSel(s => Math.max(0, Math.min(shown.length - 1, s + (e.key === 'PageDown' ? PAGE : 1))));
              } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
                e.preventDefault();
                setSel(s => Math.max(0, s - (e.key === 'PageUp' ? PAGE : 1)));
              } else if (e.key === 'Tab') {
                // the palette's only control: Tab does not leave it for the page behind or step into the list
                e.preventDefault();
              } else if (e.key === 'Enter') {
                e.preventDefault();
                run(shown[sel]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder={tx(lang, dynamic ? 'cmd.placeholderPlace' : 'cmd.placeholder')}
            className="flex-1 py-3 text-sm outline-none bg-transparent"
            data-testid="command-input"
            role="combobox"
            aria-expanded="true"
            aria-haspopup="listbox"
            aria-autocomplete="list"
            aria-controls="command-list"
            aria-activedescendant={active}
            aria-label={tx(lang, 'cmd.title')}
            aria-describedby={extra?.note ? 'command-note' : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="text-[0.6875rem] font-mono text-gray-500 border border-gray-200 rounded px-1">Esc</kbd>
        </div>
        <div id="command-note" role="status" className={extra?.note ? 'px-3 py-1.5 border-b border-gray-100 text-xs text-slate-700 bg-amber-50' : 'sr-only'} data-testid="command-note">
          {extra?.note ?? ''}
        </div>
        <div role="status" className="sr-only" data-testid="command-count">
          {said}
        </div>
        {shown.length === 0 && !extra?.note && <div className="px-4 py-6 text-center text-xs text-gray-500" data-testid="command-none">{tx(lang, 'cmd.none')}</div>}
        <div ref={list} id="command-list" role="listbox" aria-label={tx(lang, 'cmd.title')} className={shown.length ? 'max-h-[52vh] overflow-auto py-1' : ''}>
          {runs.map((r, k) =>
            grouped ? (
              <div key={`g${k}`} role="group" aria-labelledby={`command-grp-${k}`} data-testid="command-group">
                <div id={`command-grp-${k}`} aria-hidden="true" className="px-3 pt-2 pb-0.5 text-[0.6875rem] font-bold uppercase tracking-widest text-gray-500">
                  {r.group}
                </div>
                {r.items.map(({ c, i }) => option(c, i))}
              </div>
            ) : (
              <React.Fragment key={`r${k}`}>{r.items.map(({ c, i }) => option(c, i))}</React.Fragment>
            ),
          )}
        </div>
        <div className="px-3 py-1.5 border-t border-gray-100 text-[0.71875rem] text-gray-500 flex flex-wrap gap-x-3">
          <span>↑↓ {tx(lang, 'cmd.move')}</span>
          <span>↵ {tx(lang, 'cmd.run')}</span>
          <span>⌘K / Ctrl+K · ? {tx(lang, 'cmd.open')}</span>
          {dynamic && <span data-testid="command-place-hint">1:3 · β 3:16 {tx(lang, 'cmd.placeHint')}</span>}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
