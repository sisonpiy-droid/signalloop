// SignalLoop — Strategic Experiment Tracker, Decision Journal & Longitudinal Snapshot Timeline
// Tenant-scoped via RequestPrincipal + PlatformState.
// Tracks competitive response experiments (proposed -> approved -> running -> evaluated | stopped),
// closes Loop E Outcome Learning automatically on evaluation, persists Decision Journal entries,
// and stores longitudinal website snapshot SHA-256 history with duplicate-announcement suppression.

import crypto from "node:crypto";
import { recordEvidence } from "../platform/evidence";
import { upsertEntityNode, writeOrgMemory } from "../platform/memory";
import {
  listOutcomesForOrg,
  recordOutcomeAndFeedback,
  type ImpactSummary,
} from "../platform/outcomes";
import {
  appendAuditLog,
  hasRoleAtLeast,
  loadPlatformState,
  mutatePlatformState,
} from "../platform/store";
import type {
  MetricBasis,
  OutcomeRecord,
  PlatformState,
  RequestPrincipal,
} from "../platform/types";
import { diffSnapshots } from "./snapshot";
import type {
  LiveSnapshotRecord,
  SignalCategory,
  SnapshotDiffResult,
} from "./types";

export type ExperimentStatus =
  | "proposed"
  | "approved"
  | "running"
  | "evaluated"
  | "stopped";

export type OutcomeVerdict =
  | "pending"
  | "validated"
  | "partially_validated"
  | "invalidated"
  | "inconclusive";

export type CausalDesignType =
  | "controlled_split"
  | "pre_post_observational"
  | "correlational_only";

export interface StrategicExperiment {
  id: string;
  orgId: string;
  title: string;
  hypothesis: string;
  rivalMoveRef: string;
  competitor: string;
  owner: string;
  status: ExperimentStatus;
  targetMetric: string;
  baselineValue: string;
  actualValue?: string;
  outcomeVerdict: OutcomeVerdict;
  lessonsLearned: string;
  metricBasis: MetricBasis;
  causalDesign?: CausalDesignType;
  confounders?: string[];
  causalConfidenceNote?: string;
  baselineMinutes?: number;
  actualMinutes?: number;
  linkedOutcomeId?: string;
  entityId?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionJournalEntry {
  id: string;
  orgId: string;
  title: string;
  competitor: string;
  decision: string;
  rationale: string;
  alternativesConsidered: string[];
  evidenceIds: string[];
  experimentId?: string;
  owner: string;
  reviewDate?: string;
  status: "active" | "revisited" | "superseded";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersistedSnapshotEntry {
  id: string;
  orgId: string;
  url: string;
  normalizedUrl: string;
  competitor: string;
  category: SignalCategory;
  contentHash: string;
  announcementHash: string;
  title: string;
  wordCount: number;
  httpStatus: number;
  extractedPrices: string[];
  extractedHeadings: string[];
  securityKeywords: string[];
  featureKeywords: string[];
  summaryText: string;
  capturedAt: string;
  lastSeenAt: string;
  duplicateSuppressedCount: number;
  isMaterialChange: boolean;
  diffSummary: string;
  diff?: SnapshotDiffResult;
  previousSnapshotId?: string;
  evidenceId?: string;
  entityId?: string;
}

const VALID_STATUSES = new Set<ExperimentStatus>([
  "proposed",
  "approved",
  "running",
  "evaluated",
  "stopped",
]);

const VALID_VERDICTS = new Set<OutcomeVerdict>([
  "pending",
  "validated",
  "partially_validated",
  "invalidated",
  "inconclusive",
]);

const VALID_METRIC_BASIS = new Set<MetricBasis>([
  "measured",
  "user_reported",
  "estimated",
  "hypothetical",
]);

function ensureDomainArray<T>(
  state: PlatformState,
  orgId: string,
  key: "experiments" | "decisionJournal" | "snapshots"
): T[] {
  if (!state.domainData[orgId]) {
    state.domainData[orgId] = {};
  }
  const existing = state.domainData[orgId][key];
  if (!Array.isArray(existing)) {
    state.domainData[orgId][key] = [];
  }
  return state.domainData[orgId][key] as T[];
}

export function normalizeSnapshotUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const pathname = parsed.pathname.replace(/\/+$/, "").toLowerCase() || "/";
    return `${parsed.origin.toLowerCase()}${pathname}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, "");
  }
}

function stripVolatileDatesAndWhitespace(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b\d{4}-\d{2}-\d{2}(?:t\d{2}:\d{2}:\d{2}(?:\.\d+)?z?)?\b/gi, " ")
    .replace(
      /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{2,4}\b/gi,
      " "
    )
    .replace(
      /\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{2,4}\b/gi,
      " "
    )
    .replace(
      /\b(?:updated|posted|published|captured)\s+\d+\s+(?:secs?|seconds?|mins?|minutes?|hours?|days?)\s+ago\b/gi,
      " "
    )
    .replace(/(?:©|\(c\)|copyright)\s*\d{4}/gi, " ")
    .replace(/(?<!\d)\.(?!\d)/g, " ")
    .replace(/[^a-z0-9$%₹€£./]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Deterministic SHA-256 announcement fingerprint for duplicate-announcement suppression.
 * Normalizes competitor, title, extracted prices, headings, compliance/feature keywords,
 * and date-stripped body excerpt so republished identical announcements are caught cleanly.
 */
export function computeAnnouncementHash(
  snapshot: Pick<
    LiveSnapshotRecord,
    | "competitor"
    | "title"
    | "extractedPrices"
    | "extractedHeadings"
    | "securityKeywords"
    | "featureKeywords"
    | "summaryText"
  >
): string {
  const canonicalPayload = [
    snapshot.competitor.trim().toLowerCase(),
    stripVolatileDatesAndWhitespace(snapshot.title || ""),
    [...(snapshot.extractedPrices ?? [])]
      .map((p) => p.trim().toLowerCase())
      .sort()
      .join("|"),
    [...(snapshot.extractedHeadings ?? [])]
      .map((h) => stripVolatileDatesAndWhitespace(h))
      .sort()
      .join("|"),
    [...(snapshot.securityKeywords ?? [])]
      .map((k) => k.trim().toLowerCase())
      .sort()
      .join("|"),
    [...(snapshot.featureKeywords ?? [])]
      .map((k) => k.trim().toLowerCase())
      .sort()
      .join("|"),
    stripVolatileDatesAndWhitespace(snapshot.summaryText || ""),
  ].join("::");

  return crypto.createHash("sha256").update(canonicalPayload).digest("hex");
}

function toLiveSnapshotRecord(entry: PersistedSnapshotEntry): LiveSnapshotRecord {
  return {
    id: entry.id,
    url: entry.url,
    competitor: entry.competitor,
    category: entry.category,
    capturedAt: entry.capturedAt,
    httpStatus: entry.httpStatus,
    title: entry.title,
    wordCount: entry.wordCount,
    contentHash: entry.contentHash,
    extractedPrices: entry.extractedPrices,
    extractedHeadings: entry.extractedHeadings,
    securityKeywords: entry.securityKeywords,
    featureKeywords: entry.featureKeywords,
    summaryText: entry.summaryText,
    byteLength: entry.summaryText.length,
  };
}

/**
 * Persists a live website snapshot into the org's longitudinal SHA-256 history.
 * Automatically suppresses duplicate announcements (exact contentHash OR canonical announcementHash)
 * and computes longitudinal diffs against the previous persisted snapshot when no baseline is supplied.
 */
export async function recordLongitudinalSnapshot(
  principal: RequestPrincipal,
  snapshot: LiveSnapshotRecord,
  suppliedDiff?: SnapshotDiffResult
): Promise<{
  entry: PersistedSnapshotEntry;
  deduplicated: boolean;
  duplicateReason?: "exact_content_hash" | "duplicate_announcement_hash";
  duplicateOfId?: string;
  suppressedCount: number;
  computedDiff: SnapshotDiffResult | null;
  historyCount: number;
}> {
  const normalizedUrl = normalizeSnapshotUrl(snapshot.url);
  const announcementHash = computeAnnouncementHash(snapshot);
  const competitorKey = snapshot.competitor.trim().toLowerCase();
  const now = new Date().toISOString();

  // First check inside serialized state whether this snapshot is a duplicate
  const preCheck = await mutatePlatformState((state) => {
    const bucket = ensureDomainArray<PersistedSnapshotEntry>(
      state,
      principal.orgId,
      "snapshots"
    );

    const exactMatch = bucket.find(
      (s) =>
        s.orgId === principal.orgId &&
        s.contentHash === snapshot.contentHash &&
        (s.normalizedUrl === normalizedUrl ||
          s.competitor.trim().toLowerCase() === competitorKey)
    );
    if (exactMatch) {
      exactMatch.duplicateSuppressedCount += 1;
      exactMatch.lastSeenAt = now;
      appendAuditLog(state, {
        orgId: principal.orgId,
        actorId: principal.userId,
        actorRole: principal.role,
        action: "snapshot.duplicate_suppressed",
        resourceType: "snapshot",
        resourceId: exactMatch.id,
        details: {
          reason: "exact_content_hash",
          contentHash: snapshot.contentHash.slice(0, 16),
          suppressedCount: exactMatch.duplicateSuppressedCount,
        },
      });
      return {
        deduplicated: true as const,
        duplicateReason: "exact_content_hash" as const,
        existing: exactMatch,
        historyCount: bucket.length,
      };
    }

    const announcementMatch = bucket.find(
      (s) =>
        s.orgId === principal.orgId &&
        s.competitor.trim().toLowerCase() === competitorKey &&
        s.announcementHash === announcementHash
    );
    if (announcementMatch) {
      announcementMatch.duplicateSuppressedCount += 1;
      announcementMatch.lastSeenAt = now;
      appendAuditLog(state, {
        orgId: principal.orgId,
        actorId: principal.userId,
        actorRole: principal.role,
        action: "snapshot.duplicate_suppressed",
        resourceType: "snapshot",
        resourceId: announcementMatch.id,
        details: {
          reason: "duplicate_announcement_hash",
          announcementHash: announcementHash.slice(0, 16),
          suppressedCount: announcementMatch.duplicateSuppressedCount,
        },
      });
      return {
        deduplicated: true as const,
        duplicateReason: "duplicate_announcement_hash" as const,
        existing: announcementMatch,
        historyCount: bucket.length,
      };
    }

    const previousForUrl = bucket.find(
      (s) => s.orgId === principal.orgId && s.normalizedUrl === normalizedUrl
    );
    return {
      deduplicated: false as const,
      previousForUrl: previousForUrl ?? null,
      historyCount: bucket.length,
    };
  });

  if (preCheck.deduplicated) {
    const noChangeDiff: SnapshotDiffResult = suppliedDiff ?? {
      hasChanged: false,
      hashChanged: false,
      addedPrices: [],
      removedPrices: [],
      addedHeadings: [],
      removedHeadings: [],
      addedKeywords: [],
      removedKeywords: [],
      wordCountDelta: 0,
      wordCountDeltaPct: 0,
      generatedSnapshots: [],
      diffSummary: `Duplicate announcement suppressed (${preCheck.duplicateReason === "exact_content_hash" ? "identical SHA-256 content hash" : "canonical announcement SHA-256 match"} with snapshot ${preCheck.existing.id}).`,
    };
    return {
      entry: preCheck.existing,
      deduplicated: true,
      duplicateReason: preCheck.duplicateReason,
      duplicateOfId: preCheck.existing.id,
      suppressedCount: preCheck.existing.duplicateSuppressedCount,
      computedDiff: noChangeDiff,
      historyCount: preCheck.historyCount,
    };
  }

  // Genuine new snapshot — compute diff against prior persisted snapshot if caller omitted baseline
  const computedDiff =
    suppliedDiff ??
    (preCheck.previousForUrl
      ? diffSnapshots(toLiveSnapshotRecord(preCheck.previousForUrl), snapshot)
      : null);

  const isMaterialChange = !preCheck.previousForUrl
    ? true
    : Boolean(
        computedDiff &&
          (computedDiff.addedPrices.length > 0 ||
            computedDiff.removedPrices.length > 0 ||
            computedDiff.addedKeywords.length > 0 ||
            computedDiff.removedKeywords.length > 0 ||
            computedDiff.addedHeadings.length > 0 ||
            Math.abs(computedDiff.wordCountDelta) >= 25)
      );

  const diffSummary = computedDiff
    ? computedDiff.diffSummary
    : `Initial baseline captured (${snapshot.wordCount} words, ${snapshot.extractedPrices.length} pricing token(s), ${snapshot.securityKeywords.length} security keyword(s)).`;

  // Update entity graph & evidence ledger
  const { entity } = await upsertEntityNode(principal, {
    entityType: "competitor",
    name: snapshot.competitor,
    domainOrAlias: snapshot.url,
    attributes: {
      latestSnapshotHash: snapshot.contentHash.slice(0, 16),
      latestPrices: snapshot.extractedPrices.slice(0, 6),
      securityKeywords: snapshot.securityKeywords,
    },
    snapshotSummary: `${snapshot.category.toUpperCase()} snapshot (${snapshot.contentHash.slice(0, 12)}): ${diffSummary}`,
    sourceRef: snapshot.url,
  });

  const evidence = await recordEvidence(principal, {
    entityId: entity.id,
    claim: `${snapshot.competitor} ${snapshot.category} snapshot captured (${snapshot.contentHash.slice(0, 12)}): ${diffSummary}`,
    classification: "verified_fact",
    sourceUrl: snapshot.url,
    documentRef: `Snapshot SHA-256 #${snapshot.contentHash.slice(0, 12)}`,
    excerpt: snapshot.summaryText || snapshot.title,
    sourceType: "live_web",
    sourceReliability: 93,
    extractionMethod: "signalloop-sha256-longitudinal-differ",
    publishedAt: snapshot.capturedAt,
  });

  const entry: PersistedSnapshotEntry = {
    id: snapshot.id || `snap_${crypto.randomBytes(5).toString("hex")}`,
    orgId: principal.orgId,
    url: snapshot.url,
    normalizedUrl,
    competitor: snapshot.competitor,
    category: snapshot.category,
    contentHash: snapshot.contentHash,
    announcementHash,
    title: snapshot.title,
    wordCount: snapshot.wordCount,
    httpStatus: snapshot.httpStatus,
    extractedPrices: snapshot.extractedPrices,
    extractedHeadings: snapshot.extractedHeadings,
    securityKeywords: snapshot.securityKeywords,
    featureKeywords: snapshot.featureKeywords,
    summaryText: snapshot.summaryText,
    capturedAt: snapshot.capturedAt,
    lastSeenAt: now,
    duplicateSuppressedCount: 0,
    isMaterialChange,
    diffSummary,
    diff: computedDiff ?? undefined,
    previousSnapshotId: preCheck.previousForUrl?.id,
    evidenceId: evidence.id,
    entityId: entity.id,
  };

  const historyCount = await mutatePlatformState((state) => {
    const bucket = ensureDomainArray<PersistedSnapshotEntry>(
      state,
      principal.orgId,
      "snapshots"
    );
    bucket.unshift(entry);
    if (bucket.length > 200) {
      state.domainData[principal.orgId].snapshots = bucket.slice(0, 200);
    }
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "snapshot.persisted",
      resourceType: "snapshot",
      resourceId: entry.id,
      details: {
        competitor: entry.competitor,
        url: entry.normalizedUrl,
        contentHash: entry.contentHash.slice(0, 16),
        isMaterialChange: entry.isMaterialChange,
        evidenceId: evidence.id,
      },
    });
    return (state.domainData[principal.orgId].snapshots as PersistedSnapshotEntry[]).length;
  });

  return {
    entry,
    deduplicated: false,
    suppressedCount: 0,
    computedDiff,
    historyCount,
  };
}

export async function listLongitudinalSnapshots(
  principal: RequestPrincipal,
  filters?: { competitor?: string; url?: string; limit?: number }
): Promise<PersistedSnapshotEntry[]> {
  const state = await loadPlatformState();
  const raw = Array.isArray(state.domainData[principal.orgId]?.snapshots)
    ? (state.domainData[principal.orgId].snapshots as PersistedSnapshotEntry[]).filter(
        (s) => s.orgId === principal.orgId
      )
    : [];

  let filtered = raw;
  if (filters?.competitor) {
    const compLower = filters.competitor.trim().toLowerCase();
    filtered = filtered.filter((s) =>
      s.competitor.toLowerCase().includes(compLower)
    );
  }
  if (filters?.url) {
    const norm = normalizeSnapshotUrl(filters.url);
    filtered = filtered.filter((s) => s.normalizedUrl === norm);
  }
  return filtered.slice(0, filters?.limit ?? 80);
}

export async function listStrategyOpsForOrg(
  principal: RequestPrincipal
): Promise<{
  experiments: StrategicExperiment[];
  decisionJournal: DecisionJournalEntry[];
  snapshots: PersistedSnapshotEntry[];
  outcomeSummary: ImpactSummary;
}> {
  const [state, outcomeData] = await Promise.all([
    loadPlatformState(),
    listOutcomesForOrg(principal),
  ]);

  const orgDomain = state.domainData[principal.orgId] ?? {};
  const experiments = Array.isArray(orgDomain.experiments)
    ? (orgDomain.experiments as StrategicExperiment[]).filter(
        (e) => e.orgId === principal.orgId
      )
    : [];
  const decisionJournal = Array.isArray(orgDomain.decisionJournal)
    ? (orgDomain.decisionJournal as DecisionJournalEntry[]).filter(
        (d) => d.orgId === principal.orgId
      )
    : [];
  const snapshots = Array.isArray(orgDomain.snapshots)
    ? (orgDomain.snapshots as PersistedSnapshotEntry[]).filter(
        (s) => s.orgId === principal.orgId
      )
    : [];

  return {
    experiments,
    decisionJournal,
    snapshots,
    outcomeSummary: outcomeData.summary,
  };
}

export async function createStrategicExperiment(
  principal: RequestPrincipal,
  input: {
    title: string;
    hypothesis: string;
    rivalMoveRef: string;
    competitor?: string;
    owner?: string;
    status?: ExperimentStatus;
    targetMetric: string;
    baselineValue: string;
    metricBasis?: MetricBasis;
    causalDesign?: CausalDesignType;
    confounders?: string[];
    causalConfidenceNote?: string;
    baselineMinutes?: number;
    actualMinutes?: number;
  }
): Promise<StrategicExperiment> {
  const title = input.title?.trim();
  const hypothesis = input.hypothesis?.trim();
  const targetMetric = input.targetMetric?.trim();
  const baselineValue = input.baselineValue?.trim();
  if (!title) throw new Error("Experiment title is required.");
  if (!hypothesis) throw new Error("Experiment hypothesis is required.");
  if (!targetMetric) throw new Error("Target metric is required.");
  if (!baselineValue) throw new Error("Baseline value is required.");

  const requestedStatus: ExperimentStatus =
    input.status && VALID_STATUSES.has(input.status) ? input.status : "proposed";

  if (
    (requestedStatus === "approved" || requestedStatus === "running") &&
    principal.authenticated && !hasRoleAtLeast(principal.role, "partner")
  ) {
    throw new Error(
      "FORBIDDEN: Only Partner or Admin roles may directly approve or launch strategic experiments."
    );
  }

  const competitor = input.competitor?.trim() || "Primary Competitor";
  const rivalMoveRef = input.rivalMoveRef?.trim() || "Competitive Intelligence Signal";
  const owner = input.owner?.trim() || principal.displayName;
  const metricBasis: MetricBasis =
    input.metricBasis && VALID_METRIC_BASIS.has(input.metricBasis)
      ? input.metricBasis
      : "measured";
  const causalDesign: CausalDesignType =
    input.causalDesign === "controlled_split" ||
    input.causalDesign === "pre_post_observational" ||
    input.causalDesign === "correlational_only"
      ? input.causalDesign
      : "pre_post_observational";
  const confounders = Array.isArray(input.confounders)
    ? input.confounders.map((c) => c.trim()).filter(Boolean).slice(0, 8)
    : [];
  const causalConfidenceNote =
    input.causalConfidenceNote?.trim() ||
    (causalDesign === "controlled_split"
      ? "Controlled split cohort design — supports causal attribution when sample size is adequate."
      : causalDesign === "correlational_only"
        ? "Correlational observation only — external market shifts or seasonality may explain outcome variance."
        : "Pre/post observational test — distinguishes directional lift from strict randomized causation; track confounders explicitly.");

  const { entity } = await upsertEntityNode(principal, {
    entityType: "competitor",
    name: competitor,
    attributes: { latestExperimentTitle: title },
    snapshotSummary: `Proposed strategic experiment "${title}" responding to ${rivalMoveRef}`,
    sourceRef: `experiment:${title}`,
  });

  const now = new Date().toISOString();
  const experiment: StrategicExperiment = {
    id: `exp_${crypto.randomBytes(5).toString("hex")}`,
    orgId: principal.orgId,
    title,
    hypothesis,
    rivalMoveRef,
    competitor,
    owner,
    status: requestedStatus,
    targetMetric,
    baselineValue,
    outcomeVerdict: "pending",
    lessonsLearned: "",
    metricBasis,
    causalDesign,
    confounders,
    causalConfidenceNote,
    baselineMinutes: input.baselineMinutes,
    actualMinutes: input.actualMinutes,
    entityId: entity.id,
    approvedBy:
      requestedStatus === "approved" || requestedStatus === "running"
        ? principal.email
        : undefined,
    approvedAt:
      requestedStatus === "approved" || requestedStatus === "running"
        ? now
        : undefined,
    createdBy: principal.email,
    createdAt: now,
    updatedAt: now,
  };

  await mutatePlatformState((state) => {
    const bucket = ensureDomainArray<StrategicExperiment>(
      state,
      principal.orgId,
      "experiments"
    );
    bucket.unshift(experiment);
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "experiment.created",
      resourceType: "strategic_experiment",
      resourceId: experiment.id,
      details: {
        title: experiment.title,
        competitor: experiment.competitor,
        status: experiment.status,
      },
    });
  });

  return experiment;
}

export async function updateStrategicExperiment(
  principal: RequestPrincipal,
  input: {
    id: string;
    status?: ExperimentStatus;
    owner?: string;
    targetMetric?: string;
    baselineValue?: string;
    actualValue?: string;
    outcomeVerdict?: OutcomeVerdict;
    lessonsLearned?: string;
    metricBasis?: MetricBasis;
    baselineMinutes?: number;
    actualMinutes?: number;
  }
): Promise<{
  experiment: StrategicExperiment;
  outcomeRecord?: OutcomeRecord;
}> {
  if (!input.id?.trim()) throw new Error("Experiment id is required.");

  if (
    input.status === "approved" &&
    principal.authenticated && !hasRoleAtLeast(principal.role, "partner")
  ) {
    throw new Error(
      "FORBIDDEN: Only Partner or Admin roles may approve strategic experiments."
    );
  }

  let shouldRecordOutcome = false;

  const updated = await mutatePlatformState((state) => {
    const bucket = ensureDomainArray<StrategicExperiment>(
      state,
      principal.orgId,
      "experiments"
    );
    const exp = bucket.find(
      (item) => item.id === input.id && item.orgId === principal.orgId
    );
    if (!exp) {
      throw new Error("Experiment not found or access denied.");
    }

    const now = new Date().toISOString();
    const prevVerdict = exp.outcomeVerdict;

    if (input.owner?.trim()) exp.owner = input.owner.trim();
    if (input.targetMetric?.trim()) exp.targetMetric = input.targetMetric.trim();
    if (input.baselineValue?.trim()) exp.baselineValue = input.baselineValue.trim();
    if (typeof input.actualValue === "string") exp.actualValue = input.actualValue.trim();
    if (typeof input.lessonsLearned === "string") {
      exp.lessonsLearned = input.lessonsLearned.trim();
    }
    if (input.metricBasis && VALID_METRIC_BASIS.has(input.metricBasis)) {
      exp.metricBasis = input.metricBasis;
    }
    if (typeof input.baselineMinutes === "number") {
      exp.baselineMinutes = input.baselineMinutes;
    }
    if (typeof input.actualMinutes === "number") {
      exp.actualMinutes = input.actualMinutes;
    }

    if (input.outcomeVerdict && VALID_VERDICTS.has(input.outcomeVerdict)) {
      exp.outcomeVerdict = input.outcomeVerdict;
    }

    if (input.status && VALID_STATUSES.has(input.status)) {
      if (input.status === "approved") {
        exp.approvedBy = principal.email;
        exp.approvedAt = now;
      }
      exp.status = input.status;
    } else if (
      exp.outcomeVerdict !== "pending" &&
      exp.status !== "stopped"
    ) {
      exp.status = "evaluated";
    }

    // Trigger Loop E outcome recording whenever experiment transitions into evaluated/decided verdict
    const isDecided =
      exp.status === "evaluated" || exp.outcomeVerdict !== "pending";
    if (
      isDecided &&
      (!exp.linkedOutcomeId ||
        (input.outcomeVerdict && input.outcomeVerdict !== prevVerdict) ||
        typeof input.actualValue === "string")
    ) {
      shouldRecordOutcome = true;
    }

    exp.updatedAt = now;
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "experiment.updated",
      resourceType: "strategic_experiment",
      resourceId: exp.id,
      details: {
        status: exp.status,
        outcomeVerdict: exp.outcomeVerdict,
        hasActualValue: Boolean(exp.actualValue),
      },
    });
    return { ...exp };
  });

  let outcomeRecord: OutcomeRecord | undefined;

  if (shouldRecordOutcome) {
    const verdict =
      updated.outcomeVerdict === "pending"
        ? "inconclusive"
        : updated.outcomeVerdict;
    const accepted =
      verdict === "validated" || verdict === "partially_validated";
    const reworkRequired = verdict === "invalidated";

    outcomeRecord = await recordOutcomeAndFeedback(principal, {
      entityId: updated.entityId,
      category: "competitive-experiment",
      metricBasis: updated.metricBasis,
      recommendationAccepted: accepted,
      reworkRequired,
      baselineMinutes: updated.baselineMinutes ?? 180,
      actualMinutes: updated.actualMinutes ?? 35,
      expectedOutcome: `${updated.title} — ${updated.hypothesis} (Target: ${updated.targetMetric}, Baseline: ${updated.baselineValue})`,
      actualOutcome: `Verdict: ${verdict.toUpperCase()} | Actual: ${updated.actualValue || "Observed"} vs Baseline ${updated.baselineValue} (Rival Ref: ${updated.rivalMoveRef})`,
      userCorrection:
        reworkRequired || updated.lessonsLearned
          ? updated.lessonsLearned || `Experiment invalidated (${updated.title}); revise counter-play.`
          : undefined,
      suggestedImprovement: updated.lessonsLearned || undefined,
    });

    if (updated.lessonsLearned) {
      await writeOrgMemory(principal, {
        layer: reworkRequired ? "episodic" : "procedural",
        entityId: updated.entityId,
        title: `Experiment Lesson (${verdict}): ${updated.title}`,
        content: `Hypothesis: ${updated.hypothesis} | Baseline: ${updated.baselineValue} -> Actual: ${updated.actualValue || "N/A"} | Lesson: ${updated.lessonsLearned}`,
        tags: ["experiment-lesson", verdict, updated.competitor.toLowerCase()],
        sourceRef: `experiment:${updated.id}`,
      });
    }

    // Attach linkedOutcomeId back to experiment record
    await mutatePlatformState((state) => {
      const bucket = ensureDomainArray<StrategicExperiment>(
        state,
        principal.orgId,
        "experiments"
      );
      const target = bucket.find(
        (item) => item.id === updated.id && item.orgId === principal.orgId
      );
      if (target) {
        target.linkedOutcomeId = outcomeRecord!.id;
        target.outcomeVerdict = verdict;
        target.updatedAt = new Date().toISOString();
      }
    });
    updated.linkedOutcomeId = outcomeRecord.id;
    updated.outcomeVerdict = verdict;
  }

  return { experiment: updated, outcomeRecord };
}

export async function createDecisionJournalEntry(
  principal: RequestPrincipal,
  input: {
    title: string;
    competitor?: string;
    decision: string;
    rationale: string;
    alternativesConsidered?: string[];
    evidenceIds?: string[];
    experimentId?: string;
    owner?: string;
    reviewDate?: string;
  }
): Promise<DecisionJournalEntry> {
  const title = input.title?.trim();
  const decision = input.decision?.trim();
  const rationale = input.rationale?.trim();
  if (!title) throw new Error("Decision title is required.");
  if (!decision) throw new Error("Decision summary is required.");
  if (!rationale) throw new Error("Decision rationale is required.");

  const now = new Date().toISOString();
  const entry: DecisionJournalEntry = {
    id: `dec_${crypto.randomBytes(5).toString("hex")}`,
    orgId: principal.orgId,
    title,
    competitor: input.competitor?.trim() || "Market-Wide",
    decision,
    rationale,
    alternativesConsidered: (input.alternativesConsidered ?? [])
      .map((a) => a.trim())
      .filter(Boolean),
    evidenceIds: (input.evidenceIds ?? []).map((e) => e.trim()).filter(Boolean),
    experimentId: input.experimentId?.trim() || undefined,
    owner: input.owner?.trim() || principal.displayName,
    reviewDate: input.reviewDate?.trim() || undefined,
    status: "active",
    createdBy: principal.email,
    createdAt: now,
    updatedAt: now,
  };

  await mutatePlatformState((state) => {
    const bucket = ensureDomainArray<DecisionJournalEntry>(
      state,
      principal.orgId,
      "decisionJournal"
    );
    bucket.unshift(entry);
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "decision_journal.recorded",
      resourceType: "decision_journal",
      resourceId: entry.id,
      details: { title: entry.title, competitor: entry.competitor },
    });
  });

  await writeOrgMemory(principal, {
    layer: "procedural",
    title: `Decision Journal: ${entry.title}`,
    content: `Decision: ${entry.decision} | Rationale: ${entry.rationale}${entry.alternativesConsidered.length ? ` | Alternatives Rejected: ${entry.alternativesConsidered.join("; ")}` : ""}`,
    tags: ["decision-journal", entry.competitor.toLowerCase()],
    sourceRef: `decision:${entry.id}`,
  });

  return entry;
}

export async function updateDecisionJournalStatus(
  principal: RequestPrincipal,
  id: string,
  status: DecisionJournalEntry["status"]
): Promise<DecisionJournalEntry> {
  return mutatePlatformState((state) => {
    const bucket = ensureDomainArray<DecisionJournalEntry>(
      state,
      principal.orgId,
      "decisionJournal"
    );
    const found = bucket.find(
      (item) => item.id === id && item.orgId === principal.orgId
    );
    if (!found) throw new Error("Decision journal entry not found or access denied.");
    found.status = status;
    found.updatedAt = new Date().toISOString();
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "decision_journal.status_updated",
      resourceType: "decision_journal",
      resourceId: found.id,
      details: { status },
    });
    return { ...found };
  });
}
