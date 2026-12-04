"use client";

import { useEffect, useMemo, useRef } from "react";
import { Activity, BarChart3, Layers, Radar as RadarIcon } from "lucide-react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import type { AnalysisResult, ScoredSignal } from "@/lib/agent/types";

interface StrategyChartsProps {
  result: AnalysisResult;
  variant?: "full" | "briefing";
}

interface RadarAxis {
  key: string;
  label: string;
  shortLabel: string;
  score: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function computeThreatRadarAxes(result: AnalysisResult): RadarAxis[] {
  const material = result.materialSignals;
  const all = result.scoredSignals;
  const headlineBoost = Math.round((result.headlinePattern.threatScore - 50) * 0.22);

  const avgOf = (items: ScoredSignal[], fn: (s: ScoredSignal) => number): number | null => {
    if (items.length === 0) return null;
    return items.reduce((sum, s) => sum + fn(s), 0) / items.length;
  };

  const pricingItems = material.filter((s) => s.category === "pricing");
  const pricingScore =
    pricingItems.length > 0
      ? clamp(
          (avgOf(pricingItems, (s) => s.materialityScore) ?? 60) * 0.45 +
            (avgOf(pricingItems, (s) => s.attribution.revenueImpact) ?? 65) * 0.43 +
            Math.min(12, pricingItems.length * 5),
          32,
          96
        )
      : clamp((avgOf(material, (s) => s.attribution.revenueImpact) ?? 32) * 0.62, 22, 68);

  const productItems = material.filter(
    (s) => s.category === "changelog" || s.category === "packaging"
  );
  const productScore =
    productItems.length > 0
      ? clamp(
          (avgOf(productItems, (s) => s.materialityScore) ?? 55) * 0.42 +
            (avgOf(productItems, (s) => s.attribution.executionVelocity) ?? 58) * 0.42 +
            Math.min(10, productItems.length * 4),
          30,
          92
        )
      : clamp((avgOf(material, (s) => s.attribution.executionVelocity) ?? 34) * 0.68, 26, 72);

  const moatItems = material.filter(
    (s) => s.category === "packaging" || s.attribution.moatThreat >= 70
  );
  const moatScore =
    moatItems.length > 0
      ? clamp(
          (avgOf(moatItems, (s) => s.attribution.moatThreat) ?? 55) * 0.56 +
            (avgOf(moatItems, (s) => s.materialityScore) ?? 55) * 0.28 +
            Math.min(8, moatItems.length * 3),
          28,
          90
        )
      : clamp((avgOf(all, (s) => s.attribution.moatThreat) ?? 34) * 0.78 + headlineBoost, 24, 68);

  const hiringItems = material.filter((s) => s.category === "hiring");
  const hiringScore =
    hiringItems.length > 0
      ? clamp(
          (avgOf(hiringItems, (s) => s.materialityScore) ?? 52) * 0.46 +
            (avgOf(hiringItems, (s) => s.attribution.moatThreat) ?? 50) * 0.36 +
            Math.min(10, hiringItems.length * 4),
          32,
          88
        )
      : clamp(28 + Math.max(0, headlineBoost) + material.length * 4, 24, 62);

  const reliabilityItems = material.filter(
    (s) => s.category === "outage" || s.category === "reviews"
  );
  const reliabilityScore =
    reliabilityItems.length > 0
      ? clamp(
          (avgOf(reliabilityItems, (s) => s.materialityScore) ?? 58) * 0.46 +
            (avgOf(reliabilityItems, (s) => s.attribution.executionVelocity) ?? 54) * 0.38 +
            Math.min(11, reliabilityItems.length * 5),
          34,
          94
        )
      : clamp(24 + (result.headlinePattern.archetype === "incumbent-fragility" ? 44 : 10), 20, 66);

  return [
    { key: "pricing", label: "Pricing Pressure", shortLabel: "Pricing", score: pricingScore },
    { key: "product", label: "Product Velocity", shortLabel: "Velocity", score: productScore },
    { key: "moat", label: "Enterprise Moat", shortLabel: "Moat", score: moatScore },
    { key: "hiring", label: "Hiring Surge", shortLabel: "Hiring", score: hiringScore },
    {
      key: "reliability",
      label: "Reliability Crack",
      shortLabel: "Reliability",
      score: reliabilityScore,
    },
  ];
}

function polarPoint(
  cx: number,
  cy: number,
  radius: number,
  index: number,
  total: number
): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

export function StrategyCharts({ result, variant = "full" }: StrategyChartsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const radarPolyRef = useRef<SVGGElement | null>(null);
  const scenarioGroupRef = useRef<SVGGElement | null>(null);
  const attrBarsRef = useRef<SVGGElement | null>(null);

  const radarAxes = useMemo(() => computeThreatRadarAxes(result), [result]);
  const scenarios = result.debate.verdict.scenarios;

  const scenarioKey = useMemo(
    () =>
      scenarios
        .map(
          (s) =>
            `${s.id}:${s.recommended}:${s.arrImpactPct}:${s.winRateShiftPct}:${s.cacDeltaPct}:${s.riskScore}`
        )
        .join("|"),
    [scenarios]
  );

  // Stacked attribution rows: top 5 material signals + Filtered Noise average benchmark
  const attributionRows = useMemo(() => {
    const topMaterial = [...result.materialSignals]
      .sort((a, b) => b.materialityScore - a.materialityScore)
      .slice(0, 5)
      .map((sig) => {
        const w = sig.attribution.weights;
        const rev = sig.attribution.revenueImpact * w.revenueImpact;
        const moat = sig.attribution.moatThreat * w.moatThreat;
        const vel = sig.attribution.executionVelocity * w.executionVelocity;
        const evid = sig.attribution.evidenceStrength * w.evidenceStrength;
        return {
          id: sig.id,
          label: `${sig.competitor} · ${sig.field}`,
          shortLabel: `${sig.competitor}: ${sig.field.slice(0, 26)}${sig.field.length > 26 ? "…" : ""}`,
          total: sig.materialityScore,
          isNoise: false,
          rev,
          moat,
          vel,
          evid,
        };
      });

    if (result.filteredNoise.length > 0) {
      const nCount = result.filteredNoise.length;
      const avgTotal = Math.round(
        result.filteredNoise.reduce((s, x) => s + x.materialityScore, 0) / nCount
      );
      const avgRev =
        result.filteredNoise.reduce(
          (s, x) => s + x.attribution.revenueImpact * x.attribution.weights.revenueImpact,
          0
        ) / nCount;
      const avgMoat =
        result.filteredNoise.reduce(
          (s, x) => s + x.attribution.moatThreat * x.attribution.weights.moatThreat,
          0
        ) / nCount;
      const avgVel =
        result.filteredNoise.reduce(
          (s, x) => s + x.attribution.executionVelocity * x.attribution.weights.executionVelocity,
          0
        ) / nCount;
      const avgEvid =
        result.filteredNoise.reduce(
          (s, x) => s + x.attribution.evidenceStrength * x.attribution.weights.evidenceStrength,
          0
        ) / nCount;
      // Scale raw weighted components proportionally to match net materiality after noise penalty
      const rawSum = Math.max(1, avgRev + avgMoat + avgVel + avgEvid);
      const scale = Math.min(1, avgTotal / rawSum);

      topMaterial.push({
        id: "noise-avg",
        label: `Filtered Noise Avg (${nCount} blocked)`,
        shortLabel: `Filtered Noise Avg (${nCount} blocked)`,
        total: avgTotal,
        isNoise: true,
        rev: avgRev * scale,
        moat: avgMoat * scale,
        vel: avgVel * scale,
        evid: avgEvid * scale,
      });
    }

    return topMaterial;
  }, [result.materialSignals, result.filteredNoise]);

  // GSAP: Radar polygon center-out expansion
  useEffect(() => {
    if (prefersReducedMotion() || !radarPolyRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        radarPolyRef.current,
        {
          scale: 0.28,
          opacity: 0,
          svgOrigin: "175 152",
        },
        {
          scale: 1,
          opacity: 1,
          duration: 0.72,
          ease: "power3.out",
          clearProps: "opacity",
        }
      );
    }, containerRef);
    return () => ctx.revert();
  }, [result.runId, result.headlinePattern.threatScore]);

  // GSAP: 90-Day Multi-Scenario grouped bars animate smoothly on What-If constraint changes
  useEffect(() => {
    if (prefersReducedMotion() || !scenarioGroupRef.current) return;
    const ctx = gsap.context(() => {
      const bars = scenarioGroupRef.current?.querySelectorAll(".scenario-bar");
      if (!bars || bars.length === 0) return;
      gsap.fromTo(
        bars,
        { scaleY: 0.25, opacity: 0.4, transformOrigin: "bottom center" },
        {
          scaleY: 1,
          opacity: 1,
          duration: 0.55,
          stagger: 0.025,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    }, containerRef);
    return () => ctx.revert();
  }, [scenarioKey]);

  // GSAP: Stacked 4-factor attribution bar sweep
  useEffect(() => {
    if (prefersReducedMotion() || !attrBarsRef.current) return;
    const ctx = gsap.context(() => {
      const rows = attrBarsRef.current?.querySelectorAll(".attr-row-group");
      if (!rows || rows.length === 0) return;
      gsap.fromTo(
        rows,
        { scaleX: 0.08, opacity: 0.35, transformOrigin: "left center" },
        {
          scaleX: 1,
          opacity: 1,
          duration: 0.62,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    }, containerRef);
    return () => ctx.revert();
  }, [result.runId, attributionRows.length]);

  // Radar Geometry
  const radarCx = 175;
  const radarCy = 152;
  const radarMaxR = 96;
  const gridRings = [25, 50, 75, 100];

  const dataVertices = radarAxes.map((axis, idx) =>
    polarPoint(radarCx, radarCy, (axis.score / 100) * radarMaxR, idx, radarAxes.length)
  );
  const polygonPoints = dataVertices.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  // 90-Day Grouped Scenario Metrics
  const scenarioMetrics = [
    {
      key: "arr",
      label: "ARR Lift",
      unit: "%",
      maxVal: Math.max(20, ...scenarios.map((s) => Math.abs(s.arrImpactPct)) ) * 1.15,
      getVal: (s: (typeof scenarios)[number]) => s.arrImpactPct,
      format: (v: number) => `+${v}%`,
    },
    {
      key: "win",
      label: "Win-Rate",
      unit: "pp",
      maxVal: Math.max(12, ...scenarios.map((s) => Math.abs(s.winRateShiftPct))) * 1.2,
      getVal: (s: (typeof scenarios)[number]) => s.winRateShiftPct,
      format: (v: number) => `+${v}pp`,
    },
    {
      key: "cac",
      label: "CAC Delta",
      unit: "%",
      maxVal: Math.max(24, ...scenarios.map((s) => Math.abs(s.cacDeltaPct))) * 1.18,
      getVal: (s: (typeof scenarios)[number]) => Math.max(2, Math.abs(s.cacDeltaPct)),
      rawVal: (s: (typeof scenarios)[number]) => s.cacDeltaPct,
      format: (v: number) => `${v > 0 ? "+" : ""}${v}%`,
    },
    {
      key: "risk",
      label: "Risk Score",
      unit: "",
      maxVal: 100,
      getVal: (s: (typeof scenarios)[number]) => s.riskScore,
      format: (v: number) => `${v}`,
    },
  ];

  const scenarioPalette = (idx: number, recommended: boolean) => {
    if (recommended) {
      return {
        fill: "#C2410C",
        solid: "#C2410C",
        text: "#C2410C",
      };
    }
    if (idx === 0) {
      return {
        fill: "#111110",
        solid: "#111110",
        text: "#111110",
      };
    }
    if (idx === 1) {
      return {
        fill: "#57534E",
        solid: "#57534E",
        text: "#57534E",
      };
    }
    return {
      fill: "#A8A29E",
      solid: "#A8A29E",
      text: "#57534E",
    };
  };

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Row 1: Threat Radar + 90-Day Multi-Scenario Projection */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 1. Competitive Threat Radar (5-Axis SVG Polygon) */}
        <section className="xl:col-span-5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
            <div>
              <div className="flex items-center gap-2">
                <RadarIcon className="h-4 w-4 text-[#57534E]" />
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  Competitive Threat Radar
                </h2>
              </div>
              <p className="text-[11.5px] text-[#57534E] mt-0.5">
                5-axis vector intensity across active market signals
              </p>
            </div>
            <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C2410C] tabular-nums shrink-0">
              INDEX {result.headlinePattern.threatScore}/100
            </span>
          </div>

          <div className="my-2 flex items-center justify-center">
            <svg
              viewBox="0 0 350 300"
              className="w-full max-w-[350px] h-auto block font-mono overflow-visible"
              role="img"
              aria-label="5-Axis Competitive Threat Radar Chart"
            >
              {/* Concentric pentagon rings */}
              {gridRings.map((ring) => {
                const r = (ring / 100) * radarMaxR;
                const pts = radarAxes
                  .map((_, i) => {
                    const p = polarPoint(radarCx, radarCy, r, i, radarAxes.length);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(" ");
                return (
                  <g key={ring}>
                    <polygon
                      points={pts}
                      fill={ring === 100 ? "#FAFAF7" : "none"}
                      stroke={ring === 100 ? "#D6D3CD" : "#E5E2DC"}
                      strokeWidth={ring === 100 ? "1.1" : "0.9"}
                      strokeDasharray={ring === 50 ? "3,3" : undefined}
                    />
                    <text
                      x={radarCx + 4}
                      y={radarCy - r + 3}
                      fill="#78716C"
                      fontSize="8"
                    >
                      {ring}
                    </text>
                  </g>
                );
              })}

              {/* Radial axis spokes */}
              {radarAxes.map((axis, idx) => {
                const end = polarPoint(radarCx, radarCy, radarMaxR, idx, radarAxes.length);
                return (
                  <line
                    key={axis.key}
                    x1={radarCx}
                    y1={radarCy}
                    x2={end.x}
                    y2={end.y}
                    stroke="#E5E2DC"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Data Polygon + Vertices */}
              <g ref={radarPolyRef}>
                <polygon
                  points={polygonPoints}
                  fill="rgba(194,65,12,0.12)"
                  stroke="#C2410C"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {dataVertices.map((pt, idx) => {
                  const score = radarAxes[idx].score;
                  const isHigh = score >= 75;
                  return (
                    <circle
                      key={radarAxes[idx].key}
                      cx={pt.x}
                      cy={pt.y}
                      r="3.8"
                      fill={isHigh ? "#C2410C" : "#111110"}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </g>

              {/* Axis Labels + Score Readouts */}
              {radarAxes.map((axis, idx) => {
                const labelPt = polarPoint(
                  radarCx,
                  radarCy,
                  radarMaxR + 28,
                  idx,
                  radarAxes.length
                );
                const anchor =
                  Math.abs(labelPt.x - radarCx) < 12
                    ? "middle"
                    : labelPt.x > radarCx
                      ? "start"
                      : "end";
                const dyAdjust = idx === 0 ? -4 : idx === 2 || idx === 3 ? 6 : 0;

                return (
                  <g key={`lbl-${axis.key}`}>
                    <text
                      x={labelPt.x}
                      y={labelPt.y + dyAdjust}
                      fill="#57534E"
                      fontSize="9.5"
                      fontWeight="500"
                      textAnchor={anchor}
                    >
                      {axis.label}
                    </text>
                    <text
                      x={labelPt.x}
                      y={labelPt.y + dyAdjust + 12}
                      fill={axis.score >= 75 ? "#C2410C" : "#111110"}
                      fontSize="9.5"
                      fontWeight="600"
                      textAnchor={anchor}
                    >
                      {axis.score}/100
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="pt-2.5 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#78716C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#C2410C]" />
              Peak Vector:{" "}
              <strong className="text-[#111110]">
                {[...radarAxes].sort((a, b) => b.score - a.score)[0]?.label}
              </strong>
            </span>
            <span className="text-[#57534E]">
              {result.headlinePattern.archetype.replace(/-/g, " ").toUpperCase()}
            </span>
          </div>
        </section>

        {/* 2. 90-Day Multi-Scenario Grouped Projection Chart */}
        <section className="xl:col-span-7 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E2DC]">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#57534E]" />
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  90-Day Multi-Scenario Trajectory Matrix
                </h2>
              </div>
              <p className="text-[11.5px] text-[#57534E] mt-0.5">
                Live comparison across ARR Lift, Win-Rate Shift, CAC Delta &amp; Runway Risk — updates with What-If controls
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
              {scenarios.map((sc, idx) => {
                const pal = scenarioPalette(idx, sc.recommended);
                return (
                  <span
                    key={sc.id}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 ${
                      sc.recommended
                        ? "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] font-semibold"
                        : "border-[#E5E2DC] bg-[#FAFAF7] text-[#57534E]"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-[2px]"
                      style={{ backgroundColor: pal.solid }}
                    />
                    {sc.label}
                    {sc.recommended ? " (REC)" : ""}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="my-2">
            <svg
              viewBox="0 0 620 250"
              className="w-full h-auto block font-mono"
              role="img"
              aria-label="90-Day Multi-Scenario Grouped Projection Chart"
            >
              {/* Horizontal gridlines */}
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = 198 - (pct / 100) * 158;
                return (
                  <g key={pct}>
                    <line
                      x1="20"
                      y1={y}
                      x2="604"
                      y2={y}
                      stroke={pct === 0 ? "#D6D3CD" : "#EDEAE4"}
                      strokeWidth={pct === 0 ? "1.1" : "0.9"}
                      strokeDasharray={pct === 0 ? undefined : "3,4"}
                    />
                  </g>
                );
              })}

              {/* 4 Metric Clusters */}
              <g ref={scenarioGroupRef}>
                {scenarioMetrics.map((metric, mIdx) => {
                  const clusterX = 34 + mIdx * 145;
                  const barW = 30;
                  const gap = 8;

                  return (
                    <g key={metric.key}>
                      <rect
                        x={clusterX - 6}
                        y="26"
                        width={barW * 3 + gap * 2 + 12}
                        height="172"
                        rx="4"
                        fill="#FAFAF7"
                        stroke="#E5E2DC"
                        strokeWidth="1"
                      />

                      {scenarios.map((sc, sIdx) => {
                        const mag = metric.getVal(sc);
                        const raw = metric.rawVal ? metric.rawVal(sc) : mag;
                        const normH = Math.max(12, Math.min(148, (mag / metric.maxVal) * 148));
                        const x = clusterX + sIdx * (barW + gap);
                        const y = 198 - normH;
                        const pal = scenarioPalette(sIdx, sc.recommended);

                        return (
                          <g key={sc.id}>
                            <rect
                              className="scenario-bar"
                              x={x}
                              y={y}
                              width={barW}
                              height={normH}
                              rx="2"
                              fill={pal.fill}
                            />
                            <text
                              x={x + barW / 2}
                              y={Math.max(18, y - 6)}
                              fill={pal.text}
                              fontSize="9.5"
                              fontWeight={sc.recommended ? "700" : "500"}
                              textAnchor="middle"
                            >
                              {metric.format(raw)}
                            </text>
                          </g>
                        );
                      })}

                      <text
                        x={clusterX + (barW * 3 + gap * 2) / 2}
                        y="220"
                        fill="#111110"
                        fontSize="11"
                        fontWeight="600"
                        textAnchor="middle"
                      >
                        {metric.label}
                      </text>
                      <text
                        x={clusterX + (barW * 3 + gap * 2) / 2}
                        y="235"
                        fill="#78716C"
                        fontSize="8.5"
                        textAnchor="middle"
                      >
                        {metric.key === "cac"
                          ? "magnitude (lower better)"
                          : metric.key === "risk"
                            ? "0–100 runway risk"
                            : "90-day projection"}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          <div className="pt-2.5 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#78716C] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3 w-3 text-[#C2410C]" />
              Constraints: <strong className="text-[#111110]">{result.constraints.stage}</strong> ·{" "}
              <strong className="text-[#111110]">{result.constraints.priority}</strong> ·{" "}
              <strong className="text-[#C2410C]">{result.constraints.runwayMonths}m runway</strong>
            </span>
            <span>
              Recommended Payback:{" "}
              <strong className="text-[#166534]">
                {scenarios.find((s) => s.recommended)?.paybackMonths ?? scenarios[1]?.paybackMonths}m
              </strong>
            </span>
          </div>
        </section>
      </div>

      {/* Row 2 (Full Mode Only): 4-Factor Signal Attribution Stacked Breakdown Chart */}
      {variant === "full" && attributionRows.length > 0 && (
        <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E2DC]">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#57534E]" />
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  4-Factor Signal Attribution Stacked Breakdown
                </h2>
              </div>
              <p className="text-[11.5px] text-[#57534E] mt-0.5">
                Weighted factor contribution across top material signals vs. filtered cosmetic PR noise (signal gate = 55)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#C2410C]" />
                Revenue ({Math.round(result.appliedWeights.revenueImpact * 100)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#111110]" />
                Moat ({Math.round(result.appliedWeights.moatThreat * 100)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#78716C]" />
                Velocity ({Math.round(result.appliedWeights.executionVelocity * 100)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#166534]" />
                Evidence ({Math.round(result.appliedWeights.evidenceStrength * 100)}%)
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 920 ${Math.max(150, attributionRows.length * 40 + 42)}`}
              className="w-full min-w-[680px] h-auto block font-mono"
              role="img"
              aria-label="4-Factor Signal Attribution Stacked Breakdown Chart"
            >
              {[0, 25, 55, 75, 100].map((tick) => {
                const chartLeft = 250;
                const chartWidth = 590;
                const x = chartLeft + (tick / 100) * chartWidth;
                const isThreshold = tick === 55;
                const chartBottom = attributionRows.length * 40 + 16;

                return (
                  <g key={tick}>
                    <line
                      x1={x}
                      y1="14"
                      x2={x}
                      y2={chartBottom}
                      stroke={isThreshold ? "#B91C1C" : "#E5E2DC"}
                      strokeWidth={isThreshold ? "1.3" : "1"}
                      strokeDasharray={isThreshold ? "4,3" : "2,4"}
                    />
                    <text
                      x={x}
                      y={chartBottom + 16}
                      fill={isThreshold ? "#B91C1C" : "#78716C"}
                      fontSize="9"
                      fontWeight={isThreshold ? "600" : "400"}
                      textAnchor="middle"
                    >
                      {isThreshold ? "GATE 55" : tick}
                    </text>
                  </g>
                );
              })}

              <g ref={attrBarsRef}>
                {attributionRows.map((row, idx) => {
                  const chartLeft = 250;
                  const chartWidth = 590;
                  const y = 22 + idx * 40;
                  const barH = 20;

                  const rawSum = Math.max(0.01, row.rev + row.moat + row.vel + row.evid);
                  const targetWidth = (Math.min(100, row.total) / 100) * chartWidth;
                  const wRev = (row.rev / rawSum) * targetWidth;
                  const wMoat = (row.moat / rawSum) * targetWidth;
                  const wVel = (row.vel / rawSum) * targetWidth;
                  const wEvid = Math.max(0, targetWidth - wRev - wMoat - wVel);

                  return (
                    <g key={row.id}>
                      <text
                        x="238"
                        y={y + 13}
                        fill={row.isNoise ? "#B91C1C" : "#111110"}
                        fontSize="10.5"
                        fontWeight={row.isNoise ? "500" : "600"}
                        textAnchor="end"
                      >
                        {row.shortLabel}
                      </text>

                      <rect
                        x={chartLeft}
                        y={y}
                        width={chartWidth}
                        height={barH}
                        rx="3"
                        fill={row.isNoise ? "#FEF2F2" : "#F3F2EE"}
                        stroke={row.isNoise ? "#FECACA" : "#E5E2DC"}
                        strokeWidth="1"
                      />

                      <g className="attr-row-group" opacity={row.isNoise ? 0.65 : 1}>
                        <rect
                          x={chartLeft}
                          y={y + 1}
                          width={Math.max(0, wRev)}
                          height={barH - 2}
                          rx="2"
                          fill="#C2410C"
                        />
                        <rect
                          x={chartLeft + wRev}
                          y={y + 1}
                          width={Math.max(0, wMoat)}
                          height={barH - 2}
                          fill="#111110"
                        />
                        <rect
                          x={chartLeft + wRev + wMoat}
                          y={y + 1}
                          width={Math.max(0, wVel)}
                          height={barH - 2}
                          fill="#78716C"
                        />
                        <rect
                          x={chartLeft + wRev + wMoat + wVel}
                          y={y + 1}
                          width={Math.max(0, wEvid)}
                          height={barH - 2}
                          rx="2"
                          fill="#166534"
                        />
                      </g>

                      <text
                        x={chartLeft + chartWidth + 14}
                        y={y + 13.5}
                        fill={row.isNoise ? "#B91C1C" : "#111110"}
                        fontSize="11"
                        fontWeight="700"
                      >
                        {row.total}/100
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </section>
      )}
    </div>
  );
}
