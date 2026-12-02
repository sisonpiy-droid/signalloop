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
    clamped >= 84 ? "#FBBF24" : clamped >= 75 ? "#38BDF8" : "#FB7185";

  return (
    <div className="flex flex-col items-center justify-center shrink-0 rounded-xl border border-[#1E2B4D] bg-[#080E20]/80 px-5 py-3.5">
      <div className="relative h-[92px] w-[92px] flex items-center justify-center">
        <svg className="h-[92px] w-[92px] -rotate-90" viewBox="0 0 92 92">
          <defs>
            <linearGradient id="sl-conf-ring" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="rgba(30,43,77,0.85)"
            strokeWidth="6"
          />
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke={clamped >= 84 ? "url(#sl-conf-ring)" : strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            ref={counterRef}
            className="font-mono text-xl font-bold text-[#FBBF24] leading-none tabular-nums"
          >
            {clamped}%
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#7C8DB5] mt-1">
            Judge Conf.
          </span>
        </div>
      </div>
      {deepeningTriggered ? (
        <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[10px] text-[#FBBF24]">
          <RefreshCw className="h-2.5 w-2.5" />
          Loop {initialConfidence}%→{score}%
        </span>
      ) : (
        <span className="mt-2 font-mono text-[10px] text-[#38BDF8]">
          3-Agent Converged
        </span>
      )}
    </div>
  );
}

function ScenarioCard({ scenario }: { scenario: ScenarioProjection }) {
  const riskDot =
    scenario.riskScore >= 65
      ? "bg-[#FB7185]"
      : scenario.riskScore >= 40
        ? "bg-[#F59E0B]"
        : "bg-[#34D399]";

  const riskBar =
    scenario.riskScore >= 65
      ? "bg-[#FB7185]"
      : scenario.riskScore >= 40
        ? "bg-[#F59E0B]"
        : "bg-[#34D399]";

  return (
    <div
      className={`sl-scenario-card rounded-xl border p-4 transition-all ${
        scenario.recommended
          ? "border-[#F59E0B]/55 bg-gradient-to-b from-[#161D38]/95 to-[#0C1226]/95 shadow-[0_0_28px_-12px_rgba(245,158,11,0.5)]"
          : "border-[#1E2B4D] bg-[#080E20]/85 hover:border-[#2A3B66] hover:bg-[#101833]/80"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="font-display text-[13.5px] font-semibold text-[#F8FAFC]">
          {scenario.label}
        </span>
        {scenario.recommended ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FBBF24]">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Recommended
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[#7C8DB5]">90d Model</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
        <div className="rounded-lg border border-[#1E2B4D]/80 bg-[#0C1226] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#7C8DB5]">ARR Impact</div>
          <div className="text-[13.5px] font-semibold text-[#34D399]">
            +{scenario.arrImpactPct}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2B4D]/80 bg-[#0C1226] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#7C8DB5]">Win-Rate</div>
          <div className="text-[13.5px] font-semibold text-[#F8FAFC]">
            +{scenario.winRateShiftPct}pp
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2B4D]/80 bg-[#0C1226] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#7C8DB5]">CAC Delta</div>
          <div
            className={`text-xs font-medium ${
              scenario.cacDeltaPct > 10
                ? "text-[#FB7185]"
                : scenario.cacDeltaPct > 0
                  ? "text-[#FBBF24]"
                  : "text-[#34D399]"
            }`}
          >
            {scenario.cacDeltaPct > 0 ? "+" : ""}
            {scenario.cacDeltaPct}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2B4D]/80 bg-[#0C1226] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#7C8DB5]">Eng Effort</div>
          <div className="text-xs font-medium text-[#CBD5E1]">
            {scenario.engWeeks} wks
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-[#7C8DB5]">
            <span className={`h-1.5 w-1.5 rounded-full ${riskDot}`} />
            Risk · Payback {scenario.paybackMonths}m
          </span>
          <span className="font-medium text-[#CBD5E1] tabular-nums">
            {scenario.riskScore}/100
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#1E2B4D] overflow-hidden">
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

  // GSAP KPI numeric counter roll-ups & scenario stagger
  useEffect(() => {
    const prev = prevMetricsRef.current;
    const ctx = gsap.context(() => {
      animateNumericCounter(confCounterRef.current, prev.conf, verdict.confidenceScore, {
        duration: 0.65,
        suffix: "%",
      });
      animateNumericCounter(threatCounterRef.current, prev.threat, headlinePattern.threatScore, {
        duration: 0.65,
        suffix: "/100",
      });
      animateNumericCounter(arrCounterRef.current, prev.arr, projectedArrLift, {
        duration: 0.65,
        decimals: Number.isInteger(projectedArrLift) ? 0 : 1,
        prefix: "+",
        suffix: "%",
      });

      if (!prefersReducedMotion() && prev.conf === 0) {
        gsap.fromTo(
          ".sl-scenario-card",
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.48,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform,opacity",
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
      ? "border-[#FB7185]/45 bg-[#FB7185]/12 text-[#FB7185]"
      : headlinePattern.threatScore >= 55
        ? "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]"
        : "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]";

  const stanceStyles =
    verdict.stance === "Targeted Offense"
      ? "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]"
      : verdict.stance === "Disciplined Defense"
        ? "border-[#34D399]/45 bg-[#34D399]/12 text-[#34D399]"
        : "border-[#38BDF8]/45 bg-[#38BDF8]/12 text-[#38BDF8]";

  return (
    <section
      ref={heroRef}
      className="relative rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md overflow-hidden shadow-[0_18px_50px_-24px_rgba(245,158,11,0.28)]"
    >
      {/* Top ambient gold-cyan accent hairline */}
      <div
        className={`h-[2px] w-full ${
          isUpdating
            ? "bg-gradient-to-r from-[#38BDF8] via-[#FBBF24] to-[#A78BFA] animate-pulse"
            : "bg-gradient-to-r from-[#F59E0B] via-[#FBBF24]/70 to-[#38BDF8]/60"
        }`}
      />

      {/* Top Metadata Ticker Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-[#1E2B4D]/85 bg-[#080E20]/75">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-display font-semibold text-[#F8FAFC]">
            <Flame className="h-3.5 w-3.5 text-[#FB7185]" />
            {headlinePattern.name}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums ${threatBadgeColor}`}
          >
            Threat{" "}
            <span ref={threatCounterRef}>{headlinePattern.threatScore}/100</span>
          </span>
          {headlinePattern.channelsCorrelated.length > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[10.5px] text-[#7C8DB5]">
              · {headlinePattern.channelsCorrelated.join(" + ")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-[#7C8DB5] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 text-[#34D399]">
            <TrendingUp className="h-3 w-3" />
            90d ARR{" "}
            <strong ref={arrCounterRef} className="font-semibold">
              +{projectedArrLift}%
            </strong>
          </span>
          <span>
            <strong className="text-[#38BDF8] font-semibold">{telemetry.materialCount}</strong> signals
          </span>
          <span className="text-[#53648E]">/</span>
          <span>
            <strong className="text-[#CBD5E1] font-medium">{telemetry.noiseCount}</strong> blocked
          </span>
          <span className="hidden sm:inline text-[#53648E]">·</span>
          <span className="hidden sm:inline">{result.latencyMs}ms</span>
        </div>
      </div>

      {/* Executive Verdict + Confidence Gauge */}
      <div className="px-5 py-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${stanceStyles}`}
            >
              <Crown className="h-3 w-3" />
              {verdict.stance}
            </span>
            <span className="rounded-md border border-[#1E2B4D] bg-[#080E20] px-2.5 py-0.5 font-mono text-[11px] text-[#CBD5E1]">
              {constraints.companyName} · {constraints.stage} · {constraints.runwayMonths}m runway
            </span>
            <span className="rounded-md border border-[#1E2B4D] bg-[#080E20] px-2.5 py-0.5 font-mono text-[11px] text-[#7C8DB5]">
              {verdict.recommendedWindowDays}d execution window
            </span>
          </div>

          <h1 className="font-display text-[20px] sm:text-[23px] font-bold tracking-[-0.02em] text-[#F8FAFC] leading-snug">
            {verdict.headline}
          </h1>

          <p className="text-[13.5px] text-[#CBD5E1] leading-relaxed">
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
      <div className="px-5 pb-5 pt-4 border-t border-[#1E2B4D]/85 bg-[#080E20]/45 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#FBBF24]">
            90-Day Boardroom Scenario Simulation
          </span>
          <span className="font-mono text-[10px] text-[#7C8DB5]">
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
