# ClauseGuard — Syntax Hacks 2026 Submission Kit

## 1. Project Name
`ClauseGuard`

## 2. Elevator Pitch (183 / 200 chars)
`Contract & fee-trap X-Ray pairing negation-aware statutory rules and Gemini AI with transparent exposure estimates, 60fps What-If sliders, clause-preserving redlines, and negotiation scripts.`

## 3. Built With Tags
`javascript`, `node.js`, `gemini-api`, `vercel`, `html5`, `css3`, `vision-ai`, `legal-tech`, `fintech`

## 3B. "Try It Out" Links
- **Live App:** `https://clauseguard-rsqy.vercel.app`
- **GitHub Repo:** `https://github.com/Cyber4587/clauseguard`

## 4. About the Project (Devpost Markdown Story)
```markdown
## Inspiration

Students, renters, and freelancers sign apartment leases, internship offers, freelance contracts, and annual subscriptions every week without catching buried auto-renewal lock-ins, non-refundable fees disguised in deposits, compounding daily late penalties, or overbroad IP grabs.

Hiring a lawyer is expensive, and pasting contracts into a generic chat box returns an ungrounded wall of text with no formula for cost estimates and no inline redline diff. We built **ClauseGuard** as an honest, verifiable **Contract & Fee-Trap X-Ray**.

## What it does

- **Multimodal Ingestion:** Review 3 sample contracts, paste custom text, scan a public Terms URL (with SSRF and redirect-hop validation), or upload a photo/PDF of a printed contract (compressed client-side JPEG → Gemini Vision OCR).
- **Negation-Aware Deterministic Rule Engine (`1.33 ms`):** Scans numbered clauses (`C1`..`Cn`) against 13 rules (including California's AB 12 deposit cap with small-landlord and service-member exceptions) while ignoring negated sentences.
- **Verified vs. Unverified Citations & Honest Guardrails:** Displays verified per-country statutory citations where mapped, explicitly marks all unmapped or AI-generated rules **`Unverified`**, never shows `100/100` or `"Safe"` when zero rules match (**Manual Review Needed**), and labels selected edits as **`Proposed changes: not yet agreed`**.
- **60fps What-If Exposure Estimator:** Drag sliders for *Missed Renewal Notice*, *Late Payment Days*, and *Early Exit Months* to recalculate rough dollar estimates in real time with the exact formula shown on every item.
- **Clause-Preserving Redlines & Negotiation Packet:** Rewrites flagged clauses while preserving original numbering and headings, and generates a counter-negotiation email, predicted pushback counters, and downloadable `.md`/`.txt`/printable addendum exports.

## How we built it

- **Isomorphic Pure Engine (`engine/clause-rules.js`, `engine/contracts.js`):** Zero-dependency ES Modules shared between the Vercel Serverless API (`api/audit.js`), unit tests (`tests/clause-engine.test.mjs`), live eval harness (`eval/benchmark.mjs`), and browser UI.
- **Hybrid Multimodal AI Layer (`engine/gemini.js`, `engine/analyzer.js`):** Strict Gemini `responseSchema` JSON contracts with multi-model failover, client-side image compression for Vision OCR, per-IP rate limiting (`api/_rate-limit.js`), and redirect-checked URL fetching (`api/fetch-terms.js`).
- **Midnight Obsidian Dark-Tech UI:** Clean split-pane workspace optimized for both desktop and mobile (`390px`) with explicit **Not Legal Advice** and **Privacy / Uploaded Files** disclosures.

## Verified Results (`npm test` & `npm run eval`)

- **Automated Unit Tests (`npm test`):** **24 / 24 PASS** (covering negation handling, manual-review guard, per-country citations, CA AB 12 deposit cap + exceptions, redline consistency, estimate formulas, mobile layout, rate limiting, redirect SSRF checks, and Terminal 3 `/api/t3-check` validation).
- **6-Contract Live Benchmark (`npm run eval`, `gemini-3.1-flash-lite`):** **22 / 22** fixture traps matched (`100%` recall on the 6 benchmark fixtures), **100%** clause citation grounding, **1.33 ms** mean deterministic latency, **2.58 s** mean live hybrid latency.

## What's next for ClauseGuard

- **Expanded Verified Statute Coverage:** Expand verified, lawyer-reviewed statutory mappings across additional states and countries.
- **DOCX Track-Changes Export:** Export native `.docx` redlines ready to email back to landlords or clients.
```
