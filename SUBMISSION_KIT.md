# ClauseGuard — Syntax Hacks 2026 Submission Kit

## 1. Project Name
`ClauseGuard`

## 2. Elevator Pitch (174 / 200 chars)
`Visual contract & fee-trap X-Ray pairing multimodal AI with a deterministic dollar-exposure engine, 60fps What-If simulator, word-level redline diffs, and negotiation scripts.`

## 3. Built With Tags
`javascript`, `node.js`, `gemini-api`, `vercel`, `html5`, `css3`, `vision-ai`, `legal-tech`, `fintech`

## 3B. "Try It Out" Links
- **Live App:** `https://clauseguard-rsqy.vercel.app`
- **GitHub Repo:** `https://github.com/Cyber4587/clauseguard`

## 4. Image Gallery Captions (Each <= 140 chars)
1. **`01-hero-lease-xray.png`** *(118 chars)*:
   `Editorial Contract X-Ray: 5 predatory lease traps flagged inline ($16,050 hidden exposure) with word-level redline diffs.`
2. **`02-redlines-and-simulator.png`** *(121 chars)*:
   `Live 60fps What-If Dollar Simulator & Applied Redlines: accepting Clause C2 saves $11,600 and updates the sheet inline.`
3. **`03-negotiation-and-eval.png`** *(115 chars)*:
   `Under-the-Hood Inspector: 100% Trap Recall (22/22), 100% Citation Grounding, and 1.33ms rules engine across 6 deals.`

## 5. About the Project (Devpost Markdown Story)
```markdown
## Inspiration

Students, renters, and freelancers sign apartment leases, internship offers, freelance contracts, and annual subscriptions every week without catching buried auto-renewal lock-ins, non-refundable fees disguised in deposits, compounding daily late penalties, or overbroad IP grabs that claim personal side projects.

Hiring a lawyer costs $300+/hour, and pasting contracts into a generic chat box returns an ungrounded wall of text with zero dollar math and no editable redline diff. We built **ClauseGuard** to give everyone an instant, verifiable **Contract & Fee-Trap X-Ray**.

## What it does

- **Multimodal X-Ray Ingestion:** Test 3 realistic contracts in 1 click (*Student Apartment Lease*, *Freelance Dev Contract*, *SaaS / Gym Lock-In*), paste any custom agreement, or upload a real photo/screenshot of a printed contract (compressed client-side JPEG → Gemini Vision OCR).
- **Deterministic 12-Rule Statutory & Fee-Trap Engine (`1.33 ms`):** Scans numbered clauses (`C1`..`Cn`) against 12 consumer/commercial benchmarks, flags `CRITICAL` / `HIGH` / `MEDIUM` traps inline on an editorial legal sheet, and computes an explainable **Fairness Score (`0–100`)**.
- **60fps What-If Dollar Exposure Simulator:** Drag sliders for *Missed Renewal Notice*, *Late Payment Days*, and *Early Exit Months* to see exact hidden dollar risk recalculate live at 60fps.
- **Interactive Word-Level Redline Diffs:** Click **Accept Fair Redline** on any trap to live-swap the clause on the contract sheet with red strikethrough / green fair-rewrite word diffs while watching your Fairness Score climb and Dollar Exposure drop in real time.
- **Counter-Negotiation Packet:** Generates a polite, firm negotiation email, predicted counterparty pushback counters, and a downloadable `.md` Redline Packet.
- **1-Click Auto-Pilot Tour:** Hands-free guided walkthrough for first-time visitors and judges.

## How we built it

- **Isomorphic Pure Engine (`engine/clause-rules.js`, `engine/contracts.js`):** Zero-dependency ES Modules shared between the Vercel Serverless API (`api/audit.js`), unit tests (`tests/clause-engine.test.mjs`), live eval harness (`eval/benchmark.mjs`), and browser UI (enabling zero-latency 60fps What-If simulation and LCS word diffs).
- **Hybrid Multimodal AI Layer (`engine/gemini.js`, `engine/analyzer.js`):** Strict Gemini `responseSchema` JSON contracts with ordered multi-model failover (`gemini-3.1-flash-lite → gemini-3.5-flash-lite → gemini-3.5-flash`), client-side image compression for Vision OCR, and deterministic clause-citation grounding checks.
- **Editorial Warm Paper UI:** Deliberately designed with an *Editorial Warm Paper & Legal Ink* aesthetic (`Instrument Serif`, `Inter`, `JetBrains Mono`) so reading contracts feels calm, legible, and trustworthy on desktop (`1440px`, `1280px`) and mobile (`390px`).

## Verified Benchmark Results (`npm run eval`)

Across **6 realistic contracts (22 labeled predatory traps)** running live on `gemini-3.1-flash-lite`:
- **Trap Recall:** **100% (22/22)**
- **Clause Citation Grounding:** **100%**
- **Mean Deterministic Rules Latency:** **1.33 ms**
- **Mean Live End-to-End Latency:** **2.58 s**
- **Automated Unit Tests (`npm test`):** **6/6 PASS**

## What's next for ClauseGuard

- **Jurisdiction Selector (50 US States + UK/EU/Nigeria):** Tailor statutory late-fee caps and tenant-notice rules to exact local laws.
- **DOCX Track-Changes Export:** Export native Microsoft Word `.docx` redlines with real track-changes metadata ready to email back to landlords or clients.
```
