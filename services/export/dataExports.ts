/**
 * Data exports built from the report model: an Excel workbook with one sheet per
 * finding, CSV files and a complete JSON document. These always carry every row
 * in scope (the printed reports show only the top of each list).
 */
import type { Match, Token } from '../../types';
import type { DiffUnit } from './textDiff';
import { agreement, joinWords } from './textDiff';
import { aiCategory, tokenText, type ReportModel } from './reportModel';
import { matchPath, type StepKind } from '../alignPath';
import { buildXlsx, type SheetSpec } from './xlsx';
import { matchRefs, type RefIndex } from '../refs';
import { matchKey } from '../review';
import { buildIndexLocorum, citeSpan, indexRows, passageRefs, type IndexSide } from '../locorum';

const csvCell = (v: string | number | boolean) => {
  const s = String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const BOM = '\ufeff';
export const toCSV = (head: string[], rows: (string | number | boolean)[][]) => BOM + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

const L = (m: Match) => Math.max(1, m.length || 1);

/** Passage id of each match (by containment), for cross-referencing sheets. */
function passageOf(model: ReportModel): Map<Match, number> {
  const out = new Map<Match, number>();
  const ps = model.insights.passages;
  // passages are sorted by sStart; matches too after sorting — two-pointer sweep with a short active list
  const ms = [...model.matches].sort((a, b) => a.sourcePosition - b.sourcePosition);
  let k = 0;
  let active: typeof ps[number][] = [];
  for (const m of ms) {
    while (k < ps.length && ps[k].sStart <= m.sourcePosition) active.push(ps[k++]);
    active = active.filter(p => p.sEnd > m.sourcePosition);
    const p = active.find(p => m.targetPosition >= p.tStart && m.targetPosition < p.tEnd);
    if (p) out.set(m, p.id + 1);
  }
  return out;
}

/** β length of a match (SIA aligns spans of unequal length). */
const LB = (m: Match) => Math.max(1, m.targetLength || L(m));
/** Line / verse references and the scholar's review, when present: extra columns. */
function extras(model: ReportModel) {
  const refs = !!(model.refA || model.refB);
  const reviews = model.reviews ?? {};
  const reviewed = model.matches.some(m => {
    const r = reviews[matchKey(m)];
    return !!(r && (r.v || r.note));
  });
  const ref = (m: Match) => matchRefs(m, model.refA, model.refB);
  const verdict = (m: Match) => reviews[matchKey(m)]?.v ?? '';
  const note = (m: Match) => reviews[matchKey(m)]?.note ?? '';
  return { refs, reviewed, ref, verdict, note };
}
/** SIA results carry E-values and scores: extra columns. */
const hasSig = (model: ReportModel) => model.matches.some(m => m.evalue !== undefined);

export function matchesCSV(model: ReportModel): string {
  const pid = passageOf(model);
  const sig = hasSig(model);
  const x = extras(model);
  // SIA's second pass (between neighbouring parallels) has a significance of its own
  const passes = model.matches.some(m => m.anchored);
  return toCSV(
    [
      'rank', 'similarity', 'alpha_start', 'alpha_end', 'beta_start', 'beta_end', 'length_tokens', 'passage', 'alpha_text', 'beta_text',
      ...(sig ? ['e_value', 'score_bits'] : []),
      ...(passes ? ['pass'] : []),
      ...(x.refs ? ['alpha_ref', 'beta_ref'] : []),
      ...(x.reviewed ? ['verdict', 'note'] : []),
    ],
    model.matches.map((m, i) => [
      i + 1,
      m.similarity.toFixed(2),
      m.sourcePosition + 1,
      m.sourcePosition + L(m),
      m.targetPosition + 1,
      m.targetPosition + LB(m),
      L(m),
      pid.get(m) ?? '',
      m.sourcePhrase,
      m.targetPhrase,
      ...(sig ? [m.evalue !== undefined ? m.evalue.toExponential(2) : '', m.score ?? ''] : []),
      ...(passes ? [m.anchored ? 2 : 1] : []),
      ...(x.refs ? [x.ref(m).a ?? '', x.ref(m).b ?? ''] : []),
      ...(x.reviewed ? [x.verdict(m), x.note(m)] : []),
    ])
  );
}

/** The matches that carry an aligned path (SIA). */
export const hasPaths = (model: ReportModel) => model.matches.some(m => !!m.ops);

const RELATION: Record<StepKind, string> = { same: 'same', similar: 'similar', different: 'different', alphaOnly: 'alpha_only', betaOnly: 'beta_only', division: 'division' };

/**
 * Word alignment: one row for every step of every match's aligned path — which word of α
 * stands against which word of β, and how they relate. `match` is the rank in the match table.
 */
export function alignmentCSV(model: ReportModel): string {
  const { tokensA, tokensB } = model.result;
  const refs = !!(model.refA || model.refB);
  const rows: (string | number)[][] = [];
  const span = (from: number, to: number) => (to < from ? '' : to === from ? String(from + 1) : `${from + 1}–${to + 1}`);
  const words = (tokens: readonly Token[], from: number, to: number) => {
    const out: string[] = [];
    for (let k = from; k <= to && k < tokens.length; k++) out.push(tokens[k].text);
    return out.join(' ');
  };
  model.matches.forEach((m, i) => {
    const path = matchPath(m);
    if (!path) return;
    path.forEach((st, k) => {
      rows.push([
        i + 1,
        k + 1,
        RELATION[st.kind],
        span(st.a0, st.a1),
        words(tokensA, st.a0, st.a1),
        span(st.b0, st.b1),
        words(tokensB, st.b0, st.b1),
        ...(refs ? [st.a1 >= st.a0 ? model.refA?.of(st.a0) ?? '' : '', st.b1 >= st.b0 ? model.refB?.of(st.b0) ?? '' : ''] : []),
      ]);
    });
  });
  return toCSV(['match', 'step', 'relation', 'alpha_token', 'alpha_word', 'beta_token', 'beta_word', ...(refs ? ['alpha_ref', 'beta_ref'] : [])], rows);
}

export function passagesCSV(model: ReportModel, diffs: Map<number, DiffUnit[]>): string {
  const { passages, order } = model.insights;
  const displaced = new Map(order.displaced.map(d => [d.passage.id, d.drift]));
  const { tokensA, tokensB } = model.result;
  const refs = !!(model.refA || model.refB);
  return toCSV(
    [
      'passage', 'alpha_start', 'alpha_end', 'beta_start', 'beta_end', 'max_similarity', 'mean_similarity', 'windows', 'word_agreement', 'shared_words', 'information_bits', 'bits_per_word', 'possibly_formulaic', 'in_common_order', 'drift', 'alpha_text', 'beta_text',
      ...(hasSig(model) ? ['e_value', 'score_bits'] : []),
      ...(refs ? ['alpha_ref', 'beta_ref'] : []),
    ],
    passages.map(p => {
      const u = diffs.get(p.id);
      return [
        p.id + 1,
        p.sStart + 1,
        p.sEnd,
        p.tStart + 1,
        p.tEnd,
        p.maxSim.toFixed(2),
        p.meanSim.toFixed(2),
        p.windows,
        u ? agreement(u).toFixed(3) : '',
        p.shared ?? '',
        p.bits !== undefined ? p.bits.toFixed(1) : '',
        p.bitsPerWord !== undefined ? p.bitsPerWord.toFixed(2) : '',
        !!p.formulaic,
        !displaced.has(p.id),
        displaced.has(p.id) ? displaced.get(p.id)!.toFixed(3) : '',
        tokenText(tokensA, p.sStart, p.sEnd),
        tokenText(tokensB, p.tStart, p.tEnd),
        ...(hasSig(model) ? [p.evalue !== undefined ? p.evalue.toExponential(2) : '', p.score ?? ''] : []),
        ...(refs ? [model.refA ? passageRefs(p, model.refA, model.refB).a : '', model.refB ? passageRefs(p, model.refA, model.refB).b : ''] : []),
      ];
    })
  );
}

/** Index locorum: the passages by their place in one witness, with the places in the other. */
export function indexEntries(model: ReportModel, by: IndexSide) {
  return by === 'alpha' ? model.indexLocorum : buildIndexLocorum(model.insights.passages, model.result.tokensA, model.result.tokensB, model.refA, model.refB, 'beta', undefined, model.matches);
}

export function indexCSV(model: ReportModel, by: IndexSide = 'alpha'): string {
  const k = by;
  const o = by === 'alpha' ? 'beta' : 'alpha';
  return toCSV([`${k}_reference`, `${o}_parallels`, 'max_similarity', `${k}_text`], indexRows(indexEntries(model, by)));
}

/** Every reading that differs inside a passage — a variant list. Each reading is placed by token
 *  numbers (counted from 1; ‸ before the token where the other witness's words would stand) and,
 *  where a witness has references, by its verse, section or line (a reading that one witness lacks
 *  takes the place of the word before the gap, or of the first word at a passage's start). */
export function variantRows(model: ReportModel, diffs: Map<number, DiffUnit[]>) {
  const rows: { passage: number; kind: string; variantType: string; cause: string; alpha: string; beta: string; alphaPos: string; betaPos: string; alphaRef: string; betaRef: string }[] = [];
  const where = (ref: RefIndex | null | undefined, at: number, len: number, first: number) =>
    !ref ? '' : len ? ref.span(at, len) : ref.of(at > first ? at - 1 : at);
  for (const p of model.insights.passages) {
    const units = diffs.get(p.id);
    if (!units) continue;
    let ai = p.sStart,
      bi = p.tStart;
    for (const u of units) {
      if (u.kind !== 'same' || u.orthographic) {
        rows.push({
          passage: p.id + 1,
          kind: u.kind === 'same' ? 'orthographic' : u.kind === 'variant' ? (u.transposed ? 'transposition' : 'substitution') : u.kind === 'alphaOnly' ? 'alpha-only' : 'beta-only',
          variantType: u.type ?? '',
          cause: u.cause ?? '',
          alpha: joinWords(u.alpha),
          beta: joinWords(u.beta),
          alphaPos: u.alpha.length ? `${ai + 1}${u.alpha.length > 1 ? '–' + (ai + u.alpha.length) : ''}` : `‸${ai + 1}`,
          betaPos: u.beta.length ? `${bi + 1}${u.beta.length > 1 ? '–' + (bi + u.beta.length) : ''}` : `‸${bi + 1}`,
          alphaRef: where(model.refA, ai, u.alpha.length, p.sStart),
          betaRef: where(model.refB, bi, u.beta.length, p.tStart),
        });
      }
      ai += u.alpha.length;
      bi += u.beta.length;
    }
  }
  return rows;
}

export function variantsCSV(model: ReportModel, diffs: Map<number, DiffUnit[]>): string {
  // the references come last, as in the other files, so that the earlier columns keep their places
  const refs = !!(model.refA || model.refB);
  return toCSV(
    ['passage', 'type', 'variant_type', 'possible_cause', 'alpha_position', 'alpha_reading', 'beta_position', 'beta_reading', ...(refs ? ['alpha_ref', 'beta_ref'] : [])],
    variantRows(model, diffs).map(r => [r.passage, r.kind, r.variantType, r.cause, r.alphaPos, r.alpha, r.betaPos, r.beta, ...(refs ? [r.alphaRef, r.betaRef] : [])])
  );
}

const KIND_LABEL: Record<string, string> = {
  orthographic: 'leg.ortho',
  substitution: 'leg.variant',
  transposition: 'leg.transposition',
  'alpha-only': 'leg.alphaOnly',
  'beta-only': 'leg.betaOnly',
};

export function buildWorkbook(model: ReportModel, diffs: Map<number, DiffUnit[]>): Uint8Array {
  const t = model.t;
  const { passages, order, unique, formulae } = model.insights;
  const { tokensA, tokensB } = model.result;
  const displaced = new Map(order.displaced.map(d => [d.passage.id, d.drift]));
  const pid = passageOf(model);
  const sig = hasSig(model);
  const x = extras(model);
  const passes = model.matches.some(m => m.anchored);
  const sheets: SheetSpec[] = [];

  // 1 · Summary (key–value, not a table)
  const sum: (string | number)[][] = [
    [model.title, model.subtitle],
    [t('rep.generated', { date: model.dateText, version: model.version }), ''],
    ['', ''],
    ...model.witnessRows.map(w => [`${t('lbl.witness')} ${w.tag}`, `${w.name} — ${model.fmtInt(w.tokens)} ${t('lbl.tokens')}, ${model.fmtInt(w.chars)} ${t('lbl.chars')}`]),
    ...model.settings.map(r => [r.label, r.value]),
    ['', ''],
    ...model.stats.map(r => [r.label, r.value]),
    ['', ''],
    ...model.summary.map((p, i) => [i === 0 ? t('sec.summary') : '', p]),
    ['', ''],
    [t('sec.cite'), model.citation.text],
  ];
  sheets.push({ name: t('sec.summary'), columns: [{ header: t('lbl.metric'), width: 34 }, { header: t('lbl.value'), width: 110, kind: 'wrap' }], rows: sum, table: false });

  // 2 · Matches
  sheets.push({
    name: 'Matches',
    columns: [
      { header: t('lbl.rank'), width: 7, kind: 'int' },
      { header: t('lbl.sim'), width: 10, kind: 'dec' },
      { header: 'α start', width: 9, kind: 'int' },
      { header: 'α end', width: 9, kind: 'int' },
      { header: 'β start', width: 9, kind: 'int' },
      { header: 'β end', width: 9, kind: 'int' },
      { header: t('lbl.length'), width: 8, kind: 'int' },
      { header: t('lbl.passage'), width: 9, kind: 'int' },
      { header: `α · ${model.witnessA}`, width: 48 },
      { header: `β · ${model.witnessB}`, width: 48 },
      ...(sig ? [{ header: t('lbl.evalue'), width: 11 }, { header: t('lbl.score'), width: 11, kind: 'dec' as const }] : []),
      ...(passes ? [{ header: t('lbl.pass'), width: 8, kind: 'int' as const }] : []),
      ...(x.refs ? [{ header: 'α ref.', width: 12 }, { header: 'β ref.', width: 12 }] : []),
      ...(x.reviewed ? [{ header: t('lbl.verdict'), width: 11 }, { header: t('lbl.note'), width: 40, kind: 'wrap' as const }] : []),
    ],
    rows: model.matches.map((m, i) => [
      i + 1,
      Math.round(m.similarity * 10) / 10,
      m.sourcePosition + 1,
      m.sourcePosition + L(m),
      m.targetPosition + 1,
      m.targetPosition + LB(m),
      L(m),
      pid.get(m),
      m.sourcePhrase,
      m.targetPhrase,
      ...(sig ? [m.evalue, m.score] : []),
      ...(passes ? [m.anchored ? 2 : 1] : []),
      ...(x.refs ? [x.ref(m).a ?? '', x.ref(m).b ?? ''] : []),
      ...(x.reviewed ? [x.verdict(m) ? t(`lbl.v.${x.verdict(m)}`) : '', x.note(m)] : []),
    ]),
  });

  // 3 · Passages
  sheets.push({
    name: 'Passages',
    columns: [
      { header: t('lbl.passage'), width: 9, kind: 'int' },
      { header: 'α start', width: 9, kind: 'int' },
      { header: 'α end', width: 9, kind: 'int' },
      { header: 'β start', width: 9, kind: 'int' },
      { header: 'β end', width: 9, kind: 'int' },
      { header: `${t('lbl.sim')} (max)`, width: 11, kind: 'dec' },
      { header: `${t('lbl.sim')} (mean)`, width: 11, kind: 'dec' },
      { header: t('lbl.agreement'), width: 11, kind: 'pct' },
      { header: t('lbl.shared'), width: 10, kind: 'int' },
      { header: t('lbl.bits'), width: 12, kind: 'dec' },
      { header: t('lbl.bitsPerWord'), width: 11, kind: 'dec' },
      { header: (s => s.charAt(0).toUpperCase() + s.slice(1))(t('lbl.formulaic')), width: 12 },
      { header: t('lbl.orderShare'), width: 12 },
      { header: t('lbl.drift'), width: 10, kind: 'pct' },
      { header: `α · ${model.witnessA}`, width: 60, kind: 'wrap' },
      { header: `β · ${model.witnessB}`, width: 60, kind: 'wrap' },
      ...(sig ? [{ header: t('lbl.evalue'), width: 11 }, { header: t('lbl.score'), width: 11, kind: 'dec' as const }] : []),
      ...(x.refs ? [{ header: 'α ref.', width: 12 }, { header: 'β ref.', width: 12 }] : []),
    ],
    rows: passages.map(p => {
      const u = diffs.get(p.id);
      return [
        p.id + 1,
        p.sStart + 1,
        p.sEnd,
        p.tStart + 1,
        p.tEnd,
        Math.round(p.maxSim * 10) / 10,
        Math.round(p.meanSim * 10) / 10,
        u ? agreement(u) : undefined,
        p.shared,
        p.bits !== undefined ? Math.round(p.bits * 10) / 10 : undefined,
        p.bitsPerWord !== undefined ? Math.round(p.bitsPerWord * 100) / 100 : undefined,
        p.formulaic ? '✓' : '',
        !displaced.has(p.id),
        displaced.get(p.id),
        tokenText(tokensA, p.sStart, p.sEnd, 400),
        tokenText(tokensB, p.tStart, p.tEnd, 400),
        ...(sig ? [p.evalue, p.score] : []),
        ...(x.refs ? [model.refA ? passageRefs(p, model.refA, model.refB).a : '', model.refB ? passageRefs(p, model.refA, model.refB).b : ''] : []),
      ];
    }),
  });

  // Index locorum, by α and by β
  for (const by of ['alpha', 'beta'] as const) {
    const key = by === 'alpha' ? `α · ${model.witnessA}` : `β · ${model.witnessB}`;
    const other = by === 'alpha' ? `β · ${model.witnessB}` : `α · ${model.witnessA}`;
    sheets.push({
      name: `${t('sec.index')} ${by === 'alpha' ? 'α' : 'β'}`,
      columns: [
        { header: key, width: 18 },
        { header: other, width: 44, kind: 'wrap' },
        { header: `${t('lbl.sim')} (max)`, width: 11, kind: 'dec' },
        { header: t('lbl.text'), width: 70, kind: 'wrap' },
      ],
      rows: indexRows(indexEntries(model, by)).map(r => [r[0], r[1], Number(r[2]), r[3]]),
    });
  }

  // SIA: correspondences learned from the alignments
  const learned = model.result.stats.engine?.sia?.learned;
  if (learned?.length)
    sheets.push({
      name: t('sheet.learned'),
      columns: [
        { header: `α · ${model.witnessA}`, width: 26 },
        { header: `β · ${model.witnessB}`, width: 26 },
        { header: t('lbl.aligned'), width: 12, kind: 'int' },
        { header: t('lbl.learnedSim'), width: 12, kind: 'dec' },
      ],
      rows: learned.map(p => [p.a, p.b, p.n, p.s]),
    });

  // 4 · Variants
  const vr = variantRows(model, diffs);
  sheets.push({
    name: 'Variants',
    columns: [
      { header: t('lbl.passage'), width: 9, kind: 'int' },
      { header: t('lbl.category'), width: 15 },
      { header: t('lbl.vtype'), width: 16 },
      { header: t('lbl.cause'), width: 16 },
      { header: t('lbl.alphaPos'), width: 12 },
      { header: `α · ${model.witnessA}`, width: 40 },
      { header: t('lbl.betaPos'), width: 12 },
      { header: `β · ${model.witnessB}`, width: 40 },
      ...(x.refs ? [{ header: 'α ref.', width: 12 }, { header: 'β ref.', width: 12 }] : []),
    ],
    rows: vr.map(r => [
      r.passage,
      KIND_LABEL[r.kind] ? t(KIND_LABEL[r.kind]) : r.kind,
      r.variantType ? t(`vt.${r.variantType}`) : '',
      r.cause ? t(`cause.${r.cause}`) : '',
      r.alphaPos,
      r.alpha,
      r.betaPos,
      r.beta,
      ...(x.refs ? [r.alphaRef, r.betaRef] : []),
    ]),
  });

  // 5 · Transpositions
  sheets.push({
    name: 'Transpositions',
    columns: [
      { header: t('lbl.passage'), width: 9, kind: 'int' },
      { header: 'α start', width: 9, kind: 'int' },
      { header: 'α end', width: 9, kind: 'int' },
      { header: 'β start', width: 9, kind: 'int' },
      { header: 'β end', width: 9, kind: 'int' },
      { header: t('lbl.drift'), width: 10, kind: 'pct' },
      { header: t('lbl.sim'), width: 10, kind: 'dec' },
      { header: `α · ${model.witnessA}`, width: 70, kind: 'wrap' },
    ],
    rows: order.displaced.map(d => [d.passage.id + 1, d.passage.sStart + 1, d.passage.sEnd, d.passage.tStart + 1, d.passage.tEnd, d.drift, Math.round(d.passage.maxSim * 10) / 10, tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 200)]),
  });

  // 6 · Unique material
  const uRows: (string | number)[][] = [];
  unique.spansA.forEach(s => uRows.push(['α', s.start + 1, s.end, s.end - s.start, tokenText(tokensA, s.start, s.end, 400)]));
  unique.spansB.forEach(s => uRows.push(['β', s.start + 1, s.end, s.end - s.start, tokenText(tokensB, s.start, s.end, 400)]));
  sheets.push({
    name: 'Unique',
    columns: [
      { header: t('lbl.witness'), width: 9 },
      { header: 'start', width: 9, kind: 'int' },
      { header: 'end', width: 9, kind: 'int' },
      { header: t('lbl.length'), width: 9, kind: 'int' },
      { header: t('lbl.text'), width: 100, kind: 'wrap' },
    ],
    rows: uRows,
  });

  // 7 · Formulae
  sheets.push({
    name: 'Formulae',
    columns: [
      { header: t('lbl.phrase'), width: 50 },
      { header: t('lbl.length'), width: 9, kind: 'int' },
      { header: t('lbl.occA'), width: 8, kind: 'int' },
      { header: t('lbl.occB'), width: 8, kind: 'int' },
      { header: `α ${t('lbl.where')}`, width: 30 },
      { header: `β ${t('lbl.where')}`, width: 30 },
    ],
    rows: formulae.map(f => [f.text, f.length, f.occurrencesA, f.occurrencesB, f.sitesA.map(x => x + 1).join(', '), f.sitesB.map(x => x + 1).join(', ')]),
  });

  // 8 · AI (only when present)
  const ai = model.ai.filter(r => !r.error && r.matches?.length);
  if (ai.length) {
    sheets.push({
      name: 'AI',
      columns: [
        { header: t('lbl.provider'), width: 26 },
        { header: t('lbl.category'), width: 20 },
        { header: `α · ${model.witnessA}`, width: 40, kind: 'wrap' },
        { header: `β · ${model.witnessB}`, width: 40, kind: 'wrap' },
        { header: t('lbl.confidence'), width: 11, kind: 'int' },
        { header: t('lbl.explanation'), width: 70, kind: 'wrap' },
        { header: t('lbl.possibleSource'), width: 30, kind: 'wrap' },
      ],
      rows: ai.flatMap(r =>
        r.matches.map(x => [`${r.provider} · ${r.model}`, aiCategory(x.category), x.sourcePassage ?? '', x.targetPassage ?? '', x.confidence, x.explanation ?? '', x.possibleSource ?? ''])
      ),
    });
  }

  return buildXlsx(sheets, { title: `${model.title} — ${model.subtitle}`, creator: `ICoMa ${model.version}` });
}

export function buildJSON(model: ReportModel, diffs: Map<number, DiffUnit[]>): string {
  const { passages, order, unique, formulae } = model.insights;
  const displaced = new Map(order.displaced.map(d => [d.passage.id, d.drift]));
  const pid = passageOf(model);
  const x = extras(model);
  const doc = {
    generator: { name: 'ICoMa — Intertextuality Collation Machine', version: model.version, url: 'https://i-co-ma.vercel.app' },
    generated: model.generated.toISOString(),
    positions: '1-based token indices; end inclusive',
    ...(hasPaths(model)
      ? {
          path:
            "matches[].path: the aligned path, one character per step from the first word of the match — '=' same word, '~' similar word (spelling or learned correspondence), 'x' different words set opposite each other, 'a' word of α alone, 'b' word of β alone, '2'/'3' two/three words of α against one of β, 'B'/'C' one word of α against two/three of β",
        }
      : {}),
    witnesses: model.witnessRows.map(w => ({ siglum: w.tag, name: w.name, tokens: w.tokens, characters: w.chars })),
    settings: model.config,
    engine: model.result.stats.engine ?? null,
    scope: model.scopeNote ?? 'all matches',
    statistics: {
      matches: model.matches.length,
      passages: passages.length,
      meanSimilarity: model.matches.length ? model.matches.reduce((s, m) => s + m.similarity, 0) / model.matches.length : 0,
      orderShare: order.orderShare,
      kendallTau: order.tau,
      transposedPassages: order.displaced.length,
      verbatimShare: model.insights.verbatimShare,
      unmatchedTokensAlpha: unique.uncoveredA,
      unmatchedTokensBeta: unique.uncoveredB,
    },
    summary: model.summary,
    matches: model.matches.map(m => ({
      similarity: Number(m.similarity.toFixed(3)),
      passage: pid.get(m) ?? null,
      alpha: { start: m.sourcePosition + 1, end: m.sourcePosition + L(m), text: m.sourcePhrase },
      beta: { start: m.targetPosition + 1, end: m.targetPosition + LB(m), text: m.targetPhrase },
      ...(m.evalue !== undefined ? { eValue: m.evalue, scoreBits: m.score } : {}),
      ...(m.anchored ? { pass: 2 } : {}),
      ...(m.ops ? { path: m.ops } : {}),
      ...(x.refs ? { refs: { alpha: x.ref(m).a ?? null, beta: x.ref(m).b ?? null } } : {}),
      ...(x.reviewed && (x.verdict(m) || x.note(m)) ? { review: { verdict: x.verdict(m) || null, note: x.note(m) || null } } : {}),
    })),
    passages: passages.map(p => {
      const u = diffs.get(p.id);
      return {
        id: p.id + 1,
        alpha: { start: p.sStart + 1, end: p.sEnd },
        beta: { start: p.tStart + 1, end: p.tEnd },
        maxSimilarity: Number(p.maxSim.toFixed(3)),
        meanSimilarity: Number(p.meanSim.toFixed(3)),
        windows: p.windows,
        wordAgreement: u ? Number(agreement(u).toFixed(4)) : null,
        inCommonOrder: !displaced.has(p.id),
        drift: displaced.has(p.id) ? Number(displaced.get(p.id)!.toFixed(4)) : null,
        ...(p.evalue !== undefined ? { eValue: p.evalue, scoreBits: p.score } : {}),
        ...(x.refs ? { refs: { alpha: model.refA ? citeSpan(model.refA, p.sStart, p.sEnd) : null, beta: model.refB ? citeSpan(model.refB, p.tStart, p.tEnd) : null } } : {}),
        alignment: u?.map(x => ({
          type: x.kind === 'same' && x.orthographic ? 'orthographic' : x.transposed ? 'transposition' : x.kind,
          ...(x.kind === 'variant' && x.type ? { variantType: x.type } : {}),
          ...(x.cause ? { cause: x.cause } : {}),
          alpha: joinWords(x.alpha),
          beta: joinWords(x.beta),
        })),
      };
    }),
    uniqueMaterial: {
      alpha: unique.spansA.map(s => ({ start: s.start + 1, end: s.end, text: tokenText(model.result.tokensA, s.start, s.end) })),
      beta: unique.spansB.map(s => ({ start: s.start + 1, end: s.end, text: tokenText(model.result.tokensB, s.start, s.end) })),
    },
    recurringFormulae: formulae.map(f => ({ text: f.text, length: f.length, alpha: f.sitesA.map(x => x + 1), beta: f.sitesB.map(x => x + 1) })),
    ai: model.ai
      .filter(r => !r.error)
      .map(r => ({
        provider: r.provider,
        model: r.model,
        summary: r.summary,
        overallAssessment: r.overallAssessment,
        matches: (r.matches ?? []).map(x => ({ category: aiCategory(x.category), alpha: x.sourcePassage, beta: x.targetPassage, confidence: x.confidence, explanation: x.explanation, possibleSource: x.possibleSource })),
      })),
    citation: model.citation.text,
  };
  return JSON.stringify(doc, null, 1);
}
