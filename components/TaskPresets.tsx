import React from 'react';
import type { AnalysisConfig } from '../types';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';

export type PresetId = 'quotes' | 'versions' | 'copies' | 'long';

/**
 * Settings chosen by what the user is looking for rather than by algorithm. The
 * values come from the benchmark in docs/SIA.md: SIA for quotations and for
 * versions (stricter E for whole-text parallels), and the best window settings for
 * near-copies and for very long texts, where speed matters most.
 */
export const PRESETS: { id: PresetId; patch: Partial<AnalysisConfig>; method: string }[] = [
  { id: 'quotes', patch: { algorithm: 'sia', significance: 0.01, learn: true }, method: 'SIA · E ≤ 0.01' },
  { id: 'versions', patch: { algorithm: 'sia', significance: 0.001, learn: true }, method: 'SIA · E ≤ 10⁻³' },
  { id: 'copies', patch: { algorithm: 'levenshtein', windowSize: 6, threshold: 80 }, method: 'Levenshtein · 6 · 80 %' },
  { id: 'long', patch: { algorithm: 'levenshtein', windowSize: 6, threshold: 60 }, method: 'Levenshtein · 6 · 60 %' },
];

/** The preset the current settings correspond to, or null (custom). */
export function activePreset(config: AnalysisConfig): PresetId | null {
  for (const p of PRESETS) {
    const ok = Object.entries(p.patch).every(([k, v]) => {
      const cur = (config as unknown as Record<string, unknown>)[k];
      if (k === 'learn') return (cur ?? true) === v;
      if (k === 'significance') return (cur ?? 0.01) === v;
      return cur === v;
    });
    if (ok) return p.id;
  }
  return null;
}

const ICON: Record<PresetId, string> = { quotes: '❝', versions: '⇋', copies: '≡', long: '⏩' };

const TaskPresets: React.FC<{
  lang: Language;
  config: AnalysisConfig;
  onApply: (id: PresetId, patch: Partial<AnalysisConfig>) => void;
}> = ({ lang, config, onApply }) => {
  const current = activePreset(config);
  return (
    <div data-testid="task-presets">
      <div className="text-[0.75rem] font-bold text-academic-blue uppercase mb-1.5">{tx(lang, 'preset.title')}</div>
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={tx(lang, 'preset.title')}>
        {PRESETS.map(p => {
          const on = current === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              data-preset={p.id}
              onClick={() => onApply(p.id, p.patch)}
              className={`text-left px-2.5 py-2 rounded-md border transition-all ${
                on ? 'border-academic-gold bg-amber-50/70 ring-1 ring-academic-gold/40' : 'border-gray-200 bg-white hover:border-academic-gold/60 hover:bg-amber-50/30'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className={`text-[0.875rem] leading-none ${on ? 'text-academic-gold' : 'text-gray-500'}`} aria-hidden="true">
                  {ICON[p.id]}
                </span>
                <span className="text-[0.78125rem] font-semibold text-academic-blue leading-tight">{tx(lang, `preset.${p.id}`)}</span>
              </div>
              <div className="text-[0.71875rem] text-gray-500 leading-snug mt-0.5">{tx(lang, `preset.${p.id}.desc`)}</div>
              <div className="text-[0.6875rem] font-mono text-gray-500 mt-1">{p.method}</div>
            </button>
          );
        })}
      </div>
      {!current && <p className="text-[0.71875rem] text-gray-500 mt-1.5" data-testid="preset-custom">{tx(lang, 'preset.custom')}</p>}
    </div>
  );
};

export default TaskPresets;
