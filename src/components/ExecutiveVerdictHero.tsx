"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Layers,
  RefreshCw,
  Shield,
  Sparkles,
  TrendingUp,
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
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 84 ? "#34d399" : clamped >= 75 ? "#22d3ee" : "#fbbf24";

  return (
    <div className="flex flex-col items-center justify-center shrink-0">
      <div className="relative h-24 w-24 flex items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="7"
          />
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-bold text-white leading-none">
            {clamped}%
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400 mt-1">
            Confidence
          </span>
        </div>
      </div>
      {deepeningTriggered ? (
        <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
          <RefreshCw className="h-2.5 w-2.5" />
          Loop {initialConfidence}%-&gt;{score}%
        </span>
      ) : (
        <span className="mt-1 font-mono text-[10px] text-emerald-400">
          3-Agent Converged
        </span>
      )}
    </div>
  );
}

function ScenarioCard({ scenario }: { scenario: ScenarioProjection }) {
  const riskColor =
    scenario.riskScore >= 65
      ? "bg-rose-500"
      : scenario.riskScore >= 40
        ? "bg-amber-400"
        : "bg-emerald-400";
  const riskText =
    scenario.riskScore >= 65
      ? "text-rose-300"
      : scenario.riskScore >= 40
        ? "text-amber-300"
        : "text-emerald-300";

  return (
    <div
      className={`rounded-xl border p-3.5 transition-all duration-300 ${
        scenario.recommended
          ? "border-cyan-400/70 bg-cyan-500/[0.08] shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-400/30"
          : "border-slate-800/90 bg-[#070B14]/90 hover:border-slate-700"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-white">{scenario.label}</span>
        {scenario.recommended ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-400/15 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-cyan-200">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Recommended
          </span>
        ) : (
          <span className="font-mono text-[10px] text-slate-500">90d Sim</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
        <div className="rounded-lg border border-slate-800/80 bg-[#0F172A]/80 px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-slate-400">ARR Impact</div>
          <div className="text-sm font-bold text-emerald-300">
            +{scenario.arrImpactPct}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0F172A]/80 px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-slate-400">Win-Rate</div>
          <div className="text-sm font-bold text-cyan-300">
            +{scenario.winRateShiftPct}pp
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0F172A]/80 px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-slate-400">CAC Delta</div>
          <div
            className={`text-xs font-semibold ${
              scenario.cacDeltaPct > 10
                ? "text-rose-300"
                : scenario.cacDeltaPct > 0
                  ? "text-amber-300"
                  : "text-emerald-300"
            }`}
          >
            {scenario.cacDeltaPct > 0 ? "+" : ""}
            {scenario.cacDeltaPct}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0F172A]/80 px-2.5 py-1.5">
          <div className="text-[9px] uppercase text-slate-400">Eng Effort</div>
          <div className="text-xs font-semibold text-slate-200">
            {scenario.engWeeks} wks
          </div>
        </div>
      </div>

      <div className="mt-2.5 space-y-1">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="text-slate-400">
            Risk Score • Payback {scenario.paybackMonths}m
          </span>
          <span className={`font-semibold ${riskText}`}>{scenario.riskScore}/100</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${riskColor}`}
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

  const stanceMeta =
    verdict.stance === "Targeted Offense"
      ? {
          badge: "border-amber-500/45 bg-amber-500/15 text-amber-300",
          glow: "from-amber-500/[0.09] via-[#0F172A] to-[#0F172A]",
          Icon: Flame,
        }
      : verdict.stance === "Disciplined Defense"
        ? {
            badge: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
            glow: "from-emerald-500/[0.09] via-[#0F172A] to-[#0F172A]",
            Icon: Shield,
          }
        : {
            badge: "border-cyan-500/45 bg-cyan-500/15 text-cyan-300",
            glow: "from-cyan-500/[0.09] via-[#0F172A] to-[#0F172A]",
            Icon: TrendingUp,
          };

  const StanceIcon = stanceMeta.Icon;

  const threatBadge =
    headlinePattern.threatScore >= 80
      ? "border-rose-500/45 bg-rose-500/15 text-rose-300"
      : headlinePattern.threatScore >= 55
        ? "border-amber-500/45 bg-amber-500/15 text-amber-300"
        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";

  return (
    <section
      className={`relative rounded-2xl border border-slate-800 bg-gradient-to-br ${stanceMeta.glow} p-5 sm:p-6 shadow-2xl overflow-hidden transition-all`}
    >
      {isUpdating && (
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-pulse" />
      )}

      {/* Top Metadata & Detected Compound Pattern Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${threatBadge}`}
          >
            <AlertTriangle className="h-3 w-3" />
            {headlinePattern.name}
            <span className="opacity-80">• Threat {headlinePattern.threatScore}/100</span>
          </span>
          {headlinePattern.channelsCorrelated.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/90 bg-[#070B14] px-2.5 py-1 font-mono text-[10px] text-slate-300">
              <Layers className="h-3 w-3 text-cyan-400" />
              {headlinePattern.channelsCorrelated.join(" + ")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
          <span>
            <strong className="text-cyan-300">{telemetry.materialCount}</strong> signals /{" "}
            <strong className="text-rose-300">{telemetry.noiseCount}</strong> noise blocked
          </span>
          <span>•</span>
          <span>{result.latencyMs}ms</span>
        </div>
      </div>

      {/* Main Executive Verdict + Radial Confidence Gauge */}
      <div className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2.5 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wide ${stanceMeta.badge}`}
            >
              <StanceIcon className="h-3.5 w-3.5" />
              {verdict.stance}
            </span>
            <span className="rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-slate-300">
              {constraints.companyName} • {constraints.stage} • {constraints.runwayMonths}m Runway
            </span>
            <span className="rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-violet-300 inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              {verdict.recommendedWindowDays}-Day Action Window
            </span>
          </div>

          <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
            {verdict.headline}
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {verdict.synthesis}
          </p>
        </div>

        <ConfidenceGauge
          score={verdict.confidenceScore}
          deepeningTriggered={verdict.deepeningLoop.triggered}
          initialConfidence={verdict.deepeningLoop.initialConfidence}
        />
      </div>

      {/* 3-Column 90-Day Scenario Comparison Strip */}
      <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            90-Day Strategic Scenario Simulation (Live What-If Responsive)
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            Drag Runway or flip Priority below to watch verdict &amp; projections shift live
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
