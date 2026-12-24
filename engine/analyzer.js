/**
 * ClauseGuard — Hybrid Multimodal AI + Deterministic Contract Auditor
 * Combines 12 deterministic statutory/fee-trap rules with live Gemini structured reasoning
 * (text or uploaded photo/screenshot), grounded clause citations, and negotiation packet synthesis.
 */

import crypto from 'node:crypto';
import { getContractById } from './contracts.js';
import { detectDeterministicTraps, computeFinancialExposure } from './clause-rules.js';
import { callGeminiStructured, isDemoModeEnabled } from './gemini.js';

const OCR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    counterparty: { type: 'STRING' },
    extractedText: { type: 'STRING' },
    estimatedBaseValueUsd: { type: 'INTEGER' }
  },
  required: ['title', 'extractedText']
};

const AUDIT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    plainEnglishVerdict: { type: 'STRING' },
    topWarning: { type: 'STRING' },
    extraSemanticTraps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          clauseId: { type: 'STRING' },
          title: { type: 'STRING' },
          severity: { type: 'STRING' },
          category: { type: 'STRING' },
          whyRisky: { type: 'STRING' },
          estimatedExposureUsd: { type: 'INTEGER' },
          fairRewrite: { type: 'STRING' }
        },
        required: ['clauseId', 'title', 'severity', 'whyRisky', 'fairRewrite']
      }
    },
    negotiationEmailSubject: { type: 'STRING' },
    negotiationEmailBody: { type: 'STRING' },
    pushbackCounters: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          theySay: { type: 'STRING' },
          youReply: { type: 'STRING' }
        },
        required: ['theySay', 'youReply']
      }
    }
  },
  required: ['plainEnglishVerdict', 'topWarning', 'negotiationEmailSubject', 'negotiationEmailBody', 'pushbackCounters']
};

function buildFallbackNegotiation(title, counterparty, findings, exposure) {
  const bullets = findings
    .slice(0, 5)
    .map((f) => `- Clause ${f.clauseId} (${f.title}): Please update to standard fair terms — ${f.fairRewrite}`)
    .join('\n');

  return {
    plainEnglishVerdict:
      findings.length > 0
        ? `Do not sign as-is. ClauseGuard detected ${findings.length} predatory or high-risk clause(s) creating ~$${exposure.rawExposureUsd.toLocaleString()} in estimated exposure.`
        : 'No automated rule matched this text. Zero matches does not mean the contract is risk-free — manual review by a qualified person is still needed before signing.',
    topWarning: findings[0]
      ? `Highest risk in ${findings[0].clauseId}: ${findings[0].title} — ${findings[0].whyRisky}`
      : 'Manual review needed: automated rules only check a limited set of known patterns.',
    negotiationEmailSubject: `Proposed Standard Redlines — ${title}`,
    negotiationEmailBody: `Hi ${counterparty || 'Team'},\n\nThank you for sending over ${title}. I'm excited to move forward once we align a few non-standard clauses with standard market terms:\n\n${bullets}\n\nI've attached the clean redlined wording for each clause. Once updated, I'm ready to sign immediately.\n\nBest regards,\n[Your Name]`,
    pushbackCounters: [
      {
        theySay: '"This is our standard boilerplate — everyone signs it."',
        youReply: '"I understand it’s a template; these specific edits only bring liability, fees, and renewal notice in line with standard market law so both sides are protected."'
      },
      {
        theySay: '"We can’t change our legal template."',
        youReply: '"No problem — we can keep the base template intact and attach a short 1-page Addendum overriding just these flagged clauses."'
      }
    ]
  };
}

export const JURISDICTION_NOTES = {
  global: 'Global Consumer & Commercial Fair-Contract Standard',
  'us-ca': 'California Law (CA Civil Code §1950.5, Bus. & Prof. §17602, Labor Code §2870)',
  'us-ny': 'New York Law (NY GOL §5-903, Freelance Isn’t Free Act, RPL §235-b)',
  'us-tx': 'Texas Law (TX Property Code Ch. 92, Deceptive Trade Practices Act)',
  uk: 'United Kingdom Law (Consumer Rights Act 2015, Tenant Fees Act 2019, UK GDPR)',
  eu: 'European Union Law (Unfair Contract Terms Directive 93/13/EEC, GDPR Art. 7)',
  'ng-lagos': 'Nigeria Law (Lagos Tenancy Law 2011, FCCPC Act 2018, NDPA 2023)',
  ca: 'Canada Law (Provincial Residential Tenancies Acts, Competition Act, PIPEDA)',
  in: 'India Law (Indian Contract Act 1872 §27/§74, Consumer Protection Act 2019)',
  au: 'Australia Law (Australian Consumer Law Unfair Contract Terms Regime)',
  za: 'South Africa Law (Consumer Protection Act 68 of 2008, Rental Housing Act)',
  ke: 'Kenya Law (Consumer Protection Act 2012, Data Protection Act 2019)',
  gh: 'Ghana Law (Contracts Act 1960, Rent Act 1963, Data Protection Act 2012)',
  ae: 'UAE Law (UAE Civil Transactions Law, Federal Consumer Protection Law)',
  sg: 'Singapore Law (Unfair Contract Terms Act, Consumer Protection Fair Trading Act)'
};

export async function auditContract(input = {}) {
  const startedAt = performance.now();
  const auditId = `aud_${crypto.randomBytes(4).toString('hex')}`;
  const demoMode = isDemoModeEnabled(input.demoMode);
  const customLaw = typeof input.customJurisdiction === 'string' ? input.customJurisdiction.trim().slice(0, 120) : '';
  const isCustomJurisdiction = input.jurisdiction === 'custom' && customLaw.length > 0;
  const jurisdiction = isCustomJurisdiction
    ? 'custom'
    : JURISDICTION_NOTES[input.jurisdiction]
    ? input.jurisdiction
    : 'global';
  const jurisdictionLabel = isCustomJurisdiction
    ? `Custom Jurisdiction (${customLaw})`
    : JURISDICTION_NOTES[jurisdiction];

  const preset = input.contractId ? getContractById(input.contractId) : null;
  let title = input.title || preset?.title || 'Uploaded Contract Audit';
  let counterparty = input.counterparty || preset?.counterparty || 'Counterparty';
  let category = input.category || preset?.category || 'Custom Agreement';
  let baseValueUsd = Number(input.baseValueUsd || preset?.baseValueUsd || 1200);
  let contractText = String(input.customText ?? preset?.text ?? '').trim();

  const modelsUsed = [];
  let llmMs = 0;
  let usedVision = false;

  // Step 1: Multimodal Vision / Multi-Page Paper / PDF OCR
  const hasImages = Boolean(input.imageBase64 || (Array.isArray(input.imagesBase64) && input.imagesBase64.length > 0));
  if (!contractText && hasImages) {
    usedVision = true;
    const pageCount = Array.isArray(input.imagesBase64) && input.imagesBase64.length > 0 ? input.imagesBase64.length : 1;
    const isPdf = String(input.mimeType || '').includes('pdf');
    const ocrRes = demoMode
      ? { ok: false }
      : await callGeminiStructured({
          systemInstruction:
            'You are a legal OCR specialist. Accurately transcribe every clause in order across all uploaded paper pages or document images, separated by blank lines (preserving clause numbers like 1., 2., 3.).',
          userPrompt: `Extract and stitch the complete contract text from ${pageCount > 1 ? `these ${pageCount} photographed paper pages` : isPdf ? 'this PDF document' : 'this photographed contract page'}, plus title, counterparty, and estimated base dollar value.`,
          imageBase64: input.imageBase64 || null,
          imagesBase64: Array.isArray(input.imagesBase64) ? input.imagesBase64 : null,
          mimeType: input.mimeType || 'image/jpeg',
          responseSchema: OCR_SCHEMA,
          timeoutMs: 13000
        });

    if (ocrRes.ok && ocrRes.data?.extractedText) {
      contractText = ocrRes.data.extractedText.trim();
      title = ocrRes.data.title || title;
      counterparty = ocrRes.data.counterparty || counterparty;
      if (ocrRes.data.estimatedBaseValueUsd > 0) baseValueUsd = ocrRes.data.estimatedBaseValueUsd;
      modelsUsed.push(ocrRes.modelUsed);
      llmMs += ocrRes.latencyMs;
    } else {
      return {
        ok: false,
        error: 'Could not transcribe contract photo (API unavailable or blurry image). Try pasting text or selecting a preset.'
      };
    }
  }

  if (!contractText) {
    return { ok: false, error: 'Provide a contract preset, pasted contract text, or a contract photo.' };
  }

  // Step 2: Deterministic 12-Rule Statutory & Fee-Trap Scan (<2ms)
  const det = detectDeterministicTraps(contractText, baseValueUsd, jurisdiction);
  const validClauseIds = new Set(det.clauses.map((c) => c.id));
  const simDefaults = { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 };
  const initialExposure = computeFinancialExposure(det.findings, simDefaults, []);

  // Step 3: Live Gemini Semantic Deep-Audit & Counter-Negotiation Synthesis
  const numberedClauses = det.clauses
    .map((c) => `[${c.id}] ${c.text}`)
    .join('\n\n')
    .slice(0, 7500);

  const aiRes = demoMode
    ? { ok: false }
    : await callGeminiStructured({
        systemInstruction:
          'You are ClauseGuard, an elite consumer-protection and contract-redline AI. Be plain-English, concise, and practical. Cite ONLY valid clause IDs (C1, C2, ...) that exist in the document. Only add extraSemanticTraps if there is a genuine risky clause NOT already in deterministicFindings.',
        userPrompt: `Contract Title: ${title}
Counterparty: ${counterparty}
Applicable Jurisdiction Lens: ${jurisdictionLabel}
Valid Clause IDs: ${Array.from(validClauseIds).join(', ')}
Deterministic Findings Already Detected:
${JSON.stringify(det.findings.map((f) => ({ clauseId: f.clauseId, ruleId: f.ruleId, title: f.title, baseExposureUsd: f.baseExposureUsd })))}

Contract Clauses:
${numberedClauses}`,
        responseSchema: AUDIT_SCHEMA,
        timeoutMs: 5000,
        maxOutputTokens: 900
      });

  let synthesis;
  if (aiRes.ok && aiRes.data) {
    synthesis = aiRes.data;
    modelsUsed.push(aiRes.modelUsed);
    llmMs += aiRes.latencyMs;
  } else {
    synthesis = buildFallbackNegotiation(title, counterparty, det.findings, initialExposure);
  }

  // Merge any genuinely novel, grounded AI semantic traps (never duplicate existing clauseId+rule)
  const mergedFindings = [...det.findings];
  const existingClauses = new Set(det.findings.map((f) => f.clauseId));
  let totalCitationsChecked = det.findings.length;
  let validCitationsCount = det.findings.length;

  for (const extra of synthesis.extraSemanticTraps || []) {
    totalCitationsChecked += 1;
    const cid = String(extra.clauseId || '').trim().toUpperCase();
    if (!validClauseIds.has(cid)) continue;
    validCitationsCount += 1;
    if (existingClauses.has(cid)) continue;

    const clauseObj = det.clauses.find((c) => c.id === cid);
    mergedFindings.push({
      id: `${cid}_AI_SEMANTIC`,
      ruleId: 'AI_SEMANTIC_RISK',
      clauseId: cid,
      clauseIndex: clauseObj?.index || 1,
      clauseHeading: clauseObj?.heading || cid,
      originalText: clauseObj?.text || '',
      title: extra.title,
      severity: ['CRITICAL', 'HIGH', 'MEDIUM'].includes(String(extra.severity).toUpperCase())
        ? String(extra.severity).toUpperCase()
        : 'MEDIUM',
      category: extra.category || 'Contract Risk',
      statuteRef: 'AI Semantic Contract Fairness Audit',
      whyRisky: extra.whyRisky,
      baseExposureUsd: Math.max(0, Math.min(25000, Number(extra.estimatedExposureUsd || 400))),
      simType: 'fixed',
      unitUsd: 0,
      fairRewrite: extra.fairRewrite,
      source: 'gemini-semantic'
    });
  }

  // Map each rule to a verified per-country citation, or explicitly label it "unverified"
  const VERIFIED_CITATIONS = {
    'us-ca': {
      AUTO_RENEWAL_LOCKIN: 'CA Bus. & Prof. Code §17602 (California Automatic Renewal Law)',
      NON_REFUNDABLE_DEPOSIT_FEE: 'CA Civil Code §1950.5 (Security Deposits — refundable less lawful itemized deductions)',
      CA_EXCESSIVE_DEPOSIT: 'CA Civil Code §1950.5(c) (AB 12: 1-month rent cap; 2-month exception for small landlords owning <= 2 properties / <= 4 units)',
      EXCESSIVE_LATE_FEE: 'CA Civil Code §1671(d) (Liquidated Damages in Residential Leases)',
      NO_NOTICE_ENTRY: 'CA Civil Code §1954 (24-Hour Advance Written Notice of Entry)',
      HABITABILITY_WAIVER: 'CA Civil Code §1941 & §1942.1 (Non-Waivable Implied Warranty of Habitability)',
      OVERBROAD_IP_ASSIGNMENT: 'CA Labor Code §2870 (Employee Invention Carve-Out)',
      BROAD_NON_COMPETE: 'CA Bus. & Prof. Code §16600 (Void Non-Compete Covenants)',
      PERPETUAL_DATA_RESALE: 'CA Civil Code §1798.120 (CCPA Right to Opt Out of Sale)'
    },
    'us-ny': {
      AUTO_RENEWAL_LOCKIN: 'NY General Obligations Law §5-903 / §5-905 (Automatic Renewal Notice)',
      NON_REFUNDABLE_DEPOSIT_FEE: 'NY General Obligations Law §7-108 (Security Deposit Limits & Return)',
      EXCESSIVE_LATE_FEE: 'NY Real Property Law §238-a (Late Fee Cap: lesser of $50 or 5% after 5-day grace)',
      HABITABILITY_WAIVER: 'NY Real Property Law §235-b (Non-Waivable Warranty of Habitability)',
      DELAYED_PAYMENT_NO_KILLFEE: 'NY Labor Law §191-d (Freelance Isn’t Free Act — 30-Day Timely Payment)'
    },
    uk: {
      AUTO_RENEWAL_LOCKIN: 'UK Consumer Rights Act 2015 Part 2 (Unfair Contract Terms)',
      NON_REFUNDABLE_DEPOSIT_FEE: 'UK Tenant Fees Act 2019 (Ban on Non-Refundable Admin/Cleaning Fees)',
      EXCESSIVE_LATE_FEE: 'UK Tenant Fees Act 2019 Sch. 1 (Default Fee Limits)',
      HABITABILITY_WAIVER: 'UK Homes (Fitness for Human Habitation) Act 2018',
      UNILATERAL_PRICE_HIKE: 'UK Consumer Rights Act 2015 Sch. 2 (Unilateral Price Variation)',
      PERPETUAL_DATA_RESALE: 'UK GDPR Art. 7 (Conditions for Consent)'
    },
    eu: {
      AUTO_RENEWAL_LOCKIN: 'EU Unfair Contract Terms Directive 93/13/EEC',
      UNILATERAL_PRICE_HIKE: 'EU Unfair Contract Terms Directive 93/13/EEC',
      PERPETUAL_DATA_RESALE: 'EU GDPR Art. 6 & Art. 7 (Lawful Basis & Consent)'
    },
    'ng-lagos': {
      NON_REFUNDABLE_DEPOSIT_FEE: 'Lagos Tenancy Law 2011 & FCCPC Act 2018 (Unfair Consumer Terms)',
      NO_NOTICE_ENTRY: 'Lagos Tenancy Law 2011 (Tenant Right to Quiet Enjoyment)',
      HABITABILITY_WAIVER: 'Lagos Tenancy Law 2011 (Landlord Structural Repair Obligations)',
      PERPETUAL_DATA_RESALE: 'Nigeria Data Protection Act (NDPA) 2023 (Consent Requirements)'
    },
    in: {
      BROAD_NON_COMPETE: 'Indian Contract Act 1872 §27 (Agreements in Restraint of Trade Void)',
      EXCESSIVE_LATE_FEE: 'Indian Contract Act 1872 §74 (Reasonable Compensation vs. Penalty)'
    }
  };

  mergedFindings.forEach((f) => {
    const verified = f.source === 'deterministic-rules' ? VERIFIED_CITATIONS[jurisdiction]?.[f.ruleId] : null;
    if (verified) {
      f.statuteRef = verified;
      f.citationStatus = 'verified';
    } else {
      f.statuteRef = isCustomJurisdiction
        ? `Unverified — custom reference (${customLaw}; verify local statute)`
        : 'Unverified — general fairness pattern (verify local statute before relying)';
      f.citationStatus = 'unverified';
    }
  });
  mergedFindings.sort((a, b) => a.clauseIndex - b.clauseIndex);

  const finalExposure = computeFinancialExposure(mergedFindings, simDefaults, []);
  const groundingPct =
    totalCitationsChecked > 0 ? Math.round((validCitationsCount / totalCitationsChecked) * 100) : 100;

  return {
    ok: true,
    auditId,
    jurisdiction,
    jurisdictionLabel,
    contractId: preset?.id || (usedVision ? 'uploaded-photo' : 'custom-text'),
    title,
    counterparty,
    category,
    baseValueUsd,
    usedVision,
    mode: modelsUsed.length > 0 ? 'live-hybrid-ai' : demoMode ? 'deterministic-demo' : 'deterministic-fallback',
    clauses: det.clauses,
    findings: mergedFindings,
    exposure: finalExposure,
    plainEnglishVerdict: synthesis.plainEnglishVerdict,
    topWarning: synthesis.topWarning,
    negotiation: {
      subject: synthesis.negotiationEmailSubject,
      body: synthesis.negotiationEmailBody,
      pushbackCounters: Array.isArray(synthesis.pushbackCounters) ? synthesis.pushbackCounters.slice(0, 4) : []
    },
    citationAudit: {
      totalCitations: totalCitationsChecked,
      validCitations: validCitationsCount,
      groundingPct
    },
    metrics: {
      totalMs: Math.round(performance.now() - startedAt),
      deterministicMs: det.durationMs,
      llmMs,
      modelsUsed: Array.from(new Set(modelsUsed))
    }
  };
}
