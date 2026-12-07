import type { NormalizeOptions } from './services/normalize';
export interface Token {
  text: string;
  normalized: string;
  start: number;
  end: number;
  type: 'coptic' | 'greek' | 'latin' | 'number' | 'mixed';
  index: number;
}

export interface Alignment {
  sourceIndex: number;
  targetIndex: number;
  similarity: number;
  sourceText: string;
  targetText: string;
}

export interface Match {
  sourceIndex: number;
  targetIndex: number;
  sourcePhrase: string;
  targetPhrase: string;
  similarity: number;
  sourcePosition: number; // Token index start
  targetPosition: number; // Token index start
  length?: number; // Number of tokens in the match (crucial for SW)
}

// Renamed 'passim' -> 'char-ngram', 'tracer' -> 'word-ngram'
export type AlgorithmType = 'char-ngram' | 'word-ngram' | 'jaccard' | 'levenshtein' | 'coptic-aware' | 'smith-waterman' | 'fasttext' | 'word2vec' | 'onnx-semantic';
export type ScriptMode = 'auto' | 'coptic' | 'mixed' | 'latin';

export interface AnalysisConfig {
  windowSize: number;
  threshold: number;
  algorithm: AlgorithmType;
  scriptMode: ScriptMode;
  /** Optional normalisation profiles for matching (absent = case-folding only). */
  normalize?: NormalizeOptions;
}

export interface AnalysisStats {
  totalAlignments: number;
  meanSimilarity: number;
  coverage: number;
  uniqueNgrams: number;
  /** How the result was computed (absent in sessions saved by older versions). */
  engine?: {
    mode: 'exhaustive' | 'indexed';
    totalFound: number;
    kept: number;
    truncated: boolean;
    maxMatches: number;
    elapsedMs: number;
    tokensA: number;
    tokensB: number;
    /** Workers that scanned α in parallel. */
    workers?: number;
  };
}

export interface AnalysisResult {
  tokensA: Token[];
  tokensB: Token[];
  matches: Match[];
  alignments: Alignment[];
  stats: AnalysisStats;
}