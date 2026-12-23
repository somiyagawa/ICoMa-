import React, { forwardRef, useMemo, useState } from 'react';
import type { Match, Token } from '../types';
import type { CollationInsights, Passage } from '../services/insights';
import { spanText } from '../services/insights';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { KeepGreek, SegmentedControl, VizPanel } from './VizUI';
import { INK, SELECTION, TRANSPOSITION_RAMP, WITNESS, similarityColor } from './chartTheme';
import { useRefs } from '../services/workspace';
import { buildIndexLocorum, citeSites, citeSpan, indexRows, indexTSV, passageRefs, type IndexSide } from '../services/locorum';
import { toCSV } from '../services/export/dataExports';
import { saveBlob } from '../services/export/exportService';
import { safeStem } from '../services/export/reportModel';
import { VerdictBadge } from './Review';

interface Props {
  insights: CollationInsights;
  tokensA: readonly Token[];
  tokensB: readonly Token[];
  shownMatches: number;
  /** The matches the insights were computed from (the index enters long passages verse by verse). */
  matches?: readonly Match[];
  selectedMatch: Match | null;
  onSelectMatch: (m: Match) => void;
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  help?: React.ReactNode;
  onOpenTable?: () => void;
}

type View = 'index' | 'transpositions' | 'unique' | 'formulae';
const PAGE = 50;

const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;

/** Selected match lies inside this passage (both of its starts within the passage's ranges). */
const inPassage = (m: Match | null, p: Passage) =>
  !!m && m.sourcePosition >= p.sStart && m.sourcePosition < p.sEnd && m.targetPosition >= p.tStart && m.targetPosition < p.tEnd;

const Tile: React.FC<{ label: string; value: React.ReactNode; note?: React.ReactNode; accent?: string }> = ({ label, value, note, accent }) => (
  <div className="rounded-md border border-gray-200 bg-white px-3.5 py-3 min-w-0" data-testid="findings-tile">
    {/* label and note wrap onto further lines rather than being cut off (two tiles a row on phones, long words in German) */}
    <div className="text-[0.6875rem] leading-snug uppercase tracking-widest font-bold text-slate-500 flex items-start gap-1.5">
      {accent && <span className="w-2 h-2 rounded-full shrink-0 mt-[0.3em]" style={{ background: accent }} />}
      <span className="min-w-0 line-clamp-3 break-words" data-testid="tile-label">
        <KeepGreek text={label} />
      </span>
    </div>
    <div className="mt-1 text-[1.375rem] leading-7 font-serif font-bold text-academic-blue tabular-nums truncate">{value}</div>
    {note && <div className="mt-0.5 text-[0.75rem] leading-snug text-slate-500 line-clamp-2 break-words">{note}</div>}
  </div>
);

const MoreButton: React.FC<{ remaining: number; onClick: () => void; lang: Language }> = ({ remaining, onClick, lang }) =>
  remaining > 0 ? (
    <button onClick={onClick} className="mt-2 w-full py-1.5 rounded border border-dashed border-gray-300 text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue">
      {tx(lang, 'more', { n: fmtInt(lang, Math.min(PAGE, remaining)) })}
    </button>
  ) : null;

/** The name of a column, shown inside its cell on phones (where the header row is hidden) and read out by screen readers on every screen. */
const CellLabel: React.FC<{ text: string }> = ({ text }) => (
  <span className="sm:sr-only font-sans font-semibold text-[0.6875rem] text-slate-600">
    {text}{' '}
  </span>
);

/** Index locorum on wide screens: reference · parallel places · wording (stacked below that). */
const IDX_COLS = 'minmax(5.5rem, 10rem) minmax(0, 1fr) minmax(0, 1.15fr)';

const driftColor = (d: number) => {
  const a = Math.abs(d);
  return a < 0.12 ? TRANSPOSITION_RAMP[0] : a < 0.3 ? TRANSPOSITION_RAMP[1] : TRANSPOSITION_RAMP[2];
};

const FindingsPanel = forwardRef<HTMLDivElement, Props>(
  ({ insights, tokensA, tokensB, shownMatches, matches, selectedMatch, onSelectMatch, witnessAlphaName, witnessBetaName, lang, help, onOpenTable }, ref) => {
    const [view, setView] = useState<View>('index');
    const [indexBy, setIndexBy] = useState<IndexSide>('alpha');
    const [limIndex, setLimIndex] = useState(PAGE);
    const [copied, setCopied] = useState(false);
    const { refA, refB } = useRefs();
    const [limTrans, setLimTrans] = useState(PAGE);
    const [limFormula, setLimFormula] = useState(PAGE);
    const { order, unique, formulae, passages, longest } = insights;
    const lenA = tokensA.length;
    const lenB = tokensB.length;

    const windowsMerged = useMemo(() => passages.reduce((s, p) => s + p.windows, 0), [passages]);

    // Index locorum: the passages by their place in one witness
    const index = useMemo(() => buildIndexLocorum(passages, tokensA, tokensB, refA, refB, indexBy, undefined, matches), [passages, tokensA, tokensB, refA, refB, indexBy, matches]);
    const keyName = indexBy === 'alpha' ? witnessAlphaName : witnessBetaName;
    const otherName = indexBy === 'alpha' ? witnessBetaName : witnessAlphaName;
    const keyTag = indexBy === 'alpha' ? 'α' : 'β';
    const otherTag = indexBy === 'alpha' ? 'β' : 'α';
    const copyIndex = () => {
      const tsv = indexTSV([`${keyTag} · ${keyName}`, `${otherTag} · ${otherName}`, tx(lang, 'col.sim'), tx(lang, 'col.text')], index);
      navigator.clipboard?.writeText(tsv).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    };
    const saveIndex = () => {
      const k = indexBy === 'alpha' ? 'alpha' : 'beta';
      const o = indexBy === 'alpha' ? 'beta' : 'alpha';
      const csv = toCSV([`${k}_reference`, `${o}_parallels`, 'max_similarity', `${k}_text`], indexRows(index));
      saveBlob({ name: `${safeStem(witnessAlphaName, witnessBetaName)}-index-locorum${indexBy === 'beta' ? '-by-beta' : ''}.csv`, blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }) });
    };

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
              note={longest ? tx(lang, 'tile.longest.note', { at: citeSpan(refA, longest.sStart, longest.sEnd) }) : undefined}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2" data-testid="findings-views">
            <SegmentedControl<View>
              value={view}
              onChange={setView}
              ariaLabel={tx(lang, 'findings.title')}
              options={[
                { value: 'index', label: `${tx(lang, 'ftab.index')} · ${fmtInt(lang, index.length)}` },
                { value: 'transpositions', label: `${tx(lang, 'ftab.transpositions')} · ${fmtInt(lang, order.displaced.length)}` },
                { value: 'unique', label: tx(lang, 'ftab.unique') },
                { value: 'formulae', label: `${tx(lang, 'ftab.formulae')} · ${fmtInt(lang, formulae.length)}` },
              ]}
            />
            <span className="text-[0.75rem] text-slate-500">{tx(lang, 'findings.scope', { n: fmtInt(lang, shownMatches), ms: Math.max(1, Math.round(insights.elapsedMs)) })}</span>
          </div>

          {view === 'index' && (
            <div data-testid="index-locorum">
              <p className="text-[0.78125rem] text-slate-500 mb-2">
                {tx(lang, 'idx.explain')}
                {!refA && !refB && <span data-testid="idx-norefs"> {tx(lang, 'idx.noRefs')}</span>}
              </p>
              {index.length === 0 ? (
                <div className="text-[0.8125rem] text-slate-500 py-6 text-center border border-dashed border-gray-200 rounded-md">{tx(lang, 'idx.none')}</div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <SegmentedControl<IndexSide>
                      value={indexBy}
                      onChange={v => {
                        setIndexBy(v);
                        setLimIndex(PAGE);
                      }}
                      ariaLabel={tx(lang, 'idx.by')}
                      options={[
                        { value: 'alpha', label: tx(lang, 'idx.byAlpha') },
                        { value: 'beta', label: tx(lang, 'idx.byBeta') },
                      ]}
                    />
                    <div className="flex items-center gap-1.5 text-[0.75rem]">
                      <span className="text-slate-500 mr-1 tabular-nums">{tx(lang, 'idx.count', { n: fmtInt(lang, index.length), p: fmtInt(lang, passages.length) })}</span>
                      <button type="button" onClick={copyIndex} title={tx(lang, 'idx.copy.hint')} data-testid="idx-copy" className="px-2 py-1 rounded border border-gray-200 bg-white font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue">
                        {copied ? tx(lang, 'idx.copied') : tx(lang, 'idx.copy')}
                      </button>
                      <button type="button" onClick={saveIndex} title={tx(lang, 'idx.csv.hint')} data-testid="idx-csv" className="px-2 py-1 rounded border border-gray-200 bg-white font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue">
                        ↓ CSV
                      </button>
                    </div>
                  </div>
                  <div className="border border-gray-200 rounded-md overflow-hidden">
                    <div className="hidden lg:grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500" style={{ gridTemplateColumns: IDX_COLS }}>
                      <span className="truncate flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: indexBy === 'alpha' ? WITNESS.alpha : WITNESS.beta }} />
                        <span className="truncate normal-case tracking-normal">{keyTag} · {keyName}</span>
                      </span>
                      <span className="truncate flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: indexBy === 'alpha' ? WITNESS.beta : WITNESS.alpha }} />
                        <span className="truncate normal-case tracking-normal">{otherTag} · {otherName}</span>
                      </span>
                      <span><KeepGreek text={tx(lang, 'col.text')} /></span>
                    </div>
                    <div className="max-h-[420px] overflow-y-auto custom-scrollbar">
                      {index.slice(0, limIndex).map((e, i) => {
                        const sel = e.parallels.some(x => inPassage(selectedMatch, x.passage));
                        return (
                          <div
                            key={i}
                            data-testid="idx-row"
                            className={`grid gap-x-3 gap-y-1 items-baseline px-3 py-2 border-b border-gray-100 last:border-b-0 idx-row ${sel ? 'bg-red-50' : ''}`}
                            style={{ boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                          >
                            <span className="font-semibold text-[0.8125rem] text-academic-blue tabular-nums break-words" data-testid="idx-ref">
                              {e.ref}
                            </span>
                            <span className="flex flex-wrap gap-1.5 min-w-0">
                              {e.parallels.map((x, k) => {
                                // one verse of a longer passage: marked when its own match is the selected one
                                const on = x.part ? selectedMatch === x.match : inPassage(selectedMatch, x.passage);
                                return (
                                  <span key={k} className="inline-flex items-center gap-1 max-w-full">
                                    <button
                                      type="button"
                                      onClick={() => onSelectMatch(x.match)}
                                      aria-pressed={on}
                                      title={tx(lang, 'idx.select')}
                                      data-testid="idx-parallel"
                                      className={`inline-flex items-center gap-1.5 max-w-full px-2 py-0.5 rounded-full border text-[0.75rem] tabular-nums transition-colors ${
                                        on ? 'border-red-300 bg-white text-red-800 font-semibold' : 'border-gray-200 bg-white text-slate-700 hover:border-academic-blue hover:text-academic-blue'
                                      }`}
                                    >
                                      <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: similarityColor(x.sim) }} aria-hidden="true" />
                                      <span className="truncate">{x.ref}</span>
                                      <span className="text-slate-500 font-normal">{x.sim.toFixed(0)}%</span>
                                    </button>
                                    <VerdictBadge m={x.match} compact />
                                  </span>
                                );
                              })}
                            </span>
                            <span className="font-coptic text-[0.84375rem] text-slate-600 truncate idx-text" dir="auto">
                              {e.text}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <MoreButton remaining={index.length - limIndex} onClick={() => setLimIndex(l => l + PAGE)} lang={lang} />
                </>
              )}
            </div>
          )}

          {view === 'transpositions' && (
            <div>
              <p className="text-[0.78125rem] text-slate-500 mb-2">{tx(lang, 'trans.explain')}</p>
              {order.displaced.length === 0 ? (
                <div className="text-[0.8125rem] text-slate-500 py-6 text-center border border-dashed border-gray-200 rounded-md">{tx(lang, 'trans.none')}</div>
              ) : (
                <div className="border border-gray-200 rounded-md overflow-hidden" data-testid="trans-list">
                  <div className="hidden sm:grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500 tr-row" aria-hidden="true">
                    <span className="tr-a"><KeepGreek text={tx(lang, 'col.alpha')} /></span>
                    <span className="tr-b"><KeepGreek text={tx(lang, 'col.beta')} /></span>
                    <span className="tr-drift"><KeepGreek text={tx(lang, 'col.drift')} /></span>
                    <span className="tr-sim text-right"><KeepGreek text={tx(lang, 'col.sim')} /></span>
                    <span className="tr-text"><KeepGreek text={tx(lang, 'col.text')} /></span>
                  </div>
                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {order.displaced.slice(0, limTrans).map(({ passage: p, drift }) => {
                      const sel = inPassage(selectedMatch, p);
                      const r = passageRefs(p, refA, refB);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          data-testid="trans-row"
                          onClick={() => onSelectMatch(p.best)}
                          aria-pressed={sel}
                          className={`${rowBase} gap-y-1 tr-row ${sel ? 'bg-red-50' : 'hover:bg-slate-50'}`}
                          style={{ boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                        >
                          <span className={`tr-a ${refA ? 'font-sans' : 'font-mono'} text-[0.75rem] text-slate-600 tabular-nums truncate`} title={`α ${p.sStart + 1}–${p.sEnd}`}>
                            <CellLabel text={tx(lang, 'col.alpha')} />
                            {r.a}
                          </span>{' '}
                          <span className={`tr-b ${refB ? 'font-sans' : 'font-mono'} text-[0.75rem] text-slate-600 tabular-nums truncate`} title={`β ${p.tStart + 1}–${p.tEnd}`}>
                            <CellLabel text={tx(lang, 'col.beta')} />
                            {r.b}
                          </span>{' '}
                          <span className="tr-drift flex items-center gap-1.5 text-[0.75rem] min-w-0" style={{ color: INK.primary }}>
                            <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: driftColor(drift) }} aria-hidden="true" />
                            <span className="sr-only">{tx(lang, 'col.drift')} </span>
                            {pct(Math.abs(drift), 0)} {drift < 0 ? tx(lang, 'trans.earlier') : tx(lang, 'trans.later')}
                          </span>{' '}
                          <span className="tr-sim font-mono text-[0.75rem] text-right tabular-nums flex items-center justify-end gap-1 whitespace-nowrap">
                            <CellLabel text={tx(lang, 'col.sim')} />
                            <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: similarityColor(p.maxSim) }} aria-hidden="true" />
                            {p.maxSim.toFixed(0)}
                          </span>{' '}
                          <span className="tr-text font-coptic text-[0.84375rem] text-academic-blue truncate min-w-0">
                            <span className="sr-only">{tx(lang, 'col.text')}: </span>
                            {spanText(tokensA, p.sStart, p.sEnd, 24)}
                          </span>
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
                    { name: witnessAlphaName, color: WITNESS.alpha, spans: unique.spansA, tokens: tokensA, tag: 'α', ref: refA },
                    { name: witnessBetaName, color: WITNESS.beta, spans: unique.spansB, tokens: tokensB, tag: 'β', ref: refB },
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
                          <div key={s.start} className="px-3 py-2 border-b border-gray-100 last:border-b-0" data-testid="unique-row">
                            <div className={`flex items-baseline justify-between gap-2 text-[0.75rem] ${col.ref ? 'font-sans' : 'font-mono'} text-slate-500 tabular-nums`}>
                              <span data-testid="unique-ref" title={`${col.tag} ${s.start + 1}–${s.end}`}>
                                {col.tag} {citeSpan(col.ref, s.start, s.end)}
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
                <div className="border border-gray-200 rounded-md overflow-hidden" data-testid="formula-list">
                  <div className="hidden sm:grid gap-3 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[0.6875rem] uppercase tracking-wider font-bold text-slate-500 fm-row" aria-hidden="true">
                    <span className="fm-phrase"><KeepGreek text={tx(lang, 'col.phrase')} /></span>
                    <span className="fm-len text-right"><KeepGreek text={tx(lang, 'col.tokens')} /></span>
                    <span className="fm-occ text-right"><KeepGreek text={tx(lang, 'col.occ')} /></span>
                    <span className="fm-where"><KeepGreek text={tx(lang, 'col.where')} /></span>
                  </div>
                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {formulae.slice(0, limFormula).map((f, i) => {
                      const sel = !!selectedMatch && f.positionsA.includes(selectedMatch.sourcePosition) && f.positionsB.includes(selectedMatch.targetPosition);
                      const where = `α ${citeSites(refA, f.sitesA, 3)} · β ${citeSites(refB, f.sitesB, 3)}`;
                      return (
                        <button
                          key={i}
                          type="button"
                          data-testid="formula-row"
                          onClick={() => onSelectMatch(f.example)}
                          aria-pressed={sel}
                          className={`${rowBase} gap-y-1 fm-row ${sel ? 'bg-red-50' : 'hover:bg-slate-50'}`}
                          style={{ boxShadow: sel ? `inset 3px 0 0 ${SELECTION.fill}` : undefined }}
                        >
                          <span className="fm-phrase font-coptic text-[0.84375rem] text-academic-blue truncate min-w-0">{f.text}</span>{' '}
                          <span className="fm-len font-mono text-[0.75rem] text-right text-slate-600 tabular-nums whitespace-nowrap">
                            {f.length}
                            <span className="sm:sr-only font-sans text-slate-600"> {tx(lang, 'col.tokens')}</span>
                          </span>{' '}
                          <span className="fm-occ font-mono text-[0.75rem] text-right text-slate-600 tabular-nums whitespace-nowrap">
                            <CellLabel text={tx(lang, 'col.occ')} />
                            {f.occurrencesA} / {f.occurrencesB}
                          </span>{' '}
                          <span className="fm-where font-mono text-[0.75rem] text-slate-600 truncate min-w-0">
                            <span className="sr-only">{tx(lang, 'col.where')}: </span>
                            {where}
                          </span>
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
