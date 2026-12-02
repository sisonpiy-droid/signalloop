# SignalLoop — Independent Evaluation & Ablation Report

**Generated:** 2026-12-02

## 1. Automated Unit & Security Regression Suite
- **Result:** 14/14 PASS (test/signalloop.test.mjs)

## 2. Core Multi-Agent Ablation Study (`npm run eval`)
- **Result:** 24+8 (100%) — Naive Diff 73.7% F1 (100% FP noise) -> 2-Agent 100% F1 (0% field reality) -> SignalLoop V3 Full 100% across all 6 metrics
- **Artifact:** `src/data/eval-results.json`

## 3. Project Ascension Independent Unseen Adversarial Evaluation (`npm run eval:ascension`)
- **Result:** 12/12 (100%) | Avg case latency: 51.69ms
- **Artifact:** `src/data/ascension-eval-results.json`

| Case ID | Category | Scenario | Result | Latency | Measured Observation |
|---|---|---|---|---|---|
| `ASC-01` | `noise_rejection` | Reject disguised pricing-page CSS, card shadow & holiday banner trap | **PASS** | 5.2ms |  |
| `ASC-02` | `noise_rejection` | Reject routine changelog dependency bump & conference PR booth trap | **PASS** | 1.53ms |  |
| `ASC-03` | `multi_source_detection` | Detect unseen Supply-Chain SaaS coordinated upmarket pivot (Pricing + Hiring + SOC2 Gate) | **PASS** | 2.5ms |  |
| `ASC-04` | `multi_source_detection` | Detect unseen MedTech Infra price-hike + P0 HIPAA outage incumbent fragility | **PASS** | 1ms |  |
| `ASC-05` | `sha256_deduplication` | Suppress exact duplicate webpage capture with identical SHA-256 content hash | **PASS** | 21.46ms |  |
| `ASC-06` | `sha256_deduplication` | Suppress republished duplicate announcement with volatile timestamp, then detect genuine price/compliance delta | **PASS** | 21.85ms |  |
| `ASC-07` | `unsupported_inference_rejection` | Reject reactive 20% price-cut inference backed by thin win-loss evidence (1 loss + 1 anecdote) | **PASS** | 60.99ms |  |
| `ASC-08` | `unsupported_inference_rejection` | Reject pricing panic inference actively contradicted by 4 enterprise reliability wins & 0 pricing losses | **PASS** | 59.12ms |  |
| `ASC-09` | `unsupported_inference_rejection` | Positive control: accept pricing counter-experiment when backed by >=3 verified pricing losses + rival signal | **PASS** | 49.7ms |  |
| `ASC-10` | `outcome_attribution` | Validated experiment closes Loop E with measured epistemic separation & procedural memory | **PASS** | 27.8ms |  |
| `ASC-11` | `outcome_attribution` | Invalidated experiment logs rework & episodic correction without mutating core policies | **PASS** | 22.38ms |  |
| `ASC-12` | `cross_tenant_isolation` | Enforce strict multi-tenant data isolation (Orion vs Zephyr) + RBAC experiment approval & restricted room ACL | **PASS** | 346.78ms |  |

## Evaluation Integrity Disclosure
- Unseen adversarial scenarios test failure modes deterministically without weakening assertions or using the generating LLM as sole judge.
- Genuine product bugs uncovered during eval runs (e.g., intermediate financial rounding loss, bare-domain entity merging with `Inc.`, anti-thesis substring collision on `Sil-ico-n`, and mutable in-memory run references) were fixed at root cause and re-verified.
