// SignalLoop V3 — Real Executable Control-Plane Handlers
// Registers 5 real executable domain handlers in src/lib/platform/controlPlane.ts:
//   1. sl.observe_source            (Monitor & Layered Retrieval + honest WAF/CAPTCHA reporting)
//   2. sl.diff_and_classify         (Semantic SHA-256 Diffing + 4-Factor Materiality Scoring)
//   3. sl.investigate_implications  (Cross-Signal Correlation + Win-Loss Causation Audit + 3-Agent Debate)
//   4. sl.update_battlecard         (Evidence-Backed Battlecard Synthesis & Persistence)
//   5. sl.record_experiment_outcome (Approval-Gated Response Execution & Loop E Outcome Attribution)

import {
  createControlPlaneRun,
  registerStepHandler,
  type CustomStepSpec,
  type StepExecutionContext,
  type StepExecutionResult,
} from "../platform/controlPlane";
import {
  callGoogleViaOpenRouter,
  isOpenRouterConfigured,
  VERIFIED_GOOGLE_MODELS,
} from "../platform/openrouter";
import { recordOutcomeAndFeedback } from "../platform/outcomes";
import type { AgentRunRecord, MetricBasis, RequestPrincipal, StepTelemetry } from "../platform/types";
import {
  generateOrUpdateBattlecard,
  getCompanyProfile,
  pollCompetitorSources,
  type PollSourceOutcome,
} from "./competitiveIntel";
import { correlateStrategicPatterns } from "./correlator";
import { runDeterministicDebate } from "./debate";
import { computeStructuredDiffs } from "./diff";
import {
  createStrategicExperiment,
  updateStrategicExperiment,
  type OutcomeVerdict,
} from "./experiments";
import { scoreAndFilterSignals } from "./filter";
import {
  layeredRetrieve,
  mapSourceTypeToSignalCategory,
  type MonitoredSourceType,
} from "./layeredFetch";
import { DEFAULT_EMPTY_CONSTRAINTS } from "./presets";
import type { CompetitorSnapshotItem, ScoredSignal } from "./types";
import { listWinLossForOrg, normalizeCompetitorKey, type RivalSignalInput } from "./winLossEngine";

export const SIGNALLOOP_V3_HANDLER_KEYS = [
  "sl.observe_source",
  "sl.diff_and_classify",
  "sl.investigate_implications",
  "sl.update_battlecard",
  "sl.record_experiment_outcome",
] as const;

function buildScopedPrincipalFromCtx(ctx: StepExecutionContext): RequestPrincipal {
  return {
    authenticated: true,
    authMode: "scheduler-token",
    userId: ctx.run.createdBy || "system_control_plane",
    email: ctx.run.approvedBy || "control-plane@signalloop.local",
    displayName: "SignalLoop Control Plane",
    orgId: ctx.run.orgId,
    orgName: "Active Workspace",
    orgSlug: ctx.run.orgId,
    role: ctx.run.approvedBy ? "partner" : "analyst",
    restrictedRoomIds: ctx.run.restrictedRoomId ? [ctx.run.restrictedRoomId] : [],
    availableOrgs: [],
  };
}

function mergeStepInput(ctx: StepExecutionContext): Record<string, unknown> {
  return {
    ...(ctx.run.inputRefs ?? {}),
    ...(ctx.step.input ?? {}),
  };
}

/**
 * Handler 1: `sl.observe_source`
 * Executes real 6-layer ethical retrieval (either on a registered competitor source or a direct URL).
 * Honestly reports `blocked_waf`, `blocked_captcha`, `blocked_auth_or_paywall`, `ssrf_blocked` without bypass.
 */
async function observeSourceHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const input = mergeStepInput(ctx);
  const principal = buildScopedPrincipalFromCtx(ctx);
  const competitorId = typeof input.competitorId === "string" ? input.competitorId : undefined;
  const sourceId = typeof input.sourceId === "string" ? input.sourceId : undefined;
  const targetUrl = typeof input.targetUrl === "string" ? input.targetUrl.trim() : "";
  const competitorName =
    typeof input.competitorName === "string" && input.competitorName.trim()
      ? input.competitorName.trim()
      : "Monitored Competitor";
  const sourceType = (typeof input.sourceType === "string"
    ? input.sourceType
    : "pricing") as MonitoredSourceType;
  const allowLoopbackForLocalTest = input.allowLoopbackForLocalTest === true;

  // Path A: Poll registered competitor source(s) persisted in domain_records & monitor_snapshots
  if (competitorId || sourceId) {
    const poll = await pollCompetitorSources(principal, {
      competitorId,
      sourceId,
      allowLoopbackForLocalTest,
    });
    if (poll.polledCount === 0) {
      return {
        status: "failed",
        summary: "No matching enabled competitor monitoring source was found.",
        output: { polledCount: 0 },
        error: "SOURCE_NOT_FOUND: Register a competitor source before running sl.observe_source.",
        claimsProduced: 0,
        claimsSupported: 0,
        toolCallsExecuted: 1,
      };
    }

    const primary: PollSourceOutcome = poll.results[0];
    const allBlocked = poll.results.every(
      (r) =>
        !r.ok &&
        (r.healthStatus === "blocked_waf" ||
          r.healthStatus === "blocked_captcha" ||
          r.healthStatus === "blocked_auth_or_paywall" ||
          r.healthStatus === "ssrf_blocked")
    );
    if (allBlocked) {
      await ctx.recordMemory({
        layer: "episodic",
        title: `Source Blocked (${primary.healthStatus}): ${primary.competitorName}`,
        content: `${primary.url} returned HTTP ${primary.httpStatus} (${primary.healthStatus}): ${primary.honestNote}`,
        tags: ["source-health", primary.healthStatus, primary.competitorName.toLowerCase()],
        sourceRef: primary.url,
      });
      return {
        status: "blocked",
        summary: `Honest health block (${primary.healthStatus}) on ${primary.url}: ${primary.honestNote}`,
        output: {
          blocked: true,
          healthStatus: primary.healthStatus,
          httpStatus: primary.httpStatus,
          honestNote: primary.honestNote,
          results: poll.results,
          ethicalCompliance: primary.ethicalCompliance,
        },
        error: `${primary.healthStatus.toUpperCase()}: ${primary.honestNote}`,
        claimsProduced: 0,
        claimsSupported: 0,
        toolCallsExecuted: poll.polledCount,
        telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
      };
    }

    const allFailed = poll.results.every((r) => !r.ok);
    if (allFailed) {
      return {
        status: "failed",
        summary: `Source retrieval failed for ${primary.url} (${primary.healthStatus}).`,
        output: { results: poll.results },
        error: primary.honestNote,
        claimsProduced: 0,
        claimsSupported: 0,
        toolCallsExecuted: poll.polledCount,
      };
    }

    const evIds = poll.results.map((r) => r.evidenceId).filter((id): id is string => Boolean(id));
    const generatedSignals = poll.timelineEventsCreated.flatMap((e) => e.generatedSignals);

    return {
      status: "completed",
      summary: `Observed ${poll.polledCount} source(s) for ${primary.competitorName}: ${poll.materialChangesCount} material change(s), ${poll.blockedCount} blocked.`,
      output: {
        competitorId: primary.competitorId,
        competitorName: primary.competitorName,
        sourceId: primary.sourceId,
        url: primary.url,
        polledCount: poll.polledCount,
        materialChangesCount: poll.materialChangesCount,
        blockedCount: poll.blockedCount,
        results: poll.results,
        timelineEvents: poll.timelineEventsCreated,
        generatedSignals,
        evidenceIds: evIds,
      },
      evidenceIds: evIds,
      claimsProduced: Math.max(1, evIds.length),
      claimsSupported: evIds.length,
      toolCallsExecuted: poll.polledCount,
      telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
    };
  }

  // Path B: Direct URL retrieval via 6-layer ethical fetcher
  if (!targetUrl) {
    return {
      status: "failed",
      summary: "Missing competitorId, sourceId, or targetUrl for sl.observe_source.",
      output: {},
      error: "MISSING_SOURCE_TARGET: Provide competitorId, sourceId, or targetUrl.",
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const retrieved = await layeredRetrieve(targetUrl, {
    competitor: competitorName,
    sourceType,
    category: mapSourceTypeToSignalCategory(sourceType),
    allowLoopbackForLocalTest,
  });

  if (!retrieved.ok || !retrieved.snapshot) {
    const isBlocked =
      retrieved.healthStatus === "blocked_waf" ||
      retrieved.healthStatus === "blocked_captcha" ||
      retrieved.healthStatus === "blocked_auth_or_paywall" ||
      retrieved.healthStatus === "ssrf_blocked";

    return {
      status: isBlocked ? "blocked" : "failed",
      summary: `${retrieved.healthStatus}: ${retrieved.honestNote}`,
      output: {
        blocked: isBlocked,
        url: targetUrl,
        httpStatus: retrieved.httpStatus,
        healthStatus: retrieved.healthStatus,
        layerUsed: retrieved.layerUsed,
        honestNote: retrieved.honestNote,
        ethicalCompliance: retrieved.ethicalCompliance,
      },
      error: `${retrieved.healthStatus.toUpperCase()}: ${retrieved.honestNote}`,
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 1,
    };
  }

  const ev = await ctx.recordEvidence({
    claim: `Observed ${competitorName} source (${retrieved.finalUrl}) via ${retrieved.layerUsed}: ${retrieved.snapshot.summaryText}`,
    classification: "verified_fact",
    sourceUrl: retrieved.finalUrl,
    documentRef: `layered_snapshot:${retrieved.contentHash.slice(0, 12)}`,
    excerpt: retrieved.canonicalText.slice(0, 500),
    sourceType: "live_web",
    sourceReliability: retrieved.healthStatus === "ok" ? 90 : 70,
    extractionMethod: `layered-fetch:${retrieved.layerUsed}`,
  });

  return {
    status: "completed",
    summary: `Observed ${competitorName} (${retrieved.finalUrl}) via ${retrieved.layerUsed} (HTTP ${retrieved.httpStatus}, ${retrieved.latencyMs}ms).`,
    output: {
      competitorName,
      url: retrieved.finalUrl,
      httpStatus: retrieved.httpStatus,
      latencyMs: retrieved.latencyMs,
      healthStatus: retrieved.healthStatus,
      layerUsed: retrieved.layerUsed,
      contentHash: retrieved.contentHash,
      canonicalText: retrieved.canonicalText.slice(0, 8000),
      snapshot: retrieved.snapshot,
      evidenceIds: [ev.id],
      generatedSignals: [],
    },
    evidenceIds: [ev.id],
    claimsProduced: 1,
    claimsSupported: 1,
    toolCallsExecuted: 1,
    telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

/**
 * Handler 2: `sl.diff_and_classify`
 * Consumes `sl.observe_source` output (or explicit snapshots), computes structured diffs,
 * and classifies materiality using SignalLoop's 4-factor Signal-vs-Noise attribution scorer.
 */
async function diffAndClassifyHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const upstreamValues = Object.values(ctx.dependencyOutputs);
  const input = mergeStepInput(ctx);

  const collectedSignals: CompetitorSnapshotItem[] = [];
  const upstreamEvidenceIds = new Set<string>();
  let competitorId: string | undefined = typeof input.competitorId === "string" ? input.competitorId : undefined;
  let competitorName = typeof input.competitorName === "string" ? input.competitorName : "";
  let rawDiffSummary = "";

  for (const dep of upstreamValues) {
    if (!competitorId && typeof dep.competitorId === "string") competitorId = dep.competitorId;
    if (!competitorName && typeof dep.competitorName === "string") competitorName = dep.competitorName;
    if (Array.isArray(dep.generatedSignals)) {
      for (const s of dep.generatedSignals) {
        if (s && typeof s === "object") collectedSignals.push(s as CompetitorSnapshotItem);
      }
    }
    if (Array.isArray(dep.evidenceIds)) {
      for (const id of dep.evidenceIds) if (typeof id === "string") upstreamEvidenceIds.add(id);
    }
    if (Array.isArray(dep.results) && dep.results.length > 0) {
      const first = dep.results[0] as PollSourceOutcome;
      if (first.diffSummary) rawDiffSummary = first.diffSummary;
    }
  }

  if (Array.isArray(input.snapshots)) {
    for (const s of input.snapshots) {
      if (s && typeof s === "object") collectedSignals.push(s as CompetitorSnapshotItem);
    }
  }

  const diffs = computeStructuredDiffs(collectedSignals);
  const { scoredSignals, materialSignals, filteredNoise, appliedWeights } = scoreAndFilterSignals(diffs);

  const newEvIds: string[] = [];
  if (materialSignals.length > 0) {
    const top = materialSignals[0];
    const ev = await ctx.recordEvidence({
      claim: `Materiality classification: ${materialSignals.length} material signal(s) (${top.competitor}: ${top.deltaSummary}, score ${top.materialityScore}/100), ${filteredNoise.length} noise filtered.`,
      classification: "verified_fact",
      sourceUrl: top.sourceUrl,
      documentRef: `materiality_diff:${top.id}`,
      excerpt: top.rationale,
      sourceType: "live_web",
      sourceReliability: top.evidenceConfidence,
      extractionMethod: "signalloop-4factor-attribution-v3",
    });
    newEvIds.push(ev.id);
    upstreamEvidenceIds.add(ev.id);
  }

  const allEvidenceIds = [...upstreamEvidenceIds];
  const headlineScore = materialSignals[0]?.materialityScore ?? 0;

  return {
    status: "completed",
    summary:
      materialSignals.length > 0
        ? `Classified ${materialSignals.length} material signal(s) (top ${headlineScore}/100) and filtered ${filteredNoise.length} noise item(s).`
        : rawDiffSummary || `Classified 0 material shifts (${filteredNoise.length} cosmetic/unchanged item(s) filtered).`,
    output: {
      competitorId,
      competitorName: competitorName || materialSignals[0]?.competitor || "Monitored Competitor",
      materialCount: materialSignals.length,
      noiseCount: filteredNoise.length,
      headlineMaterialityScore: headlineScore,
      materialSignals,
      filteredNoise,
      scoredSignals,
      appliedWeights,
      evidenceIds: allEvidenceIds,
    },
    evidenceIds: allEvidenceIds,
    claimsProduced: Math.max(1, materialSignals.length),
    claimsSupported: allEvidenceIds.length > 0 ? Math.max(1, materialSignals.length) : 0,
    toolCallsExecuted: 1,
    telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

/**
 * Handler 3: `sl.investigate_implications`
 * Correlates signals into compound archetypes, checks internal Win-Loss records
 * (distinguishing correlation vs causation), and synthesizes a constrained strategic recommendation.
 */
async function investigateImplicationsHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const principal = buildScopedPrincipalFromCtx(ctx);
  const input = mergeStepInput(ctx);

  let materialSignals: ScoredSignal[] = [];
  let filteredNoise: ScoredSignal[] = [];
  let competitorId: string | undefined = typeof input.competitorId === "string" ? input.competitorId : undefined;
  let competitorName = typeof input.competitorName === "string" ? input.competitorName : "";
  const evidenceIds = new Set<string>();

  for (const dep of Object.values(ctx.dependencyOutputs)) {
    if (!competitorId && typeof dep.competitorId === "string") competitorId = dep.competitorId;
    if (!competitorName && typeof dep.competitorName === "string") competitorName = dep.competitorName;
    if (Array.isArray(dep.materialSignals)) materialSignals = dep.materialSignals as ScoredSignal[];
    if (Array.isArray(dep.filteredNoise)) filteredNoise = dep.filteredNoise as ScoredSignal[];
    if (Array.isArray(dep.evidenceIds)) {
      for (const id of dep.evidenceIds) if (typeof id === "string") evidenceIds.add(id);
    }
  }

  const [companyProfile, winLossData] = await Promise.all([
    getCompanyProfile(principal),
    listWinLossForOrg(principal),
  ]);

  const constraints = companyProfile ?? {
    ...DEFAULT_EMPTY_CONSTRAINTS,
    companyName: "Workspace Company",
    primaryKpi: "Net Revenue Retention",
    targetSegment: "B2B Customers",
  };

  const { patterns, headlinePattern } = correlateStrategicPatterns(materialSignals);
  const rivalInputs: RivalSignalInput[] = materialSignals.map((s) => ({
    id: s.id,
    competitor: s.competitor,
    category: s.category,
    field: s.field,
    summary: s.deltaSummary,
    materialityScore: s.materialityScore,
  }));
  const winLossFiltered = competitorName
    ? winLossData.records.filter(
        (r) => normalizeCompetitorKey(r.competitor) === normalizeCompetitorKey(competitorName)
      )
    : winLossData.records;
  const decidedDeals = winLossFiltered.filter(
    (r) => r.outcome === "won" || r.outcome === "expanded" || r.outcome === "lost" || r.outcome === "churned"
  );

  // Correlation vs Causation classification
  const causalBasis: "winloss_backed" | "partially_corroborated" | "correlational_only" =
    decidedDeals.length >= 3
      ? "winloss_backed"
      : decidedDeals.length >= 1
        ? "partially_corroborated"
        : "correlational_only";
  const causalWarning =
    causalBasis === "correlational_only"
      ? `External change observed without closed-deal win-loss records for ${competitorName || "this rival"} yet (correlation only — do NOT infer causal deal loss without CRM win-loss validation).`
      : causalBasis === "partially_corroborated"
        ? `Only ${decidedDeals.length} decided win-loss record(s) exist for ${competitorName}; treat strategic implications as directional until >=3 closed deals corroborate causation.`
        : `Corroborated across ${decidedDeals.length} decided win-loss deal(s) against ${competitorName}.`;

  const debate = runDeterministicDebate(materialSignals, filteredNoise, constraints, headlinePattern);
  let synthesis = debate.verdict.synthesis;
  let telemetry: StepTelemetry = {
    source: "deterministic_local",
    tokensInput: null,
    tokensOutput: null,
    costUsd: null,
    claimsProduced: 1,
    claimsSupported: evidenceIds.size > 0 ? 1 : 0,
    toolCallsExecuted: 1,
  };

  if (
    materialSignals.length > 0 &&
    isOpenRouterConfigured() &&
    input.disableLiveLlm !== true
  ) {
    const call = await callGoogleViaOpenRouter({
      model: VERIFIED_GOOGLE_MODELS.default,
      systemPrompt:
        "You are a B2B Competitive Strategy Chief of Staff. Summarize strategic implications strictly from the verified signals and win-loss facts provided. Explicitly distinguish correlation from causation. Never invent facts.",
      userPrompt: `Company: ${constraints.companyName} (${constraints.stage}, ${constraints.runwayMonths}m runway, priority: ${constraints.priority})\nPattern: ${headlinePattern.name} (Threat ${headlinePattern.threatScore}/100)\nSignals:\n${materialSignals
        .slice(0, 4)
        .map((s) => `- ${s.competitor} (${s.category}): ${s.deltaSummary}`)
        .join("\n")}\nWin-Loss Causation Note: ${causalWarning}`,
      maxTokens: 280,
      temperature: 0.15,
      timeoutMs: 10_000,
    });
    if (call.ok && call.text) {
      synthesis = call.text.trim();
      telemetry = {
        source: call.usage ? "provider_reported" : "unavailable",
        modelUsed: call.modelUsed,
        tokensInput: call.usage?.promptTokens ?? null,
        tokensOutput: call.usage?.completionTokens ?? null,
        costUsd: null,
        claimsProduced: 1,
        claimsSupported: evidenceIds.size > 0 ? 1 : 0,
        toolCallsExecuted: 1,
      };
    }
  }

  for (const r of winLossFiltered) {
    if (r.evidenceId) evidenceIds.add(r.evidenceId);
  }
  const allEvIds = [...evidenceIds];

  return {
    status: "completed",
    summary: `Investigated "${headlinePattern.name}" -> Stance: ${debate.verdict.stance} (${causalBasis}).`,
    output: {
      competitorId,
      competitorName: competitorName || materialSignals[0]?.competitor || "Monitored Competitor",
      headlinePattern,
      patterns,
      stance: debate.verdict.stance,
      headline: debate.verdict.headline,
      synthesis,
      confidenceScore: debate.verdict.confidenceScore,
      scenarios: debate.verdict.scenarios,
      causalBasis,
      causalWarning,
      winLossDealsReviewed: decidedDeals.length,
      rivalSignalCount: rivalInputs.length,
      evidenceIds: allEvIds,
    },
    evidenceIds: allEvIds,
    claimsProduced: 1,
    claimsSupported: allEvIds.length > 0 ? 1 : 0,
    toolCallsExecuted: 1,
    telemetry,
  };
}

/**
 * Handler 4: `sl.update_battlecard`
 * Generates & persists the evidence-backed BattlecardDocument in normalized `domain_records`
 * strictly grounded in verified snapshots & win-loss evidence, and writes semantic org memory.
 */
async function updateBattlecardHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const principal = buildScopedPrincipalFromCtx(ctx);
  const input = mergeStepInput(ctx);

  let competitorId: string | undefined = typeof input.competitorId === "string" ? input.competitorId : undefined;
  let competitorName = typeof input.competitorName === "string" ? input.competitorName : "";
  const upstreamEvIds = new Set<string>();

  for (const dep of Object.values(ctx.dependencyOutputs)) {
    if (!competitorId && typeof dep.competitorId === "string") competitorId = dep.competitorId;
    if (!competitorName && typeof dep.competitorName === "string") competitorName = dep.competitorName;
    if (Array.isArray(dep.evidenceIds)) {
      for (const id of dep.evidenceIds) if (typeof id === "string") upstreamEvIds.add(id);
    }
  }

  const target = competitorId || competitorName;
  if (!target) {
    return {
      status: "failed",
      summary: "Cannot update battlecard: competitorId or competitorName missing.",
      output: {},
      error: "MISSING_COMPETITOR_IDENTIFIER",
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const battlecard = await generateOrUpdateBattlecard(principal, target, {
    disableLiveLlm: input.disableLiveLlm === true,
  });

  for (const id of battlecard.citedEvidenceIds) upstreamEvIds.add(id);
  const allEvIds = [...upstreamEvIds];

  await ctx.recordMemory({
    layer: "semantic",
    title: `Battlecard v${battlecard.version}: ${battlecard.competitorName}`,
    content: `${battlecard.overview} | Pricing: ${battlecard.pricingComparison} | Cited evidence: ${battlecard.citedEvidenceIds.join(", ") || "none"}`,
    tags: ["battlecard", battlecard.competitorName.toLowerCase(), battlecard.evidenceStatus],
    sourceRef: `battlecard:${battlecard.id}:v${battlecard.version}`,
  });

  return {
    status: "completed",
    summary: `Updated ${battlecard.competitorName} battlecard to v${battlecard.version} (${battlecard.evidenceStatus}, ${battlecard.citedEvidenceIds.length} cited evidence record(s)).`,
    output: {
      battlecardId: battlecard.id,
      competitorId: battlecard.competitorId,
      competitorName: battlecard.competitorName,
      version: battlecard.version,
      evidenceStatus: battlecard.evidenceStatus,
      citedEvidenceIds: battlecard.citedEvidenceIds,
      objectionCount: battlecard.objectionHandlers.length,
      trapQuestionCount: battlecard.trapSettingQuestions.length,
      llmMode: battlecard.llmMode,
      evidenceIds: allEvIds,
    },
    evidenceIds: allEvIds,
    claimsProduced: Math.max(1, battlecard.objectionHandlers.length),
    claimsSupported: battlecard.citedEvidenceIds.length > 0 ? Math.max(1, battlecard.objectionHandlers.length) : 0,
    toolCallsExecuted: 1,
    telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

/**
 * Handler 5: `sl.record_experiment_outcome`
 * Enforces human approval when `approvalRequired` is true, then either creates/evaluates
 * a Strategic Experiment or records a verified Loop E OutcomeRecord + procedural lesson.
 */
async function recordExperimentOutcomeHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  if (ctx.run.approvalRequired && !ctx.run.approvedBy) {
    return {
      status: "blocked",
      summary: "Blocked: human approval is required before committing strategic response or experiment outcome.",
      output: { approved: false },
      error: "APPROVAL_REQUIRED",
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const principal = buildScopedPrincipalFromCtx(ctx);
  const input = mergeStepInput(ctx);

  let competitorName = typeof input.competitorName === "string" ? input.competitorName : "";
  let recommendedHeadline = "";
  const upstreamEvIds = new Set<string>(ctx.run.evidenceIds);

  for (const dep of Object.values(ctx.dependencyOutputs)) {
    if (!competitorName && typeof dep.competitorName === "string") competitorName = dep.competitorName;
    if (!recommendedHeadline && typeof dep.headline === "string") recommendedHeadline = dep.headline;
    if (Array.isArray(dep.evidenceIds)) {
      for (const id of dep.evidenceIds) if (typeof id === "string") upstreamEvIds.add(id);
    }
  }

  const experimentId = typeof input.experimentId === "string" ? input.experimentId : undefined;
  const metricBasis = (typeof input.metricBasis === "string" ? input.metricBasis : "measured") as MetricBasis;

  if (experimentId) {
    const verdict = (typeof input.outcomeVerdict === "string"
      ? input.outcomeVerdict
      : "validated") as OutcomeVerdict;
    const actualValue =
      typeof input.actualValue === "string" && input.actualValue.trim()
        ? input.actualValue.trim()
        : "Measured post-response result logged";
    const lessonsLearned =
      typeof input.lessonsLearned === "string" ? input.lessonsLearned.trim() : "";

    const updated = await updateStrategicExperiment(principal, {
      id: experimentId,
      status: "evaluated",
      actualValue,
      outcomeVerdict: verdict,
      lessonsLearned,
      metricBasis,
      baselineMinutes: typeof input.baselineMinutes === "number" ? input.baselineMinutes : undefined,
      actualMinutes: typeof input.actualMinutes === "number" ? input.actualMinutes : undefined,
    });

    return {
      status: "completed",
      summary: `Evaluated experiment ${updated.experiment.title} (${verdict}) and recorded Loop E outcome ${updated.outcomeRecord?.id || ""}.`,
      output: {
        experimentId: updated.experiment.id,
        outcomeId: updated.outcomeRecord?.id ?? null,
        verdict,
        metricBasis,
        approvedBy: ctx.run.approvedBy ?? null,
        evidenceIds: [...upstreamEvIds],
      },
      evidenceIds: [...upstreamEvIds],
      claimsProduced: 1,
      claimsSupported: upstreamEvIds.size > 0 ? 1 : 0,
      toolCallsExecuted: 1,
      telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
    };
  }

  // Create a tracked strategic experiment + log real Loop E outcome
  const expTitle =
    typeof input.experimentTitle === "string" && input.experimentTitle.trim()
      ? input.experimentTitle.trim()
      : `Counter-Play vs ${competitorName || "Competitor"}: ${recommendedHeadline.slice(0, 60) || ctx.run.objective.slice(0, 60)}`;
  const hypothesis =
    typeof input.hypothesis === "string" && input.hypothesis.trim()
      ? input.hypothesis.trim()
      : `Evidence-backed battlecard and targeted response against ${competitorName || "rival"} improves competitive win rate without list-price erosion.`;

  const createdExp = await createStrategicExperiment(principal, {
    title: expTitle,
    hypothesis,
    rivalMoveRef: ctx.run.objective.slice(0, 140),
    competitor: competitorName || "Monitored Competitor",
    targetMetric:
      typeof input.targetMetric === "string" && input.targetMetric.trim()
        ? input.targetMetric.trim()
        : "Competitive Win Rate & Battlecard Usage",
    baselineValue:
      typeof input.baselineValue === "string" && input.baselineValue.trim()
        ? input.baselineValue.trim()
        : "Pre-change baseline",
    status: ctx.run.approvedBy ? "approved" : "proposed",
    metricBasis,
    baselineMinutes: typeof input.baselineMinutes === "number" ? input.baselineMinutes : 60,
    actualMinutes: typeof input.actualMinutes === "number" ? input.actualMinutes : 15,
  });

  const outcome = await recordOutcomeAndFeedback(principal, {
    runId: ctx.run.id,
    entityId: createdExp.entityId,
    category: "competitive-intelligence-loop",
    metricBasis,
    recommendationAccepted: true,
    reworkRequired: false,
    baselineMinutes: typeof input.baselineMinutes === "number" ? input.baselineMinutes : 60,
    actualMinutes: typeof input.actualMinutes === "number" ? input.actualMinutes : 15,
    expectedOutcome:
      typeof input.expectedOutcome === "string" && input.expectedOutcome.trim()
        ? input.expectedOutcome.trim()
        : `Detect verified change, update ${competitorName || "competitor"} battlecard, and launch approved counter-experiment.`,
    actualOutcome:
      typeof input.actualOutcome === "string" && input.actualOutcome.trim()
        ? input.actualOutcome.trim()
        : `Completed closed CI loop; battlecard updated and experiment ${createdExp.id} queued (${createdExp.status}).`,
  });

  await ctx.recordMemory({
    layer: "procedural",
    title: `CI Response Loop Outcome: ${competitorName || "Competitor"}`,
    content: `Experiment ${createdExp.id} (${createdExp.status}) + Outcome ${outcome.id} (${metricBasis}) recorded${ctx.run.approvedBy ? ` with approval by ${ctx.run.approvedBy}` : ""}.`,
    tags: ["loop-e-outcome", "competitive-response", (competitorName || "competitor").toLowerCase()],
    sourceRef: `outcome:${outcome.id}`,
  });

  return {
    status: "completed",
    summary: `Recorded experiment ${createdExp.id} (${createdExp.status}) and Loop E outcome ${outcome.id} (${metricBasis}).`,
    output: {
      experimentId: createdExp.id,
      experimentStatus: createdExp.status,
      outcomeId: outcome.id,
      metricBasis,
      approvedBy: ctx.run.approvedBy ?? null,
      evidenceIds: [...upstreamEvIds],
    },
    evidenceIds: [...upstreamEvIds],
    claimsProduced: 1,
    claimsSupported: upstreamEvIds.size > 0 ? 1 : 0,
    toolCallsExecuted: 1,
    telemetry: { source: "deterministic_local", tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

let handlersRegistered = false;

export function registerSignalLoopV3Handlers(): void {
  registerStepHandler("sl.observe_source", observeSourceHandler);
  registerStepHandler("sl.diff_and_classify", diffAndClassifyHandler);
  registerStepHandler("sl.investigate_implications", investigateImplicationsHandler);
  registerStepHandler("sl.update_battlecard", updateBattlecardHandler);
  registerStepHandler("sl.record_experiment_outcome", recordExperimentOutcomeHandler);
  handlersRegistered = true;
}

export function areSignalLoopV3HandlersRegistered(): boolean {
  return handlersRegistered;
}

/**
 * Convenience workflow builder for the complete SignalLoop V3 closed loop:
 * Observe -> Diff & Classify -> Investigate Implications -> Update Battlecard -> (Approval Gate) -> Record Outcome
 */
export function buildSignalLoopControlLoopSteps(options?: {
  includeOutcomeStep?: boolean;
}): CustomStepSpec[] {
  const steps: CustomStepSpec[] = [
    {
      stepId: "sl_1_observe",
      handlerKey: "sl.observe_source",
      agentId: "sl_layered_observer",
      name: "Observe Competitor Source (6-Layer Ethical Fetch)",
      dependsOn: [],
    },
    {
      stepId: "sl_2_diff",
      handlerKey: "sl.diff_and_classify",
      agentId: "sl_layered_observer",
      name: "Diff SHA-256 Snapshot & Score Materiality",
      dependsOn: ["sl_1_observe"],
    },
    {
      stepId: "sl_3_investigate",
      handlerKey: "sl.investigate_implications",
      agentId: "sl_adversarial_strategist",
      name: "Investigate Implications & Win-Loss Causation",
      dependsOn: ["sl_2_diff"],
    },
    {
      stepId: "sl_4_battlecard",
      handlerKey: "sl.update_battlecard",
      agentId: "sl_adversarial_strategist",
      name: "Update Evidence-Backed Battlecard",
      dependsOn: ["sl_2_diff", "sl_3_investigate"],
    },
  ];
  if (options?.includeOutcomeStep !== false) {
    steps.push({
      stepId: "sl_5_outcome",
      handlerKey: "sl.record_experiment_outcome",
      agentId: "sl_experiment_outcome",
      name: "Commit Response Experiment & Record Loop E Outcome",
      dependsOn: ["sl_3_investigate", "sl_4_battlecard"],
    });
  }
  return steps;
}

export async function runCompetitiveIntelligenceControlLoop(
  principal: RequestPrincipal,
  input: {
    objective: string;
    competitorId?: string;
    competitorName?: string;
    sourceId?: string;
    targetUrl?: string;
    sourceType?: MonitoredSourceType;
    approvalRequired?: boolean;
    includeOutcomeStep?: boolean;
    idempotencyKey?: string;
    disableLiveLlm?: boolean;
    allowLoopbackForLocalTest?: boolean;
    baselineMinutes?: number;
    actualMinutes?: number;
    metricBasis?: MetricBasis;
  }
): Promise<{ run: AgentRunRecord; deduplicated: boolean }> {
  registerSignalLoopV3Handlers();
  return createControlPlaneRun(principal, {
    workflowType: "signalloop_v3_ci_loop",
    loopType: "F_monitoring",
    trigger: "event",
    objective: input.objective,
    idempotencyKey: input.idempotencyKey,
    approvalRequired: input.approvalRequired ?? true,
    approvalReason:
      "Partner/Admin approval required before committing a strategic response experiment and logging outcome attribution.",
    inputRefs: {
      competitorId: input.competitorId,
      competitorName: input.competitorName,
      sourceId: input.sourceId,
      targetUrl: input.targetUrl,
      sourceType: input.sourceType,
      disableLiveLlm: input.disableLiveLlm,
      allowLoopbackForLocalTest: input.allowLoopbackForLocalTest,
      baselineMinutes: input.baselineMinutes,
      actualMinutes: input.actualMinutes,
      metricBasis: input.metricBasis,
    },
    customSteps: buildSignalLoopControlLoopSteps({
      includeOutcomeStep: input.includeOutcomeStep,
    }),
  });
}

// Auto-register on module load
registerSignalLoopV3Handlers();
