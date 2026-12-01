"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import evalData from "@/data/eval-results.json";

export function EvalsPanel() {
  const [filter, setFilter] = useState<"all" | "signal" | "noise">("all");
  const { summary, ablationStudy, attributionDistribution, signalCases, debateCases } =
    evalData;

  const visibleCases = signalCases.filter((c) =>
    filter === "all" ? true : c.expected === filter
  );

  const ablationMetrics: Array<{
    key: string;
    label: string;
    getValue: (row: (typeof ablationStudy)[number]) => number;
  }> = [
    { key: "f1", label: "Signal F1", getValue: (r) => r.signalF1 },
    {
      key: "noise",
      label: "Noise Reject",
      getValue: (r) => Number((100 - r.falsePositiveNoiseRate).toFixed(1)),
    },
    { key: "pattern", label: "Patterns", getValue: (r) => r.patternDetectionRate },
    { key: "field", label: "Field Reality", getValue: (r) => r.fieldRealityRate },
    { key: "constraints", label: "Constraints", getValue: (r) => r.constraintAlignmentRate },
  ];

  const variantColors = ["#62666d", "#f59e0b", "#0ea5e9"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
            Research &amp; Evaluation Suite
          </h1>
          <p className="text-[13px] text-[#8a8f98] mt-0.5">
            Reproducible 3-variant ablation executed by{" "}
            <code className="text-[#d0d6e0]">npm run eval</code> across 24 labeled competitive
            diffs and 8 end-to-end strategic war-game scenarios.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#8a8f98] tabular-nums">
          <span className="rounded border border-white/[0.07] bg-[#0f1011] px-2.5 py-1">
            TP {summary.signalVsNoise.truePositives} · TN {summary.signalVsNoise.trueNegatives} · FP{" "}
            {summary.signalVsNoise.falsePositives} · FN {summary.signalVsNoise.falseNegatives}
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          {
            label: "Signal F1 (24 cases)",
            value: `${summary.signalVsNoise.f1}%`,
            sub: `P ${summary.signalVsNoise.precision}% / R ${summary.signalVsNoise.recall}%`,
            dot: "bg-[#10b981]",
          },
          {
            label: "FP Noise Rate",
            value: `${summary.signalVsNoise.falsePositiveNoiseRate}%`,
            sub: "vs 100% naive keyword diff",
            dot: "bg-[#10b981]",
          },
          {
            label: "Pattern & Field Reality",
            value: `${summary.debateEngine.fieldRealityIntegrationRate}%`,
            sub: `Patterns ${summary.debateEngine.patternCorrelationRate}% · Monotonic ${summary.debateEngine.scenarioMonotonicityRate}%`,
            dot: "bg-[#38bdf8]",
          },
          {
            label: "Constraint Alignment",
            value: `${summary.debateEngine.constraintComplianceRate}%`,
            sub: `Deepening Acc. ${summary.debateEngine.deepeningAccuracyRate}%`,
            dot: "bg-[#38bdf8]",
          },
          {
            label: "Mean Pipeline Latency",
            value: `${summary.debateEngine.avgLatencyMs}ms`,
            sub: `p95 ${summary.debateEngine.p95LatencyMs}ms (7 nodes)`,
            dot: "bg-[#8a8f98]",
          },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 space-y-2"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[#8a8f98]">
              <span className={`h-1.5 w-1.5 rounded-full ${k.dot}`} />
              {k.label}
            </div>
            <div className="font-mono text-2xl font-semibold text-[#f7f8f8] tabular-nums">
              {k.value}
            </div>
            <div className="font-mono text-[10px] text-[#62666d]">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row: SVG Ablation Performance Chart + 4-Factor Attribution Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* SVG Grouped Bar Ablation Chart */}
        <div className="lg:col-span-7 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f7f8f8]">
                Ablation Performance Comparison (%)
              </h2>
              <p className="text-xs text-[#8a8f98]">
                Measured lift from adding 4-Factor Attribution, Pattern Correlator, Field Reality &amp; Deepening
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#8a8f98]">
              {ablationStudy.map((v, idx) => (
                <span key={v.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ backgroundColor: variantColors[idx] }}
                  />
                  {v.id === "naive-keyword-diff"
                    ? "Naive Diff"
                    : v.id === "two-agent-no-deepening"
                      ? "2-Agent"
                      : "SignalLoop V3"}
                </span>
              ))}
            </div>
          </div>

          <svg
            viewBox="0 0 600 230"
            className="w-full h-auto block font-mono"
            role="img"
            aria-label="Ablation Study Performance Comparison Chart"
          >
            {/* Horizontal gridlines */}
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = 190 - (tick / 100) * 160;
              return (
                <g key={tick}>
                  <line
                    x1="36"
                    y1={y}
                    x2="588"
                    y2={y}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                  />
                  <text
                    x="30"
                    y={y + 3}
                    fill="#62666d"
                    fontSize="9"
                    textAnchor="end"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {ablationMetrics.map((metric, mIdx) => {
              const groupX = 56 + mIdx * 106;
              return (
                <g key={metric.key}>
                  {ablationStudy.map((variant, vIdx) => {
                    const val = metric.getValue(variant);
                    const barH = Math.max(2, (val / 100) * 160);
                    const x = groupX + vIdx * 24;
                    const y = 190 - barH;
                    return (
                      <g key={variant.id}>
                        <rect
                          x={x}
                          y={y}
                          width="18"
                          height={barH}
                          rx="2"
                          fill={variantColors[vIdx]}
                        />
                        <text
                          x={x + 9}
                          y={Math.max(18, y - 4)}
                          fill="#8a8f98"
                          fontSize="8"
                          textAnchor="middle"
                        >
                          {Math.round(val)}
                        </text>
                      </g>
                    );
                  })}
                  <text
                    x={groupX + 33}
                    y="210"
                    fill="#d0d6e0"
                    fontSize="9.5"
                    textAnchor="middle"
                  >
                    {metric.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* 4-Factor Attribution Distribution */}
        <div className="lg:col-span-5 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#f7f8f8]">
              4-Factor Attribution Separation
            </h2>
            <p className="text-xs text-[#8a8f98]">
              Measured factor means across 15 True Signals vs 9 Cosmetic Noise traps
            </p>
          </div>

          <div className="space-y-4 pt-1">
            {attributionDistribution.map((row) => {
              const delta = (row.signalMean - row.noiseMean).toFixed(1);
              return (
                <div key={row.factor} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#f7f8f8]">
                      {row.factor}{" "}
                      <span className="font-mono text-[10px] text-[#62666d]">
                        ({row.weightPct}%)
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#10b981] tabular-nums">
                      +{delta} pts sep.
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[10px] text-[#8a8f98]">Signal</span>
                      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0ea5e9]"
                          style={{ width: `${row.signalMean}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[10px] text-[#f7f8f8] tabular-nums">
                        {row.signalMean}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[10px] text-[#62666d]">Noise</span>
                      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#62666d]"
                          style={{ width: `${row.noiseMean}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[10px] text-[#8a8f98] tabular-nums">
                        {row.noiseMean}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ablation Study Data Table */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
        <div className="border-b border-white/[0.06] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#f7f8f8]">
            Reproducible 3-Variant Ablation Matrix
          </h3>
          <p className="text-xs text-[#8a8f98]">
            Executed deterministically on identical 24-signal + 8-scenario ground truth.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#08090a] font-mono text-[10px] uppercase text-[#62666d]">
              <tr>
                <th className="px-4 py-2.5">Variant</th>
                <th className="px-4 py-2.5">Signal F1</th>
                <th className="px-4 py-2.5">FP Noise Rate</th>
                <th className="px-4 py-2.5">Pattern Det.</th>
                <th className="px-4 py-2.5">Field Reality</th>
                <th className="px-4 py-2.5">Constraints</th>
                <th className="px-4 py-2.5">Deepening</th>
                <th className="px-4 py-2.5">Mean Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {ablationStudy.map((a, idx) => (
                <tr
                  key={a.id}
                  className={idx === 2 ? "bg-[#191a1b]" : "hover:bg-[#191a1b]/50"}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#f7f8f8]">{a.label}</div>
                    <div className="text-[11px] text-[#62666d]">{a.subtitle}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#f7f8f8]">{a.signalF1}%</td>
                  <td
                    className={`px-4 py-3 font-mono ${
                      a.falsePositiveNoiseRate > 10 ? "text-[#ef4444]" : "text-[#10b981]"
                    }`}
                  >
                    {a.falsePositiveNoiseRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#d0d6e0]">
                    {a.patternDetectionRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#d0d6e0]">{a.fieldRealityRate}%</td>
                  <td className="px-4 py-3 font-mono text-[#d0d6e0]">
                    {a.constraintAlignmentRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#d0d6e0]">
                    {a.deepeningAccuracyRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#8a8f98]">{a.avgLatencyMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 8-Case War-Game Audit Table */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
        <div className="border-b border-white/[0.06] px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#f7f8f8]">
              8-Case End-to-End War-Game &amp; Monotonicity Audit
            </h3>
            <p className="text-xs text-[#8a8f98]">
              Verifies 3-agent convergence, runway guardrail override, deepening triggers, and 90d scenario monotonicity.
            </p>
          </div>
          <span className="font-mono text-xs text-[#10b981]">
            {debateCases.filter((d) => d.passed).length}/{debateCases.length} PASSED
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#08090a] font-mono text-[10px] uppercase text-[#62666d]">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Scenario Profile</th>
                <th className="px-4 py-2.5">Compound Pattern</th>
                <th className="px-4 py-2.5">Verdict</th>
                <th className="px-4 py-2.5">Conf</th>
                <th className="px-4 py-2.5">90d Mono</th>
                <th className="px-4 py-2.5">Deepening</th>
                <th className="px-4 py-2.5">Latency</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {debateCases.map((d) => (
                <tr key={d.id} className="hover:bg-[#191a1b]/50">
                  <td className="px-4 py-2.5 font-mono text-[#38bdf8]">{d.id}</td>
                  <td className="px-4 py-2.5 text-[#f7f8f8] font-medium">{d.name}</td>
                  <td className="px-4 py-2.5 text-[#d0d6e0]">
                    {d.headlinePattern}{" "}
                    <span className="font-mono text-[10px] text-[#8a8f98]">
                      ({d.threatScore})
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#d0d6e0]">{d.actualStance}</td>
                  <td className="px-4 py-2.5 font-mono text-[#10b981]">{d.confidence}%</td>
                  <td className="px-4 py-2.5 font-mono text-[#d0d6e0]">
                    {d.scenarioMonotonic ? "YES" : "NO"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#8a8f98]">
                    {d.deepeningTriggered ? "Triggered" : "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#8a8f98]">{d.latencyMs}ms</td>
                  <td className="px-4 py-2.5">
                    {d.passed ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#10b981]">
                        <CheckCircle2 className="h-3 w-3" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#ef4444]">
                        <AlertTriangle className="h-3 w-3" /> FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 24-Case Signal-vs-Noise Per-Case Audit Table */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
        <div className="border-b border-white/[0.06] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#f7f8f8]">
              24-Case Per-Signal Attribution Audit Table
            </h3>
            <p className="text-xs text-[#8a8f98]">
              15 material competitive moves vs 9 cosmetic PR/UI noise traps.
            </p>
          </div>
          <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5 text-xs">
            {(["all", "signal", "noise"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded px-2.5 py-1 font-mono capitalize transition ${
                  filter === tab
                    ? "bg-[#222428] text-[#f7f8f8]"
                    : "text-[#8a8f98] hover:text-[#d0d6e0]"
                }`}
              >
                {tab} (
                {tab === "all"
                  ? signalCases.length
                  : signalCases.filter((c) => c.expected === tab).length}
                )
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#08090a] font-mono text-[10px] uppercase text-[#62666d]">
              <tr>
                <th className="px-4 py-2.5">Case</th>
                <th className="px-4 py-2.5">Domain</th>
                <th className="px-4 py-2.5">Competitor</th>
                <th className="px-4 py-2.5">Detected Diff Field</th>
                <th className="px-4 py-2.5">Dominant Driver</th>
                <th className="px-4 py-2.5">Expected</th>
                <th className="px-4 py-2.5">Predicted</th>
                <th className="px-4 py-2.5">Score</th>
                <th className="px-4 py-2.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {visibleCases.map((c) => (
                <tr key={c.id} className="hover:bg-[#191a1b]/50">
                  <td className="px-4 py-2 font-mono text-[#8a8f98]">{c.id}</td>
                  <td className="px-4 py-2 text-[#8a8f98]">{c.domain}</td>
                  <td className="px-4 py-2 font-medium text-[#f7f8f8]">{c.competitor}</td>
                  <td className="px-4 py-2 text-[#d0d6e0]">{c.field}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-[#38bdf8]">
                    {c.dominantDriver}
                  </td>
                  <td className="px-4 py-2 font-mono text-[#8a8f98]">{c.expected}</td>
                  <td className="px-4 py-2 font-mono text-[#d0d6e0]">{c.predicted}</td>
                  <td className="px-4 py-2 font-mono text-[#f7f8f8]">{c.score}/100</td>
                  <td className="px-4 py-2 font-mono text-[#10b981]">
                    {c.passed ? "PASS" : "FAIL"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
