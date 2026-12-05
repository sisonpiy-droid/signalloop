"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Crosshair, Info } from "lucide-react";
import type {
  BattlecardDocument,
  CompetitorProfileRecord,
  TimelineEventRecord,
} from "@/lib/agent/competitiveIntel";
import type {
  LossDriverCategory,
  WinLossCorrelationReport,
  WinLossRecord,
} from "@/lib/agent/winLossEngine";

const DRIVER_LABELS: Record<LossDriverCategory, string> = {
  pricing: "Pricing / Cost",
  feature: "Feature / Product Gap",
  reliability: "Reliability / SLA",
  security_compliance: "Security & Compliance",
  packaging: "Packaging / Tiers",
  support: "Support & Onboarding",
  ux_workflow: "UX / Workflow",
  other: "Other",
};

export function formatBattlecardToMarkdown(bc: BattlecardDocument): string {
  const lines: string[] = [
    `# Competitive Battlecard: vs ${bc.competitorName} (v${bc.version})`,
    "",
    `- **Evidence Status:** ${bc.evidenceStatus.replace(/_/g, " ").toUpperCase()}`,
    `- **Updated:** ${bc.updatedAt}`,
    `- **Synthesis Mode:** ${bc.llmMode}${bc.modelUsed ? ` (${bc.modelUsed})` : ""}`,
    `- **Win-Loss Record:** ${bc.winLossSummary.wins}W / ${bc.winLossSummary.losses}L${bc.winLossSummary.winRatePct !== null ? ` (${bc.winLossSummary.winRatePct}% win rate)` : ""}`,
    `- **Cited Evidence IDs:** ${bc.citedEvidenceIds.length > 0 ? bc.citedEvidenceIds.map((id) => `\`[${id}]\``).join(", ") : "None yet"}`,
    "",
    "## Executive Overview",
    bc.overview,
    "",
    "## Pricing Comparison",
    bc.pricingComparison,
    "",
    "## Positioning Delta",
    bc.positioningDelta,
    "",
  ];

  if (bc.strengths.length > 0) {
    lines.push("## Observed Competitor Strengths");
    for (const s of bc.strengths) lines.push(`- ${s}`);
    lines.push("");
  }

  if (bc.vulnerabilities.length > 0) {
    lines.push("## Verified Vulnerabilities & Signals");
    for (const v of bc.vulnerabilities) lines.push(`- ${v}`);
    lines.push("");
  }

  if (bc.objectionHandlers.length > 0) {
    lines.push("## Evidence-Backed Objection Handlers");
    bc.objectionHandlers.forEach((oh, idx) => {
      lines.push(`### ${idx + 1}. ${oh.objection}`);
      lines.push(`- **Counter:** ${oh.counter}`);
      lines.push(`- **Proof Point:** ${oh.proofPoint}`);
      if (oh.evidenceIds.length > 0) {
        lines.push(`- **Citations:** ${oh.evidenceIds.map((id) => `[${id}]`).join(", ")}`);
      }
      lines.push("");
    });
  }

  if (bc.trapSettingQuestions.length > 0) {
    lines.push("## Trap-Setting Discovery Questions");
    for (const q of bc.trapSettingQuestions) lines.push(`- ${q}`);
    lines.push("");
  }

  lines.push("---");
  lines.push("*Exported from SignalLoop — Grounded Competitive Intelligence Platform*");
  return lines.join("\n");
}

export function downloadBattlecardMarkdown(bc: BattlecardDocument): void {
  const md = formatBattlecardToMarkdown(bc);
  const slug = bc.competitorName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const filename = `battlecard-${slug || "competitor"}-v${bc.version}.md`;
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface SignalLoopVisualsV5Props {
  competitors?: CompetitorProfileRecord[];
  timeline?: TimelineEventRecord[];
  winLossRecords?: WinLossRecord[];
  winLossAnalysis?: WinLossCorrelationReport | null;
  tenantRefreshKey?: number;
  compact?: boolean;
}

interface MatrixPoint {
  id: string;
  name: string;
  tier: string;
  signalVelocity: number;
  threatScore: number;
  wins: number;
  losses: number;
  winRatePct: number | null;
  avgMateriality: number;
  sourcesCount: number;
  topDriver: string;
}

function normKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function SignalLoopVisualsV5({
  competitors: propCompetitors,
  timeline: propTimeline,
  winLossRecords: propRecords,
  winLossAnalysis: propAnalysis,
  tenantRefreshKey = 0,
  compact = false,
}: SignalLoopVisualsV5Props) {
  const [fetchedCompetitors, setFetchedCompetitors] = useState<CompetitorProfileRecord[]>([]);
  const [fetchedTimeline, setFetchedTimeline] = useState<TimelineEventRecord[]>([]);
  const [fetchedRecords, setFetchedRecords] = useState<WinLossRecord[]>([]);
  const [fetchedAnalysis, setFetchedAnalysis] = useState<WinLossCorrelationReport | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [barMode, setBarMode] = useState<"reason" | "competitor">("reason");

  const needCompetitors = propCompetitors === undefined;
  const needWinLoss = propRecords === undefined && propAnalysis === undefined;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const tasks: Promise<void>[] = [];
        if (needCompetitors) {
          tasks.push(
            fetch("/api/competitors", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (!active || !d) return;
                setFetchedCompetitors(Array.isArray(d.competitors) ? d.competitors : []);
                setFetchedTimeline(Array.isArray(d.timeline) ? d.timeline : []);
              })
          );
        }
        if (needWinLoss) {
          tasks.push(
            fetch("/api/winloss", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (!active || !d) return;
                setFetchedRecords(Array.isArray(d.records) ? d.records : []);
                setFetchedAnalysis(d.analysis ?? null);
              })
          );
        }
        await Promise.all(tasks);
      } catch {
        // Honest empty state on offline/error
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [needCompetitors, needWinLoss, tenantRefreshKey]);

  const competitors = propCompetitors ?? fetchedCompetitors;
  const timeline = propTimeline ?? fetchedTimeline;
  const records = propRecords ?? fetchedRecords;
  const analysis = propAnalysis ?? fetchedAnalysis;

  // 1. Compute Competitor Threat x Signal Velocity Matrix strictly from observed data
  const matrixPoints = useMemo<MatrixPoint[]>(() => {
    const attrByComp = new Map(
      (analysis?.competitorAttributions ?? []).map((a) => [normKey(a.competitor), a])
    );

    const points: MatrixPoint[] = competitors.map((comp) => {
      const key = normKey(comp.name);
      const compEvents = timeline.filter(
        (e) => e.competitorId === comp.id || normKey(e.competitorName) === key
      );
      const snapshotTotal = comp.sources.reduce((acc, s) => acc + (s.snapshotCount || 0), 0);
      const signalVelocity = compEvents.length + Math.min(snapshotTotal, 10);
      const avgMateriality =
        compEvents.length > 0
          ? Math.round(
              compEvents.reduce((acc, e) => acc + (e.materialityScore || 0), 0) / compEvents.length
            )
          : 0;

      const attr = attrByComp.get(key);
      const wins = attr?.wins ?? 0;
      const losses = attr?.losses ?? 0;
      const decided = wins + losses;
      const lossRate = decided > 0 ? Math.round((losses / decided) * 100) : 0;

      // Threat score (0-100): grounded strictly in real loss rate + verified event materiality
      const threatScore =
        decided > 0 && compEvents.length > 0
          ? Math.min(100, Math.round(lossRate * 0.6 + avgMateriality * 0.4))
          : decided > 0
            ? Math.min(100, lossRate)
            : compEvents.length > 0
              ? Math.min(100, avgMateriality)
              : 0;

      const topDriver =
        attr?.topVerifiedLossDrivers?.[0]?.driver
          ? DRIVER_LABELS[attr.topVerifiedLossDrivers[0].driver]
          : compEvents[0]?.category
            ? `${compEvents[0].category} signal`
            : "No verified threat driver yet";

      return {
        id: comp.id,
        name: comp.name,
        tier: comp.tier,
        signalVelocity,
        threatScore,
        wins,
        losses,
        winRatePct: attr?.winRatePct ?? null,
        avgMateriality,
        sourcesCount: comp.sources.length,
        topDriver,
      };
    });

    // Also include competitors present in win-loss records even if not yet in watchlist
    const existingKeys = new Set(points.map((p) => normKey(p.name)));
    for (const attr of analysis?.competitorAttributions ?? []) {
      const k = normKey(attr.competitor);
      if (existingKeys.has(k)) continue;
      const decided = attr.wins + attr.losses;
      const lossRate = decided > 0 ? Math.round((attr.losses / decided) * 100) : 0;
      points.push({
        id: `wl-${k}`,
        name: attr.competitor,
        tier: "crm-logged",
        signalVelocity: attr.correlatedSignals.length,
        threatScore: lossRate,
        wins: attr.wins,
        losses: attr.losses,
        winRatePct: attr.winRatePct,
        avgMateriality: 0,
        sourcesCount: 0,
        topDriver: attr.topVerifiedLossDrivers[0]
          ? DRIVER_LABELS[attr.topVerifiedLossDrivers[0].driver]
          : "CRM Win-Loss only",
      });
    }

    return points;
  }, [competitors, timeline, analysis]);

  const maxVelocity = useMemo(
    () => Math.max(5, ...matrixPoints.map((p) => p.signalVelocity)),
    [matrixPoints]
  );

  const selectedPoint =
    matrixPoints.find((p) => p.id === selectedPointId) ?? matrixPoints[0] ?? null;

  // 2. Compute Win-Loss Reason & Competitor Breakdown Bar Chart strictly from real /api/winloss records
  const barRows = useMemo(() => {
    if (barMode === "reason") {
      const map = new Map<
        string,
        { label: string; wins: number; losses: number; arrAtRiskUsd: number }
      >();
      for (const r of records) {
        const key = r.driverCategory;
        const curr = map.get(key) ?? {
          label: DRIVER_LABELS[key] || key,
          wins: 0,
          losses: 0,
          arrAtRiskUsd: 0,
        };
        if (r.outcome === "won" || r.outcome === "expanded") {
          curr.wins += 1;
        } else if (r.outcome === "lost" || r.outcome === "churned") {
          curr.losses += 1;
          curr.arrAtRiskUsd += r.dealValueUsd || 0;
        }
        map.set(key, curr);
      }
      return [...map.values()]
        .filter((row) => row.wins + row.losses > 0)
        .sort((a, b) => b.losses + b.wins - (a.losses + a.wins))
        .slice(0, 7);
    } else {
      const map = new Map<
        string,
        { label: string; wins: number; losses: number; arrAtRiskUsd: number }
      >();
      for (const r of records) {
        const label = r.competitor.trim() || "Unspecified";
        const key = normKey(label);
        const curr = map.get(key) ?? { label, wins: 0, losses: 0, arrAtRiskUsd: 0 };
        if (r.outcome === "won" || r.outcome === "expanded") {
          curr.wins += 1;
        } else if (r.outcome === "lost" || r.outcome === "churned") {
          curr.losses += 1;
          curr.arrAtRiskUsd += r.dealValueUsd || 0;
        }
        map.set(key, curr);
      }
      return [...map.values()]
        .filter((row) => row.wins + row.losses > 0)
        .sort((a, b) => b.losses + b.wins - (a.losses + a.wins))
        .slice(0, 7);
    }
  }, [records, barMode]);

  const maxBarTotal = useMemo(
    () => Math.max(1, ...barRows.map((r) => r.wins + r.losses)),
    [barRows]
  );

  const fmtUsd = (n: number) =>
    n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(1)}M`
      : n >= 1_000
        ? `$${Math.round(n / 1_000)}k`
        : `$${Math.round(n)}`;

  return (
    <div className={`grid grid-cols-1 ${compact ? "xl:grid-cols-2" : "lg:grid-cols-2"} gap-5`}>
      {/* CHART 1: Competitor Threat x Signal Velocity Matrix */}
      <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden flex flex-col">
        <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="h-4 w-4 text-[#C2410C] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-[15px] font-medium text-[#111110] truncate">
                Competitor Threat × Signal Velocity Matrix
              </h3>
              <p className="font-mono text-[10px] text-[#78716C] truncate">
                Observed signals &amp; snapshots vs. win-loss threat / materiality
              </p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-[#57534E] tabular-nums shrink-0">
            {matrixPoints.length} tracked
          </span>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          {matrixPoints.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FAFAF7] px-4 py-8 text-center space-y-1.5">
              <p className="text-xs font-medium text-[#111110]">
                No competitors tracked yet (0 data points).
              </p>
              <p className="text-[11px] text-[#78716C] max-w-sm mx-auto">
                Add competitors and poll live sources or log closed win-loss deals to populate the Threat × Velocity matrix.
              </p>
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 420 220"
                  className="w-full h-auto max-h-[230px]"
                  role="img"
                  aria-label="Competitor Threat vs Signal Velocity Matrix"
                >
                  {/* Quadrant background */}
                  <rect x="48" y="14" width="352" height="168" fill="#FAFAF7" stroke="#E5E2DC" strokeWidth="1" />
                  {/* High-threat top-right quadrant highlight */}
                  <rect x="224" y="14" width="176" height="84" fill="#FEF2F2" opacity="0.55" />

                  {/* Mid-point quadrant hairlines */}
                  <line x1="224" y1="14" x2="224" y2="182" stroke="#D6D3CD" strokeDasharray="3 3" strokeWidth="1" />
                  <line x1="48" y1="98" x2="400" y2="98" stroke="#D6D3CD" strokeDasharray="3 3" strokeWidth="1" />

                  {/* Quadrant labels */}
                  <text x="54" y="26" fontSize="8.5" fill="#78716C" fontFamily="monospace">
                    HIGH THREAT · LOW VELOCITY
                  </text>
                  <text x="230" y="26" fontSize="8.5" fill="#B91C1C" fontFamily="monospace" fontWeight="600">
                    CRITICAL THREAT · ACTIVE
                  </text>
                  <text x="54" y="176" fontSize="8.5" fill="#78716C" fontFamily="monospace">
                    MONITORING BASELINE
                  </text>
                  <text x="230" y="176" fontSize="8.5" fill="#57534E" fontFamily="monospace">
                    NOISY · LOW DEAL LOSS
                  </text>

                  {/* Y-axis ticks */}
                  {[0, 50, 100].map((v) => {
                    const y = 182 - (v / 100) * 168;
                    return (
                      <g key={v}>
                        <text x="42" y={y + 3} textAnchor="end" fontSize="9" fill="#78716C" fontFamily="monospace">
                          {v}
                        </text>
                      </g>
                    );
                  })}

                  {/* X-axis ticks */}
                  {[0, Math.ceil(maxVelocity / 2), maxVelocity].map((v, idx) => {
                    const x = 48 + (v / maxVelocity) * 352;
                    return (
                      <text key={idx} x={x} y="197" textAnchor="middle" fontSize="9" fill="#78716C" fontFamily="monospace">
                        {v}
                      </text>
                    );
                  })}

                  {/* Axis titles */}
                  <text x="224" y="213" textAnchor="middle" fontSize="9.5" fill="#57534E" fontFamily="monospace">
                    OBSERVED SIGNAL VELOCITY (EVENTS + SNAPSHOTS)
                  </text>
                  <text
                    x="13"
                    y="98"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#57534E"
                    fontFamily="monospace"
                    transform="rotate(-90 13 98)"
                  >
                    THREAT / IMPACT (0-100)
                  </text>

                  {/* Competitor data nodes */}
                  {matrixPoints.map((pt) => {
                    const cx = 56 + (pt.signalVelocity / maxVelocity) * 336;
                    const cy = 174 - (pt.threatScore / 100) * 152;
                    const isSelected = selectedPoint?.id === pt.id;
                    const isCritical = pt.threatScore >= 50 && pt.signalVelocity >= maxVelocity * 0.45;
                    const fill = isCritical
                      ? "#B91C1C"
                      : pt.threatScore >= 50
                        ? "#C2410C"
                        : "#111110";
                    const r = isSelected ? 7.5 : 5.5;

                    return (
                      <g
                        key={pt.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedPointId(pt.id)}
                        onMouseEnter={() => setSelectedPointId(pt.id)}
                      >
                        {isSelected && (
                          <circle cx={cx} cy={cy} r={12} fill={fill} opacity={0.14} />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={fill}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                        <text
                          x={cx}
                          y={cy - 10}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight={isSelected ? "700" : "500"}
                          fill="#111110"
                        >
                          {pt.name.slice(0, 16)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {selectedPoint && (
                <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#111110]">{selectedPoint.name}</span>
                    <span className="ml-2 font-mono text-[10px] uppercase text-[#78716C]">
                      {selectedPoint.tier}
                    </span>
                    <div className="text-[10.5px] text-[#57534E] truncate">
                      Primary driver: {selectedPoint.topDriver}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[10.5px] tabular-nums shrink-0">
                    <span className="text-[#111110]">
                      Signals: <strong>{selectedPoint.signalVelocity}</strong>
                    </span>
                    <span className={selectedPoint.threatScore >= 50 ? "text-[#B91C1C]" : "text-[#57534E]"}>
                      Threat: <strong>{selectedPoint.threatScore}/100</strong>
                    </span>
                    <span className="text-[#57534E]">
                      {selectedPoint.wins}W/{selectedPoint.losses}L
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* CHART 2: Win-Loss Reason Breakdown Bar Chart */}
      <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden flex flex-col">
        <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="h-4 w-4 text-[#111110] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-[15px] font-medium text-[#111110] truncate">
                Win-Loss Reason Breakdown
              </h3>
              <p className="font-mono text-[10px] text-[#78716C] truncate">
                Verified closed-won vs. closed-lost deals from /api/winloss
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] p-0.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setBarMode("reason")}
              className={`rounded-[3px] px-2 py-0.5 transition ${
                barMode === "reason"
                  ? "bg-[#111110] text-[#FFFFFF]"
                  : "text-[#57534E] hover:text-[#111110]"
              }`}
            >
              By Reason
            </button>
            <button
              type="button"
              onClick={() => setBarMode("competitor")}
              className={`rounded-[3px] px-2 py-0.5 transition ${
                barMode === "competitor"
                  ? "bg-[#111110] text-[#FFFFFF]"
                  : "text-[#57534E] hover:text-[#111110]"
              }`}
            >
              By Rival
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          {barRows.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FAFAF7] px-4 py-8 text-center space-y-1.5">
              <p className="text-xs font-medium text-[#111110]">
                No win-loss records logged yet (0 deals).
              </p>
              <p className="text-[11px] text-[#78716C] max-w-sm mx-auto">
                Log closed-won or closed-lost deals (or import a CRM CSV) in Strategy Ops to visualize verified win/loss objections.
              </p>
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 420 ${Math.max(120, barRows.length * 30 + 24)}`}
                  className="w-full h-auto"
                  role="img"
                  aria-label="Win-Loss Reason Breakdown Bar Chart"
                >
                  {barRows.map((row, idx) => {
                    const y = 12 + idx * 30;
                    const barAreaWidth = 215;
                    const total = row.wins + row.losses;
                    const winW = total > 0 ? (row.wins / maxBarTotal) * barAreaWidth : 0;
                    const lossW = total > 0 ? (row.losses / maxBarTotal) * barAreaWidth : 0;

                    return (
                      <g key={row.label}>
                        <text
                          x="130"
                          y={y + 13}
                          textAnchor="end"
                          fontSize="10"
                          fill="#111110"
                          fontWeight="500"
                        >
                          {row.label.length > 20 ? `${row.label.slice(0, 19)}…` : row.label}
                        </text>
                        <rect
                          x="138"
                          y={y + 2}
                          width={barAreaWidth}
                          height={15}
                          rx="3"
                          fill="#F3F2EE"
                        />
                        {winW > 0 && (
                          <rect
                            x="138"
                            y={y + 2}
                            width={Math.max(3, winW)}
                            height={15}
                            rx="2"
                            fill="#166534"
                          />
                        )}
                        {lossW > 0 && (
                          <rect
                            x={138 + winW}
                            y={y + 2}
                            width={Math.max(3, lossW)}
                            height={15}
                            rx="2"
                            fill="#B91C1C"
                          />
                        )}
                        <text
                          x="360"
                          y={y + 13}
                          fontSize="9.5"
                          fill="#57534E"
                          fontFamily="monospace"
                        >
                          {row.wins}W / {row.losses}L
                          {row.arrAtRiskUsd > 0 ? ` · ${fmtUsd(row.arrAtRiskUsd)}` : ""}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DC] pt-2.5 font-mono text-[10px] text-[#78716C] tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#166534]">
                    <span className="h-2 w-2 rounded-[2px] bg-[#166534]" />
                    Won / Expanded
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
                    <span className="h-2 w-2 rounded-[2px] bg-[#B91C1C]" />
                    Lost / Churned
                  </span>
                </div>
                <span className="inline-flex items-center gap-1">
                  <Info className="h-3 w-3" />
                  {records.length} real record(s)
                </span>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
