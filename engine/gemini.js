/**
 * ClauseGuard — Multimodal Multi-Model Failover Gemini Client
 * Supports both text contracts and base64 contract photos/screenshots with strict responseSchema.
 */

const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

export function getCleanApiKey() {
  const raw = process.env.GEMINI_API_KEY || '';
  return raw.trim().replace(/^["']|["']$/g, '');
}

export function isDemoModeEnabled(overrideFlag) {
  if (overrideFlag === true) return true;
  if (String(process.env.DEMO_MODE || '').trim().toLowerCase() === 'true') return true;
  return !getCleanApiKey();
}

export function getModelChain() {
  const primary = (process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim();
  return Array.from(new Set([primary, 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'].filter(Boolean)));
}

export async function callGeminiStructured({
  systemInstruction,
  userPrompt,
  imageBase64 = null,
  imagesBase64 = null,
  mimeType = 'image/jpeg',
  responseSchema,
  timeoutMs = 5500,
  temperature = 0.15,
  maxOutputTokens = 900
}) {
  const apiKey = getCleanApiKey();
  if (!apiKey) {
    return { ok: false, data: null, modelUsed: null, latencyMs: 0, attempts: 0, error: 'GEMINI_API_KEY missing' };
  }

  const models = getModelChain();
  const startedAt = performance.now();
  let attempts = 0;
  let lastError = 'Unknown Gemini error';

  const parts = [{ text: userPrompt }];
  const imageList = Array.isArray(imagesBase64) && imagesBase64.length > 0
    ? imagesBase64.slice(0, 4)
    : imageBase64
    ? [imageBase64]
    : [];

  for (const img of imageList) {
    if (typeof img !== 'string' || !img.trim()) continue;
    const matchMime = img.match(/^data:([^;]+);base64,/);
    parts.push({
      inlineData: {
        mimeType: matchMime ? matchMime[1] : mimeType || 'image/jpeg',
        data: img.replace(/^data:[^;]+;base64,/, '')
      }
    });
  }

  for (const model of models) {
    attempts += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature,
            maxOutputTokens,
            responseMimeType: 'application/json',
            responseSchema
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timer);

      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const ej = await res.json();
          if (ej?.error?.message) msg = `HTTP ${res.status}: ${ej.error.message}`;
        } catch {}
        lastError = `${model}: ${msg}`;
        if (RETRYABLE_STATUSES.has(res.status)) continue;
        break;
      }

      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        lastError = `${model}: empty response`;
        continue;
      }

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '');

      return {
        ok: true,
        data: JSON.parse(cleaned),
        modelUsed: model,
        latencyMs: Math.round(performance.now() - startedAt),
        attempts,
        error: null
      };
    } catch (err) {
      clearTimeout(timer);
      lastError = err.name === 'AbortError' ? `${model} timed out after ${timeoutMs}ms` : `${model}: ${err.message}`;
    }
  }

  return {
    ok: false,
    data: null,
    modelUsed: null,
    latencyMs: Math.round(performance.now() - startedAt),
    attempts,
    error: lastError
  };
}
