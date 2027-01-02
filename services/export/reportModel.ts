/**
 * One language-aware model of a collation, shared by every report format
 * (HTML, PDF, Word, LaTeX, Markdown) and the research package. Building it is
 * linear in the number of matches; the synopsis diffs are bounded per passage.
 */
import { formatE } from '../sia';
import { hasNormalization, NORMALIZE_KEYS } from '../normalize';
import type { AnalysisConfig, AnalysisResult, Match, Token } from '../../types';
import type { Language } from '../i18n';
import type { AIAnalysisResult } from '../aiAnalysisService';
import type { CollationInsights, Passage } from '../insights';
import { DEFAULT_MAX_MATCHES } from '../collationEngine';
import { agreement, diffTokenRanges, joinWords, type DiffUnit } from './textDiff';
import type { Figure } from './figureCapture';
import { rt } from './reportStrings';
import type { RefIndex } from '../refs';
import { countReviews, matchKey, type Review, type ReviewCounts, type Reviews, type Verdict } from '../review';
import { buildIndexLocorum, citeSites, citeSpan, type LocusEntry } from '../locorum';

export const ICOMA_VERSION = '3.14.12';
export const ICOMA_URL = 'https://i-co-ma.vercel.app';
export const ICOMA_REPO = 'https://github.com/somiyagawa/ICoMa-';

export const ALGORITHM_NAMES: Record<string, string> = {
  sia: 'SIA (Significance-tested Information-weighted Alignment)',
  'char-ngram': 'Character-Level N-Gram',
  'word-ngram': 'Word-Level N-Gram',
  jaccard: 'Jaccard (Set Similarity)',
  levenshtein: 'Levenshtein (Edit Distance)',
  'coptic-aware': 'Coptic-Aware (Vowel & Mark Norm)',
  'smith-waterman': 'Smith-Waterman (Local Alignment)',
  fasttext: 'FastText-like (Subword N-Grams)',
  word2vec: 'Word2Vec-like (Local Co-occurrence)',
  'onnx-semantic': 'ONNX Semantic (Local Embedding)',
};

export interface ReportInput {
  lang: Language;
  /** The names shown for the witnesses (the reader's, or “Witness α / β” in the report's language). */
  witnessA: string;
  witnessB: string;
  /** Whether the reader named each witness (false: `witnessA` / `witnessB` is the default name). */
  witnessNamed?: { a: boolean; b: boolean };
  textA: string;
  textB: string;
  config: AnalysisConfig;
  result: AnalysisResult;
  /** Matches covered by this report (the current filter, or all). */
  matches: readonly Match[];
  /** What the matches were chosen by, in English (data files: JSON `scope`, TEI). */
  scopeNote?: string;
  /** The same, as data, so that the reports say it in their own language (takes the place of `scopeNote` there). */
  scope?: ExportScope;
  insights: CollationInsights;
  figures: Figure[];
  ai: AIAnalysisResult[];
  generated?: Date;
  /** Upper bounds for the printed lists (data files always carry everything). */
  limits?: Partial<Limits>;
  /** Line / verse references of each witness (data files add them when present). */
  refA?: RefIndex | null;
  refB?: RefIndex | null;
  /** The scholar's review of the matches (data files add verdict and note when present). */
  reviews?: Reviews;
}

/** What the matches of a report were chosen by. */
export interface ExportScope {
  /** The filter of the match list, when the report covers the current filter. */
  filter?: { sim?: 'exact' | 'high' | 'low'; search?: string; review?: 'open' | Verdict };
  /** Verdicts among the matches listed, and how many rejected ones were left out of the report. */
  review?: { counts: ReviewCounts; dropped: number };
}

export interface Limits {
  synopsis: number;
  matches: number;
  transpositions: number;
  unique: number;
  formulae: number;
  index: number;
  reviewed: number;
}

const DEFAULT_LIMITS: Limits = { synopsis: 40, matches: 100, transpositions: 40, unique: 15, formulae: 30, index: 150, reviewed: 300 };

export interface SynopsisItem {
  n: number;
  passage: Passage;
  units: DiffUnit[];
  agreement: number;
}

export interface Row {
  label: string;
  value: string;
}

export interface ReportModel extends ReportInput {
  t: (key: string, vars?: Record<string, string | number>) => string;
  generated: Date;
  dateText: string;
  version: string;
  title: string;
  subtitle: string;
  algorithmName: string;
  witnessRows: { tag: 'α' | 'β'; name: string; tokens: number; chars: number }[];
  settings: Row[];
  stats: Row[];
  summary: string[];
  method: string[];
  synopsis: SynopsisItem[];
  /** Index locorum: the passages by their place in α, with the places in β (data files add the index by β). */
  indexLocorum: LocusEntry[];
  topMatches: Match[];
  /** Places in α / β as the index cites them: reference span of [start, end), else token numbers. */
  citeA: (start: number, end: number) => string;
  citeB: (start: number, end: number) => string;
  /** Where the occurrences of a phrase begin, by reference (at most `max`, then …). */
  sitesA: (sites: readonly number[], max: number) => string;
  sitesB: (sites: readonly number[], max: number) => string;
  /** Both places of a match. */
  matchPlace: (x: Match) => { a: string; b: string };
  /** The scholar's verdict and note on a match (undefined: neither). */
  reviewOf: (x: Match) => Review | undefined;
  /** Verdict in the report's language, with the note after a dash (empty: not reviewed). */
  verdictText: (x: Match) => string;
  /** Verdicts among the matches of the report (null: none has a verdict or a note). */
  reviewed: ReviewCounts | null;
  /** The matches with a verdict or a note, in the order of α. */
  reviewedMatches: Match[];
  limits: Limits;
  citation: { text: string; bibtex: string; cff: string };
  /** Scripts in the texts that need shaping or RTL layout (PDF can only approximate them). */
  complexScripts: string[];
  fmtInt: (n: number) => string;
  fmtPct: (x: number, digits?: number) => string;
}

const COMPLEX_SCRIPTS: { name: string; re: RegExp }[] = [
  { name: 'Hebrew', re: /[\u0590-\u05ff]/ },
  { name: 'Arabic', re: /[\u0600-\u06ff\u0750-\u077f]/ },
  { name: 'Syriac', re: /[\u0700-\u074f]/ },
  { name: 'Devanagari', re: /[\u0900-\u097f]/ },
  { name: 'Tibetan', re: /[\u0f00-\u0fff]/ },
  { name: 'Thai', re: /[\u0e00-\u0e7f]/ },
];

export function detectComplexScripts(...texts: string[]): string[] {
  const out: string[] = [];
  for (const { name, re } of COMPLEX_SCRIPTS) if (texts.some(t => re.test(t))) out.push(name);
  return out;
}

const localeOf = (lang: Language) => (lang === 'la' ? 'en-GB' : lang === 'zh' ? 'zh-CN' : lang === 'ko' ? 'ko-KR' : lang === 'ja' ? 'ja-JP' : lang);

export const tokenText = (tokens: readonly Token[], s: number, e: number, cap = Infinity) => {
  const out: string[] = [];
  const stop = Math.min(e, tokens.length, s + cap);
  for (let i = Math.max(0, s); i < stop; i++) out.push(tokens[i].text);
  return joinWords(out) + (e > stop ? ' …' : '');
};

export function buildReportModel(input: ReportInput): ReportModel {
  const lang = input.lang;
  const t = (key: string, vars?: Record<string, string | number>) => rt(lang, key, vars);
  const generated = input.generated ?? new Date();
  const locale = localeOf(lang);
  const fmtInt = (n: number) => n.toLocaleString(locale);
  const fmtPct = (x: number, digits = 1) => `${(x * 100).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;
  const limits: Limits = { ...DEFAULT_LIMITS, ...(input.limits ?? {}) };
  const { result, config, insights, matches } = input;
  const lenA = result.tokensA.length;
  const lenB = result.tokensB.length;
  const engine = result.stats.engine;
  const algorithmName = ALGORITHM_NAMES[config.algorithm] ?? config.algorithm;

  const witnessRows = [
    { tag: 'α' as const, name: input.witnessA, tokens: lenA, chars: input.textA.length },
    { tag: 'β' as const, name: input.witnessB, tokens: lenB, chars: input.textB.length },
  ];

  // places are cited as in the index locorum: by the witness's references, else by token numbers
  const citeA = (s: number, e: number) => citeSpan(input.refA, s, e);
  const citeB = (s: number, e: number) => citeSpan(input.refB, s, e);
  const matchPlace = (x: Match) => {
    const la = Math.max(1, x.length || 1);
    const lb = Math.max(1, x.targetLength || la);
    return { a: citeA(x.sourcePosition, x.sourcePosition + la), b: citeB(x.targetPosition, x.targetPosition + lb) };
  };
  const citesBy = (ref: RefIndex | null | undefined) =>
    !ref ? t('cites.token') : ref.kind === 'label' ? t('cites.label', { ex: ref.of(0) }) : t('cites.line');

  const reviews = input.reviews ?? {};
  const reviewOf = (x: Match): Review | undefined => {
    const r = reviews[matchKey(x)];
    return r && (r.v || r.note?.trim()) ? r : undefined;
  };
  const verdictText = (x: Match) => {
    const r = reviewOf(x);
    if (!r) return '';
    const note = r.note?.trim() ?? '';
    return r.v ? t(`lbl.v.${r.v}`) + (note ? ` — ${note}` : '') : note;
  };
  const reviewedMatches = matches.filter(x => !!reviewOf(x)).sort((a, b) => a.sourcePosition - b.sourcePosition || a.targetPosition - b.targetPosition);
  const reviewed = reviewedMatches.length ? countReviews(matches, reviews) : null;

  // what the matches of the report were chosen by, in the report's language
  const scopeText = (): string | undefined => {
    const sc = input.scope;
    if (!sc) return input.scopeNote;
    const parts: string[] = [];
    const f = sc.filter;
    if (f) {
      const what = [
        f.sim ? t(`scope.sim.${f.sim}`) : '',
        f.search?.trim() ? t('scope.search', { q: f.search.trim() }) : '',
        f.review ? t(`scope.rev.${f.review}`) : '',
      ].filter(Boolean);
      if (what.length) parts.push(t('scope.filter', { what: what.join(', ') }));
    }
    if (sc.review && sc.review.counts.reviewed) {
      const c = sc.review.counts;
      parts.push(t('rev.counts', { r: fmtInt(c.reviewed), n: fmtInt(c.total), y: fmtInt(c.yes), q: fmtInt(c.maybe), x: fmtInt(c.no) }));
      if (sc.review.dropped) parts.push(t('scope.dropped', { n: fmtInt(sc.review.dropped) }));
    }
    return parts.length ? parts.join('; ') : undefined;
  };
  const scopeNote = scopeText();

  const settings: Row[] = [
    { label: t('lbl.algorithm'), value: algorithmName },
    ...(config.algorithm === 'sia'
      ? [
          { label: t('lbl.evalueLevel'), value: `E ≤ ${formatE(config.significance ?? 0.01)}` },
          { label: t('lbl.learn'), value: config.learn === false ? '—' : '✓' },
          { label: t('lbl.anchored'), value: config.anchored === false ? '—' : '✓' },
        ]
      : [
          { label: t('lbl.window'), value: String(config.windowSize) },
          { label: t('lbl.threshold'), value: `${config.threshold} %` },
        ]),
    { label: t('lbl.script'), value: config.scriptMode },
    {
      label: t('lbl.norm'),
      value: hasNormalization(config.normalize) ? NORMALIZE_KEYS.filter(k => config.normalize?.[k]).map(k => t(`norm.${k}`)).join('; ') : t('norm.none'),
    },
    // line-initial reference labels: citations (left out) or collated as words — only where a witness has them
    ...(engine?.labels
      ? [{ label: t('lbl.labels'), value: t('labels.cited', { a: fmtInt(engine.labels.a), b: fmtInt(engine.labels.b) }) }]
      : config.labelsAsText && (input.refA?.kind === 'label' || input.refB?.kind === 'label')
        ? [{ label: t('lbl.labels'), value: t('labels.text') }]
        : []),
    // paragraph marks ○ at line edges, treated as punctuation (3.14.12) — only where a witness has them
    ...(engine?.marks ? [{ label: t('lbl.marks'), value: t('marks.cited', { a: fmtInt(engine.marks.a), b: fmtInt(engine.marks.b) }) }] : []),
  ];
  if (engine) {
    settings.push({ label: t('lbl.engine'), value: engine.mode === 'indexed' ? t('eng.indexed') : t('eng.exhaustive') });
    settings.push({ label: t('lbl.elapsed'), value: `${(engine.elapsedMs / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} s` });
    settings.push({ label: t('lbl.found'), value: fmtInt(engine.totalFound) });
    settings.push({ label: t('lbl.kept'), value: fmtInt(engine.kept) });
  }
  settings.push({
    label: t('lbl.scope'),
    value: scopeNote ? t('scope.filtered', { n: fmtInt(matches.length), note: scopeNote }) : t('scope.all', { n: fmtInt(matches.length) }),
  });
  settings.push({ label: t('lbl.cites'), value: `α: ${citesBy(input.refA)}; β: ${citesBy(input.refB)}` });

  const { order, unique, formulae, passages, longest } = insights;
  const covA = lenA ? 1 - unique.uncoveredA / lenA : 0;
  const covB = lenB ? 1 - unique.uncoveredB / lenB : 0;
  const meanSim = matches.length ? matches.reduce((s, m) => s + m.similarity, 0) / matches.length : 0;

  const stats: Row[] = [
    { label: t('lbl.meanSim'), value: `${meanSim.toLocaleString(locale, { maximumFractionDigits: 1 })} %` },
    { label: t('lbl.passages'), value: fmtInt(passages.length) },
    { label: t('lbl.coverageA'), value: fmtPct(covA) },
    { label: t('lbl.coverageB'), value: fmtPct(covB) },
    { label: t('lbl.orderShare'), value: fmtPct(order.orderShare) },
    { label: t('lbl.tau'), value: order.tau.toFixed(3) },
    { label: t('lbl.transposed'), value: fmtInt(order.displaced.length) },
    { label: t('lbl.verbatim'), value: fmtPct(insights.verbatimShare) },
    { label: t('lbl.longest'), value: longest ? `${fmtInt(longest.sEnd - longest.sStart)} (α ${citeA(longest.sStart, longest.sEnd)})` : '—' },
    { label: t('lbl.formulae'), value: fmtInt(formulae.length) },
    { label: t('lbl.uniqueA'), value: `${fmtInt(unique.uncoveredA)} (${fmtPct(lenA ? unique.uncoveredA / lenA : 0)})` },
    { label: t('lbl.uniqueB'), value: `${fmtInt(unique.uncoveredB)} (${fmtPct(lenB ? unique.uncoveredB / lenB : 0)})` },
  ];
  if (reviewed && reviewed.reviewed)
    stats.push({
      label: t('lbl.reviewedRow'),
      value: t('rev.counts', { r: fmtInt(reviewed.reviewed), n: fmtInt(reviewed.total), y: fmtInt(reviewed.yes), q: fmtInt(reviewed.maybe), x: fmtInt(reviewed.no) }),
    });

  const A = input.witnessA,
    B = input.witnessB;
  const summary: string[] = [];
  summary.push(
    config.algorithm === 'sia'
      ? t('sum.1sia', { A, B, nA: fmtInt(lenA), nB: fmtInt(lenB), e: formatE(config.significance ?? 0.01) })
      : t('sum.1', { A, B, nA: fmtInt(lenA), nB: fmtInt(lenB), algo: algorithmName, w: config.windowSize, th: config.threshold })
  );
  if (matches.length) {
    summary.push(
      t('sum.2', {
        m: fmtInt(matches.length),
        p: fmtInt(passages.length),
        A,
        B,
        covA: fmtPct(covA),
        covB: fmtPct(covB),
        mean: meanSim.toLocaleString(locale, { maximumFractionDigits: 1 }),
        verb: fmtPct(insights.verbatimShare),
      })
    );
    summary.push(
      order.displaced.length
        ? t('sum.3', { ord: fmtPct(order.orderShare), tau: order.tau.toFixed(2), d: fmtInt(order.displaced.length) })
        : t('sum.3none', { tau: order.tau.toFixed(2) })
    );
    if (longest)
      summary.push(
        t('sum.4', { len: fmtInt(longest.sEnd - longest.sStart), a: citeA(longest.sStart, longest.sEnd), b: citeB(longest.tStart, longest.tEnd) })
      );
    if (formulae.length) {
      const f = formulae[0];
      summary.push(t('sum.5', { f: fmtInt(formulae.length), phrase: f.text, oa: f.occurrencesA, ob: f.occurrencesB }));
    }
  }
  const sia = engine?.sia;
  if (engine && !sia && (engine.mode === 'indexed' || engine.truncated)) summary.push(t('sum.6', { found: fmtInt(engine.totalFound), kept: fmtInt(engine.kept) }));
  if (sia) {
    // the second pass is counted apart: its matches need not reach the score of the first
    const second = sia.anchored?.reported ?? 0;
    summary.push(t('sum.sia', { n: fmtInt(Math.max(0, engine!.kept - second)), e: formatE(sia.eValue), s: sia.scoreAtE.toFixed(1) }));
    if (second > 0) summary.push(t('sum.sia2', { n: fmtInt(second), g: fmtInt(sia.anchored!.regions), s: sia.anchored!.scoreAtE.toFixed(1) }));
  }

  const method = sia
    ? [
        t('meth.sia.1'),
        t('meth.sia.2', { e: formatE(sia.eValue), s: sia.scoreAtE.toFixed(1), l: sia.lambda.toFixed(2), k: fmtInt(sia.nullHsps) }),
        ...(sia.learned?.length
          ? [t('meth.sia.3', { n: fmtInt(sia.learned.length), ex: sia.learned.slice(0, 12).map(p => `${p.a} ~ ${p.b}`).join('; ') })]
          : []),
        t('meth.sia.4'),
        ...(sia.anchored && sia.anchored.regions > 0
          ? [t('meth.sia.5', { g: fmtInt(sia.anchored.regions), k: fmtInt(sia.anchored.nulls), n: fmtInt(sia.anchored.reported), s: sia.anchored.scoreAtE.toFixed(1) })]
          : []),
        t('meth.2'),
        t('meth.4'),
      ]
    : [
        t('meth.1', { w: config.windowSize, th: config.threshold }),
        t('meth.algo', { desc: t(`algo.${config.algorithm}`) }),
        t('meth.2'),
        t('meth.3', { max: fmtInt(engine?.maxMatches ?? DEFAULT_MAX_MATCHES) }),
        t('meth.4'),
      ];

  // Synopsis: the longest, closest passages, shown in α order
  // most significant first: information shared (rare words weigh more), then extent × similarity
  const weight = (p: Passage) => p.bits ?? (p.sEnd - p.sStart) * p.maxSim;
  const ranked = [...passages].sort((a, b) => weight(b) - weight(a) || (b.sEnd - b.sStart) * b.maxSim - (a.sEnd - a.sStart) * a.maxSim).slice(0, limits.synopsis);
  ranked.sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart);
  const synopsis: SynopsisItem[] = ranked.map((p, i) => {
    const units = diffTokenRanges(result.tokensA, p.sStart, p.sEnd, result.tokensB, p.tStart, p.tEnd);
    return { n: i + 1, passage: p, units, agreement: agreement(units) };
  });

  const topMatches = [...matches].sort((a, b) => b.similarity - a.similarity || a.sourcePosition - b.sourcePosition).slice(0, limits.matches);

  const year = generated.getFullYear();
  const accessed = generated.toISOString().slice(0, 10);
  const citation = {
    text: `Miyagawa, So. ${year}. ICoMa: Intertextuality Collation Machine (version ${ICOMA_VERSION}) [software]. University of Tsukuba. ${ICOMA_URL} (accessed ${accessed}).`,
    bibtex: `@software{miyagawa_icoma_${year},
  author  = {Miyagawa, So},
  title   = {{ICoMa}: Intertextuality Collation Machine},
  version = {${ICOMA_VERSION}},
  year    = {${year}},
  organization = {University of Tsukuba},
  url     = {${ICOMA_URL}},
  urldate = {${accessed}},
  note    = {Source code: ${ICOMA_REPO}}
}`,
    cff: `cff-version: 1.2.0
message: "If you use these results, please cite the software as below."
title: "ICoMa: Intertextuality Collation Machine"
type: software
version: "${ICOMA_VERSION}"
authors:
  - family-names: Miyagawa
    given-names: So
    affiliation: University of Tsukuba
url: "${ICOMA_URL}"
repository-code: "${ICOMA_REPO}"
license: CC-BY-4.0
date-released: "${accessed}"
`,
  };

  return {
    ...input,
    t,
    generated,
    dateText: generated.toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' } as Intl.DateTimeFormatOptions),
    version: ICOMA_VERSION,
    title: t('rep.title'),
    subtitle: t('rep.subtitle', { A, B }),
    algorithmName,
    witnessRows,
    settings,
    stats,
    summary,
    method,
    synopsis,
    indexLocorum: buildIndexLocorum(passages, result.tokensA, result.tokensB, input.refA, input.refB, 'alpha', undefined, matches),
    topMatches,
    citeA,
    citeB,
    sitesA: (sites, max) => citeSites(input.refA, sites, max),
    sitesB: (sites, max) => citeSites(input.refB, sites, max),
    matchPlace,
    reviewOf,
    verdictText,
    reviewed,
    reviewedMatches,
    limits,
    citation,
    complexScripts: detectComplexScripts(input.textA, input.textB),
    fmtInt,
    fmtPct,
  };
}

/** Category label of an AI match (the service stores an object). */
export const aiCategory = (c: unknown): string =>
  typeof c === 'string' ? c : c && typeof c === 'object' ? String((c as { label?: string; type?: string }).label ?? (c as { type?: string }).type ?? '') : '';

export const driftText = (m: ReportModel, drift: number) =>
  m.t(drift < 0 ? 'drift.earlier' : 'drift.later', { p: `${Math.round(Math.abs(drift) * 100)} %` });

export const safeStem = (a: string, b: string) => {
  const clean = (s: string) =>
    s
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'witness';
  return `icoma-${clean(a)}-vs-${clean(b)}`;
};
