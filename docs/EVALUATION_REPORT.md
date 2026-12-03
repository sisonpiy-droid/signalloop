# SignalLoop — Verification, Evaluation & Ablation Report

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. Current Verified Automated Test Suite (`npm test`) — 27/27 PASS
Verified on disk (`npx tsc --noEmit` EXIT 0, `npm test` EXIT 0, `npm run build` EXIT 0):

| Test File | Passed / Total | Coverage Verified |
|---|---|---|
| `test/signalloop.test.mjs` | **15 / 15 PASS** | Watcher/Diff exact deltas; Empty-Workspace `MARKET_PRESETS = []`; 4-Factor Signal-vs-Noise Filter; Cross-Signal Correlator (Coordinated Upmarket Pivot); 3-Agent Debate + constraints; Conditional Deepening (`confidence < 80%`); 7-Node E2E + 4 Board Artifacts; Live HTML Snapshot & SHA-256 diff; Raw Intel parser, SSRF guard & ablation artifact integrity; Custom positioning/focus-note flow; Multi-tenant Auth/RBAC/Restricted Rooms; Control Plane idempotency/approval/DLQ; Evidence Integrity Auditor (stale/circular/duplicate/unsupported/contradictory); Win-Loss Correlation & inference guard; Strategic Experiment Tracker, Decision Journal & SHA-256 dedup |
| `test/ascension-v3-core.test.mjs` | **8 / 8 PASS** | Anonymous-guest viewer-only security (0 restricted rooms); Strict empty workspace + 2-org tenant isolation; Real executable handlers (step dependency output chaining, `0%` coverage on 0 evidence, `null` tokens/cost); Missing/throwing handler fails run & blocks downstream steps; Durable worker lease & crash-restart checkpoint recovery across DB reconnect; 19 normalized relational tables exist (no `ascension_app_state` blob) + `ASCENSION_STRICT_DB=1` fail-closed (`DATABASE_NOT_CONFIGURED`); Real external monitor snapshot diffing & honest `blocked_waf` reporting; `AES-256-GCM` encryption, webhook HMAC, SSRF block & `unconnected` default integrations |
| `test/signalloop-v3.test.mjs` | **4 / 4 PASS** | Strict Empty-Workspace Policy (`MARKET_PRESETS = []`, `COMPANY_STARTER_TEMPLATES = []`, `DEFAULT_WATCHLIST = []`) & all 8 primary CI connectors defaulting to `unconnected`; Google-Only OpenRouter policy (`google/*` allowed, `openai/*` & `anthropic/*` throw `POLICY_BLOCKED`, `only: ["google-vertex", "google-ai-studio"]`, `allow_fallbacks: false`); 6-Layer Ethical Retrieval (SSRF block on loopback/metadata, v1 -> noise-only identical hash -> v2 pricing+SSO diff, RSS XML parsing, honest `blocked_waf`, `blocked_captcha`, `degraded_js_shell`); Full V3 CI Lifecycle (onboarding -> live poll v1/v2 -> timeline -> pricing/feature matrices -> evidence-backed battlecards -> weekly digest -> CSV win-loss -> 5-step V3 control-plane loop with approval gate & outcome attribution) |

## 2. Recorded Core 3-Arm Ablation Benchmark (`src/data/eval-results.json`)
Recorded artifact timestamp: `2026-12-02T10:17:13.185Z` (`eval/run-eval.mjs`, 24 signal cases + 8 debate scenarios, deterministic local engine):

| Arm | Signal F1 | Precision | Recall | FP Noise Rate | Pattern Detection | Field Reality | Constraint Alignment | Deepening Accuracy | Avg Latency |
|---|---|---|---|---|---|---|---|---|---|
| Naive Keyword Diff | 73.7% | 60.9% | 93.3% | 100.0% | 0.0% | 0.0% | 25.0% | 87.5% | 0.04ms |
| 2-Agent Debate (No Field Reality) | 100.0% | 100.0% | 100.0% | 0.0% | 25.0% | 0.0% | 87.5% | 87.5% | 0.21ms |
| **SignalLoop V3 Full (7-Node / 3-Agent)** | **100.0%** | **100.0%** | **100.0%** | **0.0%** | **100.0%** | **100.0%** | **100.0%** | **100.0%** | **3.74ms** (p95: 14.27ms) |

## 3. Recorded Unseen Adversarial Evaluation (`src/data/ascension-eval-results.json`)
Recorded artifact timestamp: `2026-12-02T11:31:31.328Z` (`eval/run-ascension-eval.mjs`): **12/12 PASS (100%)**, `avgLatencyMs: 140.94ms`, `p95LatencyMs: 1122.65ms`.

| Category | Cases | Pass Rate | Verified Scenarios |
|---|---|---|---|
| `noise_rejection` | `ASC-01`, `ASC-02` | 2/2 (100%) | Pricing CSS/holiday banner trap (4.14ms); routine changelog bump & PR booth trap (1.39ms) |
| `multi_source_detection` | `ASC-03`, `ASC-04` | 2/2 (100%) | Supply-Chain SaaS upmarket pivot Threat 98/100 (2.52ms); MedTech price-hike + P0 HIPAA fragility (0.81ms) |
| `sha256_deduplication` | `ASC-05`, `ASC-06` | 2/2 (100%) | Exact SHA-256 duplicate suppression (21.81ms); volatile-timestamp mirror suppression then `$29->$39 + HIPAA` delta (26.62ms) |
| `unsupported_inference_rejection` | `ASC-07`, `ASC-08`, `ASC-09` | 3/3 (100%) | Reject thin 1-loss price-cut inference (1122.65ms); reject pricing panic contradicted by 4 reliability wins (72.34ms); accept >=3 corroborated pricing losses (59.78ms) |
| `outcome_attribution` | `ASC-10`, `ASC-11` | 2/2 (100%) | Validated experiment closes Loop E with measured separation + procedural memory (40.71ms); invalidated experiment logs rework + episodic correction (34.28ms) |
| `cross_tenant_isolation` | `ASC-12` | 1/1 (100%) | Zero cross-tenant leak across 7 stores + analyst approval block + restricted room ACL (304.18ms) |

## 4. Honest Evaluation Limitations
- **Live LLM Evaluation Blocked:** Because `OPENROUTER_API_KEY` returned HTTP 401 on OpenRouter, live Google Gemini (`google/gemini-3.7-flash` / `google/gemini-3.1-pro-preview`) output quality, latency, and token cost have **not** been benchmarked against live OpenRouter completions in this verification pass.
- **PostgreSQL Load Evaluation Blocked:** Relational integration tests ran against normalized local `node:sqlite`; PostgreSQL connection pooling and lock contention under concurrent multi-instance traffic have not yet been load-tested against a live managed PostgreSQL instance.

