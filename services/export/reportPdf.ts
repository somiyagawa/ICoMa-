/**
 * PDF report (jsPDF). Text is set in embedded Unicode fonts, so Coptic, Greek
 * (polytonic), Egyptological transliteration, Cyrillic and CJK print as text
 * — searchable and copyable — rather than as question marks.
 *
 *   ICoMa Sans (Noto Sans + Noto Sans Coptic, served with the app) covers Latin,
 *   Greek, Coptic and Cyrillic. Other scripts are fetched on demand from jsDelivr
 *   (Noto fonts, OFL) and only the glyphs used are embedded.
 *
 * jsPDF does not shape text: Syriac, Arabic and Devanagari print as isolated
 * letters, and right-to-left runs are not reordered. The report says so and
 * points to the HTML report, which the browser prints with full shaping.
 */
import { jsPDF } from 'jspdf';
import autoTable, { type CellHookData, type RowInput } from 'jspdf-autotable';
import { needsSpace, type DiffUnit } from './textDiff';
import { aiCategory, driftText, tokenText, type ReportModel } from './reportModel';
import { indexRows } from '../locorum';

// ───────────────────────────────────────────────────────────── fonts ──

type FontKey = 'base' | 'jp' | 'sc' | 'kr' | 'hebrew' | 'arabic' | 'syriac' | 'devanagari' | 'ethiopic' | 'armenian' | 'georgian';

const CDN = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts';
const FONT_SOURCES: Record<Exclude<FontKey, 'base'>, string> = {
  jp: `${CDN}/noto-sans-jp@0.4.4/400Regular/NotoSansJP_400Regular.ttf`,
  sc: `${CDN}/noto-sans-sc@0.4.4/400Regular/NotoSansSC_400Regular.ttf`,
  kr: `${CDN}/noto-sans-kr@0.4.4/400Regular/NotoSansKR_400Regular.ttf`,
  hebrew: `${CDN}/noto-sans-hebrew@0.4.1/400Regular/NotoSansHebrew_400Regular.ttf`,
  arabic: `${CDN}/noto-sans-arabic@0.4.3/400Regular/NotoSansArabic_400Regular.ttf`,
  syriac: `${CDN}/noto-sans-syriac@0.4.2/400Regular/NotoSansSyriac_400Regular.ttf`,
  devanagari: `${CDN}/noto-sans-devanagari@0.4.2/400Regular/NotoSansDevanagari_400Regular.ttf`,
  ethiopic: `${CDN}/noto-sans-ethiopic@0.4.2/400Regular/NotoSansEthiopic_400Regular.ttf`,
  armenian: `${CDN}/noto-sans-armenian@0.4.2/400Regular/NotoSansArmenian_400Regular.ttf`,
  georgian: `${CDN}/noto-sans-georgian@0.4.4/400Regular/NotoSansGeorgian_400Regular.ttf`,
};

const SCRIPT_TESTS: [FontKey, RegExp][] = [
  ['kr', /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/],
  ['jp', /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/],
  ['hebrew', /[\u0590-\u05ff]/],
  ['arabic', /[\u0600-\u06ff\u0750-\u077f]/],
  ['syriac', /[\u0700-\u074f]/],
  ['devanagari', /[\u0900-\u097f]/],
  ['ethiopic', /[\u1200-\u139f\u2d80-\u2ddf]/],
  ['armenian', /[\u0530-\u058f]/],
  ['georgian', /[\u10a0-\u10ff]/],
];

const fontCache = new Map<string, string>(); // url → base64

async function fetchBase64(url: string): Promise<string> {
  const hit = fontCache.get(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`font ${url}: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + 0x8000)));
  const b64 = btoa(bin);
  fontCache.set(url, b64);
  return b64;
}

const FAMILY: Record<FontKey, string> = {
  base: 'ICoMaSans',
  jp: 'NotoSansJP',
  sc: 'NotoSansSC',
  kr: 'NotoSansKR',
  hebrew: 'NotoSansHebrew',
  arabic: 'NotoSansArabic',
  syriac: 'NotoSansSyriac',
  devanagari: 'NotoSansDevanagari',
  ethiopic: 'NotoSansEthiopic',
  armenian: 'NotoSansArmenian',
  georgian: 'NotoSansGeorgian',
};

interface FontKit {
  /** Font family for a string (CJK in a Chinese report uses the SC font). */
  family: (s: string) => string;
  ui: string; // family for headings/labels in the report language
  failed: string[];
}

async function installFonts(doc: jsPDF, m: ReportModel, onStatus?: (s: string) => void): Promise<FontKit> {
  const [reg, bold] = await Promise.all([fetchBase64('/fonts/ICoMaSans-Regular.ttf'), fetchBase64('/fonts/ICoMaSans-Bold.ttf')]);
  doc.addFileToVFS('ICoMaSans-Regular.ttf', reg);
  doc.addFont('ICoMaSans-Regular.ttf', 'ICoMaSans', 'normal');
  doc.addFileToVFS('ICoMaSans-Bold.ttf', bold);
  doc.addFont('ICoMaSans-Bold.ttf', 'ICoMaSans', 'bold');

  const cjk: FontKey = m.lang === 'zh' ? 'sc' : 'jp';
  const sample = [m.textA, m.textB, m.witnessA, m.witnessB, m.title, m.subtitle, ...m.summary, ...m.ai.map(r => `${r.summary} ${r.overallAssessment}`)].join('\n');
  const needed = new Set<FontKey>();
  for (const [key, re] of SCRIPT_TESTS) if (re.test(sample)) needed.add(key === 'jp' ? cjk : key);
  if (m.lang === 'ja') needed.add('jp');
  if (m.lang === 'zh') needed.add('sc');
  if (m.lang === 'ko') needed.add('kr');

  const failed: string[] = [];
  for (const key of needed) {
    if (key === 'base') continue;
    try {
      onStatus?.(`font: ${FAMILY[key]}`);
      const b64 = await fetchBase64(FONT_SOURCES[key as Exclude<FontKey, 'base'>]);
      const file = `${FAMILY[key]}.ttf`;
      doc.addFileToVFS(file, b64);
      doc.addFont(file, FAMILY[key], 'normal');
      doc.addFont(file, FAMILY[key], 'bold'); // no bold cut downloaded: reuse regular
    } catch (e) {
      console.warn('[ICoMa PDF] font unavailable', key, e);
      failed.push(FAMILY[key]);
      needed.delete(key);
    }
  }
  const family = (s: string) => {
    for (const [key, re] of SCRIPT_TESTS) {
      if (!re.test(s)) continue;
      const k = key === 'jp' ? cjk : key;
      return needed.has(k) ? FAMILY[k] : FAMILY.base;
    }
    return FAMILY.base;
  };
  const ui = m.lang === 'ja' && needed.has('jp') ? FAMILY.jp : m.lang === 'zh' && needed.has('sc') ? FAMILY.sc : m.lang === 'ko' && needed.has('kr') ? FAMILY.kr : FAMILY.base;
  return { family, ui, failed };
}

// ──────────────────────────────────────────────────────────── layout ──

const PAGE = { w: 210, h: 297, ml: 16, mr: 16, mt: 18, mb: 18 };
const CW = PAGE.w - PAGE.ml - PAGE.mr;
const INK: [number, number, number] = [31, 41, 51];
const INK2: [number, number, number] = [82, 96, 109];
const INK3: [number, number, number] = [123, 135, 148];
const ACCENT: [number, number, number] = [44, 62, 80];
const RED: [number, number, number] = [201, 48, 44];
const ALPHA: [number, number, number] = [37, 99, 235];
const BETA: [number, number, number] = [180, 83, 9];
const VAR_BG: [number, number, number] = [253, 236, 200];
const RULE: [number, number, number] = [217, 222, 228];

interface Ctx {
  doc: jsPDF;
  y: number;
  fk: FontKit;
  m: ReportModel;
  sectionNo: number;
}

const pt2mm = (pt: number) => (pt * 25.4) / 72;

function ensure(c: Ctx, need: number) {
  if (c.y + need > PAGE.h - PAGE.mb) {
    c.doc.addPage();
    c.y = PAGE.mt;
  }
}

function setFont(c: Ctx, family: string, style: 'normal' | 'bold', size: number, color: [number, number, number] = INK) {
  c.doc.setFont(family, style);
  c.doc.setFontSize(size);
  c.doc.setTextColor(...color);
}

const CJK_CHAR = /[\u3000-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]/;

/** Break text into layout pieces: words, and single characters inside CJK runs. */
function pieces(text: string): { s: string; space: boolean }[] {
  const out: { s: string; space: boolean }[] = [];
  for (const word of text.split(/(\s+)/)) {
    if (!word) continue;
    if (/^\s+$/.test(word)) {
      if (out.length) out[out.length - 1].space = true;
      continue;
    }
    if (!CJK_CHAR.test(word)) {
      out.push({ s: word, space: false });
      continue;
    }
    let buf = '';
    for (const ch of Array.from(word)) {
      if (CJK_CHAR.test(ch)) {
        if (buf) out.push({ s: buf, space: false });
        buf = '';
        out.push({ s: ch, space: false });
      } else buf += ch;
    }
    if (buf) out.push({ s: buf, space: false });
  }
  return out;
}

/**
 * Paragraph with per-piece font choice, so a Japanese sentence quoting a Coptic
 * witness name sets each part in a font that has its glyphs.
 */
function para(c: Ctx, text: string, size = 10, color: [number, number, number] = INK, gapAfter = 2.2, force?: string) {
  const { doc } = c;
  const lh = pt2mm(size) * 1.5;
  doc.setFontSize(size);
  doc.setTextColor(...color);
  for (const paragraph of text.split('\n')) {
    const ps = pieces(paragraph);
    let x = 0;
    const line: { s: string; f: string; x: number }[] = [];
    const flush = () => {
      ensure(c, lh);
      doc.setTextColor(...color);
      for (const p of line) {
        doc.setFont(p.f, 'normal');
        doc.text(p.s, PAGE.ml + p.x, c.y + pt2mm(size) * 0.82);
      }
      line.length = 0;
      c.y += lh;
      x = 0;
    };
    for (const p of ps) {
      const f = force ?? c.fk.family(p.s);
      doc.setFont(f, 'normal');
      const w = doc.getTextWidth(p.s);
      if (x > 0 && x + w > CW) flush();
      line.push({ s: p.s, f, x });
      x += w + (p.space ? doc.getTextWidth(' ') : 0);
    }
    if (line.length) flush();
  }
  c.y += gapAfter;
}

function heading(c: Ctx, title: string) {
  ensure(c, 36); // keep a heading with the start of its section
  c.y += 4;
  c.sectionNo++;
  setFont(c, c.fk.ui, 'bold', 14, RED);
  const num = `${c.sectionNo}`;
  c.doc.text(num, PAGE.ml, c.y + 5);
  setFont(c, c.fk.ui, 'bold', 14, ACCENT);
  c.doc.text(title, PAGE.ml + 7, c.y + 5);
  c.y += 8;
  c.doc.setDrawColor(...RULE);
  c.doc.setLineWidth(0.25);
  c.doc.line(PAGE.ml, c.y, PAGE.w - PAGE.mr, c.y);
  c.y += 4;
}

function table(c: Ctx, head: string[], body: RowInput[], opts: { widths?: (number | 'auto')[]; numCols?: number[]; fontSize?: number } = {}) {
  const fs = opts.fontSize ?? 8.5;
  autoTable(c.doc, {
    startY: c.y,
    head: [head],
    body,
    theme: 'plain',
    margin: { left: PAGE.ml, right: PAGE.mr, top: PAGE.mt, bottom: PAGE.mb },
    styles: { font: c.fk.ui, fontSize: fs, cellPadding: { top: 1.4, bottom: 1.4, left: 1.6, right: 1.6 }, textColor: INK, lineColor: RULE, lineWidth: { bottom: 0.15 } as never, overflow: 'linebreak', valign: 'top' },
    headStyles: { font: c.fk.ui, fontStyle: 'bold', textColor: INK2, fontSize: fs - 0.5, lineWidth: { bottom: 0.4 } as never, lineColor: INK2 },
    columnStyles: Object.fromEntries((opts.widths ?? []).map((w, i) => [i, { cellWidth: w }])),
    didParseCell: (d: CellHookData) => {
      const raw = Array.isArray(d.cell.text) ? d.cell.text.join(' ') : String(d.cell.text ?? '');
      d.cell.styles.font = c.fk.family(raw);
      if (d.section === 'head') d.cell.styles.fontStyle = 'bold';
      if (opts.numCols?.includes(d.column.index)) d.cell.styles.halign = 'right';
    },
  });
  c.y = ((c.doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? c.y) + 4;
}

// ───────────────────────────────────────── synopsis (rich two-column text) ──

type Style = 'same' | 'ortho' | 'var' | 'only' | 'gap';
interface Word {
  text: string;
  style: Style;
}

function unitWords(units: DiffUnit[], side: 'alpha' | 'beta'): Word[] {
  const out: Word[] = [];
  for (const u of units) {
    const mine = side === 'alpha' ? u.alpha : u.beta;
    if (u.kind === 'same') mine.forEach(w => out.push({ text: w, style: u.orthographic ? 'ortho' : 'same' }));
    else if (u.kind === 'variant') mine.forEach(w => out.push({ text: w, style: 'var' }));
    else if ((u.kind === 'alphaOnly' && side === 'alpha') || (u.kind === 'betaOnly' && side === 'beta')) mine.forEach(w => out.push({ text: w, style: 'only' }));
    else out.push({ text: '⁁', style: 'gap' });
  }
  return out;
}

interface Placed {
  word: Word;
  x: number;
  w: number;
}

function layoutWords(doc: jsPDF, words: Word[], width: number, family: (s: string) => string, size: number): Placed[][] {
  const lines: Placed[][] = [[]];
  let x = 0;
  doc.setFontSize(size);
  words.forEach((word, i) => {
    const text = word.style === 'gap' ? '⁁' : word.text;
    doc.setFont(family(text), 'normal');
    const w = doc.getTextWidth(text);
    const next = words[i + 1];
    const space = next && needsSpace(text, next.style === 'gap' ? '⁁' : next.text) ? doc.getTextWidth(' ') : 0;
    if (x > 0 && x + w > width) {
      lines.push([]);
      x = 0;
    }
    lines[lines.length - 1].push({ word, x, w });
    x += w + space;
  });
  return lines;
}

function drawSynopsis(c: Ctx) {
  const { m, doc } = c;
  const t = m.t;
  const size = 10;
  const lh = pt2mm(size) * 1.55;
  const colW = (CW - 6) / 2;
  // legend
  setFont(c, c.fk.ui, 'normal', 8, INK2);
  const legend: [string, Style][] = [
    [t('leg.same'), 'same'],
    [t('leg.ortho'), 'ortho'],
    [t('leg.variant'), 'var'],
    [`${t('leg.alphaOnly')} / ${t('leg.betaOnly')}`, 'only'],
    [`⁁ ${t('leg.gap')}`, 'gap'],
  ];
  let lx = PAGE.ml;
  ensure(c, 8);
  doc.text(`${t('leg.title')}:`, lx, c.y + 3);
  lx += doc.getTextWidth(`${t('leg.title')}: `) + 1;
  for (const [label, style] of legend) {
    const w = doc.getTextWidth(label);
    if (style === 'var') {
      doc.setFillColor(...VAR_BG);
      doc.rect(lx - 0.6, c.y + 0.2, w + 1.2, 3.8, 'F');
    }
    doc.setTextColor(...(style === 'only' ? ALPHA : INK2));
    if (style === 'gap') {
      // the caret is only in ICoMa Sans; the label may need a CJK font
      const rest = label.slice(2);
      doc.setFont('ICoMaSans', 'normal');
      doc.text('⁁', lx, c.y + 3);
      const cw = doc.getTextWidth('⁁ ');
      doc.setFont(c.fk.family(rest), 'normal');
      doc.text(rest, lx + cw, c.y + 3);
      lx += cw + doc.getTextWidth(rest) + 5;
      doc.setFont(c.fk.ui, 'normal');
      continue;
    }
    doc.text(label, lx, c.y + 3);
    if (style === 'ortho') {
      doc.setDrawColor(...INK3);
      doc.setLineDashPattern([0.4, 0.5], 0);
      doc.line(lx, c.y + 3.8, lx + w, c.y + 3.8);
      doc.setLineDashPattern([], 0);
    }
    lx += w + 5;
    if (lx > PAGE.w - PAGE.mr - 30) {
      lx = PAGE.ml;
      c.y += 4.5;
    }
  }
  c.y += 8;

  for (const s of m.synopsis) {
    const la = layoutWords(doc, unitWords(s.units, 'alpha'), colW - 4, c.fk.family, size);
    const lb = layoutWords(doc, unitWords(s.units, 'beta'), colW - 4, c.fk.family, size);
    const rows = Math.max(la.length, lb.length);
    ensure(c, Math.min(14 + rows * lh, 60));
    // header band
    doc.setFillColor(247, 248, 250);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.2);
    doc.rect(PAGE.ml, c.y, CW, 6, 'FD');
    setFont(c, c.fk.ui, 'bold', 8, ACCENT);
    const head = `${t('lbl.passage')} ${s.n}`;
    doc.text(head, PAGE.ml + 2, c.y + 4.1);
    setFont(c, c.fk.ui, 'normal', 8, INK2);
    doc.text(
      `α ${m.citeA(s.passage.sStart, s.passage.sEnd)}   β ${m.citeB(s.passage.tStart, s.passage.tEnd)}   ${t('lbl.sim')} ${s.passage.maxSim.toFixed(1)} %   ${t('lbl.agreement')} ${m.fmtPct(s.agreement, 0)}${s.passage.bits !== undefined ? `   ${Math.round(s.passage.bits)} bits` : ''}${s.passage.formulaic ? `   ${t('lbl.formulaic')}` : ''}`,
      PAGE.ml + 4 + doc.getTextWidth(head) + 2,
      c.y + 4.1
    );
    c.y += 7.5;
    // witness labels
    setFont(c, c.fk.family(m.witnessA), 'bold', 7.5, ALPHA);
    doc.text(`α · ${m.witnessA}`.slice(0, 80), PAGE.ml + 2, c.y + 2.5);
    setFont(c, c.fk.family(m.witnessB), 'bold', 7.5, BETA);
    doc.text(`β · ${m.witnessB}`.slice(0, 80), PAGE.ml + colW + 8, c.y + 2.5);
    c.y += 4.5;
    const top = c.y;
    for (let r = 0; r < rows; r++) {
      if (c.y + lh > PAGE.h - PAGE.mb) {
        doc.addPage();
        c.y = PAGE.mt;
      }
      for (const [lines, x0, sideColor] of [
        [la, PAGE.ml + 2, ALPHA],
        [lb, PAGE.ml + colW + 8, BETA],
      ] as const) {
        const line = lines[r];
        if (!line) continue;
        for (const p of line) {
          const text = p.word.style === 'gap' ? '⁁' : p.word.text;
          const x = x0 + p.x;
          const base = c.y + pt2mm(size) * 0.82;
          if (p.word.style === 'var') {
            doc.setFillColor(...VAR_BG);
            doc.rect(x - 0.4, c.y + 0.3, p.w + 0.8, lh - 0.6, 'F');
          }
          doc.setFont(c.fk.family(text), 'normal');
          doc.setFontSize(p.word.style === 'gap' ? size - 2 : size);
          doc.setTextColor(...(p.word.style === 'only' ? sideColor : p.word.style === 'gap' ? INK3 : INK));
          doc.text(text, x, p.word.style === 'gap' ? base - 1.2 : base);
          if (p.word.style === 'only') {
            doc.setDrawColor(...sideColor);
            doc.setLineWidth(0.45);
            doc.line(x, base + 0.9, x + p.w, base + 0.9);
          } else if (p.word.style === 'ortho') {
            doc.setDrawColor(...INK3);
            doc.setLineWidth(0.25);
            doc.setLineDashPattern([0.4, 0.5], 0);
            doc.line(x, base + 0.9, x + p.w, base + 0.9);
            doc.setLineDashPattern([], 0);
          }
        }
      }
      c.y += lh;
    }
    // column divider (on the last page of the passage)
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.2);
    if (c.y > top) doc.line(PAGE.ml + colW + 4, Math.max(top, PAGE.mt), PAGE.ml + colW + 4, c.y);
    doc.line(PAGE.ml, c.y + 1, PAGE.w - PAGE.mr, c.y + 1);
    c.y += 5;
  }
}

// ───────────────────────────────────────────────────────────── report ──

export async function buildPdfReport(m: ReportModel, onStatus?: (s: string) => void): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `${m.title} — ${m.subtitle}`, subject: 'ICoMa collation report', creator: `ICoMa ${m.version}`, author: 'ICoMa' });
  const fk = await installFonts(doc, m, onStatus);
  const c: Ctx = { doc, y: PAGE.mt, fk, m, sectionNo: 0 };
  const t = m.t;
  const { order, unique, formulae, passages } = m.insights;
  const { tokensA, tokensB } = m.result;
  onStatus?.('layout');

  // Title block
  setFont(c, 'ICoMaSans', 'bold', 7.5, INK3);
  doc.text('ICOMA · INTERTEXTUALITY COLLATION MACHINE', PAGE.ml, c.y + 3);
  c.y += 8;
  setFont(c, fk.ui, 'bold', 22, ACCENT);
  doc.text(m.title, PAGE.ml, c.y + 7);
  c.y += 11;
  para(c, m.subtitle, 13, INK2, 1);
  para(c, t('rep.generated', { date: m.dateText, version: m.version }), 8.5, INK3, 2);
  doc.setDrawColor(...RED);
  doc.setLineWidth(0.8);
  doc.line(PAGE.ml, c.y, PAGE.w - PAGE.mr, c.y);
  c.y += 6;

  if (m.complexScripts.length) {
    doc.setFillColor(255, 248, 230);
    const note = t('note.shaping', { scripts: m.complexScripts.join(', ') });
    setFont(c, fk.ui, 'normal', 8.5, [146, 64, 14]);
    const lines = doc.splitTextToSize(note, CW - 6) as string[];
    const h = lines.length * pt2mm(8.5) * 1.45 + 4;
    doc.rect(PAGE.ml, c.y, CW, h, 'F');
    doc.text(lines, PAGE.ml + 3, c.y + 4.2, { lineHeightFactor: 1.45 });
    c.y += h + 4;
  }

  heading(c, t('sec.summary'));
  m.summary.forEach(p => para(c, p, 10.5, INK, 2.4));

  heading(c, t('sec.settings'));
  table(
    c,
    [t('lbl.witness'), t('lbl.name'), t('lbl.tokens'), t('lbl.chars')],
    m.witnessRows.map(w => [w.tag, w.name, m.fmtInt(w.tokens), m.fmtInt(w.chars)]),
    { widths: [18, 'auto', 26, 26], numCols: [2, 3], fontSize: 9 }
  );
  table(c, [t('lbl.metric'), t('lbl.value')], m.settings.map(r => [r.label, r.value]), { widths: [70, 'auto'], fontSize: 9 });

  heading(c, t('sec.stats'));
  const half = Math.ceil(m.stats.length / 2);
  table(
    c,
    [t('lbl.metric'), t('lbl.value'), t('lbl.metric'), t('lbl.value')],
    m.stats.slice(0, half).map((r, i) => [r.label, r.value, m.stats[half + i]?.label ?? '', m.stats[half + i]?.value ?? '']),
    { widths: [52, 34, 52, 'auto'], numCols: [1, 3], fontSize: 9 }
  );

  heading(c, t('sec.synopsis'));
  para(c, t('note.synopsis', { n: m.fmtInt(m.synopsis.length), total: m.fmtInt(passages.length) }), 8.5, INK3, 2);
  if (m.synopsis.length) drawSynopsis(c);
  else para(c, t('note.none'), 10, INK2, 2);

  heading(c, t('sec.index'));
  para(c, t('note.index'), 8.5, INK3, 2);
  const idx = m.indexLocorum.slice(0, m.limits.index);
  if (m.indexLocorum.length > idx.length) para(c, t('note.indexFirst', { n: idx.length, m: m.fmtInt(m.indexLocorum.length) }), 8.5, INK3, 1.5);
  if (idx.length) table(c, [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), t('lbl.text')], indexRows(idx), { widths: [26, 48, 19, 'auto'], numCols: [2] });
  else para(c, t('note.none'), 10, INK2, 2);

  heading(c, t('sec.transpositions'));
  const trans = order.displaced.slice(0, m.limits.transpositions);
  if (order.displaced.length > trans.length) para(c, t('note.truncatedList', { n: trans.length, m: m.fmtInt(order.displaced.length) }), 8.5, INK3, 1.5);
  if (trans.length)
    table(
      c,
      [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.drift'), t('lbl.sim'), t('lbl.text')],
      trans.map(d => [
        m.citeA(d.passage.sStart, d.passage.sEnd),
        m.citeB(d.passage.tStart, d.passage.tEnd),
        driftText(m, d.drift),
        d.passage.maxSim.toFixed(1),
        tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 30),
      ]),
      { widths: [20, 20, 30, 19, 'auto'], numCols: [3] }
    );
  else para(c, t('note.none'), 10, INK2, 2);

  heading(c, t('sec.unique'));
  for (const [tag, name, spans, tokens, cite] of [
    ['α', m.witnessA, unique.spansA, tokensA, m.citeA],
    ['β', m.witnessB, unique.spansB, tokensB, m.citeB],
  ] as const) {
    ensure(c, 14);
    setFont(c, fk.family(name) !== 'ICoMaSans' ? fk.family(name) : fk.ui, 'bold', 10.5, ACCENT);
    doc.text(`${tag} · ${name}`, PAGE.ml, c.y + 4);
    c.y += 6.5;
    if (spans.length)
      table(
        c,
        [t('lbl.where'), t('lbl.length'), t('lbl.text')],
        spans.slice(0, m.limits.unique).map(s => [cite(s.start, s.end), m.fmtInt(s.end - s.start), tokenText(tokens, s.start, s.end, 40)]),
        { widths: [22, 16, 'auto'], numCols: [1] }
      );
    else para(c, t('note.none'), 10, INK2, 2);
  }

  heading(c, t('sec.formulae'));
  if (formulae.length)
    table(
      c,
      [t('lbl.phrase'), t('lbl.length'), t('lbl.occA'), t('lbl.occB'), t('lbl.where')],
      formulae.slice(0, m.limits.formulae).map(f => [
        f.text,
        String(f.length),
        String(f.occurrencesA),
        String(f.occurrencesB),
        `α ${m.sitesA(f.sitesA, 4)}; β ${m.sitesB(f.sitesB, 4)}`,
      ]),
      { widths: ['auto', 14, 12, 12, 48], numCols: [1, 2, 3] }
    );
  else para(c, t('note.none'), 10, INK2, 2);

  heading(c, t('sec.matches'));
  para(c, t('note.matches', { n: m.fmtInt(m.topMatches.length), m: m.fmtInt(m.matches.length) }), 8.5, INK3, 1.5);
  table(
    c,
    [t('lbl.rank'), t('lbl.sim'), t('lbl.alphaPos'), t('lbl.betaPos'), 'α', 'β', ...(m.reviewed ? [t('lbl.verdict')] : [])],
    m.topMatches.map((x, i) => {
      const at = m.matchPlace(x);
      return [String(i + 1), x.similarity.toFixed(1), at.a, at.b, x.sourcePhrase, x.targetPhrase, ...(m.reviewed ? [m.verdictText(x)] : [])];
    }),
    { widths: m.reviewed ? [8, 18, 18, 18, 'auto', 'auto', 28] : [9, 18, 18, 18, 'auto', 'auto'], numCols: [0, 1], fontSize: 8 }
  );

  if (m.reviewedMatches.length) {
    heading(c, t('sec.reviewed'));
    para(c, t('note.reviewed'), 8.5, INK3, 1.5);
    const rev = m.reviewedMatches.slice(0, m.limits.reviewed);
    if (m.reviewedMatches.length > rev.length) para(c, t('note.reviewedFirst', { n: rev.length, m: m.fmtInt(m.reviewedMatches.length) }), 8.5, INK3, 1.5);
    table(
      c,
      [t('lbl.verdict'), t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), 'α', 'β'],
      rev.map(x => {
        const at = m.matchPlace(x);
        return [m.verdictText(x), at.a, at.b, x.similarity.toFixed(1), x.sourcePhrase, x.targetPhrase];
      }),
      { widths: [30, 18, 18, 19, 'auto', 'auto'], numCols: [3], fontSize: 8 }
    );
  }

  heading(c, t('sec.figures'));
  if (m.figures.length) {
    m.figures.forEach((f, i) => {
      const w = CW;
      const h = Math.min((w * f.height) / f.width, PAGE.h - PAGE.mt - PAGE.mb - 14);
      const ww = (h * f.width) / f.height;
      ensure(c, h + 12);
      try {
        doc.addImage(f.png, 'PNG', PAGE.ml + (CW - ww) / 2, c.y, ww, h, undefined, 'FAST');
      } catch {
        /* skip a figure that cannot be embedded */
      }
      c.y += h + 2;
      const cap = t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : t(`fig.${f.slug}`);
      para(c, `${t('lbl.figure')} ${i + 1}. ${cap}`, 9, INK2, 5);
    });
  } else para(c, t('note.figuresMissing'), 9, INK3, 2);

  const ai = m.ai.filter(r => !r.error);
  if (ai.length) {
    heading(c, t('sec.ai'));
    for (const r of ai) {
      ensure(c, 12);
      setFont(c, 'ICoMaSans', 'bold', 10.5, ACCENT);
      doc.text(`${r.provider} · ${r.model}`, PAGE.ml, c.y + 4);
      c.y += 6.5;
      if (r.summary) para(c, r.summary, 9.5);
      if (r.overallAssessment) para(c, `${t('lbl.overall')}: ${r.overallAssessment}`, 9.5);
      if (r.matches?.length)
        table(
          c,
          [t('lbl.category'), 'α', 'β', t('lbl.confidence'), t('lbl.explanation')],
          r.matches.map(x => [aiCategory(x.category), x.sourcePassage ?? '', x.targetPassage ?? '', String(x.confidence ?? ''), (x.explanation ?? '') + (x.possibleSource ? ` (${t('lbl.possibleSource')}: ${x.possibleSource})` : '')]),
          { widths: [24, 36, 36, 14, 'auto'], numCols: [3], fontSize: 8 }
        );
    }
  }

  heading(c, t('sec.method'));
  m.method.forEach(p => para(c, p, 9.5, INK, 2.2));

  heading(c, t('sec.cite'));
  para(c, t('cite.lead'), 9.5, INK, 2);
  para(c, m.citation.text, 9.5, INK, 3, 'ICoMaSans');
  para(c, m.citation.bibtex, 8, INK2, 2, 'ICoMaSans');

  if (fk.failed.length) para(c, `Fonts not available offline: ${fk.failed.join(', ')}`, 7.5, INK3, 1, 'ICoMaSans');

  // Running footer with page numbers
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont(fk.ui, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...INK3);
    doc.text(`ICoMa ${m.version} · ${m.title}`, PAGE.ml, PAGE.h - 9);
    doc.text(`${i} / ${n}`, PAGE.w - PAGE.mr, PAGE.h - 9, { align: 'right' });
  }
  return doc.output('blob');
}
