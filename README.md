# ClauseGuard — Visual Contract & Fee-Trap X-Ray

> Built for **Syntax Hacks 2026** · **Live App:** [https://clauseguard-rsqy.vercel.app](https://clauseguard-rsqy.vercel.app) · **Auto-Pilot Tour:** [https://clauseguard-rsqy.vercel.app/?tour=1](https://clauseguard-rsqy.vercel.app/?tour=1) · Spot predatory contract traps, simulate hidden dollar costs at 60fps, and generate side-by-side fair redlines & counter-negotiation scripts before you sign.

![ClauseGuard Hero — Lease X-Ray & Word-Level Redline Diffs](docs/01-hero-lease-xray.png)

## Why ClauseGuard Is Not a ChatGPT Wrapper

1. **Multimodal Contract Ingestion:** Test 3 realistic preset contracts in 1 click, paste any custom lease/offer/terms, or **upload a photo/screenshot of a printed contract** (client-side compressed JPEG → Gemini Vision OCR).
2. **Deterministic 12-Rule Statutory & Fee-Trap Engine (`engine/clause-rules.js`):** Runs in **`1.33 ms`** to detect silent auto-renewals, disguised non-refundable deposit fees, compounding late penalties, overbroad IP grabs, unlimited liability, broad non-competes, unilateral price hikes, habitability waivers, and perpetual data-resale licenses.
3. **Live 60fps What-If Dollar Exposure Simulator:** Drag sliders for *Missed Cancellation Window*, *Late Payment Days*, and *Early Exit Months* — or toggle **`Accept Fair Redline`** on individual clauses — to watch **Fairness Score (`0–100`)**, **Hidden Dollar Exposure**, and **Savings** recalculate instantaneously at 60fps.
4. **Inline Word-Level Redline Diffs & Counter-Negotiation Packet:** Every flagged clause includes a crisp LCS word-level diff (red strikethrough / green fair rewrite), a ready-to-send **Counter-Negotiation Email**, predicted **Counterparty Pushback Replies**, and a 1-click downloadable **`.md` Redline Packet**.
5. **1-Click `Auto-Pilot Tour`:** Hands-free guided walkthrough for judges and first-time users (`?tour=1`).

---

## Live 60fps Simulator & Inline Redline Proof

![ClauseGuard 60fps What-If Simulator & Applied Redlines](docs/02-redlines-and-simulator.png)

---

## Reproducible 6-Contract Benchmark (`npm run eval`)

![ClauseGuard Under the Hood & Eval Inspector](docs/03-negotiation-and-eval.png)

Measured live against **`gemini-3.1-flash-lite`** across **6 realistic contracts (22 labeled predatory traps)** — reproducible anytime via `npm run eval` (saved in [`eval/results.json`](eval/results.json)):

| Metric | Verified Live Result |
|---|---|
| **Predatory Trap Recall** | **100% (22 / 22)** |
| **Clause Citation Grounding** | **100%** |
| **Mean Deterministic Rules Latency** | **1.33 ms** |
| **Mean End-to-End Live Hybrid Latency** | **2.58 s** (6/6 live Gemini runs) |
| **Automated Unit Tests (`npm test`)** | **6 / 6 PASS** |

| Contract | Category | Trap Recall | Baseline Exposure | Citation Grounding | Live Latency |
|---|---|---:|---:|---:|---:|
| `student-lease` | Housing & Lease | 5/5 | $16,450 | 100% | 3.45 s |
| `freelance-dev` | Freelance & Tech | 4/4 | $21,675 | 100% | 2.74 s |
| `saas-membership` | Subscriptions | 4/4 | $4,741 | 100% | 2.22 s |
| `internship-offer` | Employment | 3/3 | $6,310 | 100% | 2.95 s |
| `car-rental` | Travel & Consumer | 3/3 | $4,030 | 100% | 1.95 s |
| `creator-sponsorship` | Creator Economy | 3/3 | $18,250 | 100% | 2.19 s |

---

## Quick Start

```bash
# 1. Configure your free Gemini API key (Google AI Studio)
cp .env.example .env.local
# Edit .env.local -> GEMINI_API_KEY=your_key_here

# 2. Run deterministic unit tests (6/6 pass in <1s)
npm test

# 3. Run the live 6-contract benchmark
npm run eval

# 4. Start the local server
npm run dev
# Open http://127.0.0.1:3020

# 5. Build production static bundle -> dist/
npm run build
```

## License

MIT © 2026 Bill Collins
