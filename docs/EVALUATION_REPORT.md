# SignalLoop V2 Evaluation Report

- **Generated:** 2026-12-01T05:21:46.312Z
- **Engine:** SignalLoop V2 War-Gaming Engine (7-Node / 3-Agent)
- **Benchmark Suite:** 24 labeled signal-vs-noise diffs (with 4-factor attribution) + 8 end-to-end 3-agent war-gaming, compound pattern & 90-day scenario cases

## Executive Metrics

| Metric | Score | Target | Status |
| :--- | :---: | :---: | :---: |
| Signal-vs-Noise Precision (24 cases) | **100%** | >= 90% | PASS |
| Signal-vs-Noise Recall (24 cases) | **100%** | >= 90% | PASS |
| Signal-vs-Noise F1 Score | **100%** | >= 90% | PASS |
| Overall Classification Accuracy | **100%** | >= 90% | PASS |
| 3-Agent Debate Convergence (2-Round) | **100%** | >= 95% | PASS |
| Field Reality Integration Rate | **100%** | 100% | PASS |
| Cross-Signal Pattern Correlation | **100%** | 100% | PASS |
| 90-Day Scenario Monotonicity | **100%** | 100% | PASS |
| Constraint Compliance Rate | **100%** | 100% | PASS |
| Deepening Loop Trigger Accuracy | **100%** | 100% | PASS |
| 4-Artifact & 7-Node Completeness | **100%** | 100% | PASS |
| Mean / p95 Pipeline Latency | **1.92ms / 7.5ms** | < 100ms | PASS |

## 24-Case Signal-vs-Noise & Attribution Matrix

| Case | Domain | Competitor | Field | Expected | Predicted | Score | Dominant Driver | Result |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| EV-01 | Q-Commerce | Zepto | Handling & Surge Fee | signal | signal | 93/100 | Revenue Impact (99/100) | PASS |
| EV-02 | B2B DevTools | Jira | Premium Per-Seat Rate | signal | signal | 97/100 | Revenue Impact (99/100) | PASS |
| EV-03 | B2B DevTools | Plane | SAML SSO & SOC2 Audit Logs | signal | signal | 98/100 | Revenue Impact (99/100) | PASS |
| EV-04 | Indian Fintech | PhonePe PG | Merchant MDR Promo | signal | signal | 93/100 | Revenue Impact (99/100) | PASS |
| EV-05 | Indian Fintech | Cashfree | UPI Webhook Callback Reliability | signal | signal | 95/100 | Revenue Impact (99/100) | PASS |
| EV-06 | AI Voice | Cartesia | Streaming TTS Latency (TTFB) | signal | signal | 91/100 | Moat Threat (99/100) | PASS |
| EV-07 | AI Voice | ElevenLabs | Conversational Per-Minute Rate | signal | signal | 95/100 | Revenue Impact (99/100) | PASS |
| EV-08 | AI Voice | Bolna | CUDA Inference & Indic Voice Model Team | signal | signal | 93/100 | Moat Threat (99/100) | PASS |
| EV-09 | Q-Commerce | Swiggy Instamart | Play Store 1-Star Delivery SLA Reviews | signal | signal | 94/100 | Revenue Impact (99/100) | PASS |
| EV-10 | B2B DevTools | Linear | Autonomous Agent Dispatch & Native MCP | signal | signal | 82/100 | Moat Threat (96/100) | PASS |
| EV-11 | Indian Fintech | Razorpay | T+0 Instant Settlement & UPI Autopay | signal | signal | 96/100 | Moat Threat (99/100) | PASS |
| EV-12 | Cloud SaaS | Vercel Rival | Free Tier Bandwidth & Seat Cap | signal | signal | 98/100 | Revenue Impact (99/100) | PASS |
| EV-13 | Q-Commerce | Zepto | Homepage Hero Banner & Holiday Theme | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |
| EV-14 | Q-Commerce | Swiggy Instamart | Blog Redesign & Footer Links | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |
| EV-15 | B2B DevTools | Linear | Docs Favicon & Padding Tweak | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |
| EV-16 | B2B DevTools | Plane | Award Badge & Podcast Recap | noise | noise | 12/100 | Cosmetic Noise Penalty (-28 pts) | PASS |
| EV-17 | Indian Fintech | Cashfree | Cookie Banner & Privacy Footer | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |
| EV-18 | Indian Fintech | PhonePe PG | Event Sponsor Booth Press Release | noise | noise | 12/100 | Cosmetic Noise Penalty (-28 pts) | PASS |
| EV-19 | AI Voice | Bolna | Team Photo & Office Manager Posting | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |
| EV-20 | B2B DevTools | Jira | README Formatting & Dependency Bump | noise | noise | 25/100 | Cosmetic Noise Penalty (-24 pts) | PASS |
| EV-21 | Enterprise SaaS | ApexCloud | SOC2 Type II & ISO 27001 Enterprise Compliance | signal | signal | 93/100 | Moat Threat (99/100) | PASS |
| EV-22 | Enterprise SaaS | ApexCloud | Enterprise Sales & Solution Architect Pod | signal | signal | 93/100 | Moat Threat (99/100) | PASS |
| EV-23 | Cloud Infra | DataPulse | EU-West Ingestion Pipeline P0 Outage | signal | signal | 95/100 | Revenue Impact (99/100) | PASS |
| EV-24 | Enterprise SaaS | Stripe Rival | Pricing Page Font & Card Shadow Polish | noise | noise | 12/100 | Cosmetic Noise Penalty (-45 pts) | PASS |

## 8-Case 3-Agent War-Gaming, Pattern & Scenario Monotonicity Suite

| Scenario | Profile | Compound Pattern | Expected Stance | Actual Stance | Conf | Monotonic | Deepening | Latency | Result |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| DB-01 | Indian Q-Commerce (Series A / Balanced / 16mo) | Coordinated Upmarket Pivot Detected (98) | Balanced Counter-Play | Balanced Counter-Play | 95% | YES | No | 7.5ms | PASS |
| DB-02 | B2B DevTools (Seed / Growth / 14mo) | Coordinated Upmarket Pivot Detected (98) | Targeted Offense | Targeted Offense | 93% | YES | No | 2.19ms | PASS |
| DB-03 | Indian Fintech (Series A / Margin / 18mo) | Predatory Promo Blitz & Category Bifurcation (98) | Disciplined Defense | Disciplined Defense | 95% | YES | No | 1.6ms | PASS |
| DB-04 | AI Voice Startups (Growth / Growth / 22mo) | Coordinated Upmarket Pivot Detected (98) | Targeted Offense | Targeted Offense | 95% | YES | No | 1.08ms | PASS |
| DB-05 | Low-Runway Override Guardrail (Seed / Growth / 7mo runway) | Coordinated Upmarket Pivot Detected (98) | Disciplined Defense | Disciplined Defense | 93% | YES | No | 0.97ms | PASS |
| DB-06 | Low-Confidence Single Rumor Deepening Loop Trigger | Single-Channel Tactical Shift (Zepto) (77) | Balanced Counter-Play | Balanced Counter-Play | 80% | YES | Triggered | 0.88ms | PASS |
| DB-07 | Coordinated Upmarket Pivot Pattern + 3-Agent Field Reality | Coordinated Upmarket Pivot Detected (98) | Balanced Counter-Play | Balanced Counter-Play | 94% | YES | No | 0.73ms | PASS |
| DB-08 | Pure Noise Baseline Defense + Scenario Monotonicity | Quiet Competitive Baseline (Zero Material Threats) (12) | Disciplined Defense | Disciplined Defense | 88% | YES | No | 0.44ms | PASS |
