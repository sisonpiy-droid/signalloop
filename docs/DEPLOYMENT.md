# SignalLoop — Deployment & Operations Guide

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`, Next.js 15.5.29)  
**Production Reference URL:** `https://signalloop-five.vercel.app` (requires provisioned PostgreSQL + secrets for durable production operation)

## 1. Environment Variables
| Variable | Requirement | Purpose |
|---|---|---|
| `DATABASE_URL` | **Required for Production** | PostgreSQL 15+ connection string (`pg.Pool`, schema `0002_ascension_v3_normalized`). Without it, `databaseStatus.durableProduction` is `false` (ephemeral SQLite in serverless). |
| `ASCENSION_STRICT_DB` | **Recommended (`1`) in Prod** | Fails closed (`DATABASE_NOT_CONFIGURED`) if `DATABASE_URL` is missing, preventing accidental ephemeral SQLite writes in production. |
| `AUTH_SECRET` | **Required for Production** | >=32-char HMAC-SHA256 signing secret for `HttpOnly` session cookies (`ascension_sid_signalloop`). |
| `CREDENTIAL_ENCRYPTION_KEY` | **Required for Production** | >=32-char key material for `AES-256-GCM` integration vault encryption (`CREDENTIAL_ENCRYPTION_KEY_V2` supported for rotation). |
| `CRON_SECRET` | **Required for Cron/Workers** | Bearer secret authenticating scheduled calls to `/api/monitor/tick`, `/api/worker/tick`, and `/api/competitors/poll`. |
| `OPENROUTER_API_KEY` | **Required for Live Gemini** | Funded OpenRouter API key for Google-only Gemini routing (`google/gemini-3.7-flash`, `google/gemini-3.1-pro-preview`, `google/gemini-3.5-flash-lite` pinned to `google-vertex` & `google-ai-studio`). App degrades cleanly to local deterministic mode if unset or 401. |
| `BROWSERLESS_URL` / `BROWSERLESS_TOKEN` | Optional | Enables Layer 3 headless rendering for public JS-heavy SPA pages (never used to bypass WAF/CAPTCHA/auth). |
| `SIGNALLOOP_ENABLE_PLAYWRIGHT` | Optional (`1`) | Enables optional local Playwright Layer 3 renderer when `playwright` is installed in the runtime. |
| `GITHUB_TOKEN` | Optional | Raises GitHub Releases API rate limits in Layer 4 retrieval (`layeredFetch.ts`). |
| `ASCENSION_DATA_DIR` | Local Dev / Test Only | Overrides local normalized SQLite directory (default `.ascension-data/`). |

## 2. Build, Migration & Verification Commands
```bash
npm ci
npx tsc --noEmit          # TypeScript verification (verified: EXIT 0)
npm test                  # 3 suites, 27/27 tests (signalloop, ascension-v3-core, signalloop-v3)
npm run db:migrate        # Applies db/migrations/0002_ascension_v3_normalized.sql when DATABASE_URL is set
npm run build             # Next.js 15 production build (verified: EXIT 0, 24 API routes)
npm start                 # Production Next.js server
```

## 3. Background Worker & Scheduled Monitoring
- **Vercel Cron (`vercel.json`):** Configured for daily `0 6 * * *` -> `GET /api/monitor/tick` (requires `CRON_SECRET` configured in Vercel environment variables so `Authorization: Bearer <CRON_SECRET>` executes due monitor polls).
- **Standalone Durable Worker (`scripts/worker.mjs`):**
  ```bash
  node --import tsx scripts/worker.mjs --once       # Process up to 5 queued/expired-lease runs and exit
  node --import tsx scripts/worker.mjs --poll=5000  # Long-running daemon polling every 5s
  ```
- **HTTP Worker Tick:** `POST /api/worker/tick` (authenticated `analyst`+ or `CRON_SECRET` bearer) or `GET /api/worker/tick` (`CRON_SECRET` bearer only).

## 4. Health Verification Checklist
Query `GET /api/health` and confirm HTTP 200 with:
- `schemaVersion: "0002_ascension_v3_normalized"`
- `databaseStatus.engine: "postgresql"` and `databaseStatus.durableProduction: true` (once `DATABASE_URL` is provisioned)
- `authSecretConfigured: true` and `encryptionKeyConfigured: true`
- `openRouterConfigured: true` (and verify live response via `POST /api/test-model` once a valid funded `OPENROUTER_API_KEY` is set)
- `registeredV3Handlers`: all 5 handlers (`sl.observe_source`, `sl.diff_and_classify`, `sl.investigate_implications`, `sl.update_battlecard`, `sl.record_experiment_outcome`)
- `browserRenderAdapter.ethicalPolicy: "no_captcha_paywall_or_auth_bypass"`

