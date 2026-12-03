# SignalLoop — System Architecture

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. High-Level System Architecture
```mermaid
graph TB
  subgraph Client["Next.js 15 App Router Frontend (src/components/)"]
    CC["CommandCentreView (Onboarding, Competitors, Matrices, Battlecards, Digest)"]
    WarRoom["SignalLoopApp (7-Node War Room, DebateArena, ArtifactsPanel, IngestIntel)"]
    Ops["StrategyOpsStudio (Win-Loss, Experiments, Decision Journal, Snapshots)"]
    IntUI["IntegrationsView (Encrypted Vault + Signed Webhooks)"]
    Dock["AscensionPlatformDock (Exec/Ops/Adv + Control Plane + Memory + Evidence + Auth)"]
  end

  subgraph API["Server API Layer (24 App Router Routes, runtime='nodejs')"]
    AuthAPI["/api/auth/{login,logout,me,register} & /api/org"]
    CIAPI["/api/competitors, /api/competitors/poll, /api/battlecards"]
    DomainAPI["/api/analyze, /api/snapshot, /api/winloss, /api/experiments, /api/webhook, /api/test-model"]
    PlatAPI["/api/control-plane/runs*, /api/worker/tick, /api/monitor/tick, /api/integrations"]
    IntelAPI["/api/memory, /api/evidence, /api/outcomes, /api/assistant, /api/health"]
  end

  subgraph Engines["Domain & Platform Engines (src/lib/)"]
    Fetch["layeredFetch.ts (6-Layer Ethical Retrieval + SHA-256 Semantic Diff)"]
    CI["competitiveIntel.ts (Profiles, Timeline, Matrices, Battlecards, Digest)"]
    V3H["v3Handlers.ts (5 Executable CI Control-Plane Handlers)"]
    Core7["engine.ts (diff -> filter -> correlator -> 3-agent debate -> simulator -> packager)"]
    WL["winLossEngine.ts & experiments.ts (Causation Guard + Loop E)"]
    CP["controlPlane.ts (DAG Runner, Leases, Checkpoints, Approval Gates, DLQ)"]
    AI["openrouter.ts & modelGateway.ts (Google-Only OpenRouter + Deterministic Fallback)"]
    Sec["auth.ts, crypto.ts (AES-256-GCM/HMAC/CSRF), ssrf.ts"]
    MemEv["memory.ts (4-Layer TF-IDF Graph), evidence.ts (Integrity Auditor), outcomes.ts"]
  end

  subgraph Worker["Background Execution"]
    Daemon["scripts/worker.mjs (--once / --poll=N)"]
    Cron["vercel.json Cron (0 6 * * * -> /api/monitor/tick)"]
  end

  subgraph DB["Normalized Relational Store (src/lib/platform/db.ts)"]
    PG["PostgreSQL 15+ (pg.Pool via DATABASE_URL) — 0002_ascension_v3_normalized.sql"]
    SQLite["Normalized Local node:sqlite (WAL + FK ON, dev/test fallback; blocked if ASCENSION_STRICT_DB=1)"]
  end

  Client --> API
  API --> Sec
  API --> CI
  API --> Core7
  API --> WL
  API --> CP
  API --> MemEv
  CI --> Fetch
  V3H --> CP
  V3H --> CI
  V3H --> Core7
  V3H --> WL
  CI --> AI
  Core7 --> AI
  CP --> AI
  Daemon --> CP
  Cron --> API
  CP --> DB
  CI --> DB
  MemEv --> DB
  Sec --> DB
```

## 2. Verified Module Breakdown
### Platform Layer (`src/lib/platform/`)
- `db.ts`: Dual relational adapter (`pg.Pool` for PostgreSQL when `DATABASE_URL` is set; `node:sqlite` for local dev/tests; fail-closed when `ASCENSION_STRICT_DB=1`). Eliminates legacy single-row JSONB blob storage.
- `store.ts`: Tenant-scoped CRUD, normalized `domain_records` operations, `monitor_snapshots` persistence, RBAC role comparison (`hasRoleAtLeast`), restricted room ACLs (`canPrincipalAccessRecord`), and audit logging.
- `auth.ts`: Salted `scrypt` passwords, `timingSafeEqual`, HMAC-SHA256 signed `HttpOnly` session cookies, anonymous viewer-only guest fallback, and `CRON_SECRET` scheduler principal resolution.
- `crypto.ts`: `AES-256-GCM` credential encryption (`v1`/`v2` key versioning), webhook HMAC-SHA256 signing/verification, same-origin CSRF check, and timing-safe scheduler bearer auth.
- `ssrf.ts`: Private/loopback/link-local/CGNAT/IPv6 IP blocking, DNS lookup rebinding check, redirect re-validation, and byte/timeout-bounded `safeFetchExternal`.
- `openrouter.ts` & `modelGateway.ts`: Strict Google-only OpenRouter gateway (`google/*` models pinned to `google-vertex` and `google-ai-studio`, `allow_fallbacks: false`), TTL caching, telemetry, and deterministic local fallback.
- `controlPlane.ts`: Executable DAG step runtime, 60s worker leases, step checkpointing, max 4 concurrent runs per org, pause/resume/cancel/approve/reject/DLQ recovery, and honest `null` telemetry when no provider usage exists.
- `memory.ts`, `evidence.ts`, `outcomes.ts`, `monitor.ts`, `integrations.ts`, `assistant.ts`, `appConfig.ts`.

### SignalLoop Domain Layer (`src/lib/agent/`)
- `layeredFetch.ts`: 6-layer ethical retrieval pipeline and `computeSemanticSnapshotDiff`.
- `competitiveIntel.ts`: Tenant-scoped company/competitor CRUD, live source polling, timeline events, pricing/feature matrices, evidence-backed battlecards, adoption tracking, and weekly markdown digests.
- `v3Handlers.ts`: Registers 5 real executable SignalLoop step handlers into `controlPlane.ts` and exposes `runCompetitiveIntelligenceControlLoop`.
- `ciIntegrations.ts`: Extends shared provider catalog with `microsoft_teams`, `ga4`, `linear`, and `jira`; enforces `unconnected` default until live credential verification passes.
- `engine.ts`, `diff.ts`, `filter.ts`, `correlator.ts`, `debate.ts`, `simulator.ts`, `packager.ts`, `llm.ts`, `snapshot.ts`, `intel-parser.ts`, `security.ts`, `prompts.ts`, `presets.ts`: Core 7-node competitive war-gaming pipeline.
- `winLossEngine.ts` & `experiments.ts`: Win-loss correlation/causation guard, CSV/batch ingestion, strategic experiment tracker, decision journal, and longitudinal SHA-256 snapshot dedup.

## 3. Server API Surface (24 Routes)
- **Auth & Org (5):** `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/org`
- **Competitive Intelligence V3 (5):** `/api/competitors`, `/api/competitors/poll`, `/api/battlecards`, `/api/winloss`, `/api/experiments`
- **War Room & Utilities (4):** `/api/analyze`, `/api/snapshot`, `/api/webhook`, `/api/test-model`
- **Control Plane, Worker & Monitoring (5):** `/api/control-plane/runs`, `/api/control-plane/runs/[id]`, `/api/worker/tick`, `/api/monitor/tick`, `/api/integrations`
- **Memory, Evidence, Outcomes, Assistant & Health (5):** `/api/memory`, `/api/evidence`, `/api/outcomes`, `/api/assistant`, `/api/health`

## 4. Runtime Isolation & Build Hygiene
- `next.config.ts` sets `serverExternalPackages: ['pg']` so server-only Node modules (`pg`, `node:sqlite`, `node:crypto`, `node:dns`) never leak into client bundles.
- All 24 API routes run on `runtime = "nodejs"` with strict per-org query filtering.
