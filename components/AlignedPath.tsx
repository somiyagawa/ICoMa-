import React, { useMemo } from 'react';
import type { Match, Token } from '../types';
import { countKinds, matchPath, STEP_SIGN, type PathStep, type StepKind } from '../services/alignPath';
import { isRtl } from '../services/concordance';
import { useTx } from '../services/uiLang';

/** Tint of a step by its kind (text stays in the page's inks; the sign carries the meaning too). */
const KIND_STYLE: Record<StepKind, string> = {
  same: 'border-transparent',
  similar: 'border-amber-300 bg-amber-50',
  different: 'border-rose-300 bg-rose-50',
  alphaOnly: 'border-slate-300 bg-slate-100',
  betaOnly: 'border-slate-300 bg-slate-100',
  division: 'border-sky-300 bg-sky-50',
};
const KIND_KEY: Record<StepKind, string> = {
  same: 'al.same',
  similar: 'al.similar',
  different: 'al.different',
  alphaOnly: 'al.alphaOnly',
  betaOnly: 'al.betaOnly',
  division: 'al.division',
};
const LEGEND: StepKind[] = ['same', 'similar', 'different', 'alphaOnly', 'division'];
const CAP = 400;

/**
 * A match read word by word, as the engine aligned it: the words of α above, those of β below,
 * and between them how they relate — the same word, a similar one (spelling, or a
 * correspondence learned from the texts), different words, a word one witness has alone, words
 * divided differently. Only SIA records this path; for other matches nothing is drawn.
 */
const AlignedPath: React.FC<{ match: Match; tokensA?: Token[]; tokensB?: Token[] }> = ({ match, tokensA, tokensB }) => {
  const L = useTx();
  const steps = useMemo<PathStep[] | null>(() => matchPath(match), [match]);
  if (!steps || !tokensA || !tokensB) return null;
  const n = countKinds(steps);
  const words = (tokens: Token[], from: number, to: number) => {
    const out: string[] = [];
    for (let k = from; k <= to && k < tokens.length; k++) out.push(tokens[k].text);
    return out.join(' ');
  };
  const shown = steps.slice(0, CAP);
  const rtl = shown.length > 0 && shown.filter(s => isRtl(words(tokensA, s.a0, s.a1) || words(tokensB, s.b0, s.b1))).length * 2 > shown.length;
  return (
    <div className="bg-white p-5 rounded-md border border-gray-200 shadow-sm" data-testid="aligned-path">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
        <div className="text-[0.71875rem] font-bold uppercase tracking-widest text-gray-500">{L('al.title')}</div>
        <div className="text-[0.75rem] text-gray-600 font-sans tabular-nums" data-testid="aligned-counts">
          {LEGEND.filter(k => (k === 'alphaOnly' ? n.alphaOnly + n.betaOnly : n[k]) > 0)
            .map(k => `${STEP_SIGN[k]} ${k === 'alphaOnly' ? n.alphaOnly + n.betaOnly : n[k]}`)
            .join(' · ')}
        </div>
      </div>
      <ol className="flex flex-wrap gap-x-1 gap-y-2.5 font-coptic text-[1rem] leading-snug list-none p-0 m-0" dir={rtl ? 'rtl' : undefined}>
        {shown.map((s, k) => {
          const a = words(tokensA, s.a0, s.a1);
          const b = words(tokensB, s.b0, s.b1);
          return (
            <li
              key={k}
              data-kind={s.kind}
              title={L(KIND_KEY[s.kind])}
              className={`inline-flex flex-col items-center rounded border px-1.5 py-0.5 min-w-[1.75rem] ${KIND_STYLE[s.kind]}`}
            >
              <span className="text-academic-blue whitespace-nowrap">{a || <span className="text-gray-600" aria-hidden="true">–</span>}</span>
              <span className="font-sans text-[0.6875rem] leading-none text-gray-600 select-none" aria-hidden="true">
                {STEP_SIGN[s.kind]}
              </span>
              <span className="text-amber-900 whitespace-nowrap">{b || <span className="text-gray-600" aria-hidden="true">–</span>}</span>
              <span className="sr-only">{L(KIND_KEY[s.kind])}</span>
            </li>
          );
        })}
        {steps.length > CAP && <li className="self-center font-sans text-[0.75rem] text-gray-500">… +{steps.length - CAP}</li>}
      </ol>
      <p className="mt-3 text-[0.71875rem] leading-relaxed text-gray-600 font-sans" data-testid="aligned-legend">
        {LEGEND.map(k => `${STEP_SIGN[k]} ${L(k === 'alphaOnly' ? 'al.only' : KIND_KEY[k])}`).join(' · ')}
      </p>
    </div>
  );
};

export default AlignedPath;
