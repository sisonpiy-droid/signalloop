import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeStructuredDiffs } from "../src/lib/agent/diff.ts";
import { scoreAndFilterSignals } from "../src/lib/agent/filter.ts";
import { correlateStrategicPatterns } from "../src/lib/agent/correlator.ts";
import { runDeterministicDebate } from "../src/lib/agent/debate.ts";
import { runSignalLoop } from "../src/lib/agent/engine.ts";
import { MARKET_PRESETS } from "../src/lib/agent/presets.ts";
import { parseHtmlSnapshot, diffSnapshots, structureRawIntelText } from "../src/lib/agent/snapshot.ts";
import { validateExternalUrl } from "../src/lib/agent/security.ts";
import { closeDatabase } from "../src/lib/platform/db.ts";
import {
  correlateWinLossWithSignals,
  evaluateStrategicInference,
  ingestRawWinLossBatch,
  ingestWinLossRecord,
  listWinLossForOrg,
  parseWinLossRawNotes,
} from "../src/lib/agent/winLossEngine.ts";
import {
  createDecisionJournalEntry,
  createStrategicExperiment,
  listLongitudinalSnapshots,
  listStrategyOpsForOrg,
  recordLongitudinalSnapshot,
  updateStrategicExperiment,
} from "../src/lib/agent/experiments.ts";
import {
  getSessionCookieName,
  inviteOrgMember,
  loginWithPassword,
  registerUserAndOrg,
  resolvePrincipal,
} from "../src/lib/platform/auth.ts";
import {
  controlRunLifecycle,
  createControlPlaneRun,
  listControlPlaneRuns,
  registerStepHandler,
  unregisterStepHandler,
} from "../src/lib/platform/controlPlane.ts";
import {
  auditEvidenceIntegrity,
  listEvidenceForPrincipal,
  recordEvidence,
} from "../src/lib/platform/evidence.ts";
import { searchOrgMemory } from "../src/lib/platform/memory.ts";
import { listOutcomesForOrg } from "../src/lib/platform/outcomes.ts";
import {
  hasRoleAtLeast,
  resetPlatformStoreCacheForTests,
} from "../src/lib/platform/store.ts";
import evalResults from "../src/data/eval-results.json" with { type: "json" };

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

const TEST_BENCHMARK_CONSTRAINTS = {
  companyName: "BenchmarkTestCo",
  stage: "Series A",
  priority: "Balanced",
  runwayMonths: 18,
  teamSize: 28,
  primaryKpi: "Net Revenue Retention & Competitive Win Rate",
  targetSegment: "Mid-market B2B Engineering Teams",
};

const TEST_BENCHMARK_SNAPSHOTS = [
  {
    id: "bench-1",
    competitor: "TestRivalA",
    category: "pricing",
    field: "Pro Tier Seat Price",
    baselineValue: "$14/seat",
    currentValue: "$22/seat (+57% price hike)",
    detectedAt: "2026-12-01T00:00:00Z",
    evidenceSnippet: "Pricing page audit detected +57% hike on Pro seats.",
    sourceUrl: "https://testrivala.example.com/pricing",
  },
  {
    id: "bench-2",
    competitor: "TestRivalA",
    category: "changelog",
    field: "Enterprise SAML SSO & SOC 2 Type II Gate",
    baselineValue: "Included in Pro tier",
    currentValue: "Moved SAML SSO & SOC 2 Type II exclusively to Enterprise tier (50-seat minimum)",
    detectedAt: "2026-12-01T00:00:00Z",
    evidenceSnippet: "Changelog moved SAML SSO and SOC 2 compliance behind Enterprise tier floor.",
    sourceUrl: "https://testrivala.example.com/changelog",
  },
  {
    id: "bench-3",
    competitor: "TestRivalA",
    category: "hiring",
    field: "Enterprise Sales Pod Expansion",
    baselineValue: "2 Enterprise AE openings",
    currentValue: "14 Enterprise AE, Regional VP & Solution Architect roles across EMEA/US",
    detectedAt: "2026-12-01T00:00:00Z",
    evidenceSnippet: "Careers page shows aggressive upmarket enterprise sales pod buildout.",
    sourceUrl: "https://testrivala.example.com/careers",
  },
  {
    id: "bench-4",
    competitor: "TestRivalA",
    category: "marketing",
    field: "Homepage Hero Gradient Refresh",
    baselineValue: "Blue gradient hero banner",
    currentValue: "Teal gradient hero banner with refreshed stock photography",
    detectedAt: "2026-12-01T00:00:00Z",
    evidenceSnippet: "Cosmetic homepage hero visual refresh.",
  },
  {
    id: "bench-5",
    competitor: "TestRivalA",
    category: "marketing",
    field: "Footer Copyright & Blog Font Update",
    baselineValue: "Inter font in footer",
    currentValue: "Updated footer typography and social media icons",
    detectedAt: "2026-12-01T00:00:00Z",
    evidenceSnippet: "Minor cosmetic footer typography tweak.",
  },
];

test("Strict Empty-Workspace Policy: MARKET_PRESETS ships empty in V3 production workspaces", () => {
  assert.equal(MARKET_PRESETS.length, 0);
});

test("Signal-vs-Noise Filter separates material moves from cosmetic noise AND exposes 4-factor Feature Attribution", () => {
  const diffs = computeStructuredDiffs(TEST_BENCHMARK_SNAPSHOTS);
  const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);

  assert.ok(
    materialSignals.length >= 3,
    `Benchmark fixture should surface >=3 material signals, got ${materialSignals.length}`
  );
  assert.ok(
    filteredNoise.length >= 2,
    `Benchmark fixture should filter >=2 noise items, got ${filteredNoise.length}`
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
  const diffs = computeStructuredDiffs(TEST_BENCHMARK_SNAPSHOTS);
  const { materialSignals, filteredNoise } = scoreAndFilterSignals(diffs);

  const growthDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...TEST_BENCHMARK_CONSTRAINTS,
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
    ...TEST_BENCHMARK_CONSTRAINTS,
    priority: "Margin",
    runwayMonths: 18,
  });
  assert.equal(marginDebate.verdict.stance, "Disciplined Defense");

  const lowRunwayDebate = runDeterministicDebate(materialSignals, filteredNoise, {
    ...TEST_BENCHMARK_CONSTRAINTS,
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
    TEST_BENCHMARK_CONSTRAINTS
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

  assert.equal(result.engineVersion, "3.0.0");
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
  assert.ok(result.artifacts.boardDeckHtml.includes("<!DOCTYPE html>"));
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
  assert.equal(result.artifacts.jiraLinearExport.issues.length, result.artifacts.tickets.length);
});

test("V3 Live HTML Snapshot parser & structural diff engine extracts prices, compliance keywords & SHA-256 hash", () => {
  const baseline = parseHtmlSnapshot({
    url: "https://acme-rival.example.com/pricing",
    competitor: "AcmeRival",
    category: "pricing",
    html: "<html><head><title>AcmeRival Pricing</title></head><body><h1>Simple Pricing</h1><p>Pro Plan $18/seat/month with Free Tier.</p></body></html>",
  });
  const updated = parseHtmlSnapshot({
    url: "https://acme-rival.example.com/pricing",
    competitor: "AcmeRival",
    category: "pricing",
    html: "<html><head><title>AcmeRival Enterprise Pricing</title></head><body><h1>Enterprise Pricing</h1><p>Pro Plan $26/seat/month. SAML SSO and SOC 2 Type II on Enterprise Plan.</p></body></html>",
  });

  assert.notEqual(baseline.contentHash, updated.contentHash);
  assert.ok(updated.extractedPrices.some((p) => p.includes("$26")));
  assert.ok(updated.securityKeywords.includes("SOC 2"));
  assert.ok(updated.securityKeywords.includes("SAML SSO"));

  const diff = diffSnapshots(baseline, updated);
  assert.equal(diff.hasChanged, true);
  assert.ok(diff.addedPrices.some((p) => p.includes("$26")));
  assert.ok(diff.generatedSnapshots.length >= 1);
});

test("V3 Raw Intel parser, custom attribution weights, SSRF webhook guard & reproducible ablation study", async () => {
  const parsed = structureRawIntelText({
    competitor: "DataGrid",
    defaultCategory: "pricing",
    rawText: "- Pricing Shock: Raised credit price from $2.00 to $2.85 (+42.5%)\n- Outage Spike: 4-hour P1 webhook drop across US-East",
  });
  assert.equal(parsed.length, 2);

  // SSRF guard blocks loopback, private LAN, and cloud metadata IPs
  assert.equal(validateExternalUrl("http://127.0.0.1:8080/hook").ok, false);
  assert.equal(validateExternalUrl("http://169.254.169.254/latest/meta-data").ok, false);
  assert.equal(validateExternalUrl("http://192.168.1.10/admin").ok, false);
  assert.equal(validateExternalUrl("https://hooks.slack.com/services/T00/B00/XXX").ok, true);

  // Custom scoring weights override runs live through engine
  const customRun = await runSignalLoop({
    constraints: TEST_BENCHMARK_CONSTRAINTS,
    snapshots: TEST_BENCHMARK_SNAPSHOTS,
    scoringWeights: { revenueImpact: 0.55, moatThreat: 0.15, executionVelocity: 0.15, evidenceStrength: 0.15 },
  });
  assert.equal(customRun.engineVersion, "3.0.0");
  assert.ok(customRun.materialSignals.length >= 1);

  // Ablation study results present and show V3 improvement over naive baseline
  assert.ok(Array.isArray(evalResults.ablationStudy) && evalResults.ablationStudy.length === 3);
  const naive = evalResults.ablationStudy[0];
  const full = evalResults.ablationStudy[2];
  assert.ok(full.signalF1 > naive.signalF1);
  assert.ok(full.falsePositiveNoiseRate < naive.falsePositiveNoiseRate);
});

test("Custom company productPositioning and debateFocusNote flow into Judge verdict, Board Memo, Board Deck HTML & Slack Brief", async () => {
  const positioning = "Zero-config Kubernetes cost guardrails with flat per-cluster pricing";
  const focusNote = "Defend Q4 annual enterprise renewals without touching SOC2 roadmap";

  const result = await runSignalLoop({
    constraints: {
      companyName: "KubeShield",
      stage: "Series A",
      priority: "Balanced",
      runwayMonths: 18,
      teamSize: 24,
      primaryKpi: "Net Dollar Retention",
      targetSegment: "FinOps & Platform Engineering Leaders",
      productPositioning: positioning,
      debateFocusNote: focusNote,
    },
    snapshots: [
      {
        id: "cust-pos-1",
        competitor: "CloudMeter",
        category: "pricing",
        field: "Enterprise Cluster Pricing",
        baselineValue: "$400/cluster",
        currentValue: "$560/cluster (+40% hike)",
        detectedAt: "2026-12-01T00:00:00Z",
        evidenceSnippet: "CloudMeter raised per-cluster pricing by 40% effective next quarter.",
        sourceUrl: "https://cloudmeter.example.com/pricing",
      },
    ],
    llmConfig: { provider: "local" },
  });

  assert.equal(result.constraints.productPositioning, positioning);
  assert.equal(result.constraints.debateFocusNote, focusNote);
  assert.ok(result.debate.verdict.synthesis.includes(positioning));
  assert.ok(result.debate.verdict.synthesis.includes(focusNote));
  assert.ok(
    result.debate.verdict.constraintChecks.some(
      (c) => c.constraint === "Founder Strategic Directive" && c.note.includes(focusNote)
    )
  );
  assert.ok(result.artifacts.boardMemoMarkdown.includes(positioning));
  assert.ok(result.artifacts.boardMemoMarkdown.includes(focusNote));
  assert.ok(result.artifacts.boardDeckHtml.includes(positioning));
  assert.ok(result.artifacts.boardDeckHtml.includes(focusNote));
  assert.ok(result.artifacts.slackBriefMarkdown.includes(positioning));
  assert.ok(result.artifacts.slackBriefMarkdown.includes(focusNote));
});

async function withIsolatedPlatformStore(fn) {
  const dir = path.join(
    os.tmpdir(),
    `signalloop-test-${crypto.randomBytes(5).toString("hex")}`
  );
  fs.mkdirSync(dir, { recursive: true });
  const prev = process.env.ASCENSION_DATA_DIR;
  process.env.ASCENSION_DATA_DIR = dir;
  resetPlatformStoreCacheForTests();
  try {
    return await fn();
  } finally {
    resetPlatformStoreCacheForTests();
    await closeDatabase().catch(() => {});
    if (prev === undefined) delete process.env.ASCENSION_DATA_DIR;
    else process.env.ASCENSION_DATA_DIR = prev;
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // Windows file-handle release jitter on temp SQLite WAL files
    }
  }
}

test("Ascension Auth, RBAC & Cross-Tenant Isolation enforce org boundaries and restricted room ACLs", async () => {
  await withIsolatedPlatformStore(async () => {
    const regA = await registerUserAndOrg({
      email: "admin@alpha-tenant.test",
      password: "AlphaPassword#2026",
      displayName: "Alpha Admin",
      orgName: "Alpha Strategy Corp",
    });
    const regB = await registerUserAndOrg({
      email: "admin@beta-tenant.test",
      password: "BetaPassword#2026",
      displayName: "Beta Admin",
      orgName: "Beta Ventures Corp",
    });

    assert.notEqual(regA.principal.orgId, regB.principal.orgId);
    assert.equal(regA.principal.role, "admin");
    assert.equal(hasRoleAtLeast("partner", "analyst"), true);
    assert.equal(hasRoleAtLeast("analyst", "partner"), false);

    // Invalid password must reject
    await assert.rejects(
      () => loginWithPassword({ email: "admin@alpha-tenant.test", password: "WrongPassword#1" }),
      /Invalid email or password/
    );

    // Signed session cookie resolves exact authenticated principal
    const cookieHeader = `${getSessionCookieName()}=${encodeURIComponent(regA.signedToken)}`;
    const resolved = await resolvePrincipal(
      new Request("http://localhost/api/auth/me", { headers: { cookie: cookieHeader } })
    );
    assert.equal(resolved.authenticated, true);
    assert.equal(resolved.orgId, regA.principal.orgId);

    // Invite analyst without restricted room ACL into Org A
    await inviteOrgMember(regA.principal, {
      email: "analyst@alpha-tenant.test",
      displayName: "Alpha Analyst",
      role: "analyst",
      restrictedRoomIds: [],
      temporaryPassword: "AnalystPass#2026",
    });
    const analystLogin = await loginWithPassword({
      email: "analyst@alpha-tenant.test",
      password: "AnalystPass#2026",
      orgId: regA.principal.orgId,
    });

    // Write public + restricted evidence in Org A
    await recordEvidence(regA.principal, {
      claim: "Alpha standard evidence claim",
      classification: "verified_fact",
      documentRef: "Alpha Doc 1",
      excerpt: "Visible across Org A.",
      sourceType: "crm_record",
      sourceReliability: 90,
      extractionMethod: "test",
    });
    await recordEvidence(regA.principal, {
      claim: "Alpha board-only confidential claim",
      classification: "verified_fact",
      documentRef: "Alpha Board Doc",
      excerpt: "Restricted to room_board_sensitive.",
      sourceType: "uploaded_document",
      sourceReliability: 95,
      extractionMethod: "test",
      restrictedRoomId: "room_board_sensitive",
    });

    const alphaAdminEv = await listEvidenceForPrincipal(regA.principal);
    const alphaAnalystEv = await listEvidenceForPrincipal(analystLogin.principal);
    const betaAdminEv = await listEvidenceForPrincipal(regB.principal);

    assert.equal(alphaAdminEv.items.length, 2);
    assert.equal(alphaAnalystEv.items.length, 1);
    assert.equal(alphaAnalystEv.items[0].claim, "Alpha standard evidence claim");
    assert.equal(betaAdminEv.items.length, 0);
  });
});

test("Ascension Control Plane enforces idempotency, partner/admin approval gates & dead-letter retry recovery", async () => {
  await withIsolatedPlatformStore(async () => {
    const { principal: admin } = await registerUserAndOrg({
      email: "cp.admin@tenant.test",
      password: "ControlPass#2026",
      displayName: "CP Admin",
      orgName: "ControlPlane Org",
    });
    await inviteOrgMember(admin, {
      email: "cp.analyst@tenant.test",
      displayName: "CP Analyst",
      role: "analyst",
      temporaryPassword: "AnalystPass#2026",
    });
    const { principal: analyst } = await loginWithPassword({
      email: "cp.analyst@tenant.test",
      password: "AnalystPass#2026",
      orgId: admin.orgId,
    });

    // 1. Idempotent creation + approval gate
    const first = await createControlPlaneRun(admin, {
      workflowType: "pricing_response_decision",
      loopType: "C_decision",
      objective: "Evaluate competitive SLA counter-campaign",
      idempotencyKey: "idem-key-001",
      approvalRequired: true,
    });
    assert.equal(first.deduplicated, false);
    assert.equal(first.run.state, "awaiting_approval");

    const dup = await createControlPlaneRun(admin, {
      workflowType: "pricing_response_decision",
      loopType: "C_decision",
      objective: "Evaluate competitive SLA counter-campaign",
      idempotencyKey: "idem-key-001",
      approvalRequired: true,
    });
    assert.equal(dup.deduplicated, true);
    assert.equal(dup.run.id, first.run.id);

    // Analyst blocked from approving gated run
    await assert.rejects(
      () => controlRunLifecycle(analyst, first.run.id, "approve"),
      /FORBIDDEN/
    );

    // Admin approves & completes bounded loop
    const approved = await controlRunLifecycle(admin, first.run.id, "approve", "Approved for Q4");
    assert.equal(approved.state, "completed");
    assert.equal(approved.approvedBy, admin.email);

    // 2. Real failing handler -> failed -> dead_letter -> retry_dlq recovery
    let transientAttempts = 0;
    registerStepHandler("test.transient_dlq_handler", async () => {
      transientAttempts += 1;
      if (transientAttempts <= 2) {
        throw new Error(`TRANSIENT_UPSTREAM_TIMEOUT_ATTEMPT_${transientAttempts}`);
      }
      return {
        status: "completed",
        summary: "Recovered on attempt 3 after dead-letter retry",
        output: { recoveredAttempt: transientAttempts },
        claimsProduced: 1,
        claimsSupported: 0,
        toolCallsExecuted: 1,
      };
    });
    try {
      const dlqFirst = await createControlPlaneRun(admin, {
        workflowType: "adversarial_check",
        loopType: "B_adversarial",
        objective: "Challenge rival bundle assumption",
        approvalRequired: false,
        customSteps: [
          {
            stepId: "dlq_step_1",
            handlerKey: "test.transient_dlq_handler",
            name: "Transient Adversarial Check",
            dependsOn: [],
          },
        ],
      });
      assert.equal(dlqFirst.run.state, "failed");
      assert.equal(dlqFirst.run.retryCount, 1);

      const dlqSecond = await controlRunLifecycle(admin, dlqFirst.run.id, "retry_dlq");
      assert.equal(dlqSecond.state, "dead_letter");
      assert.equal(dlqSecond.retryCount, 2);
      assert.ok(dlqSecond.errorHistory.length >= 2);

      const recovered = await controlRunLifecycle(admin, dlqFirst.run.id, "retry_dlq");
      assert.equal(recovered.state, "completed");
      assert.equal(recovered.steps[0].output.recoveredAttempt, 3);
    } finally {
      unregisterStepHandler("test.transient_dlq_handler");
    }

    const listed = await listControlPlaneRuns(admin);
    assert.equal(listed.summary.completed, 2);
  });
});

test("Ascension Evidence Integrity Auditor flags stale, circular, duplicate, unsupported & contradictory claims", () => {
  const staleDate = new Date(Date.now() - 120 * 86_400_000).toISOString();
  const freshDate = new Date().toISOString();

  const audit = auditEvidenceIntegrity([
    {
      id: "EV-A",
      orgId: "org_1",
      claim: "Old pricing claim",
      classification: "verified_fact",
      documentRef: "Doc A",
      excerpt: "Same excerpt",
      sourceType: "live_web",
      sourceReliability: 90,
      extractionMethod: "test",
      evidenceVersion: 1,
      publishedAt: staleDate,
      retrievedAt: staleDate,
      citedEvidenceIds: ["EV-B"],
      contradictsEvidenceIds: ["EV-C"],
      contentHash: "dup_hash_1",
    },
    {
      id: "EV-B",
      orgId: "org_1",
      claim: "Duplicate & circular citation",
      classification: "model_inference",
      documentRef: "Doc B",
      excerpt: "Same excerpt",
      sourceType: "user_input",
      sourceReliability: 60,
      extractionMethod: "test",
      evidenceVersion: 1,
      retrievedAt: freshDate,
      citedEvidenceIds: ["EV-A"],
      contradictsEvidenceIds: [],
      contentHash: "dup_hash_1",
    },
    {
      id: "EV-C",
      orgId: "org_1",
      claim: "Unsupported forecast with zero citations",
      classification: "forecast",
      documentRef: "Doc C",
      excerpt: "Projected 40% share loss without citations",
      sourceType: "user_input",
      sourceReliability: 50,
      extractionMethod: "test",
      evidenceVersion: 1,
      retrievedAt: freshDate,
      citedEvidenceIds: [],
      contradictsEvidenceIds: [],
      contentHash: "unique_hash_3",
    },
  ]);

  assert.deepEqual(audit.staleIds, ["EV-A"]);
  assert.ok(audit.circularCitationChains.length >= 1);
  assert.equal(audit.duplicateGroups.length, 1);
  assert.deepEqual(audit.unsupportedIds, ["EV-C"]);
  assert.equal(audit.contradictionPairs.length, 1);
});

test("Win-Loss Correlation Engine parses raw notes, writes Evidence + Entity Memory & guards unsupported inferences", async () => {
  await withIsolatedPlatformStore(async () => {
    const { principal } = await registerUserAndOrg({
      email: "vp@winloss-org.test",
      password: "WinLossPass#2026",
      displayName: "VP Strategy",
      orgName: "WinLoss Test Org",
    });

    const parsedPreview = parseWinLossRawNotes(
      "- Meridian Bio ($90k) — Won against RivalPulse on 99.95% SLA reliability\n- Apex Retail ($24k) — Lost to RivalPulse on cheaper bundle pricing",
      "RivalPulse"
    );
    assert.equal(parsedPreview.length, 2);
    assert.equal(parsedPreview[0].outcome, "won");
    assert.equal(parsedPreview[0].dealValueUsd, 90000);
    assert.equal(parsedPreview[1].outcome, "lost");
    assert.equal(parsedPreview[1].driverCategory, "pricing");

    const batch = await ingestRawWinLossBatch(
      principal,
      "- Meridian Bio ($90k) — Won against RivalPulse on 99.95% SLA reliability\n- Northwind Logistics ($110k) — Won against RivalPulse on SOC2 audit logs and uptime\n- Harbor Systems ($80k) — Won against RivalPulse on zero-downtime failover\n- Apex Retail ($24k) — Lost to RivalPulse on cheaper bundle pricing",
      "RivalPulse"
    );
    assert.equal(batch.ingested.length, 4);
    assert.equal(batch.evidenceIds.length, 4);

    // Verify EvidenceRecords & Entity Memory were automatically written
    const ev = await listEvidenceForPrincipal(principal);
    assert.equal(ev.items.length, 4);
    const mem = await searchOrgMemory(principal, { query: "RivalPulse" });
    assert.ok(mem.entities.some((e) => e.name === "RivalPulse"));
    assert.ok(mem.memories.length >= 4);

    // Correlate against rival pricing drop signal
    const { records } = await listWinLossForOrg(principal);
    const report = correlateWinLossWithSignals(records, [
      {
        competitor: "RivalPulse",
        category: "pricing",
        field: "Pro Seat Price Drop",
        summary: "RivalPulse cut Pro seat pricing by 25%.",
        materialityScore: 84,
      },
    ]);

    assert.equal(report.overallWinRatePct, 75);
    assert.equal(report.totalWonArrUsd, 280000);
    assert.equal(report.totalLostArrUsd, 24000);
    assert.ok(report.unsupportedInferences.length >= 1);

    // Contradictory inference rejected (75% win rate, only 1 pricing loss)
    const check = evaluateStrategicInference(
      {
        competitor: "RivalPulse",
        claimedDriver: "pricing",
        proposedAction: "Cut list price 20% to match RivalPulse",
      },
      records
    );
    assert.equal(check.supported, false);
    assert.equal(check.status, "contradicted_by_winloss");

    // Ingest 2 more verified pricing losses for another rival -> thin check passes once >=3
    for (let i = 1; i <= 3; i++) {
      await ingestWinLossRecord(principal, {
        accountName: `Lost Co ${i}`,
        competitor: "PriceSlasher",
        outcome: "lost",
        dealValueUsd: 50000,
        driverCategory: "pricing",
        rawNote: `Lost $50k deal to PriceSlasher due to lower per-seat pricing.`,
      });
    }
    const { records: psRecords } = await listWinLossForOrg(principal, {
      competitor: "PriceSlasher",
    });
    const supportedCheck = evaluateStrategicInference(
      {
        competitor: "PriceSlasher",
        claimedDriver: "pricing",
        proposedAction: "Run controlled volume pricing experiment vs PriceSlasher",
      },
      psRecords
    );
    assert.equal(supportedCheck.supported, true);
    assert.equal(supportedCheck.status, "supported");
  });
});

test("Strategic Experiment Tracker closes Loop E, persists Decision Journal & deduplicates SHA-256 longitudinal snapshots", async () => {
  await withIsolatedPlatformStore(async () => {
    const { principal: admin } = await registerUserAndOrg({
      email: "exp.admin@tenant.test",
      password: "ExpPassword#2026",
      displayName: "Strategy Lead",
      orgName: "Experiments Test Org",
    });
    await inviteOrgMember(admin, {
      email: "exp.analyst@tenant.test",
      displayName: "CI Analyst",
      role: "analyst",
      temporaryPassword: "AnalystPass#2026",
    });
    const { principal: analyst } = await loginWithPassword({
      email: "exp.analyst@tenant.test",
      password: "AnalystPass#2026",
      orgId: admin.orgId,
    });

    // 1. Strategic Experiment lifecycle + RBAC approval + Loop E outcome closure
    const exp = await createStrategicExperiment(analyst, {
      title: "SLA Migration Concierge vs VelocityGrid",
      hypothesis: "Free migration concierge beats rival discount on enterprise accounts.",
      rivalMoveRef: "VelocityGrid $18 Bundle",
      competitor: "VelocityGrid",
      targetMetric: "Win rate >= 70%",
      baselineValue: "55% win rate",
      metricBasis: "measured",
      baselineMinutes: 200,
      actualMinutes: 25,
    });
    assert.equal(exp.status, "proposed");

    // Analyst cannot approve
    await assert.rejects(
      () => updateStrategicExperiment(analyst, { id: exp.id, status: "approved" }),
      /FORBIDDEN/
    );

    // Admin approves -> running -> evaluated
    const approved = await updateStrategicExperiment(admin, { id: exp.id, status: "approved" });
    assert.equal(approved.experiment.status, "approved");
    assert.equal(approved.experiment.approvedBy, admin.email);

    await updateStrategicExperiment(admin, { id: exp.id, status: "running" });

    const evaluated = await updateStrategicExperiment(admin, {
      id: exp.id,
      status: "evaluated",
      actualValue: "76% win rate (19/25 won), 0% list discount",
      outcomeVerdict: "validated",
      metricBasis: "measured",
      lessonsLearned: "Concierge migration removes switching friction without eroding ACV.",
    });
    assert.equal(evaluated.experiment.status, "evaluated");
    assert.ok(evaluated.experiment.linkedOutcomeId);
    assert.equal(evaluated.outcomeRecord?.metricBasis, "measured");

    const { summary } = await listOutcomesForOrg(admin);
    assert.equal(summary.measuredCount, 1);
    assert.equal(summary.measuredMinutesRecovered, 175);

    // 2. Decision Journal persistence
    const dec = await createDecisionJournalEntry(admin, {
      title: "Hold Pro List Price Flat",
      competitor: "VelocityGrid",
      decision: "Retained $29/seat list price across Q4.",
      rationale: "Verified enterprise buyers choose reliability over $6 savings.",
      alternativesConsidered: ["Match $18/seat"],
      experimentId: exp.id,
    });
    assert.equal(dec.status, "active");

    // 3. Longitudinal Snapshot SHA-256 deduplication + genuine delta detection
    const snap1 = parseHtmlSnapshot({
      url: "https://rival-test.example.com/pricing",
      competitor: "RivalTest",
      category: "pricing",
      html: "<html><head><title>RivalTest Pricing</title></head><body><h1>Plans</h1><p>Pro $20/seat/mo.</p></body></html>",
    });
    const res1 = await recordLongitudinalSnapshot(admin, snap1);
    assert.equal(res1.deduplicated, false);

    // Identical capture suppressed
    const snap1Dup = parseHtmlSnapshot({
      url: "https://rival-test.example.com/pricing",
      competitor: "RivalTest",
      category: "pricing",
      html: "<html><head><title>RivalTest Pricing</title></head><body><h1>Plans</h1><p>Pro $20/seat/mo.</p></body></html>",
    });
    const res2 = await recordLongitudinalSnapshot(admin, snap1Dup);
    assert.equal(res2.deduplicated, true);
    assert.equal(res2.duplicateReason, "exact_content_hash");
    assert.equal(res2.suppressedCount, 1);

    // Genuine pricing & security update persisted with auto-diff against snap1
    const snap2 = parseHtmlSnapshot({
      url: "https://rival-test.example.com/pricing",
      competitor: "RivalTest",
      category: "pricing",
      html: "<html><head><title>RivalTest Enterprise Pricing</title></head><body><h1>Enterprise</h1><p>Pro $32/seat/mo. SOC 2 Type II and SAML SSO included.</p></body></html>",
    });
    const res3 = await recordLongitudinalSnapshot(admin, snap2);
    assert.equal(res3.deduplicated, false);
    assert.equal(res3.entry.isMaterialChange, true);
    assert.ok(res3.computedDiff?.addedPrices.some((p) => p.includes("$32")));
    assert.ok(res3.computedDiff?.addedKeywords.includes("SOC 2"));

    const timeline = await listLongitudinalSnapshots(admin, { competitor: "RivalTest" });
    assert.equal(timeline.length, 2);

    const ops = await listStrategyOpsForOrg(admin);
    assert.equal(ops.experiments.length, 1);
    assert.equal(ops.decisionJournal.length, 1);
    assert.equal(ops.snapshots.length, 2);
  });
});
