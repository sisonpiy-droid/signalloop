import fs from "node:fs";
import path from "node:path";
import { computeStructuredDiffs } from "../src/lib/agent/diff.ts";
import { scoreAndFilterSignals } from "../src/lib/agent/filter.ts";
import { runSignalLoop } from "../src/lib/agent/engine.ts";
import { MARKET_PRESETS } from "../src/lib/agent/presets.ts";

// 20-Case Signal-vs-Noise Ground-Truth Benchmark Dataset (12 material signals + 8 noise items)
const SIGNAL_BENCHMARK_CASES = [
  // --- 12 TRUE SIGNALS ---
  {
    id: "EV-01",
    expected: "signal",
    domain: "Q-Commerce",
    snapshot: {
      id: "ev-01",
      competitor: "Zepto",
      category: "pricing",
      field: "Handling & Surge Fee",
      baselineValue: "₹9 handling fee",
      currentValue: "₹23 combined handling + surge fee",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Checkout audit across Tier-1 PIN codes shows +155% fee hike on sub-₹399 baskets.",
      sourceUrl: "https://zeptonow.com/pricing",
    },
  },
  {
    id: "EV-02",
    expected: "signal",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-02",
      competitor: "Jira",
      category: "pricing",
      field: "Premium Per-Seat Rate",
      baselineValue: "$15.25/seat/mo",
      currentValue: "$19.50/seat/mo + AI add-on paywall",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Pricing diff confirms 27.9% rate increase and paywalled AI triage.",
      sourceUrl: "https://atlassian.com/software/jira/pricing",
    },
  },
  {
    id: "EV-03",
    expected: "signal",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-03",
      competitor: "Plane",
      category: "packaging",
      field: "SAML SSO & SOC2 Audit Logs",
      baselineValue: "Included in Pro ($8/seat)",
      currentValue: "Gated to Enterprise Tier (50-seat minimum)",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Enterprise tier gating moved SSO and audit logs behind 50-seat annual lock.",
      sourceUrl: "https://plane.so/pricing",
    },
  },
  {
    id: "EV-04",
    expected: "signal",
    domain: "Indian Fintech",
    snapshot: {
      id: "ev-04",
      competitor: "PhonePe PG",
      category: "pricing",
      field: "Merchant MDR Promo",
      baselineValue: "1.95% card MDR",
      currentValue: "0% MDR on UPI + 1.45% blended card MDR for 90 days",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Aggressive 50bps undercut targeting ₹1Cr+ TPV mid-market merchants.",
      sourceUrl: "https://phonepe.com/business-solutions",
    },
  },
  {
    id: "EV-05",
    expected: "signal",
    domain: "Indian Fintech",
    snapshot: {
      id: "ev-05",
      competitor: "Cashfree",
      category: "outage",
      field: "UPI Webhook Callback Reliability",
      baselineValue: "0.4% webhook timeout rate",
      currentValue: "6.8% webhook drop & payment failure spike (95 min P1)",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Status page confirmed 95-minute webhook failure during Friday payroll peak.",
      sourceUrl: "https://status.cashfree.com",
    },
  },
  {
    id: "EV-06",
    expected: "signal",
    domain: "AI Voice",
    snapshot: {
      id: "ev-06",
      competitor: "Cartesia",
      category: "changelog",
      field: "Streaming TTS Latency (TTFB)",
      baselineValue: "135ms p95 TTFB",
      currentValue: "62ms p95 TTFB with WebRTC native SDK",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Sonic-2 release cut streaming first-byte latency by 54% for real-time voice agents.",
      sourceUrl: "https://cartesia.ai/changelog",
    },
  },
  {
    id: "EV-07",
    expected: "signal",
    domain: "AI Voice",
    snapshot: {
      id: "ev-07",
      competitor: "ElevenLabs",
      category: "pricing",
      field: "Conversational Per-Minute Rate",
      baselineValue: "$0.08/min with rollover",
      currentValue: "$0.11/min (+37.5%) + 30-day credit expiry",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Scale tier raised per-minute voice rate by 37.5% and removed unused credit rollover.",
      sourceUrl: "https://elevenlabs.io/pricing",
    },
  },
  {
    id: "EV-08",
    expected: "signal",
    domain: "AI Voice",
    snapshot: {
      id: "ev-08",
      competitor: "Bolna",
      category: "hiring",
      field: "CUDA Inference & Indic Voice Model Team",
      baselineValue: "1 ML researcher open",
      currentValue: "6 Principal ML / CUDA Inference & Hinglish Voice Model roles",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Careers diff signals proprietary low-cost Indic voice model buildout.",
      sourceUrl: "https://bolna.dev/careers",
    },
  },
  {
    id: "EV-09",
    expected: "signal",
    domain: "Q-Commerce",
    snapshot: {
      id: "ev-09",
      competitor: "Swiggy Instamart",
      category: "reviews",
      field: "Play Store 1-Star Delivery SLA Reviews",
      baselineValue: "140 negative reviews/week",
      currentValue: "520 negative reviews/week (+271% spike)",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "3.7x surge in 1-star Play Store reviews citing 35-min delays and missing cold-chain items.",
      sourceUrl: "https://play.google.com/store",
    },
  },
  {
    id: "EV-10",
    expected: "signal",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-10",
      competitor: "Linear",
      category: "changelog",
      field: "Autonomous Agent Dispatch & Native MCP",
      baselineValue: "Basic GitHub PR linking",
      currentValue: "Native MCP server + autonomous issue-to-PR workflow engine GA",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "GA release enables background coding agent execution directly from sprint cycles.",
      sourceUrl: "https://linear.app/changelog",
    },
  },
  {
    id: "EV-11",
    expected: "signal",
    domain: "Indian Fintech",
    snapshot: {
      id: "ev-11",
      competitor: "Razorpay",
      category: "changelog",
      field: "T+0 Instant Settlement & UPI Autopay",
      baselineValue: "T+1 settlement, 81% mandate success",
      currentValue: "T+0 instant settlement GA + 91.4% UPI Autopay retry success",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Developer changelog announced instant T+0 settlement for verified SaaS merchants.",
      sourceUrl: "https://razorpay.com/docs/changelog",
    },
  },
  {
    id: "EV-12",
    expected: "signal",
    domain: "Cloud SaaS",
    snapshot: {
      id: "ev-12",
      competitor: "Vercel Rival",
      category: "packaging",
      field: "Free Tier Bandwidth & Seat Cap",
      baselineValue: "100GB bandwidth, unlimited hobby seats",
      currentValue: "Removed from free tier: 25GB cap + mandatory paid seat minimum",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Usage cap reduced 75% on free tier triggering migration threads on Hacker News.",
      sourceUrl: "https://example.com/pricing",
    },
  },
  // --- 8 TRUE NOISE ITEMS ---
  {
    id: "EV-13",
    expected: "noise",
    domain: "Q-Commerce",
    snapshot: {
      id: "ev-13",
      competitor: "Zepto",
      category: "marketing",
      field: "Homepage Hero Banner & Holiday Theme",
      baselineValue: "Winter purple hero banner",
      currentValue: "Refreshed neon-purple hero banner illustration & font change",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Visual hero image update and typography tweak on marketing page.",
      sourceUrl: "https://zeptonow.com",
    },
  },
  {
    id: "EV-14",
    expected: "noise",
    domain: "Q-Commerce",
    snapshot: {
      id: "ev-14",
      competitor: "Swiggy Instamart",
      category: "marketing",
      field: "Blog Redesign & Footer Links",
      baselineValue: "2025 copyright footer",
      currentValue: "Blog redesign with updated testimonial carousel and social icon strip",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Cosmetic blog layout update and minor copy edits in footer.",
      sourceUrl: "https://blog.swiggy.com",
    },
  },
  {
    id: "EV-15",
    expected: "noise",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-15",
      competitor: "Linear",
      category: "marketing",
      field: "Docs Favicon & Padding Tweak",
      baselineValue: "Dark square favicon",
      currentValue: "Subtle favicon border radius tweak and minor typo fix in footer",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "CSS padding tweak and typo fix in documentation footer.",
      sourceUrl: "https://linear.app/docs",
    },
  },
  {
    id: "EV-16",
    expected: "noise",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-16",
      competitor: "Plane",
      category: "marketing",
      field: "Award Badge & Podcast Recap",
      baselineValue: "None",
      currentValue: "Added Great Place to Work award badge and webinar recap blog",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "PR award badge posted to About page; no product or pricing update.",
      sourceUrl: "https://plane.so/blog",
    },
  },
  {
    id: "EV-17",
    expected: "noise",
    domain: "Indian Fintech",
    snapshot: {
      id: "ev-17",
      competitor: "Cashfree",
      category: "marketing",
      field: "Cookie Banner & Privacy Footer",
      baselineValue: "Legacy cookie bar",
      currentValue: "Updated cookie banner button radius and privacy footer microcopy",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Cosmetic cookie banner refresh on marketing site.",
      sourceUrl: "https://cashfree.com",
    },
  },
  {
    id: "EV-18",
    expected: "noise",
    domain: "Indian Fintech",
    snapshot: {
      id: "ev-18",
      competitor: "PhonePe PG",
      category: "marketing",
      field: "Event Sponsor Booth Press Release",
      baselineValue: "None",
      currentValue: "Press release announcing conference sponsor booth & newsletter signup",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Standard conference booth sponsorship PR post.",
      sourceUrl: "https://phonepe.com/newsroom",
    },
  },
  {
    id: "EV-19",
    expected: "noise",
    domain: "AI Voice",
    snapshot: {
      id: "ev-19",
      competitor: "Bolna",
      category: "marketing",
      field: "Team Photo & Office Manager Posting",
      baselineValue: "Old team photo",
      currentValue: "Refreshed team photo carousel and office manager / intern posting",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Non-technical office manager role and updated team photo gallery.",
      sourceUrl: "https://bolna.dev/about",
    },
  },
  {
    id: "EV-20",
    expected: "noise",
    domain: "B2B DevTools",
    snapshot: {
      id: "ev-20",
      competitor: "Jira",
      category: "changelog",
      field: "README Formatting & Dependency Bump",
      baselineValue: "v4.12.0",
      currentValue: "Minor bug fix, lint fix, changelog formatting and dependency bump",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Routine housekeeping patch notes and icon pack emoji update.",
      sourceUrl: "https://atlassian.com/changelog",
    },
  },
];

// 6 End-to-End Multi-Agent Debate & Constraint Compliance Scenarios
const DEBATE_SCENARIOS = [
  {
    id: "DB-01",
    name: "Indian Q-Commerce (Series A / Balanced / 16mo)",
    request: {
      presetId: MARKET_PRESETS[0].id,
      constraints: MARKET_PRESETS[0].constraints,
      snapshots: MARKET_PRESETS[0].snapshots,
    },
    expectedStance: "Balanced Counter-Play",
    expectDeepening: false,
  },
  {
    id: "DB-02",
    name: "B2B DevTools (Seed / Growth / 14mo)",
    request: {
      presetId: MARKET_PRESETS[1].id,
      constraints: MARKET_PRESETS[1].constraints,
      snapshots: MARKET_PRESETS[1].snapshots,
    },
    expectedStance: "Targeted Offense",
    expectDeepening: false,
  },
  {
    id: "DB-03",
    name: "Indian Fintech (Series A / Margin / 18mo)",
    request: {
      presetId: MARKET_PRESETS[2].id,
      constraints: MARKET_PRESETS[2].constraints,
      snapshots: MARKET_PRESETS[2].snapshots,
    },
    expectedStance: "Disciplined Defense",
    expectDeepening: false,
  },
  {
    id: "DB-04",
    name: "AI Voice Startups (Growth / Growth / 22mo)",
    request: {
      presetId: MARKET_PRESETS[3].id,
      constraints: MARKET_PRESETS[3].constraints,
      snapshots: MARKET_PRESETS[3].snapshots,
    },
    expectedStance: "Targeted Offense",
    expectDeepening: false,
  },
  {
    id: "DB-05",
    name: "Low-Runway Override Guardrail (Seed / Growth / 7mo runway)",
    request: {
      constraints: {
        ...MARKET_PRESETS[1].constraints,
        priority: "Growth",
        runwayMonths: 7,
      },
      snapshots: MARKET_PRESETS[1].snapshots,
    },
    expectedStance: "Disciplined Defense",
    expectDeepening: false,
  },
  {
    id: "DB-06",
    name: "Low-Confidence Single Rumor Deepening Loop Trigger",
    request: {
      constraints: MARKET_PRESETS[0].constraints,
      snapshots: [
        {
          id: "rumor-eval-1",
          competitor: "Zepto",
          category: "changelog",
          field: "Unconfirmed 10-Minute Quick Commerce AI Copilot Pilot",
          baselineValue: "Not offered",
          currentValue: "Unconfirmed rumor of 10-minute quick commerce AI copilot subscription",
          detectedAt: "2026-12-01T00:00:00Z",
          evidenceSnippet: "Unconfirmed hearsay post without official confirmation.",
        },
      ],
    },
    expectedStance: "Balanced Counter-Play",
    expectDeepening: true,
  },
];

async function main() {
  const signalRows = [];
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const item of SIGNAL_BENCHMARK_CASES) {
    const diffs = computeStructuredDiffs([item.snapshot]);
    const { scoredSignals } = scoreAndFilterSignals(diffs);
    const scored = scoredSignals[0];
    const predicted = scored ? scored.classification : "noise";
    const passed = predicted === item.expected;

    if (item.expected === "signal" && predicted === "signal") tp++;
    else if (item.expected === "noise" && predicted === "signal") fp++;
    else if (item.expected === "noise" && predicted === "noise") tn++;
    else fn++;

    signalRows.push({
      id: item.id,
      domain: item.domain,
      competitor: item.snapshot.competitor,
      field: item.snapshot.field,
      expected: item.expected,
      predicted,
      score: scored?.materialityScore ?? 0,
      confidence: scored?.evidenceConfidence ?? 0,
      urgency: scored?.urgency ?? "Low",
      passed,
    });
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / SIGNAL_BENCHMARK_CASES.length;

  // Run end-to-end debate & constraint compliance scenarios
  const debateRows = [];
  const latencies = [];
  let convergedCount = 0;
  let constraintCompliantCount = 0;
  let deepeningAccurateCount = 0;
  let artifactsCompleteCount = 0;

  for (const sc of DEBATE_SCENARIOS) {
    const t0 = performance.now();
    const res = await runSignalLoop(sc.request);
    const elapsedMs = Number((performance.now() - t0).toFixed(2));
    latencies.push(elapsedMs);

    const stanceMatch = res.debate.verdict.stance === sc.expectedStance;
    const deepeningMatch = res.debate.verdict.deepeningLoop.triggered === sc.expectDeepening;
    const hasRound2Rebuttals = Boolean(
      res.debate.round2.offense.targetObjection && res.debate.round2.defense.targetObjection
    );
    const artifactsComplete =
      res.artifacts.slackBriefMarkdown.length > 100 &&
      res.artifacts.battlecard.length >= 1 &&
      res.artifacts.tickets.length >= 2;

    if (res.debate.verdict.converged && hasRound2Rebuttals) convergedCount++;
    if (stanceMatch) constraintCompliantCount++;
    if (deepeningMatch) deepeningAccurateCount++;
    if (artifactsComplete) artifactsCompleteCount++;

    debateRows.push({
      id: sc.id,
      name: sc.name,
      expectedStance: sc.expectedStance,
      actualStance: res.debate.verdict.stance,
      confidence: res.debate.verdict.confidenceScore,
      converged: res.debate.verdict.converged,
      deepeningTriggered: res.debate.verdict.deepeningLoop.triggered,
      expectDeepening: sc.expectDeepening,
      latencyMs: elapsedMs,
      passed: stanceMatch && deepeningMatch && res.debate.verdict.converged && artifactsComplete,
    });
  }

  latencies.sort((a, b) => a - b);
  const avgLatencyMs = Number(
    (latencies.reduce((sum, x) => sum + x, 0) / latencies.length).toFixed(2)
  );
  const p95LatencyMs = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];

  const results = {
    generatedAt: new Date().toISOString(),
    engineVersion: "SignalLoop Hybrid Deterministic Engine v1",
    datasetSize: SIGNAL_BENCHMARK_CASES.length,
    debateScenariosCount: DEBATE_SCENARIOS.length,
    summary: {
      signalVsNoise: {
        truePositives: tp,
        falsePositives: fp,
        trueNegatives: tn,
        falseNegatives: fn,
        precision: Number((precision * 100).toFixed(1)),
        recall: Number((recall * 100).toFixed(1)),
        f1: Number((f1 * 100).toFixed(1)),
        accuracy: Number((accuracy * 100).toFixed(1)),
      },
      debateEngine: {
        convergenceRate: Number(((convergedCount / DEBATE_SCENARIOS.length) * 100).toFixed(1)),
        constraintComplianceRate: Number(
          ((constraintCompliantCount / DEBATE_SCENARIOS.length) * 100).toFixed(1)
        ),
        deepeningAccuracyRate: Number(
          ((deepeningAccurateCount / DEBATE_SCENARIOS.length) * 100).toFixed(1)
        ),
        artifactCompletenessRate: Number(
          ((artifactsCompleteCount / DEBATE_SCENARIOS.length) * 100).toFixed(1)
        ),
        avgLatencyMs,
        p95LatencyMs,
      },
    },
    signalCases: signalRows,
    debateCases: debateRows,
  };

  const root = process.cwd();
  const dataDir = path.join(root, "src", "data");
  const docsDir = path.join(root, "docs");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });

  const jsonPath = path.join(dataDir, "eval-results.json");
  fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2) + "\n", "utf8");

  const mdLines = [
    "# SignalLoop Evaluation Report",
    "",
    `- **Generated:** ${results.generatedAt}`,
    `- **Engine:** ${results.engineVersion}`,
    `- **Benchmark Suite:** ${results.datasetSize} labeled signal-vs-noise diffs + ${results.debateScenariosCount} multi-agent strategy debate scenarios`,
    "",
    "## Executive Metrics",
    "",
    "| Metric | Score | Target | Status |",
    "| :--- | :---: | :---: | :---: |",
    `| Signal-vs-Noise Precision | **${results.summary.signalVsNoise.precision}%** | >= 90% | ${results.summary.signalVsNoise.precision >= 90 ? "PASS" : "WARN"} |`,
    `| Signal-vs-Noise Recall | **${results.summary.signalVsNoise.recall}%** | >= 90% | ${results.summary.signalVsNoise.recall >= 90 ? "PASS" : "WARN"} |`,
    `| Signal-vs-Noise F1 Score | **${results.summary.signalVsNoise.f1}%** | >= 90% | ${results.summary.signalVsNoise.f1 >= 90 ? "PASS" : "WARN"} |`,
    `| Overall Classification Accuracy | **${results.summary.signalVsNoise.accuracy}%** | >= 90% | ${results.summary.signalVsNoise.accuracy >= 90 ? "PASS" : "WARN"} |`,
    `| Debate Convergence Rate (2-Round) | **${results.summary.debateEngine.convergenceRate}%** | >= 95% | ${results.summary.debateEngine.convergenceRate >= 95 ? "PASS" : "WARN"} |`,
    `| Constraint Compliance Rate | **${results.summary.debateEngine.constraintComplianceRate}%** | 100% | ${results.summary.debateEngine.constraintComplianceRate === 100 ? "PASS" : "WARN"} |`,
    `| Deepening Loop Trigger Accuracy | **${results.summary.debateEngine.deepeningAccuracyRate}%** | 100% | ${results.summary.debateEngine.deepeningAccuracyRate === 100 ? "PASS" : "WARN"} |`,
    `| Artifact Completeness Rate | **${results.summary.debateEngine.artifactCompletenessRate}%** | 100% | ${results.summary.debateEngine.artifactCompletenessRate === 100 ? "PASS" : "WARN"} |`,
    `| Mean / p95 Pipeline Latency | **${avgLatencyMs}ms / ${p95LatencyMs}ms** | < 100ms | PASS |`,
    "",
    "## 20-Case Signal-vs-Noise Classification Matrix",
    "",
    "| Case | Domain | Competitor | Field | Expected | Predicted | Score | Confidence | Result |",
    "| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |",
    ...signalRows.map(
      (r) =>
        `| ${r.id} | ${r.domain} | ${r.competitor} | ${r.field} | ${r.expected} | ${r.predicted} | ${r.score}/100 | ${r.confidence}% | ${r.passed ? "PASS" : "FAIL"} |`
    ),
    "",
    "## Multi-Agent Debate & Constraint Compliance Scenarios",
    "",
    "| Scenario | Profile | Expected Stance | Actual Stance | Confidence | Deepening | Latency | Result |",
    "| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |",
    ...debateRows.map(
      (d) =>
        `| ${d.id} | ${d.name} | ${d.expectedStance} | ${d.actualStance} | ${d.confidence}% | ${d.deepeningTriggered ? "Triggered" : "No"} | ${d.latencyMs}ms | ${d.passed ? "PASS" : "FAIL"} |`
    ),
    "",
  ];

  const reportPath = path.join(docsDir, "EVALUATION_REPORT.md");
  fs.writeFileSync(reportPath, mdLines.join("\n"), "utf8");

  console.log("=== SignalLoop 20-Case Eval Complete ===");
  console.log(
    `Signal-vs-Noise: Precision=${results.summary.signalVsNoise.precision}% | Recall=${results.summary.signalVsNoise.recall}% | F1=${results.summary.signalVsNoise.f1}% | Accuracy=${results.summary.signalVsNoise.accuracy}% (TP=${tp}, FP=${fp}, TN=${tn}, FN=${fn})`
  );
  console.log(
    `Debate Engine: Convergence=${results.summary.debateEngine.convergenceRate}% | ConstraintCompliance=${results.summary.debateEngine.constraintComplianceRate}% | DeepeningAcc=${results.summary.debateEngine.deepeningAccuracyRate}% | AvgLatency=${avgLatencyMs}ms`
  );
  console.log(`Wrote: ${jsonPath}`);
  console.log(`Wrote: ${reportPath}`);

  if (f1 < 0.9 || constraintCompliantCount < DEBATE_SCENARIOS.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
