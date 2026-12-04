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
    ? "bg-[#C2410C]"
    : isDefense
      ? "bg-[#111110]"
      : "bg-[#166534]";

  const roleTag = isOffense
    ? "OFFENSE"
    : isDefense
      ? "DEFENSE"
      : "FIELD REALITY";

  return (
    <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111110]">
            <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
            {roleTag} · R{arg.round}
          </span>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            Conf <strong className="text-[#111110] font-semibold">{arg.confidence}%</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] font-mono text-[#78716C]">{arg.agentLabel}</span>
          {arg.challengesAgents && arg.challengesAgents.length > 0 && (
            <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-1.5 py-0.5 font-mono text-[9.5px] text-[#57534E]">
              Challenges {arg.challengesAgents.join(" + ")}
            </span>
          )}
        </div>

        <h4 className="font-display text-[17px] font-medium text-[#111110] leading-snug">
          {arg.headline}
        </h4>

        {arg.targetObjection && (
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#78716C] mb-1">
              <ArrowRightLeft className="h-3 w-3 text-[#C2410C]" />
              Cross-Agent Rebuttal
            </div>
            <p className="text-[#111110] text-[11.5px] leading-relaxed">
              &ldquo;{arg.targetObjection}&rdquo;
            </p>
          </div>
        )}

        <p className="text-xs text-[#57534E] leading-relaxed">{arg.thesis}</p>

        <div className="space-y-2 pt-1">
          {arg.moves.map((m, idx) => (
            <div
              key={idx}
              className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-2.5"
            >
              <div className="text-xs font-medium text-[#111110]">{m.title}</div>
              <p className="text-[11px] text-[#57534E] mt-0.5">{m.impact}</p>
              <div className="mt-1.5 font-mono text-[10px] text-[#166534] font-medium">
                Target: {m.metric}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#E5E2DC]">
        <div className="font-mono text-[10px] uppercase text-[#78716C] mb-1">
          Quantified Trade-Off
        </div>
        <p className="font-mono text-[11px] text-[#111110] leading-relaxed">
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
          <h2 className="font-display text-[19px] font-medium text-[#111110]">
            3-Agent Adversarial War-Game Arena
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Offense, Defense, and Customer Field Reality across 2 structured rounds, arbitrated by the Chief-of-Staff Judge.
          </p>
        </div>

        <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveRound(1)}
            className={`rounded-[4px] px-3 py-1 font-medium transition ${
              activeRound === 1
                ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                : "text-[#57534E] hover:text-[#111110]"
            }`}
          >
            Round 1 · Opening
          </button>
          <button
            type="button"
            onClick={() => setActiveRound(2)}
            className={`rounded-[4px] px-3 py-1 font-medium transition ${
              activeRound === 2
                ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                : "text-[#57534E] hover:text-[#111110]"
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
      <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E5E2DC]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
                Chief-of-Staff Judge Synthesis
              </span>
              <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-medium text-[#C2410C]">
                {verdict.stance}
              </span>
              <span className="font-mono text-[10px] text-[#78716C]">
                {verdict.recommendedWindowDays}d window
              </span>
            </div>
            <h3 className="font-display text-[18px] font-medium text-[#111110]">
              {verdict.headline}
            </h3>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums">
            <div className="text-right">
              <div className="text-[10px] uppercase text-[#78716C]">Confidence</div>
              <div className="text-lg font-semibold text-[#166534]">
                {verdict.confidenceScore}%
              </div>
            </div>
            <div className="h-8 w-px bg-[#E5E2DC]" />
            <div className="text-right">
              <div className="text-[10px] uppercase text-[#78716C]">Consensus</div>
              <div className="text-xs font-semibold text-[#111110]">
                {verdict.converged ? "CONVERGED" : "GATED"}
              </div>
            </div>
          </div>
        </div>

        {verdict.deepeningLoop.triggered && (
          <div className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#B45309]">
              <RefreshCw className="h-3.5 w-3.5" />
              Deepening Verification Loop Fired ({verdict.deepeningLoop.initialConfidence}% →{" "}
              {verdict.deepeningLoop.finalConfidence}%)
            </div>
            <ul className="space-y-1 text-xs text-[#57534E] font-mono">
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
              className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[11px] font-medium text-[#111110]">
                  {chk.constraint}
                </span>
                {chk.status === "pass" ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#166534] font-medium">
                    <CheckCircle2 className="h-3 w-3" /> PASS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#B45309] font-medium">
                    <AlertTriangle className="h-3 w-3" /> GUARDRAIL
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#57534E] leading-relaxed">{chk.note}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#57534E] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C2410C]" />
              Adopted from Offense
            </div>
            <ul className="space-y-1 text-xs text-[#111110]">
              {verdict.winningPoints.offense.map((pt, i) => (
                <li key={i}>· {pt}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#57534E] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#111110]" />
              Enforced from Defense
            </div>
            <ul className="space-y-1 text-xs text-[#111110]">
              {verdict.winningPoints.defense.map((pt, i) => (
                <li key={i}>· {pt}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#57534E] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#166534]" />
              Validated by Field Reality
            </div>
            <ul className="space-y-1 text-xs text-[#111110]">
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
