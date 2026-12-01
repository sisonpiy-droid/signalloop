import { computeStructuredDiffs, fetchLiveUrlSnapshot } from "./diff";
import { scoreAndFilterSignals } from "./filter";
import { runDeterministicDebate } from "./debate";
import { attemptLiveLLMDebate } from "./llm";
import { packageExecutionArtifacts } from "./packager";
import type { AnalysisRequest, AnalysisResult, CompetitorSnapshotItem } from "./types";

function generateRunId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SL-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export async function runSignalLoop(
  request: AnalysisRequest
): Promise<AnalysisResult> {
  const startedAt = performance.now();

  // Step 1: Watcher & Diff Agent (structured snapshots + optional live URL diffing)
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

  // Step 2: Signal-vs-Noise Filter Agent
  const { scoredSignals, materialSignals, filteredNoise } =
    scoreAndFilterSignals(diffs);

  // Step 3: Multi-Agent Strategy Debate Loop (Hybrid Deterministic baseline + optional Live LLM upgrade)
  const deterministicDebate = runDeterministicDebate(
    materialSignals,
    filteredNoise,
    request.constraints
  );

  const llmAttempt = await attemptLiveLLMDebate(
    materialSignals,
    filteredNoise.length,
    request.constraints,
    deterministicDebate,
    request.llmConfig
  );

  const finalDebate =
    llmAttempt.usedLive && llmAttempt.debate
      ? llmAttempt.debate
      : deterministicDebate;

  // Step 4: Execution Packager Agent
  const artifacts = packageExecutionArtifacts(
    materialSignals,
    filteredNoise,
    finalDebate.verdict,
    request.constraints
  );

  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const signalToNoiseRatio =
    diffs.length > 0
      ? Number(((materialSignals.length / diffs.length) * 100).toFixed(1))
      : 0;

  return {
    runId: generateRunId(),
    timestamp: new Date().toISOString(),
    mode: llmAttempt.usedLive ? "live-llm" : "hybrid-deterministic",
    providerUsed: llmAttempt.providerUsed,
    fallbackReason: llmAttempt.fallbackReason,
    latencyMs,
    constraints: request.constraints,
    diffs,
    scoredSignals,
    materialSignals,
    filteredNoise,
    debate: finalDebate,
    artifacts,
    telemetry: {
      totalSnapshots: mergedSnapshots.length,
      diffCount: diffs.length,
      materialCount: materialSignals.length,
      noiseCount: filteredNoise.length,
      signalToNoiseRatio,
      debateRounds: 2,
      deepeningTriggered: finalDebate.verdict.deepeningLoop.triggered,
    },
  };
}
