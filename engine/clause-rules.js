/**
 * ClauseGuard — Deterministic Statutory Trap Detector, 60fps Dollar-Exposure Engine, & Word Diff
 * Isomorphic ES Module: runs identically in Node.js (API, tests, eval) and the browser (60fps sliders).
 */

export function splitIntoClauses(rawText = '') {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    const id = `C${idx + 1}`;
    const headingMatch = block.match(/^(?:\d+\.\s*)?([A-Z][A-Z0-9\s&/-]{3,48})\.(?:\s|$)/);
    const heading = headingMatch ? headingMatch[1].trim() : `Clause ${idx + 1}`;
    return {
      id,
      index: idx + 1,
      heading,
      text: block
    };
  });
}

const JURISDICTION_CURRENCY = {
  global: { symbol: '$', code: 'USD' },
  'us-ca': { symbol: '$', code: 'USD' },
  'us-ny': { symbol: '$', code: 'USD' },
  'us-tx': { symbol: '$', code: 'USD' },
  uk: { symbol: '£', code: 'GBP' },
  eu: { symbol: '€', code: 'EUR' },
  'ng-lagos': { symbol: '₦', code: 'NGN' },
  ca: { symbol: 'CA$', code: 'CAD' },
  in: { symbol: '₹', code: 'INR' },
  au: { symbol: 'A$', code: 'AUD' },
  za: { symbol: 'R', code: 'ZAR' },
  ke: { symbol: 'KSh ', code: 'KES' },
  gh: { symbol: '₵', code: 'GHS' },
  ae: { symbol: 'AED ', code: 'AED' },
  sg: { symbol: 'S$', code: 'SGD' }
};

const CUSTOM_COUNTRY_CURRENCY_PATTERNS = [
  [/\b(nigeria|lagos|abuja|ngn|naira)\b|₦/i, { symbol: '₦', code: 'NGN' }],
  [/\b(united kingdom|uk|britain|england|scotland|wales|london|gbp|pound)\b|£/i, { symbol: '£', code: 'GBP' }],
  [/\b(germany|france|spain|italy|netherlands|belgium|austria|ireland|portugal|finland|greece|euro|european union|bgb|eur)\b|€/i, { symbol: '€', code: 'EUR' }],
  [/\b(india|inr|rupee)\b|₹/i, { symbol: '₹', code: 'INR' }],
  [/\b(japan|jpy|yen)\b|¥/i, { symbol: '¥', code: 'JPY' }],
  [/\b(china|cny|rmb|yuan)\b/i, { symbol: '¥', code: 'CNY' }],
  [/\b(korea|krw|won)\b|₩/i, { symbol: '₩', code: 'KRW' }],
  [/\b(brazil|brl|real)\b|R\$/i, { symbol: 'R$', code: 'BRL' }],
  [/\b(mexico|mxn)\b|MX\$/i, { symbol: 'MX$', code: 'MXN' }],
  [/\b(philippines|php|peso)\b|₱/i, { symbol: '₱', code: 'PHP' }],
  [/\b(south africa|zar|rand)\b/i, { symbol: 'R', code: 'ZAR' }],
  [/\b(kenya|kes|shilling)\b|\bKSh\b/i, { symbol: 'KSh ', code: 'KES' }],
  [/\b(ghana|ghs|cedi)\b|₵/i, { symbol: '₵', code: 'GHS' }],
  [/\b(uae|united arab emirates|dubai|abu dhabi|aed|dirham)\b/i, { symbol: 'AED ', code: 'AED' }],
  [/\b(saudi|sar|riyal)\b/i, { symbol: 'SAR ', code: 'SAR' }],
  [/\b(singapore|sgd)\b|S\$/i, { symbol: 'S$', code: 'SGD' }],
  [/\b(canada|cad)\b|CA\$/i, { symbol: 'CA$', code: 'CAD' }],
  [/\b(australia|aud)\b|A\$/i, { symbol: 'A$', code: 'AUD' }],
  [/\b(new zealand|nzd)\b|NZ\$/i, { symbol: 'NZ$', code: 'NZD' }],
  [/\b(switzerland|swiss|chf)\b/i, { symbol: 'CHF ', code: 'CHF' }],
  [/\b(sweden|sek)\b/i, { symbol: 'kr ', code: 'SEK' }],
  [/\b(poland|pln|zloty)\b|zł/i, { symbol: 'zł ', code: 'PLN' }],
  [/\b(turkey|turkiye|try|lira)\b|₺/i, { symbol: '₺', code: 'TRY' }],
  [/\b(egypt|egp)\b|E£/i, { symbol: 'E£', code: 'EGP' }],
  [/\b(pakistan|pkr)\b/i, { symbol: 'Rs ', code: 'PKR' }],
  [/\b(bangladesh|bdt|taka)\b|৳/i, { symbol: '৳', code: 'BDT' }],
  [/\b(indonesia|idr|rupiah)\b/i, { symbol: 'Rp ', code: 'IDR' }],
  [/\b(malaysia|myr|ringgit)\b/i, { symbol: 'RM ', code: 'MYR' }],
  [/\b(thailand|thb|baht)\b|฿/i, { symbol: '฿', code: 'THB' }],
  [/\b(vietnam|vnd|dong)\b|₫/i, { symbol: '₫', code: 'VND' }],
  [/\b(israel|ils|shekel)\b|₪/i, { symbol: '₪', code: 'ILS' }]
];

export function resolveCurrency(jurisdiction = '', customJurisdiction = '', contractText = '') {
  if (jurisdiction === 'custom' && customJurisdiction) {
    for (const [rx, cur] of CUSTOM_COUNTRY_CURRENCY_PATTERNS) {
      if (rx.test(customJurisdiction)) return cur;
    }
  }
  if (jurisdiction && jurisdiction !== 'custom' && JURISDICTION_CURRENCY[jurisdiction]) {
    return JURISDICTION_CURRENCY[jurisdiction];
  }
  if (contractText) {
    for (const [rx, cur] of CUSTOM_COUNTRY_CURRENCY_PATTERNS) {
      if (rx.test(contractText)) return cur;
    }
  }
  return { symbol: '$', code: 'USD' };
}

export function formatMoney(amount, currency = { symbol: '$', code: 'USD' }) {
  const sym = currency?.symbol ?? '$';
  const rounded = Math.round(Number(amount || 0)).toLocaleString('en-US');
  return `${sym}${rounded}`;
}

function extractFirstDollar(text, fallback) {
  const m = String(text || '').match(/(?:[$₦£€₹¥₩₱₵₺₪]|CA\$|A\$|S\$|R\$|KSh|AED|CHF|SAR|RM|Rp)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i);
  if (!m) return fallback;
  const num = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function extractPerDayDollar(text, fallback) {
  const m = String(text || '').match(/(?:[$₦£€₹¥₩₱₵₺₪]|CA\$|A\$|S\$|R\$|KSh|AED|CHF|SAR|RM|Rp)\s*([0-9][0-9,]*)\s*(?:per\s*day|\/\s*day|daily)/i);
  if (!m) return fallback;
  const num = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function extractPercent(text, fallback) {
  const m = String(text || '').match(/(\d{1,3})\s*%/);
  if (!m) return fallback;
  const num = Number(m[1]);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

const NEGATION_BEFORE_TRIGGER =
  /(?:\b(?:shall|will|does|do|may|must|can|is|are)\s+not\b|\b(?:cannot|can't|won't|doesn't|don't|isn't|aren't|never|neither)\b|\b(?:there\s+(?:is|are|shall\s+be)\s+no|no\s+(?:such|mandatory|forced|binding|worldwide|\d+-?month)?)\b|\bnot\s+(?:have|accept|waive|require|allow|permit|impose|charge|apply|include)\b)/i;

function isTriggerNegated(text, triggerRegex) {
  if (!triggerRegex) return false;
  const body = String(text || '').replace(/^(?:\d+\.\s*)?[A-Z][A-Z0-9\s&/-]{2,48}\.\s*/, '');
  const target = triggerRegex.test(body) ? body : String(text || '');
  const sentences = target.split(/(?<=[.!?;])\s+|\n+/);
  let foundAny = false;
  for (const s of sentences) {
    const m = s.match(triggerRegex);
    if (!m) continue;
    foundAny = true;
    const prefix = s.slice(Math.max(0, m.index - 64), m.index);
    if (!NEGATION_BEFORE_TRIGGER.test(prefix)) {
      return false; // At least one affirmative, non-negated occurrence exists
    }
  }
  return foundAny;
}

function preserveClausePrefix(clauseText, fallbackHeading, rewrittenBody) {
  const m = String(clauseText || '').match(/^((?:\d+\.\s*)?[A-Z][A-Z0-9\s&/-]{2,48}\.)\s*/);
  const prefix = m ? m[1] : fallbackHeading;
  return `${prefix} ${rewrittenBody}`;
}

const RULE_CATALOG = [
  {
    id: 'AUTO_RENEWAL_LOCKIN',
    title: 'Silent Auto-Renewal & Physical-Mail Cancellation Trap',
    severity: 'CRITICAL',
    category: 'Auto-Renewal',
    primaryTrigger: /auto(?:matically)?\s*renew/i,
    test: (t) =>
      /auto(?:matically)?\s*renew/i.test(t) &&
      /(?:certified|physical\s+mail|notarized|90\)|60\)|45\s+days|full\s+(?:annual|renewal)\s+(?:term|rate))/i.test(t),
    statuteRef: 'CA Bus. & Prof. Code §17602 / FTC Click-to-Cancel Benchmark',
    whyRisky:
      'Locks you into another full 12-month billing cycle unless you jump through rigid certified-mail deadlines months in advance.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(600, baseVal * 2)),
      simType: 'renewal',
      unitUsd: Math.round(Math.max(400, baseVal * 6))
    }),
    fairRewrite: (clauseText) =>
      clauseText
        .replace(/automatically\s+renew\s+for\s+an?\s+additional\s+full\s+(?:twelve\s*\(12\)|12)\s*-?\s*month\s+term/i, 'convert to a flexible month-to-month term')
        .replace(/automatically\s+renews\s+every\s+12\s+months\s+at\s+the\s+full\s+annual\s+rate/i, 'converts to a cancel-anytime monthly plan with 30-day advance email reminder')
        .replace(/via\s+certified\s+physical\s+mail\s+at\s+least\s+(?:ninety\s*\(90\)|90|60|45)\s+days\s+prior\s+to\s+(?:expiration|renewal)/i, 'by email or online account portal at least 14 days prior to renewal')
        .replace(/notarized\s+cancellation\s+letter\s+via\s+certified\s+physical\s+mail\s+at\s+least\s+\d+\s+days\s+before\s+renewal/i, 'an email or online cancellation request at least 14 days before renewal')
        .replace(/online\s+or\s+email\s+cancellations\s+are\s+not\s+accepted/i, 'online one-click and email cancellations are accepted immediately')
        .replace(/\s*Failure\s+to\s+notify\s+binds\s+\w+\s+to\s+the\s+full\s+renewal\s+term\.?/i, ' Either party may end the month-to-month term with 30 days written or email notice.'),
  },
  {
    id: 'NON_REFUNDABLE_DEPOSIT_FEE',
    title: 'Non-Refundable Fee Disguised Inside Security Deposit',
    severity: 'HIGH',
    category: 'Financial Trap',
    primaryTrigger: /non-?refundable/i,
    test: (t) => /non-?refundable/i.test(t) && /(?:deposit|cleaning|admin|processing)\s*fee/i.test(t),
    statuteRef: 'State Security Deposit Statutes (Normal Wear & Tear Protection)',
    whyRisky:
      'Automatically confiscates part of your refundable deposit even if you return the property spotless with zero damage.',
    estimate: (clauseText) => {
      const m = clauseText.match(/\$\s*([0-9][0-9,]*)\s*(?:of\s+the\s+deposit|non-?refundable)/i);
      const fee = m ? Number(m[1].replace(/,/g, '')) : extractFirstDollar(clauseText, 450);
      return { baseUsd: fee, simType: 'fixed', unitUsd: 0 };
    },
    fairRewrite: (clauseText) =>
      clauseText.replace(
        /Regardless\s+of[\s\S]*$/i,
        'The entire security deposit is 100% refundable within 21 days of move-out, less only itemized receipts for documented damage beyond normal wear and tear.'
      )
  },
  {
    id: 'CA_EXCESSIVE_DEPOSIT',
    title: 'Security Deposit Exceeds California 1-Month Rent Cap (Check Exceptions)',
    severity: 'HIGH',
    category: 'Financial Trap',
    jurisdictions: ['us-ca'],
    primaryTrigger: /deposit/i,
    test: (t, baseVal, jurisdiction) => {
      if (jurisdiction !== 'us-ca') return false;
      if (!/(?:security\s+)?deposit/i.test(t) || !(baseVal > 0)) return false;
      const dep = extractFirstDollar(t, 0);
      return dep > baseVal;
    },
    statuteRef: 'CA Civil Code §1950.5(c) (AB 12: 1-month rent cap; 2-month exception for small landlords owning <= 2 properties / <= 4 units)',
    whyRisky:
      'Under CA Civil Code §1950.5(c) (AB 12), residential security deposits are capped at 1 month’s rent. Exception: a natural-person landlord (or LLC of natural persons) owning no more than 2 residential properties with <= 4 total rental units may charge up to 2 months’ rent — unless the tenant is an active-duty service member (always capped at 1 month).',
    estimate: (clauseText, baseVal) => {
      const dep = extractFirstDollar(clauseText, baseVal);
      return { baseUsd: Math.max(0, Math.round(dep - baseVal)), simType: 'fixed', unitUsd: 0 };
    },
    fairRewrite: (clauseText, baseVal) => {
      const cap = Math.round(baseVal || 0).toLocaleString('en-US');
      return clauseText.replace(
        /\$\s*[0-9][0-9,]*(?:\.\d{1,2})?(\s*(?:security\s+)?deposit)/i,
        `$${cap}$1 (capped at 1 month’s rent under CA Civil Code §1950.5(c) unless small-landlord exception applies)`
      );
    }
  },
  {
    id: 'EXCESSIVE_LATE_FEE',
    title: 'Compounding Daily Late-Fee Penalty Without Grace Period',
    severity: 'CRITICAL',
    category: 'Financial Trap',
    primaryTrigger: /(?:late\s+(?:fee|penalty|payment)|compounding\s+late)/i,
    test: (t) =>
      /(?:late\s+(?:fee|penalty|payment)|compounding\s+late)/i.test(t) &&
      /(?:per\s+day|daily|no\s+grace\s+period|\$\s*(?:5\d|6\d|7\d|8\d|9\d|\d{3,}))/i.test(t),
    statuteRef: 'Unenforceable Penalty Clause Doctrine (Typical Cap: 5% after 5-day grace)',
    whyRisky:
      'A single bank delay or travel hiccup triggers compounding daily charges far above actual administrative costs.',
    estimate: (clauseText) => {
      const flat = extractFirstDollar(clauseText, 125);
      const perDay = extractPerDayDollar(clauseText, 75);
      return { baseUsd: flat + perDay * 4, simType: 'lateDays', unitUsd: perDay };
    },
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'LATE PAYMENT PENALTIES.',
        'Payments include a five (5) business day grace period. After the grace period, a one-time flat late fee capped at the lesser of 5% of the overdue balance or $50 may apply, with no daily compounding.'
      )
  },
  {
    id: 'NO_NOTICE_ENTRY',
    title: 'Unilateral Entry Without 24-Hour Advance Notice',
    severity: 'HIGH',
    category: 'Privacy & Rights',
    primaryTrigger: /enter\s+the\s+(?:apartment|premises|unit)/i,
    test: (t) => /enter\s+the\s+(?:apartment|premises|unit)/i.test(t) && /without\s+(?:prior\s+)?notice/i.test(t),
    statuteRef: 'Quiet Enjoyment & Statutory 24-Hour Entry Notice Laws',
    whyRisky:
      'Strips your privacy by letting staff or strangers walk into your home at any hour without warning or consent.',
    estimate: () => ({ baseUsd: 300, simType: 'fixed', unitUsd: 0 }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'LANDLORD ENTRY AND ACCESS.',
        'Except in genuine life-safety emergencies, Landlord shall provide at least twenty-four (24) hours advance written notice and schedule entry during normal business hours (9 AM – 6 PM) with Tenant consent.'
      )
  },
  {
    id: 'HABITABILITY_WAIVER',
    title: 'Illegal Waiver of Implied Warranty of Habitability',
    severity: 'CRITICAL',
    category: 'Privacy & Rights',
    primaryTrigger: /waives?\s+(?:all\s+|any\s+)?implied\s+warranties\s+of\s+habitability|accepts?\s+the\s+unit\s+strictly\s+"?as-is"?/i,
    test: (t) => /waives?\s+all\s+implied\s+warranties\s+of\s+habitability|accepts?\s+the\s+unit\s+strictly\s+"?as-is"?/i.test(t),
    statuteRef: 'Implied Warranty of Habitability (Non-Waivable Public Policy)',
    whyRisky:
      'Attempts to force you to keep paying full rent even if heat, water, plumbing, or mold makes the home unlivable.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(800, baseVal)),
      simType: 'earlyExit',
      unitUsd: Math.round(Math.max(500, baseVal))
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'HABITABILITY AND REPAIRS.',
        'Landlord warrants that the premises meet all local housing, heating, plumbing, and safety codes and shall repair essential habitability defects within 72 hours of written notice.'
      )
  },
  {
    id: 'OVERBROAD_IP_ASSIGNMENT',
    title: 'Overbroad IP Grab (Claims Personal Side Projects & Pre-Existing Tools)',
    severity: 'CRITICAL',
    category: 'IP & Ownership',
    primaryTrigger: /assigns?/i,
    test: (t) =>
      /(?:assigns?|intellectual\s+property)/i.test(t) &&
      /(?:side\s+projects|personal\s+(?:time|projects)|pre-?existing|hackathon|open-?source)/i.test(t),
    statuteRef: 'CA Labor Code §2870 / Standard Work-For-Hire Carve-Out',
    whyRisky:
      'Gives the company ownership of your personal side projects, hackathon builds, and reusable code libraries built on your own time.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(2500, baseVal * 0.6)),
      simType: 'fixed',
      unitUsd: 0
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'INTELLECTUAL PROPERTY ASSIGNMENT.',
        'Upon full payment, Client owns custom deliverables created specifically under this Agreement. Contractor retains 100% ownership of all pre-existing tools, open-source libraries, and personal side projects developed outside Client time.'
      )
  },
  {
    id: 'DELAYED_PAYMENT_NO_KILLFEE',
    title: 'Net-90 Payment Delay + Zero Kill-Fee Cancellation',
    severity: 'HIGH',
    category: 'Financial Trap',
    test: (t) =>
      /(?:net-?(?:60|90|120)|zero\s+kill\s+fee|no\s+obligation\s+to\s+pay\s+for\s+partially)/i.test(t),
    statuteRef: 'Freelance Isn’t Free Act (30-Day Timely Payment Standard)',
    whyRisky:
      'Forces you to finance the client for 3+ months and lets them walk away after you did the work without paying a dime.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(1200, baseVal * 0.4)),
      simType: 'earlyExit',
      unitUsd: Math.round(Math.max(400, baseVal * 0.15))
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'PAYMENT TERMS AND CANCELLATION.',
        'Invoices are payable on Net-15 terms (50% deposit upfront, 50% on delivery). If Client cancels for convenience, Client pays for all work completed to date plus a 25% kill fee on remaining milestones.'
      )
  },
  {
    id: 'UNLIMITED_LIABILITY',
    title: 'Uncapped Personal & Consequential Damages Liability',
    severity: 'CRITICAL',
    category: 'Liability',
    primaryTrigger: /unlimited\s+(?:personal\s+)?liability/i,
    test: (t) => /unlimited\s+(?:personal\s+)?liability/i.test(t),
    statuteRef: 'Commercial Standard Liability Cap (1x Total Fees Paid)',
    whyRisky:
      'Exposes your personal savings to millions in "lost profit" claims over a minor bug on a fixed-fee contract.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(3000, baseVal * 1.2)),
      simType: 'fixed',
      unitUsd: 0
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'LIMITATION OF LIABILITY.',
        'Neither party is liable for indirect, incidental, or consequential lost-profit damages. Total aggregate liability under this Agreement is strictly capped at the total fees actually paid in the preceding 12 months.'
      )
  },
  {
    id: 'BROAD_NON_COMPETE',
    title: 'Worldwide Multi-Year Industry Non-Compete Restriction',
    severity: 'CRITICAL',
    category: 'Career & Mobility',
    primaryTrigger: /non-?compete/i,
    test: (t) => /non-?compete/i.test(t) && /(?:18\s+months|24\)|twenty-?four|anywhere\s+in\s+the\s+world|worldwide)/i.test(t),
    statuteRef: 'Restraint of Trade Doctrine / State Non-Compete Bans',
    whyRisky:
      'Blocks you from working in your entire industry worldwide for 1.5–2 years after a short gig or internship.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(2000, baseVal * 0.8)),
      simType: 'earlyExit',
      unitUsd: 800
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'CONFIDENTIALITY (NO NON-COMPETE).',
        'Standard NDA confidentiality protects Company trade secrets without restricting future employment, internships, or projects in the industry.'
      )
  },
  {
    id: 'UNILATERAL_PRICE_HIKE',
    title: 'Unilateral Price / Payout Change Without Notice or Opt-Out',
    severity: 'HIGH',
    category: 'Financial Trap',
    primaryTrigger: /(?:sole\s+right\s+to\s+(?:increase|reduce)|unilateral\s+price)/i,
    test: (t) =>
      /(?:sole\s+right\s+to\s+(?:increase|reduce)|unilateral\s+price)/i.test(t) &&
      /without\s+(?:prior\s+)?notice/i.test(t),
    statuteRef: 'Consumer Fair Pricing & Material Change Opt-Out Standard',
    whyRisky:
      'Lets the company hike your bill (or slash your payout) mid-contract by 40–50% with zero notice and no way to walk away.',
    estimate: (clauseText, baseVal) => {
      const pct = extractPercent(clauseText, 40);
      return {
        baseUsd: Math.round(Math.max(450, baseVal * 12 * (pct / 100))),
        simType: 'fixed',
        unitUsd: 0
      };
    },
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'PRICE STABILITY.',
        'Pricing is locked for the full active term. Any renewal price adjustment requires at least 30 days advance email notice and grants an immediate penalty-free right to cancel.'
      )
  },
  {
    id: 'FORCED_ARBITRATION_CLASS_WAIVER',
    title: 'Forced Binding Arbitration & Class-Action Waiver',
    severity: 'MEDIUM',
    category: 'Privacy & Rights',
    primaryTrigger: /binding\s+(?:individual\s+)?arbitration/i,
    test: (t) => /binding\s+(?:individual\s+)?arbitration/i.test(t) && /class\s+action/i.test(t),
    statuteRef: 'Consumer Dispute Access & Small-Claims Carve-Out Standard',
    whyRisky:
      'Forces you into expensive private arbitration out-of-state and prevents joining other wronged customers in a class action.',
    estimate: () => ({ baseUsd: 450, simType: 'fixed', unitUsd: 0 }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'DISPUTE RESOLUTION.',
        'Either party may bring claims in local small-claims court or a court of competent jurisdiction in the signer’s home jurisdiction, retaining full statutory rights without mandatory out-of-state arbitration.'
      )
  },
  {
    id: 'PERPETUAL_DATA_RESALE',
    title: 'Perpetual, Royalty-Free License to Sell Personal Data / Likeness',
    severity: 'HIGH',
    category: 'Privacy & Rights',
    primaryTrigger: /perpetual,\s+irrevocable,\s+royalty-?free/i,
    test: (t) =>
      /perpetual,\s+irrevocable,\s+royalty-?free/i.test(t) &&
      /(?:sell|sublicense|monetize|advertisers|paid\s+ads|voice,\s+face)/i.test(t),
    statuteRef: 'GDPR Art. 7 / CCPA Sale Opt-Out & Creator Usage Rights Standard',
    whyRisky:
      'Lets the company monetize your private telemetry, photos, or face/voice in paid ads forever without paying you or letting you revoke consent.',
    estimate: (clauseText, baseVal) => ({
      baseUsd: Math.round(Math.max(750, baseVal * 0.5)),
      simType: 'fixed',
      unitUsd: 0
    }),
    fairRewrite: (clauseText) =>
      preserveClausePrefix(
        clauseText,
        'LIMITED DATA & USAGE LICENSE.',
        'Company may use data or content strictly to deliver the contracted service. Company shall not sell personal data or run paid likeness ads without separate written consent and compensation.'
      )
  }
];

/**
 * Deterministic Tool #1: Scan all clauses against 12 statutory/predatory rule detectors.
 */
export function detectDeterministicTraps(contractText = '', baseValueUsd = 1000, jurisdiction = 'global') {
  const start = performance.now();
  const clauses = splitIntoClauses(contractText);
  const findings = [];

  for (const clause of clauses) {
    for (const rule of RULE_CATALOG) {
      if (rule.jurisdictions && !rule.jurisdictions.includes(jurisdiction)) continue;
      if (rule.test(clause.text, baseValueUsd, jurisdiction) && !isTriggerNegated(clause.text, rule.primaryTrigger)) {
        const est = rule.estimate(clause.text, baseValueUsd);
        findings.push({
          id: `${clause.id}_${rule.id}`,
          ruleId: rule.id,
          clauseId: clause.id,
          clauseIndex: clause.index,
          clauseHeading: clause.heading,
          originalText: clause.text,
          title: rule.title,
          severity: rule.severity,
          category: rule.category,
          statuteRef: rule.statuteRef,
          whyRisky: rule.whyRisky,
          baseExposureUsd: est.baseUsd,
          simType: est.simType,
          unitUsd: est.unitUsd,
          fairRewrite: rule.fairRewrite(clause.text, baseValueUsd),
          source: 'deterministic-rules'
        });
      }
    }
  }

  return {
    toolName: 'detectDeterministicTraps',
    durationMs: Number((performance.now() - start).toFixed(2)),
    totalClauses: clauses.length,
    clauses,
    findings
  };
}

/**
 * Deterministic Tool #2: 60fps What-If Financial Exposure & Fairness Score Calculator.
 */
export function computeFinancialExposure(
  findings = [],
  simParams = { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 },
  acceptedIds = [],
  currency = { symbol: '$', code: 'USD' }
) {
  const acceptedSet = new Set(Array.isArray(acceptedIds) ? acceptedIds : Array.from(acceptedIds || []));
  let rawExposureUsd = 0;
  let currentExposureUsd = 0;
  let penaltyPoints = 0;
  const fmt = (n) => formatMoney(n, currency);

  const itemized = findings.map((f) => {
    const base = Number(f.baseExposureUsd || 0);
    const unit = Number(f.unitUsd || 0);
    let clauseUsd = base;
    let formula = `Est. fixed cost: ${fmt(base)}`;
    if (f.simType === 'renewal') {
      if (simParams.missedCancelWindow) {
        clauseUsd += unit;
        formula = `Est. ${fmt(base)} base + ${fmt(unit)} missed renewal = ${fmt(clauseUsd)}`;
      } else {
        formula = `Est. ${fmt(base)} base (renewal window met = +${fmt(0)})`;
      }
    } else if (f.simType === 'lateDays') {
      const days = Math.max(0, Number(simParams.lateDays || 0));
      const rate = unit || 75;
      clauseUsd = Math.round(base + rate * days);
      formula = `Est. ${fmt(base)} base + (${fmt(rate)}/day × ${days} late days) = ${fmt(clauseUsd)}`;
    } else if (f.simType === 'earlyExit') {
      const months = Math.max(0, Number(simParams.earlyExitMonths || 0));
      clauseUsd = Math.round(base + unit * months);
      formula = `Est. ${fmt(base)} base + (${fmt(unit)}/mo × ${months} mo) = ${fmt(clauseUsd)}`;
    }

    const accepted = acceptedSet.has(f.id);
    rawExposureUsd += clauseUsd;
    if (!accepted) {
      currentExposureUsd += clauseUsd;
      penaltyPoints += f.severity === 'CRITICAL' ? 20 : f.severity === 'HIGH' ? 13 : 7;
    }

    return {
      id: f.id,
      clauseId: f.clauseId,
      title: f.title,
      exposureUsd: clauseUsd,
      formula,
      accepted
    };
  });

  const savedUsd = Math.max(0, rawExposureUsd - currentExposureUsd);
  const needsManualReview = findings.length === 0;
  const fairnessScore = needsManualReview ? null : Math.max(12, Math.min(100, 100 - penaltyPoints));
  const riskGrade = needsManualReview
    ? 'MANUAL REVIEW NEEDED'
    : acceptedSet.size > 0 && currentExposureUsd === 0
    ? 'PROPOSED CHANGES: NOT YET AGREED'
    : fairnessScore >= 85
    ? 'PROPOSED CHANGES: NOT YET AGREED'
    : fairnessScore >= 65
    ? 'CAUTION'
    : fairnessScore >= 40
    ? 'HIGH RISK'
    : 'PREDATORY';

  return {
    isEstimate: true,
    rawExposureUsd,
    currentExposureUsd,
    savedUsd,
    fairnessScore,
    riskGrade,
    needsManualReview,
    acceptedCount: acceptedSet.size,
    totalFindings: findings.length,
    itemized
  };
}

/**
 * Deterministic Tool #2B: Compare Original (v1) vs Revised (v2) Contract Drafts.
 * Verifies which traps were fixed, which remain, and flags any NEW stealth traps snuck into v2.
 */
export function compareContractDrafts(
  v1Text = '',
  v2Text = '',
  baseValue = 1000,
  jurisdiction = 'global',
  currency = { symbol: '$', code: 'USD' }
) {
  const start = performance.now();
  const v1Det = detectDeterministicTraps(v1Text, baseValue, jurisdiction);
  const v2Det = detectDeterministicTraps(v2Text, baseValue, jurisdiction);
  const simDefaults = { missedCancelWindow: true, lateDays: 5, earlyExitMonths: 1 };
  const v1Exp = computeFinancialExposure(v1Det.findings, simDefaults, [], currency);
  const v2Exp = computeFinancialExposure(v2Det.findings, simDefaults, [], currency);

  const v1ByRule = new Map(v1Det.findings.map((f) => [f.ruleId, f]));
  const v2ByRule = new Map(v2Det.findings.map((f) => [f.ruleId, f]));

  const fixedTraps = v1Det.findings.filter((f) => !v2ByRule.has(f.ruleId));
  const remainingTraps = v2Det.findings.filter((f) => v1ByRule.has(f.ruleId));
  const newTrapsSnuckIn = v2Det.findings.filter((f) => !v1ByRule.has(f.ruleId));

  const maxClauses = Math.max(v1Det.clauses.length, v2Det.clauses.length);
  const clauseDiffs = [];
  for (let i = 0; i < maxClauses; i++) {
    const c1 = v1Det.clauses[i]?.text || '';
    const c2 = v2Det.clauses[i]?.text || '';
    if (c1.trim() !== c2.trim()) {
      clauseDiffs.push({
        clauseId: `C${i + 1}`,
        original: c1,
        revised: c2,
        ops: computeWordDiff(c1, c2)
      });
    }
  }

  return {
    durationMs: Number((performance.now() - start).toFixed(2)),
    v1Count: v1Det.findings.length,
    v2Count: v2Det.findings.length,
    fixedTraps,
    remainingTraps,
    newTrapsSnuckIn,
    v1Exposure: v1Exp,
    v2Exposure: v2Exp,
    exposureDelta: v2Exp.currentExposureUsd - v1Exp.currentExposureUsd,
    changedClausesCount: clauseDiffs.length,
    clauseDiffs
  };
}

/**
 * Deterministic Tool #3: Word-level LCS diff for crystal-clear side-by-side redline highlights.
 */
export function computeWordDiff(originalText = '', rewrittenText = '') {
  const a = String(originalText || '').trim().split(/\s+/).filter(Boolean);
  const b = String(rewrittenText || '').trim().split(/\s+/).filter(Boolean);

  // Guard huge inputs to stay sub-5ms
  if (a.length * b.length > 90000) {
    return [
      { type: 'del', text: originalText },
      { type: 'add', text: rewrittenText }
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: a[i] });
      i++;
    } else {
      ops.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < m) ops.push({ type: 'del', text: a[i++] });
  while (j < n) ops.push({ type: 'add', text: b[j++] });

  // Merge adjacent tokens of the same type
  const merged = [];
  for (const op of ops) {
    if (merged.length > 0 && merged[merged.length - 1].type === op.type) {
      merged[merged.length - 1].text += ' ' + op.text;
    } else {
      merged.push({ ...op });
    }
  }
  return merged;
}
