"use client";

import { useEffect, useRef } from "react";
import {
  CheckCircle2,
  Crown,
  Flame,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { animateNumericCounter, gsap, prefersReducedMotion } from "@/lib/gsap";
import type { AnalysisResult, ScenarioProjection } from "@/lib/agent/types";

interface ExecutiveVerdictHeroProps {
  result: AnalysisResult;
  isUpdating: boolean;
}

function ConfidenceGauge({
  score,
  deepeningTriggered,
  initialConfidence,
  counterRef,
}: {
  score: number;
  deepeningTriggered: boolean;
  initialConfidence: number;
  counterRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 84 ? "#166534" : clamped >= 75 ? "#C2410C" : "#B91C1C";

  return (
    <div className="flex flex-col items-center justify-center shrink-0 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-5 py-3.5">
      <div className="relative h-[88px] w-[88px] flex items-center justify-center">
        <svg className="h-[88px] w-[88px] -rotate-90" viewBox="0 0 92 92">
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="#E5E2DC"
            strokeWidth="5"
          />
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            ref={counterRef}
            className="font-mono text-[19px] font-semibold text-[#111110] leading-none tabular-nums"
          >
            {clamped}%
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-[#78716C] mt-1">
            Judge Conf.
          </span>
        </div>
      </div>
      {deepeningTriggered ? (
        <span className="mt-2 inline-flex items-center gap-1 rounded-[4px] border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] text-[#B45309]">
          <RefreshCw className="h-2.5 w-2.5" />
          Loop {initialConfidence}%→{score}%
        </span>
      ) : (
        <span className="mt-2 font-mono text-[10px] text-[#57534E]">
          3-Agent Converged
        </span>
      )}
    </div>
  );
}

function ScenarioCard({ scenario }: { scenario: ScenarioProjection }) {
  const riskDot =
    scenario.riskScore >= 65
      ? "bg-[#B91C1C]"
      : scenario.riskScore >= 40
        ? "bg-[#B45309]"
        : "bg-[#166534]";

  const riskBar =
    scenario.riskScore >= 65
      ? "bg-[#B91C1C]"
      : scenario.riskScore >= 40
        ? "bg-[#B45309]"
        : "bg-[#166534]";

  return (
    <div
      className={`sl-scenario-card rounded-[6px] border p-4 transition-colors ${
        scenario.recommended
          ? "border-[#C2410C] bg-[#FFFFFF]"
          : "border-[#E5E2DC] bg-[#FFFFFF] hover:border-[#111110]"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[13.5px] font-semibold text-[#111110]">
          {scenario.label}
        </span>
        {scenario.recommended ? (
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#C2410C]">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Recommended
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[#78716C]">90d Model</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
        <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#78716C]">ARR Impact</div>
          <div className="text-[13.5px] font-semibold text-[#166534]">
            +{scenario.arrImpactPct}%
          </div>
        </div>
        <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#78716C]">Win-Rate</div>
          <div className="text-[13.5px] font-semibold text-[#111110]">
            +{scenario.winRateShiftPct}pp
          </div>
        </div>
        <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#78716C]">CAC Delta</div>
          <div
            className={`text-xs font-medium ${
              scenario.cacDeltaPct > 10
                ? "text-[#B91C1C]"
                : scenario.cacDeltaPct > 0
                  ? "text-[#B45309]"
                  : "text-[#166534]"
            }`}
          >
            {scenario.cacDeltaPct > 0 ? "+" : ""}
            {scenario.cacDeltaPct}%
          </div>
        </div>
        <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#78716C]">Eng Effort</div>
          <div className="text-xs font-medium text-[#111110]">
            {scenario.engWeeks} wks
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-[#57534E]">
            <span className={`h-1.5 w-1.5 rounded-full ${riskDot}`} />
            Risk · Payback {scenario.paybackMonths}m
          </span>
          <span className="font-medium text-[#111110] tabular-nums">
            {scenario.riskScore}/100
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#E5E2DC] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${riskBar}`}
            style={{ width: `${scenario.riskScore}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function ExecutiveVerdictHero({
  result,
  isUpdating,
}: ExecutiveVerdictHeroProps) {
  const { headlinePattern, debate, constraints, telemetry } = result;
  const { verdict } = debate;

  const heroRef = useRef<HTMLElement | null>(null);
  const confCounterRef = useRef<HTMLSpanElement | null>(null);
  const threatCounterRef = useRef<HTMLSpanElement | null>(null);
  const arrCounterRef = useRef<HTMLSpanElement | null>(null);
  const prevMetricsRef = useRef({
    conf: 0,
    threat: 0,
    arr: 0,
  });

  const recommendedScenario =
    verdict.scenarios.find((s) => s.recommended) ?? verdict.scenarios[1] ?? verdict.scenarios[0];
  const projectedArrLift = recommendedScenario?.arrImpactPct ?? 0;

  useEffect(() => {
    const prev = prevMetricsRef.current;
    const ctx = gsap.context(() => {
      animateNumericCounter(confCounterRef.current, prev.conf, verdict.confidenceScore, {
        duration: 0.5,
        suffix: "%",
      });
      animateNumericCounter(threatCounterRef.current, prev.threat, headlinePattern.threatScore, {
        duration: 0.5,
        suffix: "/100",
      });
      animateNumericCounter(arrCounterRef.current, prev.arr, projectedArrLift, {
        duration: 0.5,
        decimals: Number.isInteger(projectedArrLift) ? 0 : 1,
        prefix: "+",
        suffix: "%",
      });

      if (!prefersReducedMotion() && prev.conf === 0) {
        gsap.fromTo(
          ".sl-scenario-card",
          { y: 6 },
          {
            y: 0,
            duration: 0.35,
            stagger: 0.05,
            ease: "power2.out",
            clearProps: "transform",
          }
        );
      }
    }, heroRef);

    prevMetricsRef.current = {
      conf: verdict.confidenceScore,
      threat: headlinePattern.threatScore,
      arr: projectedArrLift,
    };

    return () => ctx.revert();
  }, [verdict.confidenceScore, headlinePattern.threatScore, projectedArrLift]);

  const threatBadgeColor =
    headlinePattern.threatScore >= 80
      ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
      : headlinePattern.threatScore >= 55
        ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
        : "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]";

  const stanceStyles =
    verdict.stance === "Targeted Offense"
      ? "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]"
      : verdict.stance === "Disciplined Defense"
        ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
        : "border-[#E5E2DC] bg-[#F3F2EE] text-[#111110]";

  return (
    <section
      ref={heroRef}
      className="relative rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
    >
      {/* Top 2px editorial hairline accent (solid Vermilion) */}
      <div
        className={`h-[2px] w-full ${
          isUpdating ? "bg-[#C2410C] animate-pulse" : "bg-[#C2410C]"
        }`}
      />

      {/* Top Metadata Ticker Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-[#E5E2DC] bg-[#F3F2EE]">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#111110]">
            <Flame className="h-3.5 w-3.5 text-[#C2410C]" />
            {headlinePattern.name}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums ${threatBadgeColor}`}
          >
            Threat{" "}
            <span ref={threatCounterRef}>{headlinePattern.threatScore}/100</span>
          </span>
          {headlinePattern.channelsCorrelated.length > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[10.5px] text-[#78716C]">
              · {headlinePattern.channelsCorrelated.join(" + ")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-[#57534E] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[#166534]">
            <TrendingUp className="h-3 w-3" />
            90d ARR{" "}
            <strong ref={arrCounterRef} className="font-semibold">
              +{projectedArrLift}%
            </strong>
          </span>
          <span>
            <strong className="text-[#111110] font-semibold">{telemetry.materialCount}</strong> signals
          </span>
          <span className="text-[#E5E2DC]">/</span>
          <span>
            <strong className="text-[#57534E] font-medium">{telemetry.noiseCount}</strong> blocked
          </span>
          <span className="hidden sm:inline text-[#E5E2DC]">·</span>
          <span className="hidden sm:inline text-[#78716C]">{result.latencyMs}ms</span>
        </div>
      </div>

      {/* Executive Verdict + Confidence Gauge */}
      <div className="px-5 py-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${stanceStyles}`}
            >
              <Crown className="h-3 w-3" />
              {verdict.stance}
            </span>
            <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-0.5 font-mono text-[11px] text-[#57534E]">
              {constraints.companyName} · {constraints.stage} · {constraints.runwayMonths}m runway
            </span>
            <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-0.5 font-mono text-[11px] text-[#78716C]">
              {verdict.recommendedWindowDays}d execution window
            </span>
          </div>

          <h1 className="font-display text-[22px] sm:text-[26px] font-medium tracking-[-0.02em] text-[#111110] leading-[1.18]">
            {verdict.headline}
          </h1>

          <p className="text-[13.5px] text-[#57534E] leading-relaxed">
            {verdict.synthesis}
          </p>
        </div>

        <ConfidenceGauge
          score={verdict.confidenceScore}
          deepeningTriggered={verdict.deepeningLoop.triggered}
          initialConfidence={verdict.deepeningLoop.initialConfidence}
          counterRef={confCounterRef}
        />
      </div>

      {/* 3-Scenario 90-Day Comparison */}
      <div className="px-5 pb-5 pt-4 border-t border-[#E5E2DC] bg-[#FAFAF7] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
            90-Day Boardroom Scenario Simulation
          </span>
          <span className="font-mono text-[10px] text-[#78716C]">
            Adjust Stage, Priority, or Runway below to re-simulate live
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {verdict.scenarios.map((sc) => (
            <ScenarioCard key={sc.id} scenario={sc} />
          ))}
        </div>
      </div>
    </section>
  );
}
