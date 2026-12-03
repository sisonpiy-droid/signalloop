# SignalLoop — Bounded Agentic Loops (Loops A–G)

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)  
**Runtime Implementation:** `src/lib/platform/controlPlane.ts`, `src/lib/agent/v3Handlers.ts`, `scripts/worker.mjs`

## 1. Durable Run State Machine
Every workflow run is persisted across normalized `agent_runs` and `agent_run_steps` tables with 60-second worker leases (`DEFAULT_LEASE_MS = 60_000`), step-level checkpoints (`checkpoint_step_index`), and a per-org cap of 4 concurrent active runs (`MAX_CONCURRENT_RUNS_PER_ORG = 4`).

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running: Worker Lease Acquired (60s TTL)
  running --> awaiting_approval: Approval Gate Hit
  running --> paused: Operator Pause
  running --> blocked: WAF/CAPTCHA/Auth/Approval Block
  paused --> queued: Operator Resume
  awaiting_approval --> queued: Partner/Admin Approve
  awaiting_approval --> cancelled: Partner/Admin Reject
  running --> dead_letter: Retries Exhausted / Transient Error
  dead_letter --> queued: Operator Retry DLQ
  running --> failed: Missing/Throwing Handler or Budget Exceeded
  running --> completed: All DAG Steps Completed
  running --> cancelled: Operator Cancel
```

## 2. SignalLoop V3 End-to-End Closed Control Loop (`signalloop_v3_ci_loop`)
Defined in `src/lib/agent/v3Handlers.ts` (`buildSignalLoopControlLoopSteps`):
1. `sl_1_observe` (`sl.observe_source`) — 6-layer ethical fetch of registered competitor source or target URL.
2. `sl_2_diff` (`sl.diff_and_classify`, depends on `sl_1_observe`) — Structured diff + 4-factor materiality scoring.
3. `sl_3_investigate` (`sl.investigate_implications`, depends on `sl_2_diff`) — Pattern correlation + win-loss causation check (`winloss_backed` / `partially_corroborated` / `correlational_only`) + 3-agent debate.
4. `sl_4_battlecard` (`sl.update_battlecard`, depends on `sl_2_diff`, `sl_3_investigate`) — Persists evidence-backed battlecard + semantic memory.
5. `sl_5_outcome` (`sl.record_experiment_outcome`, depends on `sl_3_investigate`, `sl_4_battlecard`) — Enforces `partner`/`admin` approval gate, creates/evaluates `StrategicExperiment`, logs Loop E `OutcomeRecord`, writes procedural memory.

## 3. Loop Bounds & Governance Policy (Loops A–G)
Default control-plane budget (`DEFAULT_BUDGET` in `controlPlane.ts`): `maxIterations: 6` (clamped 1–12), `maxElapsedMs: 60_000` (clamped 1s–180s), `maxToolCalls: 20` (clamped 1–40), `maxRetries: 2`, plus unique `(org_id, idempotency_key)` deduplication.

| Loop | Role in SignalLoop | Termination & Safety Guards | Approval Policy |
|---|---|---|---|
| **Loop A: Research (`A_research`)** | Scoped memory/evidence recall (`core.retrieve_context`) + SSRF-safe external harvest (`core.external_research`) | Bounded step DAG, URL cap (`<=3`), timeout (`8s` per fetch), budget caps | Optional (read-only research) |
| **Loop B: Adversarial Reasoning (`B_adversarial`)** | 3-agent Offense/Defense/Field Reality debate + win-loss causation audit (`sl.investigate_implications`, `core.adversarial_challenge`) | Max 2 debate rounds + conditional deepening pass (`confidence < 80%`) | Required before downstream commitment |
| **Loop C: Decision (`C_decision`)** | Option synthesis, scenario simulation, battlecard update & experiment proposal | Bounded iterations + deterministic simulation | **Enforced (`awaiting_approval`, Partner/Admin RBAC)** |
| **Loop D: Execution (`D_execution`)** | Approved experiment launch, signed outbound webhooks, integration sync | `idempotencyKey` dedup + `APPROVAL_REQUIRED` hard fail-closed check | **Enforced** |
| **Loop E: Outcome Learning (`E_outcome_learning`)** | Experiment evaluation & battlecard adoption attribution (`outcomes` table + procedural/episodic memory) | Strict `measured` / `user_reported` / `estimated` / `hypothetical` separation; never auto-mutates production policies | Human confirms updates & corrections |
| **Loop F: Continuous Monitoring (`F_monitoring`)** | Scheduled `/api/monitor/tick` (`0 6 * * *` in `vercel.json`) & `/api/competitors/poll` with noise-stripped SHA-256 diffing | Materiality threshold (`>= 40` timeline event, `>= 60` platform monitor alert); honest `blocked_waf`/`blocked_captcha` halt | Read-only polling automated; response experiments gated |
| **Loop G: Self-Evaluation (`G_self_eval`)** | Evidence Integrity Auditor (`core.audit_evidence`, `evidence.ts`): stale (>90d), circular, duplicate, unsupported, contradictory checks | Zero evidence always yields `0%` coverage (never inflated defaults) | Escalates unresolved unknowns to operator |

## 4. Crash-Restart Checkpoint Recovery
Queued runs (`queueOnly: true`) or runs whose worker lease expires (`lease_expires_at < NOW()`) are reclaimed by `claimAndExecutePendingRuns` via `POST /api/worker/tick` or `node --import tsx scripts/worker.mjs --once|--poll=5000`, resuming strictly from `checkpoint_step_index` without re-running completed steps (verified in `test/ascension-v3-core.test.mjs`).
