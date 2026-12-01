"use client";

import { useState } from "react";
import {
  Flame,
  Shield,
  Scale,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowRightLeft,
} from "lucide-react";
import type { AnalysisResult, DebateArgument } from "@/lib/agent/types";

interface DebateArenaProps {
  debate: AnalysisResult["debate"];
}

function AgentCard({ arg }: { arg: DebateArgument }) {
  const isOffense = arg.agent === "Offense";
  const accentBorder = isOffense
    ? "border-amber-500/30 bg-gradient-to-b from-amber-500/[0.06] to-[#0F172A]"
    : "border-cyan-500/30 bg-gradient-to-b from-cyan-500/[0.06] to-[#0F172A]";
  const badgeStyle = isOffense
    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
    : "border-cyan-500/40 bg-cyan-500/15 text-cyan-300";

  return (
    <div className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between ${accentBorder}`}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${badgeStyle}`}>
              {isOffense ? <Flame className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
              {arg.agent.toUpperCase()} • R{arg.round}
            </span>
            <span className="text-xs text-slate-400">{arg.agentLabel}</span>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Conf: <strong className="text-slate-100">{arg.confidence}%</strong>
          </span>
        </div>

        <h4 className="text-sm font-semibold text-white leading-snug">{arg.headline}</h4>

        {arg.targetObjection && (
          <div className="rounded-lg border border-slate-700/80 bg-[#070B14] px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-rose-300 mb-1">
              <ArrowRightLeft className="h-3 w-3" />
              Rebutting Opponent&apos;s Strongest Objection
            </div>
            <p className="text-slate-300 italic">&ldquo;{arg.targetObjection}&rdquo;</p>
          </div>
        )}

        <p className="text-xs text-slate-300 leading-relaxed">{arg.thesis}</p>

        <div className="space-y-2 pt-1">
          {arg.moves.map((m, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-800 bg-[#070B14]/90 p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{m.title}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{m.impact}</p>
              <div className="mt-1.5 font-mono text-[11px] text-emerald-300">
                Metric: {m.metric}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-800/80">
        <div className="font-mono text-[10px] uppercase text-slate-400 mb-1">
          Quantified Trade-Off
        </div>
        <p className="font-mono text-[11px] text-slate-200 leading-relaxed">
          {arg.quantifiedTradeoff}
        </p>
      </div>
    </div>
  );
}

export function DebateArena({ debate }: DebateArenaProps) {
  const [activeRound, setActiveRound] = useState<1 | 2>(1);
  const { round1, round2, verdict } = debate;

  const stanceBadge =
    verdict.stance === "Targeted Offense"
      ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
      : verdict.stance === "Disciplined Defense"
        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
        : "border-cyan-500/40 bg-cyan-500/15 text-cyan-300";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Adversarial Strategy Debate Arena
          </h2>
          <p className="text-xs text-slate-400">
            2-round structured Offense vs Defense debate with quantified rebuttals and
            Chief-of-Staff convergence check.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-1">
          <button
            type="button"
            onClick={() => setActiveRound(1)}
            className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
              activeRound === 1
                ? "bg-slate-800 text-cyan-300 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Round 1: Opening Clash
          </button>
          <button
            type="button"
            onClick={() => setActiveRound(2)}
            className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
              activeRound === 2
                ? "bg-slate-800 text-cyan-300 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Round 2: Quantified Rebuttal
          </button>
        </div>
      </div>

      {/* Side-by-side Offense vs Defense */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AgentCard arg={activeRound === 1 ? round1.offense : round2.offense} />
        <AgentCard arg={activeRound === 1 ? round1.defense : round2.defense} />
      </div>

      {/* Chief-of-Staff Judge Verdict Card */}
      <div className="rounded-xl border border-violet-500/35 bg-gradient-to-br from-violet-950/25 via-[#0F172A] to-[#0F172A] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-violet-300">
                  Chief-of-Staff Judge Verdict
                </span>
                <span className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${stanceBadge}`}>
                  {verdict.stance}
                </span>
                <span className="rounded-md border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {verdict.recommendedWindowDays}-Day Action Window
                </span>
              </div>
              <h3 className="text-base font-semibold text-white mt-1">
                {verdict.headline}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Verdict Confidence
              </div>
              <div className="font-mono text-xl font-bold text-emerald-400">
                {verdict.confidenceScore}%
              </div>
            </div>
            <div className="h-10 w-px bg-slate-800" />
            <div className="text-right">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Convergence
              </div>
              <div className="font-mono text-xs font-semibold text-cyan-300">
                {verdict.converged ? "CONVERGED" : "GATED"}
              </div>
            </div>
          </div>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">{verdict.synthesis}</p>

        {/* Deepening Loop Telemetry (if triggered) */}
        {verdict.deepeningLoop.triggered && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-amber-300">
              <RefreshCw className="h-3.5 w-3.5" />
              Deepening Verification Loop Triggered (Initial Confidence{" "}
              {verdict.deepeningLoop.initialConfidence}% &lt; 80% -&gt; Final{" "}
              {verdict.deepeningLoop.finalConfidence}%)
            </div>
            <ul className="space-y-1 text-xs text-amber-100/90 font-mono">
              {verdict.deepeningLoop.evidenceGaps.map((g, i) => (
                <li key={`gap-${i}`}>• Gap: {g}</li>
              ))}
              {verdict.deepeningLoop.additionalChecks.map((c, i) => (
                <li key={`chk-${i}`}>• Mitigation: {c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Constraint Compliance Checks */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {verdict.constraintChecks.map((chk, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-800 bg-[#070B14] p-3"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[11px] font-semibold text-slate-200">
                  {chk.constraint}
                </span>
                {chk.status === "pass" ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> PASS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-400">
                    <AlertTriangle className="h-3 w-3" /> GUARDRAIL
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{chk.note}</p>
            </div>
          ))}
        </div>

        {/* Winning Points Adopted */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-3">
            <div className="font-mono text-[10px] uppercase text-amber-300 mb-1.5">
              Adopted from Offense
            </div>
            <ul className="space-y-1 text-xs text-slate-300">
              {verdict.winningPoints.offense.map((pt, i) => (
                <li key={i}>• {pt}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/[0.04] p-3">
            <div className="font-mono text-[10px] uppercase text-cyan-300 mb-1.5">
              Enforced from Defense
            </div>
            <ul className="space-y-1 text-xs text-slate-300">
              {verdict.winningPoints.defense.map((pt, i) => (
                <li key={i}>• {pt}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
