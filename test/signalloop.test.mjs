import test from "node:test";
import assert from "node:assert/strict";
import { computeStructuredDiffs } from "../src/lib/agent/diff.ts";
import { scoreAndFilterSignals } from "../src/lib/agent/filter.ts";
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

test("Signal-vs-Noise Filter separates material moves from cosmetic PR noise across all 4 presets", () => {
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
    }
    for (const noise of filteredNoise) {
      assert.ok(noise.materialityScore < 55, `${noise.id} scored ${noise.materialityScore}`);
    }
  }
});

test("Multi-Agent Strategy Debate respects company constraints across Growth, Margin, and Low-Runway profiles", () => {
  const preset = MARKET_PRESETS[1]; // B2B DevTools
  const diffs = computeStructuredDiffs(preset.snapshots);
  const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);

  const growthDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...preset.constraints,
    priority: "Growth",
    runwayMonths: 18,
  });
  assert.equal(growthDebate.verdict.stance, "Targeted Offense");
  assert.ok(growthDebate.round2.offense.targetObjection);
  assert.ok(growthDebate.round2.defense.targetObjection);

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

test("End-to-end runSignalLoop produces complete artifacts for custom signals & falls back cleanly on invalid BYOK key", async () => {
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
      apiKey: "", // empty key stays cleanly on deterministic mode
    },
  });

  assert.equal(result.mode, "hybrid-deterministic");
  assert.equal(result.materialSignals.length, 1);
  assert.equal(result.filteredNoise.length, 1);
  assert.ok(result.artifacts.slackBriefMarkdown.includes("NovaGrid"));
  assert.ok(result.artifacts.slackBriefMarkdown.includes("SnowPulse"));
  assert.ok(result.artifacts.battlecard.length >= 1);
  assert.ok(result.artifacts.tickets.length >= 3);
  assert.equal(result.telemetry.debateRounds, 2);
});
