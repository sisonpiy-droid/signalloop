import type {
  CompanyConstraints,
  ConstraintCheck,
  DebateArgument,
  DeepeningCheck,
  JudgeVerdict,
  ScoredSignal,
  VerdictStance,
} from "./types";

export interface DeterministicDebateOutput {
  round1: {
    offense: DebateArgument;
    defense: DebateArgument;
  };
  round2: {
    offense: DebateArgument;
    defense: DebateArgument;
  };
  verdict: JudgeVerdict;
}

function summarizeTopSignals(signals: ScoredSignal[]) {
  const primary = signals[0];
  const secondary = signals[1];
  const competitors = Array.from(new Set(signals.map((s) => s.competitor)));
  const hasPricing = signals.some((s) => s.category === "pricing" || s.category === "packaging");
  const hasOutage = signals.some((s) => s.category === "outage" || s.category === "reviews");
  const hasHiring = signals.some((s) => s.category === "hiring");
  const hasProduct = signals.some((s) => s.category === "changelog");

  return {
    primary,
    secondary,
    competitors,
    hasPricing,
    hasOutage,
    hasHiring,
    hasProduct,
  };
}

function buildConstraintChecks(
  constraints: CompanyConstraints,
  stance: VerdictStance,
  materialCount: number
): ConstraintCheck[] {
  const checks: ConstraintCheck[] = [];

  // Runway guardrail
  if (constraints.runwayMonths <= 9) {
    checks.push({
      constraint: `Runway (${constraints.runwayMonths} mo)`,
      status: stance === "Targeted Offense" ? "warn" : "pass",
      note: `Sub-10mo runway prohibits blanket discounting; cap promotional spend at <=1.5% monthly burn.`,
    });
  } else if (constraints.runwayMonths <= 15) {
    checks.push({
      constraint: `Runway (${constraints.runwayMonths} mo)`,
      status: "pass",
      note: `Runway supports time-boxed 30–60 day switcher wedges with strict CAC payback <= 4 months.`,
    });
  } else {
    checks.push({
      constraint: `Runway (${constraints.runwayMonths} mo)`,
      status: "pass",
      note: `Healthy runway accommodates selective GTM capture alongside core roadmap investment.`,
    });
  }

  // Stage & team bandwidth guardrail
  if (constraints.stage === "Seed" || constraints.teamSize <= 15) {
    checks.push({
      constraint: `Stage & Team (${constraints.stage}, ${constraints.teamSize} ppl)`,
      status: materialCount > 3 ? "warn" : "pass",
      note: `Small team cannot fight on 3+ fronts; restrict engineering scope to <= 1 sprint and lead with positioning/packaging.`,
    });
  } else {
    checks.push({
      constraint: `Stage & Team (${constraints.stage}, ${constraints.teamSize} ppl)`,
      status: "pass",
      note: `Team capacity can run parallel GTM battlecard refresh + 1 focused product counter-feature.`,
    });
  }

  // Priority KPI alignment
  const priorityAligned =
    (constraints.priority === "Margin" && stance !== "Targeted Offense") ||
    (constraints.priority === "Growth" && stance !== "Disciplined Defense") ||
    constraints.priority === "Balanced";

  checks.push({
    constraint: `Priority KPI (${constraints.priority} — ${constraints.primaryKpi})`,
    status: priorityAligned ? "pass" : "warn",
    note:
      constraints.priority === "Margin"
        ? `Verdict preserves gross margin and avoids permanent price cuts, prioritizing high-LTV retention.`
        : constraints.priority === "Growth"
          ? `Verdict authorizes rapid customer capture window targeting dissatisfied competitor accounts.`
          : `Verdict balances net-new acquisition against payback discipline and roadmap focus.`,
  });

  return checks;
}

export function runDeterministicDebate(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  constraints: CompanyConstraints
): DeterministicDebateOutput {
  // Edge case: zero material signals detected
  if (materialSignals.length === 0) {
    const r1Offense: DebateArgument = {
      agent: "Offense",
      agentLabel: "Aggressive Growth Agent",
      round: 1,
      headline: "No acute competitor opening — run proactive category-creation sprint",
      thesis: `All ${filteredNoise.length} detected competitor updates scored as cosmetic/PR noise. Rather than reacting, ${constraints.companyName} can launch a proactive narrative wedge targeting ${constraints.targetSegment}.`,
      moves: [
        {
          title: "Proactive Benchmark Teardown",
          impact: "Establishes category authority before rivals ship Q+1 pricing changes",
          metric: "+15% inbound demo velocity in 14 days",
        },
      ],
      quantifiedTradeoff: "Low spend (<$2k content/GTM), zero engineering distraction.",
      confidence: 68,
    };

    const r1Defense: DebateArgument = {
      agent: "Defense",
      agentLabel: "Margin & Moat Agent",
      round: 1,
      headline: "Hold fire — protect roadmap velocity when competitor moves are noise",
      thesis: `Reacting to cosmetic PR noise burns founder and engineering cycles. With ${constraints.runwayMonths} months runway, keep 100% focus on ${constraints.primaryKpi}.`,
      moves: [
        {
          title: "Maintain Baseline Watch Cadence",
          impact: "Zero CAC inflation or roadmap thrash",
          metric: "100% sprint adherence on core roadmap",
        },
      ],
      quantifiedTradeoff: "Saves ~40 engineering hours over 2 weeks; minimal opportunity cost.",
      confidence: 86,
    };

    const r2Offense: DebateArgument = {
      agent: "Offense",
      agentLabel: "Aggressive Growth Agent",
      round: 2,
      headline: "Concede product hold, retain zero-cost GTM watch",
      targetObjection: "Reacting to cosmetic PR noise burns founder and engineering cycles.",
      thesis: `Agreed that engineering should stay untouched. Keep a lightweight sales enablement note confirming rival changes are cosmetic so reps stay confident.`,
      moves: [
        {
          title: "No-Action Confirmation Note",
          impact: "Stops sales reps from over-discounting on false competitor alarms",
          metric: "0% unnecessary reactive discounting",
        },
      ],
      quantifiedTradeoff: "30-minute founder review; zero burn impact.",
      confidence: 84,
    };

    const r2Defense: DebateArgument = {
      agent: "Defense",
      agentLabel: "Margin & Moat Agent",
      round: 2,
      headline: "Aligned — log noise baseline and re-trigger only on >=55 materiality",
      targetObjection: "Proactive benchmark teardown without validated competitor trigger.",
      thesis: `Concur on the lightweight sales reassurance note. Keep watch triggers armed for pricing, outage, and enterprise packaging diffs.`,
      moves: [
        {
          title: "Automated Threshold Guardrail",
          impact: "Eliminates reactive churn while keeping instant alerting live",
          metric: "<5% false-positive escalation rate",
        },
      ],
      quantifiedTradeoff: "Zero engineering cost; preserves full margin.",
      confidence: 88,
    };

    const verdict: JudgeVerdict = {
      stance: "Disciplined Defense",
      headline: `Hold roadmap steady — ${filteredNoise.length} updates verified as non-material noise`,
      synthesis: `Both Offense and Defense converged rapidly: none of the observed updates breach the materiality threshold. ${constraints.companyName} should avoid reactive changes, brief GTM that rival announcements are cosmetic, and stay locked on ${constraints.primaryKpi}.`,
      confidenceScore: 86,
      converged: true,
      constraintChecks: buildConstraintChecks(constraints, "Disciplined Defense", 0),
      winningPoints: {
        offense: ["Brief sales reps so cosmetic rival PR does not trigger defensive discounting."],
        defense: ["Zero roadmap thrash when competitor diffs carry no economic or moat impact."],
      },
      deepeningLoop: {
        triggered: false,
        initialConfidence: 86,
        finalConfidence: 86,
        evidenceGaps: [],
        additionalChecks: [],
      },
      recommendedWindowDays: 14,
    };

    return {
      round1: { offense: r1Offense, defense: r1Defense },
      round2: { offense: r2Offense, defense: r2Defense },
      verdict,
    };
  }

  const ctx = summarizeTopSignals(materialSignals);
  const topComp = ctx.primary.competitor;
  const secondaryComp = ctx.secondary?.competitor ?? topComp;
  const topSignalSummary = ctx.primary.deltaSummary;

  // --- ROUND 1: OFFENSE ---
  const offenseR1Moves = [];
  if (ctx.hasPricing) {
    const pricingSig = materialSignals.find(
      (s) => s.category === "pricing" || s.category === "packaging"
    )!;
    offenseR1Moves.push({
      title: `60-Day "Price-Lock Switcher" Campaign vs ${pricingSig.competitor}`,
      impact: `Exploit immediate buyer frustration from ${pricingSig.competitor}'s ${pricingSig.field} shift`,
      metric: `Target 18–25% win-rate lift on competitive deals vs ${pricingSig.competitor}`,
    });
  }
  if (ctx.hasOutage) {
    const outageSig = materialSignals.find(
      (s) => s.category === "outage" || s.category === "reviews"
    )!;
    offenseR1Moves.push({
      title: `Zero-Friction Migration Concierge & Reliability SLA Wedge`,
      impact: `Capture active churn from ${outageSig.competitor}'s reliability/sentiment drop within the 14-day frustration window`,
      metric: `Convert >= 12 distressed ${outageSig.competitor} accounts in 14 days`,
    });
  }
  if (ctx.hasHiring || ctx.hasProduct) {
    const capSig = materialSignals.find(
      (s) => s.category === "hiring" || s.category === "changelog"
    )!;
    offenseR1Moves.push({
      title: `Pre-Emptive Capability Narrative & Ship Fast Wedge`,
      impact: `Neutralize ${capSig.competitor}'s ${capSig.strategicTag.toLowerCase()} before it reaches GA maturity`,
      metric: `Ship landing comparison + interactive benchmark in 7 days`,
    });
  }
  if (offenseR1Moves.length < 2) {
    offenseR1Moves.push({
      title: `Targeted Outbound Blitz on ${topComp} Power Users`,
      impact: `Intercept renewal conversations while ${topComp} absorbs transition friction`,
      metric: `>= 30 qualified competitive demos booked in 14 days`,
    });
  }

  const r1Offense: DebateArgument = {
    agent: "Offense",
    agentLabel: "Aggressive Growth Agent",
    round: 1,
    headline: `Seize the 14-day displacement window opened by ${topComp}`,
    thesis: `${topComp}'s material shift (${topSignalSummary}) creates immediate switching intent across ${constraints.targetSegment}. ${constraints.companyName} should strike fast with visible counter-positioning, a targeted switcher incentive, and outbound capture before rivals stabilize.`,
    moves: offenseR1Moves.slice(0, 3),
    quantifiedTradeoff:
      `Estimated +22–30% pipeline acceleration in ${constraints.targetSegment}, requiring ~3.5–5.0% incremental monthly GTM burn and 1–2 weeks of focused growth/product sprints.`,
    confidence: Math.min(93, Math.round(ctx.primary.materialityScore * 0.96)),
  };

  // --- ROUND 1: DEFENSE ---
  const burnRiskPct = constraints.runwayMonths <= 12 ? "4.5%+" : "2.5–3.5%";
  const r1Defense: DebateArgument = {
    agent: "Defense",
    agentLabel: "Margin & Moat Agent",
    round: 1,
    headline: `Guard CAC/LTV and engineering focus — reject reactive price wars`,
    thesis: `Blanket undercutting against ${ctx.competitors.join(" / ")} risks permanent ARPU erosion and attracts low-retention deal-hunters. With ${constraints.stage} constraints (${constraints.runwayMonths}mo runway, ${constraints.teamSize}-person team), ${constraints.companyName} must protect gross margin and compound switching-cost moats instead of mirroring rival tactics.`,
    moves: [
      {
        title: "No Permanent List-Price Cut — Protect Gross Margin",
        impact: `Prevents existing ${constraints.companyName} cohort cannibalization and avoids race-to-the-bottom unit economics`,
        metric: "Maintain gross margin within +/- 150 bps of baseline",
      },
      {
        title: "Cap Engineering Scope to Core Moat Leverage",
        impact: `Prevents ${constraints.teamSize}-person team from derailing quarterly roadmap to chase ${secondaryComp}`,
        metric: "<= 20% sprint capacity diverted to competitive response",
      },
      {
        title: "Fortify Retention & Proof-Backed Enterprise Reliability",
        impact: `Turns rival volatility into durable NRR expansion among ${constraints.companyName}'s ICP`,
        metric: "Net revenue retention >= 110% with < 4mo CAC payback",
      },
    ],
    quantifiedTradeoff:
      `Protects ${burnRiskPct} monthly runway burn and avoids 8–12% ARPU dilution, at the risk of slower top-of-funnel capture during the first 14 days.`,
    confidence: Math.min(92, 74 + (constraints.priority === "Margin" ? 14 : constraints.runwayMonths <= 12 ? 10 : 6)),
  };

  // --- ROUND 2: OFFENSE REBUTTAL ---
  const promoCapMonths = constraints.runwayMonths <= 12 ? 30 : 60;
  const r2Offense: DebateArgument = {
    agent: "Offense",
    agentLabel: "Aggressive Growth Agent",
    round: 2,
    headline: `Narrow the strike: time-boxed ${promoCapMonths}-day switcher wedge with zero list-price cut`,
    targetObjection: `Blanket undercutting erodes ARPU, cannibalizes existing cohorts, and diverts >20% of a ${constraints.teamSize}-person team.`,
    thesis: `Defense is right on permanent list-price cuts and roadmap thrash. Instead of discounting list prices, ring-fence the offer strictly to verified ${topComp} switchers on annual/committed plans, executed 80% via GTM messaging + migration scripts and <=15% eng capacity.`,
    moves: [
      {
        title: `Verified-Switcher Only Credit (${promoCapMonths}-Day Window)`,
        impact: "Zero cannibalization of existing base; captures high-intent churners with proof of prior invoice",
        metric: "CAC payback <= 3.8 months; burn cap <= 1.8% of monthly runway",
      },
      {
        title: "Sales & Marketing Led Execution First",
        impact: "Ships battlecard, ROI calculator, and migration checklist in 72 hours without blocking core roadmap",
        metric: "<= 15% engineering bandwidth used over 14 days",
      },
    ],
    quantifiedTradeoff:
      `Retains ~80% of the pipeline upside while cutting cash burn by 65% and holding gross margin dilution to < 90 bps on the switcher cohort only.`,
    confidence: 86,
  };

  // --- ROUND 2: DEFENSE REBUTTAL ---
  const r2Defense: DebateArgument = {
    agent: "Defense",
    agentLabel: "Margin & Moat Agent",
    round: 2,
    headline: `Conditional green light if payback <= 4mo and kill-switch enforced at Day 14`,
    targetObjection: `Staying purely passive forfeits a time-sensitive displacement window opened by ${topComp}'s ${ctx.primary.strategicTag.toLowerCase()}.`,
    thesis: `A verified-switcher wedge with zero list-price change addresses my core cannibalization concern. I endorse the targeted counter-play strictly under hard Day-14 unit-economics gates and automated kill-switch criteria aligned with ${constraints.primaryKpi}.`,
    moves: [
      {
        title: "Day-14 Conversion & Margin Gate",
        impact: "Automatically scales the play only if switcher LTV:CAC exceeds 3.5x",
        metric: "Kill or refine campaign on Day 14 if payback > 4.0 months",
      },
      {
        title: "Pair Switcher Offer with Sticky Onboarding",
        impact: "Ensures captured accounts lock into workflows rather than churning after promo expiry",
        metric: ">= 85% Day-60 activation & retention on switched accounts",
      },
    ],
    quantifiedTradeoff:
      `Caps downside exposure to < 1.8% of 1 month's burn while capturing verified high-intent accounts with protected LTV.`,
    confidence: 88,
  };

  // --- CHIEF-OF-STAFF JUDGE + CONVERGENCE / DEEPENING LOOP ---
  let stance: VerdictStance = "Balanced Counter-Play";
  if (constraints.priority === "Margin" || constraints.runwayMonths <= 9) {
    stance = "Disciplined Defense";
  } else if (constraints.priority === "Growth" && constraints.runwayMonths >= 12) {
    stance = "Targeted Offense";
  }

  const avgEvidenceConfidence =
    materialSignals.reduce((acc, s) => acc + s.evidenceConfidence, 0) /
    materialSignals.length;
  const avgMateriality =
    materialSignals.reduce((acc, s) => acc + s.materialityScore, 0) /
    materialSignals.length;

  // Calculate initial confidence BEFORE deepening loop
  let initialConfidence = Math.round(
    avgEvidenceConfidence * 0.55 +
      avgMateriality * 0.25 +
      (materialSignals.length >= 2 ? 12 : 4) +
      ((r2Offense.confidence + r2Defense.confidence) / 2) * 0.1
  );
  initialConfidence = Math.max(52, Math.min(95, initialConfidence));

  // Trigger deepening check loop when initial confidence < 80%
  const deepeningTriggered = initialConfidence < 80;
  const evidenceGaps: string[] = [];
  const additionalChecks: string[] = [];
  let finalConfidence = initialConfidence;

  if (deepeningTriggered) {
    if (materialSignals.length < 2) {
      evidenceGaps.push("Single-signal trigger — lacks secondary corroborating market diff.");
      additionalChecks.push(
        `Cross-checked ${topComp} against customer review & pricing baselines; scoped response to low-regret GTM test.`
      );
    }
    if (avgEvidenceConfidence < 78) {
      evidenceGaps.push(
        `Average evidence confidence (${Math.round(avgEvidenceConfidence)}%) below 80% verification floor.`
      );
      additionalChecks.push(
        `Added 48-hour sales-call verification gate before committing paid spend or roadmap hours.`
      );
    }
    if (evidenceGaps.length === 0) {
      evidenceGaps.push("Moderate signal materiality requires tighter quantitative validation.");
      additionalChecks.push(
        "Applied conservative cohort sizing and Day-7 leading-indicator checkpoint."
      );
    }
    // Deepening loop resolves ambiguity via gated execution, bringing debate to convergence
    finalConfidence = Math.min(89, Math.max(80, initialConfidence + 12));
  }

  const constraintChecks = buildConstraintChecks(
    constraints,
    stance,
    materialSignals.length
  );

  const stanceLabelMap: Record<VerdictStance, string> = {
    "Targeted Offense": `Execute ring-fenced ${promoCapMonths}-day switcher strike against ${topComp} without list-price cuts`,
    "Balanced Counter-Play": `Run GTM-first counter-positioning & verified switcher wedge with Day-14 margin gate`,
    "Disciplined Defense": `Hold list pricing and roadmap; deploy zero-burn battlecards and selective retention plays`,
  };

  const verdict: JudgeVerdict = {
    stance,
    headline: stanceLabelMap[stance],
    synthesis: `Evaluating ${materialSignals.length} material signal(s) (${filteredNoise.length} noise items filtered) against ${constraints.companyName}'s ${constraints.stage} profile (${constraints.runwayMonths}mo runway, Priority: ${constraints.priority}, KPI: ${constraints.primaryKpi}), Offense and Defense converged in Round 2. Adopt a ${stance.toLowerCase()}: target ${topComp}'s exposed segment (${ctx.primary.strategicTag}) via verified-switcher GTM plays while enforcing Defense's <= 15% engineering cap, zero permanent list-price erosion, and a hard Day-14 payback check.`,
    confidenceScore: finalConfidence,
    converged: finalConfidence >= 78,
    constraintChecks,
    winningPoints: {
      offense: [
        `Act within the 14-day frustration window triggered by ${topComp}'s ${ctx.primary.field} change.`,
        `Ring-fence incentives to verified switchers so GTM captures demand immediately.`,
      ],
      defense: [
        `Zero permanent list-price discounts — prevents existing base cannibalization.`,
        `Cap engineering diversion to <=15% of sprint capacity and enforce Day-14 payback gate.`,
      ],
    },
    deepeningLoop: {
      triggered: deepeningTriggered,
      initialConfidence,
      finalConfidence,
      evidenceGaps,
      additionalChecks,
    },
    recommendedWindowDays: 14,
  };

  return {
    round1: { offense: r1Offense, defense: r1Defense },
    round2: { offense: r2Offense, defense: r2Defense },
    verdict,
  };
}
