# SignalLoop — Multi-Agent Competitor Intelligence & Strategy Debate Workflow

**SignalLoop** turns raw competitor changes into board-ready strategic decisions and shippable founder artifacts in seconds. Instead of flooding Slack with noisy changelog alerts, SignalLoop runs a 4-stage multi-agent pipeline:

1. **Watcher & Diff Agent (`src/lib/agent/diff.ts`)** — Ingests structured competitor snapshots (pricing tiers, product changelogs, G2/App Store reviews, job postings) plus optional live URL HTTP fetches, extracting exact quantitative `%` deltas and change classifications (`added`, `removed`, `modified`, `spike`).
2. **Signal-vs-Noise Filter Agent (`src/lib/agent/filter.ts`)** — Scores every diff on **Materiality (0–100)**, **Urgency (High/Med/Low)**, and **Evidence Confidence**, stripping cosmetic PR/marketing noise (blog redesigns, favicon tweaks, award badges) and surfacing only material strategic moves.
3. **Multi-Agent Strategy Debate Loop (`src/lib/agent/debate.ts` + `src/lib/agent/llm.ts`)** —
   - **Round 1:** *Aggressive Growth Agent ("Offense")* vs *Margin & Moat Agent ("Defense")*.
   - **Round 2 Rebuttal:** Each agent explicitly responds to the opponent's strongest Round 1 objection with quantified trade-offs.
   - **Chief-of-Staff Judge:** Evaluates both sides against company constraints (`Stage`, `Priority`, `Runway`, `Team Size`, `Primary KPI`), triggers a **Deepening Verification Loop** if initial confidence `< 80%`, and issues the final verdict.
4. **Execution Packager Agent (`src/lib/agent/packager.ts`)** — Generates 3 founder-ready artifacts:
   - **Executive Slack Brief** (copyable Markdown)
   - **Sales Battlecards** (Objection → Counter → Verified Proof Point)
   - **Prioritized 14-Day Experiment Tickets** (Lane, Effort, Impact, Owner, 14-day KPI)

---

## Dual-Mode Engine (Zero-Config + BYOK)

- **Hybrid Deterministic Engine (Default):** Runs out of the box with zero external database and zero API keys required (`< 5ms` median latency), executing real diff parsing, signal classification, 2-round structured debates, deepening checks, and artifact compilation dynamically for all 4 presets and custom user inputs.
- **Live LLM Mode (Optional):** Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.local` **or** enter a key in the UI **BYOK** modal. Automatically falls back to the Hybrid Deterministic Engine on HTTP 401/429/500, timeout, or schema validation failure.

---

## Startup Market Presets Included

1. **Indian Quick-Commerce:** Blinkit vs Zepto vs Swiggy Instamart
2. **B2B DevTools & AI SaaS:** Linear vs Jira vs Plane
3. **Indian Fintech Payments:** Razorpay vs Cashfree vs PhonePe PG
4. **AI Voice Infrastructure:** ElevenLabs vs Cartesia vs Bolna

Plus a **Custom Signal Injector**, **Live URL Snapshot Differ**, and live **Company Constraint Controls** (`Seed / Series A / Growth`, `Growth / Balanced / Margin`, Runway slider).

---

## Verified Benchmark Results (`npm run eval`)

Full report: [`docs/EVALUATION_REPORT.md`](./docs/EVALUATION_REPORT.md) | JSON output: [`src/data/eval-results.json`](./src/data/eval-results.json)

| Metric | Score |
| :--- | :---: |
| Signal-vs-Noise Precision (20-case dataset) | **100%** |
| Signal-vs-Noise Recall (20-case dataset) | **100%** |
| Signal-vs-Noise F1 Score | **100%** |
| 2-Round Debate Convergence Rate (6 scenarios) | **100%** |
| Constraint Compliance Rate (Runway/Stage/KPI) | **100%** |
| Deepening Loop Trigger Accuracy (`conf < 80%`) | **100%** |
| Mean Pipeline Latency (Deterministic Mode) | **< 2ms** |

---

## Quick Start

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # Run unit & pipeline tests (node --test)
npm run eval     # Run 20-case benchmark & regenerate eval report
npm run build    # Production Next.js build
```

### API Endpoints

- `GET /api/health` — Service status, preset count, and active default mode.
- `POST /api/analyze` — Runs the full 4-agent pipeline and returns structured diffs, scored signals, 2-round debate transcript, judge verdict, and founder artifacts.

### Architecture Diagram

Open [`docs/architecture.html`](./docs/architecture.html) directly in any browser or view the **Architecture** tab in the app.
