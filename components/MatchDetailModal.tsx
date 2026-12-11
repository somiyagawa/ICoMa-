import React, { useEffect, useState } from 'react';
import { formatE } from '../services/sia';
import { Match, Token } from '../types';
import DiffView from './DiffView';
import AlignedPath from './AlignedPath';
import { useTx } from '../services/uiLang';
import { useWorkspace } from '../services/workspace';
import { citeMatch, matchRefs } from '../services/refs';
import { ReviewControls } from './Review';

interface MatchDetailModalProps {
  match: Match | null;
  onClose: () => void;
  witnessAlphaName?: string;
  witnessBetaName?: string;
  tokensA?: Token[];
  tokensB?: Token[];
  onPrev?: () => void;
  onNext?: () => void;
  rankInfo?: { index: number; total: number };
}

const getContextSnippet = (tokens: Token[] | undefined, start: number, len: number, pad = 12) => {
  if (!tokens || tokens.length === 0) return null;
  const before = tokens.slice(Math.max(0, start - pad), start).map(t => t.text).join(' ');
  const focus = tokens.slice(start, start + Math.max(1, len)).map(t => t.text).join(' ');
  const after = tokens.slice(start + Math.max(1, len), Math.min(tokens.length, start + Math.max(1, len) + pad)).map(t => t.text).join(' ');
  return { before, focus, after, hasMoreBefore: start > pad, hasMoreAfter: start + Math.max(1, len) + pad < tokens.length };
};

const MatchDetailModal: React.FC<MatchDetailModalProps> = ({
  match,
  onClose,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
  tokensA,
  tokensB,
  onPrev,
  onNext,
  rankInfo,
}) => {
  const L = useTx();
  const [copied, setCopied] = useState(false);
  const { refA, refB, setReview } = useWorkspace();

  useEffect(() => {
    if (!match) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
      // Review from the keyboard: Y accept, U uncertain, N reject — then on to the next match
      const v = ({ y: 'yes', u: 'maybe', n: 'no' } as const)[e.key.toLowerCase() as 'y' | 'u' | 'n'];
      if (v) {
        e.preventDefault();
        setReview(match, { v });
        onNext?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [match, onClose, onPrev, onNext, setReview]);

  if (!match) return null;

  const refs = matchRefs(match, refA, refB);
  const ctxA = getContextSnippet(tokensA, match.sourcePosition, match.length || 4);
  const ctxB = getContextSnippet(tokensB, match.targetPosition, match.length || 4);

  const handleCopy = () => {
    const text = citeMatch(match, witnessAlphaName, witnessBetaName, refA, refB, match.evalue !== undefined ? formatE(match.evalue) : undefined);
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-fade-in p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-detail-title"
        tabIndex={-1}
        ref={el => { if (el && !el.contains(document.activeElement)) el.focus(); }}
        className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col border-t-4 border-academic-gold overflow-hidden focus:outline-none"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-academic-paper px-4 sm:px-6 py-4 border-b border-gray-200 flex justify-between items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-x-3 gap-y-2 flex-wrap min-w-0">
            <h3 id="match-detail-title" className="text-academic-blue font-bold text-lg font-serif">{L('md.title')}</h3>
            {rankInfo && (
              <span className="px-2 py-0.5 rounded-full bg-gray-200/80 text-gray-600 font-mono text-xs font-bold">
                #{rankInfo.index + 1} / {rankInfo.total}
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full bg-academic-red text-white font-mono text-xs font-bold shadow-sm">
              {L('md.similarity', { p: match.similarity.toFixed(1) })}
            </span>
            {match.evalue !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-sky-700 text-white font-mono text-xs font-bold shadow-sm" title={L('md.eHint')} data-testid="match-evalue">
                E = {formatE(match.evalue)}
                {match.score !== undefined && <span className="font-normal opacity-90"> · {match.score} {L('md.bits')}</span>}
              </span>
            )}
            {match.anchored && (
              <span
                className="px-2 py-0.5 rounded-full border border-sky-300 bg-sky-50 text-sky-900 text-xs font-semibold font-sans cursor-help"
                title={L('md.anchored.hint')}
                data-testid="match-anchored"
              >
                {L('md.anchored')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* on phones the arrows alone: the labels of some languages would push the close button out of the window */}
            {onPrev && (
              <button
                onClick={onPrev}
                className="px-2.5 py-1 rounded border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:border-academic-blue hover:text-academic-blue whitespace-nowrap"
                title={`${L('ui.prev')} (←)`}
                aria-label={L('ui.prev')}
              >
                <span aria-hidden="true">←</span>
                <span className="hidden sm:inline"> {L('ui.prev')}</span>
              </button>
            )}
            {onNext && (
              <button
                onClick={onNext}
                className="px-2.5 py-1 rounded border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:border-academic-blue hover:text-academic-blue whitespace-nowrap"
                title={`${L('ui.next')} (→)`}
                aria-label={L('ui.next')}
              >
                <span className="hidden sm:inline">{L('ui.next')} </span>
                <span aria-hidden="true">→</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-academic-red transition-colors p-1 ml-1"
              title={`${L('md.close')} (Esc)`}
              aria-label={L('md.close')}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-6 bg-academic-cream">
          <ReviewControls m={match} />
          {/* Side-by-side Context */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="flex flex-col">
              <div className="flex items-center justify-between text-xs font-bold mb-2 pb-1 border-b border-blue-200">
                <span className="text-blue-700 truncate">{witnessAlphaName}</span>
                <span className="font-sans tabular-nums text-[0.75rem] text-gray-600" data-testid="ref-a">{refs.a ? `${refs.a} · ` : ''}{L('md.token', { n: match.sourcePosition + 1 })}</span>
              </div>
              <div className="bg-white p-4 rounded-md border border-blue-100 shadow-sm flex-1 font-coptic text-base leading-relaxed">
                {ctxA ? (
                  <p>
                    {ctxA.hasMoreBefore && <span className="text-gray-500">… </span>}
                    <span className="text-gray-500">{ctxA.before} </span>
                    <mark className="bg-blue-100 text-blue-950 font-semibold px-1 rounded">{ctxA.focus}</mark>
                    <span className="text-gray-500"> {ctxA.after}</span>
                    {ctxA.hasMoreAfter && <span className="text-gray-500"> …</span>}
                  </p>
                ) : (
                  <p className="text-academic-blue">{match.sourcePhrase}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center justify-between text-xs font-bold mb-2 pb-1 border-b border-amber-200">
                <span className="text-amber-700 truncate">{witnessBetaName}</span>
                <span className="font-sans tabular-nums text-[0.75rem] text-gray-600" data-testid="ref-b">{refs.b ? `${refs.b} · ` : ''}{L('md.token', { n: match.targetPosition + 1 })}</span>
              </div>
              <div className="bg-white p-4 rounded-md border border-amber-100 shadow-sm flex-1 font-coptic text-base leading-relaxed">
                {ctxB ? (
                  <p>
                    {ctxB.hasMoreBefore && <span className="text-gray-500">… </span>}
                    <span className="text-gray-500">{ctxB.before} </span>
                    <mark className="bg-amber-100 text-amber-950 font-semibold px-1 rounded">{ctxB.focus}</mark>
                    <span className="text-gray-500"> {ctxB.after}</span>
                    {ctxB.hasMoreAfter && <span className="text-gray-500"> …</span>}
                  </p>
                ) : (
                  <p className="text-academic-blue">{match.targetPhrase}</p>
                )}
              </div>
            </div>
          </div>

          {/* Word by word, as the engine aligned it (SIA) */}
          <AlignedPath match={match} tokensA={tokensA} tokensB={tokensB} />

          {/* Inline Word-Level Diff */}
          <div className="bg-white p-5 rounded-md border border-gray-200 shadow-sm">
            <div className="text-[0.71875rem] font-bold uppercase tracking-widest text-gray-500 mb-3">
              {L('md.diff')}
            </div>
            <DiffView
              source={match.sourcePhrase}
              target={match.targetPhrase}
              similarity={match.similarity}
              fontSize={16}
              witnessAlphaName={witnessAlphaName}
              witnessBetaName={witnessBetaName}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[0.71875rem] text-gray-500 font-mono">
            {match.length ? L('md.length', { n: match.length }) : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3.5 py-1.5 bg-white border border-gray-300 text-gray-700 text-xs font-semibold rounded hover:bg-gray-100 transition-colors"
            >
              {copied ? L('md.copiedCite') : L('md.copyCite')}
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-academic-blue text-white text-xs font-semibold rounded hover:bg-academic-lightBlue transition-colors"
            >
              {L('md.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MatchDetailModal;
