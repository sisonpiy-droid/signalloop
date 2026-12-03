# SignalLoop — Product Requirements Document (PRD)

**Date:** 2026-12-03  
**Release:** Project Ascension V3 (`signalloop@3.0.0`)  
**Policy Baseline:** Strict Empty-Workspace Integrity, Evidence-Backed Competitive Intelligence, Ethical Retrieval Only

## 1. Product Purpose & Core Workflow
SignalLoop is a multi-tenant B2B competitive intelligence and strategic execution platform. New workspaces ship strictly empty (`MARKET_PRESETS = []`, `COMPANY_STARTER_TEMPLATES = []`, `DEFAULT_WATCHLIST = []`) and follow a verified lifecycle:

1. **Company Profile Setup:** Capture own company stage, runway, team size, primary KPI, positioning, pricing summary, and capabilities (`/api/competitors` `action=save_company`).
2. **Competitor & Source Onboarding:** Register direct/adjacent/emerging rivals and monitored public sources across 9 source taxonomies (`pricing`, `changelog`, `website`, `docs`, `jobs`, `reviews`, `press`, `github_releases`, `rss_feed`).
3. **6-Layer Ethical Retrieval & Semantic Diffing:** Poll public sources with SSRF protection, structured metadata extraction, optional browser rendering, authorised public API/feed adapters, noise-stripped SHA-256 diffing, and honest WAF/CAPTCHA/paywall reporting (`/api/competitors/poll`).
4. **Win-Loss & Causation Grounding:** Ingest structured deal records, raw call notes, or CSV exports (`/api/winloss`); separate correlation from causation and reject reactive strategy inferences backed by thin or contradicting deal evidence.
5. **Constrained 3-Agent War-Gaming & Battlecards:** Correlate multi-channel rival signals, run runway/priority-constrained Offense vs. Defense vs. Field Reality debates (`/api/analyze`), and maintain evidence-cited sales battlecards and weekly digests (`/api/battlecards`).
6. **Approval-Gated Experiments & Outcome Attribution:** Track strategic counter-experiments (`proposed -> approved -> running -> evaluated | stopped`), require `partner`/`admin` approval before commitment, and close Loop E with strict separation of `measured`, `user_reported`, `estimated`, and `hypothetical` outcomes (`/api/experiments`, `/api/outcomes`).

## 2. Functional Requirements & Verification Matrix
| Capability | Implementation Files | API Routes | Verification Status | Blockers / Dependencies |
|---|---|---|---|---|
| Strict Empty-Workspace Onboarding & Competitor Registry | `src/lib/agent/presets.ts`, `src/lib/agent/competitiveIntel.ts`, `src/components/CommandCentreView.tsx` | `GET/POST /api/competitors` | Verified (`test/signalloop-v3.test.mjs`, `test/ascension-v3-core.test.mjs`) | None |
| 6-Layer Ethical Retrieval & Noise-Stripped SHA-256 Diffing | `src/lib/agent/layeredFetch.ts`, `src/lib/platform/ssrf.ts`, `src/lib/agent/snapshot.ts` | `POST /api/competitors/poll`, `POST /api/snapshot` | Verified (`test/signalloop-v3.test.mjs`, `test/signalloop.test.mjs`) | Layer 3 JS rendering needs `BROWSERLESS_URL` or `SIGNALLOOP_ENABLE_PLAYWRIGHT=1`; WAF/CAPTCHA reported honestly, never bypassed |
| Evidence-Backed Battlecards, Matrices & Weekly Digests | `src/lib/agent/competitiveIntel.ts`, `src/components/CommandCentreView.tsx` | `GET/POST /api/battlecards` | Verified (`test/signalloop-v3.test.mjs`) | Optional live Gemini polish blocked by `OPENROUTER_API_KEY` HTTP 401; deterministic synthesis works 100% locally |
| 7-Node Competitive Strategy & 3-Agent Debate Engine | `src/lib/agent/engine.ts`, `diff.ts`, `filter.ts`, `correlator.ts`, `debate.ts`, `simulator.ts`, `packager.ts` | `POST /api/analyze` | Verified (`test/signalloop.test.mjs`, `src/data/eval-results.json`) | Live Gemini debate enrichment blocked by `OPENROUTER_API_KEY` HTTP 401; deterministic engine works locally |
| Win-Loss Ingestion (Structured/Notes/CSV) & Causation Audit | `src/lib/agent/winLossEngine.ts`, `src/components/StrategyOpsStudio.tsx` | `GET/POST /api/winloss` | Verified (`test/signalloop.test.mjs`, `test/signalloop-v3.test.mjs`) | Live CRM/Gong pull requires customer credentials in Integration Vault |
| Strategic Experiments, Decision Journal & Loop E Outcomes | `src/lib/agent/experiments.ts`, `src/lib/platform/outcomes.ts` | `GET/POST/PATCH /api/experiments`, `GET/POST /api/outcomes` | Verified (`test/signalloop.test.mjs`, `test/signalloop-v3.test.mjs`) | External analytics attribution (GA4) requires OAuth credentials |
| Executable Control Plane, Durable Worker & 5 V3 Handlers | `src/lib/platform/controlPlane.ts`, `src/lib/agent/v3Handlers.ts`, `scripts/worker.mjs` | `/api/control-plane/runs*`, `/api/worker/tick` | Verified (`test/ascension-v3-core.test.mjs`, `test/signalloop-v3.test.mjs`) | Production multi-instance worker durability requires provisioned PostgreSQL `DATABASE_URL` |
| Multi-Tenant Auth, RBAC, Restricted Rooms & Encrypted Vault | `src/lib/platform/auth.ts`, `crypto.ts`, `integrations.ts`, `src/lib/agent/ciIntegrations.ts` | `/api/auth/*`, `/api/org`, `/api/integrations` | Verified (`test/ascension-v3-core.test.mjs`, `test/signalloop.test.mjs`) | Requires `DATABASE_URL`, `AUTH_SECRET`, `CREDENTIAL_ENCRYPTION_KEY` in production; SSO/SAML not implemented |

## 3. Progressive Disclosure UX Requirements
- **Executive Layer (`executive`):** Headline verdicts, threat scores, source health alerts, battlecard readiness, and measured vs. estimated impact summaries (`CommandCentreView.tsx`, `ExecutiveVerdictHero.tsx`, `BusinessImpactCard.tsx`).
- **Operator Layer (`operator`):** Company/competitor onboarding, source monitoring triggers, pricing/feature matrices, battlecard generation, win-loss intake, experiment tracking, and encrypted integration configuration (`StrategyOpsStudio.tsx`, `IntegrationsView.tsx`).
- **Advanced Layer (`advanced`):** Control Plane run/step traces, 4-layer memory graph search, Evidence Integrity Auditor, and ablation/evaluation diagnostics (`AscensionPlatformDock.tsx`, `AgentDagWaterfall.tsx`, `EvalsPanel.tsx`).

## 4. Non-Functional Requirements
- **Strict Tenant Isolation:** Every query and mutation scopes strictly to server-resolved `principal.orgId` and `principal.restrictedRoomIds`. Unauthenticated visitors resolve strictly as `anonymous-guest` (`role: "viewer"`, zero restricted rooms).
- **Normalized Relational Durability:** 19 normalized application tables (`0002_ascension_v3_normalized.sql`) with zero single-row app-blob persistence; fail-closed `ASCENSION_STRICT_DB=1` mode enforced.
- **Zero Fabricated Telemetry or Data:** Missing LLM keys/401 errors report `null` tokens/cost and deterministic execution; zero evidence reports `0%` coverage; unconnected integrations always display `unconnected`.
- **Ethical Retrieval:** Strict SSRF prevention and zero CAPTCHA, WAF, authentication, or paywall circumvention.
