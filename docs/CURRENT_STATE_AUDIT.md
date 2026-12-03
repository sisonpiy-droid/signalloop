# SignalLoop — Current State Audit & Honest Gap Classification

**Audit Date:** 2026-12-03  
**Version Audited:** Project Ascension V3 (`signalloop@3.0.0`)  
**Verification Basis:** Direct source inspection, `npx tsc --noEmit` (EXIT 0), `npm test` (27/27 PASS across 3 test suites), and `npm run build` (Next.js 15.5.29, EXIT 0, 24 API routes).

## 1. Component-by-Component Status Audit
| Subsystem | Classification | Verified Evidence on Disk | Honest Remaining Gap / Blocker |
|---|---|---|---|
| TypeScript & Production Build | **Verified** | `npx tsc --noEmit` EXIT 0; `npm run build` EXIT 0 (24 API routes + `/` page) | None |
| Automated Test Suite | **Verified** | `npm test`: **27/27 PASS** (`test/signalloop.test.mjs` 15, `test/ascension-v3-core.test.mjs` 8, `test/signalloop-v3.test.mjs` 4) | E2E live network tests use local loopback fixture server (with explicit `ASCENSION_TEST_LOOPBACK=1` guard) |
| Normalized Relational Schema & DB Adapter | **Implemented & Locally Verified; Prod DB Blocked** | `db/migrations/0002_ascension_v3_normalized.sql` (19 app tables + migrations table); `src/lib/platform/db.ts` (`pg.Pool` + `node:sqlite` + `ASCENSION_STRICT_DB=1` verified) | **External Blocker:** No provisioned PostgreSQL `DATABASE_URL` yet; currently running on local normalized `node:sqlite` |
| Strict Empty-Workspace Policy | **Verified** | `MARKET_PRESETS = []`, `COMPANY_STARTER_TEMPLATES = []`, `DEFAULT_WATCHLIST = []`; newly registered orgs contain zero fake records | None |
| 6-Layer Ethical Retrieval & Semantic Diff | **Verified (Layers 1, 2, 4, 5, 6); Layer 3 Optional** | `src/lib/agent/layeredFetch.ts` tested across v1 -> noise -> v2, RSS, SSRF block, `blocked_waf`, `blocked_captcha`, `degraded_js_shell` | **External Blocker:** Headless Layer 3 defaults to `unavailable` until `BROWSERLESS_URL` or `SIGNALLOOP_ENABLE_PLAYWRIGHT=1` is configured; WAF/CAPTCHA never bypassed |
| Competitive Intelligence & Battlecards | **Verified Locally** | `src/lib/agent/competitiveIntel.ts`, `/api/competitors`, `/api/competitors/poll`, `/api/battlecards` | Live Gemini narrative polish blocked by `OPENROUTER_API_KEY` HTTP 401; deterministic synthesis works 100% locally |
| Executable Control Plane & Durable Worker | **Verified Locally** | `src/lib/platform/controlPlane.ts` (6 core handlers), `src/lib/agent/v3Handlers.ts` (5 SignalLoop handlers), `scripts/worker.mjs`, `/api/worker/tick` (leases, checkpoints, crash recovery, DLQ, zero fake telemetry) | Multi-instance background worker requires provisioned PostgreSQL `DATABASE_URL` and deployed worker/cron scheduler |
| Google-Only OpenRouter AI Gateway | **Policy Verified; Live Key Blocked** | `src/lib/platform/openrouter.ts`, `modelGateway.ts` enforce `google/*` prefix + `only: ["google-vertex", "google-ai-studio"]`, `allow_fallbacks: false` | **External Blocker:** Provided `OPENROUTER_API_KEY` returned HTTP 401 on OpenRouter; live Gemini calls fail over cleanly to deterministic engine |
| Multi-Tenant Auth, RBAC, Crypto & SSRF | **Verified** | `scrypt` + `timingSafeEqual`, HMAC HttpOnly cookies, anonymous viewer-only guest, `AES-256-GCM` vault, webhook HMAC, SSRF DNS/IP guard, same-origin CSRF checks | Production requires persistent `AUTH_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, `CRON_SECRET`; SSO/SAML not implemented |
| External Enterprise Integrations | **Contract & Vault Verified; Credentials Blocked** | `src/lib/agent/ciIntegrations.ts`, `src/lib/platform/integrations.ts`, `/api/integrations` — all 8 primary CI connectors + shared catalog default to `unconnected` | **External Blocker:** Slack, Teams, Salesforce, HubSpot, Gong, GA4, Linear, Jira require live customer tokens/OAuth/webhooks |

## 2. Explicit Separation: Verified Today vs. Blocked Externally
- **Verified Today (Code & Local Runtime Complete):** Normalized 19-table schema, empty-workspace enforcement, 6-layer ethical retrieval & SHA-256 semantic diffing, 7-node deterministic war-gaming engine, win-loss causation engine (with CSV ingest), battlecards & weekly digests, strategic experiments & Loop E outcome attribution, executable 5-step SignalLoop V3 control-plane loop with approval gates & checkpoint recovery, encrypted integration vault, and 27/27 automated tests.
- **Externally Blocked (Not Production-Ready Until Resolved):**
  1. Valid funded `OPENROUTER_API_KEY` (current key returned HTTP 401).
  2. Provisioned PostgreSQL `DATABASE_URL` plus production secrets (`AUTH_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, `CRON_SECRET`).
  3. Customer credentials for external integrations (Slack, Teams, Salesforce, HubSpot, Gong, GA4, Linear, Jira) and optional `BROWSERLESS_URL` / Playwright runtime for JS-only public SPAs.

## 3. Code-Level Security & Hardening Observations
- `POST /api/competitors`, `POST /api/competitors/poll`, `POST /api/battlecards`, `POST /api/integrations`, `POST /api/control-plane/runs`, `POST /api/monitor/tick`, and `POST /api/worker/tick` enforce `verifySameOriginRequest` and explicit RBAC (`analyst` or `partner`).
- Legacy routes `POST /api/winloss`, `POST /api/experiments`, `POST /api/analyze`, and `POST /api/webhook` resolve `principal` (or SSRF checks) without uniform `assertRole` / `verifySameOriginRequest` guards across every action (though experiment approval enforces `partner`/`admin` inside `experiments.ts`); aligning these routes is tracked in `SECURITY.md` and `KNOWN_LIMITATIONS.md`.
