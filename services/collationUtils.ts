/**
 * Public collation API (kept stable for existing imports).
 * The implementation lives in ./collationEngine — scale-safe, DOM-free, worker-ready.
 */
import { AnalysisResult, AlgorithmType, ScriptMode } from '../types';
import { collate, tokenize, EngineOptions } from './collationEngine';

export { tokenize };

export const runAnalysis = (
  textA: string,
  textB: string,
  config: { windowSize: number; threshold: number; algorithm: AlgorithmType; scriptMode: ScriptMode },
  options?: EngineOptions
): AnalysisResult => collate(textA, textB, config, options);
