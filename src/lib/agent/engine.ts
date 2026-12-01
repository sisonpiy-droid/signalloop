import { computeStructuredDiffs, fetchLiveUrlSnapshot } from "./diff";
import { scoreAndFilterSignals } from "./filter";
import { correlateStrategicPatterns } from "./correlator";
import { runDeterministicDebate } from "./debate";
import { attemptLiveLLMDebate } from "./llm";
import { packageExecutionArtifacts } from "./packager";
import type {
  AnalysisRequest,
  AnalysisResult,
  CompetitorSnapshotItem,
  NodeTelemetry,
} from "./types";

function generateRunId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SL3-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

function estimateTokens(value: unknown): number {
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  return Math.max(24, Math.ceil(serialized.length / 4));
}

function roundMs(ms: number): number {
  return Math.max(0.1, Number(ms.toFixed(2)));
}

export async function runSignalLoop(
  request: AnalysisRequest
): Promise<AnalysisResult> {
  const startedAt = performance.now();
  const nodes: NodeTelemetry[] = [];

  // NODE 1: Watcher & Diff Agent
  const t1 = performance.now();
  const mergedSnapshots: CompetitorSnapshotItem[] = [...(request.snapshots ?? [])];

  if (request.liveUrls && request.liveUrls.length > 0) {
    const fetched = await Promise.all(
      request.liveUrls
        .slice(0, 3)
        .map((target, idx) => fetchLiveUrlSnapshot(target, idx))
    );
    for (const snap of fetched) {
      if (snap) mergedSnapshots.push(snap);
    }
  }

  const diffs = computeStructuredDiffs(mergedSnapshots);
  const n1Latency = roundMs(performance.now() - t1);
  nodes.push({
    id: "watcher-diff",
    step: 1,
    name: "Watcher & Diff Agent",
    shortLabel: "Watcher & Diff",
    agentFile: "src/lib/agent/diff.ts",
    status: "completed",
    latencyMs: n1Latency,
    tokensIn: estimateTokens(mergedSnapshots),
    tokensOut: estimateTokens(diffs),
    estimatedCostUsd: 0,
    confidenceAfter: diffs.length > 0 ? 62 : 70,
    highlight: `Extracted ${diffs.length} structured diffs from ${mergedSnapshots.length} snapshots`,
    payload: {
      totalSnapshots: mergedSnapshots.length,
      liveUrlsAttached: request.liveUrls?.length ?? 0,
      diffsExtracted: diffs.length,
      changeTypes: diffs.map((d) => ({
        id: d.id,
        competitor: d.competitor,
        changeType: d.changeType,
        deltaPercent: d.deltaPercent,
      })),
    },
  });

  // NODE 2: Signal-vs-Noise Filter & Attribution Agent
  const t2 = performance.now();
  const { scoredSignals, materialSignals, filteredNoise, appliedWeights } =
    scoreAndFilterSignals(diffs, request.attributionWeights);
  const n2Latency = roundMs(performance.now() - t2);
  const avgEvidenceConf =
    materialSignals.length > 0
      ? Math.round(
          materialSignals.reduce((a, s) => a + s.evidenceConfidence, 0) /
            materialSignals.length
        )
      : 82;

  nodes.push({
    id: "signal-filter",
    step: 2,
    name: "Signal-vs-Noise & Attribution",
    shortLabel: "Signal Filter",
    agentFile: "src/lib/agent/filter.ts",
    status: "completed",
    latencyMs: n2Latency,
    tokensIn: estimateTokens(diffs),
    tokensOut: estimateTokens(scoredSignals),
    estimatedCostUsd: 0,
    confidenceAfter: avgEvidenceConf,
    highlight: `Surfaced ${materialSignals.length} material signals, blocked ${filteredNoise.length} PR/UI noise`,
    payload: {
      appliedWeights,
      materialCount: materialSignals.length,
      noiseCount: filteredNoise.length,
      attributions: scoredSignals.map((s) => ({
        id: s.id,
        competitor: s.competitor,
        classification: s.classification,
        materialityScore: s.materialityScore,
        dominantDriver: s.attribution.dominantDriver,
        factors: {
          revenueImpact: s.attribution.revenueImpact,
          moatThreat: s.attribution.moatThreat,
          executionVelocity: s.attribution.executionVelocity,
          evidenceStrength: s.attribution.evidenceStrength,
          noisePenalty: s.attribution.noisePenalty,
        },
      })),
    },
  });

  // NODE 3: Cross-Signal Pattern Correlator Agent
  const t3 = performance.now();
  const { patterns, headlinePattern } =
    correlateStrategicPatterns(materialSignals);
  const n3Latency = roundMs(performance.now() - t3);
  const postCorrelatorConf = Math.min(
    90,
    Math.max(58, Math.round(avgEvidenceConf * 0.7 + (patterns.length > 0 ? 22 : 10)))
  );

  nodes.push({
    id: "pattern-correlator",
    step: 3,
    name: "Cross-Signal Pattern Correlator",
    shortLabel: "Pattern Correlator",
    agentFile: "src/lib/agent/correlator.ts",
    status: "completed",
    latencyMs: n3Latency,
    tokensIn: estimateTokens(materialSignals),
    tokensOut: estimateTokens(patterns),
    estimatedCostUsd: 0,
    confidenceAfter: postCorrelatorConf,
    highlight: `${headlinePattern.name} (Threat ${headlinePattern.threatScore}/100)`,
    payload: {
      patternCount: patterns.length,
      headlinePattern,
      allPatterns: patterns.map((p) => ({
        id: p.id,
        name: p.name,
        threatScore: p.threatScore,
        channels: p.channelsCorrelated,
        supportingSignalIds: p.supportingSignalIds,
      })),
    },
  });

  // NODES 4, 5, 6: 3-Agent Strategy Debate (R1 + R2) + Judge/Deepening + 90d Simulator
  const tDebate = performance.now();
  const deterministicDebate = runDeterministicDebate(
    materialSignals,
    filteredNoise,
    request.constraints,
    headlinePattern
  );

  const llmAttempt = await attemptLiveLLMDebate(
    materialSignals,
    filteredNoise.length,
    request.constraints,
    headlinePattern,
    deterministicDebate,
    request.llmConfig,
    request.customPromptDirectives
  );

  const finalDebate =
    llmAttempt.usedLive && llmAttempt.debate
      ? llmAttempt.debate
      : deterministicDebate;

  const debateTotalMs = Math.max(0.3, performance.now() - tDebate);
  const liveCostRatePer1k = llmAttempt.usedLive ? 0.00045 : 0;

  // Node 4: Debate Round 1 (Offense + Defense + Field Reality)
  const r1TokensIn = estimateTokens({ materialSignals, headlinePattern, constraints: request.constraints });
  const r1TokensOut = estimateTokens(finalDebate.round1);
  const r1Conf = Math.round(
    (finalDebate.round1.offense.confidence +
      finalDebate.round1.defense.confidence +
      finalDebate.round1.fieldReality.confidence) /
      3
  );
  nodes.push({
    id: "debate-r1",
    step: 4,
    name: "3-Agent Debate: Round 1",
    shortLabel: "3-Agent R1",
    agentFile: "src/lib/agent/debate.ts",
    status: "completed",
    latencyMs: roundMs(debateTotalMs * 0.34),
    tokensIn: r1TokensIn,
    tokensOut: r1TokensOut,
    estimatedCostUsd: Number((((r1TokensIn + r1TokensOut) / 1000) * liveCostRatePer1k).toFixed(5)),
    confidenceAfter: r1Conf,
    highlight: `Offense, Defense & Field Reality tabled opening positions`,
    payload: {
      agents: ["Offense", "Defense", "FieldReality"],
      offenseHeadline: finalDebate.round1.offense.headline,
      defenseHeadline: finalDebate.round1.defense.headline,
      fieldRealityHeadline: finalDebate.round1.fieldReality.headline,
      confidences: {
        offense: finalDebate.round1.offense.confidence,
        defense: finalDebate.round1.defense.confidence,
        fieldReality: finalDebate.round1.fieldReality.confidence,
      },
    },
  });

  // Node 5: Debate Round 2 (Cross-Rebuttal)
  const r2TokensIn = r1TokensOut + estimateTokens(request.constraints);
  const r2TokensOut = estimateTokens(finalDebate.round2);
  const r2Conf = Math.round(
    (finalDebate.round2.offense.confidence +
      finalDebate.round2.defense.confidence +
      finalDebate.round2.fieldReality.confidence) /
      3
  );
  nodes.push({
    id: "debate-r2",
    step: 5,
    name: "3-Agent Rebuttal: Round 2",
    shortLabel: "3-Agent R2",
    agentFile: "src/lib/agent/debate.ts",
    status: "completed",
    latencyMs: roundMs(debateTotalMs * 0.36),
    tokensIn: r2TokensIn,
    tokensOut: r2TokensOut,
    estimatedCostUsd: Number((((r2TokensIn + r2TokensOut) / 1000) * liveCostRatePer1k).toFixed(5)),
    confidenceAfter: r2Conf,
    highlight: `All 3 agents cross-rebutted with payback & migration gates`,
    payload: {
      rebuttals: {
        offenseTarget: finalDebate.round2.offense.targetObjection,
        defenseTarget: finalDebate.round2.defense.targetObjection,
        fieldRealityTarget: finalDebate.round2.fieldReality.targetObjection,
      },
      confidences: {
        offense: finalDebate.round2.offense.confidence,
        defense: finalDebate.round2.defense.confidence,
        fieldReality: finalDebate.round2.fieldReality.confidence,
      },
    },
  });

  // Node 6: Chief-of-Staff Judge + Deepening Verification Loop + 90-Day Simulator
  const judgeTokensIn = r2TokensOut + estimateTokens(request.constraints);
  const judgeTokensOut = estimateTokens(finalDebate.verdict);
  const deepeningTriggered = finalDebate.verdict.deepeningLoop.triggered;
  nodes.push({
    id: "judge-simulator",
    step: 6,
    name: "Judge, Deepening & 90d Simulator",
    shortLabel: "Judge + 90d Sim",
    agentFile: "src/lib/agent/simulator.ts",
    status: deepeningTriggered ? "looped" : "completed",
    latencyMs: roundMs(debateTotalMs * 0.3),
    tokensIn: judgeTokensIn,
    tokensOut: judgeTokensOut,
    estimatedCostUsd: Number((((judgeTokensIn + judgeTokensOut) / 1000) * liveCostRatePer1k).toFixed(5)),
    confidenceAfter: finalDebate.verdict.confidenceScore,
    highlight: deepeningTriggered
      ? `Deepening loop fired (${finalDebate.verdict.deepeningLoop.initialConfidence}% -> ${finalDebate.verdict.deepeningLoop.finalConfidence}%) • ${finalDebate.verdict.stance}`
      : `${finalDebate.verdict.stance} (${finalDebate.verdict.confidenceScore}% conf) • 3 scenarios modeled`,
    payload: {
      stance: finalDebate.verdict.stance,
      confidenceScore: finalDebate.verdict.confidenceScore,
      deepeningLoop: finalDebate.verdict.deepeningLoop,
      constraintChecks: finalDebate.verdict.constraintChecks,
      scenarios: finalDebate.verdict.scenarios,
    },
  });

  // NODE 7: Execution Packager Agent (4 Board-Ready Artifacts)
  const t7 = performance.now();
  const artifacts = packageExecutionArtifacts(
    materialSignals,
    filteredNoise,
    finalDebate.verdict,
    request.constraints,
    patterns,
    headlinePattern
  );
  const n7Latency = roundMs(performance.now() - t7);
  const packTokensIn = estimateTokens({ verdict: finalDebate.verdict, materialSignals });
  const packTokensOut = estimateTokens(artifacts);

  nodes.push({
    id: "execution-packager",
    step: 7,
    name: "Execution Packager (4 Artifacts)",
    shortLabel: "Packager (4x)",
    agentFile: "src/lib/agent/packager.ts",
    status: "completed",
    latencyMs: n7Latency,
    tokensIn: packTokensIn,
    tokensOut: packTokensOut,
    estimatedCostUsd: 0,
    confidenceAfter: finalDebate.verdict.confidenceScore,
    highlight: `Compiled Slack Brief, ${artifacts.battlecard.length} Battlecards, ${artifacts.tickets.length} RICE Tickets & Board Memo`,
    payload: {
      artifactsGenerated: [
        "Executive Slack Brief (Markdown)",
        `Sales Battlecard (${artifacts.battlecard.length} cards w/ trap questions)`,
        `RICE Experiment Backlog (${artifacts.tickets.length} tickets + Jira/Linear JSON)`,
        "Founder Board Memo (Markdown)",
      ],
      topRiceTicket: artifacts.tickets[0]
        ? { id: artifacts.tickets[0].id, riceScore: artifacts.tickets[0].riceScore, title: artifacts.tickets[0].title }
        : null,
    },
  });

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const signalToNoiseRatio =
    diffs.length > 0
      ? Number(((materialSignals.length / diffs.length) * 100).toFixed(1))
      : 0;

  const totalTokensEstimate = nodes.reduce(
    (acc, n) => acc + n.tokensIn + n.tokensOut,
    0
  );
  const estimatedCostUsd = Number(
    nodes.reduce((acc, n) => acc + n.estimatedCostUsd, 0).toFixed(5)
  );

  const confidenceProgression = nodes.map((n) => ({
    stage: n.shortLabel,
    confidence: n.confidenceAfter,
  }));

  return {
    runId: generateRunId(),
    engineVersion: "3.0.0",
    timestamp: new Date().toISOString(),
    mode: llmAttempt.usedLive ? "live-llm" : "hybrid-deterministic",
    providerUsed: llmAttempt.providerUsed,
    fallbackReason: llmAttempt.fallbackReason,
    latencyMs,
    appliedWeights,
    constraints: request.constraints,
    diffs,
    scoredSignals,
    materialSignals,
    filteredNoise,
    patterns,
    headlinePattern,
    debate: finalDebate,
    artifacts,
    telemetry: {
      totalSnapshots: mergedSnapshots.length,
      diffCount: diffs.length,
      materialCount: materialSignals.length,
      noiseCount: filteredNoise.length,
      patternCount: patterns.length,
      signalToNoiseRatio,
      debateRounds: 2,
      agentCount: 3,
      deepeningTriggered,
      totalTokensEstimate,
      estimatedCostUsd,
      confidenceProgression,
      nodes,
    },
  };
}
