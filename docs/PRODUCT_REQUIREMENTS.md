# SignalLoop — Product Requirements Document (PRD)

**Date:** 2026-12-02

## Functional Requirements & Verification Matrix
| Feature | Business Problem | Impl Status | Backend | Frontend | Integration | Agent Workflow | Test Status | Dependencies | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| Longitudinal SHA-256 Website Snapshot & Dedup Timeline | Detect real pricing/packaging/compliance changes while suppressing cosmetic/timestamp noise | Implemented | POST /api/snapshot | Watchlist & StrategyOpsStudio Snapshot Timeline | SSRF-safe live HTML fetch + org store persistence | Loop F (Monitoring) | Unit + ASC-01/02/05/06 PASS | None | JS-heavy SPA competitor sites behind bot WAFs require headless proxy credentials |
| Win-Loss & Customer Feedback Correlation | Ground strategic responses in real won/lost deals instead of sales anecdotes | Implemented | GET/POST /api/winloss | StrategyOpsStudio (Win-Loss tab) | Structured & raw call-note ingestion -> Evidence + Memory | Loop A + Loop B | Unit + ASC-07/08/09 PASS | None | Direct Gong/Salesforce webhook sync requires customer OAuth credentials |
| Strategic Experiment Tracker & Decision Journal | Close the loop from strategy debate to approved experiment and measured outcome | Implemented | GET/POST/PATCH /api/experiments | StrategyOpsStudio (Experiments tab) | Persisted per org + writes Loop E Outcomes & Memory | Loop C + Loop D + Loop E | Unit + ASC-10/11 PASS | None | External analytics warehouse attribution (Snowflake/GA4) requires customer credentials |
| Multi-Tenant Auth, RBAC, Control Plane & Assistant | Secure org separation, approval-gated strategy runs, and evidence Q&A | Implemented | /api/{auth,org,control-plane,memory,evidence,assistant} | AscensionPlatformDock | HttpOnly HMAC cookies + PostgreSQL schema | Loops A–G | Unit + ASC-12 PASS | Set DATABASE_URL & AUTH_SECRET in prod | SSO/SAML not yet wired |


## Progressive Disclosure UX Requirements (Implemented)
1. **Executive Layer (`executive`):** Verdicts, key risks, discrepancy banners, and high-level impact KPIs.
2. **Operator Layer (`operator`):** Full editing, document intake, comparison matrices, hypothesis/experiment/prevention management, and team collaboration.
3. **Advanced Intelligence Layer (`advanced`):** Agent Control Plane runs, OpenTelemetry spans, 4-layer memory graph search, evidence integrity audits, and unseen evaluation diagnostics.

## Non-Functional Requirements
- **Strict Tenant Isolation:** Every API route resolves `principal.orgId` server-side and filters all reads/writes/searches strictly by `orgId` and `restrictedRoomIds`.
- **Bounded Execution:** Every agentic loop enforces `maxIterations`, `maxElapsedMs`, `maxToolCalls`, and `idempotencyKey` deduplication.
- **Deterministic Math:** Zero reliance on LLMs as sole calculators for financial, unit-economics, or operational KPIs.
- **Graceful Honesty:** Missing credentials or upstream HTTP failures surface transparent notices; live data is never replaced silently with fabricated values.
