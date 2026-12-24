import test from 'node:test';
import assert from 'node:assert/strict';

import { CONTRACTS, getContractById } from '../engine/contracts.js';
import {
  splitIntoClauses,
  detectDeterministicTraps,
  computeFinancialExposure,
  computeWordDiff,
  compareContractDrafts,
  resolveCurrency,
  formatMoney
} from '../engine/clause-rules.js';
import { auditContract } from '../engine/analyzer.js';
import { validatePublicTermsUrl, fetchWithRedirectValidation } from '../api/fetch-terms.js';
import { checkRateLimit, resetRateLimitsForTests } from '../api/_rate-limit.js';
import { pcmToWav } from '../api/speak.js';
import { resolveJurisdictionFromGeo } from '../api/geo.js';
import t3CheckHandler, { sanitizeRules } from '../api/t3-check.js';

test('splitIntoClauses extracts numbered clauses cleanly for all 6 contracts', () => {
  for (const c of CONTRACTS) {
    const clauses = splitIntoClauses(c.text);
    assert.ok(clauses.length >= 4, `${c.id}: expected >=4 clauses`);
    assert.equal(clauses[0].id, 'C1');
  }
});

test('detectDeterministicTraps achieves 100% recall across all 6 contracts and 22 labeled traps', () => {
  for (const c of CONTRACTS) {
    const res = detectDeterministicTraps(c.text, c.baseValueUsd);
    const detectedIds = new Set(res.findings.map((f) => f.ruleId));
    for (const expected of c.groundTruth.expectedRuleIds) {
      assert.ok(
        detectedIds.has(expected),
        `${c.id}: missed expected trap ${expected} (found: ${Array.from(detectedIds).join(', ')})`
      );
    }
  }
});

test('computeFinancialExposure reacts accurately to What-If sliders and accepted redlines', () => {
  const lease = getContractById('student-lease');
  const det = detectDeterministicTraps(lease.text, lease.baseValueUsd);

  const lowSim = computeFinancialExposure(det.findings, { missedCancelWindow: false, lateDays: 0, earlyExitMonths: 0 }, []);
  const highSim = computeFinancialExposure(det.findings, { missedCancelWindow: true, lateDays: 10, earlyExitMonths: 2 }, []);

  assert.ok(highSim.rawExposureUsd > lowSim.rawExposureUsd + 5000, 'What-If risk triggers must increase dollar exposure');
  assert.ok(highSim.fairnessScore < 40, 'Predatory lease should score <40 before redlines');

  const allIds = det.findings.map((f) => f.id);
  const afterRedlines = computeFinancialExposure(det.findings, { missedCancelWindow: true, lateDays: 10, earlyExitMonths: 2 }, allIds);
  assert.equal(afterRedlines.currentExposureUsd, 0);
  assert.equal(afterRedlines.savedUsd, highSim.rawExposureUsd);
  assert.equal(afterRedlines.fairnessScore, 100);
  assert.equal(afterRedlines.riskGrade, 'PROPOSED CHANGES: NOT YET AGREED');
});

test('computeWordDiff highlights deletions and additions cleanly', () => {
  const ops = computeWordDiff(
    'Tenant pays $75 per day late fee with no grace period.',
    'Tenant gets a 5 day grace period and $50 flat cap.'
  );
  assert.ok(ops.some((o) => o.type === 'del'));
  assert.ok(ops.some((o) => o.type === 'add'));
  assert.ok(ops.some((o) => o.type === 'same'));
});

test('auditContract end-to-end returns 100% grounded citations and negotiation packet in deterministic mode', async () => {
  const res = await auditContract({ contractId: 'freelance-dev', demoMode: true });
  assert.equal(res.ok, true);
  assert.ok(res.findings.length >= 4);
  assert.equal(res.citationAudit.groundingPct, 100);
  assert.ok(res.negotiation.subject.length > 10);
  assert.ok(res.negotiation.body.includes('Clause'));
  assert.ok(res.negotiation.pushbackCounters.length >= 2);
});

test('auditContract rejects empty input cleanly', async () => {
  const res = await auditContract({ customText: '   ', demoMode: true });
  assert.equal(res.ok, false);
  assert.ok(res.error.length > 5);
});

test('auditContract applies jurisdiction statutory lens cleanly', async () => {
  const res = await auditContract({ contractId: 'student-lease', jurisdiction: 'ng-lagos', demoMode: true });
  assert.equal(res.ok, true);
  assert.equal(res.jurisdiction, 'ng-lagos');
  assert.ok(res.findings.some((f) => /Lagos Tenancy Law|FCCPC/i.test(f.statuteRef)));

  const customRes = await auditContract({
    contractId: 'student-lease',
    jurisdiction: 'custom',
    customJurisdiction: 'Germany BGB §307',
    demoMode: true
  });
  assert.equal(customRes.ok, true);
  assert.equal(customRes.jurisdiction, 'custom');
  assert.ok(customRes.findings.some((f) => f.statuteRef.includes('Germany BGB §307')));
});

test('Live Terms URL scanner SSRF guard blocks localhost, private IPs, and non-http schemes', () => {
  assert.equal(validatePublicTermsUrl('https://github.com/site/terms').ok, true);
  for (const bad of ['http://localhost:3000', 'http://127.0.0.1', 'http://169.254.169.254/latest', 'http://10.0.0.1', 'file:///etc/passwd']) {
    assert.equal(validatePublicTermsUrl(bad).ok, false, `Must block SSRF: ${bad}`);
  }
});

test('Despina TTS pcmToWav wraps 24kHz 16-bit mono PCM in a valid RIFF/WAVE header', () => {
  const pcm = Buffer.alloc(4800, 0x12);
  const wav = pcmToWav(pcm, 24000, 1, 16);
  assert.equal(wav.length, 44 + 4800);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), 4800);
});

test('Geo auto-detector maps country & US state headers to applicable legal policy', () => {
  assert.equal(resolveJurisdictionFromGeo('NG').jurisdiction, 'ng-lagos');
  assert.equal(resolveJurisdictionFromGeo('GB').jurisdiction, 'uk');
  assert.equal(resolveJurisdictionFromGeo('US', 'NY').jurisdiction, 'us-ny');
  assert.equal(resolveJurisdictionFromGeo('DE').jurisdiction, 'eu');
  assert.equal(resolveJurisdictionFromGeo('JP').jurisdiction, 'custom');
  assert.equal(resolveJurisdictionFromGeo('').detected, false);
});

test('1. Negated sentences are not flagged as traps', () => {
  const negatedContract = [
    '1. RENEWAL. This Lease shall not automatically renew for an additional full 12 month term and does not require certified physical mail.',
    '2. DEPOSIT. There is no non-refundable cleaning fee or deposit fee.',
    '3. ENTRY. Landlord shall not enter the apartment without prior notice.',
    '4. HABITABILITY. Tenant does not waive all implied warranties of habitability.',
    '5. LIABILITY. Contractor shall not have unlimited personal liability.',
    '6. NON-COMPETE. There is no 24-month worldwide non-compete restriction.',
    '7. DISPUTES. Neither party agrees to binding individual arbitration or a class action waiver.'
  ].join('\n\n');
  const res = detectDeterministicTraps(negatedContract, 1500);
  assert.equal(res.findings.length, 0, `Expected 0 findings on negated clauses, got: ${res.findings.map((f) => f.ruleId).join(', ')}`);
});

test('2. Zero matched rules never returns 100/100 or FAIR/safe — requires manual review', async () => {
  const exp = computeFinancialExposure([], { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 }, []);
  assert.notEqual(exp.fairnessScore, 100);
  assert.equal(exp.fairnessScore, null);
  assert.equal(exp.needsManualReview, true);
  assert.match(exp.riskGrade, /MANUAL REVIEW/i);

  const res = await auditContract({
    customText: '1. PARTIES. Alice agrees to paint a fence for Bob on Tuesday for $200.',
    demoMode: true
  });
  assert.equal(res.exposure.fairnessScore, null);
  assert.match(res.plainEnglishVerdict, /manual.*review/i);
  assert.doesNotMatch(res.plainEnglishVerdict, /\bsafe\b/i);
});

test('3. Each rule gets a relevant per-country citation or is explicitly labeled unverified', async () => {
  const caRes = await auditContract({ contractId: 'student-lease', jurisdiction: 'us-ca', demoMode: true });
  const caRenewal = caRes.findings.find((f) => f.ruleId === 'AUTO_RENEWAL_LOCKIN');
  assert.equal(caRenewal.citationStatus, 'verified');
  assert.match(caRenewal.statuteRef, /17602/);

  const ghRes = await auditContract({ contractId: 'freelance-dev', jurisdiction: 'gh', demoMode: true });
  for (const f of ghRes.findings) {
    assert.equal(f.citationStatus, 'unverified');
    assert.match(f.statuteRef, /unverified/i);
  }
});

test('4. California deposit limit (AB 12 / CA Civil Code §1950.5(c)) flags >1 month deposit and explains exceptions', async () => {
  const caRes = await auditContract({ contractId: 'student-lease', jurisdiction: 'us-ca', demoMode: true });
  const depFlag = caRes.findings.find((f) => f.ruleId === 'CA_EXCESSIVE_DEPOSIT');
  assert.ok(depFlag, 'Must flag $2,175 deposit exceeding 1-month $1,450 rent cap in California');
  assert.equal(depFlag.citationStatus, 'verified');
  assert.match(depFlag.statuteRef, /1950\.5/i);
  assert.match(depFlag.whyRisky, /2 properties|4.*units/i);
  assert.match(depFlag.whyRisky, /service\s*member/i);
  assert.equal(depFlag.baseExposureUsd, 725);

  // Must NOT trigger for non-CA jurisdictions
  const ukRes = await auditContract({ contractId: 'student-lease', jurisdiction: 'uk', demoMode: true });
  assert.equal(ukRes.findings.some((f) => f.ruleId === 'CA_EXCESSIVE_DEPOSIT'), false);
});

test('5. Redline rewrites preserve original clause numbering/heading and stay internally consistent', () => {
  const custom = [
    '1. RENEWAL. This Lease shall automatically renew for an additional full 12 month term unless Tenant delivers written cancellation notice via certified physical mail at least 90 days prior to expiration. Failure to notify binds Tenant to the full renewal term.',
    '2. LATE FEES. Any invoice unpaid after 2 days incurs a $120 penalty plus $75 per day compounding late fee with no grace period.',
    '3. LIABILITY. Customer accepts unlimited personal liability for all consequential damages.'
  ].join('\n\n');
  const res = detectDeterministicTraps(custom, 1500);
  const renewal = res.findings.find((f) => f.ruleId === 'AUTO_RENEWAL_LOCKIN');
  const late = res.findings.find((f) => f.ruleId === 'EXCESSIVE_LATE_FEE');
  const liab = res.findings.find((f) => f.ruleId === 'UNLIMITED_LIABILITY');

  assert.doesNotMatch(renewal.fairRewrite, /binds\s+Tenant\s+to\s+the\s+full\s+renewal\s+term/i, 'Must not leave contradictory lock-in sentence');
  assert.match(late.fairRewrite, /^2\.\s+LATE FEES\./, 'Must preserve original clause number & heading (2. LATE FEES.)');
  assert.match(liab.fairRewrite, /^3\.\s+LIABILITY\./, 'Must preserve original clause number & heading (3. LIABILITY.)');
});

test('6. Financial exposure is explicitly marked as estimate and includes transparent formula per item', () => {
  const lease = getContractById('student-lease');
  const det = detectDeterministicTraps(lease.text, lease.baseValueUsd);
  const exp = computeFinancialExposure(det.findings, { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 }, []);
  assert.equal(exp.isEstimate, true);
  for (const item of exp.itemized) {
    assert.equal(typeof item.formula, 'string');
    assert.ok(item.formula.length > 5, `Item ${item.clauseId} must include a non-empty estimate formula`);
    assert.match(item.formula, /est/i);
  }
});

test('7. Selecting all redlines shows "Proposed changes: not yet agreed" instead of Safe to Sign / FAIR', () => {
  const lease = getContractById('student-lease');
  const det = detectDeterministicTraps(lease.text, lease.baseValueUsd);
  const allProposed = computeFinancialExposure(
    det.findings,
    { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 },
    det.findings.map((f) => f.id)
  );
  assert.equal(allProposed.riskGrade, 'PROPOSED CHANGES: NOT YET AGREED');
  assert.doesNotMatch(allProposed.riskGrade, /safe|fair/i);
});

test('8. Unknown US state or unspecified jurisdiction never defaults to California', async () => {
  const usUnknown = resolveJurisdictionFromGeo('US', '');
  assert.notEqual(usUnknown.jurisdiction, 'us-ca', 'US without state must not default to California');
  assert.equal(resolveJurisdictionFromGeo('US', 'CA').jurisdiction, 'us-ca');

  const noJur = await auditContract({ contractId: 'student-lease', jurisdiction: '', demoMode: true });
  assert.notEqual(noJur.jurisdiction, 'us-ca');
  assert.equal(noJur.findings.some((f) => f.ruleId === 'CA_EXCESSIVE_DEPOSIT'), false);
});

test('9. Mobile CSS prevents fixed-height topbar overlap and horizontal overflow at <=640px', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../styles/app.css', import.meta.url), 'utf8');
  const mobileBlock = css.slice(css.lastIndexOf('@media (max-width: 640px)'));
  assert.match(mobileBlock, /\.topbar\s*\{[^}]*height:\s*auto/i, 'Mobile .topbar must use height: auto so it never overlaps content');
  assert.match(mobileBlock, /\.command-actions\s*\{[^}]*grid-template-columns:/i, 'Mobile .command-actions must fit inside 390px cleanly');
});

test('10. Rate limiter blocks bursts, redirect check blocks private SSRF hops, and UI has legal & privacy notices', async () => {
  resetRateLimitsForTests();
  const fakeReq = { headers: { 'x-forwarded-for': '203.0.113.9' } };
  assert.equal(checkRateLimit(fakeReq, { limit: 2, windowMs: 60_000, keyPrefix: 'test' }).ok, true);
  assert.equal(checkRateLimit(fakeReq, { limit: 2, windowMs: 60_000, keyPrefix: 'test' }).ok, true);
  const blocked = checkRateLimit(fakeReq, { limit: 2, windowMs: 60_000, keyPrefix: 'test' });
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Redirect to loopback / cloud metadata must be blocked
  const mockFetch = async () => ({
    status: 302,
    headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' })
  });
  const redir = await fetchWithRedirectValidation('https://example.com/terms', mockFetch);
  assert.equal(redir.ok, false);
  assert.match(redir.error, /blocked redirect/i);

  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /Not Legal Advice/i);
  assert.match(html, /Google Gemini API/i);
  assert.match(html, /does not store/i);
});

test('11. README and SUBMISSION_KIT match real eval results and honest safety claims', async () => {
  const fs = await import('node:fs');
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const kit = fs.readFileSync(new URL('../SUBMISSION_KIT.md', import.meta.url), 'utf8');
  const evalJson = JSON.parse(fs.readFileSync(new URL('../eval/results.json', import.meta.url), 'utf8'));

  assert.match(readme, new RegExp(`${evalJson.summary.totalMatchedTraps}\\s*/\\s*${evalJson.summary.totalExpectedTraps}`));
  assert.match(readme, /24 \/ 24 PASS/);
  assert.match(readme, /Proposed changes: not yet agreed/i);
  assert.match(readme, /Not Legal Advice/i);
  assert.match(kit, /24 \/ 24 PASS/);
  assert.match(kit, /Proposed changes: not yet agreed/i);
  assert.doesNotMatch(kit, /Editorial Warm Paper/i);
});

test('12. Currency auto-detects from built-in countries, custom country text, and contract symbols', () => {
  assert.deepEqual(resolveCurrency('ng-lagos'), { symbol: '₦', code: 'NGN' });
  assert.deepEqual(resolveCurrency('uk'), { symbol: '£', code: 'GBP' });
  assert.deepEqual(resolveCurrency('custom', 'Germany BGB §307'), { symbol: '€', code: 'EUR' });
  assert.deepEqual(resolveCurrency('custom', 'Japan Civil Code'), { symbol: '¥', code: 'JPY' });
  assert.deepEqual(resolveCurrency('custom', 'Brazil Consumer Law'), { symbol: 'R$', code: 'BRL' });
  assert.deepEqual(resolveCurrency('custom', 'Philippines Rent Act'), { symbol: '₱', code: 'PHP' });
  assert.equal(formatMoney(16050, { symbol: '₦', code: 'NGN' }), '₦16,050');

  const lease = getContractById('student-lease');
  const det = detectDeterministicTraps(lease.text, lease.baseValueUsd);
  const ngExp = computeFinancialExposure(det.findings, { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 }, [], { symbol: '₦', code: 'NGN' });
  assert.match(ngExp.itemized[0].formula, /₦/);
});

test('13. compareContractDrafts verifies fixed traps, remaining traps, and newly snuck-in stealth traps', () => {
  const lease = getContractById('student-lease');
  const sneakyV2 = [
    '1. PREMISES AND TERM. Landlord leases Unit 4B at Maple Ridge Residences, California to Tenant for a twelve (12) month term commencing September 1, 2026 at a monthly rent of $1,450 due on the first of each month.',
    '2. AUTOMATIC RENEWAL LOCK-IN. This Lease shall convert to a flexible month-to-month term unless Tenant delivers written cancellation notice by email at least 14 days prior to renewal.',
    '3. SECURITY DEPOSIT AND FEES. Tenant shall pay a $1,450 refundable security deposit upon signing. There is no non-refundable cleaning fee.',
    '4. LATE PAYMENT PENALTIES. Rent received after the 2nd day of the month incurs an immediate $125 penalty plus $75 per day compounding late fee for every day rent remains unpaid, with no grace period.',
    '5. LANDLORD ENTRY AND ACCESS. Landlord shall provide 24 hours advance written notice before entering the apartment.',
    '6. HABITABILITY AND REPAIRS. Landlord warrants that the unit meets all habitability codes.',
    '7. DISPUTES AND DATA. Tenant agrees to binding individual arbitration with a class action waiver and grants Landlord a perpetual, irrevocable, royalty-free license to sell Tenant photos to advertisers.'
  ].join('\n\n');

  const cmp = compareContractDrafts(lease.text, sneakyV2, lease.baseValueUsd, 'us-ca', { symbol: '$', code: 'USD' });
  assert.ok(cmp.fixedTraps.some((f) => f.ruleId === 'AUTO_RENEWAL_LOCKIN'), 'Must verify auto-renewal was fixed');
  assert.ok(cmp.fixedTraps.some((f) => f.ruleId === 'NON_REFUNDABLE_DEPOSIT_FEE'), 'Must verify non-refundable fee was fixed');
  assert.ok(cmp.remainingTraps.some((f) => f.ruleId === 'EXCESSIVE_LATE_FEE'), 'Must flag late fee still remaining');
  assert.ok(cmp.newTrapsSnuckIn.some((f) => f.ruleId === 'FORCED_ARBITRATION_CLASS_WAIVER'), 'Must catch newly snuck-in arbitration trap');
  assert.ok(cmp.newTrapsSnuckIn.some((f) => f.ruleId === 'PERPETUAL_DATA_RESALE'), 'Must catch newly snuck-in data resale trap');
  assert.ok(cmp.changedClausesCount >= 5);
});

test('14. T3N /api/t3-check sanitizes rules, returns public metadata on GET, and rejects invalid DIDs or empty rules', async () => {
  const cleaned = sanitizeRules({
    min_age: 18,
    min_monthly_income_cents: 300000,
    residency_in: ['gb', 'IE', 'invalid', 'GB'],
    kyc_verified: true,
    id_not_expired: false,
    unknown_field: 'drop-me'
  });
  assert.deepEqual(cleaned, {
    min_age: 18,
    min_monthly_income_cents: 300000,
    residency_in: ['GB', 'IE'],
    kyc_verified: true
  });

  const runHandler = async (method, body) => {
    const res = {
      statusCode: 200,
      headers: {},
      body: '',
      setHeader(k, v) { this.headers[k] = v; },
      end(chunk) { this.body = chunk || ''; }
    };
    await t3CheckHandler({ method, headers: { 'x-forwarded-for': '198.51.100.7' }, body }, res);
    return { statusCode: res.statusCode, json: res.body ? JSON.parse(res.body) : null };
  };

  const getRes = await runHandler('GET');
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.json.ok, true);
  assert.match(getRes.json.contractId, /^z:[a-f0-9]+:vault$/i);

  const prevKey = process.env.T3N_AGENT_API_KEY;
  process.env.T3N_AGENT_API_KEY = 't3n_key_test_dummy';
  try {
    const badDid = await runHandler('POST', { piiDid: 'not-a-did', rules: { min_age: 18 } });
    assert.equal(badDid.statusCode, 400);
    assert.equal(badDid.json.ok, false);

    const emptyRules = await runHandler('POST', { rules: {} });
    assert.equal(emptyRules.statusCode, 400);
    assert.equal(emptyRules.json.ok, false);
  } finally {
    if (prevKey === undefined) delete process.env.T3N_AGENT_API_KEY;
    else process.env.T3N_AGENT_API_KEY = prevKey;
  }
});
