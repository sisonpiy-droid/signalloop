# SignalLoop — Integrations, Retrieval Adapters & Credential Matrix

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)  
**Implementation:** `src/lib/agent/ciIntegrations.ts`, `src/lib/platform/integrations.ts`, `src/lib/agent/layeredFetch.ts`, `src/app/api/integrations/route.ts`, `src/app/api/webhook/route.ts`

## 1. Honest Integration Vault Policy
Every external connector is stored per-organisation in the `integrations` table with `AES-256-GCM` encrypted credentials (`src/lib/platform/crypto.ts`) and **defaults strictly to `status: "unconnected"`** (verified by `test/signalloop-v3.test.mjs` and `test/ascension-v3-core.test.mjs`). A connector transitions to `connected` ONLY after a live SSRF-safe HTTP verification probe succeeds; HTTP 401/403 sets `auth_error`, other failures set `degraded`. Configuration requires `partner` or `admin` role + same-origin verification.

## 2. Primary SignalLoop Competitive Intelligence Connectors (`SIGNALLOOP_PRIMARY_PROVIDERS`)
| Provider | Category | Auth Type | Verification Endpoint / Method | Default Status (No Customer Creds) |
|---|---|---|---|---|
| `slack` (Slack Alerts) | Messaging | Webhook / Token | Customer Incoming Webhook URL (`HEAD`) or Bot Token | `unconnected` |
| `microsoft_teams` (Microsoft Teams) | Messaging | Webhook | Customer Teams Incoming Webhook / Workflow URL (`HEAD`) | `unconnected` |
| `salesforce` (Salesforce) | CRM | OAuth2 | Customer instance URL + OAuth Bearer token | `unconnected` |
| `hubspot` (HubSpot CRM) | CRM | API Key | `https://api.hubapi.com/crm/v3/objects/companies?limit=1` | `unconnected` |
| `gong` (Gong Call Intelligence) | Analytics | API Key (Basic) | `https://api.gong.io/v2/users` | `unconnected` |
| `ga4` (Google Analytics 4) | Analytics | OAuth2 | `https://analyticsdata.googleapis.com/v1beta/properties` | `unconnected` |
| `linear` (Linear Issues) | Research / Ops | API Key | `https://api.linear.app/graphql` (`{ viewer { id } }`) | `unconnected` |
| `jira` (Jira Cloud) | Research / Ops | API Key (Basic) | `<baseUrl>/rest/api/3/myself` | `unconnected` |

Shared Ascension platform connectors also available in the vault (all defaulting to `unconnected`): `affinity`, `attio`, `zendesk`, `freshdesk`, `intercom`, `pagerduty`, `google_drive`, `carta` (`manual_import`), `docsend` (`manual_import`), `google_calendar`.

## 3. Built-In Functional Adapters & Outbound Channels (No Paid SaaS Keys Required)
- **Authorised Public API / Feed Adapters (Layer 4, `layeredFetch.ts`):**
  - GitHub Releases (`github.com/<owner>/<repo>/releases` -> `api.github.com/repos/<owner>/<repo>/releases`, optional `GITHUB_TOKEN` for higher rate limits).
  - Greenhouse Public Job Boards (`boards.greenhouse.io/<slug>` -> `boards-api.greenhouse.io/v1/boards/<slug>/jobs`).
  - Lever Public Job Boards (`jobs.lever.co/<slug>` -> `api.lever.co/v0/postings/<slug>?mode=json`).
  - RSS / Atom XML feeds (parsed natively via Layer 2/4).
- **Optional Headless Browser Rendering (Layer 3, `layeredFetch.ts`):**
  - Supports `BROWSERLESS_URL` (+ optional `BROWSERLESS_TOKEN`) or optional installed Playwright (`SIGNALLOOP_ENABLE_PLAYWRIGHT=1`) for public JS-heavy SPA pages only.
  - Defaults honestly to `adapter: "unavailable"` unless configured; pages behind WAF/CAPTCHA/auth are **never** routed through browser bypass attempts.
- **Outbound SSRF-Hardened Webhooks (`/api/webhook`):** Validates target URL against private/metadata IP ranges, masks URLs in logs, supports `dryRun: true` preview, and delivers Block Kit / JSON payloads with a 5s timeout.
- **Scheduled Cron Trigger (`vercel.json`):** Daily `0 6 * * *` schedule targeting `/api/monitor/tick`, authenticated via `Authorization: Bearer <CRON_SECRET>`.
- **AI Gateway (`openrouter.ts`):** Google-only OpenRouter (`google/*` pinned to `google-vertex` & `google-ai-studio`). **Currently blocked externally:** tested `OPENROUTER_API_KEY` returned HTTP 401; deterministic local execution operates without external LLM access.

