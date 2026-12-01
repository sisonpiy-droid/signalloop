import type {
  AttributionWeights,
  FeatureAttribution,
  ScoredSignal,
  SignalCategory,
  StructuredDiff,
  UrgencyLevel,
} from "./types";

export const DEFAULT_ATTRIBUTION_WEIGHTS: AttributionWeights = {
  revenueImpact: 0.32,
  moatThreat: 0.26,
  executionVelocity: 0.22,
  evidenceStrength: 0.2,
};

export function normalizeAttributionWeights(
  input?: Partial<AttributionWeights>
): AttributionWeights {
  if (!input) return { ...DEFAULT_ATTRIBUTION_WEIGHTS };
  const rev =
    typeof input.revenueImpact === "number" && Number.isFinite(input.revenueImpact)
      ? Math.max(0, input.revenueImpact)
      : DEFAULT_ATTRIBUTION_WEIGHTS.revenueImpact;
  const moat =
    typeof input.moatThreat === "number" && Number.isFinite(input.moatThreat)
      ? Math.max(0, input.moatThreat)
      : DEFAULT_ATTRIBUTION_WEIGHTS.moatThreat;
  const vel =
    typeof input.executionVelocity === "number" && Number.isFinite(input.executionVelocity)
      ? Math.max(0, input.executionVelocity)
      : DEFAULT_ATTRIBUTION_WEIGHTS.executionVelocity;
  const ev =
    typeof input.evidenceStrength === "number" && Number.isFinite(input.evidenceStrength)
      ? Math.max(0, input.evidenceStrength)
      : DEFAULT_ATTRIBUTION_WEIGHTS.evidenceStrength;

  const total = rev + moat + vel + ev;
  if (total <= 0) return { ...DEFAULT_ATTRIBUTION_WEIGHTS };

  return {
    revenueImpact: Number((rev / total).toFixed(4)),
    moatThreat: Number((moat / total).toFixed(4)),
    executionVelocity: Number((vel / total).toFixed(4)),
    evidenceStrength: Number((ev / total).toFixed(4)),
  };
}

interface CategoryFactorBase {
  revenueImpact: number;
  moatThreat: number;
  executionVelocity: number;
}

const CATEGORY_FACTOR_BASE: Record<SignalCategory, CategoryFactorBase> = {
  pricing: { revenueImpact: 82, moatThreat: 56, executionVelocity: 78 },
  outage: { revenueImpact: 76, moatThreat: 62, executionVelocity: 90 },
  packaging: { revenueImpact: 74, moatThreat: 68, executionVelocity: 66 },
  hiring: { revenueImpact: 48, moatThreat: 78, executionVelocity: 50 },
  changelog: { revenueImpact: 52, moatThreat: 72, executionVelocity: 64 },
  reviews: { revenueImpact: 64, moatThreat: 48, executionVelocity: 68 },
  marketing: { revenueImpact: 18, moatThreat: 16, executionVelocity: 24 },
};

interface ScoringRule {
  id: string;
  pattern: RegExp;
  revenueDelta: number;
  moatDelta: number;
  velocityDelta: number;
  noisePenalty?: number;
  tag?: string;
}

const STRATEGIC_POSITIVE_RULES: ScoringRule[] = [
  {
    id: "pricing_shock",
    pattern:
      /\b(price\s*hike|pricing\s*increase|fee\s*hike|handling\s*fee|platform\s*fee|surge\s*fee|mdr|take\s*rate|surcharge|per\s*seat|rate\s*increase|minimum\s*order|price\s*cut|undercut|zero\s*fee|0%\s*mdr|commission|overage)\b/i,
    revenueDelta: 24,
    moatDelta: 10,
    velocityDelta: 18,
    tag: "Pricing Power Shift",
  },
  {
    id: "packaging_gate",
    pattern:
      /\b(enterprise\s*tier|sso|saml|soc\s*2|soc2|hipaa|audit\s*log|paywall|free\s*tier|seat\s*minimum|bundle|annual\s*lock|seat\s*cap|usage\s*cap|removed\s*from\s*free|tier\s*gating|credit\s*expiry)\b/i,
    revenueDelta: 20,
    moatDelta: 20,
    velocityDelta: 14,
    tag: "Packaging & Tier Gating",
  },
  {
    id: "outage_reliability",
    pattern:
      /\b(outage|downtime|incident|p0|p1|5xx|latency\s*spike|checkout\s*fail|payment\s*failure|webhook\s*drop|sla\s*breach|1-star|1\s*star|churn|switching\s*away|unusable|degraded)\b/i,
    revenueDelta: 22,
    moatDelta: 14,
    velocityDelta: 24,
    tag: "Reliability Vulnerability",
  },
  {
    id: "stealth_ai_hiring",
    pattern:
      /\b(staff\s*ai|principal\s*ml|vp\s*engineering|head\s*of\s*enterprise|founding\s*ai|inference\s*engineer|voice\s*model|agentic|cuda|llm\s*infra|dark\s*store\s*expansion|enterprise\s*ae\s*pod|regional\s*vp|enterprise\s*sales|solution\s*architect)\b/i,
    revenueDelta: 14,
    moatDelta: 26,
    velocityDelta: 12,
    tag: "Stealth Capability Build",
  },
  {
    id: "product_moat_launch",
    pattern:
      /\b(api\s*ga|sub-100ms|sub-200ms|ttfb|streaming\s*tts|webrtc|voice\s*cloning|upi\s*autopay|instant\s*settlement|t\+0|10-minute|quick\s*commerce|ai\s*copilot|native\s*mcp|workflow\s*engine|self-hosted|on-prem|sdk\s*v\d|deprecat|fedramp|iso\s*27001|soc\s*2\s*type\s*ii)\b/i,
    revenueDelta: 16,
    moatDelta: 24,
    velocityDelta: 18,
    tag: "Product Moat Move",
  },
  {
    id: "customer_pain_pattern",
    pattern:
      /\b(g2|trustpilot|app\s*store|play\s*store|reddit|hacker\s*news|review\s*drop|nps|support\s*sla|billing\s*dispute|cancel|migration|refund\s*delay)\b/i,
    revenueDelta: 14,
    moatDelta: 8,
    velocityDelta: 16,
    tag: "Customer Sentiment Shift",
  },
];

const COSMETIC_NOISE_RULES: ScoringRule[] = [
  {
    id: "cosmetic_design",
    pattern:
      /\b(logo|favicon|color\s*palette|brand\s*refresh|font\s*change|typography|hero\s*banner|hero\s*image|illustration|dark\s*mode\s*blog|css\s*tweak|padding|button\s*radius|footer\s*link|navbar\s*order|pricing\s*page\s*font|card\s*shadow)\b/i,
    revenueDelta: -26,
    moatDelta: -24,
    velocityDelta: -28,
    noisePenalty: -26,
    tag: "Cosmetic UI / Brand Noise",
  },
  {
    id: "pr_marketing_fluff",
    pattern:
      /\b(blog\s*redesign|press\s*release|award\s*badge|great\s*place\s*to\s*work|podcast\s*episode|webinar\s*recap|copyright\s*year|cookie\s*banner|privacy\s*footer|typo\s*fix|minor\s*copy|tagline\s*tweak|social\s*icon|newsletter\s*signup|holiday\s*theme|diwali\s*banner|sponsor\s*booth|intern\s*posting|office\s*manager|swag\s*store|company\s*retreat|anniversary\s*post)\b/i,
    revenueDelta: -28,
    moatDelta: -26,
    velocityDelta: -30,
    noisePenalty: -28,
    tag: "PR & Marketing Noise",
  },
  {
    id: "routine_maintenance",
    pattern:
      /\b(minor\s*bug\s*fix|patch\s*notes|dependency\s*bump|lint\s*fix|readme\s*update|changelog\s*formatting|emoji|icon\s*pack|testimonial\s*carousel|team\s*photo|eslint|prettier|dependabot)\b/i,
    revenueDelta: -24,
    moatDelta: -24,
    velocityDelta: -26,
    noisePenalty: -24,
    tag: "Routine Housekeeping",
  },
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function inferDefaultTag(category: SignalCategory, isSignal: boolean): string {
  if (!isSignal) return "Low-Impact Noise";
  switch (category) {
    case "pricing":
      return "Pricing Power Shift";
    case "packaging":
      return "Packaging & Tier Gating";
    case "outage":
      return "Reliability Vulnerability";
    case "hiring":
      return "Stealth Capability Build";
    case "changelog":
      return "Product Moat Move";
    case "reviews":
      return "Customer Sentiment Shift";
    default:
      return "Strategic Signal";
  }
}

export function scoreSingleDiff(
  diff: StructuredDiff,
  customWeights?: Partial<AttributionWeights>
): ScoredSignal {
  const weights = normalizeAttributionWeights(customWeights);
  const combinedText = `${diff.field} ${diff.before} ${diff.after} ${diff.evidenceSnippet}`;
  const base = CATEGORY_FACTOR_BASE[diff.category] ?? {
    revenueImpact: 45,
    moatThreat: 45,
    executionVelocity: 45,
  };

  let revenueImpact = base.revenueImpact;
  let moatThreat = base.moatThreat;
  let executionVelocity = base.executionVelocity;
  let noisePenalty = 0;

  const matchedRules: string[] = [];
  let dominantTag: string | null = null;
  let noiseHits = 0;
  let positiveHits = 0;

  for (const rule of STRATEGIC_POSITIVE_RULES) {
    if (rule.pattern.test(combinedText)) {
      revenueImpact += rule.revenueDelta;
      moatThreat += rule.moatDelta;
      executionVelocity += rule.velocityDelta;
      matchedRules.push(`+${rule.id}`);
      positiveHits += 1;
      if (!dominantTag && rule.tag) dominantTag = rule.tag;
    }
  }

  for (const rule of COSMETIC_NOISE_RULES) {
    if (rule.pattern.test(combinedText)) {
      revenueImpact += rule.revenueDelta;
      moatThreat += rule.moatDelta;
      executionVelocity += rule.velocityDelta;
      noisePenalty += rule.noisePenalty ?? -24;
      matchedRules.push(`-${rule.id}`);
      noiseHits += 1;
      if (positiveHits === 0 && rule.tag) dominantTag = rule.tag;
    }
  }

  // Quantitative magnitude adjustment
  if (diff.deltaPercent !== null && (noiseHits === 0 || positiveHits > 0)) {
    const absDelta = Math.abs(diff.deltaPercent);
    if (absDelta >= 100) {
      revenueImpact += 16;
      moatThreat += 10;
      executionVelocity += 18;
      matchedRules.push("+magnitude_extreme");
    } else if (absDelta >= 25) {
      revenueImpact += 12;
      moatThreat += 8;
      executionVelocity += 12;
      matchedRules.push("+magnitude_high");
    } else if (absDelta >= 10) {
      revenueImpact += 7;
      moatThreat += 5;
      executionVelocity += 8;
      matchedRules.push("+magnitude_moderate");
    }
  }

  // Change-type signal bump (only when not purely cosmetic noise)
  if (noiseHits === 0 && (diff.changeType === "spike" || diff.changeType === "removed")) {
    revenueImpact += 8;
    executionVelocity += 12;
    matchedRules.push(`+change_${diff.changeType}`);
  }

  // Evidence confidence / strength calculation
  let confidence = 64;
  if (diff.sourceUrl && /^https?:\/\//i.test(diff.sourceUrl)) confidence += 12;
  if (diff.deltaPercent !== null) confidence += 10;
  if (diff.evidenceSnippet.trim().length >= 50) confidence += 8;
  if (/\d/.test(diff.after) && /\d/.test(diff.before)) confidence += 5;
  if (positiveHits >= 2) confidence += 4;
  if (diff.evidenceSnippet.trim().length < 20) confidence -= 18;
  if (/rumor|unconfirmed|alleged|speculat|hearsay/i.test(combinedText)) {
    confidence -= 26;
    matchedRules.push("-unverified_evidence");
  }
  const evidenceConfidence = clamp(confidence, 35, 97);

  // Clamp factor attribution scores to [8, 99]
  const finalRevenueImpact = clamp(
    diff.category === "marketing" && positiveHits === 0
      ? Math.min(revenueImpact, 26)
      : noiseHits > 0 && positiveHits === 0
        ? Math.min(revenueImpact, 32)
        : revenueImpact,
    8,
    99
  );
  const finalMoatThreat = clamp(
    diff.category === "marketing" && positiveHits === 0
      ? Math.min(moatThreat, 24)
      : noiseHits > 0 && positiveHits === 0
        ? Math.min(moatThreat, 30)
        : moatThreat,
    8,
    99
  );
  const finalExecutionVelocity = clamp(
    diff.category === "marketing" && positiveHits === 0
      ? Math.min(executionVelocity, 28)
      : noiseHits > 0 && positiveHits === 0
        ? Math.min(executionVelocity, 34)
        : executionVelocity,
    8,
    99
  );
  const finalEvidenceStrength = evidenceConfidence;
  const clampedNoisePenalty = clamp(noisePenalty, -45, 0);

  // Compute weighted materiality score directly from attribution factors + noise penalty
  let rawScore =
    finalRevenueImpact * weights.revenueImpact +
    finalMoatThreat * weights.moatThreat +
    finalExecutionVelocity * weights.executionVelocity +
    finalEvidenceStrength * weights.evidenceStrength +
    (positiveHits === 0 ? clampedNoisePenalty * 0.65 : 0);

  if (diff.category === "marketing" && positiveHits === 0) {
    rawScore = Math.min(rawScore, 34);
  }
  if (noiseHits > 0 && positiveHits === 0) {
    rawScore = Math.min(rawScore, 40);
  }

  const materialityScore = clamp(rawScore, 12, 98);
  const classification: "signal" | "noise" =
    materialityScore >= 55 ? "signal" : "noise";

  let urgency: UrgencyLevel = "Low";
  if (classification === "signal") {
    if (
      materialityScore >= 76 ||
      diff.category === "outage" ||
      (diff.category === "pricing" &&
        (diff.deltaPercent === null || Math.abs(diff.deltaPercent) >= 12))
    ) {
      urgency = "High";
    } else {
      urgency = "Med";
    }
  }

  const strategicTag =
    dominantTag || inferDefaultTag(diff.category, classification === "signal");

  const factorPairs: Array<{ label: string; score: number }> = [
    { label: "Revenue Impact", score: finalRevenueImpact },
    { label: "Moat Threat", score: finalMoatThreat },
    { label: "Execution Velocity", score: finalExecutionVelocity },
    { label: "Evidence Strength", score: finalEvidenceStrength },
  ].sort((a, b) => b.score - a.score);

  const dominantDriver =
    classification === "noise" && clampedNoisePenalty < 0
      ? `Cosmetic Noise Penalty (${clampedNoisePenalty} pts)`
      : `${factorPairs[0].label} (${factorPairs[0].score}/100)`;

  const attributionExplanation =
    classification === "signal"
      ? `Signal driven by ${factorPairs[0].label} (${factorPairs[0].score}) & ${factorPairs[1].label} (${factorPairs[1].score}); weighted composite ${materialityScore}/100 clears >=55 threshold.`
      : `Filtered as noise (${materialityScore}/100): low Revenue (${finalRevenueImpact}) & Moat (${finalMoatThreat}) scores${clampedNoisePenalty < 0 ? ` with ${clampedNoisePenalty} cosmetic/PR penalty` : ""}.`;

  const attribution: FeatureAttribution = {
    revenueImpact: finalRevenueImpact,
    moatThreat: finalMoatThreat,
    executionVelocity: finalExecutionVelocity,
    evidenceStrength: finalEvidenceStrength,
    noisePenalty: clampedNoisePenalty,
    weights,
    dominantDriver,
    explanation: attributionExplanation,
  };

  const rationale =
    classification === "signal"
      ? `Material ${diff.category} move by ${diff.competitor} (${strategicTag.toLowerCase()}): ${diff.deltaSummary}. Scored ${materialityScore}/100 (${dominantDriver}) with ${evidenceConfidence}% evidence confidence.`
      : `Filtered as non-material ${strategicTag.toLowerCase()} (${materialityScore}/100): ${attributionExplanation}`;

  return {
    ...diff,
    materialityScore,
    urgency,
    evidenceConfidence,
    classification,
    strategicTag,
    rationale,
    matchedRules,
    attribution,
  };
}

export function scoreAndFilterSignals(
  diffs: StructuredDiff[],
  customWeights?: Partial<AttributionWeights>
): {
  scoredSignals: ScoredSignal[];
  materialSignals: ScoredSignal[];
  filteredNoise: ScoredSignal[];
  appliedWeights: AttributionWeights;
} {
  const appliedWeights = normalizeAttributionWeights(customWeights);
  const scoredSignals = diffs
    .map((d) => scoreSingleDiff(d, appliedWeights))
    .sort((a, b) => b.materialityScore - a.materialityScore);

  const materialSignals = scoredSignals.filter((s) => s.classification === "signal");
  const filteredNoise = scoredSignals.filter((s) => s.classification === "noise");

  return { scoredSignals, materialSignals, filteredNoise, appliedWeights };
}
