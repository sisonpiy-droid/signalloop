import type {
  BattlecardEntry,
  CompanyConstraints,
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
        objection: "Prospect asks whether rival's latest announcement changes the category.",
        counter: `Clarify that recent rival updates are cosmetic marketing refreshes with zero change to pricing, SLA, or core workflow capability.`,
        proofPoint: `${constraints.companyName} maintains transparent pricing and ships core ${constraints.primaryKpi} improvements weekly.`,
        winTheme: "Substance Over Hype",
      },
    ];
  }

  return materialSignals.slice(0, 4).map((sig) => {
    switch (sig.category) {
      case "pricing":
      case "packaging":
        return {
          competitor: sig.competitor,
          objection: `"We're already on ${sig.competitor} — switching feels risky even after their ${sig.field} change."`,
          counter: `${sig.competitor} just shifted ${sig.field} (${sig.before} -> ${sig.after}). ${constraints.companyName} guarantees transparent, predictable economics with zero surprise surcharges and a 48-hour guided migration.`,
          proofPoint: `Verified diff: ${sig.deltaSummary}. Switchers preserve baseline unit economics with zero list-price surprises.`,
          winTheme: "Predictable Unit Economics",
        };
      case "outage":
      case "reviews":
        return {
          competitor: sig.competitor,
          objection: `"${sig.competitor} is the incumbent — they must be safer for mission-critical workflows."`,
          counter: `Incumbent scale doesn't guarantee reliability: ${sig.competitor} is seeing active customer pain on ${sig.field} (${sig.after}). ${constraints.companyName} delivers deterministic failover and direct founder/engineering SLA response.`,
          proofPoint: `Signal evidence: ${sig.evidenceSnippet}`,
          winTheme: "Mission-Critical Reliability",
        };
      case "hiring":
        return {
          competitor: sig.competitor,
          objection: `"${sig.competitor} told us their next-gen capability is coming next quarter."`,
          counter: `${sig.competitor} is still hiring for that capability (${sig.field}: ${sig.after}), meaning production maturity is 6–9 months away. ${constraints.companyName} solves ${constraints.targetSegment} workflows in production today.`,
          proofPoint: `Hiring diff detected: ${sig.deltaSummary}.`,
          winTheme: "Production Today vs Roadmap Slideware",
        };
      default:
        return {
          competitor: sig.competitor,
          objection: `"${sig.competitor} just launched ${sig.field} — how does ${constraints.companyName} compare?"`,
          counter: `While ${sig.competitor} updated ${sig.field} (${sig.after}), ${constraints.companyName} stays purpose-built for ${constraints.targetSegment} with faster time-to-value and tighter integration depth.`,
          proofPoint: `Tracked diff: ${sig.deltaSummary}.`,
          winTheme: "Focused ICP Depth",
        };
    }
  });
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
    return [
      {
        id: "SL-101",
        title: "Publish Internal Competitive Noise Digest to GTM Slack",
        owner: isSmallTeam ? "Founder / GTM Lead" : "PMM Lead",
        lane: "GTM",
        effort: "S",
        impact: "Medium",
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
        successMetric14d: "100% daily snapshot freshness across top 3 rival pricing/changelog URLs",
        linkedSignalId: "baseline",
      },
    ];
  }

  const tickets: ExperimentTicket[] = [
    {
      id: "SL-101",
      title: `Ship ${topSignal.competitor} Counter-Battlecard & 1-Page Comparison Matrix`,
      owner: isSmallTeam ? "Founder / Sales Lead" : "Head of PMM",
      lane: "GTM",
      effort: "S",
      impact: "High",
      successMetric14d: `Used in >= 80% of live ${topSignal.competitor} deals; +15% stage-2 conversion in 14 days`,
      linkedSignalId: topSignal.id,
    },
    {
      id: "SL-102",
      title:
        verdict.stance === "Disciplined Defense"
          ? `Launch Retention & Value-Proof Check-in for Top 25 ${constraints.companyName} Accounts`
          : `Launch Verified-Switcher Wedge (${topSignal.competitor} Migration Concierge)`,
      owner: isSmallTeam ? "Founder / Growth" : "VP Growth & RevOps",
      lane: "Pricing",
      effort: "M",
      impact: "High",
      successMetric14d:
        verdict.stance === "Disciplined Defense"
          ? "Zero logo churn in top 25 accounts; gross margin held within +/- 100 bps"
          : `>= 10 qualified ${topSignal.competitor} switcher demos with projected CAC payback <= 4.0 months`,
      linkedSignalId: topSignal.id,
    },
    {
      id: "SL-103",
      title: `Build Lightweight Proof Asset / Importer Targeting ${secondSignal.competitor}'s ${secondSignal.strategicTag}`,
      owner: isSmallTeam ? "Tech Lead (<=15% sprint)" : "Product Squad Lead",
      lane: "Product",
      effort: isSmallTeam ? "S" : "M",
      impact: "High",
      successMetric14d: `Live in <= 5 business days; >= 25% prospect activation on self-serve benchmark/import flow`,
      linkedSignalId: secondSignal.id,
    },
    {
      id: "SL-104",
      title: "Day-14 Chief-of-Staff Unit Economics & Signal Re-Evaluation Gate",
      owner: isSmallTeam ? "Co-Founders" : "Chief of Staff / Finance",
      lane: "GTM",
      effort: "S",
      impact: "Medium",
      successMetric14d: `Verify LTV:CAC >= 3.5x and ${constraints.primaryKpi} delta before scaling budget beyond Day 14`,
      linkedSignalId: topSignal.id,
    },
  ];

  return tickets;
}

function buildSlackBrief(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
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
              `- **[${s.urgency.toUpperCase()} | ${s.materialityScore}/100]** *${s.competitor}* — ${s.deltaSummary} _(${s.strategicTag}, ${s.evidenceConfidence}% conf)_`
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

  const ticketLines = tickets
    .map(
      (t) =>
        `- \`${t.id}\` **[${t.lane} / Effort ${t.effort}]** ${t.title} — *Owner:* ${t.owner} | *14d KPI:* ${t.successMetric14d}`
    )
    .join("\n");

  const deepeningNote = verdict.deepeningLoop.triggered
    ? `\n> *Deepening Verification Triggered:* Confidence rose ${verdict.deepeningLoop.initialConfidence}% -> ${verdict.deepeningLoop.finalConfidence}% after applying conservative verification gates.`
    : "";

  return [
    `### SignalLoop Executive Brief — ${constraints.companyName}`,
    `**Profile:** ${constraints.stage} | **Priority:** ${constraints.priority} (${constraints.primaryKpi}) | **Runway:** ${constraints.runwayMonths} mo | **Verdict:** \`${verdict.stance}\` (${verdict.confidenceScore}% confidence)`,
    "",
    `#### 1. Material Competitor Signals (${materialSignals.length} surfaced / ${filteredNoise.length} noise filtered)`,
    signalLines,
    "",
    `> **Filtered Noise Ignored:** ${noiseSummary}`,
    "",
    `#### 2. Multi-Agent Debate Verdict (Offense vs Defense -> Judge)`,
    `**Decision:** ${verdict.headline}`,
    verdict.synthesis + deepeningNote,
    "",
    `#### 3. 14-Day Execution Plan`,
    ticketLines,
  ].join("\n");
}

export function packageExecutionArtifacts(
  materialSignals: ScoredSignal[],
  filteredNoise: ScoredSignal[],
  verdict: JudgeVerdict,
  constraints: CompanyConstraints
): ExecutionArtifacts {
  const battlecard = buildBattlecard(materialSignals, constraints);
  const tickets = buildExperimentTickets(materialSignals, verdict, constraints);
  const slackBriefMarkdown = buildSlackBrief(
    materialSignals,
    filteredNoise,
    verdict,
    tickets,
    constraints
  );

  return {
    slackBriefMarkdown,
    battlecard,
    tickets,
  };
}
