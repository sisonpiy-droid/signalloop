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

  const variantColors = ["#D6D3CD", "#57534E", "#C2410C"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E2DC] pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
            BENCHMARK &amp; ABLATION STUDY
          </span>
          <h1 className="font-display text-[24px] font-medium tracking-[-0.02em] text-[#111110] mt-0.5">
            Research &amp; Evaluation Suite
          </h1>
          <p className="text-[13px] text-[#57534E] mt-0.5">
            Reproducible 3-variant ablation executed by{" "}
            <code className="font-mono text-[#111110] bg-[#F3F2EE] px-1 py-0.5 rounded-[4px]">npm run eval</code>{" "}
            across 24 labeled competitive diffs and 8 end-to-end strategic war-game scenarios.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#57534E] tabular-nums">
          <span className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5">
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
            dot: "bg-[#166534]",
          },
          {
            label: "FP Noise Rate",
            value: `${summary.signalVsNoise.falsePositiveNoiseRate}%`,
            sub: "vs 100% naive keyword diff",
            dot: "bg-[#166534]",
          },
          {
            label: "Pattern & Field Reality",
            value: `${summary.debateEngine.fieldRealityIntegrationRate}%`,
            sub: `Patterns ${summary.debateEngine.patternCorrelationRate}% · Monotonic ${summary.debateEngine.scenarioMonotonicityRate}%`,
            dot: "bg-[#C2410C]",
          },
          {
            label: "Constraint Alignment",
            value: `${summary.debateEngine.constraintComplianceRate}%`,
            sub: `Deepening Acc. ${summary.debateEngine.deepeningAccuracyRate}%`,
            dot: "bg-[#111110]",
          },
          {
            label: "Mean Pipeline Latency",
            value: `${summary.debateEngine.avgLatencyMs}ms`,
            sub: `p95 ${summary.debateEngine.p95LatencyMs}ms (7 nodes)`,
            dot: "bg-[#78716C]",
          },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-2"
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.04em] text-[#57534E]">
              <span className={`h-1.5 w-1.5 rounded-full ${k.dot}`} />
              {k.label}
            </div>
            <div className="font-mono text-2xl font-semibold text-[#111110] tabular-nums">
              {k.value}
            </div>
            <div className="font-mono text-[10px] text-[#78716C]">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row: SVG Ablation Performance Chart + 4-Factor Attribution Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* SVG Grouped Bar Ablation Chart */}
        <div className="lg:col-span-7 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
            <div>
              <h2 className="font-display text-[17px] font-medium text-[#111110]">
                Ablation Performance Comparison (%)
              </h2>
              <p className="text-xs text-[#57534E]">
                Measured lift from adding 4-Factor Attribution, Pattern Correlator, Field Reality &amp; Deepening
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#57534E]">
              {ablationStudy.map((v, idx) => (
                <span key={v.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px]"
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
                    stroke={tick === 0 ? "#D6D3CD" : "#EDEAE4"}
                    strokeWidth="1"
                  />
                  <text
                    x="30"
                    y={y + 3}
                    fill="#78716C"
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
                          fill={vIdx === 2 ? "#C2410C" : "#57534E"}
                          fontSize="8"
                          fontWeight={vIdx === 2 ? "600" : "400"}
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
                    fill="#111110"
                    fontSize="9.5"
                    fontWeight="500"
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
        <div className="lg:col-span-5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4">
          <div className="pb-3 border-b border-[#E5E2DC]">
            <h2 className="font-display text-[17px] font-medium text-[#111110]">
              4-Factor Attribution Separation
            </h2>
            <p className="text-xs text-[#57534E]">
              Measured factor means across 15 True Signals vs 9 Cosmetic Noise traps
            </p>
          </div>

          <div className="space-y-4 pt-1">
            {attributionDistribution.map((row) => {
              const delta = (row.signalMean - row.noiseMean).toFixed(1);
              return (
                <div key={row.factor} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#111110]">
                      {row.factor}{" "}
                      <span className="font-mono text-[10px] text-[#78716C]">
                        ({row.weightPct}%)
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#166534] tabular-nums">
                      +{delta} pts sep.
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[10px] text-[#57534E]">Signal</span>
                      <div className="flex-1 h-2 rounded-full bg-[#EDEAE4] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C2410C]"
                          style={{ width: `${row.signalMean}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[10px] font-semibold text-[#111110] tabular-nums">
                        {row.signalMean}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[10px] text-[#78716C]">Noise</span>
                      <div className="flex-1 h-2 rounded-full bg-[#EDEAE4] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#A8A29E]"
                          style={{ width: `${row.noiseMean}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[10px] text-[#57534E] tabular-nums">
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
      <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5">
          <h3 className="font-display text-[17px] font-medium text-[#111110]">
            Reproducible 3-Variant Ablation Matrix
          </h3>
          <p className="text-xs text-[#57534E]">
            Executed deterministically on identical 24-signal + 8-scenario ground truth.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#FAFAF7] border-b border-[#E5E2DC] font-mono text-[10px] uppercase text-[#78716C]">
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
            <tbody className="divide-y divide-[#EDEAE4]">
              {ablationStudy.map((a, idx) => (
                <tr
                  key={a.id}
                  className={idx === 2 ? "bg-[#FFF7ED]" : "hover:bg-[#FAFAF7]"}
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#111110]">{a.label}</div>
                    <div className="text-[11px] text-[#57534E]">{a.subtitle}</div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#111110]">{a.signalF1}%</td>
                  <td
                    className={`px-4 py-3 font-mono font-medium ${
                      a.falsePositiveNoiseRate > 10 ? "text-[#B91C1C]" : "text-[#166534]"
                    }`}
                  >
                    {a.falsePositiveNoiseRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#111110]">
                    {a.patternDetectionRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#111110]">{a.fieldRealityRate}%</td>
                  <td className="px-4 py-3 font-mono text-[#111110]">
                    {a.constraintAlignmentRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#111110]">
                    {a.deepeningAccuracyRate}%
                  </td>
                  <td className="px-4 py-3 font-mono text-[#57534E]">{a.avgLatencyMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 8-Case War-Game Audit Table */}
      <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="font-display text-[17px] font-medium text-[#111110]">
              8-Case End-to-End War-Game &amp; Monotonicity Audit
            </h3>
            <p className="text-xs text-[#57534E]">
              Verifies 3-agent convergence, runway guardrail override, deepening triggers, and 90d scenario monotonicity.
            </p>
          </div>
          <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#166534]">
            {debateCases.filter((d) => d.passed).length}/{debateCases.length} PASSED
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-[#FAFAF7] border-b border-[#E5E2DC] font-mono text-[10px] uppercase text-[#78716C]">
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
            <tbody className="divide-y divide-[#EDEAE4]">
              {debateCases.map((d) => (
                <tr key={d.id} className="hover:bg-[#FAFAF7]">
                  <td className="px-4 py-2.5 font-mono text-[#C2410C] font-medium">{d.id}</td>
                  <td className="px-4 py-2.5 text-[#111110] font-medium">{d.name}</td>
                  <td className="px-4 py-2.5 text-[#57534E]">
                    {d.headlinePattern}{" "}
                    <span className="font-mono text-[10px] text-[#78716C]">
                      ({d.threatScore})
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#111110]">{d.actualStance}</td>
                  <td className="px-4 py-2.5 font-mono text-[#166534] font-medium">{d.confidence}%</td>
                  <td className="px-4 py-2.5 font-mono text-[#111110]">
                    {d.scenarioMonotonic ? "YES" : "NO"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#57534E]">
                    {d.deepeningTriggered ? "Triggered" : "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#78716C]">{d.latencyMs}ms</td>
                  <td className="px-4 py-2.5">
                    {d.passed ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#166534]">
                        <CheckCircle2 className="h-3 w-3" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#B91C1C]">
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
      <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[17px] font-medium text-[#111110]">
              24-Case Per-Signal Attribution Audit Table
            </h3>
            <p className="text-xs text-[#57534E]">
              15 material competitive moves vs 9 cosmetic PR/UI noise traps.
            </p>
          </div>
          <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-0.5 text-xs">
            {(["all", "signal", "noise"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-[4px] px-2.5 py-1 font-mono capitalize transition ${
                  filter === tab
                    ? "bg-[#111110] text-[#FFFFFF]"
                    : "text-[#57534E] hover:text-[#111110]"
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
            <thead className="bg-[#FAFAF7] border-b border-[#E5E2DC] font-mono text-[10px] uppercase text-[#78716C]">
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
            <tbody className="divide-y divide-[#EDEAE4]">
              {visibleCases.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAFAF7]">
                  <td className="px-4 py-2 font-mono text-[#78716C]">{c.id}</td>
                  <td className="px-4 py-2 text-[#57534E]">{c.domain}</td>
                  <td className="px-4 py-2 font-semibold text-[#111110]">{c.competitor}</td>
                  <td className="px-4 py-2 text-[#111110]">{c.field}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-[#C2410C]">
                    {c.dominantDriver}
                  </td>
                  <td className="px-4 py-2 font-mono text-[#78716C]">{c.expected}</td>
                  <td className="px-4 py-2 font-mono text-[#111110]">{c.predicted}</td>
                  <td className="px-4 py-2 font-mono font-semibold text-[#111110]">{c.score}/100</td>
                  <td className="px-4 py-2 font-mono font-medium text-[#166534]">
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
