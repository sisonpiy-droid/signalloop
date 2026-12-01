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

  const positioningLine = constraints.productPositioning?.trim()
    ? `**Positioning & Moat:** ${constraints.productPositioning.trim()}`
    : null;
  const focusNoteLine = constraints.debateFocusNote?.trim()
    ? `**Founder Focus Directive:** ${constraints.debateFocusNote.trim()}`
    : null;

  return [
    `### SignalLoop Executive Brief — ${constraints.companyName}`,
    `**Profile:** ${constraints.stage} | **Priority:** ${constraints.priority} (${constraints.primaryKpi}) | **Runway:** ${constraints.runwayMonths} mo | **Verdict:** \`${verdict.stance}\` (${verdict.confidenceScore}% conf)`,
    `**Compound Pattern:** \`${headlinePattern.name}\` (Threat **${headlinePattern.threatScore}/100** | Window: ${headlinePattern.urgencyWindowDays}d)`,
    ...(positioningLine ? [positioningLine] : []),
    ...(focusNoteLine ? [focusNoteLine] : []),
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

  const positioningSection = constraints.productPositioning?.trim()
    ? [`**Company Positioning & Moat:** ${constraints.productPositioning.trim()}`]
    : [];
  const focusSection = constraints.debateFocusNote?.trim()
    ? [`**Founder Debate Focus Directive:** ${constraints.debateFocusNote.trim()}`]
    : [];

  return [
    `# Board Competitive Intelligence Memo — ${constraints.companyName}`,
    "",
    `**Date:** ${dateStr} | **Stage:** ${constraints.stage} (${constraints.teamSize} FTE) | **Runway:** ${constraints.runwayMonths} months | **Priority KPI:** ${constraints.priority} (${constraints.primaryKpi})`,
    `**Recommended Strategic Stance:** ${verdict.stance} (**${verdict.confidenceScore}% Confidence**, ${verdict.converged ? "3-Agent Converged" : "Gated"})`,
    ...positioningSection,
    ...focusSection,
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
    `*Prepared automatically by SignalLoop V3 Competitive Intelligence & Strategic War-Gaming Engine. Next Day-14 kill-switch review scheduled in ${verdict.recommendedWindowDays} days.*`,
  ].join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSlackBlockKitPayload(params: {
  companyName: string;
  constraints: CompanyConstraints;
  headlinePattern: CompoundPattern;
  verdict: JudgeVerdict;
  materialSignals: ScoredSignal[];
  filteredNoiseCount: number;
  tickets: ExperimentTicket[];
}): Record<string, unknown> {
  const {
    companyName,
    constraints,
    headlinePattern,
    verdict,
    materialSignals,
    filteredNoiseCount,
    tickets,
  } = params;

  const recScenario =
    verdict.scenarios.find((s) => s.recommended) ?? verdict.scenarios[1];

  const topSignalsText =
    materialSignals.length > 0
      ? materialSignals
          .slice(0, 3)
          .map(
            (s) =>
              `• *${s.competitor}* (${s.category.toUpperCase()} • ${s.materialityScore}/100): ${s.deltaSummary}`
          )
          .join("\n")
      : "• Zero material shifts above 55/100 threshold.";

  const topTicketsText = tickets
    .slice(0, 3)
    .map((t) => `• \`${t.id}\` [RICE ${t.riceScore}] ${t.title} _(${t.owner})_`)
    .join("\n");

  return {
    text: `SignalLoop Brief — ${companyName}: ${verdict.stance} (${verdict.confidenceScore}% conf) — ${headlinePattern.name}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `SignalLoop Brief — ${companyName}`,
          emoji: false,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `*Stance:* ${verdict.stance} (${verdict.confidenceScore}% conf)  |  *Stage:* ${constraints.stage} (${constraints.runwayMonths}m runway)  |  *Threat:* ${headlinePattern.threatScore}/100`,
          },
        ],
      },
      { type: "divider" },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Executive Decision*\n${verdict.headline}\n\n${verdict.synthesis}`,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Compound Pattern*\n${headlinePattern.name} (${headlinePattern.urgencyWindowDays}d window)`,
          },
          {
            type: "mrkdwn",
            text: `*Recommended 90d Scenario (${recScenario.label})*\n+${recScenario.arrImpactPct}% ARR • ${recScenario.cacDeltaPct > 0 ? "+" : ""}${recScenario.cacDeltaPct}% CAC • ${recScenario.engWeeks}w eng`,
          },
        ],
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Material Signals (${materialSignals.length} surfaced / ${filteredNoiseCount} noise blocked)*\n${topSignalsText}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*14-Day RICE Priorities*\n${topTicketsText}`,
        },
      },
    ],
  };
}

export function buildBoardDeckHtml(params: {
  materialSignals: ScoredSignal[];
  filteredNoise: ScoredSignal[];
  patterns: CompoundPattern[];
  headlinePattern: CompoundPattern;
  verdict: JudgeVerdict;
  tickets: ExperimentTicket[];
  battlecard: BattlecardEntry[];
  constraints: CompanyConstraints;
}): string {
  const {
    materialSignals,
    filteredNoise,
    patterns,
    headlinePattern,
    verdict,
    tickets,
    battlecard,
    constraints,
  } = params;

  const dateStr = new Date().toISOString().slice(0, 10);

  const scenarioRowsHtml = verdict.scenarios
    .map(
      (s) => `
      <tr class="${s.recommended ? "rec-row" : ""}">
        <td><strong>${escapeHtml(s.label)}</strong>${s.recommended ? ' <span class="badge-rec">RECOMMENDED</span>' : ""}</td>
        <td class="mono">+${s.arrImpactPct}%</td>
        <td class="mono">${s.cacDeltaPct > 0 ? "+" : ""}${s.cacDeltaPct}%</td>
        <td class="mono">+${s.winRateShiftPct}pp</td>
        <td class="mono">${s.engWeeks} wks</td>
        <td class="mono">${s.paybackMonths} mo</td>
        <td class="mono">${s.riskScore}/100</td>
      </tr>`
    )
    .join("");

  const patternsHtml = (patterns.length > 0 ? patterns : [headlinePattern])
    .map(
      (p) => `
      <div class="card">
        <div class="card-head">
          <span class="card-title">${escapeHtml(p.name)}</span>
          <span class="mono pill-threat">Threat ${p.threatScore}/100 • ${p.urgencyWindowDays}d Window</span>
        </div>
        <p class="body-sm">${escapeHtml(p.strategicImplication)}</p>
        <p class="counter-note"><strong>Counter Opportunity:</strong> ${escapeHtml(p.counterOpportunity)}</p>
      </div>`
    )
    .join("");

  const signalsHtml =
    materialSignals.length > 0
      ? materialSignals
          .slice(0, 6)
          .map(
            (s) => `
          <tr>
            <td><strong>${escapeHtml(s.competitor)}</strong><br/><span class="muted">${escapeHtml(s.category.toUpperCase())}</span></td>
            <td>${escapeHtml(s.field)}<br/><span class="muted">${escapeHtml(s.deltaSummary)}</span></td>
            <td class="mono">${s.materialityScore}/100</td>
            <td class="mono">${s.attribution.revenueImpact} / ${s.attribution.moatThreat} / ${s.attribution.executionVelocity} / ${s.attribution.evidenceStrength}</td>
            <td>${escapeHtml(s.attribution.dominantDriver)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="5" class="muted">No material shifts exceeded the 55/100 materiality threshold.</td></tr>`;

  const riceRowsHtml = tickets
    .map(
      (t) => `
      <tr>
        <td class="mono"><strong>${escapeHtml(t.id)}</strong></td>
        <td><strong>${escapeHtml(t.title)}</strong><br/><span class="muted">${escapeHtml(t.successMetric14d)}</span></td>
        <td>${escapeHtml(t.owner)}</td>
        <td class="mono">${escapeHtml(t.priority)} / ${escapeHtml(t.lane)}</td>
        <td class="mono">${t.effortWeeks}w</td>
        <td class="mono"><strong>${t.riceScore}</strong></td>
      </tr>`
    )
    .join("");

  const guardrailsHtml = verdict.constraintChecks
    .map(
      (c) => `
      <div class="guardrail">
        <div class="card-head">
          <strong>${escapeHtml(c.constraint)}</strong>
          <span class="mono ${c.status === "pass" ? "tag-pass" : "tag-warn"}">${c.status === "pass" ? "PASS" : "GUARDRAIL"}</span>
        </div>
        <p class="body-sm">${escapeHtml(c.note)}</p>
      </div>`
    )
    .join("");

  const battlecardHtml = battlecard
    .slice(0, 3)
    .map(
      (b) => `
      <div class="card">
        <div class="card-head">
          <span class="card-title">vs ${escapeHtml(b.competitor)} — ${escapeHtml(b.winTheme)}</span>
          <span class="muted">${escapeHtml(b.buyerPersona)}</span>
        </div>
        <p class="body-sm"><strong>Objection:</strong> ${escapeHtml(b.objection)}</p>
        <p class="body-sm"><strong>Counter:</strong> ${escapeHtml(b.counter)}</p>
        <p class="body-sm"><strong>Trap Question:</strong> &ldquo;${escapeHtml(b.trapSettingQuestions[0] ?? "")}&rdquo;</p>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Board Strategy Brief — ${escapeHtml(constraints.companyName)} (${dateStr})</title>
  <style>
    :root {
      --ink: #0f172a;
      --slate: #334155;
      --muted: #64748b;
      --border: #e2e8f0;
      --surface: #f8fafc;
      --accent: #0ea5e9;
      --dark-bar: #08090a;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: var(--ink);
      background: #f1f5f9;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .sheet {
      max-width: 960px;
      margin: 28px auto;
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .topbar {
      background: var(--dark-bar);
      color: #f7f8f8;
      padding: 28px 36px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
    }
    .brand {
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #38bdf8;
      font-weight: 600;
    }
    .topbar h1 {
      margin: 6px 0 4px;
      font-size: 24px;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .topbar .meta {
      font-size: 12px;
      color: #8a8f98;
    }
    .print-btn {
      background: #0ea5e9;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .content { padding: 30px 36px; }
    .verdict-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent);
      border-radius: 8px;
      padding: 18px 20px;
      margin-bottom: 24px;
    }
    .verdict-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 8px;
      font-size: 12px;
      font-weight: 600;
    }
    .stance-pill {
      background: #e0f2fe;
      color: #0369a1;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .section { margin-bottom: 26px; page-break-inside: avoid; }
    .section h2 {
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--slate);
      border-bottom: 1px solid var(--border);
      padding-bottom: 6px;
      margin: 0 0 12px;
    }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .card, .guardrail {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
      background: #ffffff;
      margin-bottom: 10px;
    }
    .card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    .card-title { font-weight: 600; font-size: 13px; }
    .body-sm { font-size: 12.5px; color: var(--slate); margin: 4px 0; }
    .counter-note { font-size: 12px; color: #0369a1; margin: 6px 0 0; }
    .muted { color: var(--muted); font-size: 11.5px; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .pill-threat { font-size: 11px; background: #fee2e2; color: #b91c1c; padding: 2px 7px; border-radius: 4px; font-weight: 600; }
    .tag-pass { font-size: 10.5px; color: #047857; background: #d1fae5; padding: 2px 6px; border-radius: 4px; font-weight: 600; }
    .tag-warn { font-size: 10.5px; color: #b45309; background: #fef3c7; padding: 2px 6px; border-radius: 4px; font-weight: 600; }
    .badge-rec { font-size: 10px; background: #0ea5e9; color: #ffffff; padding: 2px 6px; border-radius: 4px; margin-left: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: var(--surface); color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; padding: 8px 10px; border-bottom: 1px solid var(--border); }
    td { padding: 9px 10px; border-bottom: 1px solid var(--border); vertical-align: top; }
    .rec-row { background: #f0f9ff; }
    ul { margin: 6px 0 0; padding-left: 16px; font-size: 12px; color: var(--slate); }
    li { margin-bottom: 4px; }
    .footer {
      background: var(--surface);
      border-top: 1px solid var(--border);
      padding: 14px 36px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--muted);
    }
    @media print {
      body { background: #ffffff; }
      .sheet { margin: 0; border: none; border-radius: 0; box-shadow: none; max-width: 100%; }
      .print-btn { display: none; }
      .topbar { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .rec-row, .verdict-box, .stance-pill, .badge-rec { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="topbar">
      <div>
        <div class="brand">SignalLoop V3 • Executive Board Strategy Brief</div>
        <h1>${escapeHtml(constraints.companyName)} — Competitive War-Game Verdict</h1>
        <div class="meta">
          Date: ${dateStr} • Stage: ${escapeHtml(constraints.stage)} (${constraints.teamSize} FTE) • Runway: ${constraints.runwayMonths} mo • Priority: ${escapeHtml(constraints.priority)} (${escapeHtml(constraints.primaryKpi)})
        </div>
      </div>
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>

    <div class="content">
      <div class="verdict-box">
        <div class="verdict-meta">
          <span class="stance-pill">${escapeHtml(verdict.stance)}</span>
          <span class="mono">Confidence: ${verdict.confidenceScore}% (${verdict.converged ? "3-Agent Converged" : "Gated"})</span>
          <span class="mono">Action Window: ${verdict.recommendedWindowDays} Days</span>
          <span class="mono">Signals: ${materialSignals.length} Material / ${filteredNoise.length} Noise Filtered</span>
        </div>
        <h3 style="margin: 4px 0 6px; font-size: 16px;">${escapeHtml(verdict.headline)}</h3>
        <p class="body-sm" style="margin: 0;">${escapeHtml(verdict.synthesis)}</p>
        ${
          constraints.productPositioning?.trim() || constraints.debateFocusNote?.trim()
            ? `<div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--border); font-size: 12px; color: var(--slate);">
          ${
            constraints.productPositioning?.trim()
              ? `<div><strong>Positioning &amp; Moat:</strong> ${escapeHtml(constraints.productPositioning.trim())}</div>`
              : ""
          }
          ${
            constraints.debateFocusNote?.trim()
              ? `<div style="margin-top: 4px;"><strong>Founder Focus Directive:</strong> ${escapeHtml(constraints.debateFocusNote.trim())}</div>`
              : ""
          }
        </div>`
            : ""
        }
      </div>

      <div class="section">
        <h2>1. Correlated Compound Threats</h2>
        ${patternsHtml}
      </div>

      <div class="section">
        <h2>2. 3-Agent War-Game Synthesis (Offense / Defense / Field Reality)</h2>
        <div class="grid-3">
          <div class="card">
            <div class="card-title">Adopted from Offense</div>
            <ul>${verdict.winningPoints.offense.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
          </div>
          <div class="card">
            <div class="card-title">Enforced from Defense</div>
            <ul>${verdict.winningPoints.defense.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
          </div>
          <div class="card">
            <div class="card-title">Validated by Field Reality</div>
            <ul>${verdict.winningPoints.fieldReality.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
          </div>
        </div>
        <div class="grid-3" style="margin-top: 8px;">${guardrailsHtml}</div>
      </div>

      <div class="section">
        <h2>3. 90-Day Financial &amp; Operational Scenario Table</h2>
        <table>
          <thead>
            <tr>
              <th>Scenario</th>
              <th>90d ARR</th>
              <th>CAC Delta</th>
              <th>Win-Rate</th>
              <th>Eng Cost</th>
              <th>Payback</th>
              <th>Risk</th>
            </tr>
          </thead>
          <tbody>${scenarioRowsHtml}</tbody>
        </table>
      </div>

      <div class="section">
        <h2>4. RICE-Prioritized 14-Day Operating Roadmap</h2>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Initiative &amp; 14-Day Success Metric</th>
              <th>Owner</th>
              <th>Priority</th>
              <th>Effort</th>
              <th>RICE</th>
            </tr>
          </thead>
          <tbody>${riceRowsHtml}</tbody>
        </table>
      </div>

      <div class="section">
        <h2>5. Material Signal Audit (4-Factor Attribution: Rev / Moat / Vel / Evid)</h2>
        <table>
          <thead>
            <tr>
              <th>Competitor</th>
              <th>Detected Shift</th>
              <th>Score</th>
              <th>R / M / V / E</th>
              <th>Dominant Driver</th>
            </tr>
          </thead>
          <tbody>${signalsHtml}</tbody>
        </table>
      </div>

      <div class="section">
        <h2>6. Field Enablement Battlecard Highlights</h2>
        ${battlecardHtml}
      </div>
    </div>

    <div class="footer">
      <span>Generated by SignalLoop V3 Competitive Intelligence Platform</span>
      <span class="mono">Next Day-14 Kill-Switch Audit: +${verdict.recommendedWindowDays} days</span>
    </div>
  </div>
</body>
</html>`;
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

  const boardDeckHtml = buildBoardDeckHtml({
    materialSignals,
    filteredNoise,
    patterns: patterns.length > 0 ? patterns : [effectiveHeadline],
    headlinePattern: effectiveHeadline,
    verdict,
    tickets,
    battlecard,
    constraints,
  });

  const slackBlockKit = buildSlackBlockKitPayload({
    companyName: constraints.companyName,
    constraints,
    headlinePattern: effectiveHeadline,
    verdict,
    materialSignals,
    filteredNoiseCount: filteredNoise.length,
    tickets,
  });

  const projectKey = constraints.companyName
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 4)
    .toUpperCase() || "SLOP";

  const jiraLinearExport = {
    schema: "signalloop-backlog-v3" as const,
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
    slackBlockKit,
    battlecard,
    tickets,
    boardMemoMarkdown,
    boardDeckHtml,
    jiraLinearExport,
  };
}
