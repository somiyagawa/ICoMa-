import React, { useEffect, useRef, useState } from 'react';
import type { Match } from '../types';
import { matchKey, VERDICTS, VERDICT_STYLE, type Verdict } from '../services/review';
import { useTx } from '../services/uiLang';
import { useReviews } from '../services/workspace';

const KEYS: Record<Verdict, string> = { yes: 'Y', maybe: 'U', no: 'N' };

/** Small verdict mark for cards and table rows (nothing when the match is unreviewed). */
export const VerdictBadge: React.FC<{ m: Match; compact?: boolean }> = ({ m, compact }) => {
  const L = useTx();
  const { reviews } = useReviews();
  const r = reviews[matchKey(m)];
  if (!r?.v && !r?.note) return null;
  const s = r.v ? VERDICT_STYLE[r.v] : null;
  return (
    <span className="inline-flex items-center gap-1" data-verdict={r.v ?? 'note'}>
      {s && r.v && (
        <span
          className={`inline-flex items-center justify-center rounded-full font-bold border ${compact ? 'w-4 h-4 text-[0.625rem]' : 'px-1.5 h-5 text-[0.6875rem] gap-1'}`}
          style={{ color: s.fg, background: s.bg, borderColor: s.border }}
          title={L(`rv.${r.v}`)}
          role="img"
          aria-label={L(`rv.${r.v}`)}
        >
          <span aria-hidden="true">{s.icon}</span>
          {!compact && <span>{L(`rv.${r.v}`)}</span>}
        </span>
      )}
      {r.note && (
        <span className="text-[0.6875rem] text-slate-500" title={r.note} role="img" aria-label={L('rv.hasNote')}>
          ✎
        </span>
      )}
    </span>
  );
};

/** Accept / uncertain / reject with a note: the review controls of the match inspector. */
export const ReviewControls: React.FC<{ m: Match; onVerdict?: (v: Verdict | undefined) => void }> = ({ m, onVerdict }) => {
  const L = useTx();
  const { reviews, setReview } = useReviews();
  const key = matchKey(m);
  const r = reviews[key];
  const [note, setNote] = useState(r?.note ?? '');
  // the note is saved as you type (debounced), on blur, and when the inspector closes
  const latest = useRef({ m, note, saved: r?.note ?? '' });
  latest.current = { m, note, saved: r?.note ?? '' };
  useEffect(() => setNote(reviews[key]?.note ?? ''), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const commitNote = () => {
    const { m: mm, note: n, saved } = latest.current;
    if (saved !== n) setReview(mm, { note: n.trim() ? n : undefined });
  };
  useEffect(() => {
    const id = window.setTimeout(commitNote, 700);
    return () => window.clearTimeout(id);
  }, [note]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => commitNote(), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex flex-col gap-2" data-testid="review-controls">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.75rem] font-bold uppercase tracking-wider text-slate-600 mr-1">{L('rv.title')}</span>
        <div role="radiogroup" aria-label={L('rv.title')} className="inline-flex max-w-full rounded-md border border-gray-200 overflow-hidden">
          {VERDICTS.map(v => {
            const on = r?.v === v;
            const s = VERDICT_STYLE[v];
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                data-verdict={v}
                onClick={() => {
                  const next = on ? undefined : v;
                  setReview(m, { v: next });
                  onVerdict?.(next);
                }}
                title={`${L(`rv.${v}`)} (${KEYS[v]})`}
                className="px-2 sm:px-3 py-1.5 text-[0.8125rem] font-semibold border-r last:border-r-0 border-gray-200 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                style={on ? { color: s.fg, background: s.bg } : { color: '#475569', background: '#fff' }}
              >
                <span aria-hidden="true">{s.icon}</span>
                {L(`rv.${v}`)}
                <kbd className="hidden sm:inline text-[0.6875rem] font-mono px-1 rounded border border-gray-300 text-slate-500 bg-white/70">{KEYS[v]}</kbd>
              </button>
            );
          })}
        </div>
      </div>
      <textarea
        value={note}
        onChange={e => setNote(e.target.value)}
        onBlur={commitNote}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) commitNote();
        }}
        rows={2}
        placeholder={L('rv.notePh')}
        aria-label={L('rv.note')}
        data-testid="review-note"
        className="w-full text-[0.8125rem] font-sans border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-academic-blue/30 resize-y"
      />
    </div>
  );
};
