# SignalLoop — Project Ascension Autonomous B2B AI SaaS

**Live Production Deployment:** https://signalloop-five.vercel.app  
**Repository:** https://github.com/sisonpiy-droid/signalloop  
**Portfolio Priority Allocation:** 15% (Autonomous Competitive Intelligence & Strategic Execution)  
**Last Verified:** 2026-12-02

## Overview
An autonomous competitive intelligence and strategic execution platform that monitors competitor websites via SHA-256 longitudinal snapshots, separates verified strategic moves from marketing noise, correlates market signals with internal win-loss & customer feedback, runs constrained 3-agent CEO debates, and tracks approved competitive experiments through measured outcome attribution.

## Verified Engineering Status (2026-12-02)
- **Unit & Security Test Suite:** 14/14 PASS (test/signalloop.test.mjs)
- **Core Ablation Benchmark (`npm run eval`):** 24+8 (100%) — Naive Diff 73.7% F1 (100% FP noise) -> 2-Agent 100% F1 (0% field reality) -> SignalLoop V3 Full 100% across all 6 metrics
- **Unseen Adversarial Evaluation (`npm run eval:ascension`):** 12/12 (100%) | Avg case latency: 51.69ms
- **Database Migrations (`npm run db:migrate`):** `db/migrations/0001_ascension_core.sql` verified (PostgreSQL 15+ when `DATABASE_URL` is set; atomic durable local JSON-WAL fallback otherwise).
- **API Endpoints Implemented:** 19 server-side App Router endpoints.

## Quickstart
```bash
npm install
npm run db:migrate        # Applies PostgreSQL migrations if DATABASE_URL set
npm test                  # Runs full unit, RBAC, tenant-isolation & domain tests
npm run eval              # Runs reproducible 3-arm ablation benchmark
npm run eval:ascension    # Runs independent unseen adversarial evaluation suite
npm run build             # Production Next.js 15 build
npm run dev               # Local development server on http://localhost:3000
```

## Architecture Snapshot
```mermaid
flowchart LR
  UI["Next.js 15 Workspace + AscensionPlatformDock (Exec / Ops / Adv)"] --> API["App Router API Layer (19 Routes)"]
  API --> Auth["HMAC HttpOnly Auth + RBAC + Restricted Rooms"]
  API --> CP["Agent Control Plane (Bounded Loops A-G, Pause/Approve/DLQ)"]
  API --> Domain["SignalLoop Domain Engines (Deterministic Math + Specialist Agents)"]
  CP --> Mem["4-Layer Org Memory + Hybrid TF-IDF Entity Graph"]
  Domain --> Ev["Evidence & Provenance Ledger (9 Epistemic Classes)"]
  Mem --> Store["Dual-Mode Store: PostgreSQL (DATABASE_URL) / Atomic JSON-WAL"]
  Ev --> Store
```

## Capability Matrix
| Feature | Business Problem | Impl Status | Backend | Frontend | Integration | Agent Workflow | Test Status | Dependencies | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| Longitudinal SHA-256 Website Snapshot & Dedup Timeline | Detect real pricing/packaging/compliance changes while suppressing cosmetic/timestamp noise | Implemented | POST /api/snapshot | Watchlist & StrategyOpsStudio Snapshot Timeline | SSRF-safe live HTML fetch + org store persistence | Loop F (Monitoring) | Unit + ASC-01/02/05/06 PASS | None | JS-heavy SPA competitor sites behind bot WAFs require headless proxy credentials |
| Win-Loss & Customer Feedback Correlation | Ground strategic responses in real won/lost deals instead of sales anecdotes | Implemented | GET/POST /api/winloss | StrategyOpsStudio (Win-Loss tab) | Structured & raw call-note ingestion -> Evidence + Memory | Loop A + Loop B | Unit + ASC-07/08/09 PASS | None | Direct Gong/Salesforce webhook sync requires customer OAuth credentials |
| Strategic Experiment Tracker & Decision Journal | Close the loop from strategy debate to approved experiment and measured outcome | Implemented | GET/POST/PATCH /api/experiments | StrategyOpsStudio (Experiments tab) | Persisted per org + writes Loop E Outcomes & Memory | Loop C + Loop D + Loop E | Unit + ASC-10/11 PASS | None | External analytics warehouse attribution (Snowflake/GA4) requires customer credentials |
| Multi-Tenant Auth, RBAC, Control Plane & Assistant | Secure org separation, approval-gated strategy runs, and evidence Q&A | Implemented | /api/{auth,org,control-plane,memory,evidence,assistant} | AscensionPlatformDock | HttpOnly HMAC cookies + PostgreSQL schema | Loops A–G | Unit + ASC-12 PASS | Set DATABASE_URL & AUTH_SECRET in prod | SSO/SAML not yet wired |


## Documentation Index (`docs/`)
See [`docs/PRODUCT_VISION.md`](docs/PRODUCT_VISION.md), [`docs/COMPETITIVE_RESEARCH.md`](docs/COMPETITIVE_RESEARCH.md), [`docs/CURRENT_STATE_AUDIT.md`](docs/CURRENT_STATE_AUDIT.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/AGENT_ARCHITECTURE.md`](docs/AGENT_ARCHITECTURE.md), [`docs/AGENTIC_LOOPS.md`](docs/AGENTIC_LOOPS.md), [`docs/MEMORY_ARCHITECTURE.md`](docs/MEMORY_ARCHITECTURE.md), [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/EVALUATION_REPORT.md`](docs/EVALUATION_REPORT.md), and [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md).
