# SignalLoop — Performance & Observability Report

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. Verified Performance Measurements (From Recorded Artifacts on Disk)
No metrics are fabricated. All measurements below come directly from recorded benchmark artifacts and verified build/test checks:

- **7-Node Deterministic War-Gaming Engine (`src/data/eval-results.json`, 2026-12-02):**
  - SignalLoop V3 Full (8 debate scenarios, local deterministic engine): **avg `3.74ms`**, **p95 `14.27ms`**.
- **Unseen Adversarial Suite (`src/data/ascension-eval-results.json`, 2026-12-02):**
  - 12 end-to-end adversarial cases (including `scrypt` password hashing & multi-store persistence): **avg `140.94ms`**, **p95 `1122.65ms`** (single-case range `0.81ms` to `1122.65ms`).
- **Build & Compilation (`npm run build`, Next.js 15.5.29):**
  - Clean TypeScript check (`npx tsc --noEmit` EXIT 0) and production bundle compilation across 24 API routes (`serverExternalPackages: ['pg']` isolates Node-only database/crypto/DNS modules from browser bundles).

## 2. Latency Controls, Guardrails & Resource Bounds
- **External Retrieval Bounds (`ssrf.ts`, `layeredFetch.ts`):**
  - Per-request timeout defaults to `9_000ms` (configurable; `12_000ms` for optional Layer 3 browser render; `5_000ms` for `/api/webhook`).
  - Response bodies truncated at `350_000` bytes (`400_000` bytes for browser render); canonical text capped at `36_000` chars (`20_000` persisted per snapshot; `12_000` in `monitor_snapshots.extracted_text`).
- **Control Plane Resource Caps (`controlPlane.ts`):**
  - Max `4` concurrent active runs per org (`MAX_CONCURRENT_RUNS_PER_ORG = 4`).
  - Default run budget: `maxIterations: 6`, `maxElapsedMs: 60_000`, `maxToolCalls: 20`; worker lease TTL `60_000ms`; batch claim limit `5` runs per worker tick.
- **Database Performance Design (`db.ts`, `0002_ascension_v3_normalized.sql`):**
  - PostgreSQL `pg.Pool` capped at `max: 10` connections; SQLite local fallback enables `PRAGMA journal_mode = WAL` and `PRAGMA busy_timeout = 5000`.
  - Indexed lookups on `(org_id, state, created_at DESC)`, `(state, lease_expires_at)`, `(run_id, step_index)`, `(org_id, record_type, updated_at DESC)`, `(monitor_id, fetched_at DESC)`, and `(org_id, content_hash)`.
- **AI Gateway Caching (`modelGateway.ts`):**
  - SHA-256 keyed in-memory TTL response cache eliminates duplicate identical extraction/reasoning invocations within a server process.

## 3. Observability & Honest Telemetry
- **Honest Step Telemetry (`StepTelemetry`):** Records `source: "provider_reported" | "deterministic_local" | "unavailable"`. Deterministic steps always log `tokensInput: null`, `tokensOutput: null`, `costUsd: null` — never fabricated placeholder counts.
- **Gateway & Health Endpoints:** `GET /api/health` exposes `storageMode`, `schemaVersion`, `databaseStatus`, `authSecretConfigured`, `encryptionKeyConfigured`, `openRouterConfigured`, `registeredV3Handlers`, and `browserRenderAdapter` status. `GET /api/org` exposes persisted `gatewayMetrics`.
- **Source Latency Tracking:** `listCompetitorsWorkspace` computes `avgDetectionLatencyMs` strictly from observed source polls (`null` when 0 sources have been polled).

## 4. Unmeasured / Blocked Benchmarks (Honest Disclosure)
- **Live OpenRouter Google Gemini Latency & Token Usage:** Not measured because `OPENROUTER_API_KEY` returned HTTP 401.
- **Managed PostgreSQL Production Throughput & Multi-Worker Contention:** Not load-tested yet because no PostgreSQL `DATABASE_URL` is provisioned in this environment.
- **Layer 3 Headless Browser Render Latency:** Not measured against live SPA targets because neither `BROWSERLESS_URL` nor Playwright is provisioned here.

