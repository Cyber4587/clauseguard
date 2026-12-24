/**
 * ClauseGuard — Vercel Serverless Route: GET / POST /api/t3-check
 * Stateless Terminal 3 (T3N) enclave agent check via @terminal3/t3n-sdk invoke().
 * Returns yes/no rule booleans only — never raw PII or API keys.
 */

import { invoke, InvokeError } from '@terminal3/t3n-sdk';
import { checkRateLimit } from './_rate-limit.js';

const MAX_BODY_BYTES = 16_384;
const DEFAULT_NODE_URL = 'https://cn-api.sg.testnet.t3n.terminal3.io';
const DEFAULT_CONTRACT_ID = 'z:88a83e3af049b94cda76bf11a7d8631535d11361:vault';
const DEFAULT_CONTRACT_VERSION = '0.1.0';
const DEFAULT_ORG_DID = 'did:t3n:149f75c14ae0ba50365d79563096aa4e836d3383';
const DEFAULT_AGENT_DID = 'did:t3n:421a4368a19324961e1a84eb0e89c93b9060cbd1';
const DEFAULT_PII_DID = 'did:t3n:88a83e3af049b94cda76bf11a7d8631535d11361';

const DID_RE = /^did:t3n:[a-f0-9]{16,128}$/i;
const ISO2_RE = /^[A-Z]{2}$/;

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on('data', (c) => {
      bytes += c.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('Payload exceeds 16KB limit.'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

function getConfig() {
  return {
    apiKey: (process.env.T3N_AGENT_API_KEY || process.env.AGENT_API_KEY || '').trim(),
    nodeUrl: (process.env.T3N_NODE_URL || DEFAULT_NODE_URL).trim(),
    contractId: (process.env.T3N_CONTRACT_ID || DEFAULT_CONTRACT_ID).trim(),
    contractVersion: (process.env.T3N_CONTRACT_VERSION || DEFAULT_CONTRACT_VERSION).trim(),
    orgDid: (process.env.T3N_ORG_DID || DEFAULT_ORG_DID).trim(),
    agentDid: (process.env.T3N_AGENT_DID || DEFAULT_AGENT_DID).trim(),
    defaultPiiDid: (process.env.T3N_DEFAULT_PII_DID || DEFAULT_PII_DID).trim()
  };
}

export function sanitizeRules(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const rules = {};

  if (Number.isFinite(Number(raw.min_age))) {
    const n = Math.round(Number(raw.min_age));
    if (n >= 1 && n <= 120) rules.min_age = n;
  }
  if (Number.isFinite(Number(raw.min_monthly_income_cents))) {
    const n = Math.round(Number(raw.min_monthly_income_cents));
    if (n >= 0 && n <= 100_000_000) rules.min_monthly_income_cents = n;
  }
  if (Number.isFinite(Number(raw.min_balance_cents))) {
    const n = Math.round(Number(raw.min_balance_cents));
    if (n >= 0 && n <= 1_000_000_000) rules.min_balance_cents = n;
  }
  if (Number.isFinite(Number(raw.account_open_min_months))) {
    const n = Math.round(Number(raw.account_open_min_months));
    if (n >= 0 && n <= 600) rules.account_open_min_months = n;
  }
  if (raw.kyc_verified === true) rules.kyc_verified = true;
  if (raw.id_not_expired === true) rules.id_not_expired = true;
  if (raw.employed === true) rules.employed = true;

  for (const listKey of ['residency_in', 'nationality_in']) {
    if (Array.isArray(raw[listKey])) {
      const cleaned = Array.from(
        new Set(
          raw[listKey]
            .map((c) => String(c || '').trim().toUpperCase())
            .filter((c) => ISO2_RE.test(c))
        )
      ).slice(0, 10);
      if (cleaned.length > 0) rules[listKey] = cleaned;
    }
  }

  return rules;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const cfg = getConfig();

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        configured: Boolean(cfg.apiKey),
        nodeUrl: cfg.nodeUrl,
        contractId: cfg.contractId,
        contractVersion: cfg.contractVersion,
        orgDid: cfg.orgDid,
        agentDid: cfg.agentDid,
        defaultPiiDid: cfg.defaultPiiDid
      })
    );
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed. Use GET or POST /api/t3-check.' }));
    return;
  }

  const rl = checkRateLimit(req, { limit: 20, windowMs: 60_000, keyPrefix: 't3check' });
  if (!rl.ok) {
    res.statusCode = 429;
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.end(JSON.stringify({ ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` }));
    return;
  }

  if (!cfg.apiKey) {
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        ok: false,
        error: 'Terminal 3 agent key is not configured on this server (set T3N_AGENT_API_KEY in environment).'
      })
    );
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

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Request body must be a JSON object.' }));
    return;
  }

  const requestedPiiDid = typeof body.piiDid === 'string' && body.piiDid.trim() ? body.piiDid.trim() : cfg.defaultPiiDid;
  if (!DID_RE.test(requestedPiiDid)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Invalid piiDid format. Expected did:t3n:<hex>.' }));
    return;
  }

  // Live security boundary proof: attempt unauthorized `store` call as the agent -> enclave must refuse with HTTP 403
  if (body.action === 'boundary-test') {
    const startedAt = performance.now();
    try {
      await invoke({
        baseUrl: cfg.nodeUrl,
        apiKey: cfg.apiKey,
        request: {
          contract_id: cfg.contractId,
          contract_version: cfg.contractVersion,
          function_name: 'store',
          pii_did: requestedPiiDid,
          input: {}
        }
      });
      res.statusCode = 500;
      res.end(
        JSON.stringify({
          ok: false,
          boundaryEnforced: false,
          error: 'Unexpected: agent store call was not refused by the enclave.'
        })
      );
    } catch (err) {
      const status = err instanceof InvokeError && Number.isInteger(err.status) ? err.status : 0;
      const enforced = status === 403;
      res.statusCode = enforced ? 200 : 502;
      res.end(
        JSON.stringify({
          ok: enforced,
          boundaryEnforced: enforced,
          attemptedFunction: 'store',
          refusedStatus: status,
          contractId: cfg.contractId,
          agentDid: cfg.agentDid,
          piiDid: requestedPiiDid,
          latencyMs: Math.round(performance.now() - startedAt),
          checkedAt: new Date().toISOString(),
          message: enforced
            ? 'Enclave refused unauthorized `store` call with HTTP 403 — agent is strictly limited to delegated `check`.'
            : 'Boundary check returned an unexpected status.'
        })
      );
    }
    return;
  }

  const rules = sanitizeRules(body.rules);
  if (Object.keys(rules).length === 0) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Provide at least one valid eligibility rule to check.' }));
    return;
  }

  const startedAt = performance.now();
  try {
    const result = await invoke({
      baseUrl: cfg.nodeUrl,
      apiKey: cfg.apiKey,
      request: {
        contract_id: cfg.contractId,
        contract_version: cfg.contractVersion,
        function_name: 'check',
        pii_did: requestedPiiDid,
        input: { rules }
      }
    });

    const answers = result && typeof result === 'object' && result.answers && typeof result.answers === 'object'
      ? result.answers
      : {};
    const values = Object.values(answers);
    const allPassed = values.length > 0 && values.every((v) => v === true);

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        mode: 'live-t3n-enclave',
        nodeUrl: cfg.nodeUrl,
        contractId: cfg.contractId,
        contractVersion: cfg.contractVersion,
        orgDid: cfg.orgDid,
        agentDid: cfg.agentDid,
        piiDid: requestedPiiDid,
        rulesAsked: rules,
        answers,
        allPassed,
        latencyMs: Math.round(performance.now() - startedAt),
        checkedAt: new Date().toISOString()
      })
    );
  } catch (err) {
    const status = err instanceof InvokeError && Number.isInteger(err.status) ? err.status : 502;
    const reason = err && typeof err === 'object' && 'reason' in err ? err.reason : undefined;
    const message =
      status === 403
        ? 'Enclave refused the check (HTTP 403): subject DID has not granted this agent check permission, or agent credits need a top-up.'
        : 'Terminal 3 enclave check failed. Retry in a moment.';
    res.statusCode = status >= 400 && status < 600 ? status : 502;
    res.end(
      JSON.stringify({
        ok: false,
        status,
        reason,
        error: message,
        latencyMs: Math.round(performance.now() - startedAt)
      })
    );
  }
}
