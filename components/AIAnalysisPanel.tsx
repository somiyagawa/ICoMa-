import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  AIProvider,
  AIProviderConfig,
  AIAnalysisResult,
  AIIntertextualityMatch,
  ConnectionTestResult,
  DEFAULT_MODELS,
  INTERTEXTUALITY_CATEGORIES,
  detectKeyProviderMismatch,
  fetchLiveModels,
  runAIAnalysis,
  runMultiProviderAnalysis,
  sanitizeApiKey,
  testProviderConnection
} from '../services/aiAnalysisService';
import { Language, t } from '../services/i18n';
import { keyStore, useKeyStore } from '../services/apiKeyStore';
import { tx } from '../services/i18nExtra';
import { useLang, useTx } from '../services/uiLang';
import { getHelpContent } from '../services/helpContent';

interface AIAnalysisPanelProps {
  sourceText: string;
  targetText: string;
  onHelpClick?: (topic: string) => void;
  collationTrigger?: number;
  lang?: Language;
  onResultChange?: (results: AIAnalysisResult[]) => void;
  /** Builds ICoMa's findings (top passages + apparatus) to ground the analysis in. */
  evidence?: () => string | undefined;
  /** Re-run automatically when the collation runs now (the reader's choice, and the panel open and not held). */
  autoRun?: boolean;
  /** The reader's choice “Run again after each collation” (off unless ticked; remembered by the app). */
  autoRunPref?: boolean;
  onAutoRunPrefChange?: (v: boolean) => void;
  /** Collapse the panel to a slim bar. */
  onCollapse?: () => void;
}

export const CUSTOM_MODEL_SENTINEL = '__custom__';

export const PROVIDER_INFO: Record<
  AIProvider,
  {
    label: string;
    keyHint: string;
    color: string;
    bgColor: string;
    borderColor: string;
    models: { value: string; label: string }[];
  }
> = {
  claude: {
    label: 'Claude (Anthropic)',
    keyHint: 'sk-ant-...',
    color: 'text-orange-700',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
    models: [
      { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (Latest)' },
      { value: 'claude-opus-5-5', label: 'Claude Opus 5.5 (Flagship)' },
      { value: 'claude-fable-5-2', label: 'Claude Fable 5.2 (Mythos tier)' },
      { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (Fast)' },
      { value: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5 (Stable)' },
      { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
      { value: CUSTOM_MODEL_SENTINEL, label: 'Custom model ID...' }
    ]
  },
  gemini: {
    label: 'Gemini (Google)',
    keyHint: 'AIza...',
    color: 'text-blue-700',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    models: [
      { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Latest)' },
      { value: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro (Reasoning)' },
      { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fast)' },
      { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Stable)' },
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Stable)' },
      { value: CUSTOM_MODEL_SENTINEL, label: 'Custom model ID...' }
    ]
  },
  chatgpt: {
    label: 'ChatGPT (OpenAI)',
    keyHint: 'sk-...',
    color: 'text-green-700',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    models: [
      { value: 'gpt-4.1', label: 'GPT-4.1 (Recommended)' },
      { value: 'gpt-5', label: 'GPT-5 (Flagship)' },
      { value: 'gpt-4.1-mini', label: 'GPT-4.1 Mini (Fast)' },
      { value: 'gpt-4.1-nano', label: 'GPT-4.1 Nano (Ultra-Fast)' },
      { value: 'o4-mini', label: 'o4-mini (Reasoning)' },
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Stable)' },
      { value: 'gpt-4o', label: 'GPT-4o (Stable)' },
      { value: CUSTOM_MODEL_SENTINEL, label: 'Custom model ID...' }
    ]
  },
  openrouter: {
    label: 'OpenRouter (Multi-Model)',
    keyHint: 'sk-or-v1-...',
    color: 'text-purple-700',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
    models: [
      { value: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended)' },
      { value: 'google/gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { value: 'anthropic/claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
      { value: 'anthropic/claude-sonnet-4.5', label: 'Claude Sonnet 4.5' },
      { value: 'openai/gpt-5', label: 'GPT-5' },
      { value: 'openai/gpt-4.1', label: 'GPT-4.1' },
      { value: 'openai/gpt-4o-mini', label: 'GPT-4o Mini' },
      { value: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek V3' },
      { value: 'openrouter/auto', label: 'OpenRouter Auto' },
      { value: CUSTOM_MODEL_SENTINEL, label: 'Custom model ID...' }
    ]
  }
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string; highlight: string }> = {
  direct_quotation: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', highlight: 'rgba(239,68,68,' },
  allusion: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', highlight: 'rgba(147,51,234,' },
  echo: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', highlight: 'rgba(99,102,241,' },
  paraphrase: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', highlight: 'rgba(245,158,11,' },
  structural_parallel: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', highlight: 'rgba(20,184,166,' },
  thematic_reuse: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200', highlight: 'rgba(6,182,212,' },
  formulaic_language: { bg: 'bg-lime-50', text: 'text-lime-700', border: 'border-lime-200', highlight: 'rgba(132,204,22,' },
  other: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200', highlight: 'rgba(156,163,175,' }
};

function confidenceToColor(confidence: number, categoryType: string): string {
  const base = CATEGORY_COLORS[categoryType]?.highlight || 'rgba(156,163,175,';
  const alpha = Math.max(0.15, Math.min(0.55, (confidence / 100) * 0.6));
  return `${base}${alpha.toFixed(2)})`;
}

function confidenceToBorderColor(confidence: number, categoryType: string): string {
  const base = CATEGORY_COLORS[categoryType]?.highlight || 'rgba(156,163,175,';
  const alpha = Math.max(0.4, Math.min(0.9, confidence / 100));
  return `${base}${alpha.toFixed(2)})`;
}

const ConfidenceBar: React.FC<{ value: number; categoryType: string }> = ({ value, categoryType }) => {
  const color = confidenceToBorderColor(value, categoryType);
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
      {/* the figure in solid ink: the category's translucent colour (kept for the bar) fell below 4.5:1 */}
      <span className="text-[0.71875rem] font-bold font-mono text-gray-700">{value}%</span>
    </div>
  );
};

const HelpButton = ({ topic, onClick }: { topic: string; onClick: (topic: string) => void }) => {
  const L = useTx();
  const lang = useLang();
  // named by its topic, like the other "?" buttons (App.tsx), so that a screen reader can tell them apart
  const title = getHelpContent(lang)[topic]?.title;
  const name = title ? L('help.of', { t: title }) : L('viz.help');
  return (
  <button
    type="button"
    onClick={() => onClick(topic)}
    className="text-slate-200 hover:text-white transition-colors ml-1"
    title={name}
    aria-label={name}
    aria-haspopup="dialog"
    data-testid={`help-${topic}`}
  >
    <svg className="w-3.5 h-3.5 inline-block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </button>
  );
};

const MatchCard: React.FC<{ match: AIIntertextualityMatch; index: number; lang?: Language }> = ({ match, index, lang = 'en' as Language }) => {
  const [expanded, setExpanded] = useState(false);
  const colors = CATEGORY_COLORS[match.category.type] || CATEGORY_COLORS.other;
  const bgHighlight = confidenceToColor(match.confidence, match.category.type);
  const borderHighlight = confidenceToBorderColor(match.confidence, match.category.type);

  return (
    <div
      className="rounded-md transition-all cursor-pointer overflow-hidden"
      style={{
        border: `2px solid ${borderHighlight}`,
        boxShadow: expanded ? `0 2px 12px ${bgHighlight}` : 'none'
      }}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="h-1" style={{ background: `linear-gradient(to right, ${borderHighlight} ${match.confidence}%, transparent ${match.confidence}%)` }} />

      <div className="px-4 py-3 flex items-start justify-between gap-3" style={{ backgroundColor: expanded ? bgHighlight : 'white' }}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[0.6875rem] font-mono font-bold text-gray-500">#{index + 1}</span>
            <span className={`text-[0.71875rem] font-bold uppercase px-2 py-0.5 rounded-sm ${colors.bg} ${colors.text} ${colors.border} border`}>
              {match.category.label}
            </span>
            {match.possibleSource && (
              <span className="text-[0.6875rem] px-1.5 py-0.5 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-sm font-mono">{t(lang, 'ext. source')}</span>
            )}
          </div>
          <div className="text-[0.75rem] font-coptic text-academic-blue leading-snug line-clamp-2" dir="auto">
            "{match.sourcePassage}"
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <ConfidenceBar value={match.confidence} categoryType={match.category.type} />
          <svg className={`w-3.5 h-3.5 text-gray-500 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t pt-3" style={{ borderColor: borderHighlight, backgroundColor: bgHighlight }}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-[0.6875rem] font-bold uppercase text-gray-500 mb-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: borderHighlight }}></span>
                {tx(lang, 'wit.a')}
              </div>
              <div className="text-[0.75rem] font-coptic p-3 rounded-sm border leading-relaxed bg-white/80" style={{ borderColor: borderHighlight }} dir="auto">
                {match.sourcePassage}
              </div>
            </div>
            <div>
              <div className="text-[0.6875rem] font-bold uppercase text-gray-500 mb-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: borderHighlight }}></span>
                {tx(lang, 'wit.b')}
              </div>
              <div className="text-[0.75rem] font-coptic p-3 rounded-sm border leading-relaxed bg-white/80" style={{ borderColor: borderHighlight }} dir="auto">
                {match.targetPassage}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 py-1">
            <span className="text-[0.6875rem] font-bold uppercase text-gray-500 shrink-0">{t(lang, 'Confidence')}</span>
            <div className="flex-1 h-3 bg-white/70 rounded-full overflow-hidden border" style={{ borderColor: borderHighlight }}>
              <div
                className="h-full rounded-full transition-all flex items-center justify-end pr-1"
                style={{ width: `${match.confidence}%`, backgroundColor: borderHighlight }}
              >
                <span className="text-[0.6875rem] font-bold text-white drop-shadow">{match.confidence}%</span>
              </div>
            </div>
          </div>

          <div>
            <div className="text-[0.6875rem] font-bold uppercase text-gray-500 mb-1">{t(lang, 'Scholarly Assessment')}</div>
            <div className="text-[0.75rem] text-gray-800 leading-relaxed font-sans bg-white/80 p-3 rounded-sm border" style={{ borderColor: borderHighlight }}>
              {match.explanation}
            </div>
          </div>
          {match.possibleSource && (
            <div>
              <div className="text-[0.6875rem] font-bold uppercase text-yellow-700 mb-1">{t(lang, 'Possible External Source')}</div>
              <div className="text-[0.75rem] text-yellow-900 bg-yellow-50 p-2 rounded-sm border border-yellow-200 font-sans italic">
                {match.possibleSource}
              </div>
            </div>
          )}
          <div className="text-[0.6875rem] text-gray-500 italic font-sans">
            {match.category.description}
          </div>
        </div>
      )}
    </div>
  );
};

const ConfidenceChart: React.FC<{ matches: AIIntertextualityMatch[] }> = ({ matches }) => {
  if (matches.length === 0) return null;
  const buckets = [0, 0, 0, 0, 0];
  matches.forEach(m => {
    const idx = Math.min(4, Math.floor(m.confidence / 20));
    buckets[idx]++;
  });
  const max = Math.max(...buckets, 1);
  const labels = ['0-20', '20-40', '40-60', '60-80', '80-100'];
  const colors = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#10b981'];

  return (
    <div className="flex items-end gap-1 h-12 min-w-[130px]">
      {buckets.map((count, i) => (
        <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
          <div
            className="w-full rounded-t-sm transition-all"
            style={{ height: `${(count / max) * 36}px`, backgroundColor: colors[i], minHeight: count > 0 ? '4px' : '0' }}
          />
          <span className="text-[0.6875rem] text-gray-500 font-mono">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
};

const CategorySummary: React.FC<{ matches: AIIntertextualityMatch[] }> = ({ matches }) => {
  const counts: Record<string, number> = {};
  matches.forEach(m => { counts[m.category.type] = (counts[m.category.type] || 0) + 1; });
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([cat, count]) => {
        const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.other;
        const catInfo = INTERTEXTUALITY_CATEGORIES[cat];
        return (
          <div key={cat} className={`text-[0.6875rem] font-bold uppercase px-2 py-1 rounded-sm ${colors.bg} ${colors.text} ${colors.border} border flex items-center gap-1`}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: `${colors.highlight}0.7)` }}></span>
            {catInfo?.label || cat}: {count}
          </div>
        );
      })}
    </div>
  );
};

const ResultView: React.FC<{
  result: AIAnalysisResult;
  lang?: Language;
  onRetry?: (provider: AIProvider) => void;
  isRetrying?: boolean;
}> = ({ result, lang = 'en' as Language, onRetry, isRetrying }) => {
  const info = PROVIDER_INFO[result.provider];
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const filteredMatches = filterCategory === 'all'
    ? result.matches
    : result.matches.filter(m => m.category.type === filterCategory);

  const categoryCounts: Record<string, number> = {};
  result.matches.forEach(m => {
    categoryCounts[m.category.type] = (categoryCounts[m.category.type] || 0) + 1;
  });

  if (result.error) {
    return (
      <div className={`border rounded-md p-4 ${info.borderColor} ${info.bgColor}`}>
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className={`text-xs font-bold ${info.color}`}>{info.label}</span>
            <span className="text-[0.71875rem] font-mono text-gray-500 ml-2">({result.model})</span>
          </div>
          {onRetry && (
            <button
              onClick={() => onRetry(result.provider)}
              disabled={isRetrying}
              className="px-3 py-1 bg-white border border-gray-300 hover:border-academic-blue text-academic-blue text-[0.71875rem] font-bold uppercase rounded transition-colors disabled:opacity-50"
            >
              {isRetrying ? 'Retrying...' : '↻ Retry'}
            </button>
          )}
        </div>
        <div className="text-xs text-red-700 bg-red-50 p-3 rounded border border-red-200 font-mono break-words whitespace-pre-wrap">
          {result.error}
        </div>
        {result.overallAssessment && (
          <details className="mt-3">
            <summary className="text-[0.71875rem] text-gray-500 cursor-pointer hover:text-gray-700 font-semibold">Show raw API output</summary>
            <div className="text-[0.75rem] mt-2 text-gray-600 font-mono bg-white p-3 rounded border border-gray-200 whitespace-pre-wrap max-h-60 overflow-y-auto">
              {result.overallAssessment}
            </div>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {result.warning && (
        <div className="bg-amber-50 border border-amber-300 text-amber-800 px-4 py-2.5 rounded-md text-xs flex items-center justify-between gap-2">
          <span>⚠ {result.warning}</span>
          {onRetry && (
            <button onClick={() => onRetry(result.provider)} className="text-[0.71875rem] font-bold underline shrink-0">
              Retry
            </button>
          )}
        </div>
      )}

      {/* Provider header with stats */}
      <div className={`border rounded-md p-4 ${info.borderColor} ${info.bgColor}`}>
        <div className="flex justify-between items-start mb-3">
          <div>
            <div className={`text-xs font-bold ${info.color} uppercase tracking-wider`}>{info.label}</div>
            <div className="text-[0.6875rem] text-gray-500 font-mono mt-0.5">{result.model} • {new Date(result.timestamp).toLocaleTimeString()}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold font-serif text-academic-blue">{result.matches.length}</div>
            <div className="text-[0.6875rem] uppercase text-gray-500 font-bold tracking-wider">matches</div>
          </div>
        </div>
        {result.summary && (
          <div className="text-[0.8125rem] text-gray-700 leading-relaxed font-sans mb-3">{result.summary}</div>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <CategorySummary matches={result.matches} />
          <ConfidenceChart matches={result.matches} />
        </div>
      </div>

      {/* Category filter */}
      {result.matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setFilterCategory('all')}
            className={`text-[0.6875rem] px-2 py-1 rounded-sm border transition-all font-bold uppercase ${filterCategory === 'all' ? 'bg-academic-blue text-white border-academic-blue' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'}`}
          >
            {t(lang, 'All Categories')} ({result.matches.length})
          </button>
          {Object.entries(categoryCounts).map(([cat, count]) => {
            const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.other;
            const catInfo = INTERTEXTUALITY_CATEGORIES[cat];
            return (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`text-[0.6875rem] px-2 py-1 rounded-sm border transition-all font-bold uppercase ${filterCategory === cat ? `${colors.bg} ${colors.text} ${colors.border} ring-1 ring-current` : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'}`}
              >
                {catInfo?.label || cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Matches */}
      <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1 custom-scrollbar">
        {filteredMatches.map((m, idx) => (
          <MatchCard key={m.id} match={m} index={idx} lang={lang} />
        ))}
        {filteredMatches.length === 0 && (
          <div className="text-xs text-gray-500 text-center py-6">
            {result.matches.length > 0 ? t(lang, 'No matches in this category.') : 'No intertextual parallels identified.'}
          </div>
        )}
      </div>

      {/* Overall assessment */}
      {result.overallAssessment && (
        <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
          <div className="text-[0.6875rem] font-bold uppercase text-gray-500 tracking-widest mb-2">{t(lang, 'Scholarly Assessment')}</div>
          <div className="text-[0.8125rem] text-gray-700 leading-relaxed font-sans whitespace-pre-wrap">
            {result.overallAssessment}
          </div>
        </div>
      )}
    </div>
  );
};

const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({
  sourceText,
  targetText,
  onHelpClick,
  collationTrigger,
  lang = 'en' as Language,
  onResultChange,
  evidence,
  autoRun = false,
  autoRunPref = false,
  onAutoRunPrefChange,
  onCollapse
}) => {
  const autoRunRef = useRef(autoRun);
  autoRunRef.current = autoRun;
  // ICoMa's findings, read at call time (the collation may finish a render later)
  const evidenceRef = useRef(evidence);
  evidenceRef.current = evidence;
  const [grounded, setGrounded] = useState(true);
  // Keys, enabled flags and the "remember in this tab" choice live in the shared key
  // store, so the first-run setup screen and this panel always agree.
  const keyState = useKeyStore();
  const apiKeys = keyState.keys;
  const enabledProviders = keyState.enabled;
  const rememberSession = keyState.remember;
  const setEnabledProviders = (next: Record<AIProvider, boolean> | ((prev: Record<AIProvider, boolean>) => Record<AIProvider, boolean>)) =>
    keyStore.setEnabled(typeof next === 'function' ? next : () => next);
  const setRememberSession = keyStore.setRemember;

  const [selectedModels, setSelectedModels] = useState<Record<AIProvider, string>>(() => {
    const pm = keyStore.get().preferredModel;
    const pick = (p: AIProvider) => (pm[p] && PROVIDER_INFO[p].models.some(o => o.value === pm[p]) ? pm[p]! : DEFAULT_MODELS[p]);
    return { claude: pick('claude'), gemini: pick('gemini'), chatgpt: pick('chatgpt'), openrouter: pick('openrouter') };
  });
  // A model picked later on the setup screen (reopened from the header) is applied here too
  const preferredModelSig = JSON.stringify(keyState.preferredModel);
  useEffect(() => {
    const pm = keyState.preferredModel;
    setSelectedModels(prev => {
      let changed = false;
      const next = { ...prev };
      (Object.keys(pm) as AIProvider[]).forEach(p => {
        const m = pm[p];
        if (!m || next[p] === m || (next[p] === CUSTOM_MODEL_SENTINEL && customModelsRef.current[p] === m)) return;
        if (PROVIDER_INFO[p].models.some(o => o.value === m)) next[p] = m;
        else { next[p] = CUSTOM_MODEL_SENTINEL; setCustomModels(c => ({ ...c, [p]: m })); }
        changed = true;
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredModelSig]);

  const [customModels, setCustomModels] = useState<Record<AIProvider, string>>({
    claude: '',
    gemini: '',
    chatgpt: '',
    openrouter: ''
  });
  const customModelsRef = useRef(customModels);
  customModelsRef.current = customModels;


  const [responseLang, setResponseLang] = useState<string>('auto');
  const [results, setResults] = useState<AIAnalysisResult[]>([]);
  const resultsRef = useRef(results);
  resultsRef.current = results;
  /** The collation has been run again since the analysis shown, and it was not run again with it. */
  const [stale, setStale] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [retryingProvider, setRetryingProvider] = useState<AIProvider | null>(null);
  const [activeTab, setActiveTab] = useState<AIProvider | 'all'>('all');
  const [showConfig, setShowConfig] = useState(true);
  const [showApiKeys, setShowApiKeys] = useState<Record<AIProvider, boolean>>({
    claude: false,
    gemini: false,
    chatgpt: false,
    openrouter: false
  });
  const [testStatus, setTestStatus] = useState<Record<AIProvider, { loading: boolean; result?: ConnectionTestResult }>>({
    claude: { loading: false },
    gemini: { loading: false },
    chatgpt: { loading: false },
    openrouter: { loading: false }
  });
  const [liveModels, setLiveModels] = useState<Record<AIProvider, { value: string; label: string }[]>>({
    claude: [],
    gemini: [],
    chatgpt: [],
    openrouter: []
  });
  const [fetchingModels, setFetchingModels] = useState<Record<AIProvider, boolean>>({
    claude: false,
    gemini: false,
    chatgpt: false,
    openrouter: false
  });

  const abortControllerRef = useRef<AbortController | null>(null);


  const getEffectiveModel = useCallback(
    (p: AIProvider) =>
      selectedModels[p] === CUSTOM_MODEL_SENTINEL
        ? customModels[p].trim() || DEFAULT_MODELS[p]
        : selectedModels[p],
    [selectedModels, customModels]
  );

  const activeProviders = (Object.keys(enabledProviders) as AIProvider[]).filter(
    p => enabledProviders[p] && apiKeys[p].trim().length > 0
  );

  const effectiveLang = responseLang === 'auto' ? lang : responseLang;

  const handleKeyChange = (provider: AIProvider, val: string) => {
    // Auto-enable provider when a key is pasted/entered
    keyStore.setKey(provider, val, { enable: val.trim().length > 0 ? true : enabledProviders[provider] });
    setTestStatus(prev => ({ ...prev, [provider]: { loading: false } }));
  };

  const handleTestConnection = async (provider: AIProvider) => {
    setTestStatus(prev => ({ ...prev, [provider]: { loading: true } }));
    const res = await testProviderConnection({
      provider,
      apiKey: apiKeys[provider],
      model: getEffectiveModel(provider)
    });
    if (res.ok && res.resolvedModel) {
      const known = PROVIDER_INFO[provider].models.some(m => m.value === res.resolvedModel);
      if (known) {
        setSelectedModels(prev => ({ ...prev, [provider]: res.resolvedModel! }));
      } else {
        setSelectedModels(prev => ({ ...prev, [provider]: CUSTOM_MODEL_SENTINEL }));
        setCustomModels(prev => ({ ...prev, [provider]: res.resolvedModel! }));
      }
    }
    setTestStatus(prev => ({ ...prev, [provider]: { loading: false, result: res } }));
  };

  const handleFetchModels = async (provider: AIProvider) => {
    if (!apiKeys[provider].trim()) return;
    setFetchingModels(prev => ({ ...prev, [provider]: true }));
    try {
      const models = await fetchLiveModels(provider, apiKeys[provider]);
      if (models.length > 0) {
        setLiveModels(prev => ({ ...prev, [provider]: models }));
        setSelectedModels(prev => ({ ...prev, [provider]: models[0].value }));
        setTestStatus(prev => ({
          ...prev,
          [provider]: { loading: false, result: { ok: true, message: `Loaded ${models.length} live models`, latencyMs: 0 } }
        }));
      }
    } catch (err: any) {
      setTestStatus(prev => ({
        ...prev,
        [provider]: { loading: false, result: { ok: false, message: err?.message || String(err), latencyMs: 0 } }
      }));
    } finally {
      setFetchingModels(prev => ({ ...prev, [provider]: false }));
    }
  };

  const handleMoveKey = (from: AIProvider, to: AIProvider) => {
    const key = sanitizeApiKey(apiKeys[from]);
    keyStore.setKeys(prev => ({ ...prev, [from]: '', [to]: key }));
    keyStore.setEnabled(prev => ({ ...prev, [from]: false, [to]: true }));
    setTestStatus(prev => ({ ...prev, [from]: { loading: false }, [to]: { loading: false } }));
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const runAnalysis = useCallback(async () => {
    if (activeProviders.length === 0) return;
    if (!sourceText.trim() || !targetText.trim()) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setResults([]);
    setStale(false);

    const ev = grounded && evidenceRef.current ? evidenceRef.current() : undefined;
    const configs: AIProviderConfig[] = activeProviders.map(p => ({
      provider: p,
      apiKey: apiKeys[p].trim(),
      model: getEffectiveModel(p),
      responseLanguage: effectiveLang,
      evidence: ev
    }));

    try {
      const res = await runMultiProviderAnalysis(configs, sourceText, targetText, controller.signal);
      setResults(res);
      onResultChange?.(res);
      // Keep config visible if every provider errored so the user can fix keys/models easily
      const allFailed = res.every(r => Boolean(r.error));
      if (!allFailed) setShowConfig(false);
      if (res.length === 1) {
        setActiveTab(res[0].provider);
      } else {
        setActiveTab('all');
      }
    } catch (e) {
      console.error('AI Analysis failed:', e);
    } finally {
      setIsAnalyzing(false);
    }
  }, [activeProviders, apiKeys, getEffectiveModel, effectiveLang, sourceText, targetText, onResultChange, grounded]);

  const handleRetryProvider = async (provider: AIProvider) => {
    if (!sourceText.trim() || !targetText.trim() || !apiKeys[provider].trim()) return;
    setRetryingProvider(provider);
    try {
      const updated = await runAIAnalysis(
        {
          provider,
          apiKey: apiKeys[provider].trim(),
          model: getEffectiveModel(provider),
          responseLanguage: effectiveLang,
          evidence: grounded && evidenceRef.current ? evidenceRef.current() : undefined
        },
        sourceText,
        targetText
      ).catch(err => ({
        provider,
        model: getEffectiveModel(provider),
        summary: '',
        matches: [],
        overallAssessment: '',
        timestamp: Date.now(),
        error: (err as Error).message
      } as AIAnalysisResult));

      setResults(prev => {
        const next = prev.map(r => (r.provider === provider ? updated : r));
        onResultChange?.(next);
        return next;
      });
    } finally {
      setRetryingProvider(null);
    }
  };

  const runAnalysisRef = useRef(runAnalysis);
  runAnalysisRef.current = runAnalysis;
  // Auto re-run AI analysis when collation engine runs (if providers are configured)
  const prevTrigger = useRef(collationTrigger);
  useEffect(() => {
    if (collationTrigger !== undefined && collationTrigger > 0 && collationTrigger !== prevTrigger.current) {
      prevTrigger.current = collationTrigger;
      if (autoRunRef.current && activeProviders.length > 0 && sourceText.trim() && targetText.trim()) {
        const timer = window.setTimeout(() => runAnalysisRef.current(), 400);
        return () => window.clearTimeout(timer);
      }
      // Nothing is sent without the reader's say: an analysis on screen is marked as older than the collation
      if (resultsRef.current.length > 0) setStale(true);
    }
  }, [collationTrigger]);

  const missingTexts = !sourceText.trim() || !targetText.trim();
  const missingProviders = activeProviders.length === 0;

  return (
    <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-academic-blue to-academic-lightBlue px-6 py-4 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-white font-serif font-bold text-lg tracking-tight flex items-center gap-2">
            <svg className="w-5 h-5 text-amber-300" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
            {tx(lang, 'ai.dock.title')}
            {onHelpClick && <HelpButton topic="aiIntertextuality" onClick={onHelpClick} />}
          </h2>
          <div className="text-[0.71875rem] text-slate-300 uppercase tracking-wider mt-0.5 flex items-center gap-1">
            {tx(lang, 'aip.subtitle')}
            {onHelpClick && <HelpButton topic="aiIntertextualityMethod" onClick={onHelpClick} />}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {results.length > 0 && (
            <button
              onClick={() => setShowConfig(!showConfig)}
              data-testid="aip-toggle-config"
              aria-expanded={showConfig}
              className="text-[0.71875rem] px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors uppercase tracking-wider"
            >
              {showConfig ? tx(lang, 'aip.hideConfig') : tx(lang, 'aip.showConfig')}
            </button>
          )}
          {onCollapse && (
            <button
              onClick={onCollapse}
              data-testid="ai-collapse"
              title={tx(lang, 'ai.dock.hide')}
              className="text-[0.71875rem] px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors uppercase tracking-wider"
            >
              ▴ {tx(lang, 'ui.collapse')}
            </button>
          )}
        </div>
      </div>

      {/* Configuration */}
      {showConfig && (
        <div className="p-5 sm:p-6 border-b border-gray-200 bg-gray-50/60">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {(Object.keys(PROVIDER_INFO) as AIProvider[]).map(provider => {
              const info = PROVIDER_INFO[provider];
              const isEnabled = enabledProviders[provider];
              const isCustom = selectedModels[provider] === CUSTOM_MODEL_SENTINEL;
              const status = testStatus[provider];

              return (
                <div
                  key={provider}
                  className={`border rounded-md p-4 transition-all ${
                    isEnabled ? `${info.borderColor} ${info.bgColor} shadow-sm` : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={e => setEnabledProviders({ ...enabledProviders, [provider]: e.target.checked })}
                        className="w-4 h-4 accent-academic-gold cursor-pointer"
                      />
                      <span className={`text-[0.75rem] font-bold uppercase tracking-wider ${info.color}`}>{info.label}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleTestConnection(provider)}
                      disabled={status.loading || !apiKeys[provider].trim()}
                      className="text-[0.71875rem] px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-academic-blue text-gray-600 hover:text-academic-blue font-semibold transition-colors disabled:opacity-40"
                      title={tx(lang, 'aip.verify')}
                    >
                      {status.loading ? tx(lang, 'aip.testing') : tx(lang, 'aip.test')}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[0.6875rem] uppercase font-bold text-gray-500 block mb-1">{tx(lang, 'aip.key')}</label>
                      <div className="relative">
                        <input
                          type={showApiKeys[provider] ? 'text' : 'password'}
                          aria-label={`${tx(lang, 'aip.key')} (${info.label})`}
                          value={apiKeys[provider]}
                          onChange={e => handleKeyChange(provider, e.target.value)}
                          placeholder={tx(lang, 'aip.keyPh', { h: info.keyHint })}
                          className="w-full p-2 pr-8 text-[0.75rem] font-mono border border-gray-200 rounded bg-white focus:ring-2 focus:ring-academic-gold/25 focus:border-academic-gold outline-none"
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKeys({ ...showApiKeys, [provider]: !showApiKeys[provider] })}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-600"
                          title={showApiKeys[provider] ? tx(lang, 'aip.hide') : tx(lang, 'aip.show')}
                          aria-label={showApiKeys[provider] ? tx(lang, 'aip.hide') : tx(lang, 'aip.show')}
                        >
                          {showApiKeys[provider] ? (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[0.6875rem] uppercase font-bold text-gray-500">{tx(lang, 'aip.model')}</label>
                        <button
                          type="button"
                          onClick={() => handleFetchModels(provider)}
                          disabled={fetchingModels[provider] || !apiKeys[provider].trim()}
                          className="text-[0.6875rem] text-academic-blue hover:underline font-semibold disabled:opacity-35"
                          title={tx(lang, 'aip.fetchHint')}
                        >
                          {fetchingModels[provider] ? tx(lang, 'aip.fetching') : tx(lang, 'aip.fetch')}
                        </button>
                      </div>
                      <select
                        aria-label={`${tx(lang, 'aip.model')} (${info.label})`}
                        value={selectedModels[provider]}
                        onChange={e => {
                          setSelectedModels({ ...selectedModels, [provider]: e.target.value });
                          setTestStatus(prev => ({ ...prev, [provider]: { loading: false } }));
                        }}
                        className="w-full p-2 text-[0.75rem] border border-gray-200 rounded bg-white focus:ring-2 focus:ring-academic-gold/25 outline-none"
                      >
                        {liveModels[provider].length > 0 && (
                          <optgroup label="Live from API">
                            {liveModels[provider].map(m => (
                              <option key={`live-${m.value}`} value={m.value}>{m.label}</option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Presets">
                          {info.models.map(m => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                          ))}
                        </optgroup>
                      </select>
                      {isCustom && (
                        <input
                          type="text"
                          value={customModels[provider]}
                          onChange={e => setCustomModels({ ...customModels, [provider]: e.target.value })}
                          placeholder={`e.g. ${DEFAULT_MODELS[provider]}`}
                          className="w-full mt-1.5 p-1.5 text-[0.75rem] font-mono border border-gray-300 rounded bg-white focus:border-academic-blue outline-none"
                        />
                      )}
                    </div>

                    {(() => {
                      const suggested = detectKeyProviderMismatch(provider, apiKeys[provider]);
                      if (!suggested) return null;
                      return (
                        <div className="text-[0.71875rem] p-2 rounded border bg-amber-50 border-amber-300 text-amber-800 flex items-center justify-between gap-2">
                          <span>このキーは <strong>{PROVIDER_INFO[suggested].label}</strong> 用のようです。</span>
                          <button
                            type="button"
                            onClick={() => handleMoveKey(provider, suggested)}
                            className="px-2 py-0.5 rounded bg-amber-600 text-white font-bold shrink-0 hover:bg-amber-700"
                          >
                            移動する
                          </button>
                        </div>
                      );
                    })()}

                    {status.result && (
                      <div
                        className={`text-[0.71875rem] p-2 rounded border font-mono break-words ${
                          status.result.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        {status.result.ok
                          ? `✓ ${status.result.message} (${status.result.latencyMs}ms)`
                          : `✕ ${status.result.message}`}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Options & Run Bar */}
          <div className="mt-4 pt-4 border-t border-gray-200/80 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-[0.75rem] text-gray-600">
              <label className="flex items-center gap-1.5">
                <span className="text-[0.71875rem] font-bold uppercase text-gray-500">{tx(lang, 'aip.outLang')}</span>
                <select
                  value={responseLang}
                  onChange={e => setResponseLang(e.target.value)}
                  className="text-[0.75rem] bg-white border border-gray-200 rounded px-2 py-1 focus:outline-none focus:border-academic-blue"
                >
                  <option value="auto">Auto (UI: {lang.toUpperCase()})</option>
                  <option value="en">English</option>
                  <option value="ja">日本語</option>
                  <option value="zh">中文</option>
                  <option value="ko">한국어</option>
                  <option value="de">Deutsch</option>
                  <option value="it">Italiano</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer text-[0.71875rem] text-gray-500">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={e => setRememberSession(e.target.checked)}
                  className="accent-academic-gold cursor-pointer"
                />
                <span data-testid="aip-remember">{tx(lang, 'aip.remember')}</span>
              </label>

              {onAutoRunPrefChange && (
                <label className="flex items-start gap-1.5 cursor-pointer text-[0.71875rem] text-gray-600" data-testid="aip-autorun">
                  <input
                    type="checkbox"
                    checked={autoRunPref}
                    onChange={e => onAutoRunPrefChange(e.target.checked)}
                    aria-describedby="aip-autorun-note"
                    className="accent-academic-gold cursor-pointer mt-px"
                  />
                  <span>
                    <b>{tx(lang, 'aip.autorun')}</b>
                    <span id="aip-autorun-note" data-testid="aip-autorun-note" className="block text-gray-500">
                      {tx(lang, autoRunPref ? 'aip.autorun.on' : 'aip.autorun.off')}
                    </span>
                  </span>
                </label>
              )}

              <label
                className={`flex items-start gap-1.5 text-[0.71875rem] ${evidence ? 'cursor-pointer text-gray-600' : 'text-gray-500'}`}
                title={tx(lang, 'aia.grounded.note')}
                data-testid="aia-grounded"
              >
                <input
                  type="checkbox"
                  checked={grounded && !!evidence}
                  disabled={!evidence}
                  onChange={e => setGrounded(e.target.checked)}
                  className="accent-academic-gold cursor-pointer mt-px"
                />
                <span>
                  <b>{tx(lang, 'aia.grounded')}</b>
                  {!evidence && <span> — {tx(lang, 'aia.grounded.none')}</span>}
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              {isAnalyzing && (
                <button
                  onClick={handleCancel}
                  className="px-4 py-3 bg-white border border-red-300 text-red-600 font-bold uppercase tracking-wider text-[0.75rem] rounded-md hover:bg-red-50 transition-colors"
                >
                  {tx(lang, 'aip.cancel')}
                </button>
              )}
              <button
                onClick={runAnalysis}
                data-testid="aip-run"
                disabled={isAnalyzing || missingProviders || missingTexts}
                className="px-7 py-3 bg-academic-gold text-white font-bold uppercase tracking-[0.15em] text-[0.75rem] rounded-md hover:bg-academic-blue hover:shadow-lg transition-all active:scale-[0.98] shadow-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    {tx(lang, 'aip.analyzing', { n: activeProviders.length })}
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                    {tx(lang, 'aip.run')}
                  </>
                )}
              </button>
            </div>
          </div>

          {(missingTexts || missingProviders) && (
            <div className="mt-2.5 text-[0.71875rem] text-amber-700 font-sans">
              {missingTexts
                ? `※ ${tx(lang, 'ai.needTexts')}`
                : `※ ${tx(lang, 'ai.needKey')}`}
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="p-6">
          {stale && !isAnalyzing && (
            <div role="status" data-testid="aip-stale" className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-[0.75rem] text-amber-900">
              <span className="flex-1 min-w-[12rem]">{tx(lang, 'aip.stale')}</span>
              <button
                type="button"
                onClick={runAnalysis}
                disabled={missingProviders || missingTexts}
                data-testid="aip-stale-run"
                className="px-3 py-1.5 rounded bg-academic-blue text-white text-[0.75rem] font-semibold hover:bg-academic-lightBlue disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {tx(lang, 'aip.stale.run')}
              </button>
            </div>
          )}
          {results.length > 1 && (
            <div className="flex flex-wrap gap-1 mb-6 border-b border-gray-200 pb-2">
              <button
                onClick={() => setActiveTab('all')}
                className={`text-[0.71875rem] px-4 py-2 rounded-t-sm font-bold uppercase tracking-wider transition-all ${activeTab === 'all' ? 'bg-academic-blue text-white' : 'text-gray-500 hover:text-academic-blue hover:bg-gray-50'}`}
              >
                Comparative View
              </button>
              {results.map(r => {
                const info = PROVIDER_INFO[r.provider];
                return (
                  <button
                    key={r.provider}
                    onClick={() => setActiveTab(r.provider)}
                    className={`text-[0.71875rem] px-4 py-2 rounded-t-sm font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 ${activeTab === r.provider ? `${info.bgColor} ${info.color}` : 'text-gray-500 hover:text-academic-blue hover:bg-gray-50'}`}
                  >
                    {info.label}
                    {r.error ? (
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    ) : (
                      <span className="text-[0.6875rem] font-mono">({r.matches.length})</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'all' && results.length > 1 && (
            <div className="space-y-6">
              <div className="overflow-x-auto">
                <table className="w-full text-[0.75rem] font-sans">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3 text-[0.6875rem] uppercase text-gray-500 font-bold tracking-wider">Metric</th>
                      {results.map(r => (
                        <th key={r.provider} className={`text-left py-2 px-3 text-[0.6875rem] uppercase font-bold tracking-wider ${PROVIDER_INFO[r.provider].color}`}>
                          {PROVIDER_INFO[r.provider].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100">
                      <td className="py-2 px-3 text-gray-500 font-bold">Total Matches</td>
                      {results.map(r => (
                        <td key={r.provider} className="py-2 px-3 font-bold text-academic-blue">{r.error ? '—' : r.matches.length}</td>
                      ))}
                    </tr>
                    {Object.entries(INTERTEXTUALITY_CATEGORIES).map(([cat, catInfo]) => {
                      const hasAny = results.some(r => r.matches.some(m => m.category.type === cat));
                      if (!hasAny) return null;
                      const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.other;
                      return (
                        <tr key={cat} className="border-b border-gray-50">
                          <td className={`py-1.5 px-3 ${colors.text} font-bold`}>{catInfo.label}</td>
                          {results.map(r => (
                            <td key={r.provider} className="py-1.5 px-3 font-mono">
                              {r.error ? '—' : r.matches.filter(m => m.category.type === cat).length || '—'}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                    <tr className="border-b border-gray-100">
                      <td className="py-2 px-3 text-gray-500 font-bold">Avg. Confidence</td>
                      {results.map(r => {
                        if (r.error || r.matches.length === 0) return <td key={r.provider} className="py-2 px-3">—</td>;
                        const avg = r.matches.reduce((sum, m) => sum + m.confidence, 0) / r.matches.length;
                        return <td key={r.provider} className="py-2 px-3 font-bold text-academic-gold">{avg.toFixed(1)}%</td>;
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
              {results.map(r => (
                <ResultView
                  key={r.provider}
                  result={r}
                  lang={lang}
                  onRetry={handleRetryProvider}
                  isRetrying={retryingProvider === r.provider}
                />
              ))}
            </div>
          )}

          {activeTab !== 'all' && (() => {
            const current = results.find(r => r.provider === activeTab) || results[0];
            return (
              <ResultView
                result={current}
                lang={lang}
                onRetry={handleRetryProvider}
                isRetrying={retryingProvider === current.provider}
              />
            );
          })()}
        </div>
      )}

      {/* Empty state */}
      {results.length === 0 && !isAnalyzing && !showConfig && (
        <div className="p-12 text-center">
          <p className="text-xs text-gray-500 uppercase tracking-widest font-bold">{tx(lang, 'aip.none')}</p>
          <p className="text-[0.71875rem] text-gray-500 mt-1">{tx(lang, 'aip.none.hint')}</p>
          <button onClick={() => setShowConfig(true)} className="mt-3 text-[0.71875rem] text-academic-gold hover:text-academic-blue transition-colors underline">
            {tx(lang, 'aip.showConfig')}
          </button>
        </div>
      )}

      {/* Loading state */}
      {isAnalyzing && results.length === 0 && (
        <div className="p-14 text-center">
          <div className="flex justify-center mb-4">
            <svg className="animate-spin h-10 w-10 text-academic-gold" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <p className="text-xs text-academic-blue uppercase tracking-widest font-bold">{tx(lang, 'aip.loading')}</p>
          <p className="text-[0.71875rem] text-gray-500 mt-1">
            {tx(lang, 'aip.loading.hint', { n: activeProviders.length })}
          </p>
        </div>
      )}
    </div>
  );
};

export default AIAnalysisPanel;
