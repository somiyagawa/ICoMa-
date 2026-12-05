// AI Intertextuality Analysis Service
// Supports Claude (Anthropic), Gemini (Google), and ChatGPT (OpenAI) APIs

export type AIProvider = 'claude' | 'gemini' | 'chatgpt';

export interface AIProviderConfig {
  provider: AIProvider;
  apiKey: string;
  model?: string;
  responseLanguage?: string;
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
  possibleSource?: string; // External source if identified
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
  claude: 'claude-sonnet-4-5-20250929',
  gemini: 'gemini-2.5-flash',
  chatgpt: 'gpt-4o-mini',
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

const buildUserPrompt = (textA: string, textB: string): string => {
  return `Analyze the following two texts for all forms of intertextuality.

=== SOURCE TEXT (Primary Text) ===
${textA}

=== TARGET TEXT (Comparandum) ===
${textB}

Respond strictly in the specified JSON format.`;
};

// Close any unterminated strings/brackets in a truncated JSON string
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

// Attempt to parse truncated JSON by progressively trimming the tail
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

const parseAIResponse = (raw: string, provider: AIProvider, model: string, truncated = false): AIAnalysisResult => {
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

    return {
      provider,
      model,
      summary: String(parsed.summary || ''),
      matches,
      overallAssessment: String(parsed.overall_assessment || parsed.overallAssessment || ''),
      timestamp: Date.now(),
      ...(truncated
        ? { warning: `Response was truncated (max tokens reached); recovered ${matches.length} matches.` }
        : {})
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

// ─── Human-friendly error formatting ───
function formatApiError(providerLabel: string, status: number, rawBody: string, model: string): string {
  let detail = rawBody;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || rawBody;
  } catch {
    if (rawBody.trim().startsWith('<!DOCTYPE') || rawBody.trim().startsWith('<html')) {
      detail = 'Proxy returned HTML instead of JSON (endpoint rewrite not active on this host).';
    }
  }

  if (status === 401 || status === 403) {
    return `${providerLabel} Authentication Error (${status}): APIキーが無効か権限がありません。キーの前後の空白や有効期限を確認してください。 (${detail})`;
  }
  if (status === 404) {
    return `${providerLabel} Model Not Found (404): モデル "${model}" が見つかりません。別のモデルを選択してください。 (${detail})`;
  }
  if (status === 429) {
    return `${providerLabel} Rate Limit / Quota (429): リクエスト制限またはクレジット上限に達しました。しばらく待つか課金設定を確認してください。 (${detail})`;
  }
  if (status === 400) {
    return `${providerLabel} Bad Request (400): リクエストパラメータまたはモデル "${model}" の設定エラー。 (${detail})`;
  }
  return `${providerLabel} API Error (${status}): ${detail}`;
}

// ─── Smart fetch with automatic Proxy → Direct fallback ───
// Uses same-origin /api/<provider> proxy first (works in Vite dev & Vercel to avoid CORS),
// and falls back to direct API URL if the proxy is unavailable (e.g. static hosting).
async function fetchWithFallback(
  proxyUrl: string,
  directUrl: string,
  init: RequestInit,
  timeoutMs = 90000
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const reqInit: RequestInit = { ...init, signal: controller.signal };

  try {
    // Try proxy first when running over http/https
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch(proxyUrl, reqInit);
        const contentType = res.headers.get('content-type') || '';
        // If static host rewrote /api/... to index.html or returned 404/405 for missing proxy, fall back to direct
        const isHtmlFallback = contentType.includes('text/html');
        if (!isHtmlFallback && res.status !== 405) {
          return res;
        }
      } catch (proxyErr: any) {
        if (proxyErr?.name === 'AbortError') throw proxyErr;
        // Network error on proxy -> try direct below
      }
    }

    return await fetch(directUrl, reqInit);
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(externalSignal?.aborted ? 'Analysis cancelled by user.' : `Request timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    throw new Error(`Network / CORS error: ${err?.message || String(err)}. Check your internet connection or API endpoint access.`);
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

// ─── Claude (Anthropic) API ───
async function callClaude(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult> {
  const cleanKey = apiKey.trim();
  const selectedModel = (model || DEFAULT_MODELS.claude).trim();

  const response = await fetchWithFallback(
    '/api/anthropic/v1/messages',
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cleanKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: selectedModel,
        max_tokens: 8192,
        temperature: 0.2,
        system: buildSystemPrompt(responseLanguage),
        messages: [{ role: 'user', content: buildUserPrompt(textA, textB) }]
      })
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(formatApiError('Claude', response.status, errorBody, selectedModel));
  }

  const data = await response.json();
  const content = (data.content || [])
    .filter((block: any) => block.type === 'text')
    .map((block: any) => block.text)
    .join('') || '';

  if (!content) {
    throw new Error(`Claude API returned no text content (stop_reason: ${data.stop_reason || 'unknown'})`);
  }
  return parseAIResponse(content, 'claude', selectedModel, data.stop_reason === 'max_tokens');
}

// ─── Gemini (Google) API ───
async function callGemini(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult> {
  const cleanKey = apiKey.trim();
  const selectedModel = (model || DEFAULT_MODELS.gemini).trim();
  const path = `/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const response = await fetchWithFallback(
    `/api/gemini${path}`,
    `https://generativelanguage.googleapis.com${path}`,
    {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(responseLanguage) }] },
        contents: [{ parts: [{ text: buildUserPrompt(textA, textB) }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 16384,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(formatApiError('Gemini', response.status, errorBody, selectedModel));
  }

  const data = await response.json();
  const candidate = data.candidates?.[0];
  const parts: any[] = candidate?.content?.parts || [];
  // Filter out thinking parts (thought: true) produced by Gemini 2.5 thinking models
  const textParts = parts.filter((p: any) => typeof p.text === 'string' && !p.thought);
  const content = (textParts.length > 0 ? textParts : parts)
    .map((p: any) => p.text || '')
    .join('');

  if (!content) {
    const blockReason = data.promptFeedback?.blockReason || candidate?.finishReason || 'empty response';
    throw new Error(`Gemini API returned no text content (reason: ${blockReason})`);
  }

  return parseAIResponse(content, 'gemini', selectedModel, candidate?.finishReason === 'MAX_TOKENS');
}

// ─── ChatGPT (OpenAI) API ───
function isOpenAIReasoningModel(model: string): boolean {
  const m = model.toLowerCase();
  return /^o[1-9]/.test(m) || m.startsWith('gpt-5');
}

async function callChatGPT(
  apiKey: string,
  textA: string,
  textB: string,
  model?: string,
  responseLanguage?: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult> {
  const cleanKey = apiKey.trim();
  const selectedModel = (model || DEFAULT_MODELS.chatgpt).trim();
  const isReasoning = isOpenAIReasoningModel(selectedModel);

  const payload: Record<string, any> = {
    model: selectedModel,
    response_format: { type: 'json_object' },
    messages: [
      { role: isReasoning ? 'developer' : 'system', content: buildSystemPrompt(responseLanguage) },
      { role: 'user', content: buildUserPrompt(textA, textB) }
    ]
  };

  if (isReasoning) {
    payload.max_completion_tokens = 12000;
  } else {
    payload.temperature = 0.2;
    payload.max_tokens = 8192;
  }

  const response = await fetchWithFallback(
    '/api/openai/v1/chat/completions',
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cleanKey}`
      },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(formatApiError('ChatGPT', response.status, errorBody, selectedModel));
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content || '';
  if (!content) {
    throw new Error(`ChatGPT API returned no text content (finish_reason: ${choice?.finish_reason || 'unknown'})`);
  }
  return parseAIResponse(content, 'chatgpt', selectedModel, choice?.finish_reason === 'length');
}

// ─── Quick API Connection Test ───
export async function testProviderConnection(config: AIProviderConfig): Promise<ConnectionTestResult> {
  const start = Date.now();
  const cleanKey = config.apiKey.trim();
  const selectedModel = (config.model || DEFAULT_MODELS[config.provider]).trim();

  if (!cleanKey) {
    return { ok: false, message: 'APIキーを入力してください。', latencyMs: 0 };
  }

  try {
    if (config.provider === 'claude') {
      const res = await fetchWithFallback(
        '/api/anthropic/v1/messages',
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cleanKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: JSON.stringify({
            model: selectedModel,
            max_tokens: 16,
            messages: [{ role: 'user', content: 'Reply with OK' }]
          })
        },
        20000
      );
      if (!res.ok) {
        const err = await res.text();
        return { ok: false, message: formatApiError('Claude', res.status, err, selectedModel), latencyMs: Date.now() - start };
      }
      return { ok: true, message: `Connected (${selectedModel})`, latencyMs: Date.now() - start };
    }

    if (config.provider === 'gemini') {
      const path = `/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const res = await fetchWithFallback(
        `/api/gemini${path}`,
        `https://generativelanguage.googleapis.com${path}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 16 }
          })
        },
        20000
      );
      if (!res.ok) {
        const err = await res.text();
        return { ok: false, message: formatApiError('Gemini', res.status, err, selectedModel), latencyMs: Date.now() - start };
      }
      return { ok: true, message: `Connected (${selectedModel})`, latencyMs: Date.now() - start };
    }

    // ChatGPT
    const isReasoning = isOpenAIReasoningModel(selectedModel);
    const body: Record<string, any> = {
      model: selectedModel,
      messages: [{ role: 'user', content: 'Reply with OK' }],
      ...(isReasoning ? { max_completion_tokens: 16 } : { max_tokens: 16 })
    };
    const res = await fetchWithFallback(
      '/api/openai/v1/chat/completions',
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cleanKey}`
        },
        body: JSON.stringify(body)
      },
      20000
    );
    if (!res.ok) {
      const err = await res.text();
      return { ok: false, message: formatApiError('ChatGPT', res.status, err, selectedModel), latencyMs: Date.now() - start };
    }
    return { ok: true, message: `Connected (${selectedModel})`, latencyMs: Date.now() - start };
  } catch (err: any) {
    return { ok: false, message: err?.message || String(err), latencyMs: Date.now() - start };
  }
}

// ─── Main dispatcher ───
export async function runAIAnalysis(
  config: AIProviderConfig,
  textA: string,
  textB: string,
  signal?: AbortSignal
): Promise<AIAnalysisResult> {
  switch (config.provider) {
    case 'claude':
      return callClaude(config.apiKey, textA, textB, config.model, config.responseLanguage, signal);
    case 'gemini':
      return callGemini(config.apiKey, textA, textB, config.model, config.responseLanguage, signal);
    case 'chatgpt':
      return callChatGPT(config.apiKey, textA, textB, config.model, config.responseLanguage, signal);
    default:
      throw new Error(`Unknown provider: ${config.provider}`);
  }
}

// Run multiple providers in parallel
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
