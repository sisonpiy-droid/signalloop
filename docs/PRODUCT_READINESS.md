# SignalLoop — Product Readiness Assessment

**Date:** 2026-12-03  
**Release:** Project Ascension V3 (`signalloop@3.0.0`)  
**Overall Verdict:** **Locally Verified / Staging-Ready in Deterministic Mode — NOT Multi-Tenant Production-Ready Until External Infrastructure & Credential Blockers Are Resolved**

## 1. Readiness Scorecard
| Gate | Status | Verified Basis | Blocker / Required Action |
|---|---|---|---|
| TypeScript & Production Build | **PASS** | `npx tsc --noEmit` EXIT 0; `npm run build` (Next.js 15.5.29) EXIT 0 across 24 API routes | None |
| Automated Unit, Core V3 & E2E Tests | **PASS** | `npm test`: **27/27 PASS** (`signalloop.test.mjs` 15, `ascension-v3-core.test.mjs` 8, `signalloop-v3.test.mjs` 4) | None |
| Strict Empty-Workspace Integrity | **PASS** | `MARKET_PRESETS = []`, `COMPANY_STARTER_TEMPLATES = []`, `DEFAULT_WATCHLIST = []`; zero fake org data | None |
| 6-Layer Ethical Retrieval & Diff Engine | **PASS (Layers 1, 2, 4, 5, 6)** | SSRF guard, JSON-LD/OG/table/RSS/API adapters, noise-stripped SHA-256 diff, honest WAF/CAPTCHA reporting | Layer 3 JS rendering optional (`BROWSERLESS_URL` or Playwright); WAF/CAPTCHA intentionally never bypassed |
| Normalized Relational Schema & Strict DB Guard | **CODE PASS / INFRA BLOCKED** | 19 normalized tables (`0002_ascension_v3_normalized.sql`), `pg.Pool` + `node:sqlite`, `ASCENSION_STRICT_DB=1` fail-closed verified | **Blocker (External):** Provision managed PostgreSQL and set `DATABASE_URL` + `ASCENSION_STRICT_DB=1` |
| Durable Control Plane & Background Worker | **CODE PASS / INFRA BLOCKED** | 5 SignalLoop V3 + 6 core executable handlers, 60s leases, checkpoint crash-recovery, approval gates, `scripts/worker.mjs`, `/api/worker/tick` | **Blocker (External):** Requires shared PostgreSQL `DATABASE_URL` and deployed worker/cron (`CRON_SECRET`) for multi-instance durability |
| Google-Only OpenRouter AI Reasoning | **POLICY PASS / KEY BLOCKED** | Strict `google/*` enforcement + `google-vertex`/`google-ai-studio` pinning verified; clean deterministic fallback | **Blocker (External):** Provision a valid funded `OPENROUTER_API_KEY` (current key returned HTTP 401) |
| Security, Multi-Tenancy & Secret Hygiene | **PARTIAL / SECRETS BLOCKED** | `scrypt` + HMAC HttpOnly cookies, anonymous viewer-only guest, restricted rooms, `AES-256-GCM` vault, SSRF/CSRF guards, security headers | **Blocker (External):** Configure persistent `AUTH_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, `CRON_SECRET`; tighten legacy `POST /api/{winloss,experiments,analyze,webhook}` route auth; SSO/SAML not yet implemented |
| Enterprise Integrations (CRM/Messaging/BI/Issue Trackers) | **CONTRACT PASS / CREDS BLOCKED** | All 8 primary connectors (Slack, Teams, Salesforce, HubSpot, Gong, GA4, Linear, Jira) + shared catalog honestly default to `unconnected` | **Blocker (External):** Requires customer API keys/OAuth tokens/webhooks verified via `/api/integrations` |

## 2. What Can Be Demonstrated & Operated Today (Without Fabrication)
- Full local/single-node onboarding (`Company -> Competitors -> Sources -> Live Poll -> Verified Timeline -> Pricing/Feature Matrices -> Battlecards -> Weekly Digest`).
- 100% deterministic 7-node war-gaming analysis, win-loss ingestion (structured, raw notes, CSV) with unsupported-inference rejection, approval-gated strategic experiments, Loop E outcome attribution, and 5-step executable V3 control-plane runs on normalized local `node:sqlite`.
- Honest degraded/blocked state handling for HTTP 401 OpenRouter, unprovisioned PostgreSQL, unconnected integrations, JS-shell pages, and WAF/CAPTCHA walls.

## 3. Mandatory Checklist Before Multi-Tenant Production Launch
1. **Provision PostgreSQL 15+** -> set `DATABASE_URL` and `ASCENSION_STRICT_DB=1`, run `npm run db:migrate`, verify `GET /api/health` returns `databaseStatus.durableProduction === true`.
2. **Set Cryptographic & Scheduler Secrets** -> `AUTH_SECRET` (>=32 chars), `CREDENTIAL_ENCRYPTION_KEY` (>=32 chars), and `CRON_SECRET` (>=32 chars) in deployment environment.
3. **Provision Valid `OPENROUTER_API_KEY`** -> verify live `google/gemini-3.7-flash` and `google/gemini-3.1-pro-preview` responses pass via `/api/test-model`.
4. **Deploy Background Worker / Scheduler** -> run `node --import tsx scripts/worker.mjs --poll=5000` (or scheduled `/api/worker/tick`) alongside `vercel.json` `/api/monitor/tick` cron.
5. **Connect Customer Integrations & Optional Layer 3 Renderer** -> verify connectors in `/api/integrations` and optionally set `BROWSERLESS_URL` for public JS-heavy SPAs.
6. **Complete Remaining Route Auth Hardening** -> add uniform `verifySameOriginRequest` + `assertRole` checks to legacy `POST /api/{winloss,experiments,analyze,webhook}` routes and add edge rate limiting.
