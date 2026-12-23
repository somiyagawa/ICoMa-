/**
 * LaTeX report for LuaLaTeX. fontspec with a HarfBuzz font fallback chain sets
 * Coptic, Syriac, Hebrew, Devanagari, Ethiopic and CJK in Noto fonts with full
 * shaping; figures are included from figures/ (shipped in the same ZIP).
 */
import { needsSpace, type DiffUnit } from './textDiff';
import { aiCategory, driftText, tokenText, type ReportModel } from './reportModel';
import { parallelsText } from '../locorum';

const esc = (s: string) =>
  s
    .replace(/\\/g, '\u0000')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\u0000/g, '\\textbackslash{}')
    .replace(/\r?\n/g, ' ');

/** Scripts that get their own font family (defined in the preamble). */
const SCRIPT_FONTS: [string, RegExp][] = [
  ['icomaCoptic', /[\u2c80-\u2cff\u03e2-\u03ef]/],
  ['icomaCJK', /[\u3000-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af\u1100-\u11ff]/],
  ['icomaSyriac', /[\u0700-\u074f]/],
  ['icomaHebrew', /[\u0590-\u05ff]/],
  ['icomaArabic', /[\u0600-\u06ff\u0750-\u077f]/],
  ['icomaDeva', /[\u0900-\u097f]/],
  ['icomaEthiopic', /[\u1200-\u139f\u2d80-\u2ddf]/],
  ['icomaArmenian', /[\u0530-\u058f]/],
  ['icomaGeorgian', /[\u10a0-\u10ff]/],
  ['icomaSym', /[\u2041\u2190-\u21ff\u2200-\u22ff]/],
];
const NEUTRAL = /[\s0-9.,;:!?()[\]'"\-\u2013\u2014\u00b7\u2026\u0300-\u036f]/;
const fontOf = (ch: string) => {
  for (const [cmd, re] of SCRIPT_FONTS) if (re.test(ch)) return cmd;
  return NEUTRAL.test(ch) ? null : '';
};

/** Escape for LaTeX and wrap runs of non-Latin scripts in their font family. */
export function tex(s: string): string {
  const e = esc(s);
  let out = '';
  let cur = ''; // current font command ('' = main font)
  let buf = '';
  const flush = () => {
    if (!buf) return;
    out += cur ? `{\\${cur} ${buf}}` : buf;
    buf = '';
  };
  for (const ch of Array.from(e)) {
    const f = fontOf(ch);
    if (f === null || f === cur) buf += ch;
    else {
      flush();
      cur = f;
      buf = ch;
    }
  }
  flush();
  return out;
}

export const figureFile = (i: number, slug: string, ext: 'png' | 'svg') => `figures/${String(i + 1).padStart(2, '0')}-${slug}.${ext}`;

function unitsTex(units: DiffUnit[], side: 'alpha' | 'beta'): string {
  let out = '';
  let last = '';
  for (const u of units) {
    const mine = side === 'alpha' ? u.alpha : u.beta;
    if ((u.kind === 'alphaOnly' && side === 'beta') || (u.kind === 'betaOnly' && side === 'alpha')) {
      out += (out ? ' ' : '') + '\\gap{}';
      last = '⁁';
      continue;
    }
    const words = mine.map(tex);
    let text = '';
    mine.forEach((w, i) => (text += (i && needsSpace(mine[i - 1], w) ? ' ' : '') + words[i]));
    const piece =
      u.kind === 'same' ? (u.orthographic ? `\\ortho{${text}}` : text) : u.kind === 'variant' ? `\\var{${text}}` : side === 'alpha' ? `\\onlya{${text}}` : `\\onlyb{${text}}`;
    out += (out && needsSpace(last, mine[0] ?? '') ? ' ' : '') + piece;
    last = mine[mine.length - 1] ?? last;
  }
  return out;
}

const longtable = (spec: string, head: string[], rows: string[][]) =>
  `\\begin{longtable}{${spec}}
\\toprule
${head.map(h => `\\textbf{${h}}`).join(' & ')} \\\\
\\midrule
\\endhead
${rows.map(r => r.join(' & ') + ' \\\\').join('\n')}
\\bottomrule
\\end{longtable}`;

export function buildLatexReport(m: ReportModel): string {
  const t = (k: string, v?: Record<string, string | number>) => tex(m.t(k, v));
  const { order, unique, formulae, passages } = m.insights;
  const { tokensA, tokensB } = m.result;
  const babel: Record<string, string> = { en: 'english', ja: 'japanese', zh: 'chinese', ko: 'korean', de: 'ngerman', la: 'latin', it: 'italian' };
  const L: string[] = [];
  L.push(`% !TEX program = xelatex
% ICoMa ${m.version} — ${tex(m.title)}: ${tex(m.subtitle)}
% Compile twice with XeLaTeX (recommended) or LuaLaTeX:  xelatex report.tex
% Non-Latin scripts are set in their own fonts (Noto families preferred; the first
% installed font in each list below is used). Right-to-left scripts print in
% logical order unless you add the bidi package (XeLaTeX) or luabidi (LuaLaTeX).
\\documentclass[a4paper,11pt]{article}
\\usepackage{fontspec}
\\newcommand\\icomamain[1]{\\ifdefined\\icomamainset\\else\\IfFontExistsTF{#1}{\\setmainfont{#1}\\def\\icomamainset{}}{}\\fi}
\\icomamain{Noto Serif}\\icomamain{EB Garamond}\\icomamain{Gentium Plus}\\icomamain{Brill}\\icomamain{New Athena Unicode}
\\newcommand\\icomafam[2]{\\ifdefined#1\\else\\IfFontExistsTF{#2}{\\newfontfamily#1{#2}}{}\\fi}
\\icomafam\\icomaCoptic{Noto Sans Coptic}\\icomafam\\icomaCoptic{Antinoou}\\icomafam\\icomaCoptic{New Athena Unicode}
\\icomafam\\icomaCJK{Noto Serif CJK JP}\\icomafam\\icomaCJK{Noto Sans CJK JP}\\icomafam\\icomaCJK{Hiragino Mincho ProN}\\icomafam\\icomaCJK{Yu Mincho}\\icomafam\\icomaCJK{MS Mincho}
\\icomafam\\icomaSyriac{Noto Sans Syriac}\\icomafam\\icomaSyriac{Estrangelo Edessa}
\\icomafam\\icomaHebrew{Noto Sans Hebrew}\\icomafam\\icomaHebrew{SBL Hebrew}\\icomafam\\icomaHebrew{Ezra SIL}
\\icomafam\\icomaArabic{Noto Naskh Arabic}\\icomafam\\icomaArabic{Amiri}\\icomafam\\icomaArabic{Scheherazade New}
\\icomafam\\icomaDeva{Noto Sans Devanagari}\\icomafam\\icomaDeva{Noto Serif Devanagari}
\\icomafam\\icomaEthiopic{Noto Sans Ethiopic}\\icomafam\\icomaEthiopic{Abyssinica SIL}
\\icomafam\\icomaArmenian{Noto Sans Armenian}\\icomafam\\icomaGeorgian{Noto Sans Georgian}
\\icomafam\\icomaSym{Noto Sans}\\icomafam\\icomaSym{DejaVu Sans}
% a script whose fonts are all missing falls back to the main font
\\providecommand\\icomaCoptic{}\\providecommand\\icomaCJK{}\\providecommand\\icomaSyriac{}\\providecommand\\icomaHebrew{}
\\providecommand\\icomaArabic{}\\providecommand\\icomaDeva{}\\providecommand\\icomaEthiopic{}\\providecommand\\icomaArmenian{}
\\providecommand\\icomaGeorgian{}\\providecommand\\icomaSym{}
\\ifdefined\\XeTeXlinebreaklocale\\XeTeXlinebreaklocale "zh"\\XeTeXlinebreakskip=0pt plus 1pt\\fi
\\usepackage[${babel[m.lang] && m.lang !== 'ja' && m.lang !== 'zh' && m.lang !== 'ko' ? babel[m.lang] : 'english'}]{babel}
\\usepackage[margin=2.2cm]{geometry}
\\usepackage{xcolor,booktabs,longtable,array,graphicx}
\\usepackage[hidelinks]{hyperref}
\\definecolor{ink}{HTML}{1F2933}\\definecolor{ink2}{HTML}{52606D}\\definecolor{ink3}{HTML}{7B8794}
\\definecolor{accent}{HTML}{2C3E50}\\definecolor{alpha}{HTML}{2563EB}\\definecolor{beta}{HTML}{B45309}
\\definecolor{varbg}{HTML}{FDECC8}\\definecolor{ortho}{HTML}{0F766E}
% Synopsis key (standard packages only): variant = shaded, orthographic = teal,
% only in α = blue, only in β = amber, caret = text present only in the other witness.
\\newcommand{\\var}[1]{{\\setlength{\\fboxsep}{1pt}\\colorbox{varbg}{\\strut #1}}}
\\newcommand{\\ortho}[1]{\\textcolor{ortho}{#1}}
\\newcommand{\\onlya}[1]{\\textcolor{alpha}{#1}}
\\newcommand{\\onlyb}[1]{\\textcolor{beta}{#1}}
\\newcommand{\\gap}{\\textsuperscript{\\textcolor{ink3}{{\\icomaSym ⁁}}}}
\\setlength{\\parindent}{0pt}\\setlength{\\parskip}{0.5em}
\\renewcommand{\\arraystretch}{1.15}
\\title{${tex(m.title)}\\\\[0.3em]\\large ${tex(m.subtitle)}}
\\author{ICoMa ${m.version}}
\\date{${tex(m.dateText)}}
\\begin{document}
\\maketitle
\\tableofcontents
`);
  if (m.complexScripts.length) L.push(`\\emph{${t('note.shaping', { scripts: m.complexScripts.join(', ') }).replace(/PDF/g, 'LaTeX')}}`);

  L.push(`\\section{${t('sec.summary')}}`);
  m.summary.forEach(p => L.push(tex(p), ''));

  L.push(`\\section{${t('sec.settings')}}`);
  L.push(longtable('l p{8cm} r r', [t('lbl.witness'), t('lbl.name'), t('lbl.tokens'), t('lbl.chars')], m.witnessRows.map(w => [w.tag, tex(w.name), m.fmtInt(w.tokens), m.fmtInt(w.chars)])));
  L.push(longtable('p{6cm} p{9cm}', [t('lbl.metric'), t('lbl.value')], m.settings.map(r => [tex(r.label), tex(r.value)])));

  L.push(`\\section{${t('sec.stats')}}`);
  L.push(longtable('p{9cm} r', [t('lbl.metric'), t('lbl.value')], m.stats.map(r => [tex(r.label), tex(r.value)])));

  L.push(`\\section{${t('sec.synopsis')}}`);
  L.push(`\\textit{\\small ${t('note.synopsis', { n: m.fmtInt(m.synopsis.length), total: m.fmtInt(passages.length) })}}`, '');
  L.push(
    `{\\small ${t('leg.title')}: ${t('leg.same')} \\quad \\ortho{${t('leg.ortho')}} \\quad \\var{${t('leg.variant')}} \\quad \\onlya{${t('leg.alphaOnly')}} / \\onlyb{${t('leg.betaOnly')}} \\quad \\gap{} ${t('leg.gap')}}`,
    ''
  );
  if (m.synopsis.length) {
    L.push('\\begin{longtable}{p{0.47\\textwidth} p{0.47\\textwidth}}');
    for (const s of m.synopsis) {
      L.push(
        `\\midrule\n\\multicolumn{2}{l}{\\small\\textbf{${t('lbl.passage')} ${s.n}} \\quad α ${tex(m.citeA(s.passage.sStart, s.passage.sEnd))} \\quad β ${tex(m.citeB(s.passage.tStart, s.passage.tEnd))} \\quad ${t('lbl.sim')} ${s.passage.maxSim.toFixed(1)}\\,\\% \\quad ${t('lbl.agreement')} ${tex(m.fmtPct(s.agreement, 0))}${s.passage.bits !== undefined ? ` \\quad ${Math.round(s.passage.bits)} bits` : ''}${s.passage.formulaic ? ` \\quad ${tex(t('lbl.formulaic'))}` : ''}} \\\\*`
      );
      L.push(`{\\footnotesize\\textcolor{alpha}{α · ${tex(m.witnessA)}}}\\newline ${unitsTex(s.units, 'alpha')} & {\\footnotesize\\textcolor{beta}{β · ${tex(m.witnessB)}}}\\newline ${unitsTex(s.units, 'beta')} \\\\`);
    }
    L.push('\\bottomrule\n\\end{longtable}');
  } else L.push(t('note.none'));

  L.push(`\\section{${t('sec.index')}}`);
  L.push(`\\textit{\\small ${tex(t('note.index'))}}`, '');
  const idx = m.indexLocorum.slice(0, m.limits.index);
  if (m.indexLocorum.length > idx.length) L.push(`\\textit{\\small ${t('note.indexFirst', { n: idx.length, m: m.fmtInt(m.indexLocorum.length) })}}`, '');
  L.push(
    idx.length
      ? longtable(
          'p{2.6cm} p{4.4cm} r p{6.4cm}',
          [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), t('lbl.text')],
          idx.map(e => [tex(e.ref), tex(parallelsText(e)), e.maxSim.toFixed(1), tex(e.text)])
        )
      : t('note.none')
  );

  L.push(`\\section{${t('sec.transpositions')}}`);
  const trans = order.displaced.slice(0, m.limits.transpositions);
  if (order.displaced.length > trans.length) L.push(`\\textit{\\small ${t('note.truncatedList', { n: trans.length, m: m.fmtInt(order.displaced.length) })}}`, '');
  L.push(
    trans.length
      ? longtable(
          'l l p{3cm} r p{6.5cm}',
          [t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.drift'), t('lbl.sim'), t('lbl.text')],
          trans.map(d => [
            tex(m.citeA(d.passage.sStart, d.passage.sEnd)),
            tex(m.citeB(d.passage.tStart, d.passage.tEnd)),
            tex(driftText(m, d.drift)),
            d.passage.maxSim.toFixed(1),
            tex(tokenText(tokensA, d.passage.sStart, d.passage.sEnd, 30)),
          ])
        )
      : t('note.none')
  );

  L.push(`\\section{${t('sec.unique')}}`);
  for (const [tag, name, spans, tokens, cite] of [
    ['α', m.witnessA, unique.spansA, tokensA, m.citeA],
    ['β', m.witnessB, unique.spansB, tokensB, m.citeB],
  ] as const) {
    L.push(`\\subsection*{${tag} · ${tex(name)}}`);
    L.push(
      spans.length
        ? longtable(
            'l r p{11cm}',
            [t('lbl.where'), t('lbl.length'), t('lbl.text')],
            spans.slice(0, m.limits.unique).map(s => [tex(cite(s.start, s.end)), m.fmtInt(s.end - s.start), tex(tokenText(tokens, s.start, s.end, 40))])
          )
        : t('note.none')
    );
  }

  L.push(`\\section{${t('sec.formulae')}}`);
  L.push(
    formulae.length
      ? longtable(
          'p{7cm} r r r p{4.5cm}',
          [t('lbl.phrase'), t('lbl.length'), t('lbl.occA'), t('lbl.occB'), t('lbl.where')],
          formulae.slice(0, m.limits.formulae).map(f => [
            tex(f.text),
            String(f.length),
            String(f.occurrencesA),
            String(f.occurrencesB),
            tex(`α ${m.sitesA(f.sitesA, 4)}; β ${m.sitesB(f.sitesB, 4)}`),
          ])
        )
      : t('note.none')
  );

  L.push(`\\section{${t('sec.matches')}}`);
  L.push(`\\textit{\\small ${t('note.matches', { n: m.fmtInt(m.topMatches.length), m: m.fmtInt(m.matches.length) })}}`, '');
  L.push(
    '{\\small\n' +
      longtable(
        m.reviewed ? 'r r l l p{3.8cm} p{3.8cm} p{2.6cm}' : 'r r l l p{5cm} p{5cm}',
        [t('lbl.rank'), t('lbl.sim'), t('lbl.alphaPos'), t('lbl.betaPos'), 'α', 'β', ...(m.reviewed ? [t('lbl.verdict')] : [])],
        m.topMatches.map((x, i) => {
          const at = m.matchPlace(x);
          return [String(i + 1), x.similarity.toFixed(1), tex(at.a), tex(at.b), tex(x.sourcePhrase), tex(x.targetPhrase), ...(m.reviewed ? [tex(m.verdictText(x))] : [])];
        })
      ) +
      '\n}'
  );

  if (m.reviewedMatches.length) {
    L.push(`\\section{${t('sec.reviewed')}}`);
    L.push(`\\textit{\\small ${t('note.reviewed')}}`, '');
    const rev = m.reviewedMatches.slice(0, m.limits.reviewed);
    if (m.reviewedMatches.length > rev.length) L.push(`\\textit{\\small ${t('note.reviewedFirst', { n: rev.length, m: m.fmtInt(m.reviewedMatches.length) })}}`, '');
    L.push(
      '{\\small\n' +
        longtable(
          'p{3cm} l l r p{4.1cm} p{4.1cm}',
          [t('lbl.verdict'), t('lbl.alphaPos'), t('lbl.betaPos'), t('lbl.sim'), 'α', 'β'],
          rev.map(x => {
            const at = m.matchPlace(x);
            return [tex(m.verdictText(x)), tex(at.a), tex(at.b), x.similarity.toFixed(1), tex(x.sourcePhrase), tex(x.targetPhrase)];
          })
        ) +
        '\n}'
    );
  }

  L.push(`\\section{${t('sec.figures')}}`);
  if (m.figures.length)
    m.figures.forEach((f, i) => {
      const cap = m.t(`fig.${f.slug}`) === `fig.${f.slug}` ? f.label : m.t(`fig.${f.slug}`);
      L.push(`\\begin{figure}[htbp]\n\\centering\n\\includegraphics[width=\\textwidth,height=0.8\\textheight,keepaspectratio]{${figureFile(i, f.slug, 'png')}}\n\\caption{${tex(cap)}}\n\\label{fig:${f.slug}}\n\\end{figure}`);
    });
  else L.push(`\\textit{${t('note.figuresMissing')}}`);

  const ai = m.ai.filter(r => !r.error);
  if (ai.length) {
    L.push(`\\section{${t('sec.ai')}}`);
    for (const r of ai) {
      L.push(`\\subsection*{${tex(`${r.provider} · ${r.model}`)}}`);
      if (r.summary) L.push(tex(r.summary), '');
      if (r.overallAssessment) L.push(`\\textbf{${t('lbl.overall')}:} ${tex(r.overallAssessment)}`, '');
      if (r.matches?.length)
        L.push(
          '{\\small\n' +
            longtable(
              'p{2.5cm} p{3.5cm} p{3.5cm} r p{4.5cm}',
              [t('lbl.category'), 'α', 'β', t('lbl.confidence'), t('lbl.explanation')],
              r.matches.map(x => [tex(aiCategory(x.category)), tex(x.sourcePassage ?? ''), tex(x.targetPassage ?? ''), String(x.confidence ?? ''), tex(x.explanation ?? '')])
            ) +
            '\n}'
        );
    }
  }

  L.push(`\\section{${t('sec.method')}}`);
  m.method.forEach(p => L.push(tex(p), ''));
  L.push(`\\section{${t('sec.cite')}}`);
  L.push(t('cite.lead'), '', tex(m.citation.text), '', '\\begin{verbatim}', m.citation.bibtex, '\\end{verbatim}');
  L.push('\\end{document}');
  return L.join('\n') + '\n';
}
