"use client";

import { useState } from "react";
import { Check, Play, RotateCcw, Sliders, Terminal } from "lucide-react";
import { AGENT_PROMPTS, type AgentPromptSpec } from "@/lib/agent/prompts";
import { DEFAULT_ATTRIBUTION_WEIGHTS, normalizeAttributionWeights } from "@/lib/agent/filter";
import type { AttributionWeights, CustomPromptDirectives } from "@/lib/agent/types";

interface CalibrationViewProps {
  weights: AttributionWeights;
  directives: CustomPromptDirectives;
  onApplyCalibration: (
    nextWeights: AttributionWeights,
    nextDirectives: CustomPromptDirectives
  ) => void;
  isRunning: boolean;
}

const WEIGHT_PRESETS: Array<{
  label: string;
  desc: string;
  weights: AttributionWeights;
}> = [
  {
    label: "Default Balanced",
    desc: "32% Rev · 26% Moat · 22% Vel · 20% Evid",
    weights: { ...DEFAULT_ATTRIBUTION_WEIGHTS },
  },
  {
    label: "CFO / Revenue-First",
    desc: "50% Rev · 15% Moat · 20% Vel · 15% Evid",
    weights: {
      revenueImpact: 0.5,
      moatThreat: 0.15,
      executionVelocity: 0.2,
      evidenceStrength: 0.15,
    },
  },
  {
    label: "CTO / Product Moat",
    desc: "18% Rev · 48% Moat · 16% Vel · 18% Evid",
    weights: {
      revenueImpact: 0.18,
      moatThreat: 0.48,
      executionVelocity: 0.16,
      evidenceStrength: 0.18,
    },
  },
  {
    label: "High-Evidence Strict",
    desc: "25% Rev · 20% Moat · 15% Vel · 40% Evid",
    weights: {
      revenueImpact: 0.25,
      moatThreat: 0.2,
      executionVelocity: 0.15,
      evidenceStrength: 0.4,
    },
  },
];

export function CalibrationView({
  weights,
  directives,
  onApplyCalibration,
  isRunning,
}: CalibrationViewProps) {
  const [draftWeights, setDraftWeights] = useState<AttributionWeights>(weights);
  const [draftDirectives, setDraftDirectives] = useState<CustomPromptDirectives>(directives);
  const [activeAgent, setActiveAgent] = useState<AgentPromptSpec["id"]>("offense");
  const [savedFlash, setSavedFlash] = useState(false);

  const normalized = normalizeAttributionWeights(draftWeights);

  const handleApply = () => {
    setDraftWeights(normalized);
    onApplyCalibration(normalized, draftDirectives);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleReset = () => {
    setDraftWeights({ ...DEFAULT_ATTRIBUTION_WEIGHTS });
    setDraftDirectives({});
    onApplyCalibration({ ...DEFAULT_ATTRIBUTION_WEIGHTS }, {});
  };

  const factorRows: Array<{
    key: keyof AttributionWeights;
    label: string;
    description: string;
  }> = [
    {
      key: "revenueImpact",
      label: "Revenue Impact",
      description: "Pricing hikes, MDR shifts, seat minimums, and ARPU/take-rate shocks.",
    },
    {
      key: "moatThreat",
      label: "Moat Threat",
      description: "SOC 2 / SSO compliance launches, AI/ML capability hiring, and technical leapfrogs.",
    },
    {
      key: "executionVelocity",
      label: "Execution Velocity",
      description: "Immediate outage windows, review surges, and urgency of buyer switching.",
    },
    {
      key: "evidenceStrength",
      label: "Evidence Strength",
      description: "Source URL verification, quantitative numeric deltas, and rumor penalty damping.",
    },
  ];

  const promptSpec = AGENT_PROMPTS[activeAgent];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
            Calibration &amp; Prompt Inspector
          </h1>
          <p className="text-[13px] text-[#8a8f98] mt-0.5">
            Customize the 4-factor Signal-vs-Noise attribution weights enforced live on{" "}
            <code className="text-[#d0d6e0]">POST /api/analyze</code> and inspect exact agent system prompts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0f1011] px-3 py-1.5 text-xs text-[#d0d6e0] hover:bg-[#191a1b] transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3.5 py-1.5 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] disabled:opacity-50 transition"
          >
            {savedFlash ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Applied &amp; Re-Scored
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Apply Weights &amp; Re-Score
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4-Factor Weight Calibration */}
      <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#38bdf8]" />
            <div>
              <h2 className="text-sm font-medium text-[#f7f8f8]">
                4-Factor Signal Attribution Weights
              </h2>
              <p className="text-xs text-[#8a8f98]">
                Weights auto-normalize to 100% before computing composite materiality scores (signal threshold ≥ 55).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {WEIGHT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDraftWeights({ ...preset.weights })}
                className="rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1 text-[11px] text-[#d0d6e0] hover:bg-[#222428] transition"
                title={preset.desc}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {factorRows.map((row) => {
            const rawPct = Math.round(draftWeights[row.key] * 100);
            const normPct = Math.round(normalized[row.key] * 100);
            return (
              <div
                key={row.key}
                className="rounded-md border border-white/[0.06] bg-[#191a1b] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#f7f8f8]">{row.label}</span>
                  <span className="font-mono text-xs font-medium text-[#38bdf8]">
                    {normPct}% normalized
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={75}
                  value={rawPct}
                  onChange={(e) =>
                    setDraftWeights((prev) => ({
                      ...prev,
                      [row.key]: Number(e.target.value) / 100,
                    }))
                  }
                  className="w-full accent-[#0ea5e9] cursor-pointer"
                />
                <p className="text-[11px] text-[#8a8f98]">{row.description}</p>
              </div>
            );
          })}
        </div>

        {/* Live Formula Bar */}
        <div className="rounded-md border border-white/[0.06] bg-[#08090a] px-3.5 py-2.5 font-mono text-[11px] text-[#8a8f98] overflow-x-auto">
          <span className="text-[#62666d]">Materiality = </span>
          <span className="text-[#f7f8f8]">{normalized.revenueImpact.toFixed(2)}</span>·Rev +{" "}
          <span className="text-[#f7f8f8]">{normalized.moatThreat.toFixed(2)}</span>·Moat +{" "}
          <span className="text-[#f7f8f8]">{normalized.executionVelocity.toFixed(2)}</span>·Vel +{" "}
          <span className="text-[#f7f8f8]">{normalized.evidenceStrength.toFixed(2)}</span>·Evid +{" "}
          <span className="text-[#ef4444]">0.65·NoisePenalty</span>
        </div>
      </section>

      {/* Debate Prompt Inspector */}
      <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#38bdf8]" />
            <div>
              <h2 className="text-sm font-medium text-[#f7f8f8]">
                3-Agent &amp; Judge Prompt Inspector
              </h2>
              <p className="text-xs text-[#8a8f98]">
                Exact system mandates executed in Nodes 4–6, plus optional workspace-level directive overrides.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5 text-xs">
            {(["offense", "defense", "fieldReality", "judge"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveAgent(id)}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  activeAgent === id
                    ? "bg-[#222428] text-[#f7f8f8]"
                    : "text-[#8a8f98] hover:text-[#d0d6e0]"
                }`}
              >
                {id === "offense"
                  ? "Offense"
                  : id === "defense"
                    ? "Defense"
                    : id === "fieldReality"
                      ? "Field Reality"
                      : "Judge"}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[#f7f8f8]">{promptSpec.title}</div>
              <div className="text-xs text-[#8a8f98]">{promptSpec.objective}</div>
            </div>
            <span className="rounded border border-white/[0.07] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] text-[#8a8f98]">
              {promptSpec.role}
            </span>
          </div>

          <pre className="rounded-md border border-white/[0.06] bg-[#08090a] p-4 font-mono text-[11.5px] text-[#d0d6e0] whitespace-pre-wrap leading-relaxed">
            {promptSpec.systemPrompt}
          </pre>

          <div>
            <label className="block text-[11px] font-medium text-[#8a8f98] mb-1.5">
              Optional Custom Directive Appendix for {promptSpec.title} (forwarded to live LLM providers)
            </label>
            <textarea
              rows={2}
              value={draftDirectives[activeAgent] ?? ""}
              onChange={(e) =>
                setDraftDirectives((prev) => ({
                  ...prev,
                  [activeAgent]: e.target.value,
                }))
              }
              placeholder="e.g. Never recommend discounting below $49/seat; emphasize SOC 2 Type II readiness in EMEA."
              className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
