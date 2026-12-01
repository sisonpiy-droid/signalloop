import type {
  BattlecardEntry,
  CompanyConstraints,
  CompoundPattern,
  ExecutionArtifacts,
  ExperimentTicket,
  JudgeVerdict,
  ScoredSignal,
} from "./types";

function buildBattlecard(
  materialSignals: ScoredSignal[],
  constraints: CompanyConstraints
): BattlecardEntry[] {
  if (materialSignals.length === 0) {
    return [
      {
        competitor: "Market Watch",
        buyerPersona: "VP / Head of Function",
        objection: "Prospect asks whether rival's latest announcement changes the category.",
        counter: `Clarify that recent rival updates are cosmetic marketing refreshes with zero change to pricing, SLA, or core workflow capability.`,
        proofPoint: `${constraints.companyName} maintains transparent pricing and ships core ${constraints.primaryKpi} improvements weekly.`,
        winTheme: "Substance Over Hype",
        trapSettingQuestions: [
          "Did their latest update actually change your per-unit economics or SLA guarantees, or just their homepage messaging?",
          "What concrete workflow bottleneck do you need solved in the next 30 days rather than on a Q+2 roadmap slide?",
        ],
      },
    ];
  }

  return materialSignals.slice(0, 4).map((sig) => {
    switch (sig.category) {
      case "pricing":
      case "packaging":
        return {
          competitor: sig.competitor,
          buyerPersona: "Economic Buyer / Finance & Ops Lead",
          objection: `"We're already on ${sig.competitor} — switching feels risky even after their ${sig.field} change."`,
          counter: `${sig.competitor} just shifted ${sig.field} (${sig.before} -> ${sig.after}). ${constraints.companyName} guarantees transparent, predictable economics with zero surprise surcharges and a 48-hour parallel shadow migration so cutover carries zero downtime.`,
          proofPoint: `Verified diff: ${sig.deltaSummary} (Revenue Impact ${sig.attribution.revenueImpact}/100). Switchers lock baseline unit economics immediately.`,
          winTheme: "Predictable Unit Economics",
          trapSettingQuestions: [
            `Have you modeled your next 12 months of ${sig.competitor} spend under their new ${sig.field} terms (${sig.after})?`,
            `Did ${sig.competitor} guarantee in writing that core security/workflow features won't be gated into a higher tier at your next renewal?`,
            `If you could validate ${constraints.companyName} in a 48-hour shadow run with zero cutover downtime, what would stop you from locking predictable pricing today?`,
          ],
        };
      case "outage":
      case "reviews":
        return {
          competitor: sig.competitor,
          buyerPersona: "VP Engineering / Operations Owner",
          objection: `"${sig.competitor} is the incumbent — they must be safer for mission-critical workflows."`,
          counter: `Incumbent scale doesn't guarantee reliability: ${sig.competitor} is seeing active customer pain on ${sig.field} (${sig.after}). ${constraints.companyName} delivers deterministic failover and direct engineering SLA escalation.`,
          proofPoint: `Verified evidence: ${sig.evidenceSnippet} (Velocity ${sig.attribution.executionVelocity}/100).`,
          winTheme: "Mission-Critical Reliability",
          trapSettingQuestions: [
            `What was your team's incident cost during ${sig.competitor}'s recent ${sig.field} degradation?`,
            `When a P1 outage or SLA spike hits during peak hours, how fast can you reach an engineer at ${sig.competitor} with commit access?`,
            `Would running ${constraints.companyName} as a hot-standby shadow lane this week give your ops team instant failover peace of mind?`,
          ],
        };
      case "hiring":
        return {
          competitor: sig.competitor,
          buyerPersona: "Technical Champion / Head of Product",
          objection: `"${sig.competitor} told us their next-gen capability is coming next quarter."`,
          counter: `${sig.competitor} is still actively hiring for that team (${sig.field}: ${sig.after}), meaning production GA maturity is 6–9 months away. ${constraints.companyName} solves ${constraints.targetSegment} workflows in production today.`,
          proofPoint: `Hiring diff detected: ${sig.deltaSummary} (Moat Threat ${sig.attribution.moatThreat}/100).`,
          winTheme: "Production Today vs Roadmap Slideware",
          trapSettingQuestions: [
            `Can ${sig.competitor} show you three reference customers running that capability in live production today — not in private beta?`,
            `If they are still hiring the core engineering pod for ${sig.field}, how much quarter-over-quarter delay can your team absorb?`,
          ],
        };
      default:
        return {
          competitor: sig.competitor,
          buyerPersona: "Technical Champion / Platform Lead",
          objection: `"${sig.competitor} just launched ${sig.field} — how does ${constraints.companyName} compare?"`,
          counter: `While ${sig.competitor} updated ${sig.field} (${sig.after}), ${constraints.companyName} stays purpose-built for ${constraints.targetSegment} with faster time-to-value, zero enterprise tax, and tighter workflow integration.`,
          proofPoint: `Tracked diff: ${sig.deltaSummary} (Materiality ${sig.materialityScore}/100).`,
          winTheme: "Focused ICP Depth",
          trapSettingQuestions: [
            `How much configuration and migration overhead does ${sig.competitor}'s ${sig.field} require before your team sees measurable ROI?`,
            `Does ${sig.competitor}'s new release force an upgrade to a higher tier or lock-in contract to unlock full production limits?`,
          ],
        };
    }
  });
}

function calcRice(
  reach: number,
  impactScore: number,
  confidencePct: number,
  effortWeeks: number
): number {
  return Number(((reach * impactScore * (confidencePct / 100)) / Math.max(0.25, effortWeeks)).toFixed(1));
}

function buildExperimentTickets(
  materialSignals: ScoredSignal[],
  verdict: JudgeVerdict,
  constraints: CompanyConstraints
): ExperimentTicket[] {
  const topSignal = materialSignals[0];
  const secondSignal = materialSignals[1] ?? topSignal;
  const isSmallTeam = constraints.stage === "Seed" || constraints.teamSize <= 15;

  if (!topSignal) {
    const t1Reach = 30;
    const t1Rice = calcRice(t1Reach, 1.5, 90, 0.25);
    const t2Reach = 20;
    const t2Rice = calcRice(t2Reach, 1.5, 85, 0.5);
    return [
      {
        id: "SL-101",
        title: "Publish Internal Competitive Noise Digest & 2-Line AE Reassurance Note",
        owner: isSmallTeam ? "Founder / GTM Lead" : "PMM Lead",
        lane: "GTM",
        effort: "S",
        impact: "Medium",
        reach: t1Reach,
        impactScore: 1.5,
        confidencePct: 90,
        effortWeeks: 0.25,
        riceScore: t1Rice,
        priority: "P1",
        labels: ["competitive-hygiene", "sales-enablement"],
        successMetric14d: "0 defensive discounts approved on cosmetic competitor PR over 14 days",
        linkedSignalId: "baseline",
      },
      {
        id: "SL-102",
        title: "Keep Automated Diff Watchers Armed on Pricing & Status Pages",
        owner: "Growth Engineering",
        lane: "Engineering",
        effort: "S",
        impact: "Medium",
        reach: t2Reach,
        impactScore: 1.5,
        confidencePct: 85,
        effortWeeks: 0.5,
        riceScore: t2Rice,
        priority: "P2",
        labels: ["watchers", "telemetry"],
        successMetric14d: "100% daily snapshot freshness across top 3 rival pricing/changelog URLs",
        linkedSignalId: "baseline",
      },
    ];
  }

  const scaleReach =
    constraints.stage === "Growth" ? 120 : constraints.stage === "Series A" ? 75 : 40;

  const rawTickets: Omit<ExperimentTicket, "riceScore">[] = [
    {
      id: "SL-101",
      title: `Ship ${topSignal.competitor} Trap-Question Battlecard & Live TCO Comparison Sheet`,
      owner: isSmallTeam ? "Founder / Sales Lead" : "Head of PMM",
      lane: "GTM",
      effort: "S",
      impact: "High",
      reach: scaleReach,
      impactScore: 3.0,
      confidencePct: Math.min(95, Math.max(75, verdict.confidenceScore)),
      effortWeeks: 0.4,
      priority: "P0",
      labels: ["battlecard", "win-loss", topSignal.competitor.toLowerCase().replace(/\s+/g, "-")],
      successMetric14d: `Used in >= 80% of live ${topSignal.competitor} deals; +12–15% stage-2 conversion in 14 days`,
      linkedSignalId: topSignal.id,
    },
    {
      id: "SL-102",
      title:
        verdict.stance === "Disciplined Defense"
          ? `Launch Executive Value-Proof & Renewal Defense Sprint for Top 25 ${constraints.companyName} Accounts`
          : `Launch Verified-Switcher Wedge + 48-Hr Parallel Shadow Pilot vs ${topSignal.competitor}`,
      owner: isSmallTeam ? "Founder / Growth" : "VP Growth & RevOps",
      lane: "Pricing",
      effort: "M",
      impact: "High",
      reach: Math.round(scaleReach * 0.75),
      impactScore: 3.0,
      confidencePct: Math.min(92, Math.max(72, verdict.confidenceScore - 2)),
      effortWeeks: 1.0,
      priority: "P0",
      labels: ["switcher-wedge", "field-reality", "payback-gated"],
      successMetric14d:
        verdict.stance === "Disciplined Defense"
          ? "Zero logo churn in top 25 accounts; gross margin held within +/- 100 bps"
          : `>= 10 qualified ${topSignal.competitor} shadow pilots with projected CAC payback <= 4.0 months`,
      linkedSignalId: topSignal.id,
    },
    {
      id: "SL-103",
      title: `Ship Lightweight Self-Serve Importer / Benchmark Proof Targeting ${secondSignal.competitor}'s ${secondSignal.strategicTag}`,
      owner: isSmallTeam ? "Tech Lead (<=15% sprint)" : "Product Squad Lead",
      lane: "Product",
      effort: isSmallTeam ? "S" : "M",
      impact: "High",
      reach: Math.round(scaleReach * 0.6),
      impactScore: 2.5,
      confidencePct: Math.min(88, Math.max(68, secondSignal.evidenceConfidence)),
      effortWeeks: isSmallTeam ? 0.8 : 1.5,
      priority: "P1",
      labels: ["migration-safety", "product-wedge"],
      successMetric14d: `Live in <= 5 business days; >= 25% prospect activation on self-serve benchmark/import flow`,
      linkedSignalId: secondSignal.id,
    },
    {
      id: "SL-104",
      title: "Day-14 Chief-of-Staff Unit Economics, Win-Loss & Kill-Switch Audit",
      owner: isSmallTeam ? "Co-Founders" : "Chief of Staff / Finance",
      lane: "GTM",
      effort: "S",
      impact: "Medium",
      reach: Math.round(scaleReach * 0.5),
      impactScore: 2.0,
      confidencePct: 92,
      effortWeeks: 0.5,
      priority: "P1",
      labels: ["governance", "kill-switch", "unit-economics"],
      successMetric14d: `Verify LTV:CAC >= 3.5x, field win-loss objections tagged, and ${constraints.primaryKpi} delta before Day-15 scale`,
      linkedSignalId: topSignal.id,
    },
  ];

  return rawTickets
    .map((t) => ({
      ...t,
      riceScore: calcRice(t.reach, t.impactScore, t.confidencePct, t.effortWeeks),
    }))
    .sort((a, b) => b.riceScore - a.riceScore);
}

function buildSlackBrief(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  headlinePattern: CompoundPattern,
  verdict: JudgeVerdict,
  tickets: ExperimentTicket[],
  constraints: CompanyConstraints
): string {
  const signalLines =
    materialSignals.length > 0
      ? materialSignals
          .slice(0, 4)
          .map(
            (s) =>
              `- **[${s.urgency.toUpperCase()} | ${s.materialityScore}/100]** *${s.competitor}* — ${s.deltaSummary} _(${s.attribution.dominantDriver}, ${s.evidenceConfidence}% conf)_`
          )
          .join("\n")
      : "- No material strategic shifts detected above threshold (55/100).";

  const noiseSummary =
    filteredNoise.length > 0
      ? filteredNoise
          .slice(0, 3)
          .map((n) => `${n.competitor}: ${n.field} (${n.materialityScore}/100)`)
          .join(" | ")
      : "None";

  const recScenario =
    verdict.scenarios.find((s) => s.recommended) ?? verdict.scenarios[1];

  const ticketLines = tickets
    .map(
      (t) =>
        `- \`${t.id}\` **[RICE ${t.riceScore} | ${t.lane} / ${t.effort}]** ${t.title} — *Owner:* ${t.owner} | *14d KPI:* ${t.successMetric14d}`
    )
    .join("\n");

  const deepeningNote = verdict.deepeningLoop.triggered
    ? `\n> *Deepening Verification Triggered:* Confidence rose ${verdict.deepeningLoop.initialConfidence}% -> ${verdict.deepeningLoop.finalConfidence}% after applying conservative verification gates.`
    : "";

  return [
    `### SignalLoop V2 Executive Brief — ${constraints.companyName}`,
    `**Profile:** ${constraints.stage} | **Priority:** ${constraints.priority} (${constraints.primaryKpi}) | **Runway:** ${constraints.runwayMonths} mo | **Verdict:** \`${verdict.stance}\` (${verdict.confidenceScore}% conf)`,
    `**Compound Pattern:** \`${headlinePattern.name}\` (Threat **${headlinePattern.threatScore}/100** | Window: ${headlinePattern.urgencyWindowDays}d)`,
    "",
    `#### 1. Material Competitor Signals (${materialSignals.length} surfaced / ${filteredNoise.length} noise filtered)`,
    signalLines,
    "",
    `> **Filtered Noise Ignored:** ${noiseSummary}`,
    "",
    `#### 2. 3-Agent War-Game Verdict (Offense vs Defense vs Field Reality -> Judge)`,
    `**Decision:** ${verdict.headline}`,
    verdict.synthesis + deepeningNote,
    "",
    `**Recommended 90-Day Scenario (${recScenario.label}):** +${recScenario.arrImpactPct}% ARR | ${recScenario.cacDeltaPct > 0 ? "+" : ""}${recScenario.cacDeltaPct}% CAC | +${recScenario.winRateShiftPct}pp Win-Rate | ${recScenario.engWeeks} Eng-Wks | Risk ${recScenario.riskScore}/100`,
    "",
    `#### 3. RICE-Prioritized 14-Day Execution Backlog`,
    ticketLines,
  ].join("\n");
}

function buildBoardMemo(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  patterns: CompoundPattern[],
  headlinePattern: CompoundPattern,
  verdict: JudgeVerdict,
  tickets: ExperimentTicket[],
  constraints: CompanyConstraints
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const scenarioRows = verdict.scenarios
    .map(
      (s) =>
        `| ${s.recommended ? `**${s.label} (Recommended)**` : s.label} | +${s.arrImpactPct}% | ${s.cacDeltaPct > 0 ? "+" : ""}${s.cacDeltaPct}% | +${s.winRateShiftPct}pp | ${s.engWeeks} wks | ${s.paybackMonths} mo | ${s.riskScore}/100 |`
    )
    .join("\n");

  const patternBullets = patterns
    .map(
      (p) =>
        `- **${p.name}** (Threat ${p.threatScore}/100, ${p.channelsCorrelated.join(" + ") || "baseline"}): ${p.strategicImplication}`
    )
    .join("\n");

  const guardrailBullets = verdict.constraintChecks
    .map(
      (c) => `- **[${c.status.toUpperCase()}] ${c.constraint}:** ${c.note}`
    )
    .join("\n");

  const topTickets = tickets
    .slice(0, 4)
    .map(
      (t, i) =>
        `${i + 1}. **${t.id} (RICE ${t.riceScore}) — ${t.title}** (${t.owner}, ${t.effortWeeks} eng/gtm-wks) — *Target:* ${t.successMetric14d}`
    )
    .join("\n");

  return [
    `# Board Competitive Intelligence Memo — ${constraints.companyName}`,
    "",
    `**Date:** ${dateStr} | **Stage:** ${constraints.stage} (${constraints.teamSize} FTE) | **Runway:** ${constraints.runwayMonths} months | **Priority KPI:** ${constraints.priority} (${constraints.primaryKpi})`,
    `**Recommended Strategic Stance:** ${verdict.stance} (**${verdict.confidenceScore}% Confidence**, ${verdict.converged ? "3-Agent Converged" : "Gated"})`,
    "",
    `---`,
    "",
    `## 1. Executive Decision`,
    `> **${verdict.headline}**`,
    "",
    verdict.synthesis,
    "",
    `## 2. Correlated Competitive Threat Landscape`,
    `SignalLoop ingested **${materialSignals.length + filteredNoise.length}** market diffs, surfaced **${materialSignals.length}** material economic/moat shifts, and filtered **${filteredNoise.length}** cosmetic PR distractions. Cross-channel correlation flagged **${headlinePattern.name}** (Threat **${headlinePattern.threatScore}/100**):`,
    "",
    patternBullets,
    "",
    `## 3. 3-Agent War-Game Consensus`,
    `- **Aggressive Growth (Offense):** ${verdict.winningPoints.offense.join(" ")}`,
    `- **Margin & Moat (Defense):** ${verdict.winningPoints.defense.join(" ")}`,
    `- **Customer Voice (Field Reality):** ${verdict.winningPoints.fieldReality.join(" ")}`,
    "",
    `## 4. 90-Day Financial & Operational Scenario Simulation`,
    "",
    `| Scenario | 90d ARR Impact | CAC Delta | Win-Rate Shift | Eng Cost | Payback | Risk Score |`,
    `| :--- | :---: | :---: | :---: | :---: | :---: | :---: |`,
    scenarioRows,
    "",
    `## 5. Capital & Runway Guardrails`,
    guardrailBullets,
    "",
    `## 6. 14-Day Operating Commitments (RICE-Ranked)`,
    topTickets,
    "",
    `---`,
    `*Prepared automatically by SignalLoop V2 Multi-Agent War-Gaming Engine. Next Day-14 kill-switch review scheduled in ${verdict.recommendedWindowDays} days.*`,
  ].join("\n");
}

export function packageExecutionArtifacts(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  verdict: JudgeVerdict,
  constraints: CompanyConstraints,
  patterns: CompoundPattern[] = [],
  headlinePattern?: CompoundPattern
): ExecutionArtifacts {
  const effectiveHeadline: CompoundPattern =
    headlinePattern ??
    patterns[0] ?? {
      id: "pat-default",
      name: "Competitive Signal Synthesis",
      archetype: "isolated-move",
      threatScore: materialSignals[0]?.materialityScore ?? 15,
      urgencyWindowDays: verdict.recommendedWindowDays,
      supportingSignalIds: materialSignals.map((s) => s.id),
      channelsCorrelated: Array.from(new Set(materialSignals.map((s) => s.category))),
      competitorsInvolved: Array.from(new Set(materialSignals.map((s) => s.competitor))),
      strategicImplication: verdict.headline,
      counterOpportunity: verdict.synthesis,
    };

  const battlecard = buildBattlecard(materialSignals, constraints);
  const tickets = buildExperimentTickets(materialSignals, verdict, constraints);
  const slackBriefMarkdown = buildSlackBrief(
    materialSignals,
    filteredNoise,
    effectiveHeadline,
    verdict,
    tickets,
    constraints
  );
  const boardMemoMarkdown = buildBoardMemo(
    materialSignals,
    filteredNoise,
    patterns.length > 0 ? patterns : [effectiveHeadline],
    effectiveHeadline,
    verdict,
    tickets,
    constraints
  );

  const projectKey = constraints.companyName
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 4)
    .toUpperCase() || "SLOP";

  const jiraLinearExport = {
    schema: "signalloop-backlog-v2" as const,
    projectKey,
    generatedAt: new Date().toISOString(),
    issues: tickets.map((t) => ({
      key: t.id,
      summary: t.title,
      assigneeRole: t.owner,
      priority: t.priority,
      labels: t.labels,
      riceScore: t.riceScore,
      effortWeeks: t.effortWeeks,
      acceptanceCriteria: t.successMetric14d,
      linkedSignalId: t.linkedSignalId,
    })),
  };

  return {
    slackBriefMarkdown,
    battlecard,
    tickets,
    boardMemoMarkdown,
    jiraLinearExport,
  };
}
