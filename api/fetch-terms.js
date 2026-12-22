/**
 * ClauseGuard — SSRF-Hardened Live Terms / Privacy Policy URL Fetcher: POST /api/fetch-terms
 * Fetches any public Terms of Service / Agreement webpage, strips scripts/nav boilerplate,
 * and extracts clean clause paragraphs for instant 1-click X-Ray auditing.
 */

import { checkRateLimit } from './_rate-limit.js';

const PRIVATE_HOSTS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc00:/i,
  /^\[?fd/i,
  /\.local$/i,
  /\.internal$/i
];

export function validatePublicTermsUrl(rawUrl) {
  let trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: false, error: 'Enter a public Terms or Policy URL.' };
  if (!/^https?:\/\//i.test(trimmed)) trimmed = `https://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  const host = parsed.hostname;
  if (!host || !host.includes('.') || PRIVATE_HOSTS.some((rx) => rx.test(host))) {
    return { ok: false, error: 'Blocked private, loopback, or non-public host for security.' };
  }
  return { ok: true, url: parsed.toString(), host };
}

function htmlToReadableClauses(html) {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Web Terms & Conditions';

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '\n')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '\n')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '\n')
    .replace(/<(?:p|div|li|h1|h2|h3|h4|section|article|br)[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 35 && p.length <= 1600)
    .slice(0, 18);

  const numbered = paragraphs.map((p, i) => `${i + 1}. ${p}`).join('\n\n');
  return { pageTitle, text: numbered };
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

export async function fetchWithRedirectValidation(startUrl, fetchImpl = fetch, { maxRedirects = 3, signal } = {}) {
  let currentUrl = startUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = validatePublicTermsUrl(currentUrl);
    if (!check.ok) return { ok: false, error: check.error };

    const resp = await fetchImpl(check.url, {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: { 'User-Agent': 'ClauseGuard-TermsScanner/2.0 (+https://clauseguard-rsqy.vercel.app)' }
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers?.get?.('location') || resp.headers?.location || '';
      if (!location) return { ok: false, error: 'Redirect response missing Location header.' };
      if (hop === maxRedirects) return { ok: false, error: 'Too many redirects while fetching URL.' };
      let resolved;
      try {
        resolved = new URL(location, check.url).toString();
      } catch {
        return { ok: false, error: 'Invalid redirect target URL.' };
      }
      const nextCheck = validatePublicTermsUrl(resolved);
      if (!nextCheck.ok) {
        return { ok: false, error: `Blocked redirect to unsafe host: ${nextCheck.error}` };
      }
      currentUrl = nextCheck.url;
      continue;
    }

    return { ok: true, resp, finalUrl: check.url, finalHost: check.host };
  }
  return { ok: false, error: 'Too many redirects while fetching URL.' };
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
    res.end(JSON.stringify({ ok: false, error: 'Use POST /api/fetch-terms' }));
    return;
  }

  const rl = checkRateLimit(req, { limit: 15, windowMs: 60_000, keyPrefix: 'fetch-terms' });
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
    res.end(JSON.stringify({ ok: false, error: err.message }));
    return;
  }

  const check = validatePublicTermsUrl(body?.url);
  if (!check.ok) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: check.error }));
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const fetched = await fetchWithRedirectValidation(check.url, fetch, { maxRedirects: 3, signal: controller.signal });
    clearTimeout(timer);
    if (!fetched.ok) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: fetched.error }));
      return;
    }

    const { resp, finalUrl, finalHost } = fetched;
    if (!resp.ok) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: `Target URL returned HTTP ${resp.status}. Try pasting the text directly.` }));
      return;
    }

    const html = (await resp.text()).slice(0, 140000);
    const { pageTitle, text } = htmlToReadableClauses(html);
    if (!text) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: 'Page contained no extractable clause text (it may require JS login).' }));
      return;
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        url: finalUrl,
        title: pageTitle,
        counterparty: finalHost.replace(/^www\./, ''),
        extractedText: text
      })
    );
  } catch (err) {
    clearTimeout(timer);
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: err.name === 'AbortError' ? 'Timed out fetching URL' : err.message }));
  }
}
