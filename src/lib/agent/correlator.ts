import type { CompoundPattern, ScoredSignal, SignalCategory } from "./types";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function uniqueCategories(signals: ScoredSignal[]): SignalCategory[] {
  return Array.from(new Set(signals.map((s) => s.category)));
}

function uniqueCompetitors(signals: ScoredSignal[]): string[] {
  return Array.from(new Set(signals.map((s) => s.competitor)));
}

function computeThreatScore(signals: ScoredSignal[], multiChannelBonus: number): number {
  if (signals.length === 0) return 14;
  const avgMat =
    signals.reduce((acc, s) => acc + s.materialityScore, 0) / signals.length;
  const avgRev =
    signals.reduce((acc, s) => acc + s.attribution.revenueImpact, 0) / signals.length;
  const avgMoat =
    signals.reduce((acc, s) => acc + s.attribution.moatThreat, 0) / signals.length;
  return clamp(avgMat * 0.55 + avgRev * 0.25 + avgMoat * 0.2 + multiChannelBonus, 20, 98);
}

/**
 * Node 3: Cross-Signal Pattern Correlator Agent
 * Synthesizes compound multi-channel strategic patterns from individually scored signals.
 */
export function correlateStrategicPatterns(
  materialSignals: ScoredSignal[]
): {
  patterns: CompoundPattern[];
  headlinePattern: CompoundPattern;
} {
  if (materialSignals.length === 0) {
    const calm: CompoundPattern = {
      id: "pat-baseline-calm",
      name: "Quiet Competitive Baseline (Zero Material Threats)",
      archetype: "baseline-calm",
      threatScore: 12,
      urgencyWindowDays: 30,
      supportingSignalIds: [],
      channelsCorrelated: [],
      competitorsInvolved: [],
      strategicImplication:
        "All observed rival changes scored as cosmetic PR/UI noise with no multi-channel economic movement.",
      counterOpportunity:
        "Hold engineering velocity 100% on core roadmap; brief GTM to avoid reactive discounting.",
    };
    return { patterns: [calm], headlinePattern: calm };
  }

  const patterns: CompoundPattern[] = [];

  const pricingOrPackaging = materialSignals.filter(
    (s) => s.category === "pricing" || s.category === "packaging"
  );
  const priceHikes = pricingOrPackaging.filter(
    (s) =>
      !/0%\s*mdr|price\s*cut|undercut|zero\s*fee|promo/i.test(
        `${s.field} ${s.after} ${s.evidenceSnippet}`
      )
  );
  const priceUndercuts = pricingOrPackaging.filter((s) =>
    /0%\s*mdr|price\s*cut|undercut|zero\s*fee|promo|discount/i.test(
      `${s.field} ${s.after} ${s.evidenceSnippet}`
    )
  );
  const enterpriseComplianceOrGate = materialSignals.filter((s) =>
    /\b(soc\s*2|soc2|saml|sso|enterprise|audit\s*log|hipaa|iso\s*27001|seat\s*minimum|regional\s*vp|enterprise\s*ae)\b/i.test(
      `${s.field} ${s.after} ${s.evidenceSnippet}`
    )
  );
  const hiringSignals = materialSignals.filter((s) => s.category === "hiring");
  const changelogSignals = materialSignals.filter((s) => s.category === "changelog");
  const painOrOutageSignals = materialSignals.filter(
    (s) => s.category === "outage" || s.category === "reviews"
  );

  // Pattern 1: Coordinated Upmarket Pivot (Pricing/Packaging + Enterprise Hiring or SOC2/SSO Changelog)
  const upmarketGroup = Array.from(
    new Set([
      ...priceHikes,
      ...enterpriseComplianceOrGate,
      ...hiringSignals.filter((s) =>
        /\b(enterprise|regional\s*vp|ae\s*pod|staff|principal|solution\s*architect|security|compliance)\b/i.test(
          `${s.field} ${s.after} ${s.evidenceSnippet}`
        )
      ),
    ])
  );
  const upmarketChannels = uniqueCategories(upmarketGroup);
  if (
    upmarketGroup.length >= 2 &&
    upmarketChannels.length >= 2 &&
    (enterpriseComplianceOrGate.length >= 1 || hiringSignals.length >= 1) &&
    (priceHikes.length >= 1 ||
      (hiringSignals.length >= 1 && changelogSignals.length >= 1))
  ) {
    const comps = uniqueCompetitors(upmarketGroup);
    patterns.push({
      id: "pat-upmarket-pivot",
      name: "Coordinated Upmarket Pivot Detected",
      archetype: "upmarket-pivot",
      threatScore: computeThreatScore(upmarketGroup, 9),
      urgencyWindowDays: 21,
      supportingSignalIds: upmarketGroup.map((s) => s.id),
      channelsCorrelated: upmarketChannels,
      competitorsInvolved: comps,
      strategicImplication: `${comps.join(" & ")} are simultaneously raising price/gating tiers and building enterprise compliance or sales capacity (${upmarketChannels.join(" + ")}) — leaving mid-market and self-serve cohorts under-served.`,
      counterOpportunity:
        "Launch a transparent mid-market 'No Enterprise Tax' wedge with included SSO/predictable seats before rivals lock annual contracts.",
    });
  }

  // Pattern 2: Margin Extraction + Reliability Crack (Price Hike + Outage / 1-Star Review Surge)
  if (priceHikes.length >= 1 && painOrOutageSignals.length >= 1) {
    const squeezeGroup = Array.from(
      new Set([...priceHikes, ...painOrOutageSignals])
    );
    const comps = uniqueCompetitors(squeezeGroup);
    const sameCompCrack = priceHikes.some((p) =>
      painOrOutageSignals.some((o) => o.competitor === p.competitor)
    );
    patterns.push({
      id: "pat-margin-squeeze-crack",
      name: sameCompCrack
        ? "Incumbent Price-Hike + Reliability Crack"
        : "Market Fee Squeeze + Competitor SLA Fracture",
      archetype: sameCompCrack ? "incumbent-fragility" : "margin-squeeze-crack",
      threatScore: computeThreatScore(squeezeGroup, sameCompCrack ? 11 : 8),
      urgencyWindowDays: 14,
      supportingSignalIds: squeezeGroup.map((s) => s.id),
      channelsCorrelated: uniqueCategories(squeezeGroup),
      competitorsInvolved: comps,
      strategicImplication: `Buyers face rising fees/seat costs (${priceHikes[0].competitor}) at the exact moment SLA/reliability trust is fracturing (${painOrOutageSignals[0].competitor}) — creating peak switching propensity.`,
      counterOpportunity:
        "Strike within 14 days using a verified-switcher concierge + SLA guarantee targeting frustrated cohorts without cutting list prices.",
    });
  }

  // Pattern 3: Predatory Market-Share Blitz (Price Undercut / 0% Promo + Rival Outage or Expansion)
  if (priceUndercuts.length >= 1 && materialSignals.length >= 2) {
    const blitzGroup = Array.from(
      new Set([
        ...priceUndercuts,
        ...painOrOutageSignals,
        ...changelogSignals.slice(0, 1),
      ])
    );
    const comps = uniqueCompetitors(blitzGroup);
    patterns.push({
      id: "pat-predatory-blitz",
      name: "Predatory Promo Blitz & Category Bifurcation",
      archetype: "predatory-blitz",
      threatScore: computeThreatScore(blitzGroup, 8),
      urgencyWindowDays: 14,
      supportingSignalIds: blitzGroup.map((s) => s.id),
      channelsCorrelated: uniqueCategories(blitzGroup),
      competitorsInvolved: comps,
      strategicImplication: `${priceUndercuts[0].competitor} is subsidizing acquisition with aggressive promo pricing while rivals split between reliability crises and enterprise feature depth.`,
      counterOpportunity:
        "Refuse margin-destroying price wars; expose post-promo lock-in traps and win on reliability + total settlement/workflow ROI.",
    });
  }

  // Pattern 4: Technical Moat Leapfrog (Major Changelog Launch + AI/ML Hiring or Packaging Shift)
  if (
    changelogSignals.length >= 1 &&
    (hiringSignals.length >= 1 || pricingOrPackaging.length >= 1)
  ) {
    const leapfrogGroup = Array.from(
      new Set([
        ...changelogSignals,
        ...hiringSignals,
        ...pricingOrPackaging.slice(0, 1),
      ])
    );
    const comps = uniqueCompetitors(leapfrogGroup);
    patterns.push({
      id: "pat-moat-leapfrog",
      name: "Technical Moat Leapfrog & Capability Race",
      archetype: "moat-leapfrog",
      threatScore: computeThreatScore(leapfrogGroup, 7),
      urgencyWindowDays: 21,
      supportingSignalIds: leapfrogGroup.map((s) => s.id),
      channelsCorrelated: uniqueCategories(leapfrogGroup),
      competitorsInvolved: comps,
      strategicImplication: `${changelogSignals[0].competitor}'s product breakthrough (${changelogSignals[0].field}) paired with talent/pricing shifts signals a structural step-change in category expectations.`,
      counterOpportunity:
        "Counter with a fast benchmark proof-asset and workflow-parity wedge focused on your core ICP rather than mirroring broad feature sprawl.",
    });
  }

  // Pattern 5: Capability Buildout (Packaging/Expansion + AI Hiring on same/adjacent rival)
  if (
    patterns.length === 0 &&
    hiringSignals.length >= 1 &&
    pricingOrPackaging.length >= 1
  ) {
    const buildGroup = Array.from(
      new Set([...hiringSignals, ...pricingOrPackaging])
    );
    const comps = uniqueCompetitors(buildGroup);
    patterns.push({
      id: "pat-capability-build",
      name: "Stealth Moat Buildout & Packaging Expansion",
      archetype: "moat-leapfrog",
      threatScore: computeThreatScore(buildGroup, 6),
      urgencyWindowDays: 28,
      supportingSignalIds: buildGroup.map((s) => s.id),
      channelsCorrelated: uniqueCategories(buildGroup),
      competitorsInvolved: comps,
      strategicImplication: `${comps.join(" / ")} are pairing talent investment (${hiringSignals[0].field}) with commercial packaging changes to widen unit-economics moats.`,
      counterOpportunity:
        "Pre-empt within 30 days by highlighting production-ready workflow depth while rival hires ramp up.",
    });
  }

  // Fallback: Isolated Tactical Move (single material signal or unclustered signals)
  if (patterns.length === 0) {
    const top = materialSignals[0];
    patterns.push({
      id: "pat-isolated-move",
      name: `Single-Channel Tactical Shift (${top.competitor})`,
      archetype: "isolated-move",
      threatScore: computeThreatScore(materialSignals, 0),
      urgencyWindowDays: 14,
      supportingSignalIds: materialSignals.map((s) => s.id),
      channelsCorrelated: uniqueCategories(materialSignals),
      competitorsInvolved: uniqueCompetitors(materialSignals),
      strategicImplication: `${top.competitor} executed an isolated ${top.category} shift (${top.field}) without corroborating cross-channel moves yet.`,
      counterOpportunity:
        "Run a low-regret GTM counter-test and monitor adjacent pricing/hiring/review feeds for corroboration.",
    });
  }

  patterns.sort((a, b) => b.threatScore - a.threatScore);

  return {
    patterns,
    headlinePattern: patterns[0],
  };
}
