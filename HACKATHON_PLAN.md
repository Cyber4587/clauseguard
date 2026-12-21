# ClauseGuard — Hackathon Blueprint (Syntax Hacks 2026)

## 1. One-Liner Pitch
**ClauseGuard** helps students, renters, and freelancers spot predatory contract traps before signing by pairing **multimodal AI clause extraction** with a **deterministic financial-exposure engine**, a live **60fps What-If fee simulator**, and 1-click side-by-side **redline diffs** — in under 6 seconds.

## 2. Anti-Wrapper Moats
1. **Multimodal Input**: Paste text, pick 1 of 3 realistic contracts, or upload a real photo/screenshot of a printed contract (client-side compressed JPEG → Gemini vision).
2. **Interactive X-Ray Document**: Clauses render as an interactive editorial document with inline crimson/amber highlights; clicking any risk card scrolls directly to the exact clause `[C#]`.
3. **Deterministic Statutory & Dollar-Exposure Engine**: 14 pure-JS legal trap detectors + exact financial exposure math recalculated at 60fps as the user drags live What-If sliders (*Missed Renewal Notice*, *Late Payment Days*, *Early Termination Months*).
4. **Side-by-Side Redline Diff & Negotiation Packet**: Toggle any fair redline rewrite to see your Fairness Score jump live and your Dollar Exposure drop in real time, then export a clean `.md` Redline Packet + copy-ready Negotiation Email.

## 3. 90-Second Golden Demo Path
1. Open `ClauseGuard` → *Student Apartment Lease* loads with 5 hidden predatory traps lit up on warm editorial paper (`Fairness 26/100 · $4,250 Hidden Exposure`).
2. Drag the **What-If Exposure Sliders** (*Missed 60-Day Notice*, *Late Rent Days*) and watch the hidden dollar total surge live at 60fps.
3. Click **`Accept Redline`** on 3 traps → watch **Fairness Score** jump from `26 → 88` and **Savings** climb live while the red/green word diff updates.
4. Click **Negotiation Email** to copy a polite, firm counter-proposal, or upload a real photo / paste custom terms, then open **Under the Hood & Eval** to verify the live 6-contract benchmark (`npm run eval`).
