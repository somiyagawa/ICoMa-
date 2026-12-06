import React, { forwardRef, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Match, Token } from '../types';
import type { Passage } from '../services/insights';
import type { Language } from '../services/i18n';
import { fmtInt, tx } from '../services/i18nExtra';
import { rt } from '../services/export/reportStrings';
import { agreement, diffTokenRanges, joinWords, needsSpace, type DiffUnit } from '../services/export/textDiff';
import {
  APP_KINDS,
  apparatusEntries,
  apparatusHeader,
  apparatusText,
  countKinds,
  entryRef,
  zeroCounts,
  type AppEntry,
  type AppKind,
  type KindCounts,
} from '../services/export/apparatus';
import { ICOMA_VERSION, safeStem } from '../services/export/reportModel';
import { ChipToggle, KeepGreek, SegmentedControl, VizPanel } from './VizUI';

/**
 * Synopsis & critical apparatus.
 *
 * Every parallel passage is compared word by word (normalised: case, accents and
 * supralinear strokes do not count as differences, but are shown as orthographic
 * variants). The comparison runs in ~10 ms slices in the background, visible
 * passages first, so tens of thousands of tokens never block the page; only the
 * passages on screen are rendered, and very long passages are cut until expanded.
 */

interface Props {
  passages: readonly Passage[];
  tokensA: readonly Token[];
  tokensB: readonly Token[];
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  fontSize: number;
  selectedMatch: Match | null;
  onLocate: (m: Match) => void;
  help?: React.ReactNode;
}

type View = 'synopsis' | 'apparatus';
type Order = 'alpha' | 'extent';
type Filter = AppKind | 'identical';

interface Computed {
  units: DiffUnit[];
  entries: AppEntry[];
  counts: KindCounts;
  agree: number;
  words: number;
}

const PAGE = 30;
const WORD_CAP = 400; // words per column before "show the whole passage"
const ENTRY_CAP = 150; // apparatus entries per passage before "show all"

const byAlpha = (a: Passage, b: Passage) => a.sStart - b.sStart || a.tStart - b.tStart;
const extent = (p: Passage) => (p.sEnd - p.sStart) * p.maxSim;

const inPassage = (m: Match | null, p: Passage) =>
  !!m && m.sourcePosition >= p.sStart && m.sourcePosition < p.sEnd && m.targetPosition >= p.tStart && m.targetPosition < p.tEnd;

const KIND_SWATCH: Record<Filter, string> = {
  variant: 'bg-[#fdecc8] border-[#e9c98a]',
  omission: 'bg-[#e3ecfd] border-[#2563eb]',
  addition: 'bg-[#fdf0dc] border-[#b45309]',
  orthographic: 'bg-white border-slate-400 border-dotted',
  identical: 'bg-slate-100 border-slate-300',
};

/** Background, time-sliced comparison of every passage; `priority` ids go first. */
function useProgressiveDiffs(passages: readonly Passage[], tokensA: readonly Token[], tokensB: readonly Token[], priority: React.MutableRefObject<number[]>) {
  const store = useRef<{ key: readonly Passage[] | null; a: readonly Token[] | null; b: readonly Token[] | null; map: Map<number, Computed> }>({
    key: null,
    a: null,
    b: null,
    map: new Map(),
  });
  if (store.current.key !== passages || store.current.a !== tokensA || store.current.b !== tokensB)
    store.current = { key: passages, a: tokensA, b: tokensB, map: new Map() };
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const map = store.current.map;
    const byId = new Map(passages.map(p => [p.id, p]));
    const queue = [...passages].sort(byAlpha);
    let i = 0;
    let cancelled = false;
    let timer: number | undefined;
    let lastFlush = performance.now();
    const compute = (p: Passage) => {
      const units = diffTokenRanges(tokensA, p.sStart, p.sEnd, tokensB, p.tStart, p.tEnd);
      const entries = apparatusEntries(units, p.sStart);
      let words = 0;
      for (const u of units) words += Math.max(u.alpha.length, u.beta.length);
      map.set(p.id, { units, entries, counts: countKinds(entries), agree: agreement(units), words });
    };
    const step = () => {
      if (cancelled) return;
      const t0 = performance.now();
      do {
        let p: Passage | undefined;
        for (const id of priority.current) {
          if (!map.has(id)) {
            p = byId.get(id);
            if (p) break;
          }
        }
        if (!p) {
          while (i < queue.length && map.has(queue[i].id)) i++;
          p = queue[i];
        }
        if (!p) break;
        compute(p);
      } while (performance.now() - t0 < 10);
      const finished = map.size >= passages.length;
      if (finished || performance.now() - lastFlush > 150) {
        lastFlush = performance.now();
        setTick(x => x + 1);
      }
      if (!finished) timer = window.setTimeout(step, 0);
    };
    timer = window.setTimeout(step, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [passages, tokensA, tokensB, priority]);

  return { map: store.current.map, tick };
}

/** One column of the synopsis, styled like the HTML report. */
function renderSide(units: readonly DiffUnit[], side: 'alpha' | 'beta', cap: number): { nodes: React.ReactNode[]; cut: boolean } {
  const nodes: React.ReactNode[] = [];
  let last = '';
  let words = 0;
  let cut = false;
  for (let k = 0; k < units.length; k++) {
    if (words >= cap) {
      cut = true;
      break;
    }
    const u = units[k];
    const mine = side === 'alpha' ? u.alpha : u.beta;
    const other = side === 'alpha' ? u.beta : u.alpha;
    let first: string, end: string, node: React.ReactNode;
    if (mine.length) {
      const text = joinWords(mine);
      first = mine[0];
      end = mine[mine.length - 1];
      words += mine.length;
      const cls =
        u.kind === 'same'
          ? u.orthographic
            ? 'border-b-[1.5px] border-dotted border-slate-400'
            : ''
          : u.kind === 'variant'
            ? 'bg-[#fdecc8] rounded-sm px-px'
            : side === 'alpha'
              ? 'text-[#2563eb] underline decoration-2 underline-offset-[3px]'
              : 'text-[#b45309] underline decoration-2 underline-offset-[3px]';
      node = cls ? (
        <span key={k} className={cls} title={other.length ? joinWords(other) : undefined}>
          {text}
        </span>
      ) : (
        <React.Fragment key={k}>{text}</React.Fragment>
      );
    } else {
      first = end = '⁁';
      node = (
        <span key={k} className="text-slate-400 text-[0.8em] align-super select-none" title={joinWords(other)}>
          ⁁
        </span>
      );
    }
    if (nodes.length && needsSpace(last, first)) nodes.push(' ');
    nodes.push(node);
    last = end;
  }
  return { nodes, cut };
}

const Siglum: React.FC<{ s: 'α' | 'β' }> = ({ s }) => <span className="font-sans text-[0.85em] text-slate-500">{s}</span>;
const Abbr: React.FC<{ children: React.ReactNode }> = ({ children }) => <i className="font-serif text-slate-500">{children}</i>;

function EntryView({ e }: { e: AppEntry }) {
  const lemma = <span className="text-slate-800">{e.lemma}</span>;
  const bracket = (
    <>
      {' '}
      <span className="text-slate-400">]</span>{' '}
    </>
  );
  switch (e.kind) {
    case 'variant':
      return (
        <>
          {lemma}
          {bracket}
          <span className="bg-[#fdecc8] rounded-sm px-px">{e.reading}</span> <Siglum s="β" />
        </>
      );
    case 'orthographic':
      return (
        <>
          {lemma}
          {bracket}
          <span className="border-b-[1.5px] border-dotted border-slate-400">{e.reading}</span> <Siglum s="β" /> <Abbr>(orth.)</Abbr>
        </>
      );
    case 'omission':
      return (
        <>
          <span className="text-[#2563eb]">{e.lemma}</span>
          {bracket}
          <Abbr>om.</Abbr> <Siglum s="β" />
        </>
      );
    case 'addition':
      return (
        <>
          <Abbr>{e.anchor ?? 'post'}</Abbr> {lemma} <Abbr>add.</Abbr> <span className="text-[#b45309]">{e.reading}</span> <Siglum s="β" />
        </>
      );
  }
}


/**
 * Off-screen cards skip style, layout and paint (and stay searchable); without this the
 * browser re-lays out every card on each collation progress tick when the panel sits
 * below the fold in the Overview.
 */
const CARD_STYLE: React.CSSProperties = { contentVisibility: 'auto', containIntrinsicSize: 'auto 160px', contain: 'content' };

const pctText = (x: number) => `${(x * 100).toFixed(x >= 0.995 || x < 0.1 ? 0 : 1)}%`;

const PassageHeader: React.FC<{ p: Passage; c: Computed | undefined; n: number; lang: Language; onLocate: (m: Match) => void }> = ({ p, c, n, lang, onLocate }) => (
  <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 bg-slate-50 border-b border-gray-200 text-[10.5px] font-sans text-slate-500">
    <b className="text-academic-blue text-[11px]">§{fmtInt(lang, n)}</b>
    <span className="tabular-nums">
      <span style={{ color: '#2563eb' }}>α</span> {fmtInt(lang, p.sStart + 1)}–{fmtInt(lang, p.sEnd)}
    </span>
    <span className="tabular-nums">
      <span style={{ color: '#b45309' }}>β</span> {fmtInt(lang, p.tStart + 1)}–{fmtInt(lang, p.tEnd)}
    </span>
    {c && <span className="tabular-nums">{tx(lang, 'syn.agreement', { p: pctText(c.agree) })}</span>}
    {c && (
      <span className="flex items-center gap-1.5">
        {c.entries.length === 0 ? (
          <span className="text-slate-400">{tx(lang, 'syn.noDiff')}</span>
        ) : (
          APP_KINDS.filter(k => c.counts[k]).map(k => (
            <span key={k} className="inline-flex items-center gap-1" title={tx(lang, `syn.kind.${k}`)}>
              <span className={`inline-block w-2 h-2 rounded-sm border ${KIND_SWATCH[k]}`} />
              <span className="tabular-nums">{fmtInt(lang, c.counts[k])}</span>
            </span>
          ))
        )}
      </span>
    )}
    <button onClick={() => onLocate(p.best)} className="ml-auto font-semibold text-academic-blue hover:underline underline-offset-2" data-testid="syn-locate">
      {tx(lang, 'syn.locate')} →
    </button>
  </header>
);

interface CardProps {
  p: Passage;
  c: Computed | undefined;
  n: number;
  selected: boolean;
  open: boolean;
  fontSize: number;
  lang: Language;
  onLocate: (m: Match) => void;
  onExpand: (id: number) => void;
}

/** One synopsis card; memoised so progress ticks and selection elsewhere do not re-render it. */
const SynopsisCard = memo(function SynopsisCard({ p, c, n, selected, open, fontSize, lang, onLocate, onExpand, witnessAlphaName, witnessBetaName }: CardProps & { witnessAlphaName: string; witnessBetaName: string }) {
  const cap = open ? Infinity : WORD_CAP;
  const A = useMemo(() => (c ? renderSide(c.units, 'alpha', cap) : null), [c, cap]);
  const B = useMemo(() => (c ? renderSide(c.units, 'beta', cap) : null), [c, cap]);
  return (
    <article
      className={`rounded-md border overflow-hidden ${selected ? 'border-[#c9302c] ring-1 ring-[#c9302c]/30' : 'border-gray-200'}`}
      style={CARD_STYLE}
      data-testid="syn-passage"
    >
      <PassageHeader p={p} c={c} n={n} lang={lang} onLocate={onLocate} />
      {c && A && B ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x divide-gray-200">
            {(
              [
                ['α', witnessAlphaName, A, '#2563eb'],
                ['β', witnessBetaName, B, '#b45309'],
              ] as const
            ).map(([s, name, side, color]) => (
              <div key={s} className="px-3 py-2 min-w-0">
                <div className="text-[10px] font-semibold font-sans truncate mb-0.5" style={{ color }}>
                  {s} · {name}
                </div>
                <div className="font-coptic leading-[1.75] text-slate-800 break-words" style={{ fontSize, unicodeBidi: 'plaintext' }} dir="auto">
                  {side.nodes}
                  {side.cut && <span className="text-slate-400"> …</span>}
                </div>
              </div>
            ))}
          </div>
          {(A.cut || B.cut) && (
            <button
              onClick={() => onExpand(p.id)}
              className="w-full py-1 border-t border-dashed border-gray-200 text-[10.5px] font-semibold text-slate-500 hover:text-academic-blue"
            >
              {tx(lang, 'syn.showAll', { n: fmtInt(lang, c.words) })}
            </button>
          )}
        </>
      ) : (
        <div className="px-3 py-3 text-[11px] text-slate-400">…</div>
      )}
    </article>
  );
});

/** One passage of the apparatus (entries of the active kinds). */
const ApparatusSection = memo(function ApparatusSection({ p, c, n, selected, open, fontSize, lang, onLocate, onExpand, active }: CardProps & { active: ReadonlySet<Filter> }) {
  const entries = c ? c.entries.filter(e => active.has(e.kind)) : [];
  const list = open ? entries : entries.slice(0, ENTRY_CAP);
  return (
    <section className={selected ? 'bg-red-50/40' : ''} style={CARD_STYLE} data-testid="app-passage">
      <PassageHeader p={p} c={c} n={n} lang={lang} onLocate={onLocate} />
      {c ? (
        <ol className="px-3 py-1.5 space-y-0.5 font-coptic text-slate-700" style={{ fontSize: Math.max(12, fontSize - 1) }}>
          {list.map((e, k) => (
            <li key={k} className="grid grid-cols-[4.5rem_1fr] gap-2 items-baseline" data-kind={e.kind}>
              <span className="font-sans text-[10.5px] tabular-nums text-slate-400 text-right">{entryRef(e)}</span>
              <span className="min-w-0 break-words" dir="auto" style={{ unicodeBidi: 'plaintext' }}>
                <EntryView e={e} />
              </span>
            </li>
          ))}
          {list.length < entries.length && (
            <li>
              <button onClick={() => onExpand(p.id)} className="ml-[5rem] text-[10.5px] font-sans font-semibold text-slate-500 hover:text-academic-blue">
                {tx(lang, 'syn.showAllEntries', { n: fmtInt(lang, entries.length) })}
              </button>
            </li>
          )}
        </ol>
      ) : (
        <div className="px-3 py-2 text-[11px] text-slate-400">…</div>
      )}
    </section>
  );
});

const SynopsisPanel = forwardRef<HTMLDivElement, Props>(
  ({ passages, tokensA, tokensB, witnessAlphaName, witnessBetaName, lang, fontSize, selectedMatch, onLocate, help }, ref) => {
    const [view, setView] = useState<View>('synopsis');
    const [order, setOrder] = useState<Order>('alpha');
    const [active, setActive] = useState<Set<Filter>>(() => new Set<Filter>([...APP_KINDS, 'identical']));
    const [limit, setLimit] = useState(PAGE);
    const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
    const [copied, setCopied] = useState(false);
    const priority = useRef<number[]>([]);
    const expand = useCallback((id: number) => setExpanded(prev => new Set(prev).add(id)), []);

    useEffect(() => {
      setLimit(PAGE);
      setExpanded(new Set());
    }, [passages]);

    const { map, tick } = useProgressiveDiffs(passages, tokensA, tokensB, priority);
    const done = map.size;
    const total = passages.length;
    const complete = done >= total;

    // § numbers follow α order (as in the exported apparatus)
    const numberOf = useMemo(() => {
      const n = new Map<number, number>();
      [...passages].sort(byAlpha).forEach((p, i) => n.set(p.id, i + 1));
      return n;
    }, [passages]);

    const ordered = useMemo(
      () => (order === 'alpha' ? [...passages].sort(byAlpha) : [...passages].sort((a, b) => extent(b) - extent(a) || byAlpha(a, b))),
      [passages, order]
    );

    const totals = useMemo(() => {
      const c = zeroCounts();
      let identical = 0;
      for (const v of map.values()) {
        countKinds(v.entries, c);
        if (!v.entries.length) identical++;
      }
      return { ...c, identical };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, tick]);

    const keep = (p: Passage) => {
      const c = map.get(p.id);
      if (!c) return true; // not compared yet: keep its place
      if (view === 'apparatus') return c.entries.some(e => active.has(e.kind));
      return c.entries.length ? c.entries.some(e => active.has(e.kind)) : active.has('identical');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const filtered = useMemo(() => ordered.filter(keep), [ordered, map, tick, active, view]);
    const shown = filtered.slice(0, limit);
    priority.current = shown.map(p => p.id);

    const toggle = (f: Filter) =>
      setActive(prev => {
        const next = new Set(prev);
        if (next.has(f)) next.delete(f);
        else next.add(f);
        return next;
      });

    const kinds = new Set<AppKind>(APP_KINDS.filter(k => active.has(k)));
    const buildText = () => {
      const diffs = new Map<number, DiffUnit[]>();
      for (const [id, c] of map) diffs.set(id, c.units);
      return apparatusText({
        passages,
        diffs,
        kinds,
        header: apparatusHeader(k => rt(lang, k), witnessAlphaName, witnessBetaName, `ICoMa ${ICOMA_VERSION} · ${new Date().toLocaleDateString('sv-SE')}`),
      });
    };
    const copy = async () => {
      const text = buildText();
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    };
    const download = () => {
      const blob = new Blob(['\ufeff' + buildText()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeStem(witnessAlphaName, witnessBetaName)}-apparatus.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    };

    const filters: Filter[] = view === 'apparatus' ? APP_KINDS : [...APP_KINDS, 'identical'];
    const btn =
      'px-2 py-1 rounded-md text-[10.5px] font-medium font-sans border border-slate-200 bg-white text-slate-600 hover:border-academic-blue hover:text-academic-blue disabled:opacity-40 disabled:cursor-not-allowed';

    return (
      <VizPanel
        ref={ref}
        title={tx(lang, 'syn.title')}
        subtitle={tx(lang, 'syn.sub')}
        help={help}
        tag="NEW"
        toolbar={
          <div className="flex items-center gap-1.5">
            <button className={btn} onClick={copy} disabled={!complete || total === 0} data-testid="syn-copy" title={rt(lang, 'app.title')}>
              {copied ? `✓ ${tx(lang, 'syn.copied')}` : tx(lang, 'syn.copy')}
            </button>
            <button className={btn} onClick={download} disabled={!complete || total === 0} data-testid="syn-download">
              {tx(lang, 'syn.download')}
            </button>
          </div>
        }
      >
        <div data-testid="synopsis-panel" className="flex flex-col gap-2.5 font-sans">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl<View>
                value={view}
                onChange={v => {
                  setView(v);
                  setLimit(PAGE);
                }}
                ariaLabel={tx(lang, 'syn.title')}
                options={[
                  { value: 'synopsis', label: tx(lang, 'syn.view.synopsis') },
                  { value: 'apparatus', label: tx(lang, 'syn.view.apparatus') },
                ]}
              />
              <SegmentedControl<Order>
                value={order}
                onChange={setOrder}
                ariaLabel={tx(lang, 'syn.order')}
                options={[
                  { value: 'alpha', label: tx(lang, 'syn.order.alpha') },
                  { value: 'extent', label: tx(lang, 'syn.order.extent') },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="filters">
              {filters.map(f => (
                <ChipToggle key={f} active={active.has(f)} onClick={() => toggle(f)} title={tx(lang, `syn.kind.${f}`)}>
                  <span className="inline-flex items-center gap-1.5" data-kind={f}>
                    <span className={`inline-block w-2.5 h-2.5 rounded-sm border ${KIND_SWATCH[f]}`} />
                    <KeepGreek text={tx(lang, `syn.kind.${f}`)} />
                    <span className="tabular-nums opacity-70">{fmtInt(lang, totals[f])}</span>
                  </span>
                </ChipToggle>
              ))}
            </div>
          </div>

          {!complete && total > 0 && (
            <div className="flex items-center gap-2 text-[10.5px] text-slate-500" data-testid="syn-progress">
              <div className="h-1 w-32 bg-slate-100 rounded overflow-hidden">
                <div className="h-full bg-academic-blue/60" style={{ width: `${(done / total) * 100}%` }} />
              </div>
              <span className="tabular-nums">{tx(lang, 'syn.computing', { done: fmtInt(lang, done), total: fmtInt(lang, total) })}</span>
            </div>
          )}

          {view === 'synopsis' ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-500">
              <span className="font-semibold text-slate-600">{rt(lang, 'leg.title')}:</span>
              <span className="border-b-[1.5px] border-dotted border-slate-400">{rt(lang, 'leg.ortho')}</span>
              <span className="bg-[#fdecc8] rounded-sm px-1">{rt(lang, 'leg.variant')}</span>
              <span className="text-[#2563eb] underline decoration-2 underline-offset-[3px]">
                <KeepGreek text={rt(lang, 'leg.alphaOnly')} />
              </span>
              <span className="text-[#b45309] underline decoration-2 underline-offset-[3px]">
                <KeepGreek text={rt(lang, 'leg.betaOnly')} />
              </span>
              <span>
                <span className="text-slate-400 align-super">⁁</span> {rt(lang, 'leg.gap')}
              </span>
            </div>
          ) : (
            <p className="text-[10.5px] leading-snug text-slate-500">
              {rt(lang, 'app.key')} {rt(lang, 'app.numbers')}
            </p>
          )}

          {total === 0 ? (
            <p className="py-8 text-center text-[12px] text-slate-400">{tx(lang, 'syn.noPassages')}</p>
          ) : filtered.length === 0 && complete ? (
            <p className="py-8 text-center text-[12px] text-slate-400">{tx(lang, 'syn.empty')}</p>
          ) : view === 'synopsis' ? (
            <div className="flex flex-col gap-2.5">
              {shown.map(p => (
                <SynopsisCard
                  key={p.id}
                  p={p}
                  c={map.get(p.id)}
                  n={numberOf.get(p.id) ?? 0}
                  selected={inPassage(selectedMatch, p)}
                  open={expanded.has(p.id)}
                  fontSize={fontSize}
                  witnessAlphaName={witnessAlphaName}
                  witnessBetaName={witnessBetaName}
                  lang={lang}
                  onLocate={onLocate}
                  onExpand={expand}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-gray-200 divide-y divide-gray-100" data-testid="apparatus-list">
              {shown.map(p => (
                <ApparatusSection
                  key={p.id}
                  p={p}
                  c={map.get(p.id)}
                  n={numberOf.get(p.id) ?? 0}
                  selected={inPassage(selectedMatch, p)}
                  open={expanded.has(p.id)}
                  active={active}
                  fontSize={fontSize}
                  lang={lang}
                  onLocate={onLocate}
                  onExpand={expand}
                />
              ))}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="flex items-center justify-between gap-3 text-[10.5px] text-slate-500">
              <span className="tabular-nums">{tx(lang, 'syn.shown', { shown: fmtInt(lang, shown.length), total: fmtInt(lang, filtered.length) })}</span>
              {filtered.length > limit && (
                <button onClick={() => setLimit(l => l + PAGE)} className="px-3 py-1 rounded border border-dashed border-gray-300 font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue">
                  {tx(lang, 'syn.more', { n: fmtInt(lang, Math.min(PAGE, filtered.length - limit)) })}
                </button>
              )}
            </div>
          )}
        </div>
      </VizPanel>
    );
  }
);
SynopsisPanel.displayName = 'SynopsisPanel';

/** Memoised: collation progress ticks re-render the app many times a second. */
export default memo(SynopsisPanel);
