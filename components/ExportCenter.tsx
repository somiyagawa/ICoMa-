import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisConfig, AnalysisResult, Match } from '../types';
import type { AIAnalysisResult } from '../services/aiAnalysisService';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { witnessName } from '../services/witnessName';
import { computeInsights } from '../services/insights';
import type { Figure } from '../services/export/figureCapture';
import { buildReportModel, detectComplexScripts, safeStem, type ExportScope } from '../services/export/reportModel';
import { REPORT_LANGUAGES } from '../services/export/reportStrings';
import { passageDiffs } from '../services/export/tei';
import { produce, saveBlob, type ExportFormat } from '../services/export/exportService';
import type { RefIndex } from '../services/refs';
import type { Reviews } from '../services/review';

/**
 * Export centre: every output of a collation in one place — reports, data,
 * TEI edition, figures, and a research package that bundles them all.
 * Rendered as a modal so it stays open while figures are captured from the
 * chart views underneath.
 */
interface Props {
  lang: Language;
  result: AnalysisResult;
  shownMatches: readonly Match[];
  /** Human-readable description of the current filter, or undefined when nothing is filtered. */
  filterNote?: string;
  /** The names the reader gave the witnesses ('' when none: “Witness α / β” in the report's language). */
  witnessA: string;
  witnessB: string;
  textA: string;
  textB: string;
  config: AnalysisConfig;
  ai: AIAnalysisResult[];
  captureFigures: (onStatus: (s: string) => void) => Promise<Figure[]>;
  onClose: () => void;
  refA?: RefIndex | null;
  refB?: RefIndex | null;
  reviews?: Reviews;
  /** Removes rejected matches when the scholar chose to leave them out. */
  dropRejected?: (list: readonly Match[]) => readonly Match[];
  reviewNote?: (list: readonly Match[], kept: readonly Match[]) => string | undefined;
  /** The current filter and the review counts as data, said by the reports in their own language. */
  filterScope?: ExportScope['filter'];
  reviewScope?: (list: readonly Match[], kept: readonly Match[]) => ExportScope['review'];
  rejectedCount?: number;
  excludeRejected?: boolean;
  setExcludeRejected?: (v: boolean) => void;
  /** Copies a link that carries both texts, the settings and the review; resolves to the notice to show. */
  onShareLink?: () => Promise<{ ok: boolean; text: string }>;
}

interface Item {
  format: ExportFormat;
  ext: string;
  color: string;
  title: string;
  desc: string;
  figures?: boolean;
}

const NEEDS_FIGURES: ExportFormat[] = ['pdf', 'docx', 'html', 'latex', 'figures', 'package'];
const NEEDS_DIFFS: ExportFormat[] = ['xlsx', 'csv-passages', 'csv-variants', 'json', 'tei', 'package'];

const ExportCenter: React.FC<Props> = props => {
  const { lang, result, shownMatches, filterNote, onClose } = props;
  const [reportLang, setReportLang] = useState<Language>(lang);
  const filtered = !!filterNote && shownMatches.length !== result.matches.length;
  const [scope, setScope] = useState<'filtered' | 'all'>(filtered ? 'filtered' : 'all');
  const [withFigures, setWithFigures] = useState(true);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [status, setStatus] = useState<string>('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const figureCache = useRef<Figure[] | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const complex = useMemo(() => detectComplexScripts(props.textA, props.textB), [props.textA, props.textB]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const hasWordAlignment = useMemo(() => result.matches.some(m => !!m.ops), [result.matches]);

  const groups: { title: string; items: Item[] }[] = [
    {
      title: tx(lang, 'xc.g.reports'),
      items: [
        { format: 'pdf', ext: 'PDF', color: '#c9302c', title: tx(lang, 'xc.pdf'), desc: tx(lang, 'xc.pdf.d'), figures: true },
        { format: 'docx', ext: 'DOCX', color: '#2b579a', title: tx(lang, 'xc.docx'), desc: tx(lang, 'xc.docx.d'), figures: true },
        { format: 'html', ext: 'HTML', color: '#0f766e', title: tx(lang, 'xc.html'), desc: tx(lang, 'xc.html.d'), figures: true },
        { format: 'latex', ext: 'TEX', color: '#3d6b35', title: tx(lang, 'xc.latex'), desc: tx(lang, 'xc.latex.d'), figures: true },
        { format: 'md', ext: 'MD', color: '#52606d', title: tx(lang, 'xc.md'), desc: tx(lang, 'xc.md.d') },
      ],
    },
    {
      title: tx(lang, 'xc.g.data'),
      items: [
        { format: 'xlsx', ext: 'XLSX', color: '#1d6f42', title: tx(lang, 'xc.xlsx'), desc: tx(lang, 'xc.xlsx.d') },
        { format: 'csv-matches', ext: 'CSV', color: '#5f6b7a', title: tx(lang, 'xc.csvm'), desc: tx(lang, 'xc.csvm.d') },
        { format: 'csv-passages', ext: 'CSV', color: '#5f6b7a', title: tx(lang, 'xc.csvp'), desc: tx(lang, 'xc.csvp.d') },
        { format: 'csv-variants', ext: 'CSV', color: '#5f6b7a', title: tx(lang, 'xc.csvv'), desc: tx(lang, 'xc.csvv.d') },
        { format: 'csv-index', ext: 'CSV', color: '#5f6b7a', title: tx(lang, 'xc.csvi'), desc: tx(lang, 'xc.csvi.d') },
        // only SIA records how the words of a match stand against each other
        ...(hasWordAlignment ? [{ format: 'csv-alignment' as const, ext: 'CSV', color: '#5f6b7a', title: tx(lang, 'xc.csva'), desc: tx(lang, 'xc.csva.d') }] : []),
        { format: 'json', ext: 'JSON', color: '#7d6549', title: tx(lang, 'xc.json'), desc: tx(lang, 'xc.json.d') },
      ],
    },
    {
      title: tx(lang, 'xc.g.edition'),
      items: [{ format: 'tei', ext: 'TEI', color: '#6d28d9', title: tx(lang, 'xc.tei'), desc: tx(lang, 'xc.tei.d') }],
    },
    {
      title: tx(lang, 'xc.g.figures'),
      items: [{ format: 'figures', ext: 'ZIP', color: '#b45309', title: tx(lang, 'xc.figzip'), desc: tx(lang, 'xc.figzip.d'), figures: true }],
    },
  ];

  const run = async (format: ExportFormat) => {
    if (busy) return;
    setBusy(format);
    setMessage(null);
    const label = [...groups.flatMap(g => g.items), { format: 'package', title: tx(lang, 'xc.package') } as Item].find(i => i.format === format)?.title ?? format;
    try {
      let figures: Figure[] = [];
      if (NEEDS_FIGURES.includes(format) && (withFigures || format === 'figures')) {
        if (!figureCache.current) {
          setStatus(tx(lang, 'xc.status.figures'));
          figureCache.current = await props.captureFigures(s => setStatus(`${tx(lang, 'xc.status.figures')} ${s}`));
        }
        figures = figureCache.current;
      }
      setStatus(tx(lang, 'xc.status.build', { f: label }));
      await new Promise(r => setTimeout(r, 30)); // let the status paint
      const listed = scope === 'all' ? result.matches : shownMatches;
      const matches = props.dropRejected ? props.dropRejected(listed) : listed;
      const insights = computeInsights(matches, result.tokensA, result.tokensB);
      const notes = [scope === 'filtered' ? filterNote : undefined, props.reviewNote?.(listed, matches)].filter(Boolean);
      const model = buildReportModel({
        lang: reportLang,
        witnessA: witnessName(reportLang, 'a', props.witnessA),
        witnessB: witnessName(reportLang, 'b', props.witnessB),
        witnessNamed: { a: !!props.witnessA.trim(), b: !!props.witnessB.trim() },
        textA: props.textA,
        textB: props.textB,
        config: props.config,
        result,
        matches,
        scopeNote: notes.length ? notes.join('; ') : undefined,
        scope: { filter: scope === 'filtered' ? props.filterScope : undefined, review: props.reviewScope?.(listed, matches) },
        insights,
        figures,
        ai: props.ai,
        refA: props.refA,
        refB: props.refB,
        reviews: props.reviews,
      });
      const diffs = NEEDS_DIFFS.includes(format) ? passageDiffs(insights.passages, result.tokensA, result.tokensB) : new Map();
      const file = await produce(format, { model, diffs, stem: safeStem(witnessName(reportLang, 'a', props.witnessA), witnessName(reportLang, 'b', props.witnessB)), onStatus: s => setStatus(`${tx(lang, 'xc.status.build', { f: label })} ${s}`) });
      saveBlob(file);
      setMessage({ ok: true, text: tx(lang, 'xc.done', { name: file.name }) });
    } catch (e) {
      console.error('[ICoMa export]', e);
      setMessage({ ok: false, text: tx(lang, 'xc.failed', { msg: (e as Error)?.message || String(e) }) });
    } finally {
      setBusy(null);
      setStatus('');
    }
  };

  const Row: React.FC<{ item: Item }> = ({ item }) => (
    <button
      type="button"
      onClick={() => run(item.format)}
      disabled={!!busy}
      data-export={item.format}
      className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md border transition-colors ${
        busy === item.format ? 'border-academic-blue bg-blue-50/60' : 'border-gray-200 bg-white hover:border-academic-blue hover:bg-slate-50'
      } disabled:cursor-wait`}
    >
      <span className="shrink-0 w-11 h-7 rounded text-[0.71875rem] font-bold tracking-wide text-white flex items-center justify-center font-sans" style={{ background: item.color }}>
        {item.ext}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.875rem] font-semibold text-academic-blue font-sans">{item.title}</span>
        <span className="block text-[0.78125rem] leading-snug text-slate-500 font-sans">{item.desc}</span>
        {item.format === 'pdf' && complex.length > 0 && (
          <span className="block mt-1 text-[0.75rem] leading-snug text-amber-700 font-sans">{tx(lang, 'xc.shaping', { scripts: complex.join(', ') })}</span>
        )}
      </span>
      <span className="shrink-0 self-center text-slate-500" aria-hidden="true">
        {busy === item.format ? (
          <svg className="w-4 h-4 animate-spin text-academic-blue" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
            <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M5 20h14" />
          </svg>
        )}
      </span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[110] overflow-y-auto bg-[#1c2836]/55 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="export-title" data-testid="export-center">
      <div className="min-h-full flex items-start justify-center p-4 sm:p-8">
        <div ref={dialogRef} tabIndex={-1} className="w-full max-w-[980px] bg-academic-cream rounded-lg shadow-2xl border border-white/40 overflow-hidden focus:outline-none">
          <div className="px-6 pt-5 pb-4 border-b border-gray-200 bg-white/70 flex items-start justify-between gap-4">
            <div>
              <h2 id="export-title" className="text-[1.375rem] font-serif font-bold text-academic-blue">
                {tx(lang, 'xc.title')}
              </h2>
              <p className="text-[0.84375rem] text-slate-500 font-sans mt-0.5">{tx(lang, 'xc.sub')}</p>
            </div>
            <button onClick={onClose} disabled={!!busy} className="w-8 h-8 rounded-full text-slate-500 hover:text-academic-red hover:bg-gray-100 text-xl leading-none disabled:opacity-40" aria-label={tx(lang, 'xc.close')}>
              ×
            </button>
          </div>

          {/* Options */}
          <div className="px-6 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-gray-200 font-sans text-[0.8125rem] text-slate-600 bg-white/40">
            <label className="flex items-center gap-2">
              <span className="font-semibold text-slate-500">{tx(lang, 'xc.reportLang')}</span>
              <select value={reportLang} onChange={e => setReportLang(e.target.value as Language)} className="border border-gray-300 rounded px-2 py-1 bg-white text-[0.8125rem]" data-testid="report-lang">
                {REPORT_LANGUAGES.map(l => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2" role="radiogroup" aria-label={tx(lang, 'xc.scope')}>
              <span className="font-semibold text-slate-500">{tx(lang, 'xc.scope')}</span>
              {(['filtered', 'all'] as const).map(sv => (
                <label key={sv} className={`flex items-center gap-1.5 ${sv === 'filtered' && !filtered ? 'opacity-40' : ''}`}>
                  <input type="radio" name="xc-scope" checked={scope === sv} disabled={sv === 'filtered' && !filtered} onChange={() => setScope(sv)} className="accent-academic-blue" />
                  {sv === 'filtered' ? tx(lang, 'xc.scope.filtered', { n: fmtInt(lang, shownMatches.length) }) : tx(lang, 'xc.scope.all', { n: fmtInt(lang, result.matches.length) })}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={withFigures} onChange={e => setWithFigures(e.target.checked)} className="accent-academic-blue" />
              {tx(lang, 'xc.figures')}
            </label>
            {!!props.rejectedCount && props.setExcludeRejected && (
              <label className="flex items-center gap-1.5" data-testid="xc-exclude-rejected">
                <input type="checkbox" checked={!!props.excludeRejected} onChange={e => props.setExcludeRejected?.(e.target.checked)} className="accent-academic-blue" />
                {tx(lang, 'rv.excludeRejected', { n: fmtInt(lang, props.rejectedCount) })}
              </label>
            )}
          </div>

          <div className="px-6 py-5 grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-5">
            {groups.map(g => (
              <section key={g.title} className={g.items.length > 2 ? 'lg:row-span-2' : ''}>
                <h3 className="text-[0.75rem] uppercase tracking-widest font-bold text-slate-500 font-sans mb-2">{g.title}</h3>
                <div className="flex flex-col gap-2">
                  {g.items.map(it => (
                    <Row key={it.format} item={it} />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Link */}
          {props.onShareLink && (
            <div className="px-6 pb-5">
              <h3 className="text-[0.75rem] uppercase tracking-widest font-bold text-slate-500 font-sans mb-2">{tx(lang, 'xc.g.link')}</h3>
              <button
                type="button"
                onClick={async () => {
                  if (busy) return;
                  setMessage(null);
                  const r = await props.onShareLink!();
                  setMessage({ ok: r.ok, text: r.text });
                }}
                disabled={!!busy}
                data-testid="xc-share"
                className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md border border-gray-200 bg-white hover:border-academic-blue hover:bg-slate-50 transition-colors disabled:cursor-wait"
              >
                <span className="shrink-0 w-11 h-7 rounded text-white flex items-center justify-center" style={{ background: '#6d28d9' }} aria-hidden="true">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.875rem] font-semibold text-academic-blue font-sans">{tx(lang, 'share.title')}</span>
                  <span className="block text-[0.78125rem] leading-snug text-slate-500 font-sans">{tx(lang, 'share.desc')}</span>
                </span>
              </button>
            </div>
          )}

          {/* Package */}
          <div className="px-6 pb-5">
            <h3 className="text-[0.75rem] uppercase tracking-widest font-bold text-slate-500 font-sans mb-2">{tx(lang, 'xc.g.package')}</h3>
            <button
              type="button"
              onClick={() => run('package')}
              disabled={!!busy}
              data-export="package"
              className="w-full text-left flex items-center gap-4 px-4 py-3.5 rounded-md border-2 border-academic-blue/80 bg-gradient-to-r from-white to-slate-50 hover:from-slate-50 hover:to-blue-50 transition-colors disabled:cursor-wait"
            >
              <span className="shrink-0 w-12 h-12 rounded-md bg-academic-blue text-white flex items-center justify-center">
                {busy === 'package' ? (
                  <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                    <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold text-academic-blue font-sans">{tx(lang, 'xc.package')} · ZIP</span>
                <span className="block text-[0.8125rem] leading-snug text-slate-500 font-sans">{tx(lang, 'xc.package.d')}</span>
              </span>
            </button>
          </div>

          <div className="px-6 py-2.5 border-t border-gray-200 bg-white/70 min-h-[38px] text-[0.8125rem] font-sans flex items-center" aria-live="polite">
            {status ? (
              <span className="text-academic-blue">{status}</span>
            ) : message ? (
              <span className={message.ok ? 'text-emerald-700' : 'text-academic-red'}>
                {message.ok ? '✓ ' : '✕ '}
                {message.text}
              </span>
            ) : (
              <span className="text-slate-500">{witnessName(lang, 'a', props.witnessA)} · {witnessName(lang, 'b', props.witnessB)}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExportCenter;
