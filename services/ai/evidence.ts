/**
 * A compact, model-readable summary of ICoMa's findings, used to ground the AI
 * intertextuality analysis: the most significant passages (by shared information),
 * their texts and their apparatus with the program's heuristic labels.
 */
import type { Token } from '../../types';
import type { CollationInsights, Passage } from '../insights';
import { diffTokenRanges, agreement, joinWords } from '../export/textDiff';
import { apparatusEntries, formatEntry } from '../export/apparatus';

const words = (tokens: readonly Token[], s: number, e: number, cap: number) => {
  const out: string[] = [];
  for (let i = s; i < e && i < tokens.length && out.length < cap; i++) out.push(tokens[i].text);
  return joinWords(out) + (e - s > cap ? ' […]' : '');
};

export function buildEvidence(
  insights: CollationInsights,
  tokensA: readonly Token[],
  tokensB: readonly Token[],
  { maxPassages = 25, maxChars = 14000, wordsPerSide = 60, entriesPerPassage = 14 } = {}
): string {
  const { passages, order, unique } = insights;
  if (!passages.length) return '';
  const numberOf = new Map<number, number>();
  [...passages].sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart).forEach((p, i) => numberOf.set(p.id, i + 1));
  const weight = (p: Passage) => p.bits ?? (p.sEnd - p.sStart) * p.maxSim;
  const top = [...passages].sort((a, b) => weight(b) - weight(a)).slice(0, maxPassages);
  top.sort((a, b) => a.sStart - b.sStart || a.tStart - b.tStart);

  const lines: string[] = [];
  lines.push(
    `Summary: ${passages.length} parallel passages; ${(order.orderShare * 100).toFixed(0)} % of the matched text in common order (Kendall τ ${order.tau.toFixed(2)}); ${order.displaced.length} transposed or repeated passages; ${(
      (unique.uncoveredA / Math.max(1, tokensA.length)) *
      100
    ).toFixed(0)} % of α and ${((unique.uncoveredB / Math.max(1, tokensB.length)) * 100).toFixed(0)} % of β unmatched.`
  );
  lines.push(`Showing the ${top.length} most significant passages, in α order.`);
  let size = lines.join('\n').length;
  for (const p of top) {
    const units = diffTokenRanges(tokensA, p.sStart, p.sEnd, tokensB, p.tStart, p.tEnd);
    const entries = apparatusEntries(units, p.sStart);
    const app = entries
      .slice(0, entriesPerPassage)
      .map(e => formatEntry(e) + (e.kind === 'variant' && e.type ? ` [${e.type}]` : ''))
      .join('; ');
    const block = [
      '',
      `§${numberOf.get(p.id)}  α ${p.sStart + 1}–${p.sEnd} | β ${p.tStart + 1}–${p.tEnd} · similarity ${p.maxSim.toFixed(0)} % · agreement ${(agreement(units) * 100).toFixed(0)} %${
        p.bits !== undefined ? ` · ${Math.round(p.bits)} bits over ${p.shared} shared words` : ''
      }${p.formulaic ? ' · possibly formulaic' : ''}`,
      `α: ${words(tokensA, p.sStart, p.sEnd, wordsPerSide)}`,
      `β: ${words(tokensB, p.tStart, p.tEnd, wordsPerSide)}`,
      `apparatus: ${app || 'none (identical after normalisation)'}${entries.length > entriesPerPassage ? `; … ${entries.length - entriesPerPassage} more` : ''}`,
    ].join('\n');
    if (size + block.length > maxChars) {
      lines.push(`\n[… further passages omitted for length]`);
      break;
    }
    lines.push(block);
    size += block.length;
  }
  return lines.join('\n');
}
