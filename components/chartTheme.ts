import * as d3 from 'd3';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';

/** Interface language for text drawn inside the SVGs (set by the app on every render). */
let chartLang: Language = 'en';
export const setChartLang = (l: Language): void => {
  chartLang = l;
};
/** Translated chart string (axis titles, legends, annotations). */
export const ct = (key: string, vars?: Record<string, string | number>): string => tx(chartLang, key, vars);

/** Rough rendered width of a label: CJK and other wide glyphs count one em, the rest ~0.56 em. */
export function estTextW(s: string, size: number): number {
  let w = 0;
  for (const ch of s) w += (ch.codePointAt(0) ?? 0) >= 0x2e80 ? size : size * 0.56;
  return w;
}

/**
 * ICoMa chart theme — one visual system for every D3 panel.
 *
 * Colour jobs (each colour does exactly one):
 *   identity    Witness α = blue, Witness β = amber (as everywhere else in the app)
 *   magnitude   similarity  → one-hue teal ramp, light (weak) → dark (strong)
 *   magnitude   displacement→ one-hue violet ramp (transposition mode only)
 *   state       selection   → academic red
 *
 * The ramps were checked with an ordinal validator (monotone lightness, ΔL ≥ 0.06
 * between steps, light end ≥ 2:1 on white, single hue), and the identity/selection
 * hues against each other for colour-vision deficiency separation. Text never wears
 * a data colour: labels use the ink tokens and sit beside a coloured swatch.
 */

// Inter for Latin/Greek; the script faces the app already loads take over for
// Coptic, Chinese/Japanese, Syriac and Devanagari phrases in labels.
export const FONT_STACK =
  'Inter, "Noto Sans Coptic", "Noto Sans SC", "Noto Sans Syriac", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif';

export const INK = {
  primary: '#1f2937',
  secondary: '#64748b',
  muted: '#6b7686',
} as const;

export const CHROME = {
  surface: '#ffffff',
  grid: '#eef1f4',
  axis: '#cbd5e1',
  reference: '#b6c0cc',
  track: '#f1f4f7',
} as const;

export const WITNESS = {
  alpha: '#2563eb',
  alphaSoft: '#e3ecfd',
  beta: '#d97706',
  betaSoft: '#fdf0dc',
} as const;

export const SELECTION = {
  fill: '#c9302c',
  ring: '#7f1d1d',
} as const;

/** Similarity ramp (teal, light → dark). Anchored at 60 / 70 / 80 / 90 / 100 %. */
export const SIMILARITY_RAMP = ['#5fb8a8', '#2f9c8c', '#14806f', '#0f6457', '#0b4a41'] as const;
const SIM_STOPS = [60, 70, 80, 90, 100];
const simScale = d3
  .scaleLinear<string>()
  .domain(SIM_STOPS)
  .range(SIMILARITY_RAMP as unknown as string[])
  .interpolate(d3.interpolateLab)
  .clamp(true);

/** Colour for a similarity score (0–100). Continuous, one hue. */
export const similarityColor = (sim: number): string => simScale(sim);

/** The three similarity bands the app filters by (gallery chips, filter tabs). */
export const SIMILARITY_BANDS = [
  { key: 'exact', label: '95–100%', min: 95, color: similarityColor(98) },
  { key: 'high', label: '80–94%', min: 80, color: similarityColor(87) },
  { key: 'low', label: '<80%', min: 0, color: similarityColor(68) },
] as const;

export const similarityBandColor = (sim: number): string =>
  (SIMILARITY_BANDS.find(b => sim >= b.min) ?? SIMILARITY_BANDS[SIMILARITY_BANDS.length - 1]).color;

/** Displacement ramp for "transposition" colouring (violet, light → dark). */
export const TRANSPOSITION_RAMP = ['#c9bfe6', '#8b6ce0', '#4c2a9e'] as const;
export const TRANSPOSITION_CLASSES = [
  { label: 'Parallel', hint: '< 12% shift', color: TRANSPOSITION_RAMP[0] },
  { label: 'Shifted', hint: '12–30%', color: TRANSPOSITION_RAMP[1] },
  { label: 'Transposed', hint: '> 30%', color: TRANSPOSITION_RAMP[2] },
] as const;

/** Relative positional shift (0–1) between where a match sits in α and in β. */
export const positionalShift = (
  sourcePosition: number,
  targetPosition: number,
  sourceLength: number,
  targetLength: number
): number => Math.abs(sourcePosition / Math.max(1, sourceLength) - targetPosition / Math.max(1, targetLength));

export const transpositionColor = (shift: number): string =>
  shift < 0.12 ? TRANSPOSITION_RAMP[0] : shift < 0.3 ? TRANSPOSITION_RAMP[1] : TRANSPOSITION_RAMP[2];

export const TYPE = {
  tick: 11,
  label: 11.5,
  title: 12,
  annotation: 10.5,
} as const;

type AnySelection = d3.Selection<any, any, any, any>;

/** Root SVG: font, numerals and crisp text — carried into SVG/PNG exports. */
export function styleSvgRoot<S extends AnySelection>(svg: S): S {
  svg
    .attr('font-family', FONT_STACK)
    .attr('font-size', TYPE.tick)
    .attr('fill', INK.secondary)
    .style('font-variant-numeric', 'tabular-nums')
    .style('-webkit-font-smoothing', 'antialiased');
  return svg;
}

/**
 * Recessive axis: hairline domain, short ticks, secondary-ink labels.
 * `grid` draws tick lines across the plot as hairline gridlines instead.
 */
export function styleAxis<S extends AnySelection>(axisG: S, opts: { grid?: number; hideDomain?: boolean } = {}): S {
  axisG.attr('font-family', FONT_STACK).attr('font-size', TYPE.tick);
  axisG.selectAll('.domain').attr('stroke', CHROME.axis).attr('stroke-width', 1).style('display', opts.hideDomain ? 'none' : null);
  axisG.selectAll('.tick line').attr('stroke', CHROME.axis).attr('stroke-width', 1);
  axisG.selectAll('.tick text').attr('fill', INK.secondary).attr('font-size', TYPE.tick);
  if (opts.grid) {
    axisG.selectAll('.tick line').attr('stroke', CHROME.grid);
  }
  return axisG;
}

/** Small text helper so every annotation uses the same ink and size. */
export function addText(
  parent: AnySelection,
  x: number,
  y: number,
  text: string,
  {
    anchor = 'start',
    size = TYPE.label,
    weight = 500,
    color = INK.secondary,
    baseline,
  }: { anchor?: 'start' | 'middle' | 'end'; size?: number; weight?: number; color?: string; baseline?: string } = {}
) {
  const t = parent
    .append('text')
    .attr('x', x)
    .attr('y', y)
    .attr('text-anchor', anchor)
    .attr('font-size', size)
    .attr('font-weight', weight)
    .attr('fill', color)
    .text(text);
  if (baseline) t.attr('dominant-baseline', baseline);
  return t;
}

/** "● Witness name" key: coloured dot + ink text. Returns the group. */
export function addSwatchLabel(
  parent: AnySelection,
  x: number,
  y: number,
  color: string,
  text: string,
  {
    anchor = 'start',
    size = TYPE.label,
    weight = 600,
    suffix,
  }: { anchor?: 'start' | 'end'; size?: number; weight?: number; suffix?: string } = {}
) {
  const g = parent.append('g').attr('transform', `translate(${x},${y})`);
  const label = g
    .append('text')
    .attr('font-size', size)
    .attr('font-weight', weight)
    .attr('fill', INK.primary)
    .attr('dominant-baseline', 'middle');
  label.append('tspan').text(text);
  if (suffix) label.append('tspan').attr('fill', INK.muted).attr('font-weight', 500).text(`  ${suffix}`);
  label.append('title').text(suffix ? `${text} — ${suffix}` : text);
  if (anchor === 'start') {
    g.insert('circle', 'text').attr('cx', 4).attr('cy', 0).attr('r', 4).attr('fill', color);
    label.attr('x', 13).attr('text-anchor', 'start');
  } else {
    label.attr('x', -13).attr('text-anchor', 'end');
    g.insert('circle', 'text').attr('cx', -4).attr('cy', 0).attr('r', 4).attr('fill', color);
  }
  return g;
}

/** Truncate a label to roughly fit `maxWidth` px at the given font size. */
export function clipText(s: string, maxWidth: number, size: number = TYPE.label): string {
  if (estTextW(s, size * 1.04) <= maxWidth) return s;
  const room = Math.max(size * 4, maxWidth - size);
  let out = '';
  let w = 0;
  for (const ch of s) {
    const cw = (ch.codePointAt(0) ?? 0) >= 0x2e80 ? size : size * 0.58;
    if (w + cw > room) break;
    out += ch;
    w += cw;
  }
  return out + '…';
}

/** A witness's name clipped to `maxWidth`, keeping a final siglum: “Witness α” → “Witnes… α”, not “Witnes…”. */
export function clipWitness(s: string, maxWidth: number, size: number = TYPE.label): string {
  if (estTextW(s, size * 1.04) <= maxWidth) return s;
  const m = /\s([αβ])$/.exec(s);
  if (!m) return clipText(s, maxWidth, size);
  const head = s.slice(0, m.index);
  const clipped = clipText(head, maxWidth - size * 1.2, size);
  // nothing of the name itself would go: keep it whole rather than write “証拠文本… β”
  return clipped === `${head}…` ? s : `${clipped} ${m[1]}`;
}

/** Path for a vertical bar with 4px rounded data-end and a square baseline. */
export function topRoundedBar(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0 || w <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** Identity test shared by all charts (matches can be re-created between renders). */
export const isSameMatch = (
  a: { sourcePosition: number; targetPosition: number; sourcePhrase: string } | null | undefined,
  b: { sourcePosition: number; targetPosition: number; sourcePhrase: string }
): boolean =>
  !!a && (a === b || (a.sourcePosition === b.sourcePosition && a.targetPosition === b.targetPosition && a.sourcePhrase === b.sourcePhrase));

/**
 * In-SVG similarity legend (so exported SVG/PNG figures are self-explanatory).
 * Drawn as many thin segments rather than a <linearGradient>, which avoids
 * document-wide id collisions between charts. `anchor: 'end'` right-aligns at x.
 */
export function drawSimilarityLegend(
  parent: AnySelection,
  x: number,
  y: number,
  { width = 96, anchor = 'start', caption = ct('viz.similarity') }: { width?: number; anchor?: 'start' | 'end'; caption?: string } = {}
) {
  const captionW = caption ? estTextW(caption, TYPE.annotation) + 8 : 0;
  const total = captionW + width;
  const x0 = anchor === 'end' ? x - total : x;
  const g = parent.append('g').attr('class', 'legend-similarity').attr('transform', `translate(${x0},${y})`).style('pointer-events', 'none');
  if (caption) addText(g, 0, 3, caption, { size: TYPE.annotation, weight: 500, color: INK.secondary, baseline: 'middle' });
  const bar = g.append('g').attr('transform', `translate(${captionW},0)`);
  const n = 32;
  const segW = width / n;
  for (let i = 0; i < n; i++) {
    const sim = 60 + (40 * (i + 0.5)) / n;
    bar.append('rect').attr('x', i * segW).attr('y', 0).attr('width', segW + 0.4).attr('height', 6).attr('fill', similarityColor(sim));
  }
  bar.append('rect').attr('width', width).attr('height', 6).attr('rx', 1.5).attr('fill', 'none').attr('stroke', 'rgba(15,23,42,0.08)');
  [
    { v: '≤60', p: 0, a: 'start' },
    { v: '80', p: 0.5, a: 'middle' },
    { v: '100%', p: 1, a: 'end' },
  ].forEach(t => addText(bar, t.p * width, 15, t.v, { anchor: t.a as 'start' | 'middle' | 'end', size: 10, weight: 500, color: INK.muted }));
  return g;
}

/** In-SVG key for transposition colouring (three ordered classes). */
export function drawTranspositionLegend(parent: AnySelection, x: number, y: number, { anchor = 'start' }: { anchor?: 'start' | 'end' } = {}) {
  const items = TRANSPOSITION_CLASSES.map(c => ct(`viz.tp.${c.label.toLowerCase()}`));
  const widths = items.map(s => 14 + estTextW(s, TYPE.annotation) + 10);
  const total = widths.reduce((a, b) => a + b, 0);
  const x0 = anchor === 'end' ? x - total : x;
  const g = parent.append('g').attr('class', 'legend-transposition').attr('transform', `translate(${x0},${y})`).style('pointer-events', 'none');
  let cx = 0;
  TRANSPOSITION_CLASSES.forEach((c, i) => {
    g.append('rect').attr('x', cx).attr('y', -3.5).attr('width', 10).attr('height', 7).attr('rx', 1.5).attr('fill', c.color);
    addText(g, cx + 14, 0, items[i], { size: TYPE.annotation, color: INK.secondary, baseline: 'middle' });
    cx += widths[i];
  });
  return g;
}
