import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AIProvider, ConnectionTestResult } from '../services/aiAnalysisService';
import { DEFAULT_MODELS, sanitizeApiKey, testProviderConnection } from '../services/aiAnalysisService';
import { PROVIDERS, detectProvider, keyStore, markSetup, useKeyStore } from '../services/apiKeyStore';
import type { Language } from '../services/i18n';
import { tx } from '../services/i18nExtra';
import { CUSTOM_MODEL_SENTINEL, PROVIDER_INFO } from './AIAnalysisPanel';

/**
 * First-run screen: enter one key from any of the four providers.
 * Also reopened from the header's AI button (mode = 'settings').
 */
interface Props {
  lang: Language;
  mode: 'first-run' | 'settings';
  onClose: () => void;
}

const META: Record<AIProvider, { name: string; vendor: string; prefix: string; url: string; dot: string }> = {
  claude: { name: 'Claude', vendor: 'Anthropic', prefix: 'sk-ant-…', url: 'https://platform.claude.com/settings/keys', dot: '#c2410c' },
  gemini: { name: 'Gemini', vendor: 'Google', prefix: 'AIza…', url: 'https://aistudio.google.com/app/apikey', dot: '#1d4ed8' },
  chatgpt: { name: 'ChatGPT', vendor: 'OpenAI', prefix: 'sk-…', url: 'https://platform.openai.com/api-keys', dot: '#047857' },
  openrouter: { name: 'OpenRouter', vendor: '', prefix: 'sk-or-v1-…', url: 'https://openrouter.ai/keys', dot: '#6d28d9' },
};

export const providerLabel = (p: AIProvider) => `${META[p].name}`;

const ApiSetupScreen: React.FC<Props> = ({ lang, mode, onClose }) => {
  const store = useKeyStore();
  const initialProvider = keyStore.activeProvider() ?? 'claude';
  const [provider, setProvider] = useState<AIProvider>(initialProvider);
  const [key, setKey] = useState<string>(store.keys[initialProvider] ?? '');
  const [model, setModel] = useState<string>(store.preferredModel[initialProvider] || DEFAULT_MODELS[initialProvider]);
  const [reveal, setReveal] = useState(false);
  const [remember, setRemember] = useState<boolean>(store.remember);
  const [detected, setDetected] = useState<AIProvider | null>(null);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<ConnectionTestResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const models = useMemo(() => PROVIDER_INFO[provider].models.filter(m => m.value !== CUSTOM_MODEL_SENTINEL), [provider]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const chooseProvider = (p: AIProvider, keepKey = false) => {
    setProvider(p);
    setModel(keyStore.get().preferredModel[p] || DEFAULT_MODELS[p]);
    setTest(null);
    if (!keepKey) {
      setKey(keyStore.get().keys[p] ?? '');
      setDetected(null);
    }
  };

  const onKeyChange = (raw: string) => {
    setKey(raw);
    setTest(null);
    const d = detectProvider(raw);
    setDetected(d);
    if (d && d !== provider) chooseProvider(d, true);
  };

  const clean = sanitizeApiKey(key);
  const unrecognised = clean.length > 8 && detectProvider(clean) === null;

  const runTest = async () => {
    if (!clean) return;
    setTesting(true);
    setTest(null);
    try {
      const res = await testProviderConnection({ provider, apiKey: clean, model });
      setTest(res);
      if (res.ok && res.resolvedModel) setModel(res.resolvedModel);
    } catch (e) {
      setTest({ ok: false, message: (e as Error)?.message || String(e), latencyMs: 0 });
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    if (!clean) return;
    keyStore.setRemember(remember);
    keyStore.setKey(provider, clean, { enable: true });
    keyStore.setPreferredModel(provider, model);
    markSetup('done');
    onClose();
  };

  const skip = () => {
    if (mode === 'first-run') markSetup('skip');
    onClose();
  };

  // Esc closes, Enter in the key field saves; keep Tab inside the dialog.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      skip();
    } else if (e.key === 'Tab' && dialogRef.current) {
      const f = dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, a[href]');
      if (f.length === 0) return;
      const first = f[0],
        last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const modelInList = models.some(m => m.value === model);

  return (
    <div
      className="fixed inset-0 z-[120] overflow-y-auto bg-[#1c2836]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-setup-title"
      onKeyDown={onKeyDown}
      data-testid="api-setup"
    >
      <div className="min-h-full flex items-center justify-center p-4 sm:p-8">
        <div ref={dialogRef} className="w-full max-w-[860px] bg-academic-cream rounded-lg shadow-2xl border border-white/40 overflow-hidden">
          {/* Masthead */}
          <div className="bg-gradient-to-r from-[#243447] via-academic-blue to-[#1c2836] text-white px-6 sm:px-8 pt-6 pb-5 border-b-4 border-academic-red relative">
            <div className="text-[0.71875rem] uppercase tracking-[0.2em] text-slate-300/80 font-sans font-semibold">
              ICoMa · Intertextuality Collation Machine
            </div>
            <div className="mt-3 text-[0.75rem] uppercase tracking-[0.18em] text-amber-300/90 font-sans font-semibold">{tx(lang, 'setup.kicker')}</div>
            <h2 id="api-setup-title" className="mt-1 text-2xl sm:text-[1.75rem] font-serif font-bold tracking-tight">
              {tx(lang, 'setup.title')}
            </h2>
            <p className="mt-2 text-[0.875rem] leading-relaxed text-slate-200 font-sans max-w-[680px]">{tx(lang, 'setup.lead')}</p>
            {mode === 'settings' && (
              <button
                onClick={onClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-300 hover:text-white hover:bg-white/10 text-lg leading-none"
                aria-label={tx(lang, 'setup.close')}
                title={tx(lang, 'setup.close')}
              >
                ×
              </button>
            )}
          </div>

          <div className="px-6 sm:px-8 py-6 flex flex-col gap-5 font-sans">
            {/* Provider choice */}
            <fieldset>
              <legend className="text-[0.71875rem] uppercase tracking-widest font-bold text-slate-500 mb-2">{tx(lang, 'setup.provider')}</legend>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5" role="radiogroup">
                {PROVIDERS.map(p => {
                  const active = p === provider;
                  const stored = store.keys[p]?.trim();
                  return (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => chooseProvider(p)}
                      className={`text-left rounded-md border px-3.5 py-3 transition-colors ${
                        active ? 'border-academic-blue bg-white shadow-sm ring-1 ring-academic-blue' : 'border-gray-200 bg-white/60 hover:bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: META[p].dot }} />
                        <span className="text-[0.875rem] font-semibold text-academic-blue">{META[p].name}</span>
                      </div>
                      <div className="mt-0.5 text-[0.75rem] text-slate-500">{META[p].vendor || tx(lang, 'setup.manyModels')}</div>
                      <div className="mt-1.5 text-[0.75rem] font-mono text-slate-400">{stored ? '● ' + stored.slice(0, 7) + '…' : META[p].prefix}</div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Key */}
            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <label htmlFor="api-setup-key" className="text-[0.71875rem] uppercase tracking-widest font-bold text-slate-500">
                  {tx(lang, 'setup.key')} · {META[provider].name}
                </label>
                <a href={META[provider].url} target="_blank" rel="noopener noreferrer" className="text-[0.75rem] text-academic-blue underline underline-offset-2 decoration-slate-300 hover:decoration-academic-blue">
                  {tx(lang, 'setup.getKey')} ↗
                </a>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    id="api-setup-key"
                    ref={inputRef}
                    type={reveal ? 'text' : 'password'}
                    value={key}
                    onChange={e => onKeyChange(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        save();
                      }
                    }}
                    placeholder={tx(lang, 'setup.keyPlaceholder')}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full font-mono text-[0.875rem] px-3 py-2.5 pr-16 rounded-md border border-gray-300 bg-white focus:outline-none focus:border-academic-blue focus:ring-2 focus:ring-academic-blue/15"
                  />
                  <button
                    type="button"
                    onClick={() => setReveal(r => !r)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.75rem] text-slate-500 hover:text-academic-blue px-1.5 py-0.5"
                  >
                    {reveal ? tx(lang, 'setup.hide') : tx(lang, 'setup.show')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={runTest}
                  disabled={!clean || testing}
                  className="shrink-0 px-3.5 py-2 rounded-md border border-gray-300 bg-white text-[0.8125rem] font-semibold text-academic-blue hover:border-academic-blue disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {testing ? tx(lang, 'setup.testing') : tx(lang, 'setup.test')}
                </button>
              </div>
              <div className="min-h-[20px] mt-1.5 text-[0.78125rem]" aria-live="polite">
                {test ? (
                  test.ok ? (
                    <span className="text-emerald-700">✓ {tx(lang, 'setup.ok', { ms: test.latencyMs })}{test.resolvedModel ? ` · ${test.resolvedModel}` : ''}</span>
                  ) : (
                    <span className="text-academic-red">✕ {test.message}</span>
                  )
                ) : unrecognised ? (
                  <span className="text-amber-700">{tx(lang, 'setup.unrecognised')}</span>
                ) : detected ? (
                  <span className="text-slate-600">{tx(lang, 'setup.detected', { p: META[detected].vendor ? `${META[detected].name} (${META[detected].vendor})` : META[detected].name })}</span>
                ) : null}
              </div>
            </div>

            {/* Model + remember */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label htmlFor="api-setup-model" className="text-[0.71875rem] uppercase tracking-widest font-bold text-slate-500 block mb-1.5">
                  {tx(lang, 'setup.model')}
                </label>
                <select
                  id="api-setup-model"
                  value={model}
                  onChange={e => setModel(e.target.value)}
                  className="w-full text-[0.875rem] px-3 py-2 rounded-md border border-gray-300 bg-white focus:outline-none focus:border-academic-blue"
                >
                  {!modelInList && <option value={model}>{model}</option>}
                  {models.map(m => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-2 text-[0.8125rem] text-slate-600 cursor-pointer pb-2">
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="mt-0.5 w-4 h-4 accent-academic-gold" />
                <span>{tx(lang, 'setup.remember')}</span>
              </label>
            </div>

            {/* What you get */}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[0.8125rem] text-slate-600">
              <li className="rounded-md bg-white/70 border border-gray-200 px-3 py-2">{tx(lang, 'setup.engineOnly')}</li>
              <li className="rounded-md bg-white/70 border border-gray-200 px-3 py-2">{tx(lang, 'setup.withKey')}</li>
            </ul>

            <p className="text-[0.78125rem] leading-relaxed text-slate-500 flex gap-2">
              <svg className="w-4 h-4 shrink-0 mt-px text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span>{tx(lang, 'setup.privacy')}</span>
            </p>
          </div>

          {/* Actions */}
          <div className="px-6 sm:px-8 py-4 bg-white/70 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 font-sans">
            <span className="text-[0.75rem] text-slate-500">{tx(lang, 'setup.later')}</span>
            <div className="flex items-center gap-2 ml-auto">
              <button type="button" onClick={skip} className="px-3.5 py-2 rounded-md text-[0.84375rem] font-semibold text-slate-600 hover:text-academic-blue hover:bg-gray-100">
                {mode === 'first-run' ? tx(lang, 'setup.skip') : tx(lang, 'setup.close')}
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!clean}
                className="px-4 py-2 rounded-md bg-academic-blue text-white text-[0.84375rem] font-semibold hover:bg-academic-lightBlue disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
              >
                {tx(lang, 'setup.save')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApiSetupScreen;
