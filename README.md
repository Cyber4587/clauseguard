# ClauseGuard — Contract & Fee-Trap X-Ray

> Built for **Syntax Hacks 2026** · **Live App:** [https://clauseguard-rsqy.vercel.app](https://clauseguard-rsqy.vercel.app) · **Auto-Pilot Tour:** [https://clauseguard-rsqy.vercel.app/?tour=1](https://clauseguard-rsqy.vercel.app/?tour=1) · Spot risky contract clauses, estimate dollar exposure with transparent formulas, and draft proposed redlines & counter-negotiation emails before you sign.

## How ClauseGuard Works

1. **Multimodal Contract Ingestion:** Review 3 sample contracts, paste custom text, scan a public Terms URL (with SSRF and redirect-hop validation), or upload a photo/PDF of a printed contract (compressed client-side JPEG → Google Gemini Vision OCR).
2. **Negation-Aware Deterministic Rule Engine (`engine/clause-rules.js`):** Runs 13 deterministic rules (12 general patterns + California AB 12 deposit cap with small-landlord & service-member exceptions) in **`1.33 ms`** mean latency while ignoring negated sentences.
3. **Honest Scoring & Citations:**
   - Never displays `100/100` or `"Safe"` when zero rules match — explicitly states **Manual Review Needed**.
   - Maps verified per-country statutory citations where known and explicitly labels all other patterns **`Unverified`**.
   - Labels all selected edits as **`Proposed changes: not yet agreed`** and preserves original clause numbering/headings.
4. **Live 60fps What-If Exposure Estimator:** Drag sliders for *Missed Cancellation Window*, *Late Payment Days*, and *Early Exit Months* — every figure is clearly labeled as an **estimate** with its exact calculation formula shown inline.
5. **Legal, Privacy & Security Guardrails:** Explicit **Not Legal Advice** disclaimer, honest **Privacy & Uploaded Files** notice (files are sent to `/api/audit` and forwarded to Google Gemini API in memory without database storage), per-IP rate limiting (`429`), and redirect-checked SSRF protection on `/api/fetch-terms`.

---

## Reproducible 6-Contract Benchmark (`npm run eval`)

Measured live against **`gemini-3.1-flash-lite`** across **6 fixture contracts (22 labeled traps)** — reproducible anytime via `npm run eval` (saved in [`eval/results.json`](eval/results.json)):

| Metric | Verified Result |
|---|---|
| **Fixture Trap Recall** | **100% (22 / 22)** |
| **Clause Citation Grounding** | **100%** |
| **Mean Deterministic Rules Latency** | **1.33 ms** |
| **Mean End-to-End Live Hybrid Latency** | **2.58 s** (6/6 live Gemini runs) |
| **Automated Unit Tests (`npm test`)** | **21 / 21 PASS** |

| Contract | Category | Fixture Recall | Est. Baseline Exposure | Citation Grounding | Live Latency |
|---|---|---:|---:|---:|---:|
| `student-lease` | Housing & Lease | 5/5 | Est. $16,450 | 100% | 3.45 s |
| `freelance-dev` | Freelance & Tech | 4/4 | Est. $21,675 | 100% | 2.74 s |
| `saas-membership` | Subscriptions | 4/4 | Est. $4,741 | 100% | 2.22 s |
| `internship-offer` | Employment | 3/3 | Est. $6,310 | 100% | 2.95 s |
| `car-rental` | Travel & Consumer | 3/3 | Est. $4,030 | 100% | 1.95 s |
| `creator-sponsorship` | Creator Economy | 3/3 | Est. $18,250 | 100% | 2.19 s |

---

## Quick Start

```bash
# 1. Configure your Gemini API key (Google AI Studio)
cp .env.example .env.local
# Edit .env.local -> GEMINI_API_KEY=your_key_here

# 2. Run automated unit tests (21/21 pass in <1s)
npm test

# 3. Run the live 6-contract benchmark
npm run eval

# 4. Start the local server
npm run dev
# Open http://127.0.0.1:3020

# 5. Build production static bundle -> dist/
npm run build
```

## Disclaimer & License

ClauseGuard is an educational software tool, not legal advice. MIT © 2026 Bill Collins
