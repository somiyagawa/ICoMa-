/**
 * ONNX-based Semantic Similarity Analysis
 * Uses local sentence-transformer (all-MiniLM-L6-v2) via onnxruntime-web
 * to compute semantic similarity between text windows.
 */
import { Match, Token } from '../types';
import { embed, cosineSimilarity, loadModel, getStatus } from './embeddingService';
import { dropLabelTokens } from './refs';

// Simple word tokenizer that produces Token[] compatible with the rest of the app
export function simpleTokenize(text: string): Token[] {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  let pos = 0;
  return words.map((w, i) => {
    const start = text.indexOf(w, pos);
    pos = start + w.length;
    return {
      text: w,
      normalized: w.toLowerCase(),
      start,
      end: pos,
      type: 'mixed' as const,
      index: i,
    };
  });
}

export interface OnnxAnalysisProgress {
  phase: 'model' | 'embedding-alpha' | 'embedding-beta' | 'comparing';
  current: number;
  total: number;
  percent: number;
}

/** Upper bound on windows embedded per witness; longer texts use a wider stride. */
const MAX_SEGMENTS = 1500;
const MAX_MATCHES = 30000;

const yieldToUI = () => new Promise<void>(r => setTimeout(r, 0));

const abortError = () => {
  const e = new Error('Collation was cancelled');
  e.name = 'AbortError';
  return e;
};

/**
 * Run ONNX-based semantic similarity analysis (async, cancellable).
 * Segments both texts into overlapping windows, embeds each window,
 * then computes pairwise cosine similarity.
 *
 * Scale safety: the stride widens automatically so at most MAX_SEGMENTS windows are
 * embedded per witness; the comparison loop yields to the UI every few rows; at most
 * MAX_MATCHES matches are kept (strongest first).
 */
export async function runOnnxAnalysis(
  textA: string,
  textB: string,
  windowSize: number,
  threshold: number,
  onProgress?: (p: OnnxAnalysisProgress) => void,
  signal?: AbortSignal,
  opts: { labelsAsText?: boolean } = {},
): Promise<{
  tokensA: Token[];
  tokensB: Token[];
  matches: Match[];
  engine: { mode: 'exhaustive' | 'indexed'; totalFound: number; kept: number; truncated: boolean; maxMatches: number; elapsedMs: number; tokensA: number; tokensB: number; labels?: { a: number; b: number } };
}> {
  const t0 = Date.now();
  const check = () => {
    if (signal?.aborted) throw abortError();
  };
  // 1. Ensure model is loaded
  if (getStatus() !== 'ready') {
    onProgress?.({ phase: 'model', current: 0, total: 1, percent: 0 });
    await loadModel((p) => {
      onProgress?.({ phase: 'model', current: p, total: 100, percent: p });
    });
  }
  check();

  // Offsets refer to the NFC form of the witnesses, as in the other engines. Line-initial
  // reference labels ("1:3", "§ 5") are citations, not text: they are left out.
  const nfcA = textA.normalize('NFC');
  const nfcB = textB.normalize('NFC');
  const withLabels = (nfc: string) => {
    const all = simpleTokenize(nfc);
    return opts.labelsAsText ? { tokens: all, dropped: 0 } : dropLabelTokens(nfc, all);
  };
  const la = withLabels(nfcA);
  const lb = withLabels(nfcB);
  const tokensA = la.tokens;
  const tokensB = lb.tokens;

  // 2. Segment texts into windows (stride widens for long texts)
  const strideFor = (len: number) => Math.max(1, Math.floor(windowSize / 2), Math.ceil((len - windowSize + 1) / MAX_SEGMENTS));
  const segment = (tokens: Token[]) => {
    const stride = strideFor(tokens.length);
    const out: { phrase: string; position: number }[] = [];
    for (let i = 0; i <= tokens.length - windowSize; i += stride) {
      out.push({ phrase: tokens.slice(i, i + windowSize).map(t => t.text).join(' '), position: i });
    }
    if (out.length === 0 && tokens.length > 0) out.push({ phrase: tokens.map(t => t.text).join(' '), position: 0 });
    return out;
  };
  const segmentsA = segment(tokensA);
  const segmentsB = segment(tokensB);
  const sampled = strideFor(tokensA.length) > Math.max(1, Math.floor(windowSize / 2)) || strideFor(tokensB.length) > Math.max(1, Math.floor(windowSize / 2));

  // 3–4. Embeddings
  const embedAll = async (segs: { phrase: string }[], phase: 'embedding-alpha' | 'embedding-beta') => {
    const out: Float32Array[] = [];
    for (let i = 0; i < segs.length; i++) {
      check();
      out.push(await embed(segs[i].phrase));
      if (i % 4 === 0 || i === segs.length - 1)
        onProgress?.({ phase, current: i + 1, total: segs.length, percent: Math.round(((i + 1) / segs.length) * 100) });
    }
    return out;
  };
  const embA = await embedAll(segmentsA, 'embedding-alpha');
  const embB = await embedAll(segmentsB, 'embedding-beta');

  // 5. Pairwise cosine similarity → matches (bounded, yielding)
  let matches: Match[] = [];
  let found = 0;
  let floor = threshold;
  const total = segmentsA.length * segmentsB.length;
  for (let i = 0; i < segmentsA.length; i++) {
    for (let j = 0; j < segmentsB.length; j++) {
      const sim = cosineSimilarity(embA[i], embB[j]) * 100; // 0–100 scale
      if (sim < floor) continue;
      found++;
      matches.push({
        sourceIndex: segmentsA[i].position,
        targetIndex: segmentsB[j].position,
        sourcePhrase: segmentsA[i].phrase,
        targetPhrase: segmentsB[j].phrase,
        similarity: sim,
        sourcePosition: segmentsA[i].position,
        targetPosition: segmentsB[j].position,
        length: windowSize,
      });
      if (matches.length >= MAX_MATCHES * 2) {
        matches.sort((a, b) => b.similarity - a.similarity);
        matches.length = MAX_MATCHES;
        floor = matches[matches.length - 1].similarity;
      }
    }
    if (i % 8 === 0) {
      check();
      onProgress?.({ phase: 'comparing', current: (i + 1) * segmentsB.length, total, percent: Math.round(((i + 1) / segmentsA.length) * 100) });
      await yieldToUI();
    }
  }

  matches.sort((a, b) => b.similarity - a.similarity);
  if (matches.length > MAX_MATCHES) matches = matches.slice(0, MAX_MATCHES);

  return {
    tokensA,
    tokensB,
    matches,
    engine: {
      mode: sampled ? 'indexed' : 'exhaustive',
      totalFound: found,
      kept: matches.length,
      truncated: found > matches.length,
      maxMatches: MAX_MATCHES,
      elapsedMs: Date.now() - t0,
      tokensA: tokensA.length,
      tokensB: tokensB.length,
      ...(la.dropped || lb.dropped ? { labels: { a: la.dropped, b: lb.dropped } } : {}),
    },
  };
}
