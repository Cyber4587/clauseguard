/**
 * ClauseGuard — Vercel Serverless Route: POST /api/audit
 * Accepts contract presets, pasted custom text, or base64 contract photos (up to 3.8MB).
 */

import { auditContract } from '../engine/analyzer.js';
import { checkRateLimit } from './_rate-limit.js';

const MAX_BODY_BYTES = 3_900_000;

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on('data', (c) => {
      bytes += c.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('Payload exceeds 3.8MB limit. Compress photo or shorten text.'));
        return;
      }
      chunks.push(c);
    });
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed. Use POST /api/audit.' }));
    return;
  }

  const rl = checkRateLimit(req, { limit: 25, windowMs: 60_000, keyPrefix: 'audit' });
  if (!rl.ok) {
    res.statusCode = 429;
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.end(JSON.stringify({ ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` }));
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: err.message }));
    return;
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Request body must be a JSON object.' }));
    return;
  }

  try {
    const result = await auditContract({
      contractId: typeof body.contractId === 'string' ? body.contractId.trim().slice(0, 64) : '',
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 120) : undefined,
      counterparty: typeof body.counterparty === 'string' ? body.counterparty.trim().slice(0, 120) : undefined,
      baseValueUsd: Number.isFinite(Number(body.baseValueUsd)) ? Number(body.baseValueUsd) : undefined,
      customText: typeof body.customText === 'string' ? body.customText.slice(0, 45000) : undefined,
      imageBase64: typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined,
      imagesBase64: Array.isArray(body.imagesBase64) ? body.imagesBase64.filter((s) => typeof s === 'string').slice(0, 4) : undefined,
      mimeType: typeof body.mimeType === 'string' ? body.mimeType.slice(0, 40) : undefined,
      jurisdiction: typeof body.jurisdiction === 'string' ? body.jurisdiction.trim().slice(0, 20) : 'global',
      customJurisdiction: typeof body.customJurisdiction === 'string' ? body.customJurisdiction.trim().slice(0, 120) : '',
      demoMode: body.demoMode === true
    });

    if (!result.ok) {
      res.statusCode = 400;
      res.end(JSON.stringify(result));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: err.message || 'Contract audit failed' }));
  }
}
