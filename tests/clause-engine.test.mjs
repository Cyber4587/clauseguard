import test from 'node:test';
import assert from 'node:assert/strict';

import { CONTRACTS, getContractById } from '../engine/contracts.js';
import {
  splitIntoClauses,
  detectDeterministicTraps,
  computeFinancialExposure,
  computeWordDiff
} from '../engine/clause-rules.js';
import { auditContract } from '../engine/analyzer.js';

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
  assert.equal(afterRedlines.riskGrade, 'FAIR');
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
