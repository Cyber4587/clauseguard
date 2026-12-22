/**
 * ClauseGuard — Live Adversarial Counterparty Negotiation Sparring API: POST /api/negotiate
 * Roleplays the landlord/client defending the contract's flagged clauses, scores the user's
 * counter-argument, updates Deal Leverage (0-100), and live-concedes specific clause IDs!
 */

import { callGeminiStructured, isDemoModeEnabled } from '../engine/gemini.js';
import { checkRateLimit } from './_rate-limit.js';

const NEGOTIATE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    counterpartyReply: { type: 'STRING' },
    leverageDelta: { type: 'INTEGER' },
    concededClauseIds: { type: 'ARRAY', items: { type: 'STRING' } },
    coachTip: { type: 'STRING' },
    suggestedNextMove: { type: 'STRING' },
    toneLabel: { type: 'STRING' }
  },
  required: ['counterpartyReply', 'leverageDelta', 'concededClauseIds', 'coachTip', 'suggestedNextMove', 'toneLabel']
};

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

function buildDeterministicSparringReply(userMessage, remainingFindings) {
  const lower = String(userMessage || '').toLowerCase();
  const strongSignals = [
    'statute', 'law', 'code', 'illegal', 'addendum', 'cap', '14-day', '24-hour', 'grace',
    'walk away', 'alternative', 'market standard', 'refund', 'itemized', 'fair', 'compromise', 'ip', 'kill fee'
  ];
  const hits = strongSignals.filter((s) => lower.includes(s)).length;

  if (hits >= 2 && remainingFindings.length > 0) {
    const conceded = remainingFindings[0];
    return {
      counterpartyReply: `Fair point — you clearly know your rights. I can't rewrite our whole master template, but I'll agree to amend Clause ${conceded.clauseId} (${conceded.title}) via a 1-page addendum so we can get this signed today.`,
      leverageDelta: 24,
      concededClauseIds: [conceded.clauseId],
      coachTip: `Strong move! Citing legal standards and offering an addendum forced a real concession on ${conceded.clauseId}.`,
      suggestedNextMove: remainingFindings[1]
        ? `Now push on ${remainingFindings[1].clauseId}: ask to cap ${remainingFindings[1].title.toLowerCase()} to standard market terms.`
        : 'All major traps conceded — click Print Addendum to lock it in!',
      toneLabel: 'CONCEDED CLAUSE'
    };
  }

  return {
    counterpartyReply: `"Look, this is our standard agreement—every other tenant/client signs it as-is. Unless you give me a specific legal or market reason, I can't change those terms."`,
    leverageDelta: -6,
    concededClauseIds: [],
    coachTip: 'Too soft! Cite a specific clause ID, mention statutory law or market standards, and propose a 1-page addendum.',
    suggestedNextMove: remainingFindings[0]
      ? `Try: "Under standard consumer law, ${remainingFindings[0].clauseId} is unenforceable—let's attach a 1-page addendum with fair market terms and I'll sign today."`
      : 'Offer to sign immediately once the addendum is attached.',
    toneLabel: 'HOLDING FIRM'
  };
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
    res.end(JSON.stringify({ ok: false, error: 'Use POST /api/negotiate' }));
    return;
  }

  const rl = checkRateLimit(req, { limit: 25, windowMs: 60_000, keyPrefix: 'negotiate' });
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

  const userMessage = String(body?.userMessage || '').trim().slice(0, 1200);
  const counterparty = String(body?.counterparty || 'Landlord / Client').slice(0, 100);
  const contractTitle = String(body?.contractTitle || 'Agreement').slice(0, 120);
  const jurisdictionLabel = String(body?.jurisdictionLabel || 'Global Standard').slice(0, 120);
  const remainingFindings = Array.isArray(body?.remainingFindings) ? body.remainingFindings.slice(0, 8) : [];
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];
  const currentLeverage = Number(body?.currentLeverage ?? 35);

  if (!userMessage) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Say or type a counter-argument first.' }));
    return;
  }

  const validRemainingIds = new Set(remainingFindings.map((f) => String(f.clauseId).toUpperCase()));
  const demoMode = isDemoModeEnabled(body?.demoMode);

  const aiRes = demoMode
    ? { ok: false }
    : await callGeminiStructured({
        systemInstruction:
          'You roleplay a realistic, tough but pragmatic counterparty (landlord, hiring manager, or corporate client) negotiating a contract. Stay concise (2-3 spoken sentences). If the user gives a vague or weak plea, push back firmly (leverageDelta -5 to -10, concededClauseIds: []). If the user cites legal/market standards, specific clauses, or proposes a fair addendum/compromise, realistically CONCEDE 1 or 2 of the exact remaining clauseIds (leverageDelta +15 to +30) so they feel genuine negotiation progress. ONLY output clauseIds present in remainingFindings.',
        userPrompt: `Counterparty Persona: ${counterparty}
Contract: ${contractTitle}
Law Lens: ${jurisdictionLabel}
Current User Leverage: ${currentLeverage}/100
Remaining Unresolved Clauses:
${JSON.stringify(remainingFindings.map((f) => ({ clauseId: f.clauseId, title: f.title, statuteRef: f.statuteRef })))}
Recent Chat History:
${JSON.stringify(history)}

User's Latest Counter-Argument:
"${userMessage}"`,
        responseSchema: NEGOTIATE_SCHEMA,
        timeoutMs: 9000,
        temperature: 0.35
      });

  const result = aiRes.ok && aiRes.data ? aiRes.data : buildDeterministicSparringReply(userMessage, remainingFindings);
  const cleanConceded = (result.concededClauseIds || [])
    .map((id) => String(id).trim().toUpperCase())
    .filter((id) => validRemainingIds.has(id));

  const nextLeverage = Math.max(5, Math.min(100, currentLeverage + Number(result.leverageDelta || 0)));

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      counterpartyReply: result.counterpartyReply,
      leverageDelta: Number(result.leverageDelta || 0),
      nextLeverage,
      concededClauseIds: cleanConceded,
      coachTip: result.coachTip,
      suggestedNextMove: result.suggestedNextMove,
      toneLabel: cleanConceded.length > 0 ? 'CONCEDED CLAUSE' : result.toneLabel || 'NEGOTIATING',
      modelUsed: aiRes.ok ? aiRes.modelUsed : 'deterministic-sparring'
    })
  );
}
