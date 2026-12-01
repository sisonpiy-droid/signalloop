import type {
  CompanyConstraints,
  CompoundPattern,
  ScenarioProjection,
  ScoredSignal,
  VerdictStance,
} from "./types";

function round1(n: number): number {
  return Number(n.toFixed(1));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Node 6: 3-Scenario 90-Day Impact Simulator
 * Models Aggressive Counter vs Balanced Precision vs Hold & Defend
 * dynamically responding to signal intensity, compound threat, runway, stage, and priority.
 */
export function simulate90DayScenarios(params: {
  materialSignals: ScoredSignal[];
  headlinePattern: CompoundPattern;
  constraints: CompanyConstraints;
  recommendedStance: VerdictStance;
}): ScenarioProjection[] {
  const { materialSignals, headlinePattern, constraints, recommendedStance } = params;

  const hasSignals = materialSignals.length > 0;
  const threatFactor = hasSignals ? headlinePattern.threatScore / 100 : 0.15;
  const signalVolumeFactor = Math.min(1.25, 0.7 + materialSignals.length * 0.14);

  // Stage & team scaling
  const stageMultiplier =
    constraints.stage === "Growth"
      ? 1.15
      : constraints.stage === "Series A"
        ? 1.0
        : 0.85;

  const smallTeamPenalty = constraints.teamSize <= 15 ? 12 : constraints.teamSize <= 35 ? 5 : 0;

  // Runway stress dramatically increases risk of aggressive spend
  const runwayStress =
    constraints.runwayMonths <= 6
      ? 30
      : constraints.runwayMonths <= 9
        ? 22
        : constraints.runwayMonths <= 14
          ? 10
          : constraints.runwayMonths <= 20
            ? 2
            : -6;

  // Priority tilt affects modeled upside vs risk perception
  const priorityGrowthTilt =
    constraints.priority === "Growth" ? 1.08 : constraints.priority === "Margin" ? 0.92 : 1.0;

  // 1. Aggressive Counter
  const aggArr = hasSignals
    ? round1((8.5 + threatFactor * 8.2 * signalVolumeFactor) * stageMultiplier * priorityGrowthTilt)
    : 2.1;
  const aggCacDelta = round1(
    14.5 + (constraints.runwayMonths <= 10 ? 7.5 : 3.2) + (hasSignals ? threatFactor * 4.5 : 8.0)
  );
  const aggEngWeeks = round1(
    Math.max(4.0, (4.5 + materialSignals.length * 0.65) * (constraints.teamSize <= 15 ? 0.9 : 1.15))
  );
  const aggWinRate = hasSignals
    ? round1(7.2 + threatFactor * 6.4 * priorityGrowthTilt)
    : 1.4;
  const aggRisk = clamp(
    54 + runwayStress + smallTeamPenalty + (hasSignals ? 4 : 18) + (constraints.priority === "Margin" ? 8 : 0),
    38,
    96
  );
  const aggPayback = round1(4.8 + (constraints.runwayMonths <= 10 ? 1.1 : 0.4));

  // 2. Balanced Precision
  const balArr = hasSignals
    ? round1(Math.min(aggArr - 1.8, (5.8 + threatFactor * 5.6 * signalVolumeFactor) * stageMultiplier))
    : 1.4;
  const balCacDelta = round1(Math.min(aggCacDelta - 7.5, 4.2 + threatFactor * 2.8));
  const balEngWeeks = round1(
    Math.min(aggEngWeeks - 1.8, Math.max(1.5, 1.8 + Math.min(materialSignals.length, 4) * 0.35))
  );
  const balWinRate = hasSignals
    ? round1(Math.min(aggWinRate - 1.4, 5.0 + threatFactor * 4.4))
    : 0.9;
  const balRisk = clamp(
    Math.min(aggRisk - 18, 28 + Math.round(runwayStress * 0.45) + Math.round(smallTeamPenalty * 0.4)),
    18,
    68
  );
  const balPayback = round1(Math.min(aggPayback - 1.1, 3.3 + (constraints.runwayMonths <= 9 ? 0.4 : 0)));

  // 3. Hold & Defend
  const holdArr = hasSignals
    ? round1(Math.min(balArr - 2.4, Math.max(0.8, 2.6 + threatFactor * 1.4 - (constraints.priority === "Growth" ? 0.6 : 0))))
    : 0.6;
  const holdCacDelta = round1(Math.min(balCacDelta - 4.5, -2.5 - (constraints.priority === "Margin" ? 2.2 : 0.8)));
  const holdEngWeeks = round1(Math.min(balEngWeeks - 0.8, 0.5));
  const holdWinRate = hasSignals
    ? round1(Math.min(balWinRate - 2.2, 1.6 + threatFactor * 1.1))
    : 0.4;
  const holdRisk = clamp(
    Math.min(balRisk - 8, 16 + (hasSignals && headlinePattern.threatScore >= 82 ? 12 : 4) + (constraints.priority === "Growth" ? 6 : 0)),
    10,
    46
  );
  const holdPayback = round1(Math.min(balPayback - 0.5, 2.5));

  return [
    {
      id: "aggressive-counter",
      label: "Aggressive Counter",
      recommended: recommendedStance === "Targeted Offense",
      arrImpactPct: aggArr,
      cacDeltaPct: aggCacDelta,
      engWeeks: aggEngWeeks,
      winRateShiftPct: aggWinRate,
      riskScore: aggRisk,
      paybackMonths: aggPayback,
      summary:
        constraints.runwayMonths <= 9
          ? `High top-line upside (+${aggArr}% ARR) but severe burn risk (${aggRisk}/100) given ${constraints.runwayMonths}m runway.`
          : `Maximizes 90-day competitive capture (+${aggArr}% ARR, +${aggWinRate}pp win rate) via fast switcher blitz + parity sprint.`,
    },
    {
      id: "balanced-precision",
      label: "Balanced Precision",
      recommended: recommendedStance === "Balanced Counter-Play",
      arrImpactPct: balArr,
      cacDeltaPct: balCacDelta,
      engWeeks: balEngWeeks,
      winRateShiftPct: balWinRate,
      riskScore: balRisk,
      paybackMonths: balPayback,
      summary: `Captures ~75% of competitive upside (+${balArr}% ARR) with <=${balEngWeeks} eng-wks and a Day-14 margin kill-switch.`,
    },
    {
      id: "hold-and-defend",
      label: "Hold & Defend",
      recommended: recommendedStance === "Disciplined Defense",
      arrImpactPct: holdArr,
      cacDeltaPct: holdCacDelta,
      engWeeks: holdEngWeeks,
      winRateShiftPct: holdWinRate,
      riskScore: holdRisk,
      paybackMonths: holdPayback,
      summary: `Protects gross margin (${holdCacDelta}% CAC delta) and core roadmap (${holdEngWeeks} eng-wks) using zero-burn battlecards & retention plays.`,
    },
  ];
}
