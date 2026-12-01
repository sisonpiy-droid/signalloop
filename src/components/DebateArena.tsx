"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import type { AnalysisResult, DebateArgument } from "@/lib/agent/types";

interface DebateArenaProps {
  debate: AnalysisResult["debate"];
}

function AgentCard({ arg }: { arg: DebateArgument }) {
  const isOffense = arg.agent === "Offense";
  const isDefense = arg.agent === "Defense";

  const dotColor = isOffense
    ? "bg-[#f59e0b]"
    : isDefense
      ? "bg-[#38bdf8]"
      : "bg-[#10b981]";

  const roleTag = isOffense
    ? "OFFENSE"
    : isDefense
      ? "DEFENSE"
      : "FIELD REALITY";

  return (
    <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] font-medium text-[#f7f8f8]">
            <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
            {roleTag} · R{arg.round}
          </span>
          <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
            Conf <strong className="text-[#f7f8f8] font-medium">{arg.confidence}%</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] font-mono text-[#62666d]">{arg.agentLabel}</span>
          {arg.challengesAgents && arg.challengesAgents.length > 0 && (
            <span className="rounded border border-white/[0.06] bg-[#08090a] px-1.5 py-0.5 font-mono text-[9px] text-[#8a8f98]">
              Challenges {arg.challengesAgents.join(" + ")}
            </span>
          )}
        </div>

        <h4 className="text-[13.5px] font-semibold text-[#f7f8f8] leading-snug">
          {arg.headline}
        </h4>

        {arg.targetObjection && (
          <div className="rounded border border-white/[0.06] bg-[#08090a] px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#8a8f98] mb-1">
              <ArrowRightLeft className="h-3 w-3 text-[#38bdf8]" />
              Cross-Agent Rebuttal
            </div>
            <p className="text-[#d0d6e0] text-[11.5px] leading-relaxed">
              &ldquo;{arg.targetObjection}&rdquo;
            </p>
          </div>
        )}

        <p className="text-xs text-[#d0d6e0] leading-relaxed">{arg.thesis}</p>

        <div className="space-y-2 pt-1">
          {arg.moves.map((m, idx) => (
            <div
              key={idx}
              className="rounded border border-white/[0.06] bg-[#191a1b] p-2.5"
            >
              <div className="text-xs font-medium text-[#f7f8f8]">{m.title}</div>
              <p className="text-[11px] text-[#8a8f98] mt-0.5">{m.impact}</p>
              <div className="mt-1.5 font-mono text-[10px] text-[#10b981]">
                Target: {m.metric}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-white/[0.06]">
        <div className="font-mono text-[10px] uppercase text-[#62666d] mb-1">
          Quantified Trade-Off
        </div>
        <p className="font-mono text-[11px] text-[#d0d6e0] leading-relaxed">
          {arg.quantifiedTradeoff}
        </p>
      </div>
    </div>
  );
}

export function DebateArena({ debate }: DebateArenaProps) {
  const [activeRound, setActiveRound] = useState<1 | 2>(1);
  const { round1, round2, verdict } = debate;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#f7f8f8]">
            3-Agent Adversarial War-Game Arena
          </h2>
          <p className="text-xs text-[#8a8f98]">
            Offense, Defense, and Customer Field Reality across 2 structured rounds, arbitrated by the Chief-of-Staff Judge.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-white/[0.07] bg-[#0f1011] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveRound(1)}
            className={`rounded px-3 py-1 font-medium transition ${
              activeRound === 1
                ? "bg-[#222428] text-[#f7f8f8]"
                : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            Round 1 · Opening
          </button>
          <button
            type="button"
            onClick={() => setActiveRound(2)}
            className={`rounded px-3 py-1 font-medium transition ${
              activeRound === 2
                ? "bg-[#222428] text-[#f7f8f8]"
                : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            Round 2 · Cross-Rebuttal
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AgentCard arg={activeRound === 1 ? round1.offense : round2.offense} />
        <AgentCard arg={activeRound === 1 ? round1.defense : round2.defense} />
        <AgentCard
          arg={activeRound === 1 ? round1.fieldReality : round2.fieldReality}
        />
      </div>

      {/* Chief-of-Staff Judge Synthesis */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8a8f98]">
                Chief-of-Staff Judge Synthesis
              </span>
              <span className="rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] font-medium text-[#38bdf8]">
                {verdict.stance}
              </span>
              <span className="font-mono text-[10px] text-[#62666d]">
                {verdict.recommendedWindowDays}d window
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#f7f8f8]">{verdict.headline}</h3>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums">
            <div className="text-right">
              <div className="text-[10px] uppercase text-[#62666d]">Confidence</div>
              <div className="text-lg font-semibold text-[#10b981]">
                {verdict.confidenceScore}%
              </div>
            </div>
            <div className="h-8 w-px bg-white/[0.07]" />
            <div className="text-right">
              <div className="text-[10px] uppercase text-[#62666d]">Consensus</div>
              <div className="text-xs font-medium text-[#f7f8f8]">
                {verdict.converged ? "CONVERGED" : "GATED"}
              </div>
            </div>
          </div>
        </div>

        {verdict.deepeningLoop.triggered && (
          <div className="rounded-md border border-[#f59e0b]/30 bg-[#f59e0b]/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#f59e0b]">
              <RefreshCw className="h-3.5 w-3.5" />
              Deepening Verification Loop Fired ({verdict.deepeningLoop.initialConfidence}% →{" "}
              {verdict.deepeningLoop.finalConfidence}%)
            </div>
            <ul className="space-y-1 text-xs text-[#d0d6e0] font-mono">
              {verdict.deepeningLoop.evidenceGaps.map((g, i) => (
                <li key={`gap-${i}`}>· Gap: {g}</li>
              ))}
              {verdict.deepeningLoop.additionalChecks.map((c, i) => (
                <li key={`chk-${i}`}>· Gate: {c}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {verdict.constraintChecks.map((chk, idx) => (
            <div
              key={idx}
              className="rounded-md border border-white/[0.06] bg-[#08090a] p-3"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[11px] font-medium text-[#f7f8f8]">
                  {chk.constraint}
                </span>
                {chk.status === "pass" ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#10b981]">
                    <CheckCircle2 className="h-3 w-3" /> PASS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#f59e0b]">
                    <AlertTriangle className="h-3 w-3" /> GUARDRAIL
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#8a8f98] leading-relaxed">{chk.note}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-md border border-white/[0.06] bg-[#191a1b] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#8a8f98] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
              Adopted from Offense
            </div>
            <ul className="space-y-1 text-xs text-[#d0d6e0]">
              {verdict.winningPoints.offense.map((pt, i) => (
                <li key={i}>· {pt}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-white/[0.06] bg-[#191a1b] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#8a8f98] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]" />
              Enforced from Defense
            </div>
            <ul className="space-y-1 text-xs text-[#d0d6e0]">
              {verdict.winningPoints.defense.map((pt, i) => (
                <li key={i}>· {pt}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-white/[0.06] bg-[#191a1b] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#8a8f98] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              Validated by Field Reality
            </div>
            <ul className="space-y-1 text-xs text-[#d0d6e0]">
              {verdict.winningPoints.fieldReality.map((pt, i) => (
                <li key={i}>· {pt}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
