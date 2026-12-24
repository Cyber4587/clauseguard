/**
 * ClauseGuard — Gemini Neural TTS Voice Endpoint: POST /api/speak
 * Synthesizes natural spoken verdicts using Google Gemini's "Despina" neural voice
 * (gemini-2.5-flash-preview-tts) and wraps the 24kHz 16-bit PCM output in a standard WAV header.
 */

import { getCleanApiKey } from '../engine/gemini.js';
import { checkRateLimit } from './_rate-limit.js';

const TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const DEFAULT_VOICE = 'Despina';
const ALLOWED_VOICES = new Set([
  'Despina',
  'Aoede',
  'Kore',
  'Puck',
  'Charon',
  'Fenrir',
  'Zephyr',
  'Leda',
  'Orus'
]);

export function pcmToWav(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRate(mimeType) {
  const m = String(mimeType || '').match(/rate=(\d+)/i);
  return m ? Number(m[1]) : 24000;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed. Use POST /api/speak.' });
    return;
  }

  const rl = checkRateLimit(req, { limit: 20, windowMs: 60_000, keyPrefix: 'speak' });
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    sendJson(res, 429, { ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { ok: false, error: err.message });
    return;
  }

  const rawText = String(body?.text || '').replace(/\s+/g, ' ').trim();
  if (!rawText) {
    sendJson(res, 400, { ok: false, error: 'Missing text to synthesize.' });
    return;
  }

  const text = rawText.slice(0, 650);
  const voice = ALLOWED_VOICES.has(body?.voice) ? body.voice : DEFAULT_VOICE;
  const apiKey = getCleanApiKey();

  if (!apiKey) {
    sendJson(res, 503, {
      ok: false,
      fallback: 'browser-tts',
      error: 'GEMINI_API_KEY not configured for neural voice synthesis.'
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);
  const RETRYABLE = new Set([429, 500, 502, 503, 504]);
  const startedAt = Date.now();

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const payloadBody = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Say the following warmly and naturally, like a relaxed friend walking someone through a live demo in person. Take a gentle pause at every comma, a clear breath at every period and ellipsis, and speak at an unhurried, human pace — never robotic or rushed:\n\n"${text}"`
            }
          ]
        }
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice }
          }
        }
      }
    });

    let upstream = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: payloadBody
      });
      if (upstream.ok || !RETRYABLE.has(upstream.status) || attempt === 1 || Date.now() - startedAt > 6000) break;
      await new Promise((r) => setTimeout(r, 900));
    }

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      sendJson(res, 502, {
        ok: false,
        fallback: 'browser-tts',
        error: `Gemini TTS HTTP ${upstream.status}: ${errText.slice(0, 180)}`
      });
      return;
    }

    const data = await upstream.json();
    const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) {
      sendJson(res, 502, {
        ok: false,
        fallback: 'browser-tts',
        error: 'Gemini TTS returned no audio payload.'
      });
      return;
    }

    const pcm = Buffer.from(inline.data, 'base64');
    const sampleRate = parseSampleRate(inline.mimeType);
    const wav = pcmToWav(pcm, sampleRate, 1, 16);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(wav.length));
    res.setHeader('X-Voice-Engine', TTS_MODEL);
    res.setHeader('X-Voice-Name', voice);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.end(wav);
  } catch (err) {
    sendJson(res, 504, {
      ok: false,
      fallback: 'browser-tts',
      error: err.name === 'AbortError' ? 'Gemini TTS timed out' : err.message
    });
  } finally {
    clearTimeout(timeout);
  }
}
