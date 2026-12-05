// Vercel Serverless Function: Server-to-server AI API Proxy
// Supports both chat/analysis requests and live model-list fetching (action: 'list_models')
// across Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI), and OpenRouter.

export const config = {
  maxDuration: 60,
};

const ALLOWED_TARGETS: Record<string, string> = {
  claude: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { action, provider, apiKey, model, payload } = body;

    if (!provider || !apiKey) {
      return res.status(400).json({ error: 'Missing required fields: provider, apiKey' });
    }

    const cleanKey = String(apiKey).trim().replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '');

    // ─── Live Model Listing Action ───
    if (action === 'list_models') {
      let listUrl = '';
      const headers: Record<string, string> = {};

      if (provider === 'claude') {
        listUrl = 'https://api.anthropic.com/v1/models?limit=50';
        headers['x-api-key'] = cleanKey;
        headers['anthropic-version'] = '2023-06-01';
      } else if (provider === 'chatgpt' || provider === 'openai') {
        listUrl = 'https://api.openai.com/v1/models';
        headers['Authorization'] = `Bearer ${cleanKey}`;
      } else if (provider === 'openrouter') {
        listUrl = 'https://openrouter.ai/api/v1/models';
        headers['Authorization'] = `Bearer ${cleanKey}`;
      } else if (provider === 'gemini') {
        listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}&pageSize=100`;
      } else {
        return res.status(400).json({ error: `Unsupported provider: ${provider}` });
      }

      const upstream = await fetch(listUrl, { method: 'GET', headers });
      const text = await upstream.text();
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      return res.status(upstream.status).send(text);
    }

    // ─── Inference / Analysis Action ───
    if (!payload) {
      return res.status(400).json({ error: 'Missing required field: payload' });
    }

    let targetUrl = '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (provider === 'claude') {
      targetUrl = ALLOWED_TARGETS.claude;
      headers['x-api-key'] = cleanKey;
      headers['anthropic-version'] = '2023-06-01';
    } else if (provider === 'chatgpt' || provider === 'openai') {
      targetUrl = ALLOWED_TARGETS.openai;
      headers['Authorization'] = `Bearer ${cleanKey}`;
    } else if (provider === 'openrouter') {
      targetUrl = ALLOWED_TARGETS.openrouter;
      headers['Authorization'] = `Bearer ${cleanKey}`;
      headers['HTTP-Referer'] = 'https://i-co-ma.vercel.app';
      headers['X-Title'] = 'ICoMa Intertextuality Collation Machine';
    } else if (provider === 'gemini') {
      if (!model || !/^[a-zA-Z0-9._-]+$/.test(String(model))) {
        return res.status(400).json({ error: 'Invalid Gemini model name' });
      }
      targetUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(String(model))}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    } else {
      return res.status(400).json({ error: `Unsupported provider: ${provider}` });
    }

    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);
    return res.status(upstream.status).send(text);
  } catch (err: any) {
    return res.status(502).json({
      error: {
        message: `Proxy error: ${err?.message || String(err)}`,
      },
    });
  }
}
