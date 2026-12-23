/**
 * Self-contained HTML report: one file, readable in any browser, printable to PDF
 * with every script shaped correctly by the browser (Coptic, Syriac, Devanagari,
 * CJK, RTL). Figures are inlined as vector SVG.
 */
import { joinWords, needsSpace, type DiffUnit } from './textDiff';
import { aiCategory, driftText, tokenText, type ReportModel } from './reportModel';
import { parallelsText } from '../locorum';
import { VERDICT_STYLE } from '../review';
import type { Match } from '../../types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Inline an SVG document, prefixing its ids so several figures can share one page. */
export function inlineSvg(svg: string, prefix: string): string {
  let s = svg.replace(/^<\?xml[^>]*>\s*/, '');
  const ids = new Set<string>();
  s.replace(/\sid="([^"]+)"/g, (_, id) => {
    ids.add(id);
    return '';
  });
  if (ids.size) {
    s = s.replace(/\sid="([^"]+)"/g, (_, id) => ` id="${prefix}-${id}"`);
    s = s.replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${prefix}-${id})` : m));
    s = s.replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? `href="#${prefix}-${id}"` : m));
  }
  return s.replace(/<svg\b/, '<svg class="fig-svg" role="img"');
}

function unitsHtml(units: DiffUnit[], side: 'alpha' | 'beta'): string {
  let out = '';
  let last = '';
  const push = (html: string, firstWord: string, lastWord: string) => {
    out += (out && needsSpace(last, firstWord) ? ' ' : '') + html;
    last = lastWord;
  };
  for (const u of units) {
    const mine = side === 'alpha' ? u.alpha : u.beta;
    const other = side === 'alpha' ? u.beta : u.alpha;
    const text = joinWords(mine);
    const first = mine[0] ?? '',
      end = mine[mine.length - 1] ?? '';
    if (u.kind === 'same') push(u.orthographic ? `<span class="ortho" title="${esc(joinWords(other))}">${esc(text)}</span>` : esc(text), first, end);
    else if (u.kind === 'variant') push(`<span class="var" title="${esc(joinWords(other))}">${esc(text)}</span>`, first, end);
    else if ((u.kind === 'alphaOnly' && side === 'alpha') || (u.kind === 'betaOnly' && side === 'beta')) push(`<span class="only-${side === 'alpha' ? 'a' : 'b'}">${esc(text)}</span>`, first, end);
    else push(`<span class="gap" title="${esc(joinWords(other))}">⁁</span>`, '⁁', '⁁');
  }
  return out;
}

/** Header cells starting with '#' are numeric columns (right-aligned, tabular figures). */
const table = (head: string[], rows: string[][], cls = '') => {
  const num = head.map(h => h.startsWith('#') && h.length > 1);
  const hd = head.map((h, i) => (num[i] ? `<th class="num">${h.slice(1)}</th>` : `<th>${h}</th>`)).join('');
  return `<table class="${cls}"><thead><tr>${hd}</tr></thead><tbody>${rows
    .map(r => `<tr>${r.map((c, i) => (num[i] ? `<td class="num">${c}</td>` : `<td>${c}</td>`)).join('')}</tr>`)
    .join('')}</tbody></table>`;
};

const CSS = `
:root{--ink:#1f2933;--ink2:#52606d;--ink3:#7b8794;--rule:#d9dee4;--paper:#fdfcfa;--accent:#2c3e50;--red:#c9302c;--a:#2563eb;--b:#b45309;--teal:#0f766e}
*{box-sizing:border-box}
html{background:#eef0f2}
body{margin:0;font:15px/1.6 'EB Garamond','Noto Serif','Noto Sans Coptic','Noto Sans JP','Noto Sans SC','Noto Sans KR','Noto Sans Syriac','Noto Sans Hebrew','Noto Sans Arabic','Noto Sans Devanagari','Noto Sans Ethiopic',serif;color:var(--ink)}
.page{max-width:980px;margin:24px auto;background:var(--paper);padding:56px 64px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
header.top{border-bottom:3px solid var(--red);padding-bottom:18px;margin-bottom:28px}
.kicker{font:600 11px/1 Inter,'Noto Sans',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--ink3)}
h1{font-size:34px;line-height:1.15;margin:10px 0 4px;color:var(--accent)}
.subtitle{font-size:20px;color:var(--ink2)}
.meta{font:12px/1.5 Inter,'Noto Sans',sans-serif;color:var(--ink3);margin-top:8px}
h2{font-size:22px;color:var(--accent);margin:40px 0 12px;padding-bottom:4px;border-bottom:1px solid var(--rule)}
h2 .num{color:var(--red);margin-right:.4em}
h3{font-size:16px;margin:22px 0 8px;color:var(--accent)}
p{margin:0 0 10px}
.toc{columns:2;font-size:14px;margin:0;padding-left:1.2em}
.toc a{color:var(--accent);text-decoration:none}
table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:13.5px}
th{font:600 11.5px/1.3 Inter,'Noto Sans',sans-serif;letter-spacing:.02em;color:var(--ink2);text-align:left;border-bottom:1.5px solid var(--ink2);padding:6px 8px}
td{border-bottom:1px solid var(--rule);padding:6px 8px;vertical-align:top}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.kv td:first-child{color:var(--ink2);width:42%}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin:6px 0 16px}
.tile{border:1px solid var(--rule);background:#fff;border-radius:6px;padding:10px 12px}
.tile .l{font:600 11px/1.3 Inter,'Noto Sans',sans-serif;letter-spacing:.02em;color:var(--ink3)}
.tile .v{font-size:22px;font-weight:700;color:var(--accent);margin-top:2px;font-variant-numeric:tabular-nums}
.summary p{font-size:16.5px}
.txt{unicode-bidi:plaintext}
.legend{display:flex;flex-wrap:wrap;gap:14px;font:12px Inter,'Noto Sans',sans-serif;color:var(--ink2);margin:4px 0 12px}
.legend span.s{padding:0 4px}
.pass{border:1px solid var(--rule);border-radius:6px;margin:0 0 12px;background:#fff;break-inside:avoid}
.pass header{font:12px/1.4 Inter,'Noto Sans',sans-serif;color:var(--ink2);padding:6px 10px;border-bottom:1px solid var(--rule);background:#f7f8fa;display:flex;gap:14px;flex-wrap:wrap}
.pass header b{color:var(--accent)}
.cols{display:grid;grid-template-columns:1fr 1fr}
.col{padding:8px 12px;font-size:16px;line-height:1.7;unicode-bidi:plaintext}
.col.a{border-right:1px solid var(--rule)}
.col .who{display:block;font:600 11px/1.4 Inter,'Noto Sans',sans-serif;letter-spacing:.02em;margin-bottom:2px}
.col.a .who{color:var(--a)}.col.b .who{color:var(--b)}
.var{background:#fdecc8;border-radius:2px;padding:0 1px}
.ortho{border-bottom:1.5px dotted var(--ink3)}
.only-a{color:var(--a);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.only-b{color:var(--b);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.gap{color:var(--ink3);font-size:.85em;vertical-align:super}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:baseline}
.note{font-size:13px;color:var(--ink2);font-style:italic}
.verdict{display:inline-block;white-space:nowrap;font:600 12px Inter,'Noto Sans',sans-serif;border-radius:4px;padding:1px 6px;border:1px solid}
.v-yes{color:#166534;background:#dcfce7;border-color:#86efac}.v-maybe{color:#92400e;background:#fef3c7;border-color:#fcd34d}.v-no{color:#991b1b;background:#fee2e2;border-color:#fca5a5}
.rnote{display:block;font-size:13px;color:var(--ink2);margin-top:3px}
figure{margin:18px 0 26px;break-inside:avoid}
figure .fig-svg{width:100%;height:auto;border:1px solid var(--rule);border-radius:4px;background:#fff}
figcaption{font-size:14px;color:var(--ink2);margin-top:6px}
figcaption b{color:var(--accent)}
pre{background:#f3f4f6;border:1px solid var(--rule);border-radius:4px;padding:10px 12px;font:12px/1.5 'IBM Plex Mono',ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.ai{border-left:3px solid var(--teal);padding-left:12px;margin:12px 0}
.toolbar{position:fixed;top:12px;right:12px;display:flex;gap:6px}
.toolbar button{font:600 12px Inter,'Noto Sans',sans-serif;border:1px solid var(--rule);background:#fff;border-radius:6px;padding:7px 12px;cursor:pointer;color:var(--accent)}
footer{margin-top:40px;padding-top:12px;border-top:1px solid var(--rule);font:11px Inter,'Noto Sans',sans-serif;color:var(--ink3)}
@page{size:A4;margin:16mm 14mm}
@media print{html{background:#fff}.page{box-shadow:none;margin:0;max-width:none;padding:0}.toolbar{display:none}h2{break-after:avoid}tr{break-inside:avoid}.pass{break-inside:avoid}a{color:inherit;text-decoration:none}}
@media (max-width:720px){.page{padding:28px 20px}.cols{grid-template-columns:1fr}.col.a{border-right:0;border-bottom:1px solid var(--rule)}.toc{columns:1}}
`;

const FONTS =
  'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@400;600&family=IBM+Plex+Mono&family=Noto+Sans+Coptic&family=Noto+Sans+Syriac&family=Noto+Sans+Hebrew&family=Noto+Sans+Devanagari&family=Noto+Sans+Ethiopic&display=swap';

/** Verdict (coloured as in ICoMa) and the scholar's note. */
function verdictHtml(m: ReportModel, x: Match): string {
  const r = m.reviewOf(x);
  if (!r) return '';
  const note = r.note?.trim();
  return (
    (r.v ? `<span class="verdict v-${r.v}">${VERDICT_STYLE[r.v].icon} ${esc(m.t(`lbl.v.${r.v}`))}</span>` : '') +
    (note ? `<span class="rnote">${esc(note)}</span>` : '')
  );
}

export function buildHtmlReport(m: ReportModel): string {
  const t = m.t;
  const sections: { id: string; title: string; html: string }[] = [];
  const sim = (x: number) => `<span class="dot" style="background:${x >= 95 ? '#0f766e' : x >= 80 ? '#14b8a6' : '#99f6e4'}"></span>${x.toFixed(1)}`;
  const { order, unique, formulae, passages } = m.insights;
  const { tokensA, tokensB } = m.result;

  sections.push({ id: 'summary', title: t('sec.summary'), html: `<div class="summary">${m.summary.map(p => `<p>${esc(p)}</p>`).join('')}</div>` });

  sections.push({
    id: 'settings',
    title: t('sec.settings'),
    html:
      table(
        [t('lbl.witness'), t('lbl.name'), '#' + t('lbl.tokens'), '#' + t('lbl.chars')],
        m.witnessRows.map(w => [w.tag, `<span class="txt">${esc(w.name)}</span>`, m.fmtInt(w.tokens), m.fmtInt(w.chars)])
      ) + table([t('lbl.metric'), t('lbl.value')], m.settings.map(r => [esc(r.label), esc(r.value)]), 'kv'),
  });

  sections.push({
    id: 'stats',
    title: t('sec.stats'),
    html: `<div class="grid">${m.stats.map(r => `<div class="tile"><div class="l">${esc(r.label)}</div><div class="v">${esc(r.value)}</div></div>`).join('')}</div>`,
  });

  const legend = `<div class="legend"><span>${t('leg.title')}:</span><span class="s">${t('leg.same')}</span><span class="ortho">${t('leg.ortho')}</span><span class="var">${t(
    'leg.variant'
  )}</span><span class="only-a">${t('leg.alphaOnly')}</span><span class="only-b">${t('leg.betaOnly')}</span><span><span class="gap">⁁</span> ${t('leg.gap')}</span></div>`;
  sections.push({
    id: 'synopsis',
    title: t('sec.synopsis'),
    html:
      `<p class="note">${esc(t('note.synopsis', { n: m.fmtInt(m.synopsis.length), total: m.fmtInt(passages.length) }))}</p>` +
      legend +
      (m.synopsis.length
        ? m.synopsis
            .map(
              s => `<section class="pass" id="p${s.n}"><header><b>${t('lbl.passage')} ${s.n}</b><span>α ${esc(m.citeA(s.passage.sStart, s.passage.sEnd))}</span><span>β ${esc(m.citeB(s.passage.tStart, s.passage.tEnd))}</span><span>${t('lbl.sim')} ${s.passage.maxSim.toFixed(1)} %</span><span>${t('lbl.agreement')} ${m.fmtPct(s.agreement, 0)}</span>${s.passage.bits !== undefined ? `<span>${Math.round(s.passage.bits)} bits</span>` : ''}${s.passage.formulaic ? `<span>${t('lbl.formulaic')}</span>` : ''}</header><div class="cols"><div class="col a" dir="auto"><span class="who">α · ${esc(
                m.witnessA
              )}</span>${unitsHtml(s.units, 'alpha')}</div><div class="col b" dir="auto"><span class="who">β · ${esc(m.witnessB)}</span>${unitsHtml(s.units, 'beta')}</div></div></section>`
            )
            .join('')
        : `<p>${t('note.none')}</p>`),
  });

  const idx = m.indexLocorum.slice(0, m.limits.index);
  sections.push({
    id: 'index',
    title: t('sec.index'),
    html:
      `<p class="note">${esc(t('note.index'))}</p>` +
      (m.indexLocorum.length > idx.length ? `<p class="note">${t('note.indexFirst', { n: idx.length, m: m.fmtInt(m.indexLocorum.length) })}</p>` : '') +
      (idx.length
        ? table(
            [t('lbl.alphaPos'), t('lbl.betaPos'), '#' + t('lbl.sim'), t('lbl.text')],
            idx.map(e => [esc(e.ref), esc(parallelsText(e)), sim(e.maxSim), `<span class="txt">${esc(e.text)}</span>`])
          )
        : `<p>${t('note.none')}</p>`),
  });

  const trans = order.displaced.slice(0, m.limits.transpositions);
  sections.push({
    id: 'transpositions',
    title: t('sec.transpositions'),
    html:
      (order.displaced.length > trans.length ? `<p class="note">${t('note.truncatedList', { n: trans.length, m: m.fmtInt(order.displaced.length) })}</p>` : '') +
      (trans.length
        ? table(
            [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.drift'), '#' + t('lbl.sim'), t('lbl.text')],
            trans.map(d => [
              esc(m.citeA(d.passage.sStart, d.passage.sEnd)),
              esc(m.citeB(d.passage.tStart, d.passage.tEnd)),
              esc(driftText(m, d.drift)),
              sim(d.passage.maxSim),
              `<span class="txt">${esc(tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 30))}</span>`,
            ])
          )
        : `<p>${t('note.none')}</p>`),
  });

  const uniq = (spans: typeof unique.spansA, tokens: typeof tokensA, tag: string, name: string, cite: (s: number, e: number) => string) =>
    `<h3>${tag} · ${esc(name)}</h3>` +
    (spans.length
      ? table(
          [t('lbl.where'), '#' + t('lbl.length'), t('lbl.text')],
          spans.slice(0, m.limits.unique).map(s => [esc(cite(s.start, s.end)), m.fmtInt(s.end - s.start), `<span class="txt">${esc(tokenText(tokens, s.start, s.end, 40))}</span>`])
        )
      : `<p>${t('note.none')}</p>`);
  sections.push({ id: 'unique', title: t('sec.unique'), html: uniq(unique.spansA, tokensA, 'α', m.witnessA, m.citeA) + uniq(unique.spansB, tokensB, 'β', m.witnessB, m.citeB) });

  sections.push({
    id: 'formulae',
    title: t('sec.formulae'),
    html: formulae.length
      ? table(
          [t('lbl.phrase'), '#' + t('lbl.length'), '#' + t('lbl.occA'), '#' + t('lbl.occB'), t('lbl.where')],
          formulae.slice(0, m.limits.formulae).map(f => [
            `<span class="txt">${esc(f.text)}</span>`,
            String(f.length),
            String(f.occurrencesA),
            String(f.occurrencesB),
            esc(`α ${m.sitesA(f.sitesA, 4)} · β ${m.sitesB(f.sitesB, 4)}`),
          ])
        )
      : `<p>${t('note.none')}</p>`,
  });

  sections.push({
    id: 'matches',
    title: t('sec.matches'),
    html:
      `<p class="note">${t('note.matches', { n: m.fmtInt(m.topMatches.length), m: m.fmtInt(m.matches.length) })}</p>` +
      table(
        ['#' + t('lbl.rank'), '#' + t('lbl.sim'), t('lbl.alphaPos'), t('lbl.betaPos'), `α · ${esc(m.witnessA)}`, `β · ${esc(m.witnessB)}`, ...(m.reviewed ? [t('lbl.verdict')] : [])],
        m.topMatches.map((x, i) => {
          const at = m.matchPlace(x);
          return [
            String(i + 1),
            sim(x.similarity),
            esc(at.a),
            esc(at.b),
            `<span class="txt">${esc(x.sourcePhrase)}</span>`,
            `<span class="txt">${esc(x.targetPhrase)}</span>`,
            ...(m.reviewed ? [verdictHtml(m, x)] : []),
          ];
        })
      ),
  });

  if (m.reviewedMatches.length) {
    const rev = m.reviewedMatches.slice(0, m.limits.reviewed);
    sections.push({
      id: 'reviewed',
      title: t('sec.reviewed'),
      html:
        `<p class="note">${esc(t('note.reviewed'))}</p>` +
        (m.reviewedMatches.length > rev.length ? `<p class="note">${esc(t('note.reviewedFirst', { n: rev.length, m: m.fmtInt(m.reviewedMatches.length) }))}</p>` : '') +
        table(
          [t('lbl.verdict'), t('lbl.alphaPos'), t('lbl.betaPos'), '#' + t('lbl.sim'), `α · ${esc(m.witnessA)}`, `β · ${esc(m.witnessB)}`],
          rev.map(x => {
            const at = m.matchPlace(x);
            return [verdictHtml(m, x), esc(at.a), esc(at.b), sim(x.similarity), `<span class="txt">${esc(x.sourcePhrase)}</span>`, `<span class="txt">${esc(x.targetPhrase)}</span>`];
          }),
          'rev'
        ),
    });
  }

  sections.push({
    id: 'figures',
    title: t('sec.figures'),
    html: m.figures.length
      ? m.figures
          .map(
            (f, i) =>
              `<figure id="fig-${f.slug}">${inlineSvg(f.svg, `f${i + 1}`)}<figcaption><b>${t('lbl.figure')} ${i + 1}.</b> ${esc(t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : t(`fig.${f.slug}`))}</figcaption></figure>`
          )
          .join('')
      : `<p class="note">${t('note.figuresMissing')}</p>`,
  });

  const ai = m.ai.filter(r => !r.error);
  if (ai.length) {
    sections.push({
      id: 'ai',
      title: t('sec.ai'),
      html: ai
        .map(
          r =>
            `<div class="ai"><h3>${esc(r.provider)} · ${esc(r.model)}</h3>${r.summary ? `<p>${esc(r.summary)}</p>` : ''}${
              r.overallAssessment ? `<p><b>${t('lbl.overall')}:</b> ${esc(r.overallAssessment)}</p>` : ''
            }${
              r.matches?.length
                ? table(
                    [t('lbl.category'), `α · ${esc(m.witnessA)}`, `β · ${esc(m.witnessB)}`, '#' + t('lbl.confidence'), t('lbl.explanation')],
                    r.matches.map(x => [
                      esc(aiCategory(x.category)),
                      `<span class="txt">${esc(x.sourcePassage ?? '')}</span>`,
                      `<span class="txt">${esc(x.targetPassage ?? '')}</span>`,
                      String(x.confidence ?? ''),
                      esc(x.explanation ?? '') + (x.possibleSource ? `<br><i>${t('lbl.possibleSource')}: ${esc(x.possibleSource)}</i>` : ''),
                    ])
                  )
                : ''
            }</div>`
        )
        .join(''),
    });
  }

  sections.push({ id: 'method', title: t('sec.method'), html: m.method.map(p => `<p>${esc(p)}</p>`).join('') });
  sections.push({ id: 'cite', title: t('sec.cite'), html: `<p>${esc(t('cite.lead'))}</p><p>${esc(m.citation.text)}</p><pre>${esc(m.citation.bibtex)}</pre>` });

  const toc = `<ol class="toc">${sections.map(s => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol>`;
  const body = sections.map((s, i) => `<section id="${s.id}"><h2><span class="num">${i + 1}</span>${esc(s.title)}</h2>${s.html}</section>`).join('\n');

  return `<!DOCTYPE html>
<html lang="${m.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="ICoMa ${m.version}">
<title>${esc(m.title)} — ${esc(m.subtitle)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>${CSS}</style>
</head>
<body>
<div class="toolbar"><button onclick="window.print()">PDF / Print</button></div>
<main class="page">
<header class="top">
<div class="kicker">ICoMa · Intertextuality Collation Machine</div>
<h1>${esc(m.title)}</h1>
<div class="subtitle txt">${esc(m.subtitle)}</div>
<div class="meta">${esc(t('rep.generated', { date: m.dateText, version: m.version }))}</div>
</header>
<nav><h3>${esc(t('rep.toc'))}</h3>${toc}</nav>
${body}
<footer>ICoMa ${m.version} · ${esc(m.citation.text)}</footer>
</main>
</body>
</html>
`;
}
