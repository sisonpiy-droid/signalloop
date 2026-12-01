import test from "node:test";
import assert from "node:assert/strict";
import { computeStructuredDiffs } from "../src/lib/agent/diff.ts";
import { scoreAndFilterSignals } from "../src/lib/agent/filter.ts";
import { correlateStrategicPatterns } from "../src/lib/agent/correlator.ts";
import { runDeterministicDebate } from "../src/lib/agent/debate.ts";
import { runSignalLoop } from "../src/lib/agent/engine.ts";
import { MARKET_PRESETS } from "../src/lib/agent/presets.ts";

test("Watcher & Diff Agent computes exact quantitative deltas and skips unchanged items", () => {
  const diffs = computeStructuredDiffs([
    {
      id: "d-1",
      competitor: "Zepto",
      category: "pricing",
      field: "Handling Fee",
      baselineValue: "₹10 handling fee",
      currentValue: "₹15 handling fee",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Checkout fee increased from ₹10 to ₹15.",
    },
    {
      id: "d-unchanged",
      competitor: "Blinkit",
      category: "pricing",
      field: "Delivery Fee",
      baselineValue: "₹25",
      currentValue: "₹25",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Unchanged",
    },
    {
      id: "d-added",
      competitor: "Plane",
      category: "packaging",
      field: "Enterprise SSO",
      baselineValue: "None",
      currentValue: "Enterprise tier 50-seat minimum",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "New SSO enterprise floor added.",
    },
  ]);

  assert.equal(diffs.length, 2);
  assert.equal(diffs[0].deltaPercent, 50);
  assert.equal(diffs[0].changeType, "modified");
  assert.equal(diffs[1].changeType, "added");
});

test("Signal-vs-Noise Filter separates material moves from cosmetic noise AND exposes 4-factor Feature Attribution", () => {
  for (const preset of MARKET_PRESETS) {
    const diffs = computeStructuredDiffs(preset.snapshots);
    const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);

    assert.ok(
      materialSignals.length >= 3,
      `${preset.id} should surface >=3 material signals, got ${materialSignals.length}`
    );
    assert.ok(
      filteredNoise.length >= 2,
      `${preset.id} should filter >=2 noise items, got ${filteredNoise.length}`
    );

    for (const sig of materialSignals) {
      assert.ok(sig.materialityScore >= 55, `${sig.id} scored ${sig.materialityScore}`);
      assert.notEqual(sig.category, "marketing");
      assert.ok(sig.attribution.revenueImpact >= 0 && sig.attribution.revenueImpact <= 100);
      assert.ok(sig.attribution.moatThreat >= 0 && sig.attribution.moatThreat <= 100);
      assert.ok(sig.attribution.executionVelocity >= 0 && sig.attribution.executionVelocity <= 100);
      assert.ok(sig.attribution.evidenceStrength >= 0 && sig.attribution.evidenceStrength <= 100);
      assert.ok(sig.attribution.dominantDriver.length > 0);
      assert.ok(sig.attribution.explanation.length > 10);
    }
    for (const noise of filteredNoise) {
      assert.ok(noise.materialityScore < 55, `${noise.id} scored ${noise.materialityScore}`);
      assert.ok(noise.attribution.noisePenalty <= 0);
    }
  }
});

test("Cross-Signal Pattern Correlator detects Coordinated Upmarket Pivot across Pricing + Hiring + SOC2 Changelog", () => {
  const diffs = computeStructuredDiffs([
    {
      id: "up-1",
      competitor: "ApexCloud",
      category: "pricing",
      field: "Pro Per-Seat Rate",
      baselineValue: "$18/seat",
      currentValue: "$25/seat (+38.9% price hike)",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Pricing page audit shows +38.9% hike on Pro seats.",
      sourceUrl: "https://apexcloud.example.com/pricing",
    },
    {
      id: "up-2",
      competitor: "ApexCloud",
      category: "hiring",
      field: "Enterprise AE Pod & Regional VP Hiring",
      baselineValue: "2 enterprise roles",
      currentValue: "12 Enterprise AE Pod & Solution Architect roles",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Careers page shows aggressive enterprise sales pod buildout.",
      sourceUrl: "https://apexcloud.example.com/careers",
    },
    {
      id: "up-3",
      competitor: "ApexCloud",
      category: "changelog",
      field: "SOC2 Type II & SAML SSO Enterprise Release",
      baselineValue: "Standard OAuth",
      currentValue: "SOC 2 Type II + SAML SSO gated to Enterprise Tier (50-seat min)",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Changelog launched SOC2 Type II + SSO locked behind Enterprise tier.",
      sourceUrl: "https://apexcloud.example.com/changelog",
    },
  ]);

  const { materialSignals } = scoreAndFilterSignals(diffs);
  const { patterns, headlinePattern } = correlateStrategicPatterns(materialSignals);

  assert.ok(patterns.length >= 1);
  assert.ok(
    patterns.some((p) => p.archetype === "upmarket-pivot"),
    "Should detect Coordinated Upmarket Pivot pattern"
  );
  assert.ok(headlinePattern.threatScore >= 75 && headlinePattern.threatScore <= 100);
  assert.ok(headlinePattern.supportingSignalIds.length >= 2);
  assert.ok(headlinePattern.channelsCorrelated.length >= 2);
});

test("3-Agent Strategy Debate includes Field Reality challenging BOTH Offense & Defense and enforces Runway/Priority constraints", () => {
  const preset = MARKET_PRESETS[1]; // B2B DevTools
  const diffs = computeStructuredDiffs(preset.snapshots);
  const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);

  const growthDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...preset.constraints,
    priority: "Growth",
    runwayMonths: 18,
  });
  assert.equal(growthDebate.verdict.stance, "Targeted Offense");
  assert.ok(growthDebate.round1.fieldReality.thesis.length > 40);
  assert.deepEqual(growthDebate.round1.fieldReality.challengesAgents, ["Offense", "Defense"]);
  assert.ok(growthDebate.round2.offense.targetObjection);
  assert.ok(growthDebate.round2.defense.targetObjection);
  assert.ok(growthDebate.round2.fieldReality.targetObjection);
  assert.ok(growthDebate.verdict.winningPoints.fieldReality.length >= 1);

  const marginDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...preset.constraints,
    priority: "Margin",
    runwayMonths: 18,
  });
  assert.equal(marginDebate.verdict.stance, "Disciplined Defense");

  const lowRunwayDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...preset.constraints,
    priority: "Growth",
    runwayMonths: 7,
  });
  assert.equal(
    lowRunwayDebate.verdict.stance,
    "Disciplined Defense",
    "Sub-10mo runway must override Growth into Disciplined Defense"
  );

  // Verify 90-day scenario monotonicity and runway sensitivity
  const [aggHigh, balHigh, holdHigh] = growthDebate.verdict.scenarios;
  const [aggLow, , holdLow] = lowRunwayDebate.verdict.scenarios;

  assert.equal(aggHigh.recommended, true);
  assert.equal(holdLow.recommended, true);
  assert.ok(aggHigh.engWeeks > balHigh.engWeeks && balHigh.engWeeks > holdHigh.engWeeks);
  assert.ok(aggHigh.riskScore > balHigh.riskScore && balHigh.riskScore > holdHigh.riskScore);
  assert.ok(aggHigh.cacDeltaPct > balHigh.cacDeltaPct && balHigh.cacDeltaPct > holdHigh.cacDeltaPct);
  assert.ok(
    aggLow.riskScore > aggHigh.riskScore,
    "Low runway (7m) must raise Aggressive Counter risk score vs healthy runway (18m)"
  );
});

test("Deepening Loop triggers when single low-confidence rumor signal yields initialConfidence < 80%", () => {
  const diffs = computeStructuredDiffs([
    {
      id: "rumor-1",
      competitor: "RivalX",
      category: "changelog",
      field: "AI Copilot Beta",
      baselineValue: "No AI assistant",
      currentValue: "Unconfirmed AI copilot beta rumor",
      detectedAt: "2026-12-01T00:00:00Z",
      evidenceSnippet: "Unconfirmed rumor from hearsay tweet.",
    },
  ]);
  const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);
  assert.equal(materialSignals.length, 1);

  const debate = runDeterministicDebate(
    materialSignals,
    filteredNoise,
    MARKET_PRESETS[0].constraints
  );

  assert.equal(debate.verdict.deepeningLoop.triggered, true);
  assert.ok(debate.verdict.deepeningLoop.initialConfidence < 80);
  assert.ok(
    debate.verdict.deepeningLoop.finalConfidence >
      debate.verdict.deepeningLoop.initialConfidence
  );
  assert.ok(debate.verdict.deepeningLoop.additionalChecks.length >= 1);
});

test("End-to-end 7-Node V2 runSignalLoop produces 4 Board-Ready Artifacts, RICE backlog, Trap Questions & Node Telemetry", async () => {
  const result = await runSignalLoop({
    constraints: {
      companyName: "NovaGrid",
      stage: "Seed",
      priority: "Growth",
      runwayMonths: 14,
      teamSize: 10,
      primaryKpi: "Paid Workspace Conversions",
      targetSegment: "Mid-market Data Engineering Teams",
    },
    snapshots: [
      {
        id: "custom-1",
        competitor: "SnowPulse",
        category: "pricing",
        field: "Compute Credit Price",
        baselineValue: "$2.00/credit",
        currentValue: "$2.60/credit (+30% price hike)",
        detectedAt: "2026-12-01T00:00:00Z",
        evidenceSnippet: "SnowPulse updated pricing page raising Standard tier compute credits by 30%.",
        sourceUrl: "https://snowpulse.example.com/pricing",
      },
      {
        id: "custom-2",
        competitor: "SnowPulse",
        category: "marketing",
        field: "Logo Color Refresh",
        baselineValue: "Blue logo SVG",
        currentValue: "Teal logo SVG with refreshed footer links",
        detectedAt: "2026-12-01T00:00:00Z",
        evidenceSnippet: "Cosmetic logo refresh and footer link reorder.",
      },
    ],
    llmConfig: {
      provider: "openai",
      apiKey: "",
    },
  });

  assert.equal(result.engineVersion, "2.0.0");
  assert.equal(result.mode, "hybrid-deterministic");
  assert.equal(result.materialSignals.length, 1);
  assert.equal(result.filteredNoise.length, 1);
  assert.equal(result.telemetry.nodes.length, 7);
  assert.equal(result.telemetry.agentCount, 3);
  assert.equal(result.telemetry.debateRounds, 2);
  assert.ok(result.telemetry.totalTokensEstimate > 0);
  assert.equal(result.telemetry.confidenceProgression.length, 7);

  // 4 Board-Ready Artifacts checks
  assert.ok(result.artifacts.slackBriefMarkdown.includes("NovaGrid"));
  assert.ok(result.artifacts.slackBriefMarkdown.includes("SnowPulse"));
  assert.ok(result.artifacts.boardMemoMarkdown.includes("# Board Competitive Intelligence Memo"));
  assert.ok(result.artifacts.battlecard.length >= 1);
  assert.ok(result.artifacts.battlecard[0].trapSettingQuestions.length >= 2);
  assert.ok(result.artifacts.tickets.length >= 3);
  // Verify RICE sorting descending
  for (let i = 1; i < result.artifacts.tickets.length; i++) {
    assert.ok(
      result.artifacts.tickets[i - 1].riceScore >= result.artifacts.tickets[i].riceScore,
      "RICE backlog must be sorted descending by riceScore"
    );
  }
  assert.equal(result.artifacts.jiraLinearExport.schema, "signalloop-backlog-v2");
  assert.equal(result.artifacts.jiraLinearExport.issues.length, result.artifacts.tickets.length);
});
