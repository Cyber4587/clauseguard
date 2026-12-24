/**
 * ClauseGuard — Editorial Contract X-Ray, 60fps What-If Simulator & Redline Studio
 */

import { getFeaturedContracts, getContractById } from '../engine/contracts.js';
import { computeFinancialExposure, computeWordDiff, compareContractDrafts, resolveCurrency, formatMoney } from '../engine/clause-rules.js';

const state = {
  contracts: getFeaturedContracts(),
  selectedId: 'student-lease',
  jurisdiction: '',
  customJurisdiction: '',
  autoMove: (() => {
    try {
      return localStorage.getItem('clauseguard_automove') !== 'off';
    } catch {
      return true;
    }
  })(),
  rightTab: 'traps',
  loading: false,
  audit: null,
  selectedClauseId: null,
  acceptedIds: new Set(),
  simParams: {
    missedCancelWindow: true,
    lateDays: 5,
    earlyExitMonths: 1
  },
  sparring: {
    leverage: 35,
    voiceReplies: false,
    busy: false,
    messages: [],
    coachTip: 'Tip: Cite a specific clause ID + statutory standard and propose a 1-page addendum to force a live concession!'
  },
  evalResults: null,
  compareV2Text: '',
  compareResult: null,
  t3Vault: {
    busy: false,
    meta: null,
    result: null,
    error: '',
    piiDid: 'did:t3n:88a83e3af049b94cda76bf11a7d8631535d11361',
    minIncomeUsd: 3000,
    minAge: 18,
    minMonths: 12,
    residency: 'GB, IE',
    kycVerified: true,
    idNotExpired: true,
    attachToEmail: false,
    boundaryResult: null,
    lastSyncedKey: ''
  },
  custom: {
    title: 'Custom Agreement Draft',
    counterparty: 'Acme Counterparty',
    baseValueUsd: 1500,
    text: `1. TERM AND AUTO-RENEWAL. This agreement shall automatically renew for an additional full 12 month term unless Customer sends written notice via certified physical mail at least 90 days prior to expiration.\n\n2. LATE FEES. Any invoice unpaid after 2 days incurs a $120 penalty plus $75 per day compounding late fee with no grace period.\n\n3. LIABILITY. Customer accepts unlimited personal liability for all consequential and lost-profit damages.`
  }
};

// --- DOM ---
const presetStrip = document.getElementById('presetStrip');
const auditBtn = document.getElementById('auditBtn');
const auditBtnText = document.getElementById('auditBtnText');
const acceptAllBtn = document.getElementById('acceptAllBtn');
const jurisdictionSelect = document.getElementById('jurisdictionSelect');
const customLawInput = document.getElementById('customLawInput');
const speakBtn = document.getElementById('speakBtn');
const speakBtnText = document.getElementById('speakBtnText');
const autoMoveBtn = document.getElementById('autoMoveBtn');
const autoMoveText = document.getElementById('autoMoveText');
const toolsMenuBtn = document.getElementById('toolsMenuBtn');
const toolsPopover = document.getElementById('toolsPopover');
const toggleScanDockBtn = document.getElementById('toggleScanDockBtn');
const smartDropZone = document.getElementById('smartDropZone');
const termsUrlInput = document.getElementById('termsUrlInput');
const scanTermsBtn = document.getElementById('scanTermsBtn');
const uploadPhotoBtn = document.getElementById('uploadPhotoBtn');
const photoInput = document.getElementById('photoInput');
const autopilotBtn = document.getElementById('autopilotBtn');
const inspectorBtn = document.getElementById('inspectorBtn');
const inspectorDrawer = document.getElementById('inspectorDrawer');
const scanOverlay = document.getElementById('scanOverlay');
const scanHudTitle = document.getElementById('scanHudTitle');
const scanHudTimer = document.getElementById('scanHudTimer');

let scanHudInterval = null;

function showScanHud(title) {
  if (!scanOverlay) return;
  if (scanHudTitle) scanHudTitle.textContent = title || 'Running Contract X-Ray...';
  const started = performance.now();
  if (scanHudTimer) scanHudTimer.textContent = '0.0s';

  clearInterval(scanHudInterval);
  scanHudInterval = setInterval(() => {
    if (scanHudTimer) scanHudTimer.textContent = `${((performance.now() - started) / 1000).toFixed(1)}s`;
  }, 100);

  scanOverlay.classList.add('open');
  scanOverlay.setAttribute('aria-hidden', 'false');
}

function hideScanHud() {
  clearInterval(scanHudInterval);
  scanHudInterval = null;
  if (!scanOverlay) return;
  scanOverlay.classList.remove('open');
  scanOverlay.setAttribute('aria-hidden', 'true');
}

function syncAutoMoveUi() {
  if (!autoMoveBtn) return;
  autoMoveBtn.classList.toggle('is-on', state.autoMove);
  autoMoveBtn.classList.toggle('is-off', !state.autoMove);
  autoMoveBtn.setAttribute('aria-pressed', String(state.autoMove));
  if (autoMoveText) autoMoveText.textContent = state.autoMove ? 'Auto-Move: ON' : 'Auto-Move: OFF';
}

autoMoveBtn?.addEventListener('click', () => {
  state.autoMove = !state.autoMove;
  try {
    localStorage.setItem('clauseguard_automove', state.autoMove ? 'on' : 'off');
  } catch {}
  syncAutoMoveUi();
  showToast(state.autoMove ? 'Auto-Move ON — smooth auto-scroll active' : 'Auto-Move OFF — manual scroll control');
});
syncAutoMoveUi();

toolsMenuBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = toolsPopover.hidden;
  toolsPopover.hidden = !willOpen;
  toolsMenuBtn.setAttribute('aria-expanded', String(willOpen));
});
document.addEventListener('click', (e) => {
  if (toolsPopover && !toolsPopover.hidden && !toolsPopover.contains(e.target) && !toolsMenuBtn?.contains(e.target)) {
    toolsPopover.hidden = true;
    toolsMenuBtn?.setAttribute('aria-expanded', 'false');
  }
  const expPop = document.getElementById('exportPopover');
  const expBtn = document.getElementById('exportMenuBtn');
  if (expPop && !expPop.hidden && !expPop.contains(e.target) && !expBtn?.contains(e.target)) {
    expPop.hidden = true;
    expBtn?.setAttribute('aria-expanded', 'false');
  }
});

toggleScanDockBtn?.addEventListener('click', () => {
  if (!smartDropZone) return;
  const willOpen = smartDropZone.hidden;
  smartDropZone.hidden = !willOpen;
  toggleScanDockBtn.setAttribute('aria-expanded', String(willOpen));
  toggleScanDockBtn.classList.toggle('is-on', willOpen);
});
const inspectorContent = document.getElementById('inspectorContent');
const narratorStrip = document.getElementById('narratorStrip');
const narratorBadge = document.getElementById('narratorBadge');
const narratorText = document.getElementById('narratorText');
const docCategory = document.getElementById('docCategory');
const docTitle = document.getElementById('docTitle');
const docMeta = document.getElementById('docMeta');
const docBody = document.getElementById('docBody');
const rightTabs = document.getElementById('rightTabs');
const rightActions = document.getElementById('rightActions');
const rightBody = document.getElementById('rightBody');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getActiveCurrency() {
  const activeText =
    state.selectedId === 'custom'
      ? state.custom.text
      : getContractById(state.selectedId)?.text || '';
  return resolveCurrency(state.jurisdiction, state.customJurisdiction, activeText);
}

function fmtUsd(n) {
  return formatMoney(n, getActiveCurrency());
}

// --- Preset Strip ---
function renderPresetStrip() {
  const btns = state.contracts.map(
    (c) => `
      <button type="button" class="preset-chip ${state.selectedId === c.id ? 'active' : ''}" data-id="${c.id}" role="tab" aria-selected="${state.selectedId === c.id}">
        ${escapeHtml(c.shortLabel)}
      </button>
    `
  );
  btns.push(`
    <button type="button" class="preset-chip ${state.selectedId === 'custom' ? 'active' : ''}" data-id="custom" role="tab" aria-selected="${state.selectedId === 'custom'}">
      Paste Contract
    </button>
  `);
  presetStrip.innerHTML = btns.join('');
  if (auditBtn) {
    auditBtn.hidden = false;
  }
}

// --- Live 60fps Scorecard Update ---
function getLiveExposure() {
  if (!state.audit) return null;
  return computeFinancialExposure(state.audit.findings, state.simParams, state.acceptedIds, getActiveCurrency());
}

function renderScorecard() {
  const exp = getLiveExposure();
  const kFairness = document.getElementById('kFairness');
  const kGrade = document.getElementById('kGrade');
  const kExposure = document.getElementById('kExposure');
  const kRawSub = document.getElementById('kRawSub');
  const kSaved = document.getElementById('kSaved');
  const kRedlineCount = document.getElementById('kRedlineCount');
  const kTraps = document.getElementById('kTraps');
  const kModeSub = document.getElementById('kModeSub');

  const trapTabBadge = document.getElementById('trapTabBadge');
  if (!exp) {
    kFairness.textContent = '--';
    kFairness.className = 'score-big';
    kGrade.textContent = 'READY';
    kGrade.className = 'grade-pill';
    kExposure.textContent = '--';
    kRawSub.textContent = 'click Run X-Ray';
    kSaved.textContent = '$0';
    kRedlineCount.textContent = '0 / 0 accepted';
    kTraps.textContent = '--';
    kTraps.className = 'score-big';
    kModeSub.textContent = 'click Run X-Ray';
    if (trapTabBadge) trapTabBadge.hidden = true;
    acceptAllBtn.disabled = true;
    if (speakBtn) speakBtn.disabled = true;
    return;
  }

  const remainingFindings = state.audit.findings.filter((f) => !state.acceptedIds.has(f.id));
  const remainingCount = remainingFindings.length;
  const critCount = remainingFindings.filter((f) => f.severity === 'CRITICAL').length;
  const highCount = remainingFindings.filter((f) => f.severity === 'HIGH').length;

  if (exp.needsManualReview) {
    kFairness.textContent = 'Review';
    kFairness.className = 'score-big warn';
    kGrade.textContent = 'MANUAL REVIEW NEEDED';
    kGrade.className = 'grade-pill caution';
  } else {
    kFairness.textContent = `${exp.fairnessScore}/100`;
    kFairness.className = `score-big ${exp.fairnessScore >= 85 ? 'good' : exp.fairnessScore >= 60 ? 'warn' : 'danger'}`;
    kGrade.textContent = exp.riskGrade;
    kGrade.className = `grade-pill ${exp.riskGrade.toLowerCase().replace(/\s+/g, '-')}`;
  }

  kExposure.textContent = fmtUsd(exp.currentExposureUsd);
  kExposure.className = `score-big ${exp.currentExposureUsd === 0 ? 'good' : 'danger'}`;
  kRawSub.textContent = `baseline ${fmtUsd(exp.rawExposureUsd)} if signed as-is`;

  kSaved.textContent = `+${fmtUsd(exp.savedUsd)}`;
  kRedlineCount.textContent = `${exp.acceptedCount} / ${exp.totalFindings} redlines accepted`;

  kTraps.textContent = exp.needsManualReview
    ? '0 Matched'
    : remainingCount === 0
    ? '0 Left'
    : `${remainingCount} Trap${remainingCount === 1 ? '' : 's'}`;
  kTraps.className = `score-big ${exp.needsManualReview ? 'warn' : remainingCount === 0 ? 'good' : 'danger'}`;
  kModeSub.textContent = exp.needsManualReview
    ? 'Manual review still needed'
    : remainingCount === 0
    ? 'Proposed edits — not yet agreed'
    : [critCount ? `${critCount} Critical` : '', highCount ? `${highCount} High` : ''].filter(Boolean).join(' · ') ||
      `${state.audit.citationAudit.groundingPct}% cited`;

  if (trapTabBadge) {
    trapTabBadge.hidden = false;
    trapTabBadge.textContent = String(remainingCount);
    trapTabBadge.classList.toggle('is-safe', remainingCount === 0);
  }

  acceptAllBtn.disabled = exp.totalFindings === 0;
  if (speakBtn) speakBtn.disabled = false;
  const acceptAllText = document.getElementById('acceptAllText');
  if (acceptAllText) {
    acceptAllText.textContent =
      exp.acceptedCount === exp.totalFindings && exp.totalFindings > 0
        ? 'Reset Fixes'
        : 'Auto-Fix All';
  }
}

// --- Left Pane: Document Sheet or Custom Editor ---
function renderWordDiffHtml(orig, fair) {
  const tokens = computeWordDiff(orig, fair);
  return tokens
    .map((t) => {
      if (t.type === 'del') return `<span class="diff-del">${escapeHtml(t.text)}</span>`;
      if (t.type === 'add') return `<span class="diff-add">${escapeHtml(t.text)}</span>`;
      return escapeHtml(t.text);
    })
    .join(' ');
}

function renderDocumentPane() {
  if (state.selectedId === 'custom' && (!state.audit || state.audit.contractId !== 'custom-text')) {
    docCategory.textContent = 'CUSTOM CONTRACT COMPOSER';
    docTitle.textContent = state.custom.title;
    docMeta.textContent = 'Paste any lease, offer, or terms';
    docBody.innerHTML = `
      <div class="custom-form">
        <div class="custom-row">
          <label class="field-label">Contract Title
            <input class="field-input" id="cTitle" value="${escapeHtml(state.custom.title)}" />
          </label>
          <label class="field-label">Base Contract Value (${escapeHtml(getActiveCurrency().code)})
            <input class="field-input" id="cBase" type="number" min="0" step="1" value="${escapeHtml(String(state.custom.baseValueUsd))}" />
          </label>
        </div>
        <label class="field-label">Contract Clauses (separate clauses with blank lines)
          <textarea class="field-textarea" id="cText" rows="13">${escapeHtml(state.custom.text)}</textarea>
        </label>
      </div>
    `;
    ['cTitle', 'cBase', 'cText'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        state.custom.title = document.getElementById('cTitle').value;
        const cleanBase = String(document.getElementById('cBase').value || '').replace(/[^\d]/g, '');
        state.custom.baseValueUsd = cleanBase ? Number(cleanBase) : 1000;
        state.custom.text = document.getElementById('cText').value;
        docTitle.textContent = state.custom.title;
        const det = detectJurisdictionFromContractText(state.custom.text, state.custom.counterparty);
        if (det) {
          state.jurisdiction = det.jurisdiction;
          if (jurisdictionSelect) jurisdictionSelect.value = det.jurisdiction;
          if (det.jurisdiction === 'custom' && det.customJurisdiction) {
            state.customJurisdiction = det.customJurisdiction;
            if (customLawInput) {
              customLawInput.value = det.customJurisdiction;
              customLawInput.hidden = false;
            }
          } else if (customLawInput) {
            customLawInput.hidden = true;
          }
          renderPolicyStrip(det.sourceLabel);
          renderScorecard();
        }
      });
    });
    return;
  }

  const preset = getContractById(state.selectedId);
  const clauses = state.audit?.clauses || [];

  const activeCountry =
    !state.jurisdiction
      ? 'PICK COUNTRY'
      : state.jurisdiction === 'custom' && state.customJurisdiction
      ? state.customJurisdiction
      : (POLICY_DETAILS[state.jurisdiction] || POLICY_DETAILS.global).country;
  docCategory.textContent = `${state.audit?.category || preset?.category || 'CONTRACT'} · ${activeCountry.toUpperCase()}`;
  docTitle.textContent = state.audit?.title || preset?.title || 'Contract';
  docMeta.textContent = state.audit
    ? `${clauses.length} clauses · ${state.audit.counterparty}`
    : preset?.unitLabel || '';

  if (!state.audit) {
    const rawBlocks = (preset?.text || '').split(/\n{2,}/).filter(Boolean);
    docBody.innerHTML = rawBlocks
      .map(
        (b, i) => `
        <article class="clause-block">
          <div class="clause-meta"><span class="clause-id">C${i + 1}</span></div>
          <p class="clause-text">${escapeHtml(b)}</p>
        </article>
      `
      )
      .join('');
    return;
  }

  const findingsByClause = new Map();
  for (const f of state.audit.findings) {
    if (!findingsByClause.has(f.clauseId)) findingsByClause.set(f.clauseId, []);
    findingsByClause.get(f.clauseId).push(f);
  }

  docBody.innerHTML = clauses
    .map((c) => {
      const cFindings = findingsByClause.get(c.id) || [];
      const top = cFindings[0];
      const allAccepted = cFindings.length > 0 && cFindings.every((f) => state.acceptedIds.has(f.id));
      let cls = '';
      let badge = '';
      if (top) {
        if (allAccepted) {
          cls = 'risk-fixed';
          badge = `<span class="sev-tag FIXED">PROPOSED CHANGE</span>`;
        } else {
          cls = `risk-${top.severity.toLowerCase()}`;
          badge = `<span class="sev-tag ${top.severity}">${top.severity} TRAP</span>`;
        }
      }
      if (state.selectedClauseId === c.id) cls += ' selected';

      const bodyHtml =
        top && allAccepted
          ? `<div class="diff-box" style="margin-top:4px;">${renderWordDiffHtml(c.text, top.fairRewrite)}</div>`
          : `<p class="clause-text">${escapeHtml(c.text)}</p>`;

      return `
        <article class="clause-block ${cls}" data-clause-id="${c.id}" tabindex="0">
          <div class="clause-meta">
            <span class="clause-id">${c.id} · ${escapeHtml(c.heading)}</span>
            ${badge}
          </div>
          ${bodyHtml}
        </article>
      `;
    })
    .join('');
}

function jumpToClause(clauseId) {
  state.selectedClauseId = clauseId;
  renderDocumentPane();
  const target = docBody.querySelector(`.clause-block[data-clause-id="${clauseId}"]`);
  if (target && state.autoMove) {
    const top = Math.max(0, target.offsetTop - docBody.clientHeight / 3);
    docBody.scrollTo({ top, behavior: 'smooth' });
    if (window.innerWidth <= 1040) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}

function scrollPaneSmooth(container, ratio) {
  if (!container || !state.autoMove) return;
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  container.scrollTo({ top: Math.round(maxScroll * ratio), behavior: 'smooth' });
}

// --- Right Pane ---
function buildRedlineMarkdown() {
  const a = state.audit;
  const exp = getLiveExposure();
  return [
    `# ClauseGuard Redline Packet — ${a.title}`,
    '',
    `- **Fairness Score:** ${exp.fairnessScore}/100 (${exp.riskGrade})`,
    `- **Baseline Hidden Exposure:** ${fmtUsd(exp.rawExposureUsd)}`,
    `- **Saved by Accepted Redlines:** ${fmtUsd(exp.savedUsd)}`,
    '',
    '## Plain-English Verdict',
    a.plainEnglishVerdict,
    '',
    '## Flagged Clauses & Fair Rewrites',
    ...a.findings.map(
      (f) =>
        `### ${f.clauseId} — ${f.title} (${f.severity})\n- **Statute / Benchmark:** ${f.statuteRef}\n- **Why Risky:** ${f.whyRisky}\n- **Proposed Fair Rewrite:** ${f.fairRewrite}\n`
    ),
    '## Counter-Negotiation Email',
    `**Subject:** ${a.negotiation.subject}`,
    '',
    a.negotiation.body
  ].join('\n');
}

function downloadFile(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildCleanContractText() {
  const a = state.audit;
  if (!a) return '';
  const rewriteByClause = new Map();
  for (const f of a.findings) {
    if (state.acceptedIds.has(f.id)) rewriteByClause.set(f.clauseId, f.fairRewrite);
  }
  return [
    `${a.title} (Proposed Changes — Not Yet Agreed — ClauseGuard)`,
    '='.repeat(54),
    '',
    ...a.clauses.map((c) => rewriteByClause.get(c.id) || c.text)
  ].join('\n\n');
}

function renderRightActions() {
  if (!state.audit) {
    rightActions.innerHTML = '';
    return;
  }
  rightActions.innerHTML = `
    <div class="export-menu-wrap">
      <button type="button" class="mini-btn" id="exportMenuBtn" aria-haspopup="true" aria-expanded="false">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        Export
      </button>
      <div class="export-popover" id="exportPopover" hidden>
        <button type="button" class="tools-item" id="printAddendumBtn">Print 1-Page Addendum</button>
        <button type="button" class="tools-item" id="dlCleanBtn">Download Safe Contract (.txt)</button>
        <button type="button" class="tools-item" id="dlPacketBtn">Download Redline Packet (.md)</button>
      </div>
    </div>
  `;
  const expBtn = document.getElementById('exportMenuBtn');
  const expPop = document.getElementById('exportPopover');
  expBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = expPop.hidden;
    expPop.hidden = !open;
    expBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      const rect = expBtn.getBoundingClientRect();
      const popW = Math.max(expPop.offsetWidth || 210, 210);
      const popH = expPop.offsetHeight || 120;
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.right - popW));
      const top = rect.bottom + 6 + popH > window.innerHeight - 12
        ? Math.max(12, rect.top - popH - 6)
        : rect.bottom + 6;
      expPop.style.left = `${Math.round(left)}px`;
      expPop.style.top = `${Math.round(top)}px`;
    }
  });
  document.getElementById('printAddendumBtn')?.addEventListener('click', () => {
    if (expPop) expPop.hidden = true;
    printPaperAddendum();
  });
  document.getElementById('dlCleanBtn')?.addEventListener('click', () => {
    if (expPop) expPop.hidden = true;
    downloadFile(`${state.audit.contractId}-safe-contract.txt`, buildCleanContractText());
    showToast('Downloaded clean redlined contract (.txt)');
  });
  document.getElementById('dlPacketBtn')?.addEventListener('click', () => {
    if (expPop) expPop.hidden = true;
    downloadFile(`${state.audit.contractId}-redline-packet.md`, buildRedlineMarkdown());
    showToast('Downloaded Redline Packet (.md)');
  });
}

function printPaperAddendum() {
  const a = state.audit;
  if (!a) return;
  const targets =
    state.acceptedIds.size > 0
      ? a.findings.filter((f) => state.acceptedIds.has(f.id))
      : a.findings;
  const sheet = document.getElementById('printAddendumSheet');
  if (!sheet) return;
  sheet.innerHTML = `
    <h1>CONTRACT AMENDMENT &amp; FAIR REDLINE ADDENDUM</h1>
    <div class="p-meta">
      <strong>Original Agreement:</strong> ${escapeHtml(a.title)} &nbsp;|&nbsp;
      <strong>Counterparty:</strong> ${escapeHtml(a.counterparty)} &nbsp;|&nbsp;
      <strong>Date:</strong> ${new Date().toLocaleDateString()} &nbsp;|&nbsp;
      <strong>Law Lens:</strong> ${escapeHtml(a.jurisdictionLabel || 'Global Standard')}
    </div>
    <p>Both parties mutually agree that the following amended clauses supersede and replace any conflicting terms in the underlying printed or digital agreement:</p>
    ${targets
      .map(
        (f, i) => `
      <div class="p-clause">
        <strong>Amendment ${i + 1} — Replacing Clause ${escapeHtml(f.clauseId)} (${escapeHtml(f.title)}):</strong><br/>
        ${escapeHtml(f.fairRewrite)}
      </div>
    `
      )
      .join('')}
    <div class="p-sigs">
      <div class="p-sig-line"><strong>Signer / Tenant / Contractor Signature &amp; Date</strong></div>
      <div class="p-sig-line"><strong>${escapeHtml(a.counterparty)} Authorized Signature &amp; Date</strong></div>
    </div>
  `;
  window.print();
}

function renderRightPane() {
  renderRightActions();
  if (state.rightTab === 't3vault') {
    const tv = state.t3Vault;
    const res = tv.result;
    const activePreset = state.selectedId === 'custom' ? null : getContractById(state.selectedId);
    const activeTitle = state.audit?.title || activePreset?.title || state.custom.title;
    const activeBaseUsd = Number(state.audit?.baseValueUsd || activePreset?.baseValueUsd || state.custom.baseValueUsd || 1450);
    const suggestedIncomeUsd =
      state.selectedId === 'freelance-dev'
        ? 3250
        : state.selectedId === 'saas-membership'
        ? 2500
        : Math.max(1500, Math.min(3800, Math.round((activeBaseUsd * 2.5) / 50) * 50));
    const syncKey = `${state.selectedId}:${activeBaseUsd}`;
    if (tv.lastSyncedKey !== syncKey) {
      tv.minIncomeUsd = suggestedIncomeUsd;
      tv.lastSyncedKey = syncKey;
    }

    const RULE_LABELS = {
      min_age: 'Age requirement',
      residency_in: 'Residency region',
      nationality_in: 'Nationality',
      kyc_verified: 'KYC verified',
      id_not_expired: 'ID not expired',
      employed: 'Employment active',
      min_monthly_income_cents: 'Monthly net income',
      min_balance_cents: 'Account balance',
      account_open_min_months: 'Account tenure'
    };

    const answersEntries = res?.answers ? Object.entries(res.answers) : [];
    const resultsHtml = tv.error
      ? `<div class="t3-status-card is-error" role="alert"><strong>Enclave check failed:</strong> ${escapeHtml(tv.error)}</div>`
      : res
      ? `
        <div class="t3-status-card ${res.allPassed ? 'is-pass' : 'is-fail'}" aria-live="polite">
          <div class="t3-status-head">
            <strong>${res.allPassed ? 'All enclave checks passed' : 'One or more checks failed'}</strong>
            <span class="t3-meta-pill">${escapeHtml(String(res.latencyMs))} ms · live T3N TEE</span>
          </div>
          <p class="t3-sub-note">Only yes/no booleans left the enclave. Raw income, birth date, ID number, and balance stayed sealed.</p>
          <div class="t3-answer-grid">
            ${answersEntries
              .map(
                ([k, ok]) => `
              <div class="t3-answer-chip ${ok ? 'is-pass' : 'is-fail'}">
                <span>${escapeHtml(RULE_LABELS[k] || k)}</span>
                <strong>${ok ? 'PASS' : 'FAIL'}</strong>
              </div>
            `
              )
              .join('')}
          </div>
          <div class="t3-actions" style="margin-bottom:10px;">
            ${
              res.allPassed
                ? `<button type="button" class="mini-btn" id="attachT3EmailBtn" style="border-color:var(--success-border);color:var(--success);">
                    ${tv.attachToEmail ? 'Attached to Negotiation Email (View)' : 'Attach Proof to Negotiation Email'}
                  </button>`
                : ''
            }
            <button type="button" class="mini-btn" id="copyT3ProofBtn">Copy Judge Proof JSON</button>
          </div>
          <div class="t3-proof-box">
            <div><span>Contract</span><code>${escapeHtml(res.contractId)} (v${escapeHtml(res.contractVersion)})</code></div>
            <div><span>Agent DID</span><code>${escapeHtml(res.agentDid)}</code></div>
            <div><span>Org DID</span><code>${escapeHtml(res.orgDid)}</code></div>
            <div><span>Subject DID</span><code>${escapeHtml(res.piiDid)}</code></div>
          </div>
        </div>
      `
      : `
        <div class="t3-empty-card">
          <p>Run a live Terminal 3 testnet enclave check against a fictional sample profile for <strong>${escapeHtml(activeTitle)}</strong> — only yes/no rule booleans leave the enclave.</p>
        </div>
      `;

    rightBody.innerHTML = `
      <div class="t3-vault-panel">
        <div class="t3-vault-head">
          <span class="eyebrow">TERMINAL 3 (T3N) · ZERO-PII PRE-QUALIFICATION</span>
          <h2 class="t3-vault-title">Private Eligibility Vault</h2>
          <p class="t3-vault-desc">Testnet demo: ClauseGuard's funded T3N agent checks eligibility rules against a sealed fictional profile inside a TEE enclave and returns yes/no booleans only — never upload real private documents.</p>
        </div>

        <form id="t3CheckForm" class="t3-form" novalidate>
          <div class="t3-status-head" style="margin-bottom:2px;">
            <span class="t3-meta-pill">Auto-synced to: ${escapeHtml(activeTitle)}${state.jurisdiction ? ` · ${escapeHtml(jurisdictionSelect?.options?.[jurisdictionSelect.selectedIndex]?.text || state.jurisdiction)}` : ''}</span>
            <button type="button" class="mini-btn" id="syncT3FromContractBtn">Re-sync ($${escapeHtml(String(suggestedIncomeUsd))}/mo)</button>
          </div>
          <div class="t3-rule-grid">
            <label class="t3-field" for="t3IncomeInput">
              <span>Min monthly net income (USD/GBP)</span>
              <input id="t3IncomeInput" type="number" min="0" max="1000000" step="100" value="${escapeHtml(String(tv.minIncomeUsd))}" placeholder="3000" />
            </label>
            <label class="t3-field" for="t3AgeInput">
              <span>Minimum age</span>
              <input id="t3AgeInput" type="number" min="1" max="120" step="1" value="${escapeHtml(String(tv.minAge))}" placeholder="18" />
            </label>
            <label class="t3-field" for="t3MonthsInput">
              <span>Min account tenure (months)</span>
              <input id="t3MonthsInput" type="number" min="0" max="600" step="1" value="${escapeHtml(String(tv.minMonths))}" placeholder="12" />
            </label>
            <label class="t3-field" for="t3ResidencyInput">
              <span>Allowed residency (ISO-2)</span>
              <input id="t3ResidencyInput" type="text" value="${escapeHtml(tv.residency)}" placeholder="GB, IE" />
            </label>
          </div>

          <div class="t3-toggles">
            <label class="t3-check-label" for="t3KycCheck">
              <input id="t3KycCheck" type="checkbox" ${tv.kycVerified ? 'checked' : ''} />
              <span>Require KYC verified</span>
            </label>
            <label class="t3-check-label" for="t3IdCheck">
              <input id="t3IdCheck" type="checkbox" ${tv.idNotExpired ? 'checked' : ''} />
              <span>Require ID not expired</span>
            </label>
          </div>

          <label class="t3-field t3-did-field" for="t3PiiDidInput">
            <span>Subject DID (default: fictional demo vault, or your own granted did:t3n:...)</span>
            <input id="t3PiiDidInput" type="text" value="${escapeHtml(tv.piiDid)}" spellcheck="false" autocomplete="off" />
          </label>

          <div class="t3-actions">
            <button type="submit" class="primary-btn" id="runT3CheckBtn" ${tv.busy ? 'disabled' : ''}>
              ${tv.busy ? 'Checking enclave...' : 'Run Enclave Check'}
            </button>
            <button type="button" class="mini-btn" id="testT3BoundaryBtn" ${tv.busy ? 'disabled' : ''}>Verify 403 Boundary</button>
            <button type="button" class="mini-btn" id="resetT3DefaultsBtn" ${tv.busy ? 'disabled' : ''}>Reset sample rules</button>
          </div>
        </form>

        ${
          tv.boundaryResult
            ? `<div class="t3-status-card ${tv.boundaryResult.boundaryEnforced ? 'is-pass' : 'is-fail'}" aria-live="polite">
                <div class="t3-status-head">
                  <strong>${tv.boundaryResult.boundaryEnforced ? 'Enclave boundary enforced (HTTP 403)' : 'Boundary check unexpected result'}</strong>
                  <span class="t3-meta-pill">${escapeHtml(String(tv.boundaryResult.latencyMs || 0))} ms</span>
                </div>
                <p class="t3-sub-note" style="margin-bottom:0;">${escapeHtml(tv.boundaryResult.message || '')}</p>
              </div>`
            : ''
        }

        ${resultsHtml}
      </div>
    `;

    const form = document.getElementById('t3CheckForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.t3Vault.busy) return;
      const parseIntClean = (id, fallback, min, max) => {
        const raw = String(document.getElementById(id)?.value ?? '').replace(/[^\d]/g, '');
        if (!raw) return fallback;
        return Math.max(min, Math.min(max, Math.round(Number(raw))));
      };
      const incomeVal = parseIntClean('t3IncomeInput', 0, 0, 1000000);
      const ageVal = parseIntClean('t3AgeInput', 18, 1, 120);
      const monthsVal = parseIntClean('t3MonthsInput', 0, 0, 600);
      const residencyRaw = String(document.getElementById('t3ResidencyInput')?.value || '').trim();
      const residencyList = residencyRaw
        .split(/[,\s]+/)
        .map((c) => c.trim().toUpperCase())
        .filter((c) => /^[A-Z]{2}$/.test(c));
      const kycVal = Boolean(document.getElementById('t3KycCheck')?.checked);
      const idVal = Boolean(document.getElementById('t3IdCheck')?.checked);
      const piiDidVal = String(document.getElementById('t3PiiDidInput')?.value || '').trim();

      Object.assign(state.t3Vault, {
        busy: true,
        error: '',
        minIncomeUsd: incomeVal,
        minAge: ageVal,
        minMonths: monthsVal,
        residency: residencyRaw,
        kycVerified: kycVal,
        idNotExpired: idVal,
        piiDid: piiDidVal
      });
      renderRightPane();

      const rules = {
        min_age: ageVal,
        min_monthly_income_cents: incomeVal * 100,
        account_open_min_months: monthsVal
      };
      if (residencyList.length > 0) rules.residency_in = residencyList;
      if (kycVal) rules.kyc_verified = true;
      if (idVal) rules.id_not_expired = true;

      try {
        const resp = await fetch('/api/t3-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ piiDid: piiDidVal, rules })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          state.t3Vault.error = data.error || `Enclave request failed (HTTP ${resp.status}).`;
          state.t3Vault.result = null;
        } else {
          state.t3Vault.result = data;
          state.t3Vault.error = '';
          if (data.allPassed) state.t3Vault.attachToEmail = true;
          showToast(data.allPassed ? 'T3N enclave check passed — Zero-PII proof auto-attached to Email!' : 'T3N enclave check completed with failed rules.');
        }
      } catch (err) {
        state.t3Vault.error = err?.message || 'Network error calling /api/t3-check.';
        state.t3Vault.result = null;
      } finally {
        state.t3Vault.busy = false;
        renderRightPane();
      }
    });

    document.getElementById('syncT3FromContractBtn')?.addEventListener('click', () => {
      state.t3Vault.minIncomeUsd = suggestedIncomeUsd;
      renderRightPane();
      showToast(`Synced income threshold ($${suggestedIncomeUsd}/mo) from active contract`);
    });

    document.getElementById('attachT3EmailBtn')?.addEventListener('click', () => {
      state.t3Vault.attachToEmail = true;
      if (state.audit) {
        state.rightTab = 'negotiate';
        document.querySelectorAll('#rightTabs .tab').forEach((t) => {
          const isTarget = t.dataset.tab === 'negotiate';
          t.classList.toggle('active', isTarget);
          t.setAttribute('aria-selected', String(isTarget));
        });
        renderRightPane();
        showToast('Attached Terminal 3 Zero-PII proof to your Negotiation Email');
      } else {
        renderRightPane();
        showToast('T3 proof saved — run X-Ray to see it in your Negotiation Email');
      }
    });

    document.getElementById('copyT3ProofBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(state.t3Vault.result, null, 2));
        showToast('Copied live T3N enclave proof JSON');
      } catch {
        showToast('Could not access clipboard');
      }
    });

    document.getElementById('testT3BoundaryBtn')?.addEventListener('click', async () => {
      if (state.t3Vault.busy) return;
      const piiDidVal = String(document.getElementById('t3PiiDidInput')?.value || state.t3Vault.piiDid).trim();
      state.t3Vault.busy = true;
      state.t3Vault.error = '';
      renderRightPane();
      try {
        const resp = await fetch('/api/t3-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'boundary-test', piiDid: piiDidVal })
        });
        const data = await resp.json().catch(() => ({}));
        state.t3Vault.boundaryResult = data;
        showToast(data.boundaryEnforced ? 'Enclave blocked unauthorized store (HTTP 403)!' : 'Boundary test failed');
      } catch (err) {
        state.t3Vault.error = err?.message || 'Boundary test network error.';
      } finally {
        state.t3Vault.busy = false;
        renderRightPane();
      }
    });

    document.getElementById('resetT3DefaultsBtn')?.addEventListener('click', () => {
      Object.assign(state.t3Vault, {
        piiDid: 'did:t3n:88a83e3af049b94cda76bf11a7d8631535d11361',
        minIncomeUsd: 3000,
        minAge: 18,
        minMonths: 12,
        residency: 'GB, IE',
        kycVerified: true,
        idNotExpired: true,
        attachToEmail: false,
        boundaryResult: null,
        error: '',
        result: null
      });
      renderRightPane();
    });
    return;
  }

  if (state.rightTab === 'compare') {
    const preset = state.selectedId === 'custom' ? null : getContractById(state.selectedId);
    const v1Text = state.selectedId === 'custom' ? state.custom.text : preset?.text || '';
    const baseVal = state.selectedId === 'custom' ? state.custom.baseValueUsd : preset?.baseValueUsd || 1500;
    const cur = getActiveCurrency();
    const cmp = state.compareResult;

    const sneakySample = [
      '1. PREMISES AND TERM. Landlord leases Unit 4B at Maple Ridge Residences, California to Tenant for a twelve (12) month term commencing September 1, 2026 at a monthly rent of $1,450 due on the first of each month.',
      '2. AUTOMATIC RENEWAL LOCK-IN. This Lease shall convert to a flexible month-to-month term unless Tenant delivers written cancellation notice by email at least 14 days prior to renewal.',
      '3. SECURITY DEPOSIT AND FEES. Tenant shall pay a $1,450 refundable security deposit upon signing. There is no non-refundable cleaning fee.',
      '4. LATE PAYMENT PENALTIES. Rent received after the 2nd day of the month incurs an immediate $125 penalty plus $75 per day compounding late fee for every day rent remains unpaid, with no grace period.',
      '5. LANDLORD ENTRY AND ACCESS. Landlord shall provide 24 hours advance written notice before entering the apartment.',
      '6. HABITABILITY AND REPAIRS. Landlord warrants that the premises meet all local habitability codes.',
      '7. DISPUTES AND DATA. Tenant agrees to binding individual arbitration with a class action waiver and grants Landlord a perpetual, irrevocable, royalty-free license to sell Tenant photos to advertisers.'
    ].join('\n\n');

    rightBody.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <span class="eyebrow">STEALTH-TRAP DETECTOR · COMPARE ORIGINAL (v1) VS. REVISED (v2)</span>
        <button type="button" class="mini-btn" id="loadSneakyV2Btn">Try Sneaky Landlord v2</button>
      </div>
      <textarea class="field-textarea" id="compareV2Input" rows="5" placeholder="Paste the revised contract (v2) they sent back to verify if traps were actually fixed or if new ones were snuck in...">${escapeHtml(state.compareV2Text)}</textarea>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 12px;">
        <span class="pane-hint">Deterministic diff &amp; stealth-trap check (&lt;5ms)</span>
        <button type="button" class="primary-btn" id="runCompareBtn" style="padding:6px 14px;">Compare Drafts</button>
      </div>
      ${
        cmp
          ? `
        <div class="verdict-card ${cmp.newTrapsSnuckIn.length > 0 ? '' : cmp.remainingTraps.length === 0 ? 'fair' : ''}">
          <div class="verdict-head-row">
            <h3>${
              cmp.newTrapsSnuckIn.length > 0
                ? `Alert: ${cmp.newTrapsSnuckIn.length} New Stealth Trap${cmp.newTrapsSnuckIn.length === 1 ? '' : 's'} Snuck Into v2!`
                : cmp.remainingTraps.length === 0
                ? `All ${cmp.fixedTraps.length} Original Traps Removed — Manual Review Still Recommended`
                : `${cmp.fixedTraps.length} Fixed · ${cmp.remainingTraps.length} Still Present in v2`
            }</h3>
            <span class="sev-tag ${cmp.newTrapsSnuckIn.length > 0 ? 'CRITICAL' : 'FIXED'}">${cmp.changedClausesCount} CLAUSES CHANGED · ${cmp.durationMs}ms</span>
          </div>
          <p>Est. Exposure: <strong>${fmtUsd(cmp.v1Exposure.currentExposureUsd)}</strong> (v1) → <strong>${fmtUsd(cmp.v2Exposure.currentExposureUsd)}</strong> (v2)</p>
        </div>
        ${
          cmp.newTrapsSnuckIn.length > 0
            ? `<span class="eyebrow" style="margin:8px 0 6px;color:var(--danger);">NEW STEALTH TRAPS SNUCK INTO v2</span>
               ${cmp.newTrapsSnuckIn
                 .map(
                   (f) => `<div class="trap-card" style="border-color:var(--danger-border);">
                     <div class="trap-head"><h4 class="trap-title">[${f.clauseId}] ${escapeHtml(f.title)}</h4><span class="sev-tag CRITICAL">NEW IN v2</span></div>
                     <p class="trap-why">${escapeHtml(f.whyRisky)}</p>
                   </div>`
                 )
                 .join('')}`
            : ''
        }
        ${
          cmp.remainingTraps.length > 0
            ? `<span class="eyebrow" style="margin:8px 0 6px;color:var(--warning);">STILL PRESENT IN v2 (IGNORED YOUR REDLINE)</span>
               ${cmp.remainingTraps
                 .map(
                   (f) => `<div class="trap-card" style="border-color:var(--warning-border);">
                     <div class="trap-head"><h4 class="trap-title">[${f.clauseId}] ${escapeHtml(f.title)}</h4><span class="sev-tag HIGH">UNFIXED</span></div>
                   </div>`
                 )
                 .join('')}`
            : ''
        }
        ${
          cmp.fixedTraps.length > 0
            ? `<span class="eyebrow" style="margin:8px 0 6px;color:var(--success);">VERIFIED REMOVED IN v2</span>
               ${cmp.fixedTraps
                 .map(
                   (f) => `<div class="trap-card accepted">
                     <div class="trap-head"><h4 class="trap-title">[${f.clauseId}] ${escapeHtml(f.title)}</h4><span class="sev-tag FIXED">REMOVED</span></div>
                   </div>`
                 )
                 .join('')}`
            : ''
        }
      `
          : `<div class="pane-hint" style="text-align:center;padding:18px 8px;">Click <strong>Try Sneaky Landlord v2</strong> above or paste any revised contract to verify every change.</div>`
      }
    `;

    const v2Input = document.getElementById('compareV2Input');
    v2Input?.addEventListener('input', () => {
      state.compareV2Text = v2Input.value;
    });
    const runCompare = () => {
      const v2 = (v2Input?.value || state.compareV2Text || '').trim();
      if (v2.length < 20) {
        showToast('Paste a revised contract (v2) or click Try Sneaky Landlord v2');
        return;
      }
      state.compareV2Text = v2;
      state.compareResult = compareContractDrafts(v1Text, v2, baseVal, state.jurisdiction || 'global', cur);
      renderRightPane();
    };
    document.getElementById('runCompareBtn')?.addEventListener('click', runCompare);
    document.getElementById('loadSneakyV2Btn')?.addEventListener('click', () => {
      state.compareV2Text = sneakySample;
      if (v2Input) v2Input.value = sneakySample;
      runCompare();
      showToast('Compared v1 vs Sneaky Landlord v2 — caught 2 new stealth traps!');
    });
    return;
  }
  if (!state.audit) {
    rightBody.innerHTML = `
      <div style="padding:56px 24px;text-align:center;color:var(--ink-muted);max-width:420px;margin:0 auto;">
        <p style="font-family:var(--font-serif);font-size:26px;color:var(--ink);margin:0 0 10px;">Ready for Contract X-Ray</p>
        <p style="margin:0 0 18px;font-size:13.5px;line-height:1.6;">Review the contract on the left, then click <strong>Run X-Ray</strong> to detect predatory traps, simulate hidden dollar costs at 60fps, and generate fair redlines.</p>
        <button type="button" class="primary-btn" id="emptyRunXrayBtn">Run X-Ray Now</button>
      </div>
    `;
    document.getElementById('emptyRunXrayBtn')?.addEventListener('click', () => {
      stopTour(true);
      runAudit();
    });
    return;
  }

  const exp = getLiveExposure();

  if (state.rightTab === 'traps') {
    const itemMap = new Map(exp.itemized.map((x) => [x.id, x]));
    const remaining = state.audit.findings.filter((f) => !state.acceptedIds.has(f.id));
    const remCount = remaining.length;
    const critCount = remaining.filter((f) => f.severity === 'CRITICAL').length;
    const highCount = remaining.filter((f) => f.severity === 'HIGH').length;
    const breakdown = [critCount ? `${critCount} Critical` : '', highCount ? `${highCount} High` : ''].filter(Boolean).join(' · ');
    rightBody.innerHTML = `
      <div class="verdict-card ${!exp.needsManualReview && remCount === 0 ? 'fair' : ''}">
        <div class="verdict-head-row">
          <h3>${
            exp.needsManualReview
              ? 'No Automated Rules Matched — Manual Review Needed'
              : remCount === 0
              ? 'Proposed changes: not yet agreed'
              : `You're Falling Into ${remCount} Hidden Trap${remCount === 1 ? '' : 's'} (Est. ${fmtUsd(exp.currentExposureUsd)})`
          }</h3>
          <span class="sev-tag ${exp.needsManualReview ? 'HIGH' : remCount === 0 ? 'FIXED' : 'CRITICAL'}">${
            exp.needsManualReview ? 'MANUAL REVIEW' : remCount === 0 ? 'NOT YET AGREED' : breakdown || `${remCount} ACTIVE`
          }</span>
        </div>
        <p>${escapeHtml(state.audit.plainEnglishVerdict)}</p>
        <div class="verdict-t3-row">
          <button type="button" class="mini-btn verdict-t3-btn" id="openT3FromVerdictBtn">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <span>Try the T3 eligibility check (testnet demo)</span>
          </button>
        </div>
      </div>
      ${state.audit.findings
        .map((f) => {
          const accepted = state.acceptedIds.has(f.id);
          const item = itemMap.get(f.id);
          return `
            <article class="trap-card ${accepted ? 'accepted' : ''}" data-finding-id="${f.id}">
              <div class="trap-head">
                <h4 class="trap-title">${escapeHtml(f.title)}</h4>
                <span class="trap-cost">Est. ${fmtUsd(item?.exposureUsd ?? f.baseExposureUsd)}</span>
              </div>
              <div class="trap-meta">
                <button type="button" class="cite-pill" data-jump="${f.clauseId}">[${f.clauseId}]</button>
                <span class="sev-tag ${accepted ? 'FIXED' : f.severity}">${accepted ? 'PROPOSED EDIT' : f.severity}</span>
                <span class="sev-tag ${f.citationStatus === 'verified' ? 'FIXED' : 'HIGH'}">${f.citationStatus === 'verified' ? 'VERIFIED SOURCE' : 'UNVERIFIED'}</span>
                <span>${escapeHtml(f.statuteRef)}</span>
              </div>
              <p class="trap-why">${escapeHtml(f.whyRisky)}</p>
              ${item?.formula ? `<div class="pane-hint" style="margin:4px 0 6px;">${escapeHtml(item.formula)}</div>` : ''}
              <div class="diff-box">${renderWordDiffHtml(f.originalText, f.fairRewrite)}</div>
              <div class="trap-actions">
                <span class="pane-hint">${f.source === 'gemini-semantic' ? 'Gemini Semantic Audit' : 'Deterministic Statutory Rule'}</span>
                <button type="button" class="mini-btn ${accepted ? 'accepted' : ''}" data-toggle-redline="${f.id}">
                  ${accepted ? '✓ Proposed Change Selected' : 'Propose Fair Change'}
                </button>
              </div>
            </article>
          `;
        })
        .join('')}
    `;
    rightBody.querySelector('#openT3FromVerdictBtn')?.addEventListener('click', () => {
      setTab('t3vault');
    });
    return;
  }

  if (state.rightTab === 'simulator') {
    const maxItem = Math.max(500, ...exp.itemized.map((i) => i.exposureUsd));
    rightBody.innerHTML = `
      <div class="sim-controls">
        <div class="sim-row">
          <div class="sim-row-head">
            <label for="simRenewal">Missed Auto-Renewal Cancellation Window</label>
            <input type="checkbox" id="simRenewal" ${state.simParams.missedCancelWindow ? 'checked' : ''} />
          </div>
        </div>
        <div class="sim-row">
          <div class="sim-row-head">
            <label for="simLateNum">Late Payment Days (Bank / Payroll Delay)</label>
            <span class="sim-num-wrap">
              <input type="number" min="0" max="365" step="1" class="sim-num-input" id="simLateNum" aria-label="Late payment days" value="${state.simParams.lateDays}" />
              <span class="sim-unit">days</span>
            </span>
          </div>
          <input type="range" id="simLate" min="0" max="15" step="1" value="${Math.min(15, state.simParams.lateDays)}" />
        </div>
        <div class="sim-row">
          <div class="sim-row-head">
            <label for="simExitNum">Early Exit / Dispute Months</label>
            <span class="sim-num-wrap">
              <input type="number" min="0" max="60" step="1" class="sim-num-input" id="simExitNum" aria-label="Early exit months" value="${state.simParams.earlyExitMonths}" />
              <span class="sim-unit">mo</span>
            </span>
          </div>
          <input type="range" id="simExit" min="0" max="6" step="1" value="${Math.min(6, state.simParams.earlyExitMonths)}" />
        </div>
      </div>

      <div class="bar-list" id="simBarList">
        ${exp.itemized
          .map((item) => {
            const pct = Math.min(100, Math.round((item.exposureUsd / maxItem) * 100));
            return `
              <div class="bar-item">
                <div class="bar-top">
                  <span>[${item.clauseId}] ${escapeHtml(item.title)}</span>
                  <span style="font-family:var(--font-mono);color:${item.accepted ? 'var(--success)' : 'var(--danger)'}">
                    ${item.accepted ? 'EST. SAVED ' : 'EST. '}${fmtUsd(item.exposureUsd)}
                  </span>
                </div>
                <div class="pane-hint" style="margin:2px 0 4px;">${escapeHtml(item.formula || '')}</div>
                <div class="bar-track"><div class="bar-fill ${item.accepted ? 'fixed' : ''}" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    const updateSimLive = (skipInputSync = '') => {
      const liveExp = getLiveExposure();
      if (!liveExp) return;
      renderScorecard();
      const lateNum = document.getElementById('simLateNum');
      const exitNum = document.getElementById('simExitNum');
      const lateRange = document.getElementById('simLate');
      const exitRange = document.getElementById('simExit');
      if (lateNum && skipInputSync !== 'late') lateNum.value = String(state.simParams.lateDays);
      if (exitNum && skipInputSync !== 'exit') exitNum.value = String(state.simParams.earlyExitMonths);
      if (lateRange) lateRange.value = String(Math.min(15, state.simParams.lateDays));
      if (exitRange) exitRange.value = String(Math.min(6, state.simParams.earlyExitMonths));
      const barList = document.getElementById('simBarList');
      if (barList) {
        const liveMax = Math.max(1, ...liveExp.itemized.map((x) => x.exposureUsd));
        barList.innerHTML = liveExp.itemized
          .map((item) => {
            const pct = Math.min(100, Math.round((item.exposureUsd / liveMax) * 100));
            return `
              <div class="bar-item">
                <div class="bar-top">
                  <span>[${item.clauseId}] ${escapeHtml(item.title)}</span>
                  <span style="font-family:var(--font-mono);color:${item.accepted ? 'var(--success)' : 'var(--danger)'}">
                    ${item.accepted ? 'EST. SAVED ' : 'EST. '}${fmtUsd(item.exposureUsd)}
                  </span>
                </div>
                <div class="pane-hint" style="margin:2px 0 4px;">${escapeHtml(item.formula || '')}</div>
                <div class="bar-track"><div class="bar-fill ${item.accepted ? 'fixed' : ''}" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('');
      }
    };

    document.getElementById('simRenewal')?.addEventListener('change', (e) => {
      state.simParams.missedCancelWindow = e.target.checked;
      updateSimLive();
    });
    document.getElementById('simLate')?.addEventListener('input', (e) => {
      state.simParams.lateDays = Number(e.target.value);
      updateSimLive();
    });
    document.getElementById('simLateNum')?.addEventListener('input', (e) => {
      const digits = String(e.target.value || '').replace(/[^\d]/g, '');
      state.simParams.lateDays = digits ? Math.max(0, Math.min(365, Number(digits))) : 0;
      updateSimLive('late');
    });
    document.getElementById('simExit')?.addEventListener('input', (e) => {
      state.simParams.earlyExitMonths = Number(e.target.value);
      updateSimLive();
    });
    document.getElementById('simExitNum')?.addEventListener('input', (e) => {
      const digits = String(e.target.value || '').replace(/[^\d]/g, '');
      state.simParams.earlyExitMonths = digits ? Math.max(0, Math.min(60, Number(digits))) : 0;
      updateSimLive('exit');
    });
    return;
  }

  if (state.rightTab === 'sparring') {
    const remaining = state.audit.findings.filter((f) => !state.acceptedIds.has(f.id));
    const topTarget = remaining[0];
    const quickMoves = topTarget
      ? [
          {
            label: `Cite Law on ${topTarget.clauseId}`,
            text: `Under ${topTarget.statuteRef}, Clause ${topTarget.clauseId} (${topTarget.title}) is non-standard and unenforceable. If we attach a 1-page addendum with fair market terms, I am ready to sign today.`
          },
          {
            label: 'Offer 1-Page Addendum',
            text: `I don't need you to rewrite your master template—let's keep it intact and attach a short 1-page addendum amending ${topTarget.clauseId} to standard fair terms.`
          },
          {
            label: 'Test Weak Plea',
            text: 'Could you maybe lower the fees a little bit? They feel kind of high.'
          }
        ]
      : [];

    rightBody.innerHTML = `
      <div class="spar-meter-card">
        <div class="spar-meter-head">
          <span>YOUR DEAL LEVERAGE vs. ${escapeHtml(state.audit.counterparty)}</span>
          <span style="font-family:var(--font-mono);color:${state.sparring.leverage >= 70 ? 'var(--success)' : 'var(--accent-hover)'};">${state.sparring.leverage}% · ${remaining.length} trap${remaining.length === 1 ? '' : 's'} left</span>
        </div>
        <div class="spar-track"><div class="spar-fill" style="width:${state.sparring.leverage}%"></div></div>
      </div>

      <div class="spar-chat" id="sparChat">
        ${state.sparring.messages
          .map(
            (m) => `
          <div class="spar-msg ${m.role} ${m.conceded ? 'conceded' : ''}">
            <div class="who">
              <span>${m.role === 'you' ? 'YOU' : escapeHtml(state.audit.counterparty)}</span>
              <span>${escapeHtml(m.badge || '')}</span>
            </div>
            <div>${escapeHtml(m.text)}</div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="spar-coach"><strong>AI Coach:</strong> ${escapeHtml(state.sparring.coachTip)}</div>

      ${
        quickMoves.length > 0
          ? `<div class="spar-chips">
              ${quickMoves.map((q, idx) => `<button type="button" class="mini-btn" data-quick-move="${idx}">${escapeHtml(q.label)}</button>`).join('')}
            </div>`
          : `<div class="verdict-card fair" style="margin-bottom:8px;"><h3>Victory — All Major Traps Conceded!</h3><p>Click <strong>Print Addendum</strong> above to print your formal 1-page amendment with signature lines.</p></div>`
      }

      <div class="spar-input-row">
        <button type="button" class="mini-btn" id="sparMicBtn" title="Speak your counter-argument using your microphone"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>Mic</button>
        <input type="text" id="sparInput" placeholder="Speak or type your counter-argument..." ${state.sparring.busy ? 'disabled' : ''} />
        <button type="button" class="primary-btn" id="sparSendBtn" style="padding:7px 13px;" ${state.sparring.busy ? 'disabled' : ''}>${state.sparring.busy ? '...' : 'Send'}</button>
      </div>
    `;

    const chatEl = document.getElementById('sparChat');
    if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;

    rightBody.querySelectorAll('[data-quick-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const move = quickMoves[Number(btn.dataset.quickMove)];
        if (move) sendSparringMove(move.text);
      });
    });

    const sparInput = document.getElementById('sparInput');
    document.getElementById('sparSendBtn')?.addEventListener('click', () => {
      if (sparInput?.value.trim()) sendSparringMove(sparInput.value.trim());
    });
    sparInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && sparInput.value.trim()) {
        e.preventDefault();
        sendSparringMove(sparInput.value.trim());
      }
    });

    document.getElementById('sparMicBtn')?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        showToast('Mic voice input requires Chrome/Edge — use the 1-click counter chips or type!');
        return;
      }
      const rec = new SR();
      rec.lang = 'en-US';
      rec.interimResults = false;
      showToast('Listening... speak your negotiation counter-move now!');
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || '';
        if (spoken && sparInput) {
          sparInput.value = spoken;
          sendSparringMove(spoken);
        }
      };
      rec.onerror = () => showToast('Mic unavailable — try typing or clicking a counter chip');
      rec.start();
    });
    return;
  }

  if (state.rightTab === 'negotiate') {
    const neg = state.audit.negotiation;
    const t3Res = state.t3Vault.result;
    const hasT3Proof = Boolean(t3Res && t3Res.allPassed && state.t3Vault.attachToEmail);
    const t3ProofBlock = hasT3Proof
      ? `\n\n---\nTerminal 3 Testnet Demo — Sample Enclave Check Summary\n- Status: ALL SAMPLE RULES PASSED (fictional demo vault — no raw values returned)\n- Rules checked: ${Object.keys(t3Res.answers || {}).join(', ')}\n- Enclave Contract: ${t3Res.contractId} (v${t3Res.contractVersion})\n- Agent DID: ${t3Res.agentDid}\n- Subject DID: ${t3Res.piiDid}\n- Checked at: ${t3Res.checkedAt}`
      : '';
    const fullEmailBody = `${neg.body || ''}${t3ProofBlock}`;
    const mailtoHref = `mailto:?subject=${encodeURIComponent(neg.subject || '')}&body=${encodeURIComponent(fullEmailBody)}`;
    rightBody.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <span class="eyebrow">READY-TO-SEND COUNTER-NEGOTIATION EMAIL</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="mini-btn" id="jumpT3ProofBtn" style="${hasT3Proof ? 'border-color:var(--success-border);color:var(--success);' : ''}">
            ${hasT3Proof ? 'T3 Zero-PII Proof Attached' : '+ Attach T3 Zero-PII Proof'}
          </button>
          <a class="mini-btn" href="${mailtoHref}" style="text-decoration:none;">Open in Mail App</a>
          <button type="button" class="mini-btn" id="copyEmailBtn">Copy Email</button>
        </div>
      </div>
      <div class="email-box">Subject: ${escapeHtml(neg.subject)}\n\n${escapeHtml(fullEmailBody)}</div>

      <span class="eyebrow" style="margin-bottom:8px;">PREDICTED COUNTERPARTY PUSHBACK &amp; YOUR REPLIES</span>
      ${(neg.pushbackCounters || [])
        .map(
          (p) => `
        <div class="pushback-card">
          <span class="they">If they say: ${escapeHtml(p.theySay)}</span>
          <span class="you"><strong>You reply:</strong> ${escapeHtml(p.youReply)}</span>
        </div>
      `
        )
        .join('')}
    `;

    document.getElementById('jumpT3ProofBtn')?.addEventListener('click', () => {
      state.rightTab = 't3vault';
      document.querySelectorAll('#rightTabs .tab').forEach((t) => {
        const isTarget = t.dataset.tab === 't3vault';
        t.classList.toggle('active', isTarget);
        t.setAttribute('aria-selected', String(isTarget));
      });
      renderRightPane();
    });

    document.getElementById('copyEmailBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`Subject: ${neg.subject}\n\n${fullEmailBody}`);
        showToast('Copied negotiation email to clipboard');
      } catch {
        showToast('Use Download .md Packet to save');
      }
    });
  }
}

async function sendSparringMove(userMessage) {
  if (!state.audit || state.sparring.busy) return;
  state.sparring.busy = true;
  state.sparring.messages.push({ role: 'you', badge: 'YOUR MOVE', text: userMessage });
  renderRightPane();

  const remainingFindings = state.audit.findings.filter((f) => !state.acceptedIds.has(f.id));
  try {
    const res = await fetch('/api/negotiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userMessage,
        counterparty: state.audit.counterparty,
        contractTitle: state.audit.title,
        jurisdictionLabel: state.audit.jurisdictionLabel,
        currentLeverage: state.sparring.leverage,
        remainingFindings,
        history: state.sparring.messages.slice(-5)
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);

    state.sparring.leverage = data.nextLeverage;
    state.sparring.coachTip = data.coachTip || state.sparring.coachTip;

    // Live-apply every conceded clause directly onto the contract & live dollar scorecard!
    const concededIds = data.concededClauseIds || [];
    let newlyConceded = 0;
    for (const cid of concededIds) {
      const match = state.audit.findings.find((f) => f.clauseId === cid);
      if (match && !state.acceptedIds.has(match.id)) {
        state.acceptedIds.add(match.id);
        newlyConceded += 1;
      }
    }

    state.sparring.messages.push({
      role: 'them',
      conceded: concededIds.length > 0,
      badge: concededIds.length > 0 ? `✓ CONCEDED ${concededIds.join(', ')}` : data.toneLabel,
      text: data.counterpartyReply
    });

    if (newlyConceded > 0) {
      showToast(`Counterparty conceded ${concededIds.join(', ')} live — Fairness & Savings updated!`);
      jumpToClause(concededIds[0]);
    }
    renderScorecard();
    renderDocumentPane();
  } catch (err) {
    showToast(`Sparring error: ${err.message}`);
  } finally {
    state.sparring.busy = false;
    renderRightPane();
  }
}

// --- API Audit Call ---
async function runAudit(extraPayload = null, options = {}) {
  if (state.loading) return;
  if (!state.jurisdiction && !options?.silent && !options?.allowUnsetJurisdiction) {
    showToast('Pick your country/law first (or choose Global Standard)');
    jurisdictionSelect?.focus();
    return;
  }
  stopSpeaking();
  state.loading = true;
  auditBtn.disabled = true;
  auditBtnText.textContent = 'Auditing...';

  const basePayload =
    extraPayload ||
    (state.selectedId === 'custom'
      ? {
          title: state.custom.title,
          counterparty: state.custom.counterparty,
          baseValueUsd: state.custom.baseValueUsd,
          customText: state.custom.text
        }
      : { contractId: state.selectedId });
  const payload = {
    ...basePayload,
    jurisdiction: state.jurisdiction,
    customJurisdiction: state.customJurisdiction
  };

  const silent = Boolean(options?.silent);
  const hudStarted = performance.now();
  if (!silent) {
    const isPhoto = Boolean(payload.imageBase64 || (payload.imagesBase64 && payload.imagesBase64.length));
    const hudTitle = isPhoto
      ? 'X-RAYING PAPER / PHOTO CONTRACT...'
      : payload.title
      ? 'AUDITING SCANNED CONTRACT...'
      : 'RUNNING AI CONTRACT X-RAY...';
    const hudSub = payload.title || getContractById(state.selectedId)?.title || 'Checking hidden fee traps & legal fairness';
    showScanHud(hudTitle, hudSub);
  }

  try {
    const res = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const raw = await res.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`Audit server returned HTTP ${res.status}`);
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Audit failed (HTTP ${res.status})`);
    }
    state.audit = data;
    state.acceptedIds.clear();
    prefetchDespinaForCurrentAudit();
    if (!silent) {
      const minHudMs = options?.minHudMs ?? 650;
      const elapsed = performance.now() - hudStarted;
      if (elapsed < minHudMs) await new Promise((r) => setTimeout(r, minHudMs - elapsed));
    }
    state.selectedClauseId = data.findings[0]?.clauseId || null;
    state.sparring = {
      leverage: 35,
      voiceReplies: false,
      busy: false,
      messages: [
        {
          role: 'them',
          badge: 'OPENING STANCE',
          text: `"Look, ${data.title} is our standard template—everyone signs it as-is. Which specific clause are you pushing back on?"`
        }
      ],
      coachTip: data.findings[0]
        ? `Target ${data.findings[0].clauseId} (${data.findings[0].title}) first — cite the legal benchmark & offer a 1-page addendum.`
        : 'All clauses look balanced!'
    };
    renderScorecard();
    renderDocumentPane();
    renderRightPane();
    showToast(`Detected ${data.findings.length} contract trap(s) in ${(data.metrics.totalMs / 1000).toFixed(2)}s`);
  } catch (err) {
    showToast(`Error: ${err.message}`);
  } finally {
    if (!silent) hideScanHud();
    state.loading = false;
    auditBtn.disabled = false;
    auditBtnText.textContent = 'Run X-Ray';
  }
}

// --- Client-Side Photo Compression -> Gemini Vision OCR ---
function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image file'));
    };
    img.src = url;
  });
}

// --- Auto-Pilot Hands-Free Tour ---
let tourTimers = [];
function stopTour(hide = false) {
  tourTimers.forEach(clearTimeout);
  tourTimers = [];
  if (hide) narratorStrip.hidden = true;
}

function setTab(key) {
  state.rightTab = key;
  rightTabs.querySelectorAll('.tab').forEach((t) => {
    const active = t.dataset.tab === key;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  });
  renderRightPane();
}

async function runAutopilotTour() {
  stopTour(false);
  narratorStrip.hidden = false;
  narratorBadge.textContent = 'TOUR 1/5';
  narratorText.textContent = 'Scanning the Student Apartment Lease with 12 statutory rules + live Gemini AI...';
  state.selectedId = 'student-lease';
  renderPresetStrip();
  syncPolicyForSelectedContract();
  setTab('traps');

  await runAudit({ contractId: 'student-lease' });
  if (!state.audit) return;

  // Step 2: Smoothly glide down through flagged clauses C2 -> C4 -> C6
  narratorBadge.textContent = 'TOUR 2/5';
  narratorText.textContent = 'Caught 5 hidden traps ($16,050+ risk)! Auto-scrolling through each flagged clause & redline diff...';
  jumpToClause('C2');
  scrollPaneSmooth(rightBody, 0);

  tourTimers.push(
    setTimeout(() => {
      jumpToClause('C4');
      scrollPaneSmooth(rightBody, 0.55);
    }, 1800)
  );

  tourTimers.push(
    setTimeout(() => {
      jumpToClause('C6');
      scrollPaneSmooth(rightBody, 1);
    }, 3400)
  );

  // Step 3: Smoothly scroll back to top & show 60fps What-If Simulator
  tourTimers.push(
    setTimeout(() => {
      jumpToClause('C2');
      setTab('simulator');
      state.simParams.lateDays = 10;
      renderScorecard();
      renderRightPane();
      scrollPaneSmooth(rightBody, 0.45);
      narratorBadge.textContent = 'TOUR 3/5';
      narratorText.textContent = 'What-If Simulator: 10 late days + missed 90-day notice recalculates every hidden dollar at 60fps!';
    }, 5200)
  );

  // Step 4: Live AI Negotiation Sparring concession!
  tourTimers.push(
    setTimeout(() => {
      setTab('sparring');
      narratorBadge.textContent = 'TOUR 4/5';
      narratorText.textContent = 'Live Negotiation Sparring: citing statutory law against the AI Landlord to force a real concession...';
      const c2Law = state.audit.findings.find((f) => f.clauseId === 'C2')?.statuteRef || 'applicable consumer protection law';
      sendSparringMove(
        `Under ${c2Law}, Clause C2 90-day certified mail auto-renewal is non-standard. Attach a 1-page addendum for 14-day email notice and I will sign today.`
      );
    }, 8400)
  );

  // Step 5: Auto-fix remaining traps & scroll back to top scorecard
  tourTimers.push(
    setTimeout(() => {
      state.audit.findings.forEach((f) => state.acceptedIds.add(f.id));
      renderScorecard();
      renderDocumentPane();
      scrollPaneSmooth(docBody, 0);
      if (state.autoMove) window.scrollTo({ top: 0, behavior: 'smooth' });
      narratorBadge.textContent = 'TOUR COMPLETE';
      narratorText.textContent = 'Proposed changes: not yet agreed. Click Export to print an addendum or send your negotiation email.';
    }, 13000)
  );
}

// --- Under the Hood Inspector ---
async function loadEvalResults() {
  try {
    const r = await fetch('/api/eval-results');
    if (r.ok) state.evalResults = await r.json();
  } catch {}
}

function renderInspector() {
  const ev = state.evalResults;
  inspectorContent.innerHTML = `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px;">
      <span class="eyebrow">HYBRID ARCHITECTURE</span>
      <p style="margin:6px 0 0;font-size:12.5px;color:var(--ink-secondary);">
        <strong>1. Multimodal Ingestion:</strong> Accepts text contracts or uploaded photos (compressed client-side JPEG → Gemini Vision OCR).<br/>
        <strong>2. Deterministic 12-Rule Statutory Engine (&lt;2ms):</strong> Catches predatory fees, auto-renewals, IP grabs, liability traps &amp; computes 60fps What-If dollar exposure.<br/>
        <strong>3. Live Gemini Structured Synthesis:</strong> Adds semantic risks, plain-English verdict, counter-negotiation email &amp; pushback scripts with 100% clause-citation grounding.
      </p>
    </div>

    <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;margin-bottom:12px;">
      <span class="eyebrow">REPRODUCIBLE BENCHMARK (NPM RUN EVAL)</span>
      ${
        ev
          ? `
        <div class="eval-grid" style="margin-top:8px;">
          <div class="eval-stat"><span class="label">Trap Recall</span><span class="val">${ev.summary.trapRecallPct}%</span></div>
          <div class="eval-stat"><span class="label">Citation Grounding</span><span class="val">${ev.summary.meanGroundingPct}%</span></div>
          <div class="eval-stat"><span class="label">Rules Latency</span><span class="val" style="color:var(--accent);">${ev.summary.meanDeterministicMs}ms</span></div>
        </div>
        <p style="font-size:12px;color:var(--ink-muted);margin:0 0 8px;">
          Measured live across <strong>${ev.summary.totalContracts} real contracts</strong> (${ev.summary.totalExpectedTraps} labeled traps) on <strong>${escapeHtml(ev.summary.primaryModel)}</strong> · Mean Total Latency: <strong>${ev.summary.meanTotalMs}ms</strong>
        </p>
        <table class="eval-table">
          <thead><tr><th>Contract</th><th>Recall</th><th>Exposure</th><th>Cite</th><th>Time</th></tr></thead>
          <tbody>
            ${(ev.cases || [])
              .map(
                (c) => `
              <tr>
                <td>${escapeHtml(c.contractId)}</td>
                <td style="color:var(--success);font-weight:700;">${c.matchedTraps}/${c.expectedTraps}</td>
                <td>${fmtUsd(c.rawExposureUsd)}</td>
                <td>${c.groundingPct}%</td>
                <td>${c.totalMs}ms</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `
          : `<p style="font-size:12.5px;">Run <code>npm run eval</code> to populate live benchmark metrics.</p>`
      }
    </div>
  `;
}

// --- Event Wiring ---
presetStrip.addEventListener('click', (e) => {
  const btn = e.target.closest('.preset-chip');
  if (!btn || state.loading) return;
  stopTour(true);
  stopSpeaking();
  state.selectedId = btn.dataset.id;
  state.audit = null;
  state.acceptedIds.clear();
  state.selectedClauseId = null;
  renderPresetStrip();
  syncPolicyForSelectedContract();
  renderScorecard();
  renderDocumentPane();
  renderRightPane();
  if (state.selectedId !== 'custom') {
    runAudit();
  }
});

rightTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  stopTour(false);
  setTab(btn.dataset.tab);
});

rightBody.addEventListener('click', (e) => {
  const jumpBtn = e.target.closest('[data-jump]');
  if (jumpBtn) {
    jumpToClause(jumpBtn.dataset.jump);
    return;
  }
  const toggleBtn = e.target.closest('[data-toggle-redline]');
  if (toggleBtn) {
    const id = toggleBtn.dataset.toggleRedline;
    if (state.acceptedIds.has(id)) state.acceptedIds.delete(id);
    else state.acceptedIds.add(id);
    renderScorecard();
    renderDocumentPane();
    renderRightPane();
  }
});

docBody.addEventListener('click', (e) => {
  const blk = e.target.closest('.clause-block[data-clause-id]');
  if (!blk) return;
  const cid = blk.dataset.clauseId;
  state.selectedClauseId = cid;
  renderDocumentPane();
  const matchCard = rightBody.querySelector(`.trap-card [data-jump="${cid}"]`)?.closest('.trap-card');
  if (matchCard) {
    const top = Math.max(0, matchCard.offsetTop - rightBody.clientHeight / 3);
    if (state.autoMove) rightBody.scrollTo({ top, behavior: 'smooth' });
  }
});

auditBtn.addEventListener('click', () => {
  stopTour(true);
  runAudit();
});

acceptAllBtn.addEventListener('click', () => {
  if (!state.audit) return;
  if (state.acceptedIds.size === state.audit.findings.length) {
    state.acceptedIds.clear();
  } else {
    state.audit.findings.forEach((f) => state.acceptedIds.add(f.id));
  }
  renderScorecard();
  renderDocumentPane();
  renderRightPane();
});

autopilotBtn.addEventListener('click', runAutopilotTour);
document.getElementById('narratorStopBtn')?.addEventListener('click', () => stopTour(true));

// --- Universal File Ingestion (.pdf, .txt, .md, or photo/screenshot) ---
async function handleUploadedFile(file) {
  if (!file) return;
  const name = file.name || 'Uploaded Contract';
  const lower = name.toLowerCase();

  try {
    if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
      const text = await file.text();
      state.selectedId = 'custom';
      state.custom = { title: name.replace(/\.(txt|md)$/i, ''), counterparty: 'Uploaded Document', baseValueUsd: 1500, text };
      renderPresetStrip();
      const det = detectJurisdictionFromContractText(text, name);
      if (det) applyDetectedJurisdiction(det, det.sourceLabel);
      else if (!state.jurisdiction) applyDetectedJurisdiction({ jurisdiction: 'global' }, 'UPLOADED · GLOBAL');
      showUploadCountryPrompt(det);
      showToast(`Loaded "${name}" — running X-Ray Audit...`);
      await runAudit({ title: state.custom.title, customText: text, baseValueUsd: 1500 });
      showUploadCountryPrompt(det);
      return;
    }

    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      if (file.size > 2_600_000) {
        showToast('PDF exceeds 2.6MB limit — try a shorter PDF or screenshot');
        return;
      }
      showToast(`Reading PDF "${name}" via Gemini Multimodal...`);
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read PDF'));
        reader.readAsDataURL(file);
      });
      await runAudit({ imageBase64: dataUrl, mimeType: 'application/pdf', title: name });
      const extracted = (state.audit?.clauses || []).map((c) => c.text).join('\n');
      const det = detectJurisdictionFromContractText(extracted, state.audit?.counterparty || name);
      if (det) applyDetectedJurisdiction(det, det.sourceLabel);
      showUploadCountryPrompt(det);
      return;
    }

    showToast(`Compressing "${name}" for Gemini Vision OCR...`);
    const dataUrl = await compressImageToBase64(file);
    await runAudit({ imageBase64: dataUrl, mimeType: 'image/jpeg', title: name });
    const extracted = (state.audit?.clauses || []).map((c) => c.text).join('\n');
    const det = detectJurisdictionFromContractText(extracted, state.audit?.counterparty || name);
    if (det) applyDetectedJurisdiction(det, det.sourceLabel);
    showUploadCountryPrompt(det);
  } catch (err) {
    showToast(`Upload error: ${err.message}`);
  }
}

uploadPhotoBtn.addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', async () => {
  const file = photoInput.files?.[0];
  if (file) await handleUploadedFile(file);
  photoInput.value = '';
});

// Global drag-and-drop onto page auto-opens the Scan Dock
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types?.includes('Files')) {
    e.preventDefault();
    if (smartDropZone && smartDropZone.hidden) {
      smartDropZone.hidden = false;
      smartDropZone.classList.add('drag-over');
    }
  }
});
window.addEventListener('drop', async (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    e.preventDefault();
    smartDropZone?.classList.remove('drag-over');
    await handleUploadedFile(file);
  }
});

if (smartDropZone) {
  smartDropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    smartDropZone.classList.add('drag-over');
  });
  smartDropZone.addEventListener('dragleave', () => smartDropZone.classList.remove('drag-over'));
  smartDropZone.addEventListener('drop', async (e) => {
    e.preventDefault();
    smartDropZone.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file) await handleUploadedFile(file);
  });
}

// --- Live Terms / Policy URL Scanner (Auto-Scans Instantly on Paste) ---
termsUrlInput?.addEventListener('paste', () => {
  setTimeout(() => {
    const val = termsUrlInput.value.trim();
    if (/^https?:\/\/\S+\.\S+/i.test(val) && !scanTermsBtn.disabled) {
      scanTermsBtn.click();
    }
  }, 320);
});

scanTermsBtn?.addEventListener('click', async () => {
  const url = termsUrlInput?.value?.trim();
  if (!url) {
    showToast('Paste a public Terms or Policy URL first');
    return;
  }
  scanTermsBtn.disabled = true;
  scanTermsBtn.textContent = 'Scanning...';
  showScanHud('SCANNING LIVE TERMS URL...', url);
  try {
    const r = await fetch('/api/fetch-terms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    const data = await r.json();
    if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
    state.selectedId = 'custom';
    state.custom = { title: data.title, counterparty: data.counterparty, baseValueUsd: 1200, text: data.extractedText };
    renderPresetStrip();
    syncPolicyForSelectedContract();
    hideScanHud();
    await runAudit({ title: data.title, counterparty: data.counterparty, customText: data.extractedText, baseValueUsd: 1200 });
  } catch (err) {
    hideScanHud();
    showToast(`URL scan error: ${err.message}`);
  } finally {
    scanTermsBtn.disabled = false;
    scanTermsBtn.textContent = 'Scan Live URL';
  }
});

// --- Auto-Detect Country & Laid-Down Legal Policy ---
const POLICY_DETAILS = {
  global: { country: 'Global Standard', policy: 'International Consumer & Commercial Fair-Contract Benchmarks (FTC, EU 93/13, Fair-Use Norms)' },
  'us-ca': { country: 'USA — California', policy: 'CA Civil Code §1950.5 (Deposits), Bus. & Prof. §17602 (Auto-Renewal), Labor Code §2870 (IP Limits)' },
  'us-ny': { country: 'USA — New York', policy: 'NY GOL §5-903 (Auto-Renewal), Freelance Isn’t Free Act, Real Property Law §235-b (Habitability)' },
  'us-tx': { country: 'USA — Texas', policy: 'Texas Property Code Ch. 92 (Deposits & Repairs), Deceptive Trade Practices Act (DTPA)' },
  uk: { country: 'United Kingdom', policy: 'Consumer Rights Act 2015, Tenant Fees Act 2019 (Fee Ban), UK GDPR Consent Rules' },
  eu: { country: 'European Union', policy: 'EU Unfair Contract Terms Directive 93/13/EEC, GDPR Art. 7 (Explicit Data Consent)' },
  'ng-lagos': { country: 'Nigeria', policy: 'Lagos Tenancy Law 2011, FCCPC Act 2018 (Unfair Terms & Hidden Fees), NDPA 2023 (Data Rights)' },
  ca: { country: 'Canada', policy: 'Provincial Residential Tenancies Acts, Competition Act (Drip Pricing), PIPEDA' },
  in: { country: 'India', policy: 'Indian Contract Act 1872 (§27 Restraint of Trade, §74 Penalty Caps), Consumer Protection Act 2019' },
  au: { country: 'Australia', policy: 'Australian Consumer Law (ACL) Unfair Contract Terms Regime & Residential Tenancies Acts' },
  za: { country: 'South Africa', policy: 'Consumer Protection Act 68 of 2008 (Plain Language & Cancellation), Rental Housing Act' },
  ke: { country: 'Kenya', policy: 'Consumer Protection Act 2012 (Unfair Practices), Data Protection Act 2019' },
  gh: { country: 'Ghana', policy: 'Contracts Act 1960, Rent Act 1963, Data Protection Act 2012' },
  ae: { country: 'United Arab Emirates', policy: 'UAE Civil Transactions Law, Federal Consumer Protection Law (Law No. 15 of 2020)' },
  sg: { country: 'Singapore', policy: 'Unfair Contract Terms Act (UCTA), Consumer Protection (Fair Trading) Act' }
};

const TZ_TO_JURISDICTION = [
  [/^Africa\/Lagos/i, 'ng-lagos', 'Nigeria'],
  [/^Europe\/London/i, 'uk', 'United Kingdom'],
  [/^America\/Los_Angeles/i, 'us-ca', 'USA — California'],
  [/^America\/New_York/i, 'us-ny', 'USA — New York'],
  [/^America\/Chicago/i, 'us-tx', 'USA — Texas'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax)/i, 'ca', 'Canada'],
  [/^Asia\/(Kolkata|Calcutta)/i, 'in', 'India'],
  [/^Australia\//i, 'au', 'Australia'],
  [/^Africa\/Johannesburg/i, 'za', 'South Africa'],
  [/^Africa\/Nairobi/i, 'ke', 'Kenya'],
  [/^Africa\/Accra/i, 'gh', 'Ghana'],
  [/^Asia\/Dubai/i, 'ae', 'UAE'],
  [/^Asia\/Singapore/i, 'sg', 'Singapore'],
  [/^Europe\//i, 'eu', 'European Union']
];

function renderPolicyStrip(sourceLabel = 'ACTIVE POLICY') {
  const badgeEl = document.getElementById('policyBadge');
  const textEl = document.getElementById('policyText');
  if (!textEl) return;
  if (badgeEl) badgeEl.textContent = sourceLabel;
  if (!state.jurisdiction) {
    if (badgeEl) badgeEl.textContent = 'PICK COUNTRY';
    textEl.innerHTML = '<strong>Choose your country or state above</strong> before running X-Ray — ClauseGuard will not guess California or invent local laws.';
    return;
  }
  if (state.jurisdiction === 'custom' && state.customJurisdiction) {
    textEl.innerHTML = `<strong>${escapeHtml(state.customJurisdiction)}</strong> — Applied to all clause risk checks &amp; statutory citations`;
    return;
  }
  const info = POLICY_DETAILS[state.jurisdiction] || POLICY_DETAILS.global;
  textEl.innerHTML = `<strong>${escapeHtml(info.country)}:</strong> ${escapeHtml(info.policy)}`;
}

function detectJurisdictionFromBrowser() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const [re, id, name] of TZ_TO_JURISDICTION) {
      if (re.test(tz)) return { jurisdiction: id, countryName: name };
    }
    const lang = (navigator.language || '').toUpperCase();
    if (lang.endsWith('-NG')) return { jurisdiction: 'ng-lagos', countryName: 'Nigeria' };
    if (lang.endsWith('-GB')) return { jurisdiction: 'uk', countryName: 'United Kingdom' };
    if (lang.endsWith('-CA')) return { jurisdiction: 'ca', countryName: 'Canada' };
    if (lang.endsWith('-IN')) return { jurisdiction: 'in', countryName: 'India' };
    if (lang.endsWith('-AU')) return { jurisdiction: 'au', countryName: 'Australia' };
    if (lang.endsWith('-ZA')) return { jurisdiction: 'za', countryName: 'South Africa' };
    if (lang.endsWith('-KE')) return { jurisdiction: 'ke', countryName: 'Kenya' };
    if (lang.endsWith('-GH')) return { jurisdiction: 'gh', countryName: 'Ghana' };
    if (lang.endsWith('-AE')) return { jurisdiction: 'ae', countryName: 'UAE' };
    if (lang.endsWith('-SG')) return { jurisdiction: 'sg', countryName: 'Singapore' };
    if (lang.endsWith('-US')) return { jurisdiction: 'us-ca', countryName: 'United States' };
  } catch {}
  return { jurisdiction: 'global', countryName: 'Global Standard' };
}

function applyDetectedJurisdiction(det, sourceLabel) {
  if (!det || !det.jurisdiction) return;
  state.jurisdiction = det.jurisdiction;
  if (jurisdictionSelect) jurisdictionSelect.value = det.jurisdiction;
  if (det.jurisdiction === 'custom' && det.customJurisdiction) {
    state.customJurisdiction = det.customJurisdiction;
    if (customLawInput) {
      customLawInput.value = det.customJurisdiction;
      customLawInput.hidden = false;
    }
  } else if (customLawInput) {
    customLawInput.hidden = true;
  }
  renderPolicyStrip(sourceLabel);
  renderDocumentPane();
}

let userLocalGeo = { jurisdiction: 'global', countryName: 'Global Standard', sourceLabel: 'ACTIVE POLICY' };

function detectJurisdictionFromContractText(text = '', counterparty = '') {
  const hay = `${text} ${counterparty}`;
  if (/\b(nigeria|lagos|abuja|fccpc|ndpa|naira)\b|₦|\bngn\b/i.test(hay)) {
    return { jurisdiction: 'ng-lagos', sourceLabel: 'AUTO-DETECTED · NIGERIA (₦)' };
  }
  if (/\b(united kingdom|england|wales|scotland|london|uk gdpr|tenant fees act|gbp)\b|£/i.test(hay)) {
    return { jurisdiction: 'uk', sourceLabel: 'AUTO-DETECTED · UK (£)' };
  }
  if (/\b(california|san francisco|los angeles|ccpa|ca civil code)\b/i.test(hay)) {
    return { jurisdiction: 'us-ca', sourceLabel: 'AUTO-DETECTED · US-CA ($)' };
  }
  if (/\b(new york|manhattan|brooklyn|ny gol)\b/i.test(hay)) {
    return { jurisdiction: 'us-ny', sourceLabel: 'AUTO-DETECTED · US-NY ($)' };
  }
  if (/\b(texas|austin|dallas|houston)\b/i.test(hay)) {
    return { jurisdiction: 'us-tx', sourceLabel: 'AUTO-DETECTED · US-TX ($)' };
  }
  if (/\b(european union|gdpr|berlin|germany|paris|france|amsterdam|netherlands|madrid|spain|italy|dublin|ireland|eur)\b|€/i.test(hay)) {
    return { jurisdiction: 'eu', sourceLabel: 'AUTO-DETECTED · EU (€)' };
  }
  if (/\b(canada|ontario|toronto|vancouver|pipeda|cad)\b|CA\$/i.test(hay)) {
    return { jurisdiction: 'ca', sourceLabel: 'AUTO-DETECTED · CANADA (CA$)' };
  }
  if (/\b(india|mumbai|bengaluru|delhi|inr|rupees)\b|₹/i.test(hay)) {
    return { jurisdiction: 'in', sourceLabel: 'AUTO-DETECTED · INDIA (₹)' };
  }
  if (/\b(australia|sydney|melbourne|aud)\b|A\$/i.test(hay)) {
    return { jurisdiction: 'au', sourceLabel: 'AUTO-DETECTED · AUSTRALIA (A$)' };
  }
  if (/\b(south africa|johannesburg|cape town|zar)\b/i.test(hay)) {
    return { jurisdiction: 'za', sourceLabel: 'AUTO-DETECTED · SOUTH AFRICA (R)' };
  }
  if (/\b(kenya|nairobi|kes)\b|\bKSh\b/i.test(hay)) {
    return { jurisdiction: 'ke', sourceLabel: 'AUTO-DETECTED · KENYA (KSh)' };
  }
  if (/\b(ghana|accra|ghs)\b|₵/i.test(hay)) {
    return { jurisdiction: 'gh', sourceLabel: 'AUTO-DETECTED · GHANA (₵)' };
  }
  if (/\b(united arab emirates|dubai|abu dhabi|aed)\b/i.test(hay)) {
    return { jurisdiction: 'ae', sourceLabel: 'AUTO-DETECTED · UAE (AED)' };
  }
  if (/\b(singapore|sgd)\b|S\$/i.test(hay)) {
    return { jurisdiction: 'sg', sourceLabel: 'AUTO-DETECTED · SINGAPORE (S$)' };
  }
  if (/\b(japan|tokyo|jpy|yen)\b|¥/i.test(hay)) {
    return { jurisdiction: 'custom', customJurisdiction: 'Japan Consumer & Civil Law', sourceLabel: 'AUTO-DETECTED · JAPAN (¥)' };
  }
  if (/\b(brazil|sao paulo|brl)\b|R\$/i.test(hay)) {
    return { jurisdiction: 'custom', customJurisdiction: 'Brazil Consumer Defense Code', sourceLabel: 'AUTO-DETECTED · BRAZIL (R$)' };
  }
  if (/\b(philippines|manila|php)\b|₱/i.test(hay)) {
    return { jurisdiction: 'custom', customJurisdiction: 'Philippines Consumer Act', sourceLabel: 'AUTO-DETECTED · PHILIPPINES (₱)' };
  }
  if (/\b(switzerland|zurich|chf)\b/i.test(hay)) {
    return { jurisdiction: 'custom', customJurisdiction: 'Switzerland Code of Obligations', sourceLabel: 'AUTO-DETECTED · SWITZERLAND (CHF)' };
  }
  if (/\b(delaware|united states|u\.s\.a\.|llc|inc\.|corp\.|usd)\b|\$/i.test(hay)) {
    return { jurisdiction: 'global', sourceLabel: 'AUTO-DETECTED · USD ($) — PICK STATE/COUNTRY FOR LOCAL STATUTES' };
  }
  return null;
}

function showUploadCountryPrompt(detected) {
  const badgeEl = document.getElementById('policyBadge');
  const textEl = document.getElementById('policyText');
  if (!textEl) return;
  if (badgeEl) badgeEl.textContent = detected ? 'UPLOADED · CHECK COUNTRY' : 'UPLOADED · COUNTRY (OPTIONAL)';
  const currentLabel =
    state.jurisdiction === 'custom' && state.customJurisdiction
      ? state.customJurisdiction
      : (POLICY_DETAILS[state.jurisdiction] || POLICY_DETAILS.global).country;
  textEl.innerHTML = `<strong>${escapeHtml(currentLabel)}</strong> applied — wrong country? <button type="button" class="mini-btn" id="fixCountryBtn" style="margin-left:6px;padding:2px 9px;">Change Country</button>`;
  document.getElementById('fixCountryBtn')?.addEventListener('click', () => {
    if (jurisdictionSelect) {
      jurisdictionSelect.focus();
      jurisdictionSelect.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Pick the contract country in the dropdown above (optional)');
    }
  });
}

function syncPolicyForSelectedContract() {
  const isCustom = state.selectedId === 'custom';
  const preset = isCustom ? null : getContractById(state.selectedId);
  const text = isCustom ? state.custom.text : preset?.text || '';
  const counterparty = isCustom ? state.custom.counterparty : preset?.counterparty || '';
  const detected = detectJurisdictionFromContractText(text, counterparty);
  if (detected) {
    applyDetectedJurisdiction(detected, detected.sourceLabel);
    renderScorecard();
    return;
  }
  if (!state.jurisdiction) {
    applyDetectedJurisdiction({ jurisdiction: 'global' }, 'AUTO-DETECTED · GLOBAL ($)');
    renderScorecard();
  } else {
    renderPolicyStrip('ACTIVE POLICY');
  }
}

async function autoDetectJurisdiction() {
  // Auto-detect country, policy, and currency from the active document (never defaulting to California)
  syncPolicyForSelectedContract();
}

// --- Jurisdiction Lens Switcher (15 Presets + Custom Country/Law) ---
jurisdictionSelect?.addEventListener('change', () => {
  state.jurisdiction = jurisdictionSelect.value;
  const isCustom = state.jurisdiction === 'custom';
  if (customLawInput) {
    customLawInput.hidden = !isCustom;
    if (isCustom) {
      customLawInput.focus();
      showToast('Type any country, state, or statute and press Enter');
      renderPolicyStrip('CUSTOM POLICY');
      return;
    }
  }
  renderPolicyStrip('ACTIVE POLICY');
  renderDocumentPane();
  const JUR_TO_ISO2 = {
    global: 'GB, IE',
    'us-ca': 'US',
    'us-ny': 'US',
    'us-tx': 'US',
    uk: 'GB',
    eu: 'DE, FR, IE, NL',
    'ng-lagos': 'NG',
    ca: 'CA',
    in: 'IN',
    au: 'AU',
    za: 'ZA',
    ke: 'KE',
    gh: 'GH',
    ae: 'AE',
    sg: 'SG'
  };
  if (JUR_TO_ISO2[state.jurisdiction]) {
    state.t3Vault.residency = JUR_TO_ISO2[state.jurisdiction];
  }
  if (state.rightTab === 't3vault') renderRightPane();
  if (state.audit) {
    showToast(`Re-auditing under ${jurisdictionSelect.options[jurisdictionSelect.selectedIndex].text}...`);
    runAudit();
  }
});

customLawInput?.addEventListener('input', () => {
  state.customJurisdiction = customLawInput.value.trim();
  renderPolicyStrip('CUSTOM POLICY');
  renderScorecard();
  if (state.audit) renderRightPane();
});
customLawInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && customLawInput.value.trim()) {
    e.preventDefault();
    state.customJurisdiction = customLawInput.value.trim();
    renderPolicyStrip('CUSTOM POLICY');
    showToast(`Re-auditing under custom law: ${state.customJurisdiction}...`);
    runAudit();
  }
});

// --- 1-Click Speak Verdict Aloud (Gemini Despina Neural Voice via Unlocked Web Audio API + Browser Fallback) ---
let speaking = false;
let speakAbort = null;
let speakAudioCtx = null;
let currentSpeakSource = null;
let currentHtmlAudio = null;
const speakBufferCache = new Map();
const prebakedBlobUrls = new Map();
const PREBAKED_DESPINA = new Set(['student-lease', 'freelance-dev', 'saas-membership']);

function preloadDespinaClips() {
  for (const key of ['student-lease', 'freelance-dev', 'saas-membership', 'all-fixed']) {
    if (prebakedBlobUrls.has(key)) continue;
    fetch(`/assets/audio/despina-${key}.mp3`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (blob) prebakedBlobUrls.set(key, URL.createObjectURL(blob));
      })
      .catch(() => {});
  }
}

function getUnlockedAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!speakAudioCtx) speakAudioCtx = new Ctx();
  if (speakAudioCtx.state === 'suspended') {
    speakAudioCtx.resume().catch(() => {});
  }
  return speakAudioCtx;
}

function stopSpeaking() {
  if (speakAbort) {
    speakAbort.abort();
    speakAbort = null;
  }
  if (currentSpeakSource) {
    try {
      currentSpeakSource.onended = null;
      currentSpeakSource.stop();
      currentSpeakSource.disconnect();
    } catch {}
    currentSpeakSource = null;
  }
  if (currentHtmlAudio) {
    try {
      currentHtmlAudio.pause();
      currentHtmlAudio.currentTime = 0;
    } catch {}
    currentHtmlAudio = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  speaking = false;
  if (speakBtnText) speakBtnText.textContent = 'Despina';
}

function buildDespinaSpeechText() {
  if (!state.audit) return '';
  const exp = getLiveExposure();
  const cur = getActiveCurrency();
  const CURRENCY_WORDS = { USD: 'dollars', GBP: 'pounds', EUR: 'euros', NGN: 'naira', CAD: 'Canadian dollars', AUD: 'Australian dollars', INR: 'rupees', ZAR: 'rand', KES: 'shillings', GHS: 'cedis', AED: 'dirhams', SGD: 'Singapore dollars' };
  const curWord = CURRENCY_WORDS[cur.code] || cur.code;
  const amountSpoken = `${Number(exp.currentExposureUsd || 0).toLocaleString('en-US')} ${curWord}`;
  const cleanTitle = String(state.audit.title || 'this contract')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s*[—–-]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  return exp.needsManualReview
    ? `Hey, so... I just checked ${cleanTitle}. Good news, nothing tripped our standard trap rules. Still, take a quick human look through it, before you sign.`
    : exp.currentExposureUsd > 0
    ? `Hey, so... I just ran an X-Ray on ${cleanTitle}. Honestly? Hold off before you sign this. We caught ${exp.totalFindings} risky clauses, and together, they could cost you around ${amountSpoken}. That puts the fairness score at ${exp.fairnessScore} out of 100. Check the redlines first... and you can also try the Terminal 3 testnet eligibility check without sharing private papers.`.slice(0, 420)
    : `Nice... you've got fair redlines lined up for ${cleanTitle}. Just keep in mind, those changes aren't final until both sides actually sign the addendum.`;
}

const speakInFlightPromises = new Map();

function fetchDespinaAudioBytes(speechText, signal) {
  const cached = speakBufferCache.get(speechText);
  if (cached) return Promise.resolve(cached);
  const existing = speakInFlightPromises.get(speechText);
  if (existing) return existing;

  const p = fetch('/api/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ text: speechText, voice: 'Despina' })
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Despina TTS HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      if (buf && buf.byteLength > 1000) speakBufferCache.set(speechText, buf);
      return buf;
    })
    .finally(() => {
      speakInFlightPromises.delete(speechText);
    });

  speakInFlightPromises.set(speechText, p);
  return p;
}

function prefetchDespinaForCurrentAudit() {
  const speechText = buildDespinaSpeechText();
  if (!speechText || speakBufferCache.has(speechText) || speakInFlightPromises.has(speechText)) return;
  fetchDespinaAudioBytes(speechText).catch(() => {});
}

function speakWithBrowserFallback(speechText) {
  if (!('speechSynthesis' in window)) {
    stopSpeaking();
    showToast('Voice playback unavailable in this browser');
    return;
  }
  const utt = new SpeechSynthesisUtterance(speechText.replace(/\.\.\./g, ', '));
  utt.rate = 0.96;
  const voices = window.speechSynthesis.getVoices?.() || [];
  const preferredFemale =
    voices.find((v) => /aria|jenny|zira|samantha|victoria|susan|hazel|female/i.test(v.name) && /^en/i.test(v.lang)) ||
    voices.find((v) => /google us english|google uk english female/i.test(v.name));
  if (preferredFemale) utt.voice = preferredFemale;
  utt.onend = () => stopSpeaking();
  utt.onerror = () => stopSpeaking();
  speaking = true;
  if (speakBtnText) speakBtnText.textContent = 'Stop Voice';
  showToast('Using device voice fallback');
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utt);
}

speakBtn?.addEventListener('click', async () => {
  if (speaking) {
    stopSpeaking();
    return;
  }
  if (!state.audit) {
    showToast('Run an audit first to hear the verdict');
    return;
  }

  // Synchronously unlock Web Audio inside the click gesture so Safari/Chrome/Mobile
  // NEVER block playback after the async /api/speak fetch completes!
  const audioCtx = getUnlockedAudioContext();

  const speechText = buildDespinaSpeechText();
  if (!speechText) return;

  // Always use real Gemini Despina female neural voice (prefetched in background after audit)
  const prebakedKey = null;

  speaking = true;

  // Ultra-fast path (<20ms): play preloaded natural Despina clip directly inside the click gesture
  if (prebakedKey) {
    const srcUrl = prebakedBlobUrls.get(prebakedKey) || `/assets/audio/despina-${prebakedKey}.mp3`;
    const audio = new Audio(srcUrl);
    audio.playbackRate = 1.0;
    currentHtmlAudio = audio;
    audio.onended = () => {
      if (currentHtmlAudio === audio) stopSpeaking();
    };
    audio.onerror = () => {
      if (currentHtmlAudio === audio) speakWithBrowserFallback(speechText);
    };
    if (speakBtnText) speakBtnText.textContent = 'Stop Despina';
    showToast('Despina speaking');
    try {
      await audio.play();
      return;
    } catch {
      currentHtmlAudio = null;
    }
  }

  if (speakBtnText) speakBtnText.textContent = 'Despina...';

  let fetchTimer = null;
  try {
    let audioBytes = speakBufferCache.get(speechText);
    if (!audioBytes) {
      speakAbort = new AbortController();
      fetchTimer = setTimeout(() => speakAbort?.abort(), 10000);
      audioBytes = await fetchDespinaAudioBytes(speechText, speakAbort.signal);
      clearTimeout(fetchTimer);
      fetchTimer = null;
      speakAbort = null;
    }

    if (!speaking) return; // User cancelled while loading

    if (audioCtx) {
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const audioBuffer = await audioCtx.decodeAudioData(audioBytes.slice(0));
      if (!speaking) return;
      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = 1.0;
      source.connect(audioCtx.destination);
      source.onended = () => {
        if (currentSpeakSource === source) stopSpeaking();
      };
      currentSpeakSource = source;
      if (speakBtnText) speakBtnText.textContent = 'Stop Despina';
      showToast('Despina speaking');
      source.start(0);
    } else {
      const blobUrl = URL.createObjectURL(new Blob([audioBytes], { type: 'audio/wav' }));
      const audio = new Audio(blobUrl);
      audio.playbackRate = 1.0;
      currentHtmlAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(blobUrl);
        stopSpeaking();
      };
      if (speakBtnText) speakBtnText.textContent = 'Stop Despina';
      showToast('Despina speaking');
      await audio.play();
    }
  } catch (err) {
    if (fetchTimer) clearTimeout(fetchTimer);
    if (err?.name === 'AbortError' && !speaking) return;
    speakWithBrowserFallback(speechText);
  }
});

inspectorBtn.addEventListener('click', () => {
  if (toolsPopover) {
    toolsPopover.hidden = true;
    toolsMenuBtn?.setAttribute('aria-expanded', 'false');
  }
  renderInspector();
  inspectorDrawer.classList.add('open');
  inspectorDrawer.setAttribute('aria-hidden', 'false');
});
document.querySelectorAll('[data-close-drawer]').forEach((el) => {
  el.addEventListener('click', () => {
    inspectorDrawer.classList.remove('open');
    inspectorDrawer.setAttribute('aria-hidden', 'true');
  });
});

// --- Live Multi-Page Paper Camera Scanner (Hands-Free Auto-Snap + Instant Gallery Auto-Audit) ---
const cameraModal = document.getElementById('cameraModal');
const openCameraBtn = document.getElementById('openCameraBtn');
const closeCameraBtn = document.getElementById('closeCameraBtn');
const closeCameraBackdrop = document.getElementById('closeCameraBackdrop');
const cameraVideo = document.getElementById('cameraVideo');
const cameraGuide = document.getElementById('cameraGuide');
const cameraCountdownPill = document.getElementById('cameraCountdownPill');
const cameraFallback = document.getElementById('cameraFallback');
const snapPageBtn = document.getElementById('snapPageBtn');
const toggleAutoSnapBtn = document.getElementById('toggleAutoSnapBtn');
const pickPaperPhotosBtn = document.getElementById('pickPaperPhotosBtn');
const multiPageFileInput = document.getElementById('multiPageFileInput');
const auditPagesBtn = document.getElementById('auditPagesBtn');
const pageThumbs = document.getElementById('pageThumbs');

let activeStream = null;
let capturedPages = [];
let autoSnapEnabled = true;
let autoSnapTimer = null;

function clearAutoSnapTimer() {
  if (autoSnapTimer) {
    clearInterval(autoSnapTimer);
    autoSnapTimer = null;
  }
}

function stopCameraStream() {
  clearAutoSnapTimer();
  if (activeStream) {
    activeStream.getTracks().forEach((t) => t.stop());
    activeStream = null;
  }
  if (cameraVideo) cameraVideo.srcObject = null;
  if (cameraGuide) cameraGuide.hidden = true;
}

function renderCapturedPages() {
  pageThumbs.innerHTML = capturedPages
    .map((src, i) => `<div class="page-thumb"><img src="${src}" alt="Page ${i + 1}" /><span>Page ${i + 1}</span></div>`)
    .join('');
  auditPagesBtn.disabled = capturedPages.length === 0;
  auditPagesBtn.textContent = `Audit ${capturedPages.length} Page${capturedPages.length === 1 ? '' : 's'}`;
}

function closeCameraModal() {
  stopCameraStream();
  cameraModal?.classList.remove('open');
  cameraModal?.setAttribute('aria-hidden', 'true');
}

async function auditCapturedPagesNow() {
  if (capturedPages.length === 0) return;
  const pages = [...capturedPages];
  closeCameraModal();
  await runAudit({
    imagesBase64: pages,
    mimeType: 'image/jpeg',
    title: `Scanned Paper Contract (${pages.length} page${pages.length > 1 ? 's' : ''})`
  });
}

function captureCurrentVideoFrame() {
  if (!activeStream || !cameraVideo.videoWidth) return false;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1280 / Math.max(cameraVideo.videoWidth, cameraVideo.videoHeight));
  canvas.width = Math.round(cameraVideo.videoWidth * scale);
  canvas.height = Math.round(cameraVideo.videoHeight * scale);
  canvas.getContext('2d').drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);
  capturedPages.push(canvas.toDataURL('image/jpeg', 0.82));
  renderCapturedPages();
  return true;
}

function startAutoSnapCountdown() {
  clearAutoSnapTimer();
  if (!autoSnapEnabled || !activeStream) {
    if (cameraCountdownPill) cameraCountdownPill.textContent = 'MANUAL MODE — TAP SNAP & AUDIT';
    return;
  }
  let secs = 3;
  if (cameraCountdownPill) cameraCountdownPill.textContent = `HOLD PAPER STEADY — AUTO-SCAN IN ${secs}s`;
  autoSnapTimer = setInterval(async () => {
    secs -= 1;
    if (secs > 0) {
      if (cameraCountdownPill) cameraCountdownPill.textContent = `HOLD PAPER STEADY — AUTO-SCAN IN ${secs}s`;
      return;
    }
    clearAutoSnapTimer();
    if (cameraCountdownPill) cameraCountdownPill.textContent = 'CAPTURED! LAUNCHING AI X-RAY...';
    if (captureCurrentVideoFrame()) {
      await auditCapturedPagesNow();
    }
  }, 1000);
}

async function openCameraModal() {
  capturedPages = [];
  renderCapturedPages();
  cameraModal?.classList.add('open');
  cameraModal?.setAttribute('aria-hidden', 'false');
  cameraFallback.hidden = true;
  cameraVideo.hidden = false;
  if (cameraGuide) cameraGuide.hidden = true;
  snapPageBtn.disabled = false;

  if (!navigator.mediaDevices?.getUserMedia) {
    cameraVideo.hidden = true;
    cameraFallback.hidden = false;
    snapPageBtn.disabled = true;
    return;
  }
  try {
    activeStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      audio: false
    });
    cameraVideo.srcObject = activeStream;
    if (cameraGuide) cameraGuide.hidden = false;
    cameraVideo.onloadedmetadata = () => startAutoSnapCountdown();
    if (cameraVideo.readyState >= 1) startAutoSnapCountdown();
  } catch {
    cameraVideo.hidden = true;
    cameraFallback.hidden = false;
    snapPageBtn.disabled = true;
  }
}

openCameraBtn?.addEventListener('click', openCameraModal);
closeCameraBtn?.addEventListener('click', closeCameraModal);
closeCameraBackdrop?.addEventListener('click', closeCameraModal);

toggleAutoSnapBtn?.addEventListener('click', () => {
  autoSnapEnabled = !autoSnapEnabled;
  toggleAutoSnapBtn.classList.toggle('is-on', autoSnapEnabled);
  toggleAutoSnapBtn.classList.toggle('is-off', !autoSnapEnabled);
  toggleAutoSnapBtn.textContent = autoSnapEnabled ? 'Auto-Snap: ON' : 'Auto-Snap: OFF';
  if (autoSnapEnabled) {
    startAutoSnapCountdown();
  } else {
    clearAutoSnapTimer();
    if (cameraCountdownPill) cameraCountdownPill.textContent = 'MANUAL MULTI-PAGE MODE — SNAP UP TO 4 PAGES';
  }
});

snapPageBtn?.addEventListener('click', async () => {
  clearAutoSnapTimer();
  if (!activeStream || !cameraVideo.videoWidth) return;
  if (capturedPages.length >= 4) {
    await auditCapturedPagesNow();
    return;
  }
  if (captureCurrentVideoFrame()) {
    if (autoSnapEnabled) {
      await auditCapturedPagesNow();
    } else {
      showToast(`Captured Page ${capturedPages.length} — snap another or click Audit`);
    }
  }
});

pickPaperPhotosBtn?.addEventListener('click', () => {
  clearAutoSnapTimer();
  multiPageFileInput?.click();
});
multiPageFileInput?.addEventListener('change', async () => {
  const files = Array.from(multiPageFileInput.files || []).slice(0, 4 - capturedPages.length);
  for (const f of files) {
    try {
      capturedPages.push(await compressImageToBase64(f));
    } catch {}
  }
  renderCapturedPages();
  multiPageFileInput.value = '';
  if (capturedPages.length > 0) {
    await auditCapturedPagesNow();
  }
});

auditPagesBtn?.addEventListener('click', auditCapturedPagesNow);

// --- Zero-Click Global Paste Anywhere (Image, URL, or Contract Text Auto-Scan) ---
window.addEventListener('paste', async (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) return;

  const items = Array.from(e.clipboardData?.items || []);
  const imgItem = items.find((it) => it.type.startsWith('image/'));
  if (imgItem) {
    e.preventDefault();
    const file = imgItem.getAsFile();
    if (file) await handleUploadedFile(file);
    return;
  }

  const pastedText = (e.clipboardData?.getData('text/plain') || '').trim();
  if (!pastedText) return;
  if (/^https?:\/\/\S+\.\S+/i.test(pastedText)) {
    e.preventDefault();
    if (termsUrlInput) termsUrlInput.value = pastedText;
    scanTermsBtn?.click();
  } else if (pastedText.length >= 60) {
    e.preventDefault();
    state.selectedId = 'custom';
    state.custom = {
      title: 'Pasted Contract Draft',
      counterparty: 'Clipboard Paste',
      baseValueUsd: 1500,
      text: pastedText.slice(0, 14000)
    };
    renderPresetStrip();
    syncPolicyForSelectedContract();
    await runAudit({
      title: state.custom.title,
      counterparty: state.custom.counterparty,
      baseValueUsd: 1500,
      customText: state.custom.text
    });
  }
});

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
    e.preventDefault();
    renderInspector();
    inspectorDrawer.classList.add('open');
  } else if (e.key === 'Escape') {
    inspectorDrawer.classList.remove('open');
    closeCameraModal();
  }
});

// --- Boot & Deep-Links ---
async function init() {
  const params = new URLSearchParams(window.location.search);
  const urlContract = params.get('contract');
  if (urlContract && (urlContract === 'custom' || getContractById(urlContract))) {
    state.selectedId = urlContract;
  }

  renderPresetStrip();
  renderScorecard();
  renderDocumentPane();
  renderRightPane();
  preloadDespinaClips();
  autoDetectJurisdiction();
  loadEvalResults();

  if (params.get('tour') === '1') {
    await runAutopilotTour();
  } else if (state.selectedId !== 'custom') {
    await runAudit({ contractId: state.selectedId, demoMode: true }, { allowUnsetJurisdiction: true, minHudMs: 1500 });
    const tab = params.get('tab');
    if (tab && ['traps', 'simulator', 'sparring', 'negotiate', 'compare', 't3vault'].includes(tab)) setTab(tab);
    if (params.get('accept') === '3' && state.audit) {
      state.audit.findings.slice(0, 3).forEach((f) => state.acceptedIds.add(f.id));
      renderScorecard();
      renderDocumentPane();
      renderRightPane();
    }
  }

  if (params.get('inspector') === '1') {
    renderInspector();
    inspectorDrawer.classList.add('open');
  }
}

document.getElementById('t3BadgeBtn')?.addEventListener('click', () => {
  setTab('t3vault');
  document.getElementById('rightTabs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

init();
