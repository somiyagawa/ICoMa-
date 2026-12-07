/**
 * A small streaming client for Claude, Gemini, OpenAI and OpenRouter.
 *
 *  - Streams text as it is generated (server-sent events), so long answers appear at
 *    once and no proxy time limit applies.
 *  - Calls the provider directly from the browser first (the key does not pass through
 *    ICoMa's server), then the same-origin proxy if the browser is blocked.
 *  - Retries 408/409/425/429/5xx/529 with exponential backoff (Retry-After honoured),
 *    falls back to other models when the requested one is unavailable, and can be
 *    cancelled at any time.
 *  - Reports the model actually used, token usage and why generation stopped.
 */
import { DEFAULT_MODELS, sanitizeApiKey, type AIProvider } from '../aiAnalysisService';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type StreamStatus =
  | { phase: 'connecting'; model: string }
  | { phase: 'streaming'; model: string }
  | { phase: 'retrying'; attempt: number; waitMs: number; reason: string }
  | { phase: 'fallback'; model: string; reason: string };

export interface StreamRequest {
  provider: AIProvider;
  apiKey: string;
  model?: string;
  system?: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  onText?: (delta: string, full: string) => void;
  onStatus?: (s: StreamStatus) => void;
  /** Ask for a JSON object (where the provider supports a JSON mode). */
  json?: boolean;
}

export interface StreamResult {
  provider: AIProvider;
  model: string;
  text: string;
  usage: { input?: number; output?: number };
  stopReason?: string;
  /** Generation stopped at the token limit. */
  truncated: boolean;
  elapsedMs: number;
}

export class AIError extends Error {
  constructor(
    message: string,
    public status?: number,
    public kind: 'auth' | 'model' | 'rate' | 'network' | 'cancelled' | 'server' | 'request' = 'server'
  ) {
    super(message);
  }
}

const FALLBACKS: Record<AIProvider, string[]> = {
  claude: ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5', 'claude-sonnet-4-5-20250929'],
  gemini: ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'],
  chatgpt: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o-mini'],
  openrouter: ['google/gemini-2.5-flash', 'openrouter/auto'],
};

const isReasoningOpenAI = (m: string) => /^o[1-9]/.test(m.toLowerCase()) || /^gpt-[5-9]/.test(m.toLowerCase());

interface Endpoint {
  direct: string;
  proxy: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function endpoint(req: StreamRequest, model: string, key: string): Endpoint {
  const max = req.maxTokens ?? 4096;
  const temp = req.temperature ?? 0.2;
  switch (req.provider) {
    case 'claude':
      return {
        direct: 'https://api.anthropic.com/v1/messages',
        proxy: '/api/anthropic/v1/messages',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: { model, max_tokens: max, temperature: temp, stream: true, ...(req.system ? { system: req.system } : {}), messages: req.messages },
      };
    case 'gemini': {
      const path = `/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
      return {
        direct: `https://generativelanguage.googleapis.com${path}`,
        proxy: `/api/gemini${path}`,
        headers: { 'Content-Type': 'application/json' },
        body: {
          ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
          contents: req.messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { temperature: temp, maxOutputTokens: max, ...(req.json ? { responseMimeType: 'application/json' } : {}) },
        },
      };
    }
    case 'chatgpt':
    case 'openrouter': {
      const or = req.provider === 'openrouter';
      const messages = [...(req.system ? [{ role: 'system', content: req.system }] : []), ...req.messages];
      const reasoning = !or && isReasoningOpenAI(model);
      return {
        direct: or ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions',
        proxy: or ? '/api/openrouter/api/v1/chat/completions' : '/api/openai/v1/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          ...(or ? { 'HTTP-Referer': 'https://i-co-ma.vercel.app', 'X-Title': 'ICoMa Intertextuality Collation Machine' } : {}),
        },
        body: {
          model,
          messages,
          stream: true,
          ...(or ? { max_tokens: max, usage: { include: true } } : { max_completion_tokens: max, stream_options: { include_usage: true } }),
          ...(reasoning ? {} : { temperature: temp }),
          ...(req.json ? { response_format: { type: 'json_object' } } : {}),
        },
      };
    }
  }
}

const RETRYABLE = new Set([408, 409, 425, 429, 500, 502, 503, 504, 529]);
const MAX_ATTEMPTS = 4;

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        reject(new AIError('cancelled', undefined, 'cancelled'));
      },
      { once: true }
    );
  });
}

function backoff(attempt: number, retryAfter: string | null): number {
  const ra = retryAfter ? Number(retryAfter) : NaN;
  if (Number.isFinite(ra) && ra >= 0) return Math.min(30_000, ra * 1000);
  return Math.min(20_000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 400);
}

function errorDetail(body: string): string {
  try {
    const j = JSON.parse(body);
    return j?.error?.message || j?.message || (Array.isArray(j) && j[0]?.error?.message) || body.slice(0, 300);
  } catch {
    return body.trim().startsWith('<') ? 'unexpected HTML response' : body.slice(0, 300);
  }
}

const modelUnavailable = (status: number, detail: string) =>
  status === 404 || (status === 400 && /model/i.test(detail) && /(not found|does not exist|not supported|unknown|invalid|deprecated|unavailable)/i.test(detail));

/** Read a server-sent-event stream, calling back for each `data:` payload. */
async function readSSE(res: Response, onData: (data: string, event?: string) => void, signal?: AbortSignal) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let event: string | undefined;
  for (;;) {
    if (signal?.aborted) {
      await reader.cancel().catch(() => {});
      throw new AIError('cancelled', undefined, 'cancelled');
    }
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).replace(/\r$/, '');
      buf = buf.slice(nl + 1);
      if (!line) {
        event = undefined;
        continue;
      }
      if (line.startsWith(':')) continue; // comment / keep-alive
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) onData(line.slice(5).trimStart(), event);
    }
  }
  if (buf.trim().startsWith('data:')) onData(buf.trim().slice(5).trimStart(), event);
}

interface Acc {
  text: string;
  usage: { input?: number; output?: number };
  stopReason?: string;
}

/** Apply one streamed payload (or a whole non-streamed response) to the accumulator. */
function consume(provider: AIProvider, data: string, acc: Acc, emit: (d: string) => void) {
  if (data === '[DONE]') return;
  let j: any;
  try {
    j = JSON.parse(data);
  } catch {
    return;
  }
  if (j?.error) throw new AIError(j.error.message || JSON.stringify(j.error), undefined, 'server');
  if (provider === 'claude') {
    if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') emit(j.delta.text);
    else if (j.type === 'message_start') acc.usage.input = j.message?.usage?.input_tokens;
    else if (j.type === 'message_delta') {
      acc.usage.output = j.usage?.output_tokens ?? acc.usage.output;
      acc.stopReason = j.delta?.stop_reason ?? acc.stopReason;
    } else if (Array.isArray(j.content)) {
      // non-streamed message
      emit(j.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(''));
      acc.usage = { input: j.usage?.input_tokens, output: j.usage?.output_tokens };
      acc.stopReason = j.stop_reason;
    }
  } else if (provider === 'gemini') {
    const items = Array.isArray(j) ? j : [j];
    for (const it of items) {
      const parts = it?.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
      if (text) emit(text);
      const fr = it?.candidates?.[0]?.finishReason;
      if (fr) acc.stopReason = fr;
      if (it?.usageMetadata) acc.usage = { input: it.usageMetadata.promptTokenCount, output: it.usageMetadata.candidatesTokenCount };
    }
  } else {
    const ch = j.choices?.[0];
    const delta = ch?.delta?.content ?? ch?.message?.content;
    if (delta) emit(delta);
    if (ch?.finish_reason) acc.stopReason = ch.finish_reason;
    if (j.usage) acc.usage = { input: j.usage.prompt_tokens, output: j.usage.completion_tokens };
  }
}

const TRUNCATED = new Set(['max_tokens', 'length', 'MAX_TOKENS']);

/** Stream a chat completion; resolves with the full text when generation ends. */
export async function streamChat(req: StreamRequest): Promise<StreamResult> {
  const key = sanitizeApiKey(req.apiKey);
  if (!key) throw new AIError('No API key', undefined, 'auth');
  const t0 = performance.now();
  const models = Array.from(new Set([(req.model || DEFAULT_MODELS[req.provider]).trim(), ...FALLBACKS[req.provider]].filter(Boolean)));
  const canProxy = typeof window !== 'undefined' && window.location.protocol.startsWith('http');
  let lastError: AIError | null = null;

  for (let mi = 0; mi < models.length; mi++) {
    const model = models[mi];
    if (mi > 0) req.onStatus?.({ phase: 'fallback', model, reason: lastError?.message ?? '' });
    const ep = endpoint(req, model, key);
    const transports = canProxy ? [ep.direct, ep.proxy] : [ep.direct];
    let ti = 0;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (req.signal?.aborted) throw new AIError('cancelled', undefined, 'cancelled');
      req.onStatus?.({ phase: 'connecting', model });
      let res: Response;
      try {
        res = await fetch(transports[ti], { method: 'POST', headers: ep.headers, body: JSON.stringify(ep.body), signal: req.signal });
      } catch (err: any) {
        if (err?.name === 'AbortError' || req.signal?.aborted) throw new AIError('cancelled', undefined, 'cancelled');
        // blocked (CORS, extension, network): try the same-origin proxy next
        lastError = new AIError(err?.message || String(err), undefined, 'network');
        if (ti < transports.length - 1) {
          ti++;
          attempt--;
          continue;
        }
        const wait = backoff(attempt, null);
        req.onStatus?.({ phase: 'retrying', attempt: attempt + 1, waitMs: wait, reason: lastError.message });
        await sleep(wait, req.signal);
        continue;
      }
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html') && ti < transports.length - 1) {
        ti++;
        attempt--;
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const detail = errorDetail(body);
        if (res.status === 401 || res.status === 403) throw new AIError(detail, res.status, 'auth');
        if (modelUnavailable(res.status, detail)) {
          lastError = new AIError(`${model}: ${detail}`, res.status, 'model');
          break; // next model
        }
        if (RETRYABLE.has(res.status) && attempt < MAX_ATTEMPTS - 1) {
          lastError = new AIError(detail, res.status, res.status === 429 ? 'rate' : 'server');
          const wait = backoff(attempt, res.headers.get('retry-after'));
          req.onStatus?.({ phase: 'retrying', attempt: attempt + 1, waitMs: wait, reason: `${res.status} ${detail}` });
          await sleep(wait, req.signal);
          continue;
        }
        throw new AIError(detail, res.status, res.status === 429 ? 'rate' : res.status >= 500 ? 'server' : 'request');
      }

      // success: stream (or a whole JSON body if a proxy buffered it)
      const acc: Acc = { text: '', usage: {} };
      const emit = (d: string) => {
        if (!d) return;
        acc.text += d;
        req.onText?.(d, acc.text);
      };
      req.onStatus?.({ phase: 'streaming', model });
      if (ct.includes('event-stream') && res.body) await readSSE(res, data => consume(req.provider, data, acc, emit), req.signal);
      else {
        const body = await res.text();
        const trimmed = body.trim();
        if (trimmed.startsWith('data:')) for (const line of trimmed.split(/\r?\n/)) line.startsWith('data:') && consume(req.provider, line.slice(5).trim(), acc, emit);
        else consume(req.provider, trimmed, acc, emit);
      }
      if (!acc.text) throw new AIError(`No text returned (${acc.stopReason ?? 'unknown reason'})`, res.status, 'server');
      return {
        provider: req.provider,
        model,
        text: acc.text,
        usage: acc.usage,
        stopReason: acc.stopReason,
        truncated: !!acc.stopReason && TRUNCATED.has(acc.stopReason),
        elapsedMs: performance.now() - t0,
      };
    }
    if (lastError?.kind !== 'model') break;
  }
  throw lastError ?? new AIError('The request failed', undefined, 'server');
}

/** Pull the first JSON object out of a model's answer (fences, prose and truncation tolerated). */
export function extractJSON<T = unknown>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let s = (fenced ? fenced[1] : text).trim();
  const start = s.indexOf('{');
  if (start < 0) return null;
  s = s.slice(start);
  for (let end = s.lastIndexOf('}'); end > 0; end = s.lastIndexOf('}', end - 1)) {
    try {
      return JSON.parse(s.slice(0, end + 1)) as T;
    } catch {
      /* try a shorter prefix */
    }
  }
  return null;
}
