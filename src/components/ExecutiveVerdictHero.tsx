"use client";

import {
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import type { AnalysisResult, ScenarioProjection } from "@/lib/agent/types";

interface ExecutiveVerdictHeroProps {
  result: AnalysisResult;
  isUpdating: boolean;
}

function ConfidenceGauge({
  score,
  deepeningTriggered,
  initialConfidence,
}: {
  score: number;
  deepeningTriggered: boolean;
  initialConfidence: number;
}) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 84 ? "#10b981" : clamped >= 75 ? "#38bdf8" : "#f59e0b";

  return (
    <div className="flex flex-col items-center justify-center shrink-0">
      <div className="relative h-22 w-22 flex items-center justify-center">
        <svg className="h-[84px] w-[84px] -rotate-90" viewBox="0 0 84 84">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="5"
          />
          <circle
            cx="42"
            cy="42"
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
          <span className="font-mono text-lg font-semibold text-[#f7f8f8] leading-none tabular-nums">
            {clamped}%
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#62666d] mt-1">
            Conf.
          </span>
        </div>
      </div>
      {deepeningTriggered ? (
        <span className="mt-1.5 inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] text-[#f59e0b]">
          <RefreshCw className="h-2.5 w-2.5" />
          Loop {initialConfidence}%→{score}%
        </span>
      ) : (
        <span className="mt-1.5 font-mono text-[10px] text-[#8a8f98]">
          3-Agent Converged
        </span>
      )}
    </div>
  );
}

function ScenarioCard({ scenario }: { scenario: ScenarioProjection }) {
  const riskDot =
    scenario.riskScore >= 65
      ? "bg-[#ef4444]"
      : scenario.riskScore >= 40
        ? "bg-[#f59e0b]"
        : "bg-[#10b981]";

  const riskBar =
    scenario.riskScore >= 65
      ? "bg-[#ef4444]"
      : scenario.riskScore >= 40
        ? "bg-[#f59e0b]"
        : "bg-[#10b981]";

  return (
    <div
      className={`rounded-lg border p-3.5 transition-all ${
        scenario.recommended
          ? "border-[#0ea5e9]/45 bg-[#191a1b]"
          : "border-white/[0.07] bg-[#08090a] hover:bg-[#191a1b]/50"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[13px] font-medium text-[#f7f8f8]">{scenario.label}</span>
        {scenario.recommended ? (
          <span className="inline-flex items-center gap-1 rounded border border-[#0ea5e9]/35 bg-[#0ea5e9]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#38bdf8]">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Recommended
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[#62666d]">90d Model</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
        <div className="rounded border border-white/[0.05] bg-[#0f1011] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#62666d]">ARR Impact</div>
          <div className="text-[13px] font-semibold text-[#10b981]">
            +{scenario.arrImpactPct}%
          </div>
        </div>
        <div className="rounded border border-white/[0.05] bg-[#0f1011] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#62666d]">Win-Rate</div>
          <div className="text-[13px] font-semibold text-[#f7f8f8]">
            +{scenario.winRateShiftPct}pp
          </div>
        </div>
        <div className="rounded border border-white/[0.05] bg-[#0f1011] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#62666d]">CAC Delta</div>
          <div
            className={`text-xs font-medium ${
              scenario.cacDeltaPct > 10
                ? "text-[#ef4444]"
                : scenario.cacDeltaPct > 0
                  ? "text-[#f59e0b]"
                  : "text-[#10b981]"
            }`}
          >
            {scenario.cacDeltaPct > 0 ? "+" : ""}
            {scenario.cacDeltaPct}%
          </div>
        </div>
        <div className="rounded border border-white/[0.05] bg-[#0f1011] px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-[#62666d]">Eng Effort</div>
          <div className="text-xs font-medium text-[#d0d6e0]">
            {scenario.engWeeks} wks
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-[#8a8f98]">
            <span className={`h-1.5 w-1.5 rounded-full ${riskDot}`} />
            Risk · Payback {scenario.paybackMonths}m
          </span>
          <span className="font-medium text-[#d0d6e0] tabular-nums">
            {scenario.riskScore}/100
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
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

  const threatDot =
    headlinePattern.threatScore >= 80
      ? "bg-[#ef4444]"
      : headlinePattern.threatScore >= 55
        ? "bg-[#f59e0b]"
        : "bg-[#10b981]";

  const stanceDot =
    verdict.stance === "Targeted Offense"
      ? "bg-[#f59e0b]"
      : verdict.stance === "Disciplined Defense"
        ? "bg-[#10b981]"
        : "bg-[#38bdf8]";

  return (
    <section className="relative rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
      {isUpdating && (
        <div className="absolute inset-x-0 top-0 h-[2px] bg-[#0ea5e9] animate-pulse" />
      )}

      {/* Top Metadata Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-white/[0.06] bg-[#08090a]/40">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#f7f8f8]">
            <span className={`h-2 w-2 rounded-full ${threatDot}`} />
            {headlinePattern.name}
          </span>
          <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
            Threat {headlinePattern.threatScore}/100
          </span>
          {headlinePattern.channelsCorrelated.length > 0 && (
            <>
              <span className="text-[#62666d]">·</span>
              <span className="font-mono text-[11px] text-[#8a8f98]">
                {headlinePattern.channelsCorrelated.join(" + ")}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#8a8f98] tabular-nums">
          <span>
            <strong className="text-[#f7f8f8] font-medium">{telemetry.materialCount}</strong> signals
          </span>
          <span className="text-[#62666d]">/</span>
          <span>
            <strong className="text-[#8a8f98] font-medium">{telemetry.noiseCount}</strong> noise blocked
          </span>
          <span className="text-[#62666d]">·</span>
          <span>{result.latencyMs}ms</span>
        </div>
      </div>

      {/* Executive Verdict + Confidence Gauge */}
      <div className="px-5 py-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded border border-white/[0.08] bg-[#191a1b] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#f7f8f8]">
              <span className={`h-1.5 w-1.5 rounded-full ${stanceDot}`} />
              {verdict.stance}
            </span>
            <span className="rounded border border-white/[0.06] bg-[#08090a] px-2 py-0.5 font-mono text-[11px] text-[#8a8f98]">
              {constraints.companyName} · {constraints.stage} · {constraints.runwayMonths}m runway
            </span>
            <span className="rounded border border-white/[0.06] bg-[#08090a] px-2 py-0.5 font-mono text-[11px] text-[#8a8f98]">
              {verdict.recommendedWindowDays}d execution window
            </span>
          </div>

          <h1 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-[#f7f8f8] leading-snug">
            {verdict.headline}
          </h1>

          <p className="text-[13px] text-[#d0d6e0] leading-relaxed">
            {verdict.synthesis}
          </p>
        </div>

        <ConfidenceGauge
          score={verdict.confidenceScore}
          deepeningTriggered={verdict.deepeningLoop.triggered}
          initialConfidence={verdict.deepeningLoop.initialConfidence}
        />
      </div>

      {/* 3-Scenario 90-Day Comparison */}
      <div className="px-5 pb-5 pt-4 border-t border-white/[0.06] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#8a8f98]">
            90-Day Scenario Simulation
          </span>
          <span className="font-mono text-[10px] text-[#62666d]">
            Adjust Stage, Priority, or Runway below to re-simulate live
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {verdict.scenarios.map((sc) => (
            <ScenarioCard key={sc.id} scenario={sc} />
          ))}
        </div>
      </div>
    </section>
  );
}
