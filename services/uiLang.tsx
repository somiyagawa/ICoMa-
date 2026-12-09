import { createContext, useCallback, useContext } from 'react';
import type { Language } from './i18n';
import { tx } from './i18nExtra';

/** Interface language for components that are rendered deep inside the result views
 *  (charts, readers, modals), so the language need not be passed through every prop. */
export const LangContext = createContext<Language>('en');

export const useLang = (): Language => useContext(LangContext);

/** `const L = useTx(); L('viz.tokens')` — the same strings as `tx(lang, key, vars)`. */
export function useTx(): (key: string, vars?: Record<string, string | number>) => string {
  const lang = useContext(LangContext);
  return useCallback((key: string, vars?: Record<string, string | number>) => tx(lang, key, vars), [lang]);
}

const SUPPORTED: Language[] = ['en', 'ja', 'zh', 'ko', 'de', 'la', 'it'];
export const LANG_KEY = 'icoma-lang';

/** Saved choice first; otherwise the browser's preferred languages (ja-JP → ja, zh-TW → zh …); otherwise English. */
export function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY) as Language | null;
    if (saved && SUPPORTED.includes(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  const prefs = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
  for (const p of prefs) {
    const base = (p || '').toLowerCase().split('-')[0] as Language;
    if (SUPPORTED.includes(base)) return base;
  }
  return 'en';
}
