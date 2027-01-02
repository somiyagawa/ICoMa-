/**
 * One entry point for every export: builds the requested file(s) from the report
 * model and returns a named Blob. ZIP formats (figures, LaTeX, research package)
 * are assembled with fflate.
 */
import { apparatusHeader, apparatusText } from './apparatus';
import { strToU8, zip, zipSync, type Zippable } from 'fflate';
import type { DiffUnit } from './textDiff';
import { dataUrlToBytes } from './figureCapture';
import { ICOMA_REPO, ICOMA_URL, type ReportModel } from './reportModel';
import { buildHtmlReport } from './reportHtml';
import { buildMarkdownReport } from './reportMarkdown';
import { buildLatexReport, figureFile } from './reportLatex';
import { alignmentCSV, buildJSON, buildWorkbook, hasPaths, indexCSV, matchesCSV, passagesCSV, variantsCSV } from './dataExports';
import { buildTEI } from './tei';

export type ExportFormat =
  | 'pdf'
  | 'docx'
  | 'html'
  | 'md'
  | 'latex'
  | 'xlsx'
  | 'csv-matches'
  | 'csv-passages'
  | 'csv-variants'
  | 'csv-index'
  | 'csv-alignment'
  | 'json'
  | 'tei'
  | 'figures'
  | 'package';

export interface ExportContext {
  model: ReportModel;
  diffs: Map<number, DiffUnit[]>;
  stem: string;
  onStatus?: (s: string) => void;
}

export interface ExportFile {
  name: string;
  blob: Blob;
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  html: 'text/html;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  tex: 'application/x-tex;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
  xml: 'application/xml;charset=utf-8',
  zip: 'application/zip',
};

const textBlob = (s: string, mime: string) => new Blob([s], { type: mime });
const bytesBlob = (b: Uint8Array, mime: string) => new Blob([b as BlobPart], { type: mime });

function figureFiles(m: ReportModel, prefix = ''): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  m.figures.forEach((f, i) => {
    files[prefix + figureFile(i, f.slug, 'svg')] = strToU8(f.svg);
    files[prefix + figureFile(i, f.slug, 'png')] = dataUrlToBytes(f.png);
  });
  return files;
}

function figuresTex(m: ReportModel): string {
  return (
    m.figures
      .map((f, i) => {
        const cap = m.t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : m.t(`fig.${f.slug}`);
        return `\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=\\textwidth]{${figureFile(i, f.slug, 'png')}}\n  \\caption{${cap.replace(/([&%$#_{}])/g, '\\$1')}}\n  \\label{fig:${f.slug}}\n\\end{figure}`;
      })
      .join('\n\n') + '\n'
  );
}

function figuresReadme(m: ReportModel): string {
  return [
    `ICoMa ${m.version} — ${m.title}: ${m.subtitle}`,
    '',
    'Each figure is given as SVG (vector; for editing and print) and PNG (2× raster; for slides and Word).',
    'figures.tex contains ready-made LaTeX figure environments.',
    '',
    ...m.figures.map((f, i) => `${String(i + 1).padStart(2, '0')}  ${m.t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : m.t(`fig.${f.slug}`)}  (${f.width} × ${f.height} px)`),
    '',
    m.citation.text,
    '',
  ].join('\n');
}

function packageReadme(m: ReportModel, files: string[]): string {
  const desc: Record<string, string> = {
    'README.md': 'this file',
    'CITATION.cff': 'citation metadata for the software (GitHub, Zenodo, reference managers)',
    'settings.json': 'witness names, settings and engine information — everything needed to repeat the collation',
    'texts/alpha.txt': 'witness α exactly as collated',
    'texts/beta.txt': 'witness β exactly as collated',
    'report/report.html': 'full report; opens in any browser and prints to PDF with every script shaped correctly',
    'report/report.pdf': 'full report as PDF',
    'report/report.docx': 'full report for Microsoft Word / LibreOffice',
    'report/report.md': 'report in Markdown',
    'latex/report.tex': 'report as LaTeX source (XeLaTeX or LuaLaTeX); figures in latex/figures/',
    'data/collation.xlsx': 'Excel workbook: summary, matches, passages, index locorum (by α and by β), variants, transpositions, unique material, formulae',
    'data/matches.csv': 'every match (UTF-8 with BOM; 1-based token positions)',
    'data/passages.csv': 'parallel passages with agreement, order and drift',
    'data/variants.csv': 'variant list: every reading that differs inside a passage, by token numbers and, where a witness has references, by its verse, section or line (alpha_ref, beta_ref)',
    'data/word-alignment.csv': 'word alignment (SIA): every step of every match — the word of α, the word of β, and whether they are the same, similar, different, alone, or divided differently',
    'data/index-locorum.csv': 'index locorum: the passages by their place in α (line or label), with the corresponding places in β',
    'data/index-locorum-by-beta.csv': 'the same index arranged by the places in β',
    'data/apparatus.txt': 'negative critical apparatus (base text α) as plain text, keyed to α’s references (verse, section or line; a raised numeral marks a word repeated in its place) or, where α has no line breaks, to α word numbers',
    'data/result.json': 'complete machine-readable result',
    'tei/collation.tei.xml': 'TEI P5: both witnesses (<w xml:id>), critical apparatus (parallel segmentation) and stand-off alignment links',
    'figures/': 'all figures as SVG and PNG',
  };
  const lines = [
    `# ${m.t('readme.title')}`,
    '',
    `**${m.subtitle}** — ${m.t('rep.generated', { date: m.dateText, version: m.version })}`,
    '',
    m.t('readme.lead'),
    '',
    m.summary.map(s => `> ${s}`).join('\n>\n'),
    '',
    '## Files',
    '',
    '| File | Contents |',
    '| --- | --- |',
    ...Object.entries(desc)
      .filter(([k]) => files.some(f => f === k || f.startsWith(k)))
      .map(([k, v]) => `| \`${k}\` | ${v} |`),
    '',
    'Token positions are 1-based throughout; ranges include both ends.',
    '',
    '## Citation',
    '',
    m.citation.text,
    '',
    '```bibtex',
    m.citation.bibtex,
    '```',
    '',
    `ICoMa: ${ICOMA_URL} · source: ${ICOMA_REPO}`,
    '',
  ];
  return lines.join('\n');
}

export async function produce(format: ExportFormat, ctx: ExportContext): Promise<ExportFile> {
  const { model: m, diffs, stem } = ctx;
  const status = ctx.onStatus ?? (() => {});
  const tei = () =>
    buildTEI({
      witnessA: m.witnessA,
      witnessB: m.witnessB,
      tokensA: m.result.tokensA,
      tokensB: m.result.tokensB,
      passages: m.insights.passages,
      config: m.config,
      scopeNote: m.scopeNote,
      generated: m.generated,
      diffs,
      openingsA: m.refA?.openings,
      openingsB: m.refB?.openings,
    });

  switch (format) {
    case 'pdf': {
      const { buildPdfReport } = await import('./reportPdf');
      return { name: `${stem}-report.pdf`, blob: await buildPdfReport(m, status) };
    }
    case 'docx': {
      const { buildDocxReport } = await import('./reportDocx');
      return { name: `${stem}-report.docx`, blob: await buildDocxReport(m) };
    }
    case 'html':
      return { name: `${stem}-report.html`, blob: textBlob(buildHtmlReport(m), MIME.html) };
    case 'md':
      return { name: `${stem}-report.md`, blob: textBlob(buildMarkdownReport(m), MIME.md) };
    case 'latex': {
      const files: Record<string, Uint8Array> = {
        'report.tex': strToU8(buildLatexReport(m)),
        'README.txt': strToU8(`Compile twice with XeLaTeX (or LuaLaTeX):\n\n  xelatex report.tex\n  xelatex report.tex\n\nFigures are in figures/. ${m.citation.text}\n`),
      };
      m.figures.forEach((f, i) => (files[figureFile(i, f.slug, 'png')] = dataUrlToBytes(f.png)));
      return { name: `${stem}-latex.zip`, blob: bytesBlob(await packZip(files), MIME.zip) };
    }
    case 'xlsx':
      return { name: `${stem}.xlsx`, blob: bytesBlob(buildWorkbook(m, diffs), MIME.xlsx) };
    case 'csv-matches':
      return { name: `${stem}-matches.csv`, blob: textBlob(matchesCSV(m), MIME.csv) };
    case 'csv-passages':
      return { name: `${stem}-passages.csv`, blob: textBlob(passagesCSV(m, diffs), MIME.csv) };
    case 'csv-variants':
      return { name: `${stem}-variants.csv`, blob: textBlob(variantsCSV(m, diffs), MIME.csv) };
    case 'csv-index':
      return { name: `${stem}-index-locorum.csv`, blob: textBlob(indexCSV(m, 'alpha'), MIME.csv) };
    case 'csv-alignment':
      return { name: `${stem}-word-alignment.csv`, blob: textBlob(alignmentCSV(m), MIME.csv) };
    case 'json':
      return { name: `${stem}.json`, blob: textBlob(buildJSON(m, diffs), MIME.json) };
    case 'tei':
      return { name: `${stem}.tei.xml`, blob: textBlob(tei(), MIME.xml) };
    case 'figures': {
      const files = figureFiles(m);
      files['figures.tex'] = strToU8(figuresTex(m));
      files['README.txt'] = strToU8(figuresReadme(m));
      return { name: `${stem}-figures.zip`, blob: bytesBlob(await packZip(files), MIME.zip) };
    }
    case 'package': {
      const root = `${stem}/`;
      const files: Record<string, Uint8Array> = {};
      const put = (path: string, data: Uint8Array) => (files[root + path] = data);
      status('texts');
      put('texts/alpha.txt', strToU8(m.textA));
      put('texts/beta.txt', strToU8(m.textB));
      put(
        'settings.json',
        strToU8(
          JSON.stringify(
            {
              icoma: m.version,
              generated: m.generated.toISOString(),
              // `unnamed`: the reader gave no name, `name` is the default (“Witness α”) in the report's language
              witnesses: {
                alpha: { name: m.witnessA, file: 'texts/alpha.txt', ...(m.witnessNamed && !m.witnessNamed.a ? { unnamed: true } : {}) },
                beta: { name: m.witnessB, file: 'texts/beta.txt', ...(m.witnessNamed && !m.witnessNamed.b ? { unnamed: true } : {}) },
              },
              config: m.config,
              engine: m.result.stats.engine ?? null,
              scope: m.scopeNote ?? 'all matches',
            },
            null,
            2
          )
        )
      );
      put('CITATION.cff', strToU8(m.citation.cff));
      if (m.reviews && Object.keys(m.reviews).length) {
        // the review of every match (not only those in scope), so that re-opening the package restores it
        // `labels: excluded` — the positions count tokens without the line-initial reference labels
        const labelFree = !!m.result.stats.engine?.labels;
        // `marks: excluded` (3.14.12) — nor the paragraph marks ○ at the start or end of lines
        const markFree = !!m.result.stats.engine?.marks;
        put(
          'review.json',
          strToU8(
            JSON.stringify(
              {
                format: 'icoma-review',
                version: 1,
                key: `alphaStart+alphaLength:betaStart+betaLength (0-based tokens${labelFree ? '; the reference labels at the start of lines are not tokens' : ''}${
                  markFree ? '; the paragraph marks ○ at the start or end of lines are not tokens' : ''
                })`,
                ...(labelFree ? { labels: 'excluded' } : {}),
                ...(markFree ? { marks: 'excluded' } : {}),
                reviews: m.reviews,
              },
              null,
              1
            )
          )
        );
      }
      status('report');
      put('report/report.html', strToU8(buildHtmlReport(m)));
      put('report/report.md', strToU8(buildMarkdownReport(m, { figurePath: '../figures/' })));
      try {
        status('PDF');
        const { buildPdfReport } = await import('./reportPdf');
        put('report/report.pdf', new Uint8Array(await (await buildPdfReport(m, status)).arrayBuffer()));
      } catch (e) {
        console.warn('[ICoMa] PDF skipped in package', e);
      }
      try {
        status('Word');
        const { buildDocxReport } = await import('./reportDocx');
        put('report/report.docx', new Uint8Array(await (await buildDocxReport(m)).arrayBuffer()));
      } catch (e) {
        console.warn('[ICoMa] DOCX skipped in package', e);
      }
      put('latex/report.tex', strToU8(buildLatexReport(m)));
      m.figures.forEach((f, i) => put(`latex/${figureFile(i, f.slug, 'png')}`, dataUrlToBytes(f.png)));
      status('data');
      put('data/collation.xlsx', buildWorkbook(m, diffs));
      put('data/matches.csv', strToU8(matchesCSV(m)));
      put('data/passages.csv', strToU8(passagesCSV(m, diffs)));
      put('data/variants.csv', strToU8(variantsCSV(m, diffs)));
      if (hasPaths(m)) put('data/word-alignment.csv', strToU8(alignmentCSV(m)));
      put('data/index-locorum.csv', strToU8(indexCSV(m, 'alpha')));
      put('data/index-locorum-by-beta.csv', strToU8(indexCSV(m, 'beta')));
      put(
        'data/apparatus.txt',
        strToU8(
          apparatusText({
            passages: m.insights.passages,
            diffs,
            tokensA: m.result.tokensA,
            refA: m.refA,
            refB: m.refB,
            header: apparatusHeader(k => m.t(k), m.witnessA, m.witnessB, `ICoMa ${m.version} · ${m.dateText}`, !!m.refA),
          })
        )
      );
      put('data/result.json', strToU8(buildJSON(m, diffs)));
      put('tei/collation.tei.xml', strToU8(tei()));
      Object.entries(figureFiles(m)).forEach(([k, v]) => put(k, v));
      if (m.figures.length) put('figures/figures.tex', strToU8(figuresTex(m).replace(/\{figures\//g, '{')));
      const names = Object.keys(files).map(k => k.slice(root.length));
      put('README.md', strToU8(packageReadme(m, names)));
      status('zip');
      return { name: `${stem}-package.zip`, blob: bytesBlob(await packZip(files), MIME.zip) };
    }
  }
}

/** Entries that are already compressed are stored, not deflated again. */
const STORED = /\.(png|jpe?g|webp|pdf|docx|xlsx|zip|gz)$/i;

/**
 * Builds a zip off the main thread where the browser allows it (fflate's async
 * zip deflates large entries in workers) and falls back to the synchronous
 * builder otherwise. Already-compressed entries are stored as they are.
 */
export function packZip(files: Record<string, Uint8Array>): Promise<Uint8Array> {
  const z: Zippable = {};
  for (const [name, data] of Object.entries(files)) z[name] = STORED.test(name) ? [data, { level: 0 }] : data;
  return new Promise(resolve => {
    try {
      zip(z, { level: 6 }, (err, data) => resolve(err ? zipSync(z, { level: 6 }) : data));
    } catch {
      resolve(zipSync(z, { level: 6 }));
    }
  });
}

export function saveBlob(file: ExportFile) {
  const url = URL.createObjectURL(file.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
