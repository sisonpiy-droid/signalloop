// SignalLoop — Internal Customer Feedback & Win-Loss Correlation Engine
// Strictly tenant-scoped via RequestPrincipal + PlatformState.
// Ingests structured or raw CRM win-loss deal notes & customer feedback, correlates rival
// pricing/feature/reliability signals against actual deal outcomes, computes competitor
// win-rate pressure & top verified loss drivers, and flags unsupported strategic inferences
// when win-loss evidence is thin or contradictory.

import crypto from "node:crypto";
import { recordEvidence } from "../platform/evidence";
import { upsertEntityNode, writeOrgMemory } from "../platform/memory";
import {
  appendAuditLog,
  loadPlatformState,
  mutatePlatformState,
} from "../platform/store";
import type {
  EvidenceRecord,
  PlatformState,
  RequestPrincipal,
} from "../platform/types";

export type DealOutcome = "won" | "lost" | "churned" | "expanded" | "feedback";

export type LossDriverCategory =
  | "pricing"
  | "feature"
  | "reliability"
  | "security_compliance"
  | "packaging"
  | "support"
  | "ux_workflow"
  | "other";

export interface WinLossRecord {
  id: string;
  orgId: string;
  accountName: string;
  competitor: string;
  outcome: DealOutcome;
  dealValueUsd: number;
  segment: string;
  driverCategory: LossDriverCategory;
  secondaryDrivers: LossDriverCategory[];
  rawNote: string;
  sourceRef: string;
  recordedBy: string;
  recordedAt: string;
  evidenceId?: string;
  entityId?: string;
  confidenceScore: number; // 0-100
}

export interface RivalSignalInput {
  id?: string;
  competitor: string;
  category: string;
  field: string;
  summary: string;
  materialityScore?: number;
}

export interface VerifiedLossDriver {
  driver: LossDriverCategory;
  count: number;
  lostArrUsd: number;
  sharePct: number;
  corroboratedByRivalSignal: boolean;
  matchedSignalRefs: string[];
}

export interface CorrelatedRivalMove {
  competitor: string;
  rivalCategory: string;
  rivalField: string;
  mappedDriver: LossDriverCategory;
  lossesMatchingDriver: number;
  winsAgainstCompetitor: number;
  correlationStatus: "corroborated_threat" | "counter_evidenced" | "unverified_watch";
  summary: string;
}

export interface CompetitorWinRateAttribution {
  competitor: string;
  totalRecords: number;
  decidedDeals: number;
  wins: number;
  losses: number;
  feedbackOnly: number;
  winRatePct: number | null;
  lossRatePct: number | null;
  totalWonArrUsd: number;
  totalLostArrUsd: number;
  winRatePressure:
    | "critical"
    | "elevated"
    | "moderate"
    | "favorable"
    | "insufficient_data";
  pressureScore: number; // 0-100
  topVerifiedLossDrivers: VerifiedLossDriver[];
  topWinThemes: Array<{
    driver: LossDriverCategory;
    count: number;
    wonArrUsd: number;
  }>;
  correlatedSignals: CorrelatedRivalMove[];
}

export interface StrategicInferenceCheckInput {
  competitor: string;
  claimedDriver: LossDriverCategory;
  proposedAction: string;
  claimText?: string;
  minSupportingLosses?: number;
}

export interface StrategicInferenceEvaluation {
  supported: boolean;
  status: "supported" | "unsupported_thin_evidence" | "contradicted_by_winloss";
  competitor: string;
  claimedDriver: LossDriverCategory;
  proposedAction: string;
  confidencePct: number;
  supportingDealCount: number;
  contradictingDealCount: number;
  totalCompetitorDeals: number;
  corroboratedByRivalSignal: boolean;
  requiredEvidenceThreshold: number;
  reasons: string[];
  recommendedAction: string;
}

export interface WinLossCorrelationReport {
  generatedAt: string;
  totalRecords: number;
  decidedDeals: number;
  overallWinRatePct: number | null;
  totalWonArrUsd: number;
  totalLostArrUsd: number;
  competitorAttributions: CompetitorWinRateAttribution[];
  topGlobalLossDrivers: VerifiedLossDriver[];
  unsupportedInferences: StrategicInferenceEvaluation[];
}

export interface WinLossIngestInput {
  accountName?: string;
  competitor: string;
  outcome: DealOutcome;
  dealValueUsd?: number;
  segment?: string;
  driverCategory?: LossDriverCategory;
  secondaryDrivers?: LossDriverCategory[];
  rawNote: string;
  sourceRef?: string;
  recordedAt?: string;
}

const VALID_OUTCOMES = new Set<DealOutcome>([
  "won",
  "lost",
  "churned",
  "expanded",
  "feedback",
]);

const VALID_DRIVERS = new Set<LossDriverCategory>([
  "pricing",
  "feature",
  "reliability",
  "security_compliance",
  "packaging",
  "support",
  "ux_workflow",
  "other",
]);

const DRIVER_PATTERNS: Array<{ driver: LossDriverCategory; regex: RegExp }> = [
  {
    driver: "pricing",
    regex:
      /\b(price|pricing|discount|cheaper|expensive|cost|acv|budget|seat\s*rate|mdr|fee\s*hike|overage|bundle\s*price|undercut|credits?)\b/i,
  },
  {
    driver: "reliability",
    regex:
      /\b(outage|downtime|uptime|sla|latency|reliability|incident|p0|p1|5xx|webhook\s*drop|timeout|stability|failover)\b/i,
  },
  {
    driver: "security_compliance",
    regex:
      /\b(soc\s*2|soc2|saml|sso|hipaa|iso\s*27001|fedramp|gdpr|audit\s*logs?|rbac|security|compliance|baa|on-prem|self-hosted)\b/i,
  },
  {
    driver: "packaging",
    regex:
      /\b(seat\s*minimum|enterprise\s*tier|tier\s*gat|paywall|annual\s*lock|free\s*tier|usage\s*cap|packaging|add-on|bundled)\b/i,
  },
  {
    driver: "feature",
    regex:
      /\b(feature|ai\s*copilot|mcp|api|sdk|integration|workflow|automation|roadmap|capability|missing\s+func|streaming|analytics)\b/i,
  },
  {
    driver: "support",
    regex:
      /\b(support|onboarding|migration|concierge|csm|response\s*time|implementation|account\s*manager)\b/i,
  },
  {
    driver: "ux_workflow",
    regex:
      /\b(ux|ui|usability|speed|ergonomics|developer\s*experience|dx|setup\s*time|complexity|learning\s*curve)\b/i,
  },
];

export function normalizeCompetitorKey(name: string): string {
  return name
    .replace(/\([^)]*\)/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function mapSignalCategoryToDriver(
  category: string,
  text = ""
): LossDriverCategory {
  const cat = category.toLowerCase().trim();
  const combined = `${cat} ${text}`.toLowerCase();
  if (/\b(soc\s*2|soc2|saml|sso|hipaa|iso\s*27001|fedramp|compliance|security)\b/i.test(combined)) {
    return "security_compliance";
  }
  if (cat === "pricing") return "pricing";
  if (cat === "packaging") return "packaging";
  if (cat === "outage") return "reliability";
  if (cat === "reviews") {
    if (/\b(outage|downtime|sla|latency|delay|reliability|fail)\b/i.test(combined)) {
      return "reliability";
    }
    if (/\b(support|refund|billing)\b/i.test(combined)) return "support";
    return "ux_workflow";
  }
  if (cat === "changelog" || cat === "hiring") return "feature";
  return "other";
}

export function detectDriversFromText(text: string): {
  primary: LossDriverCategory;
  secondary: LossDriverCategory[];
} {
  const hits: LossDriverCategory[] = [];
  for (const entry of DRIVER_PATTERNS) {
    if (entry.regex.test(text)) {
      hits.push(entry.driver);
    }
  }
  if (hits.length === 0) {
    return { primary: "other", secondary: [] };
  }
  return { primary: hits[0], secondary: hits.slice(1, 3) };
}

function parseDealValueUsd(text: string): number {
  const kMatch = text.match(/(?:\$|usd\s*)(\d+(?:,\d{3})*(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(Number(kMatch[1].replace(/,/g, "")) * 1000);
  }
  const mMatch = text.match(/(?:\$|usd\s*)(\d+(?:\.\d+)?)\s*m\b/i);
  if (mMatch) {
    return Math.round(Number(mMatch[1]) * 1_000_000);
  }
  const plainMatch = text.match(/(?:\$|usd\s*)(\d{1,3}(?:,\d{3})+|\d{4,7})\b/i);
  if (plainMatch) {
    return Math.round(Number(plainMatch[1].replace(/,/g, "")));
  }
  return 0;
}

function detectOutcomeFromText(text: string): DealOutcome {
  if (/\b(churned|cancelled|canceled|switched\s*away|left\s*for|non-renewal)\b/i.test(text)) {
    return "churned";
  }
  if (/\b(lost\s+to|closed[-\s]*lost|deal\s*loss|lost\s+deal|beat\s+us|went\s+with)\b/i.test(text)) {
    return "lost";
  }
  if (/\b(expanded|upsell|upgraded|multi-year\s+expansion)\b/i.test(text)) {
    return "expanded";
  }
  if (/\b(won\s+against|closed[-\s]*won|beat\s+|displaced|migrated\s+from|chose\s+us|won\s+deal|won\s+bake-?off)\b/i.test(text)) {
    return "won";
  }
  return "feedback";
}

function extractCompetitorFromLine(line: string, fallback: string): string {
  const explicit = line.match(
    /(?:competitor|rival)\s*:\s*([A-Za-z0-9][A-Za-z0-9 ._-]{1,40})/i
  );
  if (explicit) return explicit[1].trim().replace(/[.;,]+$/, "");

  const vsMatch = line.match(
    /\b(?:vs\.?|against|lost\s+to|churned\s+to|switched\s+to|displaced|migrated\s+from|beat)\s+([A-Z][A-Za-z0-9._-]*(?:\s+[A-Z][A-Za-z0-9._-]*)?)/
  );
  if (vsMatch) return vsMatch[1].trim().replace(/[.;,]+$/, "");

  return fallback.trim() || "Unattributed Rival";
}

function extractAccountFromLine(line: string, index: number): string {
  const explicit = line.match(/(?:account|deal|customer)\s*:\s*([^|;\-–—]{2,48})/i);
  if (explicit) return explicit[1].trim();

  const prefix = line.match(/^([A-Z][A-Za-z0-9& ._-]{1,36})\s*(?:—|–|\||:|\(\$)/);
  if (prefix) return prefix[1].trim();

  return `CRM Debrief #${index + 1}`;
}

/**
 * Parses unstructured multi-line win-loss notes, call snippets, or customer feedback bullets
 * into structured WinLossIngestInput records.
 */
export function parseWinLossRawNotes(
  rawText: string,
  defaultCompetitor = "Primary Rival",
  defaultSegment = "Mid-Market"
): WinLossIngestInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((l) => l.length >= 10);

  return lines.slice(0, 40).map((line, idx) => {
    const outcome = detectOutcomeFromText(line);
    const competitor = extractCompetitorFromLine(line, defaultCompetitor);
    const accountName = extractAccountFromLine(line, idx);
    const dealValueUsd = parseDealValueUsd(line);
    const drivers = detectDriversFromText(line);
    const segment = /\benterprise\b/i.test(line)
      ? "Enterprise"
      : /\bsmb|startup|self-serve\b/i.test(line)
        ? "SMB / Startup"
        : defaultSegment;

    return {
      accountName,
      competitor,
      outcome,
      dealValueUsd,
      segment,
      driverCategory: drivers.primary,
      secondaryDrivers: drivers.secondary,
      rawNote: line,
      sourceRef: `Raw Win-Loss Batch Paste #${idx + 1}`,
    };
  });
}

function isLossOutcome(outcome: DealOutcome): boolean {
  return outcome === "lost" || outcome === "churned";
}

function isWinOutcome(outcome: DealOutcome): boolean {
  return outcome === "won" || outcome === "expanded";
}

/**
 * Pure deterministic evaluator that verifies whether a proposed strategic inference or counter-move
 * is backed by sufficient, non-contradictory win-loss deal evidence.
 */
export function evaluateStrategicInference(
  input: StrategicInferenceCheckInput,
  records: WinLossRecord[],
  rivalSignals: RivalSignalInput[] = []
): StrategicInferenceEvaluation {
  const compKey = normalizeCompetitorKey(input.competitor);
  const compRecords = records.filter(
    (r) => normalizeCompetitorKey(r.competitor) === compKey
  );
  const decided = compRecords.filter(
    (r) => isWinOutcome(r.outcome) || isLossOutcome(r.outcome)
  );
  const wins = compRecords.filter((r) => isWinOutcome(r.outcome));
  const losses = compRecords.filter((r) => isLossOutcome(r.outcome));

  const supportingLosses = losses.filter(
    (r) =>
      r.driverCategory === input.claimedDriver ||
      r.secondaryDrivers.includes(input.claimedDriver)
  );
  const otherDriverLosses = losses.filter(
    (r) =>
      r.driverCategory !== input.claimedDriver &&
      !r.secondaryDrivers.includes(input.claimedDriver)
  );
  const matchingFeedback = compRecords.filter(
    (r) =>
      r.outcome === "feedback" &&
      (r.driverCategory === input.claimedDriver ||
        r.secondaryDrivers.includes(input.claimedDriver))
  );

  const actionText = `${input.proposedAction} ${input.claimText || ""}`;
  const isHighStakesPricingMove =
    input.claimedDriver === "pricing" ||
    /\b(price\s*cut|discount|match\s*price|drop\s*price|slash\s*price|lower\s*list|rebate)\b/i.test(
      actionText
    );
  const requiredThreshold =
    typeof input.minSupportingLosses === "number" && input.minSupportingLosses >= 1
      ? Math.round(input.minSupportingLosses)
      : isHighStakesPricingMove
        ? 3
        : 2;

  const corroboratedByRivalSignal = rivalSignals.some((sig) => {
    const sameComp = normalizeCompetitorKey(sig.competitor) === compKey;
    const mapped = mapSignalCategoryToDriver(
      sig.category,
      `${sig.field} ${sig.summary}`
    );
    return sameComp && mapped === input.claimedDriver;
  });

  const winRatePct =
    decided.length > 0 ? Number(((wins.length / decided.length) * 100).toFixed(1)) : null;

  const contradictingDealCount = wins.length + otherDriverLosses.length;
  const reasons: string[] = [];

  // Contradiction check: actual win-loss records actively disprove the claimed driver
  const zeroSupportingWithStrongCounter =
    supportingLosses.length === 0 && (wins.length >= 2 || otherDriverLosses.length >= 2);
  const healthyWinRateDespiteClaim =
    wins.length >= 2 &&
    winRatePct !== null &&
    winRatePct >= 60 &&
    supportingLosses.length < requiredThreshold;
  const dominatedByOtherLossDrivers =
    otherDriverLosses.length >= 2 &&
    otherDriverLosses.length > supportingLosses.length * 2 &&
    supportingLosses.length < requiredThreshold;

  if (
    zeroSupportingWithStrongCounter ||
    healthyWinRateDespiteClaim ||
    dominatedByOtherLossDrivers
  ) {
    if (wins.length > 0 && winRatePct !== null) {
      reasons.push(
        `Win rate against ${input.competitor} is ${winRatePct}% (${wins.length} won vs ${losses.length} lost), contradicting panic attribution to "${input.claimedDriver}".`
      );
    }
    if (otherDriverLosses.length > 0) {
      const topOther = otherDriverLosses[0].driverCategory;
      reasons.push(
        `${otherDriverLosses.length} verified loss(es) cite different drivers (led by "${topOther}") rather than "${input.claimedDriver}" (${supportingLosses.length} supporting loss(es)).`
      );
    }
    if (supportingLosses.length === 0) {
      reasons.push(
        `Zero closed-lost deals attribute loss to "${input.claimedDriver}" against ${input.competitor}.`
      );
    }

    return {
      supported: false,
      status: "contradicted_by_winloss",
      competitor: input.competitor,
      claimedDriver: input.claimedDriver,
      proposedAction: input.proposedAction,
      confidencePct: Math.min(92, 62 + contradictingDealCount * 7),
      supportingDealCount: supportingLosses.length,
      contradictingDealCount,
      totalCompetitorDeals: decided.length,
      corroboratedByRivalSignal,
      requiredEvidenceThreshold: requiredThreshold,
      reasons,
      recommendedAction: isHighStakesPricingMove
        ? `Reject reactive discounting against ${input.competitor}. Hold list ACV and run a targeted win-theme experiment aligned to verified buyer drivers.`
        : `Do not execute "${input.proposedAction}" based on unverified assumptions; align counter-play to verified win-loss drivers instead.`,
    };
  }

  // Thin evidence check: below required closed-loss threshold
  if (supportingLosses.length < requiredThreshold) {
    reasons.push(
      `Only ${supportingLosses.length} verified closed-loss record(s) cite "${input.claimedDriver}" against ${input.competitor}; policy requires >=${requiredThreshold} before executing "${input.proposedAction}".`
    );
    if (matchingFeedback.length > 0) {
      reasons.push(
        `${matchingFeedback.length} informal feedback note(s) exist, but anecdotal feedback alone cannot substitute for closed-deal loss attribution.`
      );
    }
    if (!corroboratedByRivalSignal) {
      reasons.push(
        `No corroborating external competitor signal matched "${input.claimedDriver}" for ${input.competitor}.`
      );
    }

    return {
      supported: false,
      status: "unsupported_thin_evidence",
      competitor: input.competitor,
      claimedDriver: input.claimedDriver,
      proposedAction: input.proposedAction,
      confidencePct: Math.max(20, 48 - supportingLosses.length * 8),
      supportingDealCount: supportingLosses.length,
      contradictingDealCount,
      totalCompetitorDeals: decided.length,
      corroboratedByRivalSignal,
      requiredEvidenceThreshold: requiredThreshold,
      reasons,
      recommendedAction: `Hold action and gather at least ${requiredThreshold - supportingLosses.length} additional verified win-loss debrief(s) before committing budget or list-price changes.`,
    };
  }

  // Supported inference
  const lostArr = supportingLosses.reduce((sum, r) => sum + r.dealValueUsd, 0);
  reasons.push(
    `Backed by ${supportingLosses.length} verified closed-loss deal(s) citing "${input.claimedDriver}" against ${input.competitor}${lostArr > 0 ? ` ($${lostArr.toLocaleString("en-US")} lost ARR)` : ""}.`
  );
  if (corroboratedByRivalSignal) {
    reasons.push(
      `Corroborated by live external ${input.competitor} competitive signal matching "${input.claimedDriver}".`
    );
  }

  return {
    supported: true,
    status: "supported",
    competitor: input.competitor,
    claimedDriver: input.claimedDriver,
    proposedAction: input.proposedAction,
    confidencePct: Math.min(
      96,
      68 + supportingLosses.length * 6 + (corroboratedByRivalSignal ? 10 : 0)
    ),
    supportingDealCount: supportingLosses.length,
    contradictingDealCount,
    totalCompetitorDeals: decided.length,
    corroboratedByRivalSignal,
    requiredEvidenceThreshold: requiredThreshold,
    reasons,
    recommendedAction: `Proceed with controlled Strategic Experiment for "${input.proposedAction}" and track baseline vs actual win-rate impact in Loop E.`,
  };
}

/**
 * Pure deterministic Win-Loss Correlation Engine.
 * Correlates internal customer feedback & deal outcomes against rival competitive signals.
 */
export function correlateWinLossWithSignals(
  records: WinLossRecord[],
  rivalSignals: RivalSignalInput[] = []
): WinLossCorrelationReport {
  const decidedGlobal = records.filter(
    (r) => isWinOutcome(r.outcome) || isLossOutcome(r.outcome)
  );
  const winsGlobal = records.filter((r) => isWinOutcome(r.outcome));
  const lossesGlobal = records.filter((r) => isLossOutcome(r.outcome));

  const totalWonArrUsd = winsGlobal.reduce((s, r) => s + r.dealValueUsd, 0);
  const totalLostArrUsd = lossesGlobal.reduce((s, r) => s + r.dealValueUsd, 0);
  const overallWinRatePct =
    decidedGlobal.length > 0
      ? Number(((winsGlobal.length / decidedGlobal.length) * 100).toFixed(1))
      : null;

  // Group records by normalized competitor key
  const compMap = new Map<string, { displayName: string; items: WinLossRecord[] }>();
  for (const r of records) {
    const key = normalizeCompetitorKey(r.competitor) || "unknown";
    const bucket = compMap.get(key);
    if (bucket) {
      bucket.items.push(r);
    } else {
      compMap.set(key, { displayName: r.competitor, items: [r] });
    }
  }
  // Ensure rivals present only in rivalSignals also appear if they have material moves
  for (const sig of rivalSignals) {
    if ((sig.materialityScore ?? 70) < 55) continue;
    const key = normalizeCompetitorKey(sig.competitor);
    if (key && !compMap.has(key)) {
      compMap.set(key, { displayName: sig.competitor, items: [] });
    }
  }

  const competitorAttributions: CompetitorWinRateAttribution[] = [];
  const unsupportedInferences: StrategicInferenceEvaluation[] = [];

  for (const [compKey, { displayName, items }] of compMap.entries()) {
    const wins = items.filter((r) => isWinOutcome(r.outcome));
    const losses = items.filter((r) => isLossOutcome(r.outcome));
    const feedbackOnly = items.filter((r) => r.outcome === "feedback");
    const decidedDeals = wins.length + losses.length;
    const winRatePct =
      decidedDeals > 0 ? Number(((wins.length / decidedDeals) * 100).toFixed(1)) : null;
    const lossRatePct =
      decidedDeals > 0 ? Number(((losses.length / decidedDeals) * 100).toFixed(1)) : null;

    const compWonArr = wins.reduce((s, r) => s + r.dealValueUsd, 0);
    const compLostArr = losses.reduce((s, r) => s + r.dealValueUsd, 0);

    const compSignals = rivalSignals.filter(
      (s) => normalizeCompetitorKey(s.competitor) === compKey && (s.materialityScore ?? 70) >= 55
    );

    // Aggregate verified loss drivers
    const lossDriverBuckets = new Map<
      LossDriverCategory,
      { count: number; lostArrUsd: number }
    >();
    for (const l of losses) {
      const cur = lossDriverBuckets.get(l.driverCategory) ?? { count: 0, lostArrUsd: 0 };
      cur.count += 1;
      cur.lostArrUsd += l.dealValueUsd;
      lossDriverBuckets.set(l.driverCategory, cur);
    }

    const topVerifiedLossDrivers: VerifiedLossDriver[] = Array.from(
      lossDriverBuckets.entries()
    )
      .map(([driver, stats]) => {
        const matchedSignals = compSignals.filter(
          (s) =>
            mapSignalCategoryToDriver(s.category, `${s.field} ${s.summary}`) === driver
        );
        return {
          driver,
          count: stats.count,
          lostArrUsd: stats.lostArrUsd,
          sharePct:
            losses.length > 0 ? Number(((stats.count / losses.length) * 100).toFixed(1)) : 0,
          corroboratedByRivalSignal: matchedSignals.length > 0,
          matchedSignalRefs: matchedSignals.map((m) => `${m.category}: ${m.field}`),
        };
      })
      .sort((a, b) => b.count - a.count || b.lostArrUsd - a.lostArrUsd);

    // Aggregate win themes
    const winDriverBuckets = new Map<
      LossDriverCategory,
      { count: number; wonArrUsd: number }
    >();
    for (const w of wins) {
      const cur = winDriverBuckets.get(w.driverCategory) ?? { count: 0, wonArrUsd: 0 };
      cur.count += 1;
      cur.wonArrUsd += w.dealValueUsd;
      winDriverBuckets.set(w.driverCategory, cur);
    }
    const topWinThemes = Array.from(winDriverBuckets.entries())
      .map(([driver, stats]) => ({ driver, ...stats }))
      .sort((a, b) => b.count - a.count || b.wonArrUsd - a.wonArrUsd);

    // Correlate each rival signal with actual deal outcomes
    const correlatedSignals: CorrelatedRivalMove[] = [];
    for (const sig of compSignals) {
      const mappedDriver = mapSignalCategoryToDriver(
        sig.category,
        `${sig.field} ${sig.summary}`
      );
      const lossesMatchingDriver = losses.filter(
        (l) => l.driverCategory === mappedDriver || l.secondaryDrivers.includes(mappedDriver)
      ).length;

      let correlationStatus: CorrelatedRivalMove["correlationStatus"] = "unverified_watch";
      let summary = "";

      if (lossesMatchingDriver >= 2) {
        correlationStatus = "corroborated_threat";
        summary = `Rival ${sig.category} move (${sig.field}) is corroborated by ${lossesMatchingDriver} closed-lost deal(s) citing ${mappedDriver}.`;
      } else if (wins.length >= 2 && lossesMatchingDriver === 0) {
        correlationStatus = "counter_evidenced";
        summary = `Rival ${sig.category} move (${sig.field}) has 0 matching losses and ${wins.length} head-to-head wins — avoid reactive over-correction.`;
      } else {
        correlationStatus = "unverified_watch";
        summary = `Rival ${sig.category} move (${sig.field}) has only ${lossesMatchingDriver} matching deal loss(es); monitor CRM before shifting roadmap or pricing.`;
      }

      correlatedSignals.push({
        competitor: displayName,
        rivalCategory: sig.category,
        rivalField: sig.field,
        mappedDriver,
        lossesMatchingDriver,
        winsAgainstCompetitor: wins.length,
        correlationStatus,
        summary,
      });

      // Automatically evaluate reactive inference for high-materiality rival moves
      const proposedAction =
        mappedDriver === "pricing"
          ? `Match ${displayName} pricing move (${sig.field})`
          : `Prioritize reactive counter-build for ${displayName} ${sig.field}`;
      const evalRes = evaluateStrategicInference(
        {
          competitor: displayName,
          claimedDriver: mappedDriver,
          proposedAction,
          claimText: sig.summary,
        },
        items,
        compSignals
      );
      if (!evalRes.supported) {
        unsupportedInferences.push(evalRes);
      }
    }

    // Compute Win-Rate Pressure score
    let pressureScore = 30;
    let winRatePressure: CompetitorWinRateAttribution["winRatePressure"] = "insufficient_data";
    if (decidedDeals >= 2 && lossRatePct !== null) {
      const corroboratedBoost = topVerifiedLossDrivers.some((d) => d.corroboratedByRivalSignal)
        ? 12
        : 0;
      const arrBoost = compLostArr >= 150_000 ? 10 : compLostArr >= 50_000 ? 5 : 0;
      pressureScore = Math.max(
        10,
        Math.min(98, Math.round(lossRatePct * 0.78 + corroboratedBoost + arrBoost))
      );
      if (lossRatePct >= 65 || pressureScore >= 72) winRatePressure = "critical";
      else if (lossRatePct >= 45 || pressureScore >= 52) winRatePressure = "elevated";
      else if (lossRatePct >= 25) winRatePressure = "moderate";
      else winRatePressure = "favorable";
    } else if (losses.length === 1) {
      pressureScore = 42;
      winRatePressure = "insufficient_data";
    }

    competitorAttributions.push({
      competitor: displayName,
      totalRecords: items.length,
      decidedDeals,
      wins: wins.length,
      losses: losses.length,
      feedbackOnly: feedbackOnly.length,
      winRatePct,
      lossRatePct,
      totalWonArrUsd: compWonArr,
      totalLostArrUsd: compLostArr,
      winRatePressure,
      pressureScore,
      topVerifiedLossDrivers,
      topWinThemes,
      correlatedSignals,
    });
  }

  competitorAttributions.sort(
    (a, b) =>
      b.pressureScore - a.pressureScore ||
      b.totalLostArrUsd - a.totalLostArrUsd ||
      b.totalRecords - a.totalRecords
  );

  // Global top loss drivers
  const globalDriverMap = new Map<
    LossDriverCategory,
    { count: number; lostArrUsd: number; refs: Set<string> }
  >();
  for (const attr of competitorAttributions) {
    for (const d of attr.topVerifiedLossDrivers) {
      const cur = globalDriverMap.get(d.driver) ?? {
        count: 0,
        lostArrUsd: 0,
        refs: new Set<string>(),
      };
      cur.count += d.count;
      cur.lostArrUsd += d.lostArrUsd;
      for (const ref of d.matchedSignalRefs) cur.refs.add(`${attr.competitor} (${ref})`);
      globalDriverMap.set(d.driver, cur);
    }
  }
  const topGlobalLossDrivers: VerifiedLossDriver[] = Array.from(globalDriverMap.entries())
    .map(([driver, stats]) => ({
      driver,
      count: stats.count,
      lostArrUsd: stats.lostArrUsd,
      sharePct:
        lossesGlobal.length > 0
          ? Number(((stats.count / lossesGlobal.length) * 100).toFixed(1))
          : 0,
      corroboratedByRivalSignal: stats.refs.size > 0,
      matchedSignalRefs: Array.from(stats.refs),
    }))
    .sort((a, b) => b.count - a.count || b.lostArrUsd - a.lostArrUsd);

  return {
    generatedAt: new Date().toISOString(),
    totalRecords: records.length,
    decidedDeals: decidedGlobal.length,
    overallWinRatePct,
    totalWonArrUsd,
    totalLostArrUsd,
    competitorAttributions,
    topGlobalLossDrivers,
    unsupportedInferences,
  };
}

function getOrgWinLossBucket(state: PlatformState, orgId: string): WinLossRecord[] {
  if (!state.domainData[orgId]) {
    state.domainData[orgId] = {};
  }
  const existing = state.domainData[orgId].winLossRecords;
  if (!Array.isArray(existing)) {
    state.domainData[orgId].winLossRecords = [];
  }
  return state.domainData[orgId].winLossRecords as WinLossRecord[];
}

export async function listWinLossForOrg(
  principal: RequestPrincipal,
  opts?: { competitor?: string; rivalSignals?: RivalSignalInput[] }
): Promise<{
  records: WinLossRecord[];
  analysis: WinLossCorrelationReport;
}> {
  const state = await loadPlatformState();
  const orgRecords = Array.isArray(state.domainData[principal.orgId]?.winLossRecords)
    ? (state.domainData[principal.orgId].winLossRecords as WinLossRecord[]).filter(
        (r) => r.orgId === principal.orgId
      )
    : [];

  const filtered = opts?.competitor
    ? orgRecords.filter(
        (r) =>
          normalizeCompetitorKey(r.competitor) ===
          normalizeCompetitorKey(opts.competitor!)
      )
    : orgRecords;

  const analysis = correlateWinLossWithSignals(filtered, opts?.rivalSignals ?? []);
  return { records: filtered, analysis };
}

export async function ingestWinLossRecord(
  principal: RequestPrincipal,
  input: WinLossIngestInput
): Promise<{
  record: WinLossRecord;
  evidence: EvidenceRecord;
}> {
  const competitor = input.competitor?.trim();
  const rawNote = input.rawNote?.trim();
  if (!competitor) throw new Error("Competitor name is required.");
  if (!rawNote) throw new Error("Deal debrief or customer feedback note is required.");

  const outcome: DealOutcome = VALID_OUTCOMES.has(input.outcome)
    ? input.outcome
    : detectOutcomeFromText(rawNote);

  const detected = detectDriversFromText(rawNote);
  const driverCategory: LossDriverCategory =
    input.driverCategory && VALID_DRIVERS.has(input.driverCategory)
      ? input.driverCategory
      : detected.primary;
  const secondaryDrivers = Array.from(
    new Set([
      ...(input.secondaryDrivers ?? []).filter((d) => VALID_DRIVERS.has(d)),
      ...detected.secondary,
    ])
  ).filter((d) => d !== driverCategory);

  const accountName = input.accountName?.trim() || "Enterprise Account";
  const dealValueUsd =
    typeof input.dealValueUsd === "number" && Number.isFinite(input.dealValueUsd)
      ? Math.max(0, Math.round(input.dealValueUsd))
      : parseDealValueUsd(rawNote);
  const segment = input.segment?.trim() || "Mid-Market";
  const sourceRef = input.sourceRef?.trim() || `CRM Win-Loss Log (${accountName})`;
  const recordedAt = input.recordedAt || new Date().toISOString();
  const confidenceScore =
    outcome === "feedback"
      ? 74
      : dealValueUsd > 0 && rawNote.length >= 35
        ? 94
        : 86;

  // 1. Update Competitor Entity Node in Organisational Memory (deduplicated per orgId)
  const { entity } = await upsertEntityNode(principal, {
    entityType: "competitor",
    name: competitor,
    attributes: {
      lastWinLossOutcome: outcome,
      lastWinLossDriver: driverCategory,
      lastDealValueUsd: dealValueUsd,
    },
    snapshotSummary: `Win-Loss (${outcome.toUpperCase()}) on ${accountName}${dealValueUsd ? ` ($${dealValueUsd.toLocaleString("en-US")})` : ""}: primary driver "${driverCategory}" — ${rawNote.slice(0, 140)}`,
    sourceRef,
  });

  // 2. Auto-write traceable EvidenceRecord scoped to principal.orgId
  const evidence = await recordEvidence(principal, {
    entityId: entity.id,
    claim: `${accountName} (${outcome.toUpperCase()} vs ${competitor}${dealValueUsd ? `, $${dealValueUsd.toLocaleString("en-US")}` : ""}) attributed to ${driverCategory}.`,
    classification: outcome === "feedback" ? "user_provided" : "verified_fact",
    documentRef: sourceRef,
    excerpt: rawNote.slice(0, 400),
    sourceType: outcome === "feedback" ? "user_input" : "crm_record",
    sourceReliability: confidenceScore,
    extractionMethod: "signalloop-winloss-engine-v1",
    publishedAt: recordedAt,
  });

  // 3. Record episodic memory so Workspace Assistant & Agents recall verified win-loss reality
  await writeOrgMemory(principal, {
    layer: "episodic",
    entityId: entity.id,
    title: `Win-Loss ${outcome.toUpperCase()}: ${accountName} vs ${competitor} (${driverCategory})`,
    content: `${rawNote}${dealValueUsd ? ` [ARR: $${dealValueUsd.toLocaleString("en-US")}]` : ""} [Evidence: ${evidence.id}]`,
    tags: ["win-loss", outcome, driverCategory, normalizeCompetitorKey(competitor)],
    sourceRef: `evidence:${evidence.id}`,
  });

  // 4. Persist structured WinLossRecord strictly inside principal.orgId domainData
  const record: WinLossRecord = {
    id: `wl_${crypto.randomBytes(5).toString("hex")}`,
    orgId: principal.orgId,
    accountName,
    competitor,
    outcome,
    dealValueUsd,
    segment,
    driverCategory,
    secondaryDrivers,
    rawNote,
    sourceRef,
    recordedBy: principal.email,
    recordedAt,
    evidenceId: evidence.id,
    entityId: entity.id,
    confidenceScore,
  };

  await mutatePlatformState((state) => {
    const bucket = getOrgWinLossBucket(state, principal.orgId);
    bucket.unshift(record);
    if (bucket.length > 500) {
      state.domainData[principal.orgId].winLossRecords = bucket.slice(0, 500);
    }
    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "winloss.record_ingested",
      resourceType: "win_loss_record",
      resourceId: record.id,
      details: {
        competitor: record.competitor,
        outcome: record.outcome,
        driverCategory: record.driverCategory,
        dealValueUsd: record.dealValueUsd,
        evidenceId: evidence.id,
      },
    });
  });

  return { record, evidence };
}

export async function ingestRawWinLossBatch(
  principal: RequestPrincipal,
  rawText: string,
  defaultCompetitor = "Primary Rival",
  defaultSegment = "Mid-Market"
): Promise<{
  ingested: WinLossRecord[];
  evidenceIds: string[];
}> {
  const parsed = parseWinLossRawNotes(rawText, defaultCompetitor, defaultSegment);
  if (parsed.length === 0) {
    throw new Error(
      "No valid win-loss notes detected. Provide at least one deal debrief line (>=10 chars)."
    );
  }

  const ingested: WinLossRecord[] = [];
  const evidenceIds: string[] = [];
  for (const item of parsed) {
    const { record, evidence } = await ingestWinLossRecord(principal, item);
    ingested.push(record);
    evidenceIds.push(evidence.id);
  }
  return { ingested, evidenceIds };
}

function splitCsvRow(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Parses Gong call-tracker / CRM CSV exports into structured WinLossIngestInput records.
 * Expected headers (flexible matching): Account/Company, Competitor/Rival/Tracker, Outcome/Stage,
 * ARR/Amount/DealValue, Segment, Driver/LossReason, Notes/Summary/Transcript, Date.
 */
export function parseWinLossCsv(
  csvText: string,
  defaultCompetitor = "Unattributed Rival",
  defaultSegment = "Mid-Market"
): WinLossIngestInput[] {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length < 2) return [];

  const headers = splitCsvRow(rawLines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_"));
  const findCol = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((re) => re.test(h)));

  const colAccount = findCol([/account|company|deal_name|customer|opportunity|call_title/]);
  const colCompetitor = findCol([/competitor|rival|tracker|mentioned_competitor/]);
  const colOutcome = findCol([/outcome|stage|result|status|closed/]);
  const colValue = findCol([/arr|amount|value|acv|revenue/]);
  const colSegment = findCol([/segment|tier|size|market/]);
  const colDriver = findCol([/driver|reason|category|theme/]);
  const colNote = findCol([/note|summary|excerpt|transcript|snippet|feedback|comment/]);
  const colDate = findCol([/date|recorded|closed_at|timestamp/]);

  const out: WinLossIngestInput[] = [];
  for (let i = 1; i < Math.min(rawLines.length, 101); i++) {
    const row = splitCsvRow(rawLines[i]);
    if (row.every((c) => !c)) continue;

    const noteVal =
      (colNote >= 0 ? row[colNote] : "") ||
      row.filter(Boolean).join(" — ");
    if (!noteVal || noteVal.length < 6) continue;

    const rawOutcome = (colOutcome >= 0 ? row[colOutcome] : "").toLowerCase();
    let outcome: DealOutcome = detectOutcomeFromText(`${rawOutcome} ${noteVal}`);
    if (/^won|closed[\s_-]*won/.test(rawOutcome)) outcome = "won";
    else if (/^lost|closed[\s_-]*lost/.test(rawOutcome)) outcome = "lost";
    else if (/churn|cancel/.test(rawOutcome)) outcome = "churned";
    else if (/expand|upsell/.test(rawOutcome)) outcome = "expanded";
    else if (/feedback|call|gong/.test(rawOutcome)) outcome = "feedback";

    const competitor =
      (colCompetitor >= 0 ? row[colCompetitor] : "").trim() ||
      extractCompetitorFromLine(noteVal, defaultCompetitor);
    const accountName =
      (colAccount >= 0 ? row[colAccount] : "").trim() || `Imported Deal #${i}`;
    const rawMoney = colValue >= 0 ? row[colValue] : "";
    const parsedNum = Number(rawMoney.replace(/[^0-9.]/g, ""));
    const dealValueUsd =
      rawMoney && Number.isFinite(parsedNum) && parsedNum > 0
        ? Math.round(parsedNum * (/k\b/i.test(rawMoney) ? 1000 : /m\b/i.test(rawMoney) ? 1_000_000 : 1))
        : parseDealValueUsd(noteVal);

    const rawDriver = (colDriver >= 0 ? row[colDriver] : "").toLowerCase().trim();
    const detected = detectDriversFromText(`${rawDriver} ${noteVal}`);
    const driverCategory: LossDriverCategory = VALID_DRIVERS.has(rawDriver as LossDriverCategory)
      ? (rawDriver as LossDriverCategory)
      : detected.primary;

    out.push({
      accountName,
      competitor,
      outcome,
      dealValueUsd,
      segment: (colSegment >= 0 ? row[colSegment] : "").trim() || defaultSegment,
      driverCategory,
      secondaryDrivers: detected.secondary,
      rawNote: noteVal,
      sourceRef: `CSV/Gong Import Row #${i} (${accountName})`,
      recordedAt:
        colDate >= 0 && row[colDate] && !Number.isNaN(Date.parse(row[colDate]))
          ? new Date(row[colDate]).toISOString()
          : undefined,
    });
  }

  return out;
}

export async function ingestWinLossCsv(
  principal: RequestPrincipal,
  csvText: string,
  defaultCompetitor = "Unattributed Rival",
  defaultSegment = "Mid-Market"
): Promise<{
  ingested: WinLossRecord[];
  evidenceIds: string[];
}> {
  const parsed = parseWinLossCsv(csvText, defaultCompetitor, defaultSegment);
  if (parsed.length === 0) {
    throw new Error(
      "No valid rows detected in CSV. Include a header row (Account,Competitor,Outcome,ARR,Driver,Notes) and at least one data row."
    );
  }
  const ingested: WinLossRecord[] = [];
  const evidenceIds: string[] = [];
  for (const item of parsed) {
    const { record, evidence } = await ingestWinLossRecord(principal, item);
    ingested.push(record);
    evidenceIds.push(evidence.id);
  }
  return { ingested, evidenceIds };
}
