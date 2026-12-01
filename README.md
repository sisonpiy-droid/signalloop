# SignalLoop V2 — 7-Node Multi-Agent War-Gaming & Competitor Intelligence Engine

**SignalLoop V2** turns raw competitor changes into compound threat synthesis, 3-agent adversarial war-games, live 90-day financial scenario modeling, and 4 board-ready execution artifacts in milliseconds.

### 7-Node Strategic Intelligence Pipeline (`src/lib/agent/`)

1. **Node 1 — Watcher & Diff Agent (`diff.ts`):** Ingests structured snapshots (pricing, packaging, changelogs, reviews, hiring) + optional live URL HTTP fetches, extracting exact quantitative `%` deltas and change classifications (`added`, `removed`, `modified`, `spike`).
2. **Node 2 — Signal-vs-Noise Filter & Feature Attribution (`filter.ts`):** Scores every diff with transparent **4-Factor Feature Attribution** — **Revenue Impact (32%)**, **Moat Threat (26%)**, **Execution Velocity (22%)**, and **Evidence Strength (20%)** plus cosmetic/PR noise penalties — clearly explaining *why* each item is Signal vs Noise.
3. **Node 3 — Cross-Signal Pattern Correlator (`correlator.ts`):** Synthesizes multi-channel compound strategic patterns across competitors and channels (e.g., Pricing Hike + Enterprise Hiring + SOC2 Changelog → **"Coordinated Upmarket Pivot Detected"**) with supporting signal IDs and Threat Score (`0–100`).
4. **Nodes 4–5 — 3-Agent Adversarial Strategy War-Game (2 Rounds, `debate.ts` + `llm.ts`):**
   - **Aggressive Growth Agent ("Offense")** — switcher campaigns, counter-positioning, rapid capture.
   - **Margin & Moat Agent ("Defense")** — CAC/LTV discipline, engineering caps, gross margin protection.
   - **Customer Voice / Win-Loss Agent ("Field Reality")** — injects buyer switching-cost, procurement/security friction, migration risk, and renewal churn reality challenging **BOTH** Offense and Defense.
   - Round 2 forces explicit quantified cross-rebuttals across all 3 agents.
5. **Node 6 — Chief-of-Staff Judge, Deepening Loop & 90-Day Simulator (`debate.ts` + `simulator.ts`):** Enforces company constraints (`Stage`, `Priority`, `Runway`, `Team Size`), auto-triggers a **Deepening Verification Loop** when initial confidence `< 80%`, and computes a live **3-Scenario 90-Day Impact Simulation** (`Aggressive Counter` vs `Balanced Precision` vs `Hold & Defend`: ARR Impact %, CAC Delta %, Eng Weeks, Win-Rate Shift, Payback, Risk Score).
6. **Node 7 — Execution Packager (`packager.ts`):** Compiles **4 Board-Ready Artifacts**:
   - **Executive Slack Brief** (1-click copyable Markdown)
   - **Interactive Sales Battlecards** (Objection, Counter, Verified Proof Point + **Trap-Setting Discovery Questions**)
   - **RICE-Scored 14-Day Experiment Backlog** (sorted by RICE score, exportable **Jira/Linear JSON**)
   - **Founder Board Memo** (1-click copyable executive Markdown with 90-day scenario sensitivity table)

Plus **per-node execution telemetry** (latency ms, token estimates, estimated LLM cost, confidence progression) surfaced via an interactive **7-Node Live Animated DAG & Telemetry Waterfall** and an **Executive Summary vs Deep Telemetry** view toggle.

---

## Effortless Interactive UX

- **1-Click Market Preset Bar** (4 startup sectors: Indian Quick-Commerce, B2B DevTools & AI SaaS, Indian Fintech Payments, AI Voice Infrastructure).
- **Executive Verdict Hero Card** with Detected Compound Pattern badge, SVG Radial Confidence Gauge, and a crisp **3-Column 90-Day Scenario Comparison Strip**.
- **Live Interactive What-If Constraint Bar:** Dragging Runway (`3–36m`) or flipping Stage/Priority immediately re-runs `/api/analyze` and visibly shifts the Judge's stance, confidence, and 90-day scenario projections in real time.
- **Collapsible Custom Signals & Live URL Drawer:** Keeps the default War Room ultra-clean while letting you inject custom diffs, test a 1-click **Upmarket Pivot Trio** or **Low-Conf Rumor**, or attach live URLs.
- **Dual-Mode Engine (Zero-Config + BYOK):** Runs out of the box in deterministic V2 mode (`~5ms` mean latency, zero DB), or upgrades to live Gemini / OpenAI synthesis via `.env.local` or the UI **BYOK** modal with automatic fallback.

---

## Verified V2 Benchmark Results (`npm run eval`)

Full report: [`docs/EVALUATION_REPORT.md`](./docs/EVALUATION_REPORT.md) | JSON output: [`src/data/eval-results.json`](./src/data/eval-results.json)

| Metric | Score |
| :--- | :---: |
| Signal-vs-Noise Precision / Recall / F1 (24-case dataset) | **100% / 100% / 100%** |
| 3-Agent Debate Convergence Rate (8 war-game scenarios) | **100%** |
| Field Reality Integration Rate (Challenges Both Sides) | **100%** |
| Cross-Signal Compound Pattern Correlation | **100%** |
| 90-Day Scenario Monotonicity Compliance | **100%** |
| Constraint Compliance Rate (Runway/Stage/KPI) | **100%** |
| Deepening Loop Trigger Accuracy (`conf < 80%`) | **100%** |
| 4-Artifact & 7-Node Completeness | **100%** |
| Mean Pipeline Latency (Deterministic V2) | **~5.1ms** |

---

## Quick Start

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # Run V2 unit & 7-node pipeline tests (node --test)
npm run eval     # Run 24-signal + 8-wargame benchmark & regenerate eval report
npm run build    # Production Next.js build
```

### API Endpoints

- `GET /api/health` — Service version (`2.0.0`), 7-node / 3-agent metadata, preset count, and active mode.
- `POST /api/analyze` — Executes the full 7-node V2 war-gaming pipeline and returns diffs, 4-factor attributions, compound patterns, 3-agent 2-round debate, Judge verdict, 90-day scenarios, 4 artifacts, and per-node telemetry.

### Architecture Diagram

Open [`docs/architecture.html`](./docs/architecture.html) directly in any browser or view the **Architecture** tab inside the app.
