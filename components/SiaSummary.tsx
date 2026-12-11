import React, { useState } from 'react';
import type { AnalysisStats } from '../types';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { formatE } from '../services/sia';

type SiaStats = NonNullable<NonNullable<AnalysisStats['engine']>['sia']>;

/**
 * What SIA found and on what evidence: the significance level, the score it took to
 * reach it, the fitted null model, and the word correspondences learned from the
 * texts (dialect pairs, synonyms, spelling habits).
 */
const SiaSummary: React.FC<{ lang: Language; sia: SiaStats; elapsedMs: number; kept: number; workers?: number }> = ({ lang, sia, elapsedMs, kept, workers }) => {
  const [open, setOpen] = useState(false);
  const learned = sia.learned ?? [];
  // the first sentence counts the search of everything against everything; the second pass is counted apart
  const second = sia.anchored?.reported ?? 0;
  return (
    <div className="-mt-3 px-4 py-2.5 rounded-md border border-sky-200 bg-sky-50/70 text-[0.78125rem] leading-relaxed text-sky-950 font-sans" role="note" data-testid="sia-summary">
      <div className="flex gap-2.5">
        <span className="shrink-0 mt-px w-4 h-4 rounded-full bg-sky-700 text-white text-[0.6875rem] font-bold flex items-center justify-center" aria-hidden="true">
          Σ
        </span>
        <div className="min-w-0">
          <span>
            {tx(lang, 'sia.summary', {
              n: fmtInt(lang, Math.max(0, kept - second)),
              e: formatE(sia.eValue),
              s: sia.scoreAtE.toFixed(1),
              l: sia.lambda.toFixed(2),
              t: (elapsedMs / 1000).toFixed(1),
            })}
          </span>{' '}
          {(workers ?? 1) > 1 && <span data-testid="sia-workers">{tx(lang, 'sia.workers', { n: workers! })} </span>}
          {sia.anchored && second > 0 && (
            <span data-testid="sia-anchored-note">
              {tx(lang, 'sia.anchored', { n: fmtInt(lang, sia.anchored.reported), g: fmtInt(lang, sia.anchored.regions), s: sia.anchored.scoreAtE.toFixed(1) })}{' '}
            </span>
          )}
          {learned.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen(o => !o)}
              className="underline decoration-dotted underline-offset-2 text-sky-800 hover:text-sky-950"
              aria-expanded={open}
              data-testid="sia-learned-toggle"
            >
              {tx(lang, 'sia.learned', { n: fmtInt(lang, learned.length) })}
            </button>
          )}
        </div>
      </div>
      {open && learned.length > 0 && (
        <div className="mt-2 pl-6" data-testid="sia-learned">
          <p className="text-[0.75rem] text-sky-900/80 mb-1.5">{tx(lang, 'sia.learned.note')}</p>
          <div className="flex flex-wrap gap-1.5">
            {learned.map((p, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded border border-sky-200 bg-white text-[0.75rem] font-serif" title={tx(lang, 'sia.learned.pair', { n: p.n, s: p.s })}>
                {p.a} <span className="text-sky-500">~</span> {p.b} <span className="font-mono text-[0.6875rem] text-gray-500">{p.n}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SiaSummary;
