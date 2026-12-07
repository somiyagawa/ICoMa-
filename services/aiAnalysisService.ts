// AI Intertextuality Analysis Service
// Supports Claude (Anthropic), Gemini (Google), and ChatGPT (OpenAI) APIs
// Features: Server-to-server proxy (/api/ai) + dev proxy + direct fallback,
// automatic model & parameter fallback, key sanitization, and robust JSON recovery.

export type AIProvider = 'claude' | 'gemini' | 'chatgpt' | 'openrouter';

export interface AIProviderConfig {
  provider: AIProvider;
  apiKey: string;
  model?: string;
  responseLanguage?: string;
  /** ICoMa's own findings (passages + apparatus) to ground the analysis in. */
  evidence?: string;
}

export interface IntertextualityCategory {
  type: 'direct_quotation' | 'allusion' | 'echo' | 'paraphrase' | 'structural_parallel' | 'thematic_reuse' | 'formulaic_language' | 'other';
  label: string;
  description: string;
}

export interface AIIntertextualityMatch {
  id: string;
  category: IntertextualityCategory;
  sourcePassage: string;
  targetPassage: string;
  confidence: number; // 0-100
  explanation: string;
  possibleSource?: string;
}

export interface AIAnalysisResult {
  provider: AIProvider;
  model: string;
  summary: string;
  matches: AIIntertextualityMatch[];
  overallAssessment: string;
  timestamp: number;
  warning?: string;
  error?: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  resolvedModel?: string;
}

const INTERTEXTUALITY_CATEGORIES: Record<string, IntertextualityCategory> = {
  direct_quotation: {
    type: 'direct_quotation',
    label: 'Direct Quotation',
    description: 'Verbatim or near-verbatim reproduction of a source text, often with explicit attribution markers.'
  },
  allusion: {
    type: 'allusion',
    label: 'Allusion',
    description: 'An indirect reference to another text, event, or figure that relies on the reader\'s recognition without explicit citation.'
  },
  echo: {
    type: 'echo',
    label: 'Echo',
    description: 'A faint, possibly unconscious, verbal or thematic reminiscence of another text.'
  },
  paraphrase: {
    type: 'paraphrase',
    label: 'Paraphrase',
    description: 'A restatement of a passage in different words while preserving the original meaning.'
  },
  structural_parallel: {
    type: 'structural_parallel',
    label: 'Structural Parallel',
    description: 'A similarity in the organizational structure, argument flow, or narrative pattern between texts.'
  },
  thematic_reuse: {
    type: 'thematic_reuse',
    label: 'Thematic Reuse',
    description: 'Adoption of motifs, themes, or topoi from a source text without direct verbal borrowing.'
  },
  formulaic_language: {
    type: 'formulaic_language',
    label: 'Formulaic Language',
    description: 'Use of conventional phrases, stock expressions, or genre-specific formulas shared across texts.'
  },
  other: {
    type: 'other',
    label: 'Other',
    description: 'Other forms of intertextual relationship not covered by the above categories.'
  }
};

export { INTERTEXTUALITY_CATEGORIES };

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  claude: 'claude-sonnet-5-5',
  gemini: 'gemini-3.8-flash',
  chatgpt: 'gpt-4.1',
  openrouter: 'google/gemini-2.5-flash',
};

const FALLBACK_MODELS: Record<AIProvider, string[]> = {
  claude: [
    'claude-sonnet-5-5',
    'claude-haiku-5-5',
    'claude-opus-5-5',
    'claude-sonnet-4-5-20250929',
    'claude-sonnet-4-20250514',
    'claude-haiku-4-5-20251001',
    'claude-3-7-sonnet-20250219',
    'claude-3-5-sonnet-20241022',
  ],
  gemini: [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.0-flash',
  ],
  chatgpt: [
    'gpt-4.1',
    'gpt-4.1-mini',
    'gpt-5',
    'gpt-4o-mini',
    'gpt-4o',
  ],
  openrouter: [
    'google/gemini-2.5-flash',
    'anthropic/claude-sonnet-4.5',
    'openai/gpt-4.1-mini',
    'openai/gpt-4o-mini',
    'openrouter/auto',
  ],
};

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ja: 'Japanese (日本語)',
  zh: 'Simplified Chinese (简体中文)',
  ko: 'Korean (한국어)',
  de: 'German (Deutsch)',
  la: 'Latin',
  it: 'Italian (Italiano)',
};

const MAX_INPUT_CHARS = 30000;

export function sanitizeApiKey(raw: string): string {
  return raw
    .trim()
    .replace(/^Bearer\s+/i, '')
    .replace(/^["'`]|["'`]$/g, '')
    .replace(/[\r\n\t]+/g, '')
    .trim();
}

export function detectKeyProviderMismatch(provider: AIProvider, rawKey: string): AIProvider | null {
  const k = sanitizeApiKey(rawKey);
  if (!k) return null;
  if (k.startsWith('sk-or-') && provider !== 'openrouter') return 'openrouter';
  if (k.startsWith('sk-ant-') && provider !== 'claude') return 'claude';
  if (k.startsWith('AIza') && provider !== 'gemini') return 'gemini';
  if ((k.startsWith('sk-proj-') || (k.startsWith('sk-') && !k.startsWith('sk-ant-') && !k.startsWith('sk-or-'))) && provider !== 'chatgpt') return 'chatgpt';
  return null;
}

const buildSystemPrompt = (responseLanguage?: string): string => {
  const langName = responseLanguage && LANGUAGE_NAMES[responseLanguage] ? LANGUAGE_NAMES[responseLanguage] : 'English';
  return `You are an expert in computational philology, intertextuality studies, and historical linguistics. Your task is to analyze two texts (Source Text and Target Text) for all forms of intertextual relationships.

You must identify and classify each instance of intertextuality according to the following taxonomy:
1. **direct_quotation**: Verbatim or near-verbatim reproduction, with or without explicit attribution markers.
2. **allusion**: Indirect reference relying on the reader's recognition.
3. **echo**: Faint verbal or thematic reminiscence, possibly unconscious.
4. **paraphrase**: Restatement in different words preserving original meaning.
5. **structural_parallel**: Similarity in organizational structure or argument flow.
6. **thematic_reuse**: Adoption of motifs or topoi without direct verbal borrowing.
7. **formulaic_language**: Conventional phrases or genre-specific formulas.
8. **other**: Any other intertextual relationship.

For EACH identified instance, provide:
- source_passage: The exact passage from Source Text (keep original script/language)
- target_passage: The corresponding passage from Target Text (keep original script/language)
- category: One of: direct_quotation, allusion, echo, paraphrase, structural_parallel, thematic_reuse, formulaic_language, other
- confidence: Integer 0-100
- explanation: Concise scholarly explanation in ${langName}
- possible_source: Optional external source text (or null)

Write "summary", "explanation", and "overall_assessment" in ${langName}, while quoting "source_passage" and "target_passage" verbatim in their original scripts.

You MUST respond ONLY with valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "summary": "Brief overall summary of the intertextual relationship",
  "matches": [
    {
      "category": "direct_quotation",
      "source_passage": "text from Source Text",
      "target_passage": "text from Target Text",
      "confidence": 95,
      "explanation": "Scholarly explanation",
      "possible_source": null
    }
  ],
  "overall_assessment": "Detailed scholarly assessment of the nature and extent of intertextuality"
}

Support all texts and scripts including Coptic, Greek, Latin, Arabic, Syriac, Sanskrit, Chinese, Japanese, and others.`;
};

/** Texts plus ICoMa's computed evidence: the model interprets measured parallels first. */
const EVIDENCE_TEXT_CHARS = 12000;
const buildGroundedPrompt = (textA: string, textB: string, evidence: string): string => {
  const clip = (s: string) => (s.length > EVIDENCE_TEXT_CHARS ? s.slice(0, EVIDENCE_TEXT_CHARS) + '\n[...truncated; rely on the evidence below for the rest...]' : s);
  return `Analyze the intertextual relationship between the two texts below.

ICoMa, a collation program, has already aligned them word by word. Its evidence follows the texts: the most significant parallel passages (ranked by the information carried by their shared words, so rare shared words weigh more than common ones), each with a negative apparatus (base text α) whose variants carry the program's heuristic labels.

Use this evidence as your primary material:
- Classify every listed passage (it may be a quotation, paraphrase, shared formula, etc.); quote "source_passage" and "target_passage" verbatim from the passage texts given.
- Passages marked "possibly formulaic" may reflect common phrasing rather than dependence: say so where appropriate.
- You may add relationships that the program missed (allusions, thematic or structural parallels), drawing on the full texts.
- Do not invent passages that are not in the texts.

=== SOURCE TEXT α (Primary Text) ===
${clip(textA)}

=== TARGET TEXT β (Comparandum) ===
${clip(textB)}

=== ICoMa EVIDENCE ===
${evidence}

Respond strictly in the specified JSON format.`;
};

const buildUserPrompt = (textA: string, textB: string, evidence?: string): string => {
  if (evidence) return buildGroundedPrompt(textA, textB, evidence);
  const safeA = textA.length > MAX_INPUT_CHARS ? textA.slice(0, MAX_INPUT_CHARS) + '\n[...truncated for API limit...]' : textA;
  const safeB = textB.length > MAX_INPUT_CHARS ? textB.slice(0, MAX_INPUT_CHARS) + '\n[...truncated for API limit...]' : textB;
  return `Analyze the following two texts for all forms of intertextuality.

=== SOURCE TEXT (Primary Text) ===
${safeA}

=== TARGET TEXT (Comparandum) ===
${safeB}

Respond strictly in the specified JSON format.`;
};

const closeBrackets = (s: string): string => {
  let inString = false;
  let escape = false;
  const stack: string[] = [];
  for (const ch of s) {
    if (escape) { escape = false; continue; }
    if (inString && ch === '\\') { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (!inString) {
      if (ch === '{' || ch === '[') stack.push(ch);
      else if (ch === '}' || ch === ']') stack.pop();
    }
  }
  let out = s;
  if (inString) out += '"';
  while (stack.length) out += stack.pop() === '{' ? '}' : ']';
  return out;
};

const tryRepairParse = (s: string): any | null => {
  let end = s.length;
  for (let attempts = 0; attempts < 40 && end > 0; attempts++) {
    try {
      return JSON.parse(closeBrackets(s.slice(0, end)));
    } catch {
      const cut = Math.max(
        s.lastIndexOf(',', end - 2),
        s.lastIndexOf('}', end - 2),
        s.lastIndexOf(']', end - 2)
      );
      if (cut <= 0) return null;
      end = cut;
    }
  }
  return null;
};

const normalizeCategory = (rawCat: any): IntertextualityCategory => {
  if (typeof rawCat === 'string') {
    const key = rawCat.toLowerCase().trim().replace(/[\s-]+/g, '_');
    if (INTERTEXTUALITY_CATEGORIES[key]) return INTERTEXTUALITY_CATEGORIES[key];
  }
  return INTERTEXTUALITY_CATEGORIES.other;
};

const parseAIResponse = (
  raw: string,
  provider: AIProvider,
  model: string,
  truncated = false,
  fallbackNote?: string
): AIAnalysisResult => {
  try {
    let jsonStr = raw.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    } else {
      const braceStart = jsonStr.indexOf('{');
      if (braceStart !== -1) {
        const braceEnd = jsonStr.lastIndexOf('}');
        jsonStr = braceEnd > braceStart ? jsonStr.slice(braceStart, braceEnd + 1) : jsonStr.slice(braceStart);
      }
    }

    let parsed: any;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (parseError) {
      parsed = tryRepairParse(jsonStr);
      if (parsed === null) throw parseError;
      truncated = true;
    }

    const rawMatches = Array.isArray(parsed.matches) ? parsed.matches : [];
    const matches: AIIntertextualityMatch[] = rawMatches.map((m: any, idx: number) => ({
      id: `${provider}-${idx}`,
      category: normalizeCategory(m.category),
      sourcePassage: String(m.source_passage || m.sourcePassage || ''),
      targetPassage: String(m.target_passage || m.targetPassage || ''),
      confidence: Math.max(0, Math.min(100, typeof m.confidence === 'number' ? Math.round(m.confidence) : 50)),
      explanation: String(m.explanation || ''),
      possibleSource: m.possible_source || m.possibleSource || undefined
    }));

    const warnings: string[] = [];
    if (fallbackNote) warnings.push(fallbackNote);
    if (truncated) warnings.push(`Response was truncated (max tokens reached); recovered ${matches.length} matches.`);

    return {
      provider,
      model,
      summary: String(parsed.summary || ''),
      matches,
      overallAssessment: String(parsed.overall_assessment || parsed.overallAssessment || ''),
      timestamp: Date.now(),
      ...(warnings.length > 0 ? { warning: warnings.join(' ') } : {})
    };
  } catch (e) {
    return {
      provider,
      model,
      summary: '',
      matches: [],
      overallAssessment: raw,
      timestamp: Date.now(),
      error: `Failed to parse ${provider} response as JSON: ${(e as Error).message}`
    };
  }
};

function formatApiError(providerLabel: string, status: number, rawBody: string, model: string): string {
  let detail = rawBody;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || rawBody;
  } catch {
    if (rawBody.trim().startsWith('<!DOCTYPE') || rawBody.trim().startsWith('<html')) {
      detail = 'Proxy returned HTML instead of JSON.';
    }
  }

  if (status === 401 || status === 403) {
    return `${providerLabel} 認証エラー (${status}): APIキーが無効か権限がありません。キーの種別・有効期限・課金設定を確認してください。 (${detail})`;
  }
  if (status === 404) {
    return `${providerLabel} モデルエラー (404): モデル "${model}" がこのAPIキーでは利用できません。 (${detail})`;
  }
  if (status === 429) {
    return `${providerLabel} レート制限 / 残高不足 (429): 利用上限に達しました。しばらく待つか課金・クレジット設定を確認してください。 (${detail})`;
  }
  if (status === 400) {
    return `${providerLabel} リクエストエラー (400): パラメータまたはモデル "${model}" の設定エラー。 (${detail})`;
  }
  return `${providerLabel} API Error (${status}): ${detail}`;
}

function isModelUnavailableError(status: number, body: string): boolean {
  if (status === 404) return true;
  if (status === 400) {
    const low = body.toLowerCase();
    return low.includes('model') && (low.includes('not found') || low.includes('does not exist') || low.includes('not supported') || low.includes('deprecated') || low.includes('invalid'));
  }
  return false;
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// ─── Unified Transport: Serverless (/api/ai) → Dev/Rewrite Proxy → Direct Fetch ───
async function sendProviderRequest(params: {
  provider: AIProvider;
  apiKey: string;
  model: string;
  payload: Record<string, any>;
  proxyUrl: string;
  directUrl: string;
  directHeaders: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<Response> {
  const { provider, apiKey, model, payload, proxyUrl, directUrl, directHeaders, signal, timeoutMs = 90000 } = params;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const isHttp = typeof window !== 'undefined' && window.location.protocol.startsWith('http');
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  try {
    // 1. On deployed Vercel (non-localhost), prefer our Node.js Serverless Function (/api/ai)
    //    Zero CORS, zero Origin issues, 60s maxDuration.
    if (isHttp && !isLocal) {
      try {
        const res = await fetch('/api/ai', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider, apiKey, model, payload }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('text/html') && res.status !== 404 && res.status !== 405) {
          return res;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') throw err;
        // Fall through to rewrite proxy / direct
      }
    }

    // 2. Try same-origin rewrite/Vite dev proxy (/api/anthropic, /api/openai, /api/gemini)
    if (isHttp) {
      try {
        const res = await fetch(proxyUrl, {
          method: 'POST',
          signal: controller.signal,
          headers: directHeaders,
          body: JSON.stringify(payload),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('text/html') && res.status !== 405) {
          return res;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') throw err;
      }
    }

    // 3. Direct browser fetch fallback
    return await fetch(directUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: directHeaders,
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(signal?.aborted ? '分析をキャンセルしました。' : `リクエストがタイムアウトしました (${Math.round(timeoutMs / 1000)}秒)。`);
    }
    throw new Error(`通信/CORSエラー: ${err?.message || String(err)}`);
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

function buildModelCandidates(provider: AIProvider, requested?: string): string[] {
  const first = (requested || DEFAULT_MODELS[provider]).trim();
  const list = [first, ...FALLBACK_MODELS[provider]];
  return Array.from(new Set(list.filter(Boolean)));
}

function isOpenAIReasoningModel(model: string): boolean {
  const m = model.toLowerCase();
  return /^o[1-9]/.test(m) || m.startsWith('gpt-5') || m.startsWith('gpt-6');
}

// ─── Fetch Live Available Models from Provider API ───
export async function fetchLiveModels(
  provider: AIProvider,
  apiKey: string
): Promise<{ value: string; label: string }[]> {
  const cleanKey = sanitizeApiKey(apiKey);
  if (!cleanKey) throw new Error('APIキーを入力してください。');
  const effectiveProvider: AIProvider = cleanKey.startsWith('sk-or-') ? 'openrouter' : provider;

  const isHttp = typeof window !== 'undefined' && window.location.protocol.startsWith('http');
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  let res: Response | null = null;
  if (isHttp && !isLocal) {
    try {
      const r = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list_models', provider: effectiveProvider, apiKey: cleanKey }),
      });
      const ct = r.headers.get('content-type') || '';
      if (!ct.includes('text/html') && r.status !== 404) res = r;
    } catch {}
  }

  if (!res) {
    if (effectiveProvider === 'claude') {
      res = await fetch(isHttp ? '/api/anthropic/v1/models?limit=50' : 'https://api.anthropic.com/v1/models?limit=50', {
        headers: {
          'x-api-key': cleanKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      });
    } else if (effectiveProvider === 'gemini') {
      const p = `/v1beta/models?key=${encodeURIComponent(cleanKey)}&pageSize=100`;
      res = await fetch(isHttp ? `/api/gemini${p}` : `https://generativelanguage.googleapis.com${p}`);
    } else if (effectiveProvider === 'openrouter') {
      res = await fetch(isHttp ? '/api/openrouter/api/v1/models' : 'https://openrouter.ai/api/v1/models', {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
    } else {
      res = await fetch(isHttp ? '/api/openai/v1/models' : 'https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
    }
  }

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(formatApiError(effectiveProvider, res.status, txt, 'models'));
  }

  const data = await res.json();

  if (effectiveProvider === 'claude') {
    return (data.data || [])
      .filter((m: any) => typeof m.id === 'string' && m.id.includes('claude'))
      .slice(0, 20)
      .map((m: any) => ({ value: m.id, label: m.display_name ? `${m.display_name} (${m.id})` : m.id }));
  }

  if (effectiveProvider === 'gemini') {
    return (data.models || [])
      .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent') && String(m.name).includes('gemini'))
      .map((m: any) => {
        const id = String(m.name).replace(/^models\//, '');
        return { value: id, label: m.displayName ? `${m.displayName} (${id})` : id };
      })
      .reverse()
      .slice(0, 20);
  }

  if (effectiveProvider === 'openrouter') {
    const priority = ['anthropic/claude', 'google/gemini', 'openai/gpt', 'deepseek/', 'meta-llama/'];
    const all = (data.data || [])
      .filter((m: any) => typeof m.id === 'string' && priority.some(p => m.id.startsWith(p)))
      .slice(0, 40)
      .map((m: any) => ({ value: m.id, label: m.name || m.id }));
    return [{ value: 'openrouter/auto', label: 'OpenRouter Auto' }, ...all];
  }

  // OpenAI
  return (data.data || [])
    .filter((m: any) => typeof m.id === 'string' && /^(gpt-|o[1-9])/.test(m.id) && !/audio|realtime|tts|whisper|image|search|transcribe/.test(m.id))
    .sort((a: any, b: any) => (b.created || 0) - (a.created || 0))
    .slice(0, 25)
    .map((m: any) => ({ value: m.id, label: m.id }));
}

// ─── Claude (Anthropic) API with automatic fallback ───
async function callClaude(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal,
  evidence?: string
): Promise<AIAnalysisResult> {
  const cleanKey = sanitizeApiKey(apiKey);
  const candidates = buildModelCandidates('claude', model);
  let lastError = '';

  for (let i = 0; i < candidates.length; i++) {
    const selectedModel = candidates[i];
    const payload = {
      model: selectedModel,
      max_tokens: 8192,
      temperature: 0.2,
      system: buildSystemPrompt(responseLanguage),
      messages: [{ role: 'user', content: buildUserPrompt(textA, textB, evidence) }],
    };

    let response = await sendProviderRequest({
      provider: 'claude',
      apiKey: cleanKey,
      model: selectedModel,
      payload,
      proxyUrl: '/api/anthropic/v1/messages',
      directUrl: 'https://api.anthropic.com/v1/messages',
      directHeaders: {
        'Content-Type': 'application/json',
        'x-api-key': cleanKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      signal,
    });

    // Retry once on transient overload (529 / 503)
    if (response.status === 529 || response.status === 503) {
      await delay(1500);
      response = await sendProviderRequest({
        provider: 'claude',
        apiKey: cleanKey,
        model: selectedModel,
        payload,
        proxyUrl: '/api/anthropic/v1/messages',
        directUrl: 'https://api.anthropic.com/v1/messages',
        directHeaders: {
          'Content-Type': 'application/json',
          'x-api-key': cleanKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        signal,
      });
    }

    if (!response.ok) {
      const errorBody = await response.text();
      lastError = formatApiError('Claude', response.status, errorBody, selectedModel);
      if (isModelUnavailableError(response.status, errorBody) && i < candidates.length - 1) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = await response.json();
    const content = (data.content || [])
      .filter((block: any) => block.type === 'text')
      .map((block: any) => block.text)
      .join('') || '';

    if (!content) {
      throw new Error(`Claude API returned no text content (stop_reason: ${data.stop_reason || 'unknown'})`);
    }
    const fallbackNote = i > 0 ? `Auto-switched to ${selectedModel} (requested model unavailable).` : undefined;
    return parseAIResponse(content, 'claude', selectedModel, data.stop_reason === 'max_tokens', fallbackNote);
  }

  throw new Error(lastError || 'Claude API failed across all fallback models.');
}

// ─── Gemini (Google) API with automatic fallback ───
async function callGemini(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal,
  evidence?: string
): Promise<AIAnalysisResult> {
  const cleanKey = sanitizeApiKey(apiKey);
  const candidates = buildModelCandidates('gemini', model);
  let lastError = '';

  for (let i = 0; i < candidates.length; i++) {
    const selectedModel = candidates[i];
    const path = `/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    const makePayload = (useJsonMime: boolean) => ({
      systemInstruction: { parts: [{ text: buildSystemPrompt(responseLanguage) }] },
      contents: [{ parts: [{ text: buildUserPrompt(textA, textB, evidence) }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 16384,
        ...(useJsonMime ? { responseMimeType: 'application/json' } : {}),
      },
    });

    let response = await sendProviderRequest({
      provider: 'gemini',
      apiKey: cleanKey,
      model: selectedModel,
      payload: makePayload(true),
      proxyUrl: `/api/gemini${path}`,
      directUrl: `https://generativelanguage.googleapis.com${path}`,
      directHeaders: { 'Content-Type': 'application/json' },
      signal,
    });

    // If 400 on responseMimeType, retry once without responseMimeType
    if (response.status === 400) {
      const body1 = await response.text();
      if (body1.toLowerCase().includes('responsemimetype') || body1.toLowerCase().includes('json')) {
        response = await sendProviderRequest({
          provider: 'gemini',
          apiKey: cleanKey,
          model: selectedModel,
          payload: makePayload(false),
          proxyUrl: `/api/gemini${path}`,
          directUrl: `https://generativelanguage.googleapis.com${path}`,
          directHeaders: { 'Content-Type': 'application/json' },
          signal,
        });
      } else {
        lastError = formatApiError('Gemini', 400, body1, selectedModel);
        if (isModelUnavailableError(400, body1) && i < candidates.length - 1) continue;
        throw new Error(lastError);
      }
    }

    if (!response.ok) {
      const errorBody = await response.text();
      lastError = formatApiError('Gemini', response.status, errorBody, selectedModel);
      if (isModelUnavailableError(response.status, errorBody) && i < candidates.length - 1) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const parts: any[] = candidate?.content?.parts || [];
    const textParts = parts.filter((p: any) => typeof p.text === 'string' && !p.thought);
    const content = (textParts.length > 0 ? textParts : parts)
      .map((p: any) => p.text || '')
      .join('');

    if (!content) {
      const blockReason = data.promptFeedback?.blockReason || candidate?.finishReason || 'empty response';
      throw new Error(`Gemini API returned no text content (reason: ${blockReason})`);
    }
    const fallbackNote = i > 0 ? `Auto-switched to ${selectedModel} (requested model unavailable).` : undefined;
    return parseAIResponse(content, 'gemini', selectedModel, candidate?.finishReason === 'MAX_TOKENS', fallbackNote);
  }

  throw new Error(lastError || 'Gemini API failed across all fallback models.');
}

// ─── ChatGPT (OpenAI) API with automatic fallback ───
async function callChatGPT(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal,
  evidence?: string
): Promise<AIAnalysisResult> {
  const cleanKey = sanitizeApiKey(apiKey);
  const candidates = buildModelCandidates('chatgpt', model);
  let lastError = '';

  for (let i = 0; i < candidates.length; i++) {
    const selectedModel = candidates[i];
    const isReasoning = isOpenAIReasoningModel(selectedModel);

    const makePayload = (useJsonFormat: boolean) => {
      const payload: Record<string, any> = {
        model: selectedModel,
        ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: isReasoning ? 'developer' : 'system', content: buildSystemPrompt(responseLanguage) },
          { role: 'user', content: buildUserPrompt(textA, textB, evidence) },
        ],
      };
      if (isReasoning) payload.max_completion_tokens = 12000;
      else {
        payload.temperature = 0.2;
        payload.max_tokens = 8192;
      }
      return payload;
    };

    let response = await sendProviderRequest({
      provider: 'chatgpt',
      apiKey: cleanKey,
      model: selectedModel,
      payload: makePayload(true),
      proxyUrl: '/api/openai/v1/chat/completions',
      directUrl: 'https://api.openai.com/v1/chat/completions',
      directHeaders: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cleanKey}`,
      },
      signal,
    });

    if (response.status === 400) {
      const body1 = await response.text();
      if (body1.toLowerCase().includes('response_format')) {
        response = await sendProviderRequest({
          provider: 'chatgpt',
          apiKey: cleanKey,
          model: selectedModel,
          payload: makePayload(false),
          proxyUrl: '/api/openai/v1/chat/completions',
          directUrl: 'https://api.openai.com/v1/chat/completions',
          directHeaders: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cleanKey}`,
          },
          signal,
        });
      } else {
        lastError = formatApiError('ChatGPT', 400, body1, selectedModel);
        if (isModelUnavailableError(400, body1) && i < candidates.length - 1) continue;
        throw new Error(lastError);
      }
    }

    if (!response.ok) {
      const errorBody = await response.text();
      lastError = formatApiError('ChatGPT', response.status, errorBody, selectedModel);
      if (isModelUnavailableError(response.status, errorBody) && i < candidates.length - 1) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    const content = choice?.message?.content || '';
    if (!content) {
      throw new Error(`ChatGPT API returned no text content (finish_reason: ${choice?.finish_reason || 'unknown'})`);
    }
    const fallbackNote = i > 0 ? `Auto-switched to ${selectedModel} (requested model unavailable).` : undefined;
    return parseAIResponse(content, 'chatgpt', selectedModel, choice?.finish_reason === 'length', fallbackNote);
  }

  throw new Error(lastError || 'ChatGPT API failed across all fallback models.');
}

// ─── OpenRouter API (supports 100+ models via sk-or-v1-... keys) ───
async function callOpenRouter(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal,
  displayProvider: AIProvider = 'openrouter',
  evidence?: string
): Promise<AIAnalysisResult> {
  const cleanKey = sanitizeApiKey(apiKey);
  // If user accidentally pasted sk-or- into Claude/Gemini/ChatGPT, map bare model names to OpenRouter slugs
  let normalizedModel = model?.trim();
  if (normalizedModel && !normalizedModel.includes('/')) {
    if (normalizedModel.startsWith('claude')) normalizedModel = 'anthropic/claude-3.5-sonnet';
    else if (normalizedModel.startsWith('gemini')) normalizedModel = 'google/gemini-2.5-flash';
    else if (normalizedModel.startsWith('gpt-') || normalizedModel.startsWith('o4-')) normalizedModel = `openai/${normalizedModel}`;
    else normalizedModel = DEFAULT_MODELS.openrouter;
  }
  const candidates = buildModelCandidates('openrouter', normalizedModel);
  let lastError = '';

  const orHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${cleanKey}`,
    'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://i-co-ma.vercel.app',
    'X-Title': 'ICoMa Intertextuality Collation Machine',
  };

  for (let i = 0; i < candidates.length; i++) {
    const selectedModel = candidates[i];

    const makePayload = (useJsonFormat: boolean) => ({
      model: selectedModel,
      temperature: 0.2,
      max_tokens: 8192,
      ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: buildSystemPrompt(responseLanguage) },
        { role: 'user', content: buildUserPrompt(textA, textB, evidence) },
      ],
    });

    let response = await sendProviderRequest({
      provider: 'openrouter',
      apiKey: cleanKey,
      model: selectedModel,
      payload: makePayload(true),
      proxyUrl: '/api/openrouter/api/v1/chat/completions',
      directUrl: 'https://openrouter.ai/api/v1/chat/completions',
      directHeaders: orHeaders,
      signal,
    });

    if (response.status === 400) {
      const body1 = await response.text();
      if (body1.toLowerCase().includes('response_format') || body1.toLowerCase().includes('json')) {
        response = await sendProviderRequest({
          provider: 'openrouter',
          apiKey: cleanKey,
          model: selectedModel,
          payload: makePayload(false),
          proxyUrl: '/api/openrouter/api/v1/chat/completions',
          directUrl: 'https://openrouter.ai/api/v1/chat/completions',
          directHeaders: orHeaders,
          signal,
        });
      } else {
        lastError = formatApiError('OpenRouter', 400, body1, selectedModel);
        if (isModelUnavailableError(400, body1) && i < candidates.length - 1) continue;
        throw new Error(lastError);
      }
    }

    if (!response.ok) {
      const errorBody = await response.text();
      lastError = formatApiError('OpenRouter', response.status, errorBody, selectedModel);
      if ((isModelUnavailableError(response.status, errorBody) || response.status === 502 || response.status === 503) && i < candidates.length - 1) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    const content = choice?.message?.content || '';
    if (!content) {
      throw new Error(`OpenRouter API returned no text content (finish_reason: ${choice?.finish_reason || 'unknown'})`);
    }
    const fallbackNote = i > 0 ? `Auto-switched to ${selectedModel} (requested model unavailable).` : undefined;
    return parseAIResponse(content, displayProvider, selectedModel, choice?.finish_reason === 'length', fallbackNote);
  }

  throw new Error(lastError || 'OpenRouter API failed across all fallback models.');
}

// ─── Quick API Connection Test (with automatic working-model resolution) ───
export async function testProviderConnection(config: AIProviderConfig): Promise<ConnectionTestResult> {
  const start = Date.now();
  const cleanKey = sanitizeApiKey(config.apiKey);

  if (!cleanKey) {
    return { ok: false, message: 'APIキーを入力してください。', latencyMs: 0 };
  }

  // Auto-route sk-or-... keys to OpenRouter even if tested from another card
  const effectiveProvider: AIProvider = cleanKey.startsWith('sk-or-') ? 'openrouter' : config.provider;
  let initialModel = config.model;
  if (effectiveProvider === 'openrouter' && initialModel && !initialModel.includes('/')) {
    initialModel = DEFAULT_MODELS.openrouter;
  }

  const candidates = buildModelCandidates(effectiveProvider, initialModel);
  let lastMessage = '';

  for (let i = 0; i < candidates.length; i++) {
    const selectedModel = candidates[i];
    try {
      let res: Response;
      if (effectiveProvider === 'claude') {
        res = await sendProviderRequest({
          provider: 'claude',
          apiKey: cleanKey,
          model: selectedModel,
          payload: {
            model: selectedModel,
            max_tokens: 16,
            messages: [{ role: 'user', content: 'Reply OK' }],
          },
          proxyUrl: '/api/anthropic/v1/messages',
          directUrl: 'https://api.anthropic.com/v1/messages',
          directHeaders: {
            'Content-Type': 'application/json',
            'x-api-key': cleanKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          timeoutMs: 25000,
        });
      } else if (effectiveProvider === 'gemini') {
        const path = `/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
        res = await sendProviderRequest({
          provider: 'gemini',
          apiKey: cleanKey,
          model: selectedModel,
          payload: {
            contents: [{ parts: [{ text: 'Reply OK' }] }],
            generationConfig: { maxOutputTokens: 16 },
          },
          proxyUrl: `/api/gemini${path}`,
          directUrl: `https://generativelanguage.googleapis.com${path}`,
          directHeaders: { 'Content-Type': 'application/json' },
          timeoutMs: 25000,
        });
      } else if (effectiveProvider === 'openrouter') {
        res = await sendProviderRequest({
          provider: 'openrouter',
          apiKey: cleanKey,
          model: selectedModel,
          payload: {
            model: selectedModel,
            max_tokens: 16,
            messages: [{ role: 'user', content: 'Reply OK' }],
          },
          proxyUrl: '/api/openrouter/api/v1/chat/completions',
          directUrl: 'https://openrouter.ai/api/v1/chat/completions',
          directHeaders: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cleanKey}`,
            'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://i-co-ma.vercel.app',
            'X-Title': 'ICoMa Intertextuality Collation Machine',
          },
          timeoutMs: 25000,
        });
      } else {
        const isReasoning = isOpenAIReasoningModel(selectedModel);
        res = await sendProviderRequest({
          provider: 'chatgpt',
          apiKey: cleanKey,
          model: selectedModel,
          payload: {
            model: selectedModel,
            messages: [{ role: 'user', content: 'Reply OK' }],
            ...(isReasoning ? { max_completion_tokens: 16 } : { max_tokens: 16 }),
          },
          proxyUrl: '/api/openai/v1/chat/completions',
          directUrl: 'https://api.openai.com/v1/chat/completions',
          directHeaders: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cleanKey}`,
          },
          timeoutMs: 25000,
        });
      }

      if (res.ok) {
        return {
          ok: true,
          message: i > 0 ? `Connected via fallback (${selectedModel})` : `Connected (${selectedModel})`,
          latencyMs: Date.now() - start,
          resolvedModel: selectedModel,
        };
      }

      const errText = await res.text();
      const label =
        effectiveProvider === 'claude' ? 'Claude' :
        effectiveProvider === 'gemini' ? 'Gemini' :
        effectiveProvider === 'openrouter' ? 'OpenRouter' : 'ChatGPT';
      lastMessage = formatApiError(label, res.status, errText, selectedModel);
      if (isModelUnavailableError(res.status, errText) && i < candidates.length - 1) {
        continue;
      }
      return { ok: false, message: lastMessage, latencyMs: Date.now() - start };
    } catch (err: any) {
      return { ok: false, message: err?.message || String(err), latencyMs: Date.now() - start };
    }
  }

  return { ok: false, message: lastMessage || 'Connection failed', latencyMs: Date.now() - start };
}

// ─── Main dispatcher ───
export async function runAIAnalysis(
  config: AIProviderConfig,
  textA: string,
  textB: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult> {
  const cleanKey = sanitizeApiKey(config.apiKey);
  // Automatically route OpenRouter keys (sk-or-...) to OpenRouter regardless of which box they were entered in
  if (config.provider === 'openrouter' || cleanKey.startsWith('sk-or-')) {
    return callOpenRouter(cleanKey, textA, textB, config.model, config.responseLanguage, signal, config.provider, config.evidence);
  }
  switch (config.provider) {
    case 'claude':
      return callClaude(cleanKey, textA, textB, config.model, config.responseLanguage, signal, config.evidence);
    case 'gemini':
      return callGemini(cleanKey, textA, textB, config.model, config.responseLanguage, signal, config.evidence);
    case 'chatgpt':
      return callChatGPT(cleanKey, textA, textB, config.model, config.responseLanguage, signal, config.evidence);
    default:
      throw new Error(`Unknown provider: ${config.provider}`);
  }
}

export async function runMultiProviderAnalysis(
  configs: AIProviderConfig[],
  textA: string,
  textB: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult[]> {
  const promises = configs.map(config =>
    runAIAnalysis(config, textA, textB, signal).catch(err => ({
      provider: config.provider,
      model: config.model || DEFAULT_MODELS[config.provider],
      summary: '',
      matches: [],
      overallAssessment: '',
      timestamp: Date.now(),
      error: (err as Error).message
    } as AIAnalysisResult))
  );
  return Promise.all(promises);
}
