# SignalLoop Evaluation Report

- **Generated:** 2026-12-01T04:39:21.738Z
- **Engine:** SignalLoop Hybrid Deterministic Engine v1
- **Benchmark Suite:** 20 labeled signal-vs-noise diffs + 6 multi-agent strategy debate scenarios

## Executive Metrics

| Metric | Score | Target | Status |
| :--- | :---: | :---: | :---: |
| Signal-vs-Noise Precision | **100%** | >= 90% | PASS |
| Signal-vs-Noise Recall | **100%** | >= 90% | PASS |
| Signal-vs-Noise F1 Score | **100%** | >= 90% | PASS |
| Overall Classification Accuracy | **100%** | >= 90% | PASS |
| Debate Convergence Rate (2-Round) | **100%** | >= 95% | PASS |
| Constraint Compliance Rate | **100%** | 100% | PASS |
| Deepening Loop Trigger Accuracy | **100%** | 100% | PASS |
| Artifact Completeness Rate | **100%** | 100% | PASS |
| Mean / p95 Pipeline Latency | **1.2ms / 5.04ms** | < 100ms | PASS |

## 20-Case Signal-vs-Noise Classification Matrix

| Case | Domain | Competitor | Field | Expected | Predicted | Score | Confidence | Result |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| EV-01 | Q-Commerce | Zepto | Handling & Surge Fee | signal | signal | 98/100 | 97% | PASS |
| EV-02 | B2B DevTools | Jira | Premium Per-Seat Rate | signal | signal | 98/100 | 97% | PASS |
| EV-03 | B2B DevTools | Plane | SAML SSO & SOC2 Audit Logs | signal | signal | 98/100 | 97% | PASS |
| EV-04 | Indian Fintech | PhonePe PG | Merchant MDR Promo | signal | signal | 98/100 | 97% | PASS |
| EV-05 | Indian Fintech | Cashfree | UPI Webhook Callback Reliability | signal | signal | 98/100 | 97% | PASS |
| EV-06 | AI Voice | Cartesia | Streaming TTS Latency (TTFB) | signal | signal | 85/100 | 97% | PASS |
| EV-07 | AI Voice | ElevenLabs | Conversational Per-Minute Rate | signal | signal | 98/100 | 97% | PASS |
| EV-08 | AI Voice | Bolna | CUDA Inference & Indic Voice Model Team | signal | signal | 98/100 | 97% | PASS |
| EV-09 | Q-Commerce | Swiggy Instamart | Play Store 1-Star Delivery SLA Reviews | signal | signal | 98/100 | 97% | PASS |
| EV-10 | B2B DevTools | Linear | Autonomous Agent Dispatch & Native MCP | signal | signal | 70/100 | 84% | PASS |
| EV-11 | Indian Fintech | Razorpay | T+0 Instant Settlement & UPI Autopay | signal | signal | 98/100 | 97% | PASS |
| EV-12 | Cloud SaaS | Vercel Rival | Free Tier Bandwidth & Seat Cap | signal | signal | 98/100 | 97% | PASS |
| EV-13 | Q-Commerce | Zepto | Homepage Hero Banner & Holiday Theme | noise | noise | 12/100 | 84% | PASS |
| EV-14 | Q-Commerce | Swiggy Instamart | Blog Redesign & Footer Links | noise | noise | 12/100 | 84% | PASS |
| EV-15 | B2B DevTools | Linear | Docs Favicon & Padding Tweak | noise | noise | 12/100 | 84% | PASS |
| EV-16 | B2B DevTools | Plane | Award Badge & Podcast Recap | noise | noise | 12/100 | 84% | PASS |
| EV-17 | Indian Fintech | Cashfree | Cookie Banner & Privacy Footer | noise | noise | 12/100 | 76% | PASS |
| EV-18 | Indian Fintech | PhonePe PG | Event Sponsor Booth Press Release | noise | noise | 12/100 | 76% | PASS |
| EV-19 | AI Voice | Bolna | Team Photo & Office Manager Posting | noise | noise | 12/100 | 84% | PASS |
| EV-20 | B2B DevTools | Jira | README Formatting & Dependency Bump | noise | noise | 22/100 | 84% | PASS |

## Multi-Agent Debate & Constraint Compliance Scenarios

| Scenario | Profile | Expected Stance | Actual Stance | Confidence | Deepening | Latency | Result |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| DB-01 | Indian Q-Commerce (Series A / Balanced / 16mo) | Balanced Counter-Play | Balanced Counter-Play | 95% | No | 5.04ms | PASS |
| DB-02 | B2B DevTools (Seed / Growth / 14mo) | Targeted Offense | Targeted Offense | 95% | No | 0.55ms | PASS |
| DB-03 | Indian Fintech (Series A / Margin / 18mo) | Disciplined Defense | Disciplined Defense | 95% | No | 0.49ms | PASS |
| DB-04 | AI Voice Startups (Growth / Growth / 22mo) | Targeted Offense | Targeted Offense | 95% | No | 0.43ms | PASS |
| DB-05 | Low-Runway Override Guardrail (Seed / Growth / 7mo runway) | Disciplined Defense | Disciplined Defense | 95% | No | 0.43ms | PASS |
| DB-06 | Low-Confidence Single Rumor Deepening Loop Trigger | Balanced Counter-Play | Balanced Counter-Play | 80% | Triggered | 0.25ms | PASS |
