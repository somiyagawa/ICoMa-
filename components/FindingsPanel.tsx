import React, { forwardRef, useMemo, useState } from 'react';
import type { Match, Token } from '../types';
import type { CollationInsights, Passage } from '../services/insights';
import { spanText } from '../services/insights';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { KeepGreek, SegmentedControl, VizPanel } from './VizUI';
import { INK, SELECTION, TRANSPOSITION_RAMP, WITNESS, similarityColor } from './chartTheme';

interface Props {
  insights: CollationInsights;
  tokensA: readonly Token[];
  tokensB: readonly Token[];
  shownMatches: number;
  selectedMatch: Match | null;
  onSelectMatch: (m: Match) => void;
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  help?: React.ReactNode;
  onOpenTable?: () => void;
}

type View = 'transpositions' | 'unique' | 'formulae';
const PAGE = 50;

const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;

/** Selected match lies inside this passage (both of its starts within the passage's ranges). */
const inPassage = (m: Match | null, p: Passage) =>
  !!m && m.sourcePosition >= p.sStart && m.sourcePosition < p.sEnd && m.targetPosition >= p.tStart && m.targetPosition < p.tEnd;

const Tile: React.FC<{ label: string; value: React.ReactNode; note?: React.ReactNode; accent?: string }> = ({ label, value, note, accent }) => (
  <div className="rounded-md border border-gray-200 bg-white px-3.5 py-3 min-w-0">
    <div className="text-[0.6875rem] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-1.5 truncate">
      {accent && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: accent }} />}
      <KeepGreek text={label} />
    </div>
    <div className="mt-1 text-[1.375rem] leading-7 font-serif font-bold text-academic-blue tabular-nums truncate">{value}</div>
    {note && <div className="mt-0.5 text-[0.75rem] text-slate-500 truncate">{note}</div>}
  </div>
);

const MoreButton: React.FC<{ remaining: number; onClick: () => void; lang: Language }> = ({ remaining, onClick, lang }) =>
  remaining > 0 ? (
    <button onClick={onClick} className="mt-2 w-full py-1.5 rounded border border-dashed border-gray-300 text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue">
      {tx(lang, 'more', { n: fmtInt(lang, Math.min(PAGE, remaining)) })}
    </button>
  ) : null;

const driftColor = (d: number) => {
  const a = Math.abs(d);
  return a < 0.12 ? TRANSPOSITION_RAMP[0] : a < 0.3 ? TRANSPOSITION_RAMP[1] : TRANSPOSITION_RAMP[2];
};

const FindingsPanel = forwardRef<HTMLDivElement, Props>(
  ({ insights, tokensA, tokensB, shownMatches, selectedMatch, onSelectMatch, witnessAlphaName, witnessBetaName, lang, help, onOpenTable }, ref) => {
    const [view, setView] = useState<View>('transpositions');
    const [limTrans, setLimTrans] = useState(PAGE);
    const [limFormula, setLimFormula] = useState(PAGE);
    const { order, unique, formulae, passages, longest } = insights;
    const lenA = tokensA.length;
    const lenB = tokensB.length;

    const windowsMerged = useMemo(() => passages.reduce((s, p) => s + p.windows, 0), [passages]);

    const rowBase = 'w-full text-left grid gap-3 items-baseline px-3 py-2 border-b border-gray-100 last:border-b-0 transition-colors';

    return (
      <VizPanel
        ref={ref}
        title={tx(lang, 'findings.title')}
        subtitle={tx(lang, 'findings.sub')}
        help={help}
        tag="NEW"
        toolbar={
          onOpenTable && (
            <button onClick={onOpenTable} className="font-sans text-[0.75rem] font-semibold text-academic-blue hover:underline underline-offset-2 whitespace-nowrap">
              {tx(lang, 'findings.openTable')}
            </button>
          )
        }
      >
        <div className="flex flex-col gap-4 font-sans">
          {/* At-a-glance tiles */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            <Tile label={tx(lang, 'tile.passages')} value={fmtInt(lang, passages.length)} note={tx(lang, 'tile.passages.note', { w: fmtInt(lang, windowsMerged) })} />
            <Tile label={tx(lang, 'tile.order')} value={pct(order.orderShare)} note={tx(lang, 'tile.order.note', { tau: order.tau.toFixed(2) })} />
            <Tile label={tx(lang, 'tile.transposed')} value={fmtInt(lang, order.displaced.length)} note={tx(lang, 'tile.transposed.note')} accent={TRANSPOSITION_RAMP[2]} />
            <Tile
              label={tx(lang, 'tile.uniqueA')}
              value={pct(lenA ? unique.uncoveredA / lenA : 0)}
              note={tx(lang, 'tile.unique.note', { n: fmtInt(lang, unique.uncoveredA) })}
              accent={WITNESS.alpha}
            />
            <Tile
              label={tx(lang, 'tile.uniqueB')}
              value={pct(lenB ? unique.uncoveredB / lenB : 0)}
              note={tx(lang, 'tile.unique.note', { n: fmtInt(lang, unique.uncoveredB) })}
              accent={WITNESS.beta}
            />
            <Tile
              label={tx(lang, 'tile.longest')}
              value={longest ? fmtInt(lang, longest.sEnd - longest.sStart) : '—'}
              note={longest ? tx(lang, 'tile.longest.note', { s: longest.sStart + 1, e: longest.sEnd }) : undefined}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl<View>
              value={view}
              onChange={setView}
              ariaLabel={tx(lang, 'findings.title')}
              options={[
                { value: 'transpositions', label: `${tx(lang, 'ftab.transpositions')} · ${fmtInt(lang, order.displaced.length)}` },
                { value: 'unique', label: tx(lang, 'ftab.unique') },
                { value: 'formulae', label: `${tx(lang, 'ftab.formulae')} · ${fmtInt(lang, formulae.length)}` },
              ]}
            />
            <span className="text-[0.75rem] text-slate-500">{tx(lang, 'findings.scope', { n: fmtInt(lang, shownMatches), ms: Math.max(1, Math.round(insights.elapsedMs)) })}</span>
          </div>

          {view === 'transpositions' && (
            <div>
              <p className="text-[0.78125rem] text-slate-500 mb-2">{tx(lang, 'trans.explain')}</p>
              {order.displaced.length === 0 ? (
                <div className="text-[0.8125rem] text-slate-500 py-6 text-center border border-dashed border-gray-200 rounded-md">{tx(lang, 'trans.none')}</div>
              ) : (
                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <div className="grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500" style={{ gridTemplateColumns: '92px 92px 150px 54px 1fr' }}>
                    <span><KeepGreek text={tx(lang, 'col.alpha')} /></span>
                    <span><KeepGreek text={tx(lang, 'col.beta')} /></span>
                    <span><KeepGreek text={tx(lang, 'col.drift')} /></span>
                    <span className="text-right"><KeepGreek text={tx(lang, 'col.sim')} /></span>
                    <span><KeepGreek text={tx(lang, 'col.text')} /></span>
                  </div>
                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {order.displaced.slice(0, limTrans).map(({ passage: p, drift }) => {
                      const sel = inPassage(selectedMatch, p);
                      return (
                        <button
                          key={p.id}
                          onClick={() => onSelectMatch(p.best)}
                          className={`${rowBase} ${sel ? 'bg-red-50' : 'hover:bg-slate-50'}`}
                          style={{ gridTemplateColumns: '92px 92px 150px 54px 1fr', boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                        >
                          <span className="font-mono text-[0.75rem] text-slate-600 tabular-nums">
                            {p.sStart + 1}–{p.sEnd}
                          </span>
                          <span className="font-mono text-[0.75rem] text-slate-600 tabular-nums">
                            {p.tStart + 1}–{p.tEnd}
                          </span>
                          <span className="flex items-center gap-1.5 text-[0.75rem]" style={{ color: INK.primary }}>
                            <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: driftColor(drift) }} />
                            {pct(Math.abs(drift), 0)} {drift < 0 ? tx(lang, 'trans.earlier') : tx(lang, 'trans.later')}
                          </span>
                          <span className="font-mono text-[0.75rem] text-right tabular-nums flex items-center justify-end gap-1">
                            <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: similarityColor(p.maxSim) }} />
                            {p.maxSim.toFixed(0)}
                          </span>
                          <span className="font-coptic text-[0.84375rem] text-academic-blue truncate">{spanText(tokensA, p.sStart, p.sEnd, 24)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <MoreButton remaining={order.displaced.length - limTrans} onClick={() => setLimTrans(l => l + PAGE)} lang={lang} />
            </div>
          )}

          {view === 'unique' && (
            <div>
              <p className="text-[0.78125rem] text-slate-500 mb-2">{tx(lang, 'unique.explain')}</p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {(
                  [
                    { name: witnessAlphaName, color: WITNESS.alpha, spans: unique.spansA, tokens: tokensA, tag: 'α' },
                    { name: witnessBetaName, color: WITNESS.beta, spans: unique.spansB, tokens: tokensB, tag: 'β' },
                  ] as const
                ).map(col => (
                  <div key={col.tag} className="border border-gray-200 rounded-md overflow-hidden">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.75rem] font-semibold text-slate-600 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: col.color }} />
                      <span className="truncate">{col.name}</span>
                    </div>
                    {col.spans.length === 0 ? (
                      <div className="text-[0.8125rem] text-slate-500 py-5 text-center">{tx(lang, 'unique.none')}</div>
                    ) : (
                      <div className="max-h-[330px] overflow-y-auto custom-scrollbar">
                        {col.spans.map(s => (
                          <div key={s.start} className="px-3 py-2 border-b border-gray-100 last:border-b-0">
                            <div className="flex items-baseline justify-between gap-2 text-[0.75rem] font-mono text-slate-500 tabular-nums">
                              <span>
                                {col.tag} {s.start + 1}–{s.end}
                              </span>
                              <span>
                                {fmtInt(lang, s.end - s.start)} {tx(lang, 'col.tokens')}
                              </span>
                            </div>
                            <div className="mt-0.5 font-coptic text-[0.84375rem] leading-snug text-academic-blue line-clamp-2">{spanText(col.tokens, s.start, s.end, 40)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === 'formulae' && (
            <div>
              <p className="text-[0.78125rem] text-slate-500 mb-2">{tx(lang, 'formula.explain')}</p>
              {formulae.length === 0 ? (
                <div className="text-[0.8125rem] text-slate-500 py-6 text-center border border-dashed border-gray-200 rounded-md">{tx(lang, 'formula.none')}</div>
              ) : (
                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <div className="grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500" style={{ gridTemplateColumns: '1fr 64px 84px 170px' }}>
                    <span><KeepGreek text={tx(lang, 'col.phrase')} /></span>
                    <span className="text-right"><KeepGreek text={tx(lang, 'col.tokens')} /></span>
                    <span className="text-right"><KeepGreek text={tx(lang, 'col.occ')} /></span>
                    <span><KeepGreek text={tx(lang, 'col.where')} /></span>
                  </div>
                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {formulae.slice(0, limFormula).map((f, i) => {
                      const sel = !!selectedMatch && f.positionsA.includes(selectedMatch.sourcePosition) && f.positionsB.includes(selectedMatch.targetPosition);
                      const where =
                        `α ${f.sitesA.slice(0, 3).map(x => x + 1).join(', ')}${f.sitesA.length > 3 ? '…' : ''}` +
                        ` · β ${f.sitesB.slice(0, 3).map(x => x + 1).join(', ')}${f.sitesB.length > 3 ? '…' : ''}`;
                      return (
                        <button
                          key={i}
                          onClick={() => onSelectMatch(f.example)}
                          className={`${rowBase} ${sel ? 'bg-red-50' : 'hover:bg-slate-50'}`}
                          style={{ gridTemplateColumns: '1fr 64px 84px 170px', boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                        >
                          <span className="font-coptic text-[0.84375rem] text-academic-blue truncate">{f.text}</span>
                          <span className="font-mono text-[0.75rem] text-right text-slate-600 tabular-nums">{f.length}</span>
                          <span className="font-mono text-[0.75rem] text-right text-slate-600 tabular-nums">
                            {f.occurrencesA} / {f.occurrencesB}
                          </span>
                          <span className="font-mono text-[0.75rem] text-slate-500 truncate">{where}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <MoreButton remaining={formulae.length - limFormula} onClick={() => setLimFormula(l => l + PAGE)} lang={lang} />
            </div>
          )}
        </div>
      </VizPanel>
    );
  }
);
FindingsPanel.displayName = 'FindingsPanel';

export default FindingsPanel;
