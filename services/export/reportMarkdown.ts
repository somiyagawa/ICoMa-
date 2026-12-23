/** Markdown report — for notes, wikis, GitHub, Obsidian; figures are linked from figures/. */
import { joinWords, needsSpace, type DiffUnit } from './textDiff';
import { aiCategory, driftText, tokenText, type ReportModel } from './reportModel';
import { indexRows } from '../locorum';

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const tbl = (head: string[], rows: string[][], align?: ('l' | 'r')[]) =>
  [
    `| ${head.map(cell).join(' | ')} |`,
    `| ${head.map((_, i) => (align?.[i] === 'r' ? '---:' : '---')).join(' | ')} |`,
    ...rows.map(r => `| ${r.map(cell).join(' | ')} |`),
  ].join('\n');

/** Inline markup: ==variant==, ~~only here~~ is avoided (it reads as deletion); use [+ +] / [- -]. */
function unitsMd(units: DiffUnit[], side: 'alpha' | 'beta'): string {
  let out = '';
  let last = '';
  for (const u of units) {
    const mine = side === 'alpha' ? u.alpha : u.beta;
    const text = joinWords(mine);
    let piece: string;
    if (u.kind === 'same') piece = u.orthographic ? `*${text}*` : text;
    else if (u.kind === 'variant') piece = `**${text}**`;
    else if ((u.kind === 'alphaOnly' && side === 'alpha') || (u.kind === 'betaOnly' && side === 'beta')) piece = `[+${text}+]`;
    else piece = '⁁';
    const first = piece === '⁁' ? '⁁' : mine[0] ?? '';
    out += (out && needsSpace(last, first) ? ' ' : '') + piece;
    last = piece === '⁁' ? '⁁' : mine[mine.length - 1] ?? last;
  }
  return out;
}

export function buildMarkdownReport(m: ReportModel, opts: { figurePath?: string } = {}): string {
  const t = m.t;
  const { order, unique, formulae, passages } = m.insights;
  const { tokensA, tokensB } = m.result;
  const out: string[] = [];
  out.push(`# ${m.title}: ${m.subtitle}`, '', `_${t('rep.generated', { date: m.dateText, version: m.version })}_`, '');
  let n = 0;
  const h2 = (s: string) => out.push(`## ${++n}. ${s}`, '');

  h2(t('sec.summary'));
  m.summary.forEach(p => out.push(p, ''));

  h2(t('sec.settings'));
  out.push(tbl([t('lbl.witness'), t('lbl.name'), t('lbl.tokens'), t('lbl.chars')], m.witnessRows.map(w => [w.tag, w.name, m.fmtInt(w.tokens), m.fmtInt(w.chars)]), ['l', 'l', 'r', 'r']), '');
  out.push(tbl([t('lbl.metric'), t('lbl.value')], m.settings.map(r => [r.label, r.value])), '');

  h2(t('sec.stats'));
  out.push(tbl([t('lbl.metric'), t('lbl.value')], m.stats.map(r => [r.label, r.value]), ['l', 'r']), '');

  h2(t('sec.synopsis'));
  out.push(`_${t('note.synopsis', { n: m.fmtInt(m.synopsis.length), total: m.fmtInt(passages.length) })}_`, '');
  out.push(`${t('leg.title')}: **${t('leg.variant')}** · *${t('leg.ortho')}* · [+…+] ${t('leg.alphaOnly')} / ${t('leg.betaOnly')} · ⁁ ${t('leg.gap')}`, '');
  for (const s of m.synopsis) {
    out.push(
      `**${t('lbl.passage')} ${s.n}** — α ${m.citeA(s.passage.sStart, s.passage.sEnd)} · β ${m.citeB(s.passage.tStart, s.passage.tEnd)} · ${t('lbl.sim')} ${s.passage.maxSim.toFixed(1)} % · ${t('lbl.agreement')} ${m.fmtPct(s.agreement, 0)}${s.passage.bits !== undefined ? ` · ${Math.round(s.passage.bits)} bits` : ''}${s.passage.formulaic ? ` · ${t('lbl.formulaic')}` : ''}`,
      '',
      `> **α** ${unitsMd(s.units, 'alpha')}`,
      '>',
      `> **β** ${unitsMd(s.units, 'beta')}`,
      ''
    );
  }

  h2(t('sec.index'));
  out.push(`_${t('note.index')}_`, '');
  const idx = m.indexLocorum.slice(0, m.limits.index);
  if (m.indexLocorum.length > idx.length) out.push(`_${t('note.indexFirst', { n: idx.length, m: m.fmtInt(m.indexLocorum.length) })}_`, '');
  out.push(idx.length ? tbl([t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), t('lbl.text')], indexRows(idx), ['l', 'l', 'r', 'l']) : t('note.none'), '');

  h2(t('sec.transpositions'));
  const trans = order.displaced.slice(0, m.limits.transpositions);
  out.push(
    trans.length
      ? tbl(
          [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.drift'), t('lbl.sim'), t('lbl.text')],
          trans.map(d => [
            m.citeA(d.passage.sStart, d.passage.sEnd),
            m.citeB(d.passage.tStart, d.passage.tEnd),
            driftText(m, d.drift),
            d.passage.maxSim.toFixed(1),
            tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 30),
          ]),
          ['l', 'l', 'l', 'r', 'l']
        )
      : t('note.none'),
    ''
  );

  h2(t('sec.unique'));
  for (const [tag, name, spans, tokens, cite] of [
    ['α', m.witnessA, unique.spansA, tokensA, m.citeA],
    ['β', m.witnessB, unique.spansB, tokensB, m.citeB],
  ] as const) {
    out.push(`### ${tag} · ${name}`, '');
    out.push(
      spans.length
        ? tbl(
            [t('lbl.where'), t('lbl.length'), t('lbl.text')],
            spans.slice(0, m.limits.unique).map(s => [cite(s.start, s.end), String(s.end - s.start), tokenText(tokens, s.start, s.end, 40)]),
            ['l', 'r', 'l']
          )
        : t('note.none'),
      ''
    );
  }

  h2(t('sec.formulae'));
  out.push(
    formulae.length
      ? tbl(
          [t('lbl.phrase'), t('lbl.length'), t('lbl.occA'), t('lbl.occB'), t('lbl.where')],
          formulae.slice(0, m.limits.formulae).map(f => [f.text, String(f.length), String(f.occurrencesA), String(f.occurrencesB), `α ${m.sitesA(f.sitesA, 4)} · β ${m.sitesB(f.sitesB, 4)}`]),
          ['l', 'r', 'r', 'r', 'l']
        )
      : t('note.none'),
    ''
  );

  h2(t('sec.matches'));
  out.push(`_${t('note.matches', { n: m.fmtInt(m.topMatches.length), m: m.fmtInt(m.matches.length) })}_`, '');
  out.push(
    tbl(
      [t('lbl.rank'), t('lbl.sim'), t('lbl.alphaPos'), t('lbl.betaPos'), 'α', 'β', ...(m.reviewed ? [t('lbl.verdict')] : [])],
      m.topMatches.map((x, i) => {
        const at = m.matchPlace(x);
        return [String(i + 1), x.similarity.toFixed(1), at.a, at.b, x.sourcePhrase, x.targetPhrase, ...(m.reviewed ? [m.verdictText(x)] : [])];
      }),
      ['r', 'r', 'l', 'l', 'l', 'l', 'l']
    ),
    ''
  );

  if (m.reviewedMatches.length) {
    h2(t('sec.reviewed'));
    out.push(`_${t('note.reviewed')}_`, '');
    const rev = m.reviewedMatches.slice(0, m.limits.reviewed);
    if (m.reviewedMatches.length > rev.length) out.push(`_${t('note.reviewedFirst', { n: rev.length, m: m.fmtInt(m.reviewedMatches.length) })}_`, '');
    out.push(
      tbl(
        [t('lbl.verdict'), t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), 'α', 'β'],
        rev.map(x => {
          const at = m.matchPlace(x);
          return [m.verdictText(x), at.a, at.b, x.similarity.toFixed(1), x.sourcePhrase, x.targetPhrase];
        }),
        ['l', 'l', 'l', 'r', 'l', 'l']
      ),
      ''
    );
  }

  if (m.figures.length) {
    h2(t('sec.figures'));
    m.figures.forEach((f, i) => {
      const cap = t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : t(`fig.${f.slug}`);
      out.push(`![${t('lbl.figure')} ${i + 1}. ${cap}](${opts.figurePath ?? 'figures/'}${String(i + 1).padStart(2, '0')}-${f.slug}.svg)`, '', `*${t('lbl.figure')} ${i + 1}. ${cap}*`, '');
    });
  }

  const ai = m.ai.filter(r => !r.error);
  if (ai.length) {
    h2(t('sec.ai'));
    for (const r of ai) {
      out.push(`### ${r.provider} · ${r.model}`, '');
      if (r.summary) out.push(r.summary, '');
      if (r.overallAssessment) out.push(`**${t('lbl.overall')}:** ${r.overallAssessment}`, '');
      if (r.matches?.length)
        out.push(
          tbl(
            [t('lbl.category'), 'α', 'β', t('lbl.confidence'), t('lbl.explanation')],
            r.matches.map(x => [aiCategory(x.category), x.sourcePassage ?? '', x.targetPassage ?? '', String(x.confidence ?? ''), x.explanation ?? ''])
          ),
          ''
        );
    }
  }

  h2(t('sec.method'));
  m.method.forEach(p => out.push(p, ''));
  h2(t('sec.cite'));
  out.push(t('cite.lead'), '', m.citation.text, '', '```bibtex', m.citation.bibtex, '```', '');
  return out.join('\n');
}
