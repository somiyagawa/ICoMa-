/**
 * One place for the AI provider keys, shared by the first-run setup screen and the
 * AI Intertextuality panel.
 *
 * Keys live in memory for the life of the tab. Only if the user opts in are they
 * mirrored to sessionStorage (cleared when the tab closes) — never localStorage,
 * never a server. The sessionStorage format is the one the panel already used
 * ({claude, gemini, chatgpt, openrouter}), so earlier sessions keep working.
 */
import { useSyncExternalStore } from 'react';
import type { AIProvider } from './aiAnalysisService';

export const SESSION_KEY_STORAGE = 'icoma-ai-session-keys';
/** localStorage flag: 'done' after the setup screen was completed, 'skip' if dismissed. */
export const SETUP_FLAG = 'icoma-ai-setup-done';

export const PROVIDERS: AIProvider[] = ['claude', 'gemini', 'chatgpt', 'openrouter'];

export interface KeyState {
  keys: Record<AIProvider, string>;
  enabled: Record<AIProvider, boolean>;
  remember: boolean;
  /** Model chosen on the setup screen, picked up once by the panel. */
  preferredModel: Partial<Record<AIProvider, string>>;
}

const emptyKeys = (): Record<AIProvider, string> => ({ claude: '', gemini: '', chatgpt: '', openrouter: '' });

function load(): KeyState {
  const state: KeyState = {
    keys: emptyKeys(),
    enabled: { claude: false, gemini: false, chatgpt: false, openrouter: false },
    remember: false,
    preferredModel: {},
  };
  try {
    const saved = sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Record<AIProvider, string>>;
      for (const p of PROVIDERS) {
        const k = typeof parsed[p] === 'string' ? (parsed[p] as string) : '';
        state.keys[p] = k;
        state.enabled[p] = k.trim().length > 0;
      }
      state.remember = true;
    }
  } catch {
    /* storage blocked (private mode, sandboxed iframe) — memory only */
  }
  return state;
}

let state: KeyState = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    if (state.remember) sessionStorage.setItem(SESSION_KEY_STORAGE, JSON.stringify(state.keys));
    else sessionStorage.removeItem(SESSION_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

function commit(next: KeyState) {
  state = next;
  persist();
  listeners.forEach(l => l());
}

export const keyStore = {
  get: (): KeyState => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  setKey(provider: AIProvider, key: string, opts: { enable?: boolean } = {}) {
    const enable = opts.enable ?? (key.trim().length > 0 ? true : state.enabled[provider]);
    commit({ ...state, keys: { ...state.keys, [provider]: key }, enabled: { ...state.enabled, [provider]: enable } });
  },
  setKeys(update: (prev: Record<AIProvider, string>) => Record<AIProvider, string>) {
    commit({ ...state, keys: update(state.keys) });
  },
  setEnabled(update: (prev: Record<AIProvider, boolean>) => Record<AIProvider, boolean>) {
    commit({ ...state, enabled: update(state.enabled) });
  },
  setRemember(remember: boolean) {
    commit({ ...state, remember });
  },
  setPreferredModel(provider: AIProvider, model: string) {
    commit({ ...state, preferredModel: { ...state.preferredModel, [provider]: model } });
  },
  /** Which provider is ready to use (first enabled one with a key), if any. */
  activeProvider(): AIProvider | null {
    return PROVIDERS.find(p => state.enabled[p] && state.keys[p].trim().length > 0) ?? null;
  },
};

export function useKeyStore(): KeyState {
  return useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.get);
}

/** Guess the provider from the key's prefix. */
export function detectProvider(raw: string): AIProvider | null {
  const k = raw.trim().replace(/^Bearer\s+/i, '').replace(/^["'`]|["'`]$/g, '');
  if (!k) return null;
  if (k.startsWith('sk-ant-')) return 'claude';
  if (k.startsWith('sk-or-')) return 'openrouter';
  if (k.startsWith('AIza')) return 'gemini';
  if (k.startsWith('sk-')) return 'chatgpt';
  return null;
}

/** "sk-ant-…a9F2" — enough to recognise a key without showing it. */
export function maskKey(raw: string): string {
  const k = raw.trim();
  if (k.length <= 10) return '•'.repeat(k.length);
  const head = k.startsWith('sk-ant-') ? 7 : k.startsWith('sk-or-v1-') ? 9 : k.startsWith('sk-') ? 3 : 4;
  return `${k.slice(0, head)}…${k.slice(-4)}`;
}

export function setupFlag(): string | null {
  try {
    return localStorage.getItem(SETUP_FLAG);
  } catch {
    return 'skip';
  }
}

export function markSetup(value: 'done' | 'skip') {
  try {
    localStorage.setItem(SETUP_FLAG, value);
  } catch {
    /* ignore */
  }
}
