/**
 * Word (.docx) report. Coptic runs are set in Noto Sans Coptic, which is embedded
 * in the file so the text displays on machines without a Coptic font. Variant
 * readings in the synopsis are shaded, readings found in one witness only are
 * underlined in that witness's colour — the same key as the HTML and PDF reports.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import { needsSpace, type DiffUnit } from './textDiff';
import { dataUrlToBytes } from './figureCapture';
import { aiCategory, driftText, tokenText, type ReportModel } from './reportModel';
import { indexRows } from '../locorum';

const COPTIC = /[\u2c80-\u2cff\u03e2-\u03ef]/;
const INK = '1F2933';
const INK2 = '52606D';
const INK3 = '7B8794';
const ACCENT = '2C3E50';
const ALPHA = '2563EB';
const BETA = 'B45309';
const RULE = 'D9DEE4';

const fontFor = (text: string) => (COPTIC.test(text) ? { ascii: 'Noto Sans Coptic', hAnsi: 'Noto Sans Coptic', cs: 'Noto Sans Coptic' } : undefined);

const run = (text: string, o: Partial<{ bold: boolean; color: string; size: number; italics: boolean; font: string }> = {}) =>
  new TextRun({ text, bold: o.bold, italics: o.italics, color: o.color ?? INK, size: o.size ?? 20, font: o.font ?? fontFor(text) });

const p = (text: string, o: Partial<{ size: number; color: string; italics: boolean; after: number; bold: boolean }> = {}) =>
  new Paragraph({ spacing: { after: o.after ?? 120, line: 300 }, children: [run(text, o)] });

const TEXT_WIDTH = 9906; // A4 (11906 twips) minus 2 × 1000 twips margins
const dxa = (pct: number) => Math.round((TEXT_WIDTH * pct) / 100);
const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

function cell(text: string, o: Partial<{ head: boolean; right: boolean; width: number; size: number }> = {}) {
  return new TableCell({
    width: o.width ? { size: dxa(o.width), type: WidthType.DXA } : undefined,
    shading: o.head ? { type: ShadingType.CLEAR, fill: 'EEF1F4', color: 'auto' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    borders: { top: noBorder, left: noBorder, right: noBorder, bottom: o.head ? { style: BorderStyle.SINGLE, size: 8, color: INK2 } : border },
    children: [
      new Paragraph({
        alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [run(text, { bold: o.head, color: o.head ? INK2 : INK, size: o.size ?? (o.head ? 17 : 18) })],
      }),
    ],
  });
}

function table(head: string[], rows: string[][], widths: number[], numCols: number[] = []) {
  return new Table({
    width: { size: TEXT_WIDTH, type: WidthType.DXA },
    columnWidths: widths.map(dxa),
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, { head: true, right: numCols.includes(i), width: widths[i] })) }),
      ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((v, i) => cell(v, { right: numCols.includes(i), width: widths[i] })) })),
    ],
  });
}

function synopsisRuns(units: DiffUnit[], side: 'alpha' | 'beta'): TextRun[] {
  const out: TextRun[] = [];
  let last = '';
  const color = side === 'alpha' ? ALPHA : BETA;
  for (const u of units) {
    const mine = side === 'alpha' ? u.alpha : u.beta;
    if ((u.kind === 'alphaOnly' && side === 'beta') || (u.kind === 'betaOnly' && side === 'alpha')) {
      out.push(new TextRun({ text: (last ? ' ' : '') + '⁁', color: INK3, superScript: true, size: 20 }));
      last = '⁁';
      continue;
    }
    for (const w of mine) {
      const sp = last && needsSpace(last, w) ? ' ' : '';
      if (sp) out.push(new TextRun({ text: sp, size: 22 }));
      const base = { text: w, size: 22, font: fontFor(w) };
      if (u.kind === 'same' && !u.orthographic) out.push(new TextRun({ ...base, color: INK }));
      else if (u.kind === 'same') out.push(new TextRun({ ...base, color: INK, underline: { type: UnderlineType.DOTTED, color: INK3 } }));
      else if (u.kind === 'variant') out.push(new TextRun({ ...base, color: INK, shading: { type: ShadingType.CLEAR, fill: 'FDECC8', color: 'auto' } }));
      else out.push(new TextRun({ ...base, color, underline: { type: UnderlineType.THICK, color } }));
      last = w;
    }
  }
  return out;
}

const heading = (n: number, text: string) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 140 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 2 } },
    children: [new TextRun({ text: `${n}  `, color: 'C9302C', bold: true, size: 30 }), new TextRun({ text, color: ACCENT, bold: true, size: 30, font: fontFor(text) })],
  });

const sub = (text: string) => new Paragraph({ spacing: { before: 200, after: 80 }, children: [run(text, { bold: true, color: ACCENT, size: 23 })] });
const note = (text: string) => p(text, { size: 17, color: INK3, italics: true });

export async function buildDocxReport(m: ReportModel): Promise<Blob> {
  return Packer.toBlob(await buildDocxDocument(m));
}

export async function buildDocxDocument(m: ReportModel): Promise<Document> {
  const t = m.t;
  const { order, unique, formulae, passages } = m.insights;
  const { tokensA, tokensB } = m.result;
  const children: (Paragraph | Table)[] = [];
  let n = 0;

  children.push(new Paragraph({ spacing: { after: 80 }, children: [run('ICOMA · INTERTEXTUALITY COLLATION MACHINE', { size: 15, color: INK3, bold: true })] }));
  children.push(new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 60 }, children: [run(m.title, { size: 48, bold: true, color: ACCENT })] }));
  children.push(new Paragraph({ spacing: { after: 60 }, children: [run(m.subtitle, { size: 28, color: INK2 })] }));
  children.push(
    new Paragraph({
      spacing: { after: 240 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: 'C9302C', space: 6 } },
      children: [run(t('rep.generated', { date: m.dateText, version: m.version }), { size: 17, color: INK3 })],
    })
  );
  if (m.complexScripts.length) children.push(note(t('note.shaping', { scripts: m.complexScripts.join(', ') }).replace(/PDF/g, 'Word')));

  children.push(heading(++n, t('sec.summary')));
  m.summary.forEach(s => children.push(p(s, { size: 22 })));

  children.push(heading(++n, t('sec.settings')));
  children.push(
    table(
      [t('lbl.witness'), t('lbl.name'), t('lbl.tokens'), t('lbl.chars')],
      m.witnessRows.map(w => [w.tag, w.name, m.fmtInt(w.tokens), m.fmtInt(w.chars)]),
      [12, 52, 18, 18],
      [2, 3]
    )
  );
  children.push(p(''));
  children.push(table([t('lbl.metric'), t('lbl.value')], m.settings.map(r => [r.label, r.value]), [42, 58]));

  children.push(heading(++n, t('sec.stats')));
  children.push(table([t('lbl.metric'), t('lbl.value')], m.stats.map(r => [r.label, r.value]), [60, 40], [1]));

  children.push(heading(++n, t('sec.synopsis')));
  children.push(note(t('note.synopsis', { n: m.fmtInt(m.synopsis.length), total: m.fmtInt(passages.length) })));
  children.push(
    new Paragraph({
      spacing: { after: 160 },
      children: [
        run(`${t('leg.title')}: `, { size: 17, color: INK2 }),
        run(t('leg.same'), { size: 17, color: INK2 }),
        run('   ', { size: 17 }),
        new TextRun({ text: t('leg.ortho'), size: 17, color: INK2, underline: { type: UnderlineType.DOTTED, color: INK3 } }),
        run('   ', { size: 17 }),
        new TextRun({ text: t('leg.variant'), size: 17, color: INK, shading: { type: ShadingType.CLEAR, fill: 'FDECC8', color: 'auto' } }),
        run('   ', { size: 17 }),
        new TextRun({ text: t('leg.alphaOnly'), size: 17, color: ALPHA, underline: { type: UnderlineType.THICK, color: ALPHA } }),
        run(' / ', { size: 17, color: INK2 }),
        new TextRun({ text: t('leg.betaOnly'), size: 17, color: BETA, underline: { type: UnderlineType.THICK, color: BETA } }),
        run(`   ⁁ ${t('leg.gap')}`, { size: 17, color: INK2 }),
      ],
    })
  );
  for (const s of m.synopsis) {
    const head = `${t('lbl.passage')} ${s.n}   ·   α ${m.citeA(s.passage.sStart, s.passage.sEnd)}   ·   β ${m.citeB(s.passage.tStart, s.passage.tEnd)}   ·   ${t('lbl.sim')} ${s.passage.maxSim.toFixed(1)} %   ·   ${t(
      'lbl.agreement'
    )} ${m.fmtPct(s.agreement, 0)}${s.passage.bits !== undefined ? `   ·   ${Math.round(s.passage.bits)} bits` : ''}${s.passage.formulaic ? `   ·   ${t('lbl.formulaic')}` : ''}`;
    const sideCell = (side: 'alpha' | 'beta') =>
      new TableCell({
        width: { size: dxa(50), type: WidthType.DXA },
        margins: { top: 60, bottom: 80, left: 100, right: 100 },
        borders: { top: noBorder, bottom: border, left: side === 'beta' ? border : noBorder, right: noBorder },
        children: [
          new Paragraph({ spacing: { after: 40 }, children: [run(`${side === 'alpha' ? 'α' : 'β'} · ${side === 'alpha' ? m.witnessA : m.witnessB}`, { size: 15, bold: true, color: side === 'alpha' ? ALPHA : BETA })] }),
          new Paragraph({ spacing: { line: 320 }, children: synopsisRuns(s.units, side) }),
        ],
      });
    children.push(
      new Table({
        width: { size: TEXT_WIDTH, type: WidthType.DXA },
        columnWidths: [dxa(50), dxa(50)],
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                columnSpan: 2,
                shading: { type: ShadingType.CLEAR, fill: 'F7F8FA', color: 'auto' },
                margins: { top: 40, bottom: 40, left: 100, right: 100 },
                borders: { top: border, bottom: border, left: noBorder, right: noBorder },
                children: [new Paragraph({ children: [run(head, { size: 16, color: INK2 })] })],
              }),
            ],
          }),
          new TableRow({ children: [sideCell('alpha'), sideCell('beta')] }),
        ],
      })
    );
    children.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
  }
  if (!m.synopsis.length) children.push(p(t('note.none')));

  children.push(heading(++n, t('sec.index')));
  children.push(note(t('note.index')));
  const idx = m.indexLocorum.slice(0, m.limits.index);
  if (m.indexLocorum.length > idx.length) children.push(note(t('note.indexFirst', { n: idx.length, m: m.fmtInt(m.indexLocorum.length) })));
  children.push(idx.length ? table([t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), t('lbl.text')], indexRows(idx), [16, 30, 9, 45], [2]) : p(t('note.none')));

  children.push(heading(++n, t('sec.transpositions')));
  const trans = order.displaced.slice(0, m.limits.transpositions);
  if (order.displaced.length > trans.length) children.push(note(t('note.truncatedList', { n: trans.length, m: m.fmtInt(order.displaced.length) })));
  children.push(
    trans.length
      ? table(
          [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.drift'), t('lbl.sim'), t('lbl.text')],
          trans.map(d => [
            m.citeA(d.passage.sStart, d.passage.sEnd),
            m.citeB(d.passage.tStart, d.passage.tEnd),
            driftText(m, d.drift),
            d.passage.maxSim.toFixed(1),
            tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 30),
          ]),
          [12, 12, 18, 9, 49],
          [3]
        )
      : p(t('note.none'))
  );

  children.push(heading(++n, t('sec.unique')));
  for (const [tag, name, spans, tokens, cite] of [
    ['α', m.witnessA, unique.spansA, tokensA, m.citeA],
    ['β', m.witnessB, unique.spansB, tokensB, m.citeB],
  ] as const) {
    children.push(sub(`${tag} · ${name}`));
    children.push(
      spans.length
        ? table(
            [t('lbl.where'), t('lbl.length'), t('lbl.text')],
            spans.slice(0, m.limits.unique).map(s => [cite(s.start, s.end), m.fmtInt(s.end - s.start), tokenText(tokens, s.start, s.end, 40)]),
            [14, 10, 76],
            [1]
          )
        : p(t('note.none'))
    );
  }

  children.push(heading(++n, t('sec.formulae')));
  children.push(
    formulae.length
      ? table(
          [t('lbl.phrase'), t('lbl.length'), t('lbl.occA'), t('lbl.occB'), t('lbl.where')],
          formulae.slice(0, m.limits.formulae).map(f => [
            f.text,
            String(f.length),
            String(f.occurrencesA),
            String(f.occurrencesB),
            `α ${m.sitesA(f.sitesA, 4)}; β ${m.sitesB(f.sitesB, 4)}`,
          ]),
          [40, 9, 8, 8, 35],
          [1, 2, 3]
        )
      : p(t('note.none'))
  );

  children.push(heading(++n, t('sec.matches')));
  children.push(note(t('note.matches', { n: m.fmtInt(m.topMatches.length), m: m.fmtInt(m.matches.length) })));
  children.push(
    table(
      [t('lbl.rank'), t('lbl.sim'), t('lbl.alphaPos'), t('lbl.betaPos'), 'α', 'β', ...(m.reviewed ? [t('lbl.verdict')] : [])],
      m.topMatches.map((x, i) => {
        const at = m.matchPlace(x);
        return [String(i + 1), x.similarity.toFixed(1), at.a, at.b, x.sourcePhrase, x.targetPhrase, ...(m.reviewed ? [m.verdictText(x)] : [])];
      }),
      m.reviewed ? [5, 11, 10, 10, 23, 23, 18] : [6, 11, 11, 11, 30.5, 30.5],
      [0, 1]
    )
  );

  if (m.reviewedMatches.length) {
    children.push(heading(++n, t('sec.reviewed')));
    children.push(note(t('note.reviewed')));
    const rev = m.reviewedMatches.slice(0, m.limits.reviewed);
    if (m.reviewedMatches.length > rev.length) children.push(note(t('note.reviewedFirst', { n: rev.length, m: m.fmtInt(m.reviewedMatches.length) })));
    children.push(
      table(
        [t('lbl.verdict'), t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), 'α', 'β'],
        rev.map(x => {
          const at = m.matchPlace(x);
          return [m.verdictText(x), at.a, at.b, x.similarity.toFixed(1), x.sourcePhrase, x.targetPhrase];
        }),
        [18, 10, 10, 11, 25.5, 25.5],
        [3]
      )
    );
  }

  children.push(heading(++n, t('sec.figures')));
  if (m.figures.length) {
    m.figures.forEach((f, i) => {
      const w = 600;
      const h = Math.round((w * f.height) / f.width);
      children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 }, children: [new ImageRun({ type: 'png', data: dataUrlToBytes(f.png), transformation: { width: w, height: h } })] }));
      const cap = t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : t(`fig.${f.slug}`);
      children.push(new Paragraph({ spacing: { after: 240 }, children: [run(`${t('lbl.figure')} ${i + 1}. `, { bold: true, size: 18, color: ACCENT }), run(cap, { size: 18, color: INK2 })] }));
    });
  } else children.push(note(t('note.figuresMissing')));

  const ai = m.ai.filter(r => !r.error);
  if (ai.length) {
    children.push(heading(++n, t('sec.ai')));
    for (const r of ai) {
      children.push(sub(`${r.provider} · ${r.model}`));
      if (r.summary) children.push(p(r.summary, { size: 20 }));
      if (r.overallAssessment) children.push(p(`${t('lbl.overall')}: ${r.overallAssessment}`, { size: 20 }));
      if (r.matches?.length)
        children.push(
          table(
            [t('lbl.category'), 'α', 'β', t('lbl.confidence'), t('lbl.explanation')],
            r.matches.map(x => [aiCategory(x.category), x.sourcePassage ?? '', x.targetPassage ?? '', String(x.confidence ?? ''), (x.explanation ?? '') + (x.possibleSource ? ` (${t('lbl.possibleSource')}: ${x.possibleSource})` : '')]),
            [14, 22, 22, 9, 33],
            [3]
          )
        );
    }
  }

  children.push(heading(++n, t('sec.method')));
  m.method.forEach(s => children.push(p(s, { size: 20 })));
  children.push(heading(++n, t('sec.cite')));
  children.push(p(t('cite.lead'), { size: 20 }));
  children.push(p(m.citation.text, { size: 20 }));
  m.citation.bibtex.split('\n').forEach(line => children.push(new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: line, font: 'Consolas', size: 16, color: INK2 })] })));

  // Embed the Coptic font so Coptic displays without a local install
  let copticFont: Uint8Array | null = null;
  if (COPTIC.test(m.textA + m.textB)) {
    try {
      const res = await fetch('/fonts/NotoSansCoptic-Regular.ttf');
      if (res.ok) copticFont = new Uint8Array(await res.arrayBuffer());
    } catch {
      /* Word will substitute a font */
    }
  }

  const doc = new Document({
    creator: `ICoMa ${m.version}`,
    title: `${m.title} — ${m.subtitle}`,
    description: 'ICoMa collation report',
    fonts: copticFont ? [{ name: 'Noto Sans Coptic', data: copticFont as unknown as Buffer }] : undefined,
    styles: { default: { document: { run: { font: 'Noto Sans', size: 20, color: INK } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: `ICoMa ${m.version} · ${m.title} · `, size: 15, color: INK3 }), new TextRun({ children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 15, color: INK3 })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return doc;
}
