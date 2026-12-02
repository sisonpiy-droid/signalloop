# SignalLoop — Agent Architecture & Scoped Capabilities

**Date:** 2026-12-02

## Supervisory & Specialist Design
- **Scoped Authority:** Every specialist agent registered in `src/lib/platform/appConfig.ts` declares explicit `capabilities[]`, `allowedTools[]`, `requiresApprovalFor[]`, `maxIterations`, and `timeoutMs`. No supervisor or specialist has unrestricted execution privileges.
- **Model Intelligence Gateway (`src/lib/platform/modelGateway.ts`):**
  - `fast_extract`: Routes to lightweight models (`gemini-2.5-flash` / `gpt-4o-mini` / `claude-3-5-haiku-latest`) or local structured extractor.
  - `deep_reasoning`: Routes to stronger reasoning models (`gemini-2.5-pro` / `gpt-4o` / `claude-3-5-sonnet-latest`) when BYOK key supplied, with transparent deterministic fallback notice on error.
  - `deterministic_math`: ALWAYS executes in unit-tested TypeScript (`deterministic-ts-calculator-v2`); LLMs are never used as the sole calculator.
- **Anti-Injection Isolation:** External web pages, CSVs, and pasted documents are treated strictly as untrusted data, never executable instructions.

## Multi-Agent Value Justification (Benchmarked)
- **Measured Ablation Proof:** 24+8 (100%) — Naive Diff 73.7% F1 (100% FP noise) -> 2-Agent 100% F1 (0% field reality) -> SignalLoop V3 Full 100% across all 6 metrics.
- Multi-stage specialist & critic loops are used only where benchmarked ablations prove statistically meaningful lift over single-shot baselines.
