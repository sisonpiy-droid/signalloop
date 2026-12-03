# SignalLoop — Agent Architecture & Scoped Capabilities

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. Scoped Agent Registry (`src/lib/platform/appConfig.ts`)
No agent in SignalLoop holds unrestricted execution authority. Each registered specialist declares explicit capabilities, tool allowlists, approval gates, iteration limits, and timeouts:

| Agent ID | Role & Domain | Capabilities | Allowed Tools | Requires Approval For | Bounds | Default Loop |
|---|---|---|---|---|---|---|
| `sl_layered_observer` | Layered Competitive Retrieval & Snapshot Diff Agent (`monitoring`) | `http-metadata-fetch`, `structured-extract`, `browser-render-adapter`, `waf-honest-report`, `sha256-diff` | `ssrf_layered_fetcher`, `snapshot_differ` | `public_pricing_change` | `maxIterations: 4`, `timeoutMs: 25_000` | `F_monitoring` |
| `sl_adversarial_strategist` | Competitive Strategy & Battlecard Synthesis Agent (`strategy-debate`) | `multi-signal-correlation`, `win-loss-synthesis`, `battlecard-generation` | `correlator_engine`, `winloss_analyzer`, `memory_retrieve` | `approve_strategic_experiment` | `maxIterations: 3`, `timeoutMs: 20_000` | `B_adversarial` |
| `sl_experiment_outcome` | Experiment & Decision Journal Attribution Agent (`outcome-learning`) | `experiment-tracking`, `baseline-vs-actual`, `decision-journal` | `outcome_ledger`, `memory_write` | `sunset_strategy` | `maxIterations: 2`, `timeoutMs: 15_000` | `E_outcome_learning` |

## 2. Executable Control-Plane Handlers (Real Execution, Zero Simulated Steps)
In Ascension V3, every control-plane step invokes a registered asynchronous TypeScript handler. Missing handlers (`HANDLER_NOT_REGISTERED`) or thrown exceptions fail the run and prevent downstream dependent steps from executing (verified in `test/ascension-v3-core.test.mjs`).

### 5 SignalLoop Domain Handlers (`src/lib/agent/v3Handlers.ts`)
1. `sl.observe_source`: Runs 6-layer ethical retrieval (`layeredRetrieve` / `pollCompetitorSources`). Returns `status: "blocked"` (not fake success) if a source returns `blocked_waf`, `blocked_captcha`, `blocked_auth_or_paywall`, or `ssrf_blocked`.
2. `sl.diff_and_classify`: Consumes upstream `generatedSignals` or explicit snapshots, runs `computeStructuredDiffs` + 4-factor `scoreAndFilterSignals`, and persists materiality evidence.
3. `sl.investigate_implications`: Correlates signals into compound archetypes (`correlateStrategicPatterns`), checks internal win-loss records to classify `winloss_backed` (>=3 decided deals) vs `partially_corroborated` (1-2) vs `correlational_only` (0), and runs constrained 3-agent debate (`runDeterministicDebate`, with optional Google Gemini synthesis).
4. `sl.update_battlecard`: Synthesizes and persists a versioned, evidence-cited `BattlecardDocument` in `domain_records` and writes semantic org memory.
5. `sl.record_experiment_outcome`: Fails closed (`status: "blocked"`, `APPROVAL_REQUIRED`) when `approvalRequired` is true and `approvedBy` is unset. Once approved, creates/evaluates a `StrategicExperiment`, logs a Loop E `OutcomeRecord`, and writes procedural memory.

### 6 Shared Core Platform Handlers (`src/lib/platform/controlPlane.ts`)
- `core.retrieve_context`, `core.external_research`, `core.audit_evidence`, `core.synthesize`, `core.adversarial_challenge`, `core.policy_execute`.

## 3. Core 7-Node War-Gaming Pipeline (`src/lib/agent/engine.ts`)
1. **Watcher & Diff (`diff.ts`):** Computes exact numerical deltas and skips unchanged snapshots.
2. **4-Factor Signal-vs-Noise Filter (`filter.ts`):** Scores Revenue Impact (32%), Moat Threat (26%), Execution Velocity (22%), and Evidence Strength (20%) with noise penalties.
3. **Cross-Signal Correlator (`correlator.ts`):** Detects compound rival archetypes (e.g., Coordinated Upmarket Pivot, Incumbent Fragility) across channels.
4. **3-Agent Debate (`debate.ts`):** Two-round constrained debate across Offense, Defense, and Field Reality (which challenges both sides using company runway, stage, and priority).
5. **Conditional Deepening Loop (`engine.ts`):** Automatically triggers when initial confidence falls below 80% on thin/rumor signals.
6. **90-Day Scenario Simulator (`simulator.ts`):** Deterministic monotonic upside/base/downside projection.
7. **Board-Ready Packager (`packager.ts`):** Produces executive memo, RICE experiment backlog, trap-setting questions, Slack brief, and HTML board deck.

## 4. Google-Only OpenRouter AI Gateway & Honest Telemetry
- **Strict Routing Policy (`src/lib/platform/openrouter.ts`):**
  - Endpoint: `https://openrouter.ai/api/v1/chat/completions`
  - Allowed Models: Strictly `google/*` prefix (`google/gemini-3.7-flash` default, `google/gemini-3.5-flash-lite` fast, `google/gemini-3.1-pro-preview` reasoning, `google/gemini-3.8-flash`, `google/gemma-4-31b-it:free`). Non-Google model IDs (`openai/*`, `anthropic/*`) throw `POLICY_BLOCKED`.
  - Infrastructure Pinning: `provider: { only: ["google-vertex", "google-ai-studio"], allow_fallbacks: false }`.
- **Current Blocker & Fallback:** Because the tested `OPENROUTER_API_KEY` returned HTTP 401 on OpenRouter, live Gemini calls degrade transparently to validated deterministic TypeScript engines (`llmMode: "deterministic_local"`).
- **Zero Fabricated Telemetry:** Deterministic steps emit `telemetry.source = "deterministic_local"` with `tokensInput: null`, `tokensOutput: null`, `costUsd: null`. Provider token counts are populated only from real provider `usage` payloads. Deterministic math (`deterministic_math`) never delegates arithmetic to an LLM.
