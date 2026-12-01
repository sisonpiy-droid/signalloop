import type { ScoredSignal, SignalCategory, StructuredDiff, UrgencyLevel } from "./types";

const CATEGORY_BASE_SCORE: Record<SignalCategory, number> = {
  pricing: 66,
  outage: 70,
  packaging: 62,
  hiring: 56,
  changelog: 52,
  reviews: 50,
  marketing: 20,
};

interface ScoringRule {
  id: string;
  pattern: RegExp;
  delta: number;
  tag?: string;
}

const STRATEGIC_POSITIVE_RULES: ScoringRule[] = [
  {
    id: "pricing_shock",
    pattern:
      /\b(price\s*hike|pricing\s*increase|fee\s*hike|handling\s*fee|platform\s*fee|surge\s*fee|mdr|take\s*rate|surcharge|per\s*seat|rate\s*increase|minimum\s*order|price\s*cut|undercut|zero\s*fee|0%\s*mdr|commission)\b/i,
    delta: 22,
    tag: "Pricing Power Shift",
  },
  {
    id: "packaging_gate",
    pattern:
      /\b(enterprise\s*tier|sso|saml|soc\s*2|audit\s*log|paywall|free\s*tier|seat\s*minimum|bundle|annual\s*lock|seat\s*cap|usage\s*cap|removed\s*from\s*free|tier\s*gating|credit\s*expiry)\b/i,
    delta: 20,
    tag: "Packaging & Tier Gating",
  },
  {
    id: "outage_reliability",
    pattern:
      /\b(outage|downtime|incident|p0|p1|5xx|latency\s*spike|checkout\s*fail|payment\s*failure|webhook\s*drop|sla\s*breach|1-star|1\s*star|churn|switching\s*away|unusable|degraded)\b/i,
    delta: 24,
    tag: "Reliability Vulnerability",
  },
  {
    id: "stealth_ai_hiring",
    pattern:
      /\b(staff\s*ai|principal\s*ml|vp\s*engineering|head\s*of\s*enterprise|founding\s*ai|inference\s*engineer|voice\s*model|agentic|cuda|llm\s*infra|dark\s*store\s*expansion|enterprise\s*ae\s*pod|regional\s*vp)\b/i,
    delta: 20,
    tag: "Stealth Capability Build",
  },
  {
    id: "product_moat_launch",
    pattern:
      /\b(api\s*ga|sub-100ms|sub-200ms|ttfb|streaming\s*tts|webrtc|voice\s*cloning|upi\s*autopay|instant\s*settlement|t\+0|10-minute|quick\s*commerce|ai\s*copilot|native\s*mcp|workflow\s*engine|self-hosted|on-prem|sdk\s*v\d|deprecat)\b/i,
    delta: 18,
    tag: "Product Moat Move",
  },
  {
    id: "customer_pain_pattern",
    pattern:
      /\b(g2|trustpilot|app\s*store|play\s*store|reddit|hacker\s*news|review\s*drop|nps|support\s*sla|billing\s*dispute|cancel|migration|refund\s*delay)\b/i,
    delta: 12,
    tag: "Customer Sentiment Shift",
  },
];

const COSMETIC_NOISE_RULES: ScoringRule[] = [
  {
    id: "cosmetic_design",
    pattern:
      /\b(logo|favicon|color\s*palette|brand\s*refresh|font\s*change|typography|hero\s*banner|hero\s*image|illustration|dark\s*mode\s*blog|css\s*tweak|padding|button\s*radius|footer\s*link|navbar\s*order)\b/i,
    delta: -34,
    tag: "Cosmetic UI / Brand Noise",
  },
  {
    id: "pr_marketing_fluff",
    pattern:
      /\b(blog\s*redesign|press\s*release|award\s*badge|great\s*place\s*to\s*work|podcast\s*episode|webinar\s*recap|copyright\s*year|cookie\s*banner|privacy\s*footer|typo\s*fix|minor\s*copy|tagline\s*tweak|social\s*icon|newsletter\s*signup|holiday\s*theme|diwali\s*banner|sponsor\s*booth|intern\s*posting|office\s*manager)\b/i,
    delta: -36,
    tag: "PR & Marketing Noise",
  },
  {
    id: "routine_maintenance",
    pattern:
      /\b(minor\s*bug\s*fix|patch\s*notes|dependency\s*bump|lint\s*fix|readme\s*update|changelog\s*formatting|emoji|icon\s*pack|testimonial\s*carousel|team\s*photo)\b/i,
    delta: -30,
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

export function scoreSingleDiff(diff: StructuredDiff): ScoredSignal {
  const combinedText = `${diff.field} ${diff.before} ${diff.after} ${diff.evidenceSnippet}`;
  let score = CATEGORY_BASE_SCORE[diff.category] ?? 45;
  const matchedRules: string[] = [];
  let dominantTag: string | null = null;
  let noiseHits = 0;
  let positiveHits = 0;

  for (const rule of STRATEGIC_POSITIVE_RULES) {
    if (rule.pattern.test(combinedText)) {
      score += rule.delta;
      matchedRules.push(`+${rule.id}`);
      positiveHits += 1;
      if (!dominantTag && rule.tag) dominantTag = rule.tag;
    }
  }

  for (const rule of COSMETIC_NOISE_RULES) {
    if (rule.pattern.test(combinedText)) {
      score += rule.delta;
      matchedRules.push(`-${rule.id}`);
      noiseHits += 1;
      if (positiveHits === 0 && rule.tag) dominantTag = rule.tag;
    }
  }

  // Quantitative magnitude adjustment
  if (diff.deltaPercent !== null) {
    const absDelta = Math.abs(diff.deltaPercent);
    if (absDelta >= 100) {
      score += 22;
      matchedRules.push("+magnitude_extreme");
    } else if (absDelta >= 25) {
      score += 15;
      matchedRules.push("+magnitude_high");
    } else if (absDelta >= 10) {
      score += 9;
      matchedRules.push("+magnitude_moderate");
    }
  }

  // Change-type signal bump (only when not purely cosmetic noise)
  if (noiseHits === 0 && (diff.changeType === "spike" || diff.changeType === "removed")) {
    score += 10;
    matchedRules.push(`+change_${diff.changeType}`);
  }

  // Marketing category without strong economic/product keywords stays capped as noise
  if (diff.category === "marketing" && positiveHits === 0) {
    score = Math.min(score, 36);
  }

  // If cosmetic noise matched and no hard strategic positive rule matched, ensure it stays below threshold
  if (noiseHits > 0 && positiveHits === 0) {
    score = Math.min(score, 42);
  }

  const materialityScore = clamp(score, 12, 98);
  const classification: "signal" | "noise" =
    materialityScore >= 55 ? "signal" : "noise";

  // Evidence confidence calculation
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

  let urgency: UrgencyLevel = "Low";
  if (classification === "signal") {
    if (
      materialityScore >= 78 ||
      diff.category === "outage" ||
      (diff.category === "pricing" && (diff.deltaPercent === null || Math.abs(diff.deltaPercent) >= 12))
    ) {
      urgency = "High";
    } else {
      urgency = "Med";
    }
  }

  const strategicTag = dominantTag || inferDefaultTag(diff.category, classification === "signal");

  const rationale =
    classification === "signal"
      ? `Material ${diff.category} move by ${diff.competitor} (${strategicTag.toLowerCase()}): ${diff.deltaSummary}. Scored ${materialityScore}/100 with ${evidenceConfidence}% evidence confidence.`
      : `Filtered as non-material ${strategicTag.toLowerCase()} (${materialityScore}/100): minimal expected impact on win-rate, pricing power, or retention.`;

  return {
    ...diff,
    materialityScore,
    urgency,
    evidenceConfidence,
    classification,
    strategicTag,
    rationale,
    matchedRules,
  };
}

export function scoreAndFilterSignals(diffs: StructuredDiff[]): {
  scoredSignals: ScoredSignal[];
  materialSignals: ScoredSignal[];
  filteredNoise: ScoredSignal[];
} {
  const scoredSignals = diffs
    .map(scoreSingleDiff)
    .sort((a, b) => b.materialityScore - a.materialityScore);

  const materialSignals = scoredSignals.filter((s) => s.classification === "signal");
  const filteredNoise = scoredSignals.filter((s) => s.classification === "noise");

  return { scoredSignals, materialSignals, filteredNoise };
}
