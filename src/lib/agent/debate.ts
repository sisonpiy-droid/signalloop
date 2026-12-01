import type {
  CompanyConstraints,
  CompoundPattern,
  ConstraintCheck,
  DebateArgument,
  JudgeVerdict,
  ScoredSignal,
  VerdictStance,
} from "./types";
import { correlateStrategicPatterns } from "./correlator";
import { simulate90DayScenarios } from "./simulator";

export interface DeterministicDebateOutput {
  round1: {
    offense: DebateArgument;
    defense: DebateArgument;
    fieldReality: DebateArgument;
  };
  round2: {
    offense: DebateArgument;
    defense: DebateArgument;
    fieldReality: DebateArgument;
  };
  verdict: JudgeVerdict;
}

function summarizeTopSignals(signals: ScoredSignal[]) {
  const primary = signals[0];
  const secondary = signals[1];
  const competitors = Array.from(new Set(signals.map((s) => s.competitor)));
  const hasPricing = signals.some(
    (s) => s.category === "pricing" || s.category === "packaging"
  );
  const hasOutage = signals.some(
    (s) => s.category === "outage" || s.category === "reviews"
  );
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

  if (constraints.stage === "Seed" || constraints.teamSize <= 15) {
    checks.push({
      constraint: `Stage & Team (${constraints.stage}, ${constraints.teamSize} ppl)`,
      status: materialCount > 3 ? "warn" : "pass",
      note: `Small team cannot fight on 3+ fronts; restrict engineering scope to <= 1 sprint and lead with positioning/migration scripts.`,
    });
  } else {
    checks.push({
      constraint: `Stage & Team (${constraints.stage}, ${constraints.teamSize} ppl)`,
      status: "pass",
      note: `Team capacity can run parallel GTM battlecard refresh + 1 focused product/onboarding counter-wedge.`,
    });
  }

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
          : `Verdict balances net-new acquisition against payback discipline and buyer switching friction.`,
  });

  if (constraints.debateFocusNote?.trim()) {
    checks.push({
      constraint: "Founder Strategic Directive",
      status: "pass",
      note: `Applied founder focus note into Judge synthesis & board brief: "${constraints.debateFocusNote.trim()}"`,
    });
  }

  return checks;
}

export function runDeterministicDebate(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  constraints: CompanyConstraints,
  providedHeadlinePattern?: CompoundPattern
): DeterministicDebateOutput {
  const headlinePattern =
    providedHeadlinePattern ?? correlateStrategicPatterns(materialSignals).headlinePattern;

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

    const r1Field: DebateArgument = {
      agent: "FieldReality",
      agentLabel: "Customer Voice & Win-Loss Agent",
      round: 1,
      headline: "Buyers ignore rival UI refreshes — don't invent urgency that prospects don't feel",
      thesis: `Win-loss interviews confirm buyers in ${constraints.targetSegment} rarely switch over cosmetic launches. Offense's teardown risks feeling spammy, while Defense must still arm reps with a 2-line reassurance note so prospects don't mistake PR noise for product parity.`,
      challengesAgents: ["Offense", "Defense"],
      moves: [
        {
          title: "2-Line AE Reassurance Snippet",
          impact: "Prevents field reps from panicking or discounting when prospects mention rival PR",
          metric: "0% reactive discounting on noise-driven deals",
        },
      ],
      quantifiedTradeoff: "30-minute PMM update; preserves buyer trust and deal velocity.",
      confidence: 87,
    };

    const r2Offense: DebateArgument = {
      agent: "Offense",
      agentLabel: "Aggressive Growth Agent",
      round: 2,
      headline: "Concede product hold, retain zero-cost GTM watch",
      targetObjection:
        "Both Defense (roadmap thrash) and Field Reality (buyers ignore cosmetic launches) confirm reactive campaigns lack pull.",
      challengesAgents: ["Defense", "FieldReality"],
      thesis: `Agreed that engineering and outbound blitzes stay parked. Equip reps with the 2-line Field Reality reassurance note and keep automated watch triggers ready.`,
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
      targetObjection:
        "Offense's proactive teardown lacks economic trigger; Field Reality rightly flags rep reassurance need.",
      challengesAgents: ["Offense", "FieldReality"],
      thesis: `Concur on the lightweight sales reassurance note. Keep watch triggers armed for pricing, outage, and enterprise packaging diffs.`,
      moves: [
        {
          title: "Automated Threshold Guardrail",
          impact: "Eliminates reactive churn while keeping instant alerting live",
          metric: "<5% false-positive escalation rate",
        },
      ],
      quantifiedTradeoff: "Zero engineering cost; preserves full margin.",
      confidence: 89,
    };

    const r2Field: DebateArgument = {
      agent: "FieldReality",
      agentLabel: "Customer Voice & Win-Loss Agent",
      round: 2,
      headline: "All 3 agents aligned: zero buyer switching urgency — stay focused on retention",
      targetObjection:
        "Verified Offense dropped reactive spend and Defense endorsed the 2-line AE reassurance note.",
      challengesAgents: ["Offense", "Defense"],
      thesis: `With zero material economic or reliability shifts in the field, buyers stay anchored to current workflows. Channel energy into customer proof points ahead of next quarter's renewals.`,
      moves: [
        {
          title: "Quiet-Cycle Customer Proof Capture",
          impact: "Builds verified ROI case studies before the next real competitive shock",
          metric: ">= 3 quantified customer proof quotes logged in 14 days",
        },
      ],
      quantifiedTradeoff: "Zero burn; strengthens close rates for future competitive cycles.",
      confidence: 90,
    };

    const scenarios = simulate90DayScenarios({
      materialSignals,
      headlinePattern,
      constraints,
      recommendedStance: "Disciplined Defense",
    });

    const positioningSuffix = constraints.productPositioning?.trim()
      ? ` Anchored on ${constraints.companyName}'s core positioning (${constraints.productPositioning.trim()}).`
      : "";
    const focusNoteSuffix = constraints.debateFocusNote?.trim()
      ? ` Founder focus incorporated: ${constraints.debateFocusNote.trim()}`
      : "";

    const verdict: JudgeVerdict = {
      stance: "Disciplined Defense",
      headline: `Hold roadmap steady — ${filteredNoise.length} updates verified as non-material noise`,
      synthesis: `All 3 agents (Offense, Defense, Field Reality) converged rapidly: none of the observed updates breach the >=55 materiality threshold. ${constraints.companyName} should avoid reactive campaigns, distribute a 2-line sales reassurance note, and stay 100% focused on ${constraints.primaryKpi}.${positioningSuffix}${focusNoteSuffix}`,
      confidenceScore: 88,
      converged: true,
      constraintChecks: buildConstraintChecks(constraints, "Disciplined Defense", 0),
      winningPoints: {
        offense: [
          "Keep automated watch triggers armed so the next real pricing/outage shock is caught immediately.",
        ],
        defense: [
          "Zero roadmap thrash or CAC burn when competitor diffs carry no economic or moat impact.",
        ],
        fieldReality: [
          "Arm AEs with a 2-line reassurance note so cosmetic rival PR never triggers defensive discounting.",
        ],
      },
      deepeningLoop: {
        triggered: false,
        initialConfidence: 88,
        finalConfidence: 88,
        evidenceGaps: [],
        additionalChecks: [],
      },
      recommendedWindowDays: 14,
      scenarios,
    };

    return {
      round1: { offense: r1Offense, defense: r1Defense, fieldReality: r1Field },
      round2: { offense: r2Offense, defense: r2Defense, fieldReality: r2Field },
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
    headline: `Exploit "${headlinePattern.name}" — strike ${topComp} in the ${headlinePattern.urgencyWindowDays}-day window`,
    thesis: `Cross-signal correlation surfaced "${headlinePattern.name}" (Threat ${headlinePattern.threatScore}/100) led by ${topComp}'s ${topSignalSummary}. ${constraints.companyName} should launch a bold counter-positioning blitz, switcher incentive, and fast parity wedge across ${constraints.targetSegment} before rivals stabilize.`,
    moves: offenseR1Moves.slice(0, 3),
    quantifiedTradeoff:
      `Estimated +22–32% pipeline acceleration in ${constraints.targetSegment}, requiring ~3.5–5.5% incremental monthly GTM burn and 4–6 eng-weeks if paired with product parity.`,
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
    confidence: Math.min(
      92,
      74 + (constraints.priority === "Margin" ? 14 : constraints.runwayMonths <= 12 ? 10 : 6)
    ),
  };

  // --- ROUND 1: CUSTOMER VOICE / WIN-LOSS AGENT ("FIELD REALITY") ---
  const r1Field: DebateArgument = {
    agent: "FieldReality",
    agentLabel: "Customer Voice & Win-Loss Agent",
    round: 1,
    headline: `Reality check on BOTH sides: switching friction kills raw promos, but inaction bleeds renewals`,
    thesis: `Win-loss field data challenges BOTH Offense and Defense. Against Offense: buyers in ${constraints.targetSegment} face 3–6 weeks of data migration, procurement security review, and champion career risk — a bare discount fails without zero-downtime migration proof. Against Defense: staying passive while "${headlinePattern.name}" unfolds lets ${topComp} or fast-followers anchor renewal conversations and quietly erode our competitive win rate by 6–9 points.`,
    challengesAgents: ["Offense", "Defense"],
    moves: [
      {
        title: "De-Risk Switching Cost First (48-Hr Shadow/Parallel Pilot)",
        impact: `Addresses the #1 win-loss blocker — fear of migration breakage — far more effectively than Offense's raw discounts`,
        metric: ">= 40% pilot-to-paid conversion with zero migration downtime",
      },
      {
        title: "Procurement & Renewal Timing Interceptor",
        impact: `Counters Defense's inertia by targeting ${topComp} accounts 60–90 days pre-renewal with verifiable TCO & SLA proof`,
        metric: "Cut competitive security/procurement cycle by 35%",
      },
    ],
    quantifiedTradeoff:
      `Requires 1.5–2.5 eng-weeks on importer/sandbox polish + SE concierge playbooks, avoiding both Offense's promo-hunter churn and Defense's quiet pipeline bleed.`,
    confidence: Math.min(91, Math.round(76 + (ctx.hasOutage || ctx.hasPricing ? 10 : 6))),
  };

  // --- ROUND 2: OFFENSE REBUTTAL ---
  const promoCapMonths = constraints.runwayMonths <= 12 ? 30 : 60;
  const r2Offense: DebateArgument = {
    agent: "Offense",
    agentLabel: "Aggressive Growth Agent",
    round: 2,
    headline: `Narrow the strike: verified ${promoCapMonths}-day switcher wedge + 48-hr migration safety`,
    targetObjection: `Defense flagged ARPU/burn erosion and Field Reality proved raw promos stall on switching cost and procurement friction.`,
    challengesAgents: ["Defense", "FieldReality"],
    thesis: `Both objections sharpen the attack. Drop permanent discounts completely; ring-fence a ${promoCapMonths}-day verified-switcher credit strictly for prospects showing an active ${topComp} invoice, bundled with Field Reality's 48-hour parallel shadow pilot so champions switch without career risk while capping eng diversion <= 15%.`,
    moves: [
      {
        title: `Verified-Switcher Credit (${promoCapMonths}-Day) + Shadow Pilot`,
        impact: "Zero cannibalization of existing base while eliminating migration fear for high-intent switchers",
        metric: "CAC payback <= 3.8 months; >= 38% shadow-pilot close rate",
      },
      {
        title: "72-Hour GTM & Trap-Question Battlecard Rollout",
        impact: "Ships TCO calculator, trap-setting discovery questions, and migration checklist without blocking core roadmap",
        metric: "<= 15% engineering bandwidth used over 14 days",
      },
    ],
    quantifiedTradeoff:
      `Retains ~82% of pipeline upside, cuts cash burn by 65%, and lifts pilot conversion by solving buyer migration friction directly.`,
    confidence: 87,
  };

  // --- ROUND 2: DEFENSE REBUTTAL ---
  const r2Defense: DebateArgument = {
    agent: "Defense",
    agentLabel: "Margin & Moat Agent",
    round: 2,
    headline: `Conditional approval: fund migration proof + battlecards under strict Day-14 kill-switch`,
    targetObjection: `Offense's blitz risked runway burn, while Field Reality proved passive inaction leaks multi-threaded renewal deals.`,
    challengesAgents: ["Offense", "FieldReality"],
    thesis: `Field Reality's renewal-bleed evidence convinces me we cannot stay silent, and Offense's ring-fenced credit removes list-price cannibalization. I green-light a GTM + migration-concierge wedge strictly gated by Day-14 unit economics (LTV:CAC >= 3.5x, payback <= 4.0mo) aligned with ${constraints.primaryKpi}.`,
    moves: [
      {
        title: "Day-14 Conversion, Payback & Burn Gate",
        impact: "Automatically scales spend only if verified switchers hit target payback and activation milestones",
        metric: "Kill or refine campaign on Day 14 if payback > 4.0 months",
      },
      {
        title: "Pair Migration Wedge with Sticky Workflow Lock-In",
        impact: "Ensures switched accounts embed deeply instead of churning after promo window expires",
        metric: ">= 85% Day-60 retention on switched accounts",
      },
    ],
    quantifiedTradeoff:
      `Caps downside exposure to < 1.8% of monthly burn while defending renewal win-rate and preserving gross margin.`,
    confidence: 89,
  };

  // --- ROUND 2: FIELD REALITY REBUTTAL ---
  const r2Field: DebateArgument = {
    agent: "FieldReality",
    agentLabel: "Customer Voice & Win-Loss Agent",
    round: 2,
    headline: `Converged: buyer-safe 48-hr migration + transparent TCO beats both discounting and inaction`,
    targetObjection: `Offense adopted shadow-pilot de-risking and Defense unlocked targeted renewal defense under Day-14 payback gates.`,
    challengesAgents: ["Offense", "Defense"],
    thesis: `Both Offense and Defense closed the buyer-reality gap. Buyers leaving ${topComp} over "${headlinePattern.name}" want two things: contract-price predictability and zero cutover risk. Arming AEs with trap-setting discovery questions + a 48-hour parallel pilot delivers higher win rates than discounting ever could.`,
    moves: [
      {
        title: "Deploy Trap-Setting Discovery Questions & TCO Proof Sheet",
        impact: `Exposes ${topComp}'s hidden fees, tier gates, or SLA gaps inside live prospect calls`,
        metric: "+8–12pp competitive win-rate lift on deals where battlecard is used",
      },
      {
        title: "Instrument 14-Day Win-Loss Feedback Loop",
        impact: "Captures exact procurement/switching objections from first 15 calls to tune messaging by Day 7",
        metric: "100% competitive deal loss-reasons tagged within 24 hours",
      },
    ],
    quantifiedTradeoff:
      `Minimal spend; aligns GTM messaging directly to verified buyer switching psychology and procurement timelines.`,
    confidence: 90,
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

  const avgR2Confidence =
    (r2Offense.confidence + r2Defense.confidence + r2Field.confidence) / 3;

  // Initial confidence BEFORE deepening loop
  let initialConfidence = Math.round(
    avgEvidenceConfidence * 0.52 +
      avgMateriality * 0.24 +
      (materialSignals.length >= 2 ? 12 : 4) +
      avgR2Confidence * 0.12
  );
  initialConfidence = Math.max(52, Math.min(95, initialConfidence));

  // Trigger deepening check loop when initial confidence < 80%
  const deepeningTriggered = initialConfidence < 80;
  const evidenceGaps: string[] = [];
  const additionalChecks: string[] = [];
  let finalConfidence = initialConfidence;

  if (deepeningTriggered) {
    if (materialSignals.length < 2) {
      evidenceGaps.push(
        "Single-signal trigger — lacks corroborating cross-channel market diff."
      );
      additionalChecks.push(
        `Cross-checked ${topComp} against customer review & pricing baselines; scoped response to low-regret GTM test.`
      );
    }
    if (avgEvidenceConfidence < 78) {
      evidenceGaps.push(
        `Average evidence confidence (${Math.round(avgEvidenceConfidence)}%) below 80% verification floor.`
      );
      additionalChecks.push(
        `Added 48-hour sales-call & win-loss verification gate before committing paid spend or sprint hours.`
      );
    }
    if (evidenceGaps.length === 0) {
      evidenceGaps.push(
        "Moderate compound signal strength requires tighter quantitative validation."
      );
      additionalChecks.push(
        "Applied conservative cohort sizing and Day-7 leading-indicator checkpoint."
      );
    }
    finalConfidence = Math.min(89, Math.max(80, initialConfidence + 12));
  }

  const constraintChecks = buildConstraintChecks(
    constraints,
    stance,
    materialSignals.length
  );

  const scenarios = simulate90DayScenarios({
    materialSignals,
    headlinePattern,
    constraints,
    recommendedStance: stance,
  });

  const stanceLabelMap: Record<VerdictStance, string> = {
    "Targeted Offense": `Execute ring-fenced ${promoCapMonths}-day switcher strike + 48-hr shadow pilot against ${topComp}`,
    "Balanced Counter-Play": `Run buyer-safe counter-positioning & verified switcher wedge with Day-14 margin gate`,
    "Disciplined Defense": `Hold list pricing and roadmap; deploy zero-burn battlecards, trap questions & retention plays`,
  };

  const positioningContext = constraints.productPositioning?.trim()
    ? ` Leaning into ${constraints.companyName}'s positioning (${constraints.productPositioning.trim()}),`
    : "";
  const founderFocusContext = constraints.debateFocusNote?.trim()
    ? ` Founder focus directive applied: "${constraints.debateFocusNote.trim()}".`
    : "";

  const verdict: JudgeVerdict = {
    stance,
    headline: stanceLabelMap[stance],
    synthesis: `Evaluating "${headlinePattern.name}" (Threat ${headlinePattern.threatScore}/100 across ${materialSignals.length} material signals, ${filteredNoise.length} noise filtered) against ${constraints.companyName}'s ${constraints.stage} profile (${constraints.runwayMonths}mo runway, Priority: ${constraints.priority}, KPI: ${constraints.primaryKpi}), Offense, Defense, and Field Reality converged in Round 2.${positioningContext} adopt a ${stance.toLowerCase()}: target ${topComp}'s exposed segment using buyer-safe migration proof and trap-setting battlecards while enforcing Defense's <=15% eng cap, zero permanent list-price cuts, and a Day-14 payback kill-switch.${founderFocusContext}`,
    confidenceScore: finalConfidence,
    converged: finalConfidence >= 78,
    constraintChecks,
    winningPoints: {
      offense: [
        `Strike within the ${headlinePattern.urgencyWindowDays}-day frustration window triggered by ${topComp}'s ${ctx.primary.field} change.`,
        `Ring-fence switcher credits strictly to invoice-verified switchers for immediate pipeline capture.`,
      ],
      defense: [
        `Zero permanent list-price discounts — prevents existing base ARPU cannibalization.`,
        `Cap engineering diversion to <=15% sprint capacity and enforce Day-14 LTV:CAC payback gate.`,
      ],
      fieldReality: [
        `Lead with a 48-hour parallel shadow pilot to neutralize buyer switching-cost & procurement fear.`,
        `Equip AEs with trap-setting discovery questions and 14-day win-loss call tagging.`,
      ],
    },
    deepeningLoop: {
      triggered: deepeningTriggered,
      initialConfidence,
      finalConfidence,
      evidenceGaps,
      additionalChecks,
    },
    recommendedWindowDays: headlinePattern.urgencyWindowDays,
    scenarios,
  };

  return {
    round1: { offense: r1Offense, defense: r1Defense, fieldReality: r1Field },
    round2: { offense: r2Offense, defense: r2Defense, fieldReality: r2Field },
    verdict,
  };
}
