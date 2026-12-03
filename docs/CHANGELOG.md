# SignalLoop — Changelog

## [Ascension V3 — 3.0.0] — 2026-12-03
### Added
- **Normalized 19-Table Relational Schema (`0002_ascension_v3_normalized.sql`):** Replaced legacy single-row `ascension_app_state` JSONB blob with 19 independent foreign-key-enforced application tables (`organisations`, `users`, `memberships`, `sessions`, `agent_runs`, `agent_run_steps`, `entities`, `entity_edges`, `memory_items`, `evidence_ledger`, `outcomes`, `monitors`, `monitor_snapshots`, `notifications`, `integrations`, `webhook_deliveries`, `audit_logs`, `domain_records`, `gateway_metrics`) plus `ascension_schema_migrations`. Added `pg.Pool` + normalized local `node:sqlite` adapter and fail-closed `ASCENSION_STRICT_DB=1` guard (`src/lib/platform/db.ts`).
- **6-Layer Ethical Retrieval & Semantic Snapshot Differ (`src/lib/agent/layeredFetch.ts`):** SSRF-hardened HTTP fetch, structured metadata extraction (JSON-LD, OpenGraph, pricing tables, headings, RSS/Atom), optional Layer 3 browser rendering adapter (`BROWSERLESS_URL` / Playwright), Layer 4 public API adapters (GitHub Releases, Greenhouse, Lever), noise-stripped SHA-256 semantic diffing, and Layer 6 honest barrier reporting (`blocked_waf`, `blocked_captcha`, `blocked_auth_or_paywall`, `ssrf_blocked`, `degraded_js_shell`) with zero bypasses.
- **Tenant-Scoped Competitive Intelligence Engine & Command Centre (`src/lib/agent/competitiveIntel.ts`, `src/components/CommandCentreView.tsx`):** Added `/api/competitors`, `/api/competitors/poll`, and `/api/battlecards` supporting company profile setup, competitor & source monitoring, change timelines, pricing/feature matrices, evidence-backed battlecards with adoption attribution, and weekly markdown intelligence digests.
- **5 Real Executable SignalLoop V3 Control-Plane Handlers & Durable Worker (`src/lib/agent/v3Handlers.ts`, `scripts/worker.mjs`, `/api/worker/tick`):** Registered `sl.observe_source`, `sl.diff_and_classify`, `sl.investigate_implications`, `sl.update_battlecard`, and `sl.record_experiment_outcome` with 60s worker leases, step-level checkpoint crash recovery, approval gates, and zero fabricated telemetry (`null` tokens/cost when local, `0%` coverage on zero evidence).
- **Strict Empty-Workspace Policy & Honest Integrations Vault (`src/lib/agent/presets.ts`, `src/lib/agent/ciIntegrations.ts`, `/api/integrations`):** Emptied `MARKET_PRESETS`, `COMPANY_STARTER_TEMPLATES`, and `DEFAULT_WATCHLIST`; added `AES-256-GCM` encrypted connector vault for Slack, Microsoft Teams, Salesforce, HubSpot, Gong, GA4, Linear, and Jira defaulting strictly to `unconnected` until live verification succeeds.
- **Google-Only OpenRouter AI Gateway (`src/lib/platform/openrouter.ts`, `modelGateway.ts`):** Enforced strict `google/*` model allowlist pinned to `["google-vertex", "google-ai-studio"]` with `allow_fallbacks: false` and transparent deterministic fallback.
- **Expanded Verification Suite (`npm test` -> 27/27 PASS):** Added `test/ascension-v3-core.test.mjs` (8 tests) and `test/signalloop-v3.test.mjs` (4 tests) alongside updated `test/signalloop.test.mjs` (15 tests).
- **Section 19 Documentation Refresh:** Updated all 15 Ascension V3 documentation files (including new `docs/PRODUCT_READINESS.md`) with verified build/test artifacts and honest external blocker disclosures.

### Security & Integrity Fixes
- Unauthenticated visitors strictly resolve to `anonymous-guest` (`role: "viewer"`, zero restricted rooms).
- Added same-origin CSRF checks (`verifySameOriginRequest`), `CRON_SECRET` timing-safe bearer validation, and DNS-rebinding/redirect SSRF re-validation.
- Updated CSV win-loss ingestion (`/api/winloss`) and causal experiment design fields (`/api/experiments`).

## [Ascension 4.0.0-alpha / Core Platform] — 2026-12-02
- Introduced initial Ascension platform core (`0001_ascension_core.sql`), `scrypt` + HMAC cookie auth, RBAC & restricted rooms, Win-Loss Correlation Engine, Strategic Experiment Tracker & Decision Journal, Evidence Integrity Auditor, 4-layer Org Memory, and unseen adversarial evaluation suite (`eval/run-ascension-eval.mjs`, 12/12 PASS).

## [V3.0.0-Preview] — 2026-12-01
- Initial 7-node competitive war-gaming engine (`diff`, `filter`, `correlator`, `3-agent debate`, `simulator`, `packager`), 3-arm ablation benchmark (`eval/run-eval.mjs`), SSRF-hardened `/api/webhook`, and security headers.

