/**
 * ClauseGuard — Live Reproducible 6-Contract Evaluation Benchmark (`npm run eval`)
 * Measures Trap Recall, Clause Citation Grounding, Exposure Accuracy, and Latency
 * live against Gemini + Deterministic 12-Rule Engine, persisting `eval/results.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { CONTRACTS } from '../engine/contracts.js';
import { auditContract } from '../engine/analyzer.js';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

async function main() {
  console.log(`\nRunning ClauseGuard Live Benchmark across ${CONTRACTS.length} real contracts...\n`);
  const cases = [];
  let totalExpected = 0;
  let totalMatched = 0;

  for (let i = 0; i < CONTRACTS.length; i++) {
    const c = CONTRACTS[i];
    const res = await auditContract({ contractId: c.id, demoMode: false });
    const detectedRules = new Set(res.findings.map((f) => f.ruleId));
    const expected = c.groundTruth.expectedRuleIds;
    const matched = expected.filter((id) => detectedRules.has(id)).length;

    totalExpected += expected.length;
    totalMatched += matched;

    const row = {
      contractId: c.id,
      category: c.category,
      mode: res.mode,
      modelsUsed: res.metrics.modelsUsed,
      expectedTraps: expected.length,
      matchedTraps: matched,
      totalFindings: res.findings.length,
      rawExposureUsd: res.exposure.rawExposureUsd,
      fairnessScore: res.exposure.fairnessScore,
      groundingPct: res.citationAudit.groundingPct,
      totalMs: res.metrics.totalMs,
      deterministicMs: res.metrics.deterministicMs
    };
    cases.push(row);

    console.log(
      `[${i + 1}/${CONTRACTS.length}] ${c.id.padEnd(22)} | Recall: ${matched}/${expected.length} | Exposure: $${row.rawExposureUsd.toLocaleString().padStart(6)} | Cite: ${row.groundingPct}% | ${row.totalMs}ms (${row.mode})`
    );
  }

  const meanGroundingPct = Math.round(cases.reduce((s, r) => s + r.groundingPct, 0) / cases.length);
  const meanTotalMs = Math.round(cases.reduce((s, r) => s + r.totalMs, 0) / cases.length);
  const meanDeterministicMs = Number((cases.reduce((s, r) => s + r.deterministicMs, 0) / cases.length).toFixed(2));
  const primaryModel = cases.find((c) => c.modelsUsed.length > 0)?.modelsUsed[0] || 'deterministic-rules';
  const liveCount = cases.filter((c) => c.mode === 'live-hybrid-ai').length;

  const output = {
    generatedAt: new Date().toISOString(),
    summary: {
      totalContracts: cases.length,
      liveContracts: liveCount,
      totalExpectedTraps: totalExpected,
      totalMatchedTraps: totalMatched,
      trapRecallPct: Math.round((totalMatched / totalExpected) * 100),
      meanGroundingPct,
      meanTotalMs,
      meanDeterministicMs,
      primaryModel
    },
    cases
  };

  fs.writeFileSync(path.resolve(process.cwd(), 'eval', 'results.json'), JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log('\n=== ClauseGuard Eval Summary ===');
  console.log(`Trap Recall         : ${output.summary.trapRecallPct}% (${totalMatched}/${totalExpected})`);
  console.log(`Citation Grounding  : ${output.summary.meanGroundingPct}%`);
  console.log(`Mean Total Latency  : ${output.summary.meanTotalMs} ms (Rules: ${output.summary.meanDeterministicMs} ms)`);
  console.log(`Primary Model       : ${output.summary.primaryModel} (${liveCount}/${cases.length} live)`);
  console.log('Saved -> eval/results.json\n');

  if (totalMatched < totalExpected) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Eval failed:', err);
  process.exitCode = 1;
});
