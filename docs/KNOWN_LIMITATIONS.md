# SignalLoop — Known Limitations & Honest Blockers

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. Active External Blockers (Not Resolved in Current Environment)
1. **Live OpenRouter Google Gemini Unavailable (`OPENROUTER_API_KEY` -> HTTP 401):**
   - Strict Google-only OpenRouter routing (`google/*` pinned to `google-vertex` & `google-ai-studio`, `allow_fallbacks: false`) is implemented and unit-tested, but the tested `OPENROUTER_API_KEY` returned HTTP 401 on OpenRouter.
   - Until a valid, funded `OPENROUTER_API_KEY` is configured, narrative synthesis for battlecards, weekly digests, war-room debates, and control-plane synthesis runs in validated `deterministic_local` mode with `tokensInput: null`, `tokensOutput: null`, `costUsd: null`.
2. **PostgreSQL Production Database Not Yet Provisioned (`DATABASE_URL` unset):**
   - The normalized 19-table PostgreSQL schema (`db/migrations/0002_ascension_v3_normalized.sql`), `pg.Pool` adapter, and fail-closed `ASCENSION_STRICT_DB=1` guard are implemented and verified, but no managed PostgreSQL `DATABASE_URL` is provisioned yet.
   - Current runtime uses normalized local `node:sqlite` (`durableProduction: false`). On Vercel serverless without `DATABASE_URL`, `/tmp/ascension-v3/signalloop.v3.sqlite` is ephemeral across cold starts and concurrent instances.
3. **External Integrations & Optional Layer 3 Headless Rendering Unconfigured:**
   - All 8 primary SignalLoop connectors (Slack, Microsoft Teams, Salesforce, HubSpot, Gong, Google Analytics 4, Linear, Jira) and shared Ascension connectors default honestly to `unconnected` until live customer credentials pass verification in `/api/integrations`.
   - Optional Layer 3 JS rendering (`BROWSERLESS_URL` / `BROWSERLESS_TOKEN` or `SIGNALLOOP_ENABLE_PLAYWRIGHT=1`) defaults to `adapter: "unavailable"`. Public client-side-only SPAs without static HTML/JSON-LD/RSS return `degraded_js_shell`.

## 2. Intentional Ethical & Product Boundaries
- **No WAF, CAPTCHA, Paywall, or Auth Bypass:** Sources protected by Cloudflare/Akamai/Imperva/DataDome WAFs, reCAPTCHA/hCaptcha/Turnstile, login walls, or paywalls are halted immediately and reported honestly as `blocked_waf`, `blocked_captcha`, or `blocked_auth_or_paywall` (`ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false }`). Users should switch to official APIs, RSS feeds, or manual intel ingestion.
- **No Fabricated Demo/Seed Data in Customer Workspaces:** `MARKET_PRESETS = []`, `COMPANY_STARTER_TEMPLATES = []`, and `DEFAULT_WATCHLIST = []`. New organisations start empty until users configure real companies, competitors, and sources.

## 3. Known Code & Operational Limitations
- **Route Auth Alignment on Legacy Endpoints:** `POST /api/winloss`, `POST /api/experiments`, `POST /api/analyze`, and `POST /api/webhook` do not yet enforce `verifySameOriginRequest` + `assertRole` uniformly at the HTTP boundary (unlike the V3 `/api/competitors*`, `/api/battlecards`, `/api/control-plane/runs*`, `/api/integrations`, `/api/monitor/tick`, `/api/worker/tick` routes), though experiment approval checks `partner`/`admin` in `experiments.ts` and `/api/webhook` enforces SSRF checks.
- **In-Process Gateway Cache:** `modelGateway.ts` caches responses in process memory rather than a distributed Redis cache.
- **Enterprise Auth & Compliance Gaps:** SSO/SAML/OIDC, MFA, distributed API rate limiting, and live multi-instance PostgreSQL load testing are not yet implemented.
- **Cron Cadence:** `vercel.json` schedules `/api/monitor/tick` daily (`0 6 * * *`); sub-daily polling requires external cron invocation or running `scripts/worker.mjs --poll=<ms>`.

