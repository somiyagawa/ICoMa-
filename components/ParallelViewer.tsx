import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { Token, Alignment, Match } from '../types';
import { SELECTION, similarityColor } from './chartTheme';
import { useTx } from '../services/uiLang';
import { useRefs } from '../services/workspace';
import { citeMatch, placeOfMatch } from '../services/refs';
import { VerdictBadge } from './Review';
import { formatE } from '../services/sia';
import { isRtl } from '../services/concordance';
import { ConcordanceList, FindInput, FindStatus, useReaderFind } from './ReaderFind';

interface ParallelViewerProps {
  tokensA: Token[];
  tokensB: Token[];
  alignments: Alignment[];
  matches: Match[];
  onSelectMatch: (match: Match | null) => void;
  selectedMatch: Match | null;
  witnessAlphaName?: string;
  witnessBetaName?: string;
  fontSize?: number;
  onInspectMatch?: (match: Match) => void;
  /** The "?" that opens the reader's help topic, shown after the title. */
  help?: React.ReactNode;
  /** A place to bring into view (the command palette's “Go to …”); handled once, then `onGoToDone`. */
  goTo?: ReaderGoto | null;
  onGoToDone?: () => void;
}

/** A place the reader is asked to go to: the first token range [from, to) of the place in each witness
 *  (null where the witness lacks it), the place as cited, and a number that changes with every request. */
export interface ReaderGoto {
  a: [number, number] | null;
  b: [number, number] | null;
  /** The witness that lacks a place asked of both (null: none, or the place was asked of one witness). */
  missing: 'α' | 'β' | null;
  label: string;
  n: number;
}

/** At most this many words of a place are marked (a whole chapter would otherwise light up a screen). */
const GOTO_MARK_MAX = 600;
/** How long the words of the place stay marked. */
const GOTO_MARK_MS = 3000;

// ─── Scale-safe rendering helpers ──────────────────────────────────────────
// Text is rendered in blocks of CHUNK tokens. A block mounts its words only when it
// comes near the viewport (IntersectionObserver), and blocks are memoised, so a
// selection change re-renders at most the two blocks it touches. Hover cross-links
// and clicks use event delegation and direct class toggling: no React re-render.
const CHUNK = 400;

type Side = 'A' | 'B';

/** Per-token presentation, computed once per result. */
interface SideModel {
  tokens: Token[];
  best: Float32Array; // best alignment similarity per token (−1 = none)
  matchAt: Int32Array; // index into `matches` of the strongest match covering the token (−1 = none)
  links: Int32Array[]; // aligned token indices on the other side (for hover cross-links)
  /** Reference labels ("1:3", "§ 5") by the token that opens their line: shown as verse numbers. */
  marks: ReadonlyMap<number, string> | null;
  /** The witness is written from right to left (Hebrew, Arabic, Syriac …): its words run that way. */
  rtl: boolean;
}

/** Most of a sample of the words are in a right-to-left script. */
function isRtlWitness(tokens: readonly Token[]): boolean {
  const step = Math.max(1, Math.floor(tokens.length / 300));
  let rtl = 0;
  let n = 0;
  for (let i = 0; i < tokens.length; i += step) {
    n++;
    if (isRtl(tokens[i].text)) rtl++;
  }
  return n > 0 && rtl * 2 > n;
}

const tokenClass = (best: number, focusOnly: boolean) => {
  if (best < 0) return focusOnly ? 'pv-tok pv-none pv-dim' : 'pv-tok pv-none';
  return best >= 95 ? 'pv-tok pv-s3' : best >= 80 ? 'pv-tok pv-s2' : 'pv-tok pv-s1';
};

const TokenBlock = memo(function TokenBlock({
  model,
  from,
  to,
  focusOnly,
  selFrom,
  selTo,
  mounted,
  estHeight,
}: {
  model: SideModel;
  from: number;
  to: number;
  focusOnly: boolean;
  selFrom: number; // selection range clipped to this block (−1 when none)
  selTo: number;
  mounted: boolean;
  estHeight: number;
}) {
  if (!mounted) return <div data-block-from={from} className="pv-block" style={{ height: estHeight }} />;
  const out: React.ReactNode[] = [];
  let lastEnd = from > 0 ? model.tokens[from - 1].end : 0;
  for (let i = from; i < to; i++) {
    const tok = model.tokens[i];
    if (tok.start > lastEnd) out.push(' ');
    lastEnd = tok.end;
    const sel = i >= selFrom && i < selTo;
    const mark = model.marks?.get(i);
    if (mark !== undefined)
      out.push(
        <span key={`r${i}`} className="pv-ref" data-ref={mark}>
          {mark}
        </span>
      );
    out.push(
      <span key={i} data-token-index={i} className={sel ? 'pv-tok pv-sel' : tokenClass(model.best[i], focusOnly)}>
        {tok.text}
      </span>
    );
  }
  return (
    <div data-block-from={from} className="pv-block">
      {out}
    </div>
  );
});

function buildSideModel(tokens: Token[], other: number, alignments: Alignment[], matches: Match[], side: Side, marks: ReadonlyMap<number, string> | null): SideModel {
  const n = tokens.length;
  const best = new Float32Array(n).fill(-1);
  const linkLists: number[][] = [];
  for (const a of alignments) {
    const i = side === 'A' ? a.sourceIndex : a.targetIndex;
    const j = side === 'A' ? a.targetIndex : a.sourceIndex;
    if (i < 0 || i >= n || j < 0 || j >= other) continue;
    if (a.similarity > best[i]) best[i] = a.similarity;
    (linkLists[i] || (linkLists[i] = [])).push(j);
  }
  const matchAt = new Int32Array(n).fill(-1);
  const bestMatchSim = new Float32Array(n).fill(-1);
  matches.forEach((m, k) => {
    const start = side === 'A' ? m.sourcePosition : m.targetPosition;
    const len = Math.max(1, (side === 'B' && m.targetLength) || m.length || 1);
    for (let i = start; i < Math.min(n, start + len); i++) {
      if (m.similarity > bestMatchSim[i]) {
        bestMatchSim[i] = m.similarity;
        matchAt[i] = k;
      }
    }
  });
  // Results without word alignments (semantic mode, compact history) still get highlighting
  if (alignments.length === 0) for (let i = 0; i < n; i++) best[i] = bestMatchSim[i];
  const empty = new Int32Array(0);
  const links: Int32Array[] = new Array(n);
  for (let i = 0; i < n; i++) links[i] = linkLists[i] ? Int32Array.from(linkLists[i]) : empty;
  return { tokens, best, matchAt, links, marks: marks && marks.size ? marks : null, rtl: isRtlWitness(tokens) };
}

const ParallelViewer: React.FC<ParallelViewerProps> = ({
  tokensA,
  tokensB,
  alignments,
  matches,
  onSelectMatch,
  selectedMatch,
  witnessAlphaName = 'Source Text',
  witnessBetaName = 'Target Text',
  fontSize = 15,
  onInspectMatch,
  help,
  goTo,
  onGoToDone,
}) => {
  const L = useTx();
  const ws = useRefs();
  const [syncScroll, setSyncScroll] = useState<boolean>(false);
  const [focusMatchesOnly, setFocusMatchesOnly] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const containerARef = useRef<HTMLDivElement>(null);
  const containerBRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef<boolean>(false);

  const marksA = ws.refA?.openings ?? null;
  const marksB = ws.refB?.openings ?? null;
  const modelA = useMemo(() => buildSideModel(tokensA, tokensB.length, alignments, matches, 'A', marksA), [tokensA, tokensB.length, alignments, matches, marksA]);
  const modelB = useMemo(() => buildSideModel(tokensB, tokensA.length, alignments, matches, 'B', marksB), [tokensB, tokensA.length, alignments, matches, marksB]);

  // Which blocks have mounted their words (grows as the user scrolls; never shrinks)
  const [mountedA, setMountedA] = useState<Set<number>>(() => new Set([0, 1, 2]));
  const [mountedB, setMountedB] = useState<Set<number>>(() => new Set([0, 1, 2]));
  useEffect(() => {
    setMountedA(new Set([0, 1, 2]));
    setMountedB(new Set([0, 1, 2]));
  }, [tokensA, tokensB]);
  const blockHeight = Math.round(CHUNK * 1.9 * Math.max(12, fontSize + 1) * 0.42); // rough estimate for placeholders

  const mountBlocks = (side: Side, blocks: number[]) => {
    const set = side === 'A' ? setMountedA : setMountedB;
    set(prev => {
      if (blocks.every(b => prev.has(b))) return prev;
      const next = new Set(prev);
      blocks.forEach(b => next.add(b));
      return next;
    });
  };

  // Mount blocks that approach the viewport
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    ([['A', containerARef], ['B', containerBRef]] as const).forEach(([side, ref]) => {
      const root = ref.current;
      if (!root) return;
      const io = new IntersectionObserver(
        entries => {
          const hit = entries.filter(e => e.isIntersecting).map(e => Math.floor(Number((e.target as HTMLElement).dataset.blockFrom) / CHUNK));
          if (hit.length) mountBlocks(side, hit);
        },
        { root, rootMargin: '1200px 0px' }
      );
      root.querySelectorAll('.pv-block').forEach(el => io.observe(el));
      observers.push(io);
    });
    return () => observers.forEach(o => o.disconnect());
    // re-observe after (un)mounting changes the placeholder set
  }, [modelA, modelB, mountedA, mountedB]);

  // Scroll both panes to the selected match (mounting its blocks first)
  useEffect(() => {
    if (!selectedMatch) return;
    mountBlocks('A', [Math.floor(selectedMatch.sourcePosition / CHUNK)]);
    mountBlocks('B', [Math.floor(selectedMatch.targetPosition / CHUNK)]);
    const id = requestAnimationFrame(() => {
      const scrollTo = (container: HTMLDivElement | null, tokenIndex: number) => {
        if (!container) return;
        const el = container.querySelector(`[data-token-index="${tokenIndex}"]`) as HTMLElement | null;
        if (!el) return;
        const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top;
        container.scrollTo({ top: container.scrollTop + offset - container.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
      };
      scrollTo(containerARef.current, selectedMatch.sourcePosition);
      scrollTo(containerBRef.current, selectedMatch.targetPosition);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMatch]);

  // Go to a place (the command palette): each column to the start of the place in its witness, near the top,
  // its words marked for a moment; a column whose witness lacks the place stays where it is
  const gotoMarked = useRef<HTMLElement[]>([]);
  const gotoTimer = useRef<number | undefined>(undefined);
  const gotoSettle = useRef(0);
  const [gotoLive, setGotoLive] = useState('');
  const clearGotoMarks = () => {
    window.clearTimeout(gotoTimer.current);
    for (const el of gotoMarked.current) el.classList.remove('pv-goto');
    gotoMarked.current = [];
  };
  useEffect(
    () => () => {
      clearGotoMarks();
      cancelAnimationFrame(gotoSettle.current);
    },
    []
  );
  useEffect(() => {
    if (!goTo) return;
    const want = ([['A', goTo.a, containerARef], ['B', goTo.b, containerBRef]] as const).filter(x => x[1]);
    for (const [side, r] of want) {
      // the blocks of the place and one on either side, drawn before measuring, so that their real heights are known
      const last = Math.floor(((side === 'A' ? tokensA : tokensB).length - 1) / CHUNK);
      const from = Math.max(0, Math.floor(r![0] / CHUNK) - 1);
      const to = Math.min(last, Math.floor((Math.min(r![1], r![0] + GOTO_MARK_MAX) - 1) / CHUNK) + 1);
      mountBlocks(side, Array.from({ length: to - from + 1 }, (_, k) => from + k));
    }
    clearGotoMarks();
    // a screen reader hears where the reader went (and which witness lacks the place)
    const said = L('pv.goto.live', { p: goTo.label });
    setGotoLive(goTo.missing ? `${said}${/[。！？]$/.test(said) ? '' : ' '}${L('pv.goto.missing', { s: goTo.missing })}` : said);
    cancelAnimationFrame(gotoSettle.current);
    let tries = 0;
    let id = requestAnimationFrame(function step() {
      const pending = want.filter(([, r, ref]) => !ref.current?.querySelector(`[data-token-index="${r![0]}"]`));
      if (pending.length && tries++ < 12) {
        id = requestAnimationFrame(step);
        return;
      }
      // where a column must stand for the place to open near its top (a little below, so that the line is seen whole)
      const wanted = (root: HTMLElement, el: HTMLElement) =>
        Math.max(0, Math.min(root.scrollHeight - root.clientHeight, root.scrollTop + el.getBoundingClientRect().top - root.getBoundingClientRect().top - Math.min(48, root.clientHeight * 0.15)));
      const far: [HTMLElement, HTMLElement][] = [];
      for (const [, r, ref] of want) {
        const root = ref.current;
        const first = root?.querySelector<HTMLElement>(`[data-token-index="${r![0]}"]`);
        if (!root || !first) continue;
        const label = first.previousElementSibling?.classList.contains('pv-ref') ? (first.previousElementSibling as HTMLElement) : null;
        const top = wanted(root, label ?? first);
        // a long way is jumped, not scrolled: scrolling smoothly past the blocks between would draw each of them,
        // and the heights they take on would move the place away from where the scroll was aimed
        const isFar = Math.abs(top - root.scrollTop) > root.clientHeight * 1.5;
        root.scrollTo({ top, behavior: isFar ? 'auto' : 'smooth' });
        if (isFar) far.push([root, label ?? first]);
        if (label) {
          label.classList.add('pv-goto');
          gotoMarked.current.push(label);
        }
        for (let t = r![0]; t < Math.min(r![1], r![0] + GOTO_MARK_MAX); t++) {
          const el = root.querySelector<HTMLElement>(`[data-token-index="${t}"]`);
          if (!el) continue;
          el.classList.add('pv-goto');
          gotoMarked.current.push(el);
        }
      }
      gotoTimer.current = window.setTimeout(clearGotoMarks, GOTO_MARK_MS);
      // after a jump the blocks around the place are drawn and take their real heights: keep the place where it was
      // aimed until the column is still (a few frames)
      // (half a second at least, two at most), unless the reader scrolls first
      if (far.length) {
        const t0 = performance.now();
        let calm = 0;
        let stop = false;
        const halt = () => (stop = true);
        const input = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
        for (const [root] of far) for (const ev of input) root.addEventListener(ev, halt, { passive: true });
        const done = () => {
          for (const [root] of far) for (const ev of input) root.removeEventListener(ev, halt);
        };
        gotoSettle.current = requestAnimationFrame(function settle() {
          if (stop) return done();
          let moved = false;
          for (const [root, el] of far) {
            if (!el.isConnected) continue;
            const top = wanted(root, el);
            if (Math.abs(top - root.scrollTop) > 2) {
              root.scrollTop = top;
              moved = true;
            }
          }
          calm = moved ? 0 : calm + 1;
          const t = performance.now() - t0;
          if ((calm < 12 || t < 500) && t < 2000) gotoSettle.current = requestAnimationFrame(settle);
          else done();
        });
      }
      onGoToDone?.();
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo?.n]);

  // Proportional synchronized scrolling between Source and Target
  const handlePaneScroll = (source: Side) => {
    if (!syncScroll || isSyncingRef.current) return;
    const from = source === 'A' ? containerARef.current : containerBRef.current;
    const to = source === 'A' ? containerBRef.current : containerARef.current;
    if (!from || !to) return;
    const maxFrom = from.scrollHeight - from.clientHeight;
    const maxTo = to.scrollHeight - to.clientHeight;
    if (maxFrom <= 0 || maxTo <= 0) return;
    isSyncingRef.current = true;
    to.scrollTop = (from.scrollTop / maxFrom) * maxTo;
    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  };

  // ── Delegated hover: highlight the word and its aligned words on the other side ──
  const hoverRef = useRef<HTMLElement[]>([]);
  const clearHover = () => {
    hoverRef.current.forEach(el => el.classList.remove('pv-hover', 'pv-link'));
    hoverRef.current = [];
  };
  const handleOver = (side: Side) => (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest('[data-token-index]') as HTMLElement | null;
    if (!el) return;
    clearHover();
    const idx = Number(el.dataset.tokenIndex);
    const model = side === 'A' ? modelA : modelB;
    const otherRoot = side === 'A' ? containerBRef.current : containerARef.current;
    el.classList.add('pv-hover');
    hoverRef.current.push(el);
    const links = model.links[idx];
    if (otherRoot && links.length) {
      for (let k = 0; k < Math.min(links.length, 200); k++) {
        const o = otherRoot.querySelector(`[data-token-index="${links[k]}"]`) as HTMLElement | null;
        if (o) {
          o.classList.add('pv-link');
          hoverRef.current.push(o);
        }
      }
    }
  };

  const handleClick = (side: Side) => (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest('[data-token-index]') as HTMLElement | null;
    if (!el) return;
    const k = (side === 'A' ? modelA : modelB).matchAt[Number(el.dataset.tokenIndex)];
    if (k >= 0) onSelectMatch(matches[k]);
  };

  // Find in the witnesses: marks on the words, a concordance of the occurrences
  const find = useReaderFind({
    tokensA,
    tokensB,
    rootA: containerARef,
    rootB: containerBRef,
    chunk: CHUNK,
    mountBlocks,
    repaint: [mountedA, mountedB, selectedMatch, focusMatchesOnly, modelA, modelB],
  });
  const [findListOpen, setFindListOpen] = useState(false);

  const handleCopyMatch = () => {
    if (!selectedMatch) return;
    const text = citeMatch(selectedMatch, witnessAlphaName, witnessBetaName, ws.refA, ws.refB, selectedMatch.evalue !== undefined ? formatE(selectedMatch.evalue) : undefined);
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const renderTokens = (model: SideModel, side: Side) => {
    const mounted = side === 'A' ? mountedA : mountedB;
    const selStart = selectedMatch ? (side === 'A' ? selectedMatch.sourcePosition : selectedMatch.targetPosition) : -1;
    const selEnd = selectedMatch ? selStart + Math.max(1, (side === 'B' && selectedMatch.targetLength) || selectedMatch.length || 1) : -1;
    const blocks: React.ReactNode[] = [];
    for (let from = 0; from < model.tokens.length; from += CHUNK) {
      const to = Math.min(model.tokens.length, from + CHUNK);
      const hit = selStart < to && selEnd > from;
      blocks.push(
        <TokenBlock
          key={from}
          model={model}
          from={from}
          to={to}
          focusOnly={focusMatchesOnly}
          selFrom={hit ? Math.max(from, selStart) : -1}
          selTo={hit ? Math.min(to, selEnd) : -1}
          mounted={mounted.has(from / CHUNK)}
          estHeight={blockHeight}
        />
      );
    }
    return (
      <div
        className="font-coptic leading-relaxed text-justify p-1"
        dir={model.rtl ? 'rtl' : undefined}
        data-testid={`pv-text-${side}`}
        style={{ fontSize: `${Math.max(12, fontSize + 1)}px` }}
        onMouseOver={handleOver(side)}
        onMouseLeave={clearHover}
        onClick={handleClick(side)}
      >
        {blocks}
      </div>
    );
  };

  const renderMinimap = (side: Side, tokens: Token[]) => {
    if (tokens.length === 0) return null;
    return (
      <MinimapCanvas
        side={side}
        total={tokens.length}
        matches={matches}
        selectedMatch={selectedMatch}
        onSelectMatch={onSelectMatch}
        model={side === 'A' ? modelA : modelB}
        marks={find.hits ? (side === 'A' ? find.hits.a.starts : find.hits.b.starts) : undefined}
      />
    );
  };

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Reader Control Bar */}
      <div className="bg-slate-50 px-4 py-2 border-b border-gray-200 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[0.71875rem]">
        <div className="flex items-center gap-2 font-bold uppercase tracking-widest text-academic-blue">
          <svg className="w-3.5 h-3.5 text-academic-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          {L('pv.title')}
          {help && <span className="normal-case tracking-normal font-normal flex items-center">{help}</span>}
        </div>
        <FindInput find={find} />
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSyncScroll(s => !s)}
            className={`px-2 py-1 rounded border font-semibold transition-colors flex items-center gap-1 ${
              syncScroll
                ? 'bg-academic-blue text-white border-academic-blue'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
            title={L('pv.sync.hint')}
            aria-pressed={syncScroll}
          >
            <span aria-hidden="true">⇅</span> {L('pv.sync')}
          </button>
          <button
            onClick={() => setFocusMatchesOnly(f => !f)}
            className={`px-2 py-1 rounded border font-semibold transition-colors flex items-center gap-1 ${
              focusMatchesOnly
                ? 'bg-academic-gold text-white border-academic-gold'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
            }`}
            title={L('pv.focus.hint')}
            aria-pressed={focusMatchesOnly}
          >
            <span aria-hidden="true">◉</span> {L('pv.focus')}
          </button>
        </div>
      </div>

      <FindStatus find={find} listOpen={findListOpen} setListOpen={setFindListOpen} nameA={witnessAlphaName} nameB={witnessBetaName} />
      <div className="sr-only" aria-live="polite" data-testid="reader-goto-live">
        {gotoLive}
      </div>
      {findListOpen && find.hits && find.hits.total > 0 && (
        <ConcordanceList
          find={find}
          tokensA={tokensA}
          tokensB={tokensB}
          matchAtA={modelA.matchAt}
          matchAtB={modelB.matchAt}
          matches={matches}
          nameA={witnessAlphaName}
          nameB={witnessBetaName}
          fontSize={fontSize}
          onSelectMatch={onSelectMatch}
        />
      )}

      {/* Dual Text Columns */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 overflow-hidden min-h-0">
        {/* Source Column */}
        <div className="flex border-b md:border-b-0 md:border-r border-gray-200 overflow-hidden h-full group">
          {renderMinimap('A', tokensA)}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <div className="bg-blue-50/50 px-4 py-2.5 border-b border-gray-200 shrink-0 flex justify-between items-center">
              <span className="font-bold text-[0.75rem] tracking-wide flex items-center gap-2 truncate" style={{ color: '#2563eb' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#2563eb' }} />
                <span className="truncate">{witnessAlphaName}</span>
              </span>
              <span className="text-gray-500 font-mono text-[0.6875rem] bg-white px-2 py-0.5 border border-gray-200 rounded-full shrink-0">
                {L('viz.nTokens', { n: tokensA.length.toLocaleString() })}
              </span>
            </div>
            <div
              ref={containerARef}
              onScroll={() => handlePaneScroll('A')}
              tabIndex={0}
              role="region"
              aria-label={witnessAlphaName}
              className="overflow-y-auto flex-1 p-5 sm:p-6 bg-white custom-scrollbar focus-ring-inset"
            >
              {renderTokens(modelA, 'A')}
            </div>
          </div>
        </div>

        {/* Target Column */}
        <div className="flex overflow-hidden h-full group">
          {renderMinimap('B', tokensB)}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <div className="bg-amber-50/50 px-4 py-2.5 border-b border-gray-200 shrink-0 flex justify-between items-center">
              <span className="font-bold text-[0.75rem] tracking-wide flex items-center gap-2 truncate" style={{ color: '#b45309' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#d97706' }} />
                <span className="truncate">{witnessBetaName}</span>
              </span>
              <span className="text-gray-500 font-mono text-[0.6875rem] bg-white px-2 py-0.5 border border-gray-200 rounded-full shrink-0">
                {L('viz.nTokens', { n: tokensB.length.toLocaleString() })}
              </span>
            </div>
            <div
              ref={containerBRef}
              onScroll={() => handlePaneScroll('B')}
              tabIndex={0}
              role="region"
              aria-label={witnessBetaName}
              className="overflow-y-auto flex-1 p-5 sm:p-6 bg-white custom-scrollbar focus-ring-inset"
            >
              {renderTokens(modelB, 'B')}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Status Footer */}
      <div className="bg-gray-50 border-t border-gray-200 px-4 py-2.5 min-h-[52px] flex items-center justify-between gap-3 shrink-0">
        {selectedMatch ? (
          <>
            <div className="flex items-center gap-3 text-xs min-w-0 flex-1">
              <span className="px-2 py-1 bg-academic-red text-white font-bold rounded text-[0.75rem] font-mono shrink-0">
                {selectedMatch.similarity.toFixed(1)}%
              </span>
              <span className="text-[0.71875rem] font-mono text-gray-500 shrink-0 hidden sm:inline" data-testid="reader-place">
                {placeOfMatch(selectedMatch, ws.refA, ws.refB)}
              </span>
              <VerdictBadge m={selectedMatch} />
              <div className="truncate font-coptic text-academic-blue flex-1 bg-white px-3 py-1 border border-gray-200 rounded italic text-xs">
                "{selectedMatch.sourcePhrase}"
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleCopyMatch}
                className="px-2.5 py-1 text-[0.71875rem] font-semibold bg-white border border-gray-200 rounded hover:border-academic-blue text-gray-600 hover:text-academic-blue transition-colors"
                title={L('pv.copy.hint')}
              >
                {copied ? L('pv.copied') : L('pv.copy')}
              </button>
              {onInspectMatch && (
                <button
                  onClick={() => onInspectMatch(selectedMatch)}
                  className="px-2.5 py-1 text-[0.71875rem] font-semibold bg-academic-blue text-white rounded hover:bg-academic-lightBlue transition-colors"
                >
                  {L('pv.inspectDiff')}
                </button>
              )}
              <button
                onClick={() => onSelectMatch(null)}
                className="px-2 py-1 text-[0.71875rem] font-semibold text-gray-500 hover:text-academic-red transition-colors"
                title={L('ui.clearSel')}
                aria-label={L('ui.clearSel')}
              >
                ✕
              </button>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[0.71875rem] text-gray-500 font-sans uppercase tracking-wider">
            <span>{L('pv.hint1')}</span>
            <span className="opacity-40">•</span>
            <span>{L('pv.hint2')}</span>
            <span className="opacity-40">•</span>
            <span>{L('pv.hint3')}</span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Canvas minimap: one element regardless of match count (the old version rendered a
 * <div> per match per side). Each pixel row shows the strongest match it covers.
 */
const MinimapCanvas: React.FC<{
  side: Side;
  total: number;
  matches: Match[];
  selectedMatch: Match | null;
  onSelectMatch: (m: Match | null) => void;
  model: SideModel;
  /** Token positions to tick on the strip (occurrences of the search). */
  marks?: Int32Array;
}> = ({ side, total, matches, selectedMatch, onSelectMatch, model, marks }) => {
  const L = useTx();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [h, setH] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(Math.floor(el.clientHeight)));
    ro.observe(el);
    setH(Math.floor(el.clientHeight));
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || h <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const W = 16;
    c.width = W * dpr;
    c.height = h * dpr;
    c.style.width = `${W}px`;
    c.style.height = `${h}px`;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, h);
    // Strongest similarity per pixel row (from the per-token best match)
    const rows = new Float32Array(h).fill(-1);
    for (let i = 0; i < total; i++) {
      const k = model.matchAt[i];
      if (k < 0) continue;
      const y = Math.min(h - 1, Math.floor((i / total) * h));
      const sim = matches[k].similarity;
      if (sim > rows[y]) rows[y] = sim;
    }
    for (let y = 0; y < h; y++) {
      if (rows[y] < 0) continue;
      ctx.fillStyle = similarityColor(rows[y]);
      ctx.globalAlpha = 0.8;
      ctx.fillRect(0, y, W, 1.6);
    }
    ctx.globalAlpha = 1;
    if (selectedMatch) {
      const start = side === 'A' ? selectedMatch.sourcePosition : selectedMatch.targetPosition;
      const y0 = (start / total) * h;
      const y1 = ((start + Math.max(1, (side === 'B' && selectedMatch.targetLength) || selectedMatch.length || 1)) / total) * h;
      ctx.fillStyle = SELECTION.fill;
      ctx.fillRect(0, y0, W, Math.max(3, y1 - y0));
    }
    if (marks && marks.length) {
      // occurrences of the search: violet ticks on the inner half of the strip
      ctx.fillStyle = '#6d28d9';
      let lastY = -9;
      for (let k = 0; k < marks.length; k++) {
        const y = Math.min(h - 2, Math.floor((marks[k] / total) * h));
        if (y === lastY) continue;
        lastY = y;
        ctx.fillRect(W - 7, y, 7, 2);
      }
    }
  }, [h, total, matches, model, selectedMatch, side, marks]);

  const onClick = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const frac = (e.clientY - rect.top) / Math.max(1, rect.height);
    const center = Math.floor(frac * total);
    // nearest token (within ±1% of the text) that belongs to a match
    const radius = Math.max(2, Math.floor(total * 0.01));
    for (let d = 0; d <= radius; d++) {
      for (const i of [center - d, center + d]) {
        if (i >= 0 && i < total && model.matchAt[i] >= 0) {
          onSelectMatch(matches[model.matchAt[i]]);
          return;
        }
      }
    }
  };

  return (
    <div
      ref={wrapRef}
      onClick={onClick}
      className="w-4 bg-gray-100/90 relative h-full overflow-hidden border-r border-gray-200 cursor-crosshair shrink-0"
      title={L('pv.minimap')}
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  );
};

export default ParallelViewer;
