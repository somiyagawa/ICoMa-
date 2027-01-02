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
  /** β tokens in the match when it differs from α's (SIA aligns spans of unequal length). */
  targetLength?: number;
  /** SIA: alignment score in bits and its E-value (chance alignments this strong expected). */
  score?: number;
  evalue?: number;
  /**
   * SIA: the aligned path from the first words of the match, one character per step —
   * `=` same word, `~` similar word (spelling, learned correspondence), `x` different words set
   * opposite each other, `a` a word of α alone, `b` a word of β alone, `2`/`3` two/three words
   * of α written as one in β, `B`/`C` one word of α written as two/three in β.
   */
  ops?: string;
  /** SIA: found in the second pass, between two neighbouring parallels; its E-value counts that
   *  search only (the gaps between parallels), not the whole comparison. */
  anchored?: boolean;
}

// Renamed 'passim' -> 'char-ngram', 'tracer' -> 'word-ngram'
export type AlgorithmType = 'sia' | 'char-ngram' | 'word-ngram' | 'jaccard' | 'levenshtein' | 'coptic-aware' | 'smith-waterman' | 'fasttext' | 'word2vec' | 'onnx-semantic';
export type ScriptMode = 'auto' | 'coptic' | 'mixed' | 'latin';

export interface AnalysisConfig {
  windowSize: number;
  threshold: number;
  algorithm: AlgorithmType;
  scriptMode: ScriptMode;
  /** Optional normalisation profiles for matching (absent = case-folding only). */
  normalize?: NormalizeOptions;
  /** SIA: report alignments with E-value ≤ this (default 0.01). */
  significance?: number;
  /** SIA: learn word correspondences from the alignments and search again (default on). */
  learn?: boolean;
  /** SIA: align the gaps between neighbouring parallels in a second pass (default on). */
  anchored?: boolean;
  /** Collate line-initial reference labels ("1:3", "§ 5") as text. Default (absent): they are
   *  citations — shown as verse numbers, left out of the collation and of the token count. */
  labelsAsText?: boolean;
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
    /** Tokens of line-initial reference labels ("1:3", "§ 5") left out of the collation. */
    labels?: { a: number; b: number };
    /** Paragraph marks ○ at the start or end of lines (Chinese and Japanese texts) left out of the
     *  collation (3.14.12; absent: none, or a result of an earlier version, which counted them). */
    marks?: { a: number; b: number };
    /** SIA: significance model and search statistics. */
    sia?: {
      eValue: number;
      lambda: number;
      scoreAtE: number;
      nullHsps: number;
      reported: number;
      candidates: number;
      seeds: number;
      regions: number;
      cells: number;
      u: number;
      rateU: number;
      passes?: number;
      learned?: { a: string; b: string; n: number; s: number }[];
      /** Second pass between neighbouring parallels: gaps aligned, chance draws, alignments added, score needed. */
      anchored?: { regions: number; cells: number; candidates: number; reported: number; nulls: number; scoreAtE: number };
    };
  };
}

export interface AnalysisResult {
  tokensA: Token[];
  tokensB: Token[];
  matches: Match[];
  alignments: Alignment[];
  stats: AnalysisStats;
}