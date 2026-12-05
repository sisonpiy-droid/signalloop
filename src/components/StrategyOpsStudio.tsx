"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  Globe,
  Hash,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  StopCircle,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { SignalLoopVisualsV5 } from "./SignalLoopVisualsV5";
import type { AnalysisResult, SignalCategory } from "@/lib/agent/types";
import type {
  CompetitorWinRateAttribution,
  DealOutcome,
  LossDriverCategory,
  RivalSignalInput,
  StrategicInferenceEvaluation,
  WinLossCorrelationReport,
  WinLossRecord,
} from "@/lib/agent/winLossEngine";
import type {
  DecisionJournalEntry,
  ExperimentStatus,
  OutcomeVerdict,
  PersistedSnapshotEntry,
  StrategicExperiment,
} from "@/lib/agent/experiments";
import type { ImpactSummary } from "@/lib/platform/outcomes";
import type { MetricBasis, UxLayer } from "@/lib/platform/types";
import { openEvidenceInspector } from "@/components/platform/AscensionPlatformDock";

interface StrategyOpsStudioProps {
  result: AnalysisResult;
  uxLayer: UxLayer;
  tenantRefreshKey?: number;
}

type StudioTab = "winloss" | "experiments" | "snapshots";

const DRIVER_LABELS: Record<LossDriverCategory, string> = {
  pricing: "Pricing & Discounting",
  feature: "Product / Feature Depth",
  reliability: "Reliability & SLA",
  security_compliance: "Security & Compliance",
  packaging: "Packaging & Tier Gates",
  support: "Support & Onboarding",
  ux_workflow: "UX & Workflow Speed",
  other: "Other",
};

const OUTCOME_BADGE: Record<DealOutcome, string> = {
  won: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
  expanded: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
  lost: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  churned: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  feedback: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
};

const STATUS_BADGE: Record<ExperimentStatus, string> = {
  proposed: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  approved: "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]",
  running: "border-[#111110] bg-[#111110] text-[#FFFFFF]",
  evaluated: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
  stopped: "border-[#E5E2DC] bg-[#F3F2EE] text-[#57534E]",
};

const PRESSURE_BADGE: Record<string, string> = {
  critical: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  elevated: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  moderate: "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]",
  favorable: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
  insufficient_data: "border-[#E5E2DC] bg-[#F3F2EE] text-[#57534E]",
};

function fmtUsd(val: number): string {
  if (!val) return "$0";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${Math.round(val / 1_000)}k`;
  return `$${val.toLocaleString("en-US")}`;
}

export function StrategyOpsStudio({
  result,
  uxLayer,
  tenantRefreshKey = 0,
}: StrategyOpsStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>("winloss");
  const [loading, setLoading] = useState(true);
  const [orgName, setOrgName] = useState("Workspace");
  const [role, setRole] = useState("admin");
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const primaryScenarioRival =
    result.headlinePattern.competitorsInvolved[0] ||
    result.materialSignals[0]?.competitor ||
    "";

  // Win-Loss State
  const [winLossRecords, setWinLossRecords] = useState<WinLossRecord[]>([]);
  const [analysis, setAnalysis] = useState<WinLossCorrelationReport | null>(null);
  const [showWinLossForm, setShowWinLossForm] = useState(uxLayer !== "executive");
  const [ingestMode, setIngestMode] = useState<"structured" | "raw" | "csv">("structured");
  const [wlAccount, setWlAccount] = useState("");
  const [wlCompetitor, setWlCompetitor] = useState(primaryScenarioRival);
  const [wlOutcome, setWlOutcome] = useState<DealOutcome>("lost");
  const [wlValue, setWlValue] = useState("45000");
  const [wlSegment, setWlSegment] = useState("Enterprise");
  const [wlDriver, setWlDriver] = useState<LossDriverCategory>("pricing");
  const [wlNote, setWlNote] = useState("");
  const [wlSourceRef, setWlSourceRef] = useState("CRM Deal Debrief");
  const [rawNotesText, setRawNotesText] = useState("");
  const [csvText, setCsvText] = useState("");
  const [submittingWl, setSubmittingWl] = useState(false);

  // Interactive SVG Chart & 1-Click Experiment Conversion State
  const [chartScope, setChartScope] = useState<"all" | "active">("all");
  const [hoveredChartComp, setHoveredChartComp] = useState<string | null>(null);
  const [selectedChartComp, setSelectedChartComp] = useState<string | null>(null);
  const [convertingCompetitor, setConvertingCompetitor] = useState<string | null>(null);
  const [highlightedExpId, setHighlightedExpId] = useState<string | null>(null);

  // Strategic Inference Gate Checker
  const [claimCompetitor, setClaimCompetitor] = useState(primaryScenarioRival);
  const [claimDriver, setClaimDriver] = useState<LossDriverCategory>("pricing");
  const [claimAction, setClaimAction] = useState(
    "Launch targeted fee-waiver pricing counter-experiment"
  );
  const [claimResult, setClaimResult] = useState<StrategicInferenceEvaluation | null>(null);
  const [checkingClaim, setCheckingClaim] = useState(false);

  // Experiments & Decision Journal State
  const [experiments, setExperiments] = useState<StrategicExperiment[]>([]);
  const [decisionJournal, setDecisionJournal] = useState<DecisionJournalEntry[]>([]);
  const [snapshots, setSnapshots] = useState<PersistedSnapshotEntry[]>([]);
  const [outcomeSummary, setOutcomeSummary] = useState<ImpactSummary | null>(null);
  const [showExpForm, setShowExpForm] = useState(false);
  const [showDecForm, setShowDecForm] = useState(false);

  // Experiment Create Form
  const [expTitle, setExpTitle] = useState("");
  const [expHypothesis, setExpHypothesis] = useState("");
  const [expCompetitor, setExpCompetitor] = useState(primaryScenarioRival);
  const [expRivalRef, setExpRivalRef] = useState(result.headlinePattern.name);
  const [expOwner, setExpOwner] = useState("Head of PMM");
  const [expTargetMetric, setExpTargetMetric] = useState("");
  const [expBaseline, setExpBaseline] = useState("");
  const [expCausalDesign, setExpCausalDesign] = useState<
    "controlled_split" | "pre_post_observational" | "correlational_only"
  >("pre_post_observational");
  const [expConfounders, setExpConfounders] = useState("");
  const [submittingExp, setSubmittingExp] = useState(false);

  // Experiment Evaluation Inline Form
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [evalActualValue, setEvalActualValue] = useState("");
  const [evalVerdict, setEvalVerdict] = useState<OutcomeVerdict>("validated");
  const [evalBasis, setEvalBasis] = useState<MetricBasis>("measured");
  const [evalLessons, setEvalLessons] = useState("");
  const [updatingExpId, setUpdatingExpId] = useState<string | null>(null);

  // Decision Journal Create Form
  const [decTitle, setDecTitle] = useState("");
  const [decCompetitor, setDecCompetitor] = useState(primaryScenarioRival);
  const [decSummary, setDecSummary] = useState("");
  const [decRationale, setDecRationale] = useState("");
  const [decAlts, setDecAlts] = useState("");
  const [decReviewDate, setDecReviewDate] = useState("");
  const [submittingDec, setSubmittingDec] = useState(false);

  // Live Snapshot Capture Form
  const [snapUrl, setSnapUrl] = useState("");
  const [snapComp, setSnapComp] = useState("");
  const [snapCat, setSnapCat] = useState<SignalCategory>("pricing");
  const [capturingSnap, setCapturingSnap] = useState(false);

  const flash = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setBanner({ text, tone });
    setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

  const activeRivalSignals: RivalSignalInput[] = useMemo(
    () =>
      result.materialSignals.map((s) => ({
        id: s.id,
        competitor: s.competitor,
        category: s.category,
        field: s.field,
        summary: s.rationale,
        materialityScore: s.materialityScore,
      })),
    [result.materialSignals]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [wlRes, expRes] = await Promise.all([
        fetch("/api/winloss", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "correlate",
            rivalSignals: activeRivalSignals,
          }),
        }),
        fetch("/api/experiments"),
      ]);

      if (wlRes.ok) {
        const wlData = (await wlRes.json()) as {
          records: WinLossRecord[];
          analysis: WinLossCorrelationReport;
        };
        setWinLossRecords(wlData.records ?? []);
        setAnalysis(wlData.analysis ?? null);
      }

      if (expRes.ok) {
        const expData = (await expRes.json()) as {
          orgName: string;
          role: string;
          experiments: StrategicExperiment[];
          decisionJournal: DecisionJournalEntry[];
          snapshots: PersistedSnapshotEntry[];
          outcomeSummary: ImpactSummary;
        };
        setOrgName(expData.orgName || "Workspace");
        setRole(expData.role || "admin");
        setExperiments(expData.experiments ?? []);
        setDecisionJournal(expData.decisionJournal ?? []);
        setSnapshots(expData.snapshots ?? []);
        setOutcomeSummary(expData.outcomeSummary ?? null);
      }
    } catch {
      flash("Unable to load persisted Strategy Ops records.", "err");
    } finally {
      setLoading(false);
    }
  }, [activeRivalSignals, flash]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, tenantRefreshKey]);

  useEffect(() => {
    if (uxLayer !== "executive") {
      setShowWinLossForm(true);
    }
  }, [uxLayer]);

  const handleIngestWinLoss = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWl(true);
    try {
      const payload =
        ingestMode === "csv"
          ? {
              action: "ingest_csv",
              csvText,
              defaultCompetitor: wlCompetitor,
              defaultSegment: wlSegment,
              rivalSignals: activeRivalSignals,
            }
          : ingestMode === "raw"
            ? {
                action: "ingest_batch",
                rawNotesText,
                defaultCompetitor: wlCompetitor,
                defaultSegment: wlSegment,
                rivalSignals: activeRivalSignals,
              }
            : {
                action: "ingest",
                accountName: wlAccount || "Enterprise Prospect",
                competitor: wlCompetitor,
                outcome: wlOutcome,
                dealValueUsd: Number(wlValue) || 0,
                segment: wlSegment,
                driverCategory: wlDriver,
                rawNote: wlNote,
                sourceRef: wlSourceRef,
                rivalSignals: activeRivalSignals,
              };

      const res = await fetch("/api/winloss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Win-loss ingestion failed.", "err");
        return;
      }
      setWinLossRecords(data.records ?? []);
      setAnalysis(data.analysis ?? null);
      if (ingestMode === "csv") {
        setCsvText("");
        flash(
          `Imported ${data.ingestedCount} CSV/Gong win-loss row(s), created ${data.evidenceIds?.length ?? 0} EvidenceRecord(s), and updated entity memory.`
        );
      } else if (ingestMode === "raw") {
        setRawNotesText("");
        flash(
          `Ingested ${data.ingestedCount} win-loss record(s), created ${data.evidenceIds?.length ?? 0} EvidenceRecord(s), and updated entity memory.`
        );
      } else {
        setWlAccount("");
        setWlNote("");
        flash(
          `Persisted win-loss record (${data.record?.id}) with traceable evidence ${data.evidence?.id}.`
        );
      }
    } catch {
      flash("Network error reaching /api/winloss. Please retry.", "err");
    } finally {
      setSubmittingWl(false);
    }
  };

  const handleCheckInference = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingClaim(true);
    try {
      const res = await fetch("/api/winloss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate_inference",
          rivalSignals: activeRivalSignals,
          inference: {
            competitor: claimCompetitor,
            claimedDriver: claimDriver,
            proposedAction: claimAction,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Claim check failed.", "err");
        return;
      }
      setClaimResult(data.evaluation);
    } catch {
      flash("Network error validating strategic claim.", "err");
    } finally {
      setCheckingClaim(false);
    }
  };

  const handleCreateExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingExp(true);
    try {
      const res = await fetch("/api/experiments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "experiment",
          title: expTitle,
          hypothesis: expHypothesis,
          competitor: expCompetitor,
          rivalMoveRef: expRivalRef,
          owner: expOwner,
          targetMetric: expTargetMetric,
          baselineValue: expBaseline,
          causalDesign: expCausalDesign,
          confounders: expConfounders
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Failed to create experiment.", "err");
        return;
      }
      setExperiments((prev) => [data.experiment, ...prev]);
      setExpTitle("");
      setExpHypothesis("");
      setExpTargetMetric("");
      setExpBaseline("");
      setShowExpForm(false);
      flash(`Created Strategic Experiment "${data.experiment.title}" (status: proposed).`);
    } catch {
      flash("Network error reaching /api/experiments.", "err");
    } finally {
      setSubmittingExp(false);
    }
  };

  const handleUpdateExperimentStatus = async (
    id: string,
    status: ExperimentStatus
  ) => {
    setUpdatingExpId(id);
    try {
      const res = await fetch("/api/experiments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "experiment", id, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Experiment update failed.", "err");
        return;
      }
      setExperiments((prev) =>
        prev.map((ex) => (ex.id === id ? data.experiment : ex))
      );
      if (data.outcomeSummary) setOutcomeSummary(data.outcomeSummary);
      flash(`Experiment transitioned to ${status.toUpperCase()}.`);
    } catch {
      flash("Network error updating experiment status.", "err");
    } finally {
      setUpdatingExpId(null);
    }
  };

  const handleSubmitEvaluation = async (e: React.FormEvent, expId: string) => {
    e.preventDefault();
    setUpdatingExpId(expId);
    try {
      const res = await fetch("/api/experiments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "experiment",
          id: expId,
          status: "evaluated",
          actualValue: evalActualValue,
          outcomeVerdict: evalVerdict,
          metricBasis: evalBasis,
          lessonsLearned: evalLessons,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Failed to log experiment outcome.", "err");
        return;
      }
      setExperiments((prev) =>
        prev.map((ex) => (ex.id === expId ? data.experiment : ex))
      );
      if (data.outcomeSummary) setOutcomeSummary(data.outcomeSummary);
      setEvaluatingId(null);
      setEvalActualValue("");
      setEvalLessons("");
      flash(
        `Outcome logged to Loop E (${data.outcomeRecord?.id ?? "persisted"}) & lessons written to Org Memory.`
      );
    } catch {
      flash("Network error logging experiment evaluation.", "err");
    } finally {
      setUpdatingExpId(null);
    }
  };

  const handleCreateDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDec(true);
    try {
      const res = await fetch("/api/experiments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "decision",
          title: decTitle,
          competitor: decCompetitor,
          decision: decSummary,
          rationale: decRationale,
          alternativesConsidered: decAlts
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean),
          reviewDate: decReviewDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Failed to log decision.", "err");
        return;
      }
      setDecisionJournal((prev) => [data.decision, ...prev]);
      setDecTitle("");
      setDecSummary("");
      setDecRationale("");
      setDecAlts("");
      setShowDecForm(false);
      flash("Decision Journal entry persisted & indexed in procedural memory.");
    } catch {
      flash("Network error logging decision entry.", "err");
    } finally {
      setSubmittingDec(false);
    }
  };

  const handleCaptureSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapUrl.trim()) return;
    setCapturingSnap(true);
    try {
      const normalized = /^https?:\/\//i.test(snapUrl.trim())
        ? snapUrl.trim()
        : `https://${snapUrl.trim()}`;
      const res = await fetch("/api/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: normalized,
          competitor: snapComp.trim() || undefined,
          category: snapCat,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || "Snapshot capture failed.", "err");
        return;
      }
      if (data.deduplicated) {
        flash(
          `Duplicate announcement suppressed (${data.duplicateReason}; ${data.suppressedCount}x suppressed against ${data.duplicateOfId}).`
        );
      } else {
        flash(
          `Captured & persisted longitudinal snapshot (${data.persistedEntry?.contentHash?.slice(0, 12)}).`
        );
      }
      setSnapUrl("");
      setSnapComp("");
      await loadAll();
    } catch {
      flash("Network error reaching /api/snapshot.", "err");
    } finally {
      setCapturingSnap(false);
    }
  };

  const totalSuppressedDuplicates = useMemo(
    () => snapshots.reduce((sum, s) => sum + (s.duplicateSuppressedCount || 0), 0),
    [snapshots]
  );

  const activeScenarioCompetitorKeys = useMemo(
    () =>
      new Set(
        result.materialSignals.map((s) => s.competitor.trim().toLowerCase())
      ),
    [result.materialSignals]
  );

  const chartRivals = useMemo(() => {
    const all = analysis?.competitorAttributions ?? [];
    if (chartScope === "active") {
      const activeOnly = all.filter((c) =>
        activeScenarioCompetitorKeys.has(c.competitor.trim().toLowerCase())
      );
      return activeOnly.length > 0 ? activeOnly : all;
    }
    return all;
  }, [analysis, chartScope, activeScenarioCompetitorKeys]);

  const focusedChartRival = useMemo(() => {
    if (chartRivals.length === 0) return null;
    const key = hoveredChartComp ?? selectedChartComp;
    if (key) {
      const found = chartRivals.find((c) => c.competitor === key);
      if (found) return found;
    }
    return chartRivals[0];
  }, [chartRivals, hoveredChartComp, selectedChartComp]);

  const findEvidenceQueryForCompetitor = useCallback(
    (competitor: string): string => {
      const norm = competitor.trim().toLowerCase();
      const matchedRec = winLossRecords.find(
        (r) => r.competitor.trim().toLowerCase() === norm && r.evidenceId
      );
      if (matchedRec?.evidenceId) return matchedRec.evidenceId;
      const matchedSnap = snapshots.find(
        (s) => s.competitor.trim().toLowerCase() === norm && s.evidenceId
      );
      if (matchedSnap?.evidenceId) return matchedSnap.evidenceId;
      return competitor;
    },
    [winLossRecords, snapshots]
  );

  const buildExperimentFromRival = useCallback(
    (comp: CompetitorWinRateAttribution) => {
      const topCorrelated =
        comp.correlatedSignals.find(
          (s) => s.correlationStatus === "corroborated_threat"
        ) ?? comp.correlatedSignals[0];
      const topLossDriver = comp.topVerifiedLossDrivers[0];
      const topWinTheme = comp.topWinThemes[0];
      const matchedSignal = result.materialSignals.find(
        (s) =>
          s.competitor.trim().toLowerCase() ===
          comp.competitor.trim().toLowerCase()
      );

      const isCorroboratedThreat =
        topCorrelated?.correlationStatus === "corroborated_threat";
      const isCounterEvidenced =
        topCorrelated?.correlationStatus === "counter_evidenced";

      const rivalMoveRef = topCorrelated
        ? `${comp.competitor} ${topCorrelated.rivalCategory}: ${topCorrelated.rivalField}`
        : matchedSignal
          ? `${comp.competitor} ${matchedSignal.category}: ${matchedSignal.field}`
          : `${comp.competitor} Win-Loss Attribution (${comp.wins}W/${comp.losses}L)`;

      let title: string;
      let hypothesis: string;
      let targetMetric: string;

      if (isCorroboratedThreat && topLossDriver) {
        title = `Counter ${comp.competitor} ${DRIVER_LABELS[topLossDriver.driver]} Wedge`;
        hypothesis = `Targeting accounts impacted by ${comp.competitor}'s ${topCorrelated.rivalField} (${topLossDriver.count} corroborated closed-lost deal(s), ${fmtUsd(topLossDriver.lostArrUsd)} lost ARR) with a structured ${DRIVER_LABELS[topLossDriver.driver].toLowerCase()} counter-offer will lift win rate without eroding core unit margins.`;
        const targetWr = Math.min(80, Math.round((comp.winRatePct ?? 45) + 15));
        targetMetric = `Lift win rate vs ${comp.competitor} from ${comp.winRatePct ?? 0}% to >= ${targetWr}% in 30d`;
      } else if (isCounterEvidenced && topWinTheme) {
        title = `Press ${DRIVER_LABELS[topWinTheme.driver]} Advantage vs ${comp.competitor}`;
        hypothesis = `Capitalizing on ${comp.competitor}'s ${topCorrelated.rivalField} by leading sales bake-offs with verified ${DRIVER_LABELS[topWinTheme.driver].toLowerCase()} proof (${comp.wins} head-to-head wins, ${fmtUsd(comp.totalWonArrUsd)} won ARR) will expand displacement share while holding price flat.`;
        targetMetric = `Sustain >= ${Math.max(80, Math.round(comp.winRatePct ?? 75))}% win rate vs ${comp.competitor} & +15% switch pipeline`;
      } else if (topLossDriver) {
        title = `Targeted ${DRIVER_LABELS[topLossDriver.driver]} Defense vs ${comp.competitor}`;
        hypothesis = `Running a controlled field counter-play addressing ${DRIVER_LABELS[topLossDriver.driver].toLowerCase()} objections against ${comp.competitor} (${topLossDriver.count} loss(es), ${fmtUsd(topLossDriver.lostArrUsd)} lost ARR) will improve competitive conversion while holding list price flat.`;
        targetMetric = `Cut ${comp.competitor} ${topLossDriver.driver.replace(/_/g, " ")} losses by 50% in 30d`;
      } else {
        title = `Proactive Win-Theme Switch Campaign vs ${comp.competitor}`;
        hypothesis = `Packaging our proven ${topWinTheme ? DRIVER_LABELS[topWinTheme.driver].toLowerCase() : "reliability"} differentiation into a 30-day switch campaign against ${comp.competitor} will capture displaced pipeline without price concessions.`;
        targetMetric = `Win >= 70% of competitive evaluations vs ${comp.competitor} over 30d`;
      }

      const baselineValue =
        comp.winRatePct !== null
          ? `${comp.winRatePct}% win rate (${comp.wins}W/${comp.losses}L · ${fmtUsd(comp.totalWonArrUsd)} won / ${fmtUsd(comp.totalLostArrUsd)} lost)`
          : `${comp.wins}W/${comp.losses}L baseline (${fmtUsd(comp.totalWonArrUsd)} won)`;

      return {
        title,
        hypothesis,
        competitor: comp.competitor,
        rivalMoveRef,
        owner: "Head of PMM",
        targetMetric,
        baselineValue,
      };
    },
    [result.materialSignals]
  );

  const handleConvertRivalToExperiment = useCallback(
    async (comp: CompetitorWinRateAttribution) => {
      setConvertingCompetitor(comp.competitor);
      const draft = buildExperimentFromRival(comp);
      // Pre-populate form state so the draft is preserved even if edited later
      setExpTitle(draft.title);
      setExpHypothesis(draft.hypothesis);
      setExpCompetitor(draft.competitor);
      setExpRivalRef(draft.rivalMoveRef);
      setExpOwner(draft.owner);
      setExpTargetMetric(draft.targetMetric);
      setExpBaseline(draft.baselineValue);

      try {
        const res = await fetch("/api/experiments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "experiment",
            ...draft,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setShowExpForm(true);
          setActiveTab("experiments");
          flash(data.error || "Pre-populated experiment draft; review and submit.", "err");
          return;
        }
        setExperiments((prev) => [data.experiment, ...prev]);
        setHighlightedExpId(data.experiment.id);
        setTimeout(() => {
          setHighlightedExpId((prev) =>
            prev === data.experiment.id ? null : prev
          );
        }, 6500);
        setShowExpForm(false);
        setActiveTab("experiments");
        flash(
          `Converted ${comp.competitor} signal into Tracked Experiment "${data.experiment.title}" (status: proposed).`
        );
      } catch {
        setShowExpForm(true);
        setActiveTab("experiments");
        flash(
          "Network error submitting experiment — form pre-filled on Experiments tab.",
          "err"
        );
      } finally {
        setConvertingCompetitor(null);
      }
    },
    [buildExperimentFromRival, flash]
  );

  const inputCls =
    "w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Studio Header */}
      <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="h-[2px] w-full bg-[#C2410C]" />
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#C2410C]">
                  <FlaskConical className="h-3 w-3" />
                  Strategy Ops Studio
                </span>
                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] text-[#57534E]">
                  {orgName} · {role.toUpperCase()}
                </span>
                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] text-[#78716C]">
                  Depth: {uxLayer.toUpperCase()}
                </span>
              </div>
              <h1 className="font-display text-[22px] sm:text-[24px] font-medium tracking-[-0.02em] text-[#111110] leading-snug">
                Win-Loss Attribution, Strategic Experiments &amp; Longitudinal Snapshot Timeline
              </h1>
              <p className="text-xs text-[#57534E] max-w-3xl">
                Correlate live competitor signals from the War Room against real closed-won/lost deals,
                block unsupported reactive plays, track hypothesis-driven experiments into Loop E, and
                audit SHA-256 deduplicated competitor page history.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#C2410C]" : "text-[#57534E]"}`} />
              Refresh Org Store
            </button>
          </div>

          {/* Executive KPI Strip */}
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Head-to-Head Win Rate
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-[#111110] tabular-nums">
                  {analysis?.overallWinRatePct !== null && analysis?.overallWinRatePct !== undefined
                    ? `${analysis.overallWinRatePct}%`
                    : "—"}
                </span>
                <span className="font-mono text-[10px] font-medium text-[#166534]">
                  {fmtUsd(analysis?.totalWonArrUsd ?? 0)} won
                </span>
                <span className="font-mono text-[10px] font-medium text-[#B91C1C]">
                  {fmtUsd(analysis?.totalLostArrUsd ?? 0)} lost
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#78716C]">
                {analysis?.decidedDeals ?? 0} decided deal(s) · {analysis?.totalRecords ?? 0} total logs
              </div>
            </div>

            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Inference Guard Alerts
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-[#B45309] tabular-nums">
                  {analysis?.unsupportedInferences.length ?? 0}
                </span>
                <span className="font-mono text-[10px] text-[#57534E]">
                  reactive moves gated
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#78716C]">
                Requires &ge;3 losses before price cuts
              </div>
            </div>

            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Experiments &amp; Loop E
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-[#C2410C] tabular-nums">
                  {experiments.length}
                </span>
                <span className="font-mono text-[10px] font-medium text-[#166534]">
                  {outcomeSummary?.measuredCount ?? 0} measured
                </span>
                <span className="font-mono text-[10px] text-[#57534E]">
                  · {decisionJournal.length} decisions
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#78716C]">
                {outcomeSummary?.acceptanceRatePct !== null &&
                outcomeSummary?.acceptanceRatePct !== undefined
                  ? `${outcomeSummary.acceptanceRatePct}% play acceptance rate`
                  : "Log actuals to close Loop E"}
              </div>
            </div>

            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Longitudinal Snapshots
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-[#111110] tabular-nums">
                  {snapshots.length}
                </span>
                <span className="font-mono text-[10px] font-medium text-[#166534]">
                  {totalSuppressedDuplicates} dupes suppressed
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#78716C]">
                SHA-256 content + announcement dedup
              </div>
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-[#E5E2DC] pt-3 -mb-5">
            {(
              [
                {
                  id: "winloss",
                  label: "Win-Loss & Attribution",
                  count: winLossRecords.length,
                  icon: Scale,
                },
                {
                  id: "experiments",
                  label: "Experiments & Decision Journal",
                  count: experiments.length + decisionJournal.length,
                  icon: FlaskConical,
                },
                {
                  id: "snapshots",
                  label: "Longitudinal Snapshot Timeline",
                  count: snapshots.length,
                  icon: Hash,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium transition ${
                    active
                      ? "border-[#C2410C] text-[#111110]"
                      : "border-transparent text-[#57534E] hover:text-[#111110]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-[#C2410C]" : "text-[#78716C]"}`} />
                  <span>{t.label}</span>
                  <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.2 font-mono text-[10px] text-[#57534E] tabular-nums">
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {banner && (
        <div
          className={`rounded-[6px] border px-4 py-2.5 text-xs flex items-center gap-2 ${
            banner.tone === "ok"
              ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
          }`}
        >
          {banner.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* ==================== TAB 1: WIN-LOSS & ATTRIBUTION ==================== */}
      {activeTab === "winloss" && (
        <div className="space-y-5">
          {/* Interactive SVG Horizontal Competitor Win-Rate & Revenue Impact Bar Chart */}
          {analysis && chartRivals.length > 0 && (() => {
            const headerH = 40;
            const rowH = 68;
            const footerH = 24;
            const svgHeight = headerH + chartRivals.length * rowH + footerH;
            const barStartX = 192;
            const barMaxW = 336;
            const arrStartX = 602;
            const arrMaxW = 192;
            const maxArr = Math.max(
              1,
              ...chartRivals.map((c) => Math.max(c.totalWonArrUsd, c.totalLostArrUsd))
            );
            const activeCount = (analysis.competitorAttributions ?? []).filter((c) =>
              activeScenarioCompetitorKeys.has(c.competitor.trim().toLowerCase())
            ).length;

            return (
              <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#57534E]" />
                      <h2 className="font-display text-[17px] font-medium text-[#111110]">
                        Competitor Win-Rate vs Signal Pressure &amp; Revenue Impact
                      </h2>
                      <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[9.5px] text-[#57534E]">
                        INTERACTIVE SVG
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#57534E]">
                      Compare head-to-head win rate (%) and signal pressure index against closed-won vs closed-lost ARR — click any rival row to lock &amp; inspect
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeCount > 0 && activeCount < analysis.competitorAttributions.length && (
                      <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => setChartScope("all")}
                          className={`rounded-[4px] px-2 py-1 transition ${
                            chartScope === "all"
                              ? "bg-[#FFFFFF] text-[#111110] font-semibold"
                              : "text-[#57534E] hover:text-[#111110]"
                          }`}
                        >
                          All Rivals ({analysis.competitorAttributions.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartScope("active")}
                          className={`rounded-[4px] px-2 py-1 transition ${
                            chartScope === "active"
                              ? "bg-[#FFFFFF] text-[#C2410C] font-semibold"
                              : "text-[#57534E] hover:text-[#111110]"
                          }`}
                        >
                          Active War Room ({activeCount})
                        </button>
                      </div>
                    )}
                    <div className="hidden sm:flex items-center gap-3 font-mono text-[10px] text-[#57534E]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[#166534]" />
                        Won ARR
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[#B91C1C]" />
                        Lost ARR
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rotate-45 bg-[#C2410C]" />
                        Pressure
                      </span>
                    </div>
                  </div>
                </div>

                {/* SVG Canvas */}
                <div className="overflow-x-auto rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-2">
                  <svg
                    viewBox={`0 0 880 ${svgHeight}`}
                    className="w-full min-w-[660px] h-auto block font-mono"
                    role="img"
                    aria-label="Horizontal competitor win-rate, signal pressure, and closed-won vs closed-lost ARR bar chart"
                  >
                    {/* Column Headers */}
                    <text x="16" y="16" fill="#57534E" fontSize="9.5" fontWeight="600">
                      RIVAL / RECORD
                    </text>
                    <text x={barStartX} y="16" fill="#111110" fontSize="9.5" fontWeight="600">
                      HEAD-TO-HEAD WIN RATE (%) · SIGNAL PRESSURE
                    </text>
                    <text x={arrStartX} y="16" fill="#57534E" fontSize="9.5" fontWeight="600">
                      CLOSED-WON vs CLOSED-LOST ARR
                    </text>

                    {/* Vertical Gridlines for Win Rate Axis */}
                    {[0, 25, 50, 75, 100].map((pct) => {
                      const gx = barStartX + (pct / 100) * barMaxW;
                      const isBreakEven = pct === 50;
                      return (
                        <g key={pct}>
                          <line
                            x1={gx}
                            y1={headerH - 4}
                            x2={gx}
                            y2={svgHeight - footerH + 2}
                            stroke={isBreakEven ? "#C2410C" : "#E5E2DC"}
                            strokeOpacity={isBreakEven ? 0.55 : 0.9}
                            strokeWidth={isBreakEven ? 1.2 : 0.9}
                            strokeDasharray={isBreakEven ? "3,3" : "2,4"}
                          />
                          <text
                            x={gx}
                            y={headerH - 9}
                            fill={isBreakEven ? "#C2410C" : "#78716C"}
                            fontSize="8.5"
                            textAnchor="middle"
                          >
                            {pct}%
                          </text>
                          <text
                            x={gx}
                            y={svgHeight - 6}
                            fill={isBreakEven ? "#C2410C" : "#78716C"}
                            fontSize="8.5"
                            textAnchor="middle"
                          >
                            {isBreakEven ? "50% parity" : `${pct}%`}
                          </text>
                        </g>
                      );
                    })}

                    {/* Column Divider before Revenue Impact */}
                    <line
                      x1="590"
                      y1={headerH - 6}
                      x2="590"
                      y2={svgHeight - footerH + 4}
                      stroke="#E5E2DC"
                      strokeDasharray="2,3"
                      strokeWidth="1"
                    />

                    {/* Rival Rows */}
                    {chartRivals.map((comp, idx) => {
                      const rowY = headerH + idx * rowH;
                      const isSelected = selectedChartComp === comp.competitor;
                      const isHovered = hoveredChartComp === comp.competitor;
                      const isScenarioRival = activeScenarioCompetitorKeys.has(
                        comp.competitor.trim().toLowerCase()
                      );

                      const wr = comp.winRatePct ?? 0;
                      const wrBarW = comp.winRatePct !== null ? Math.max(6, (wr / 100) * barMaxW) : 0;
                      const wrFill =
                        comp.winRatePct === null
                          ? "#D6D3CD"
                          : wr >= 70
                            ? "#166534"
                            : wr >= 50
                              ? "#B45309"
                              : "#B91C1C";
                      const wrTextColor =
                        comp.winRatePct === null
                          ? "#78716C"
                          : wr >= 70
                            ? "#166534"
                            : wr >= 50
                              ? "#B45309"
                              : "#B91C1C";

                      const pressureX = barStartX + (Math.min(100, Math.max(0, comp.pressureScore)) / 100) * barMaxW;
                      const pressureColor =
                        comp.pressureScore >= 65
                          ? "#B91C1C"
                          : comp.pressureScore >= 45
                            ? "#C2410C"
                            : "#57534E";
                      const pressureLabelX = Math.max(
                        barStartX + 14,
                        Math.min(barStartX + barMaxW - 14, pressureX)
                      );

                      const wonW =
                        comp.totalWonArrUsd > 0
                          ? Math.max(4, (comp.totalWonArrUsd / maxArr) * arrMaxW)
                          : 0;
                      const lostW =
                        comp.totalLostArrUsd > 0
                          ? Math.max(4, (comp.totalLostArrUsd / maxArr) * arrMaxW)
                          : 0;
                      const netArr = comp.totalWonArrUsd - comp.totalLostArrUsd;
                      const displayLabel =
                        comp.competitor.length > 18
                          ? `${comp.competitor.slice(0, 17)}…`
                          : comp.competitor;

                      return (
                        <g
                          key={comp.competitor}
                          role="button"
                          tabIndex={0}
                          aria-label={`${comp.competitor}: ${comp.winRatePct !== null ? `${comp.winRatePct}% win rate` : "no decided deals"}, pressure score ${comp.pressureScore}, ${fmtUsd(comp.totalWonArrUsd)} won, ${fmtUsd(comp.totalLostArrUsd)} lost`}
                          onMouseEnter={() => setHoveredChartComp(comp.competitor)}
                          onMouseLeave={() => setHoveredChartComp(null)}
                          onClick={() =>
                            setSelectedChartComp((prev) =>
                              prev === comp.competitor ? null : comp.competitor
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedChartComp((prev) =>
                                prev === comp.competitor ? null : comp.competitor
                              );
                            }
                          }}
                          className="cursor-pointer outline-none"
                        >
                          {/* Row highlight backdrop */}
                          <rect
                            x="4"
                            y={rowY + 3}
                            width="872"
                            height={rowH - 6}
                            rx="4"
                            fill={
                              isSelected
                                ? "#FFF7ED"
                                : isHovered
                                  ? "#F3F2EE"
                                  : idx % 2 === 0
                                    ? "#FFFFFF"
                                    : "#FAFAF7"
                            }
                            stroke={
                              isSelected
                                ? "#C2410C"
                                : isHovered
                                  ? "#111110"
                                  : "#E5E2DC"
                            }
                            strokeWidth={isSelected ? "1.3" : "0.9"}
                          />

                          {/* Col 1: Rival Identity */}
                          {isScenarioRival && (
                            <circle
                              cx="13"
                              cy={rowY + 23}
                              r="3"
                              fill="#C2410C"
                            />
                          )}
                          <text
                            x={isScenarioRival ? 22 : 14}
                            y={rowY + 27}
                            fill="#111110"
                            fontSize="11.5"
                            fontWeight="700"
                          >
                            {displayLabel}
                          </text>
                          <text
                            x="14"
                            y={rowY + 45}
                            fill="#57534E"
                            fontSize="9.5"
                          >
                            {comp.wins}W · {comp.losses}L ·{" "}
                            <tspan fill={pressureColor} fontWeight="600">
                              {comp.winRatePressure.replace(/_/g, " ").toUpperCase()}
                            </tspan>
                          </text>

                          {/* Col 2: Win Rate Horizontal Bar + Overlaid Pressure Diamond */}
                          <rect
                            x={barStartX}
                            y={rowY + 15}
                            width={barMaxW}
                            height="20"
                            rx="3"
                            fill="#F3F2EE"
                            stroke="#E5E2DC"
                            strokeWidth="1"
                          />
                          {wrBarW > 0 && (
                            <rect
                              x={barStartX}
                              y={rowY + 15}
                              width={wrBarW}
                              height="20"
                              rx="3"
                              fill={wrFill}
                            />
                          )}
                          {/* Signal Pressure Diamond Marker */}
                          <g transform={`translate(${pressureX}, ${rowY + 25})`}>
                            <polygon
                              points="0,-5.5 5.5,0 0,5.5 -5.5,0"
                              fill={pressureColor}
                              stroke="#FFFFFF"
                              strokeWidth="1.4"
                            />
                          </g>
                          <text
                            x={pressureLabelX}
                            y={rowY + 51}
                            fill={pressureColor}
                            fontSize="8.8"
                            fontWeight="600"
                            textAnchor="middle"
                          >
                            Press {comp.pressureScore}
                          </text>

                          {/* Win Rate Value Callout */}
                          <text
                            x={barStartX + barMaxW + 10}
                            y={rowY + 29}
                            fill={wrTextColor}
                            fontSize="13"
                            fontWeight="700"
                          >
                            {comp.winRatePct !== null ? `${comp.winRatePct}%` : "N/A"}
                          </text>
                          <text
                            x={barStartX + barMaxW + 10}
                            y={rowY + 42}
                            fill="#78716C"
                            fontSize="8.2"
                          >
                            WIN RATE
                          </text>

                          {/* Col 3: Closed-Won vs Closed-Lost ARR Dual Mini-Bars */}
                          <rect
                            x={arrStartX}
                            y={rowY + 13}
                            width={arrMaxW}
                            height="10"
                            rx="2"
                            fill="#F3F2EE"
                            stroke="#E5E2DC"
                            strokeWidth="0.8"
                          />
                          {wonW > 0 && (
                            <rect
                              x={arrStartX}
                              y={rowY + 13}
                              width={wonW}
                              height="10"
                              rx="2"
                              fill="#166534"
                            />
                          )}
                          <text
                            x="864"
                            y={rowY + 21.5}
                            fill="#166534"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="end"
                          >
                            +{fmtUsd(comp.totalWonArrUsd)}
                          </text>

                          <rect
                            x={arrStartX}
                            y={rowY + 29}
                            width={arrMaxW}
                            height="10"
                            rx="2"
                            fill="#F3F2EE"
                            stroke="#E5E2DC"
                            strokeWidth="0.8"
                          />
                          {lostW > 0 && (
                            <rect
                              x={arrStartX}
                              y={rowY + 29}
                              width={lostW}
                              height="10"
                              rx="2"
                              fill="#B91C1C"
                            />
                          )}
                          <text
                            x="864"
                            y={rowY + 37.5}
                            fill="#B91C1C"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="end"
                          >
                            -{fmtUsd(comp.totalLostArrUsd)}
                          </text>

                          {/* Net ARR Delta Micro-Caption */}
                          <text
                            x={arrStartX}
                            y={rowY + 54}
                            fill={netArr >= 0 ? "#166534" : "#B91C1C"}
                            fontSize="8.8"
                            fontWeight="600"
                          >
                            Net {netArr >= 0 ? "+" : "-"}
                            {fmtUsd(Math.abs(netArr))} ARR
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Live Interactive Selection Inspector Bar */}
                {focusedChartRival && (
                  <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C2410C]">
                        {selectedChartComp === focusedChartRival.competitor ? "LOCKED" : "INSPECTING"}:{" "}
                        {focusedChartRival.competitor}
                      </span>
                      <span className="font-mono text-[#57534E] tabular-nums">
                        Win Rate{" "}
                        <strong className="text-[#111110]">
                          {focusedChartRival.winRatePct !== null
                            ? `${focusedChartRival.winRatePct}%`
                            : "N/A"}
                        </strong>{" "}
                        · Pressure{" "}
                        <strong className="text-[#C2410C]">
                          {focusedChartRival.pressureScore}/100
                        </strong>
                      </span>
                      {focusedChartRival.topVerifiedLossDrivers[0] && (
                        <span className="text-[#57534E] truncate">
                          Top Loss Driver:{" "}
                          <strong className="text-[#B91C1C]">
                            {DRIVER_LABELS[focusedChartRival.topVerifiedLossDrivers[0].driver]}
                          </strong>
                          {focusedChartRival.topVerifiedLossDrivers[0].corroboratedByRivalSignal && (
                            <span className="ml-1 font-mono text-[9.5px] text-[#C2410C]">
                              (SIGNAL MATCH)
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openEvidenceInspector(
                            findEvidenceQueryForCompetitor(focusedChartRival.competitor)
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-1 font-mono text-[10px] font-medium text-[#166534] hover:bg-[#DCFCE7] transition"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        Inspect Evidence
                      </button>
                      <button
                        type="button"
                        disabled={convertingCompetitor === focusedChartRival.competitor}
                        onClick={() => void handleConvertRivalToExperiment(focusedChartRival)}
                        className="inline-flex items-center gap-1 rounded-[4px] bg-[#C2410C] px-2.5 py-1 font-mono text-[10px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-60 transition"
                      >
                        {convertingCompetitor === focusedChartRival.competitor ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <FlaskConical className="h-3 w-3" />
                        )}
                        Convert → Experiment
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* Interactive Threat Matrix & Win-Loss Breakdown Visuals (Zero Fake Data) */}
          <SignalLoopVisualsV5
            winLossRecords={winLossRecords}
            winLossAnalysis={analysis}
            tenantRefreshKey={tenantRefreshKey}
          />

          {/* Competitor Win-Rate Attribution Cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-medium text-[#111110]">
                  Competitor Win-Rate Attribution &amp; Verified Loss Drivers
                </h2>
                <p className="text-xs text-[#57534E]">
                  Correlated live against {activeRivalSignals.length} material War Room signal(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWinLossForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                <Plus className="h-3.5 w-3.5" />
                {showWinLossForm ? "Hide Ingestion Form" : "Ingest Win-Loss / Feedback"}
              </button>
            </div>

            {analysis && analysis.competitorAttributions.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {analysis.competitorAttributions.map((comp) => {
                  const isChartSelected = selectedChartComp === comp.competitor;
                  const linkedEvQuery = findEvidenceQueryForCompetitor(comp.competitor);
                  const isConverting = convertingCompetitor === comp.competitor;
                  const isScenarioRival = activeScenarioCompetitorKeys.has(
                    comp.competitor.trim().toLowerCase()
                  );
                  return (
                  <div
                    key={comp.competitor}
                    className={`rounded-[6px] border bg-[#FFFFFF] p-4 flex flex-col justify-between gap-3 transition ${
                      isChartSelected
                        ? "border-[#C2410C] ring-1 ring-[#C2410C]/20"
                        : "border-[#E5E2DC] hover:border-[#111110]"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-[17px] font-medium text-[#111110]">
                              {comp.competitor}
                            </h3>
                            <span
                              className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                PRESSURE_BADGE[comp.winRatePressure] || PRESSURE_BADGE.insufficient_data
                              }`}
                            >
                              {comp.winRatePressure.replace(/_/g, " ")} ({comp.pressureScore})
                            </span>
                            {isScenarioRival && (
                              <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[9px] uppercase font-semibold text-[#C2410C]">
                                LIVE SIGNAL
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-[#57534E] tabular-nums">
                            {comp.wins} Won ({fmtUsd(comp.totalWonArrUsd)}) · {comp.losses} Lost (
                            {fmtUsd(comp.totalLostArrUsd)}) · {comp.feedbackOnly} Feedback
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono text-xl font-semibold tabular-nums ${
                              comp.winRatePct === null
                                ? "text-[#78716C]"
                                : comp.winRatePct >= 70
                                  ? "text-[#166534]"
                                  : comp.winRatePct >= 50
                                    ? "text-[#B45309]"
                                    : "text-[#B91C1C]"
                            }`}
                          >
                            {comp.winRatePct !== null ? `${comp.winRatePct}%` : "N/A"}
                          </div>
                          <div className="font-mono text-[10px] text-[#78716C]">WIN RATE</div>
                        </div>
                      </div>

                      {/* Verified Loss Drivers */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase font-medium text-[#B91C1C]">
                            <TrendingDown className="h-3 w-3" />
                            Top Verified Loss Drivers
                          </div>
                          {comp.topVerifiedLossDrivers.length === 0 ? (
                            <div className="text-[11px] text-[#78716C]">No closed losses logged.</div>
                          ) : (
                            comp.topVerifiedLossDrivers.slice(0, 3).map((d) => (
                              <div
                                key={d.driver}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[#111110] truncate">
                                  {DRIVER_LABELS[d.driver]}
                                  {d.corroboratedByRivalSignal && (
                                    <button
                                      type="button"
                                      onClick={() => openEvidenceInspector(linkedEvQuery)}
                                      title={`Inspect corroborated evidence for ${comp.competitor}`}
                                      className="ml-1.5 rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1 py-0.2 font-mono text-[9px] font-medium text-[#C2410C] hover:bg-[#FFEDD5] transition cursor-pointer"
                                    >
                                      SIGNAL MATCH
                                    </button>
                                  )}
                                </span>
                                <span className="font-mono text-[10px] font-medium text-[#B91C1C] shrink-0 tabular-nums">
                                  {d.count} ({d.sharePct}%)
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase font-medium text-[#166534]">
                            <TrendingUp className="h-3 w-3" />
                            Verified Win Themes
                          </div>
                          {comp.topWinThemes.length === 0 ? (
                            <div className="text-[11px] text-[#78716C]">No wins logged yet.</div>
                          ) : (
                            comp.topWinThemes.slice(0, 3).map((w) => (
                              <div
                                key={w.driver}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[#111110] truncate">
                                  {DRIVER_LABELS[w.driver]}
                                </span>
                                <span className="font-mono text-[10px] font-medium text-[#166534] shrink-0 tabular-nums">
                                  {w.count} · {fmtUsd(w.wonArrUsd)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Correlated Rival Signals */}
                      {comp.correlatedSignals.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="font-mono text-[10px] uppercase text-[#57534E]">
                            Live Signal-to-Outcome Correlation
                          </div>
                          {comp.correlatedSignals.slice(0, 3).map((cs, i) => (
                            <div
                              key={`${cs.rivalField}-${i}`}
                              className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-[11px] flex items-start justify-between gap-2"
                            >
                              <span className="text-[#111110]">{cs.summary}</span>
                              <span
                                className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] uppercase font-medium ${
                                  cs.correlationStatus === "corroborated_threat"
                                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                                    : cs.correlationStatus === "counter_evidenced"
                                      ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                                      : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                                }`}
                              >
                                {cs.correlationStatus.replace(/_/g, " ")}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Card Footer */}
                    <div className="pt-3 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEvidenceInspector(linkedEvQuery)}
                        title={`Open Ascension Evidence Inspector for ${linkedEvQuery}`}
                        className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 font-mono text-[10px] font-medium text-[#166534] hover:bg-[#DCFCE7] transition cursor-pointer"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        <span>{linkedEvQuery}</span>
                        <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                      </button>

                      <button
                        type="button"
                        disabled={isConverting}
                        onClick={() => void handleConvertRivalToExperiment(comp)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-60 transition"
                      >
                        {isConverting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Creating Experiment…</span>
                          </>
                        ) : (
                          <>
                            <FlaskConical className="h-3.5 w-3.5" />
                            <span>Convert Signal → Tracked Experiment</span>
                            <ArrowRight className="h-3 w-3" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FFFFFF] p-6 text-center space-y-3 text-xs text-[#57534E]">
                <p>
                  No win-loss records in this organisation yet. Log a CRM deal debrief or import CSV/Gong notes to
                  correlate competitor moves against revenue reality.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIngestMode("structured");
                      setShowWinLossForm(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log First Win-Loss Deal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIngestMode("csv");
                      setShowWinLossForm(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                  >
                    Import CSV / Gong Notes
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Unsupported Strategic Inference Guard + Interactive Claim Checker */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E2DC]">
                <AlertTriangle className="h-4 w-4 text-[#B45309]" />
                <div>
                  <h3 className="font-display text-[17px] font-medium text-[#111110]">
                    Unsupported Strategic Inference Guard
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    Flags reactive competitive plays lacking closed-deal win-loss backing or contradicted by actual wins
                  </p>
                </div>
              </div>

              {analysis && analysis.unsupportedInferences.length > 0 ? (
                <div className="space-y-2">
                  {analysis.unsupportedInferences.slice(0, 4).map((inf, idx) => (
                    <div
                      key={`${inf.competitor}-${inf.claimedDriver}-${idx}`}
                      className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111110]">
                          {inf.proposedAction}
                        </span>
                        <span
                          className={`rounded-[4px] border px-2 py-0.5 font-mono text-[9.5px] uppercase font-medium ${
                            inf.status === "contradicted_by_winloss"
                              ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                              : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                          }`}
                        >
                          {inf.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E]">{inf.reasons[0]}</p>
                      <p className="font-mono text-[10px] font-medium text-[#C2410C]">
                        Guardrail: {inf.recommendedAction}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#166534] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    All active rival signal responses are currently aligned with recorded win-loss evidence.
                  </span>
                </div>
              )}
            </div>

            {/* Interactive Claim Gate */}
            <form
              onSubmit={handleCheckInference}
              className="lg:col-span-5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E2DC]">
                <Scale className="h-4 w-4 text-[#C2410C]" />
                <h3 className="font-display text-[17px] font-medium text-[#111110]">
                  Test Strategic Inference Against Win-Loss
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Competitor
                  </label>
                  <input
                    value={claimCompetitor}
                    onChange={(e) => setClaimCompetitor(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Claimed Loss Driver
                  </label>
                  <select
                    value={claimDriver}
                    onChange={(e) => setClaimDriver(e.target.value as LossDriverCategory)}
                    className={inputCls}
                  >
                    {Object.entries(DRIVER_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Proposed Strategic Move
                </label>
                <input
                  value={claimAction}
                  onChange={(e) => setClaimAction(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. Cut Pro list price 20% to match rival"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={checkingClaim}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#111110] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#292524] transition"
              >
                {checkingClaim ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Validate Against Org Win-Loss
              </button>

              {claimResult && (
                <div
                  className={`rounded-[6px] border p-3 space-y-1 text-[11px] ${
                    claimResult.supported
                      ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#111110]"
                      : "border-[#FECACA] bg-[#FEF2F2] text-[#111110]"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
                    <span
                      className={claimResult.supported ? "text-[#166534]" : "text-[#B91C1C]"}
                    >
                      {claimResult.supported ? "SUPPORTED" : claimResult.status.toUpperCase()}
                    </span>
                    <span className="text-[#57534E]">
                      {claimResult.supportingDealCount}/{claimResult.requiredEvidenceThreshold} losses · Conf{" "}
                      {claimResult.confidencePct}%
                    </span>
                  </div>
                  <p className="text-[#57534E]">{claimResult.reasons[0]}</p>
                  <p className="font-mono text-[10px] font-medium text-[#C2410C]">
                    {claimResult.recommendedAction}
                  </p>
                </div>
              )}
            </form>
          </section>

          {/* Win-Loss Ingestion Form */}
          {showWinLossForm && (
            <form
              onSubmit={handleIngestWinLoss}
              className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
                <div>
                  <h3 className="font-display text-[17px] font-medium text-[#111110]">
                    Ingest CRM Win-Loss Record or Raw Customer Feedback
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    Auto-persists org-scoped EvidenceRecord, updates Competitor Entity Memory, and recomputes attribution
                  </p>
                </div>
                <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setIngestMode("structured")}
                    className={`rounded-[4px] px-2.5 py-1 font-medium transition ${
                      ingestMode === "structured"
                        ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                        : "text-[#57534E] hover:text-[#111110]"
                    }`}
                  >
                    Structured Deal
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngestMode("raw")}
                    className={`rounded-[4px] px-2.5 py-1 font-medium transition ${
                      ingestMode === "raw"
                        ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                        : "text-[#57534E] hover:text-[#111110]"
                    }`}
                  >
                    Raw Batch Paste
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngestMode("csv")}
                    className={`rounded-[4px] px-2.5 py-1 font-medium transition ${
                      ingestMode === "csv"
                        ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                        : "text-[#57534E] hover:text-[#111110]"
                    }`}
                  >
                    CSV / Gong
                  </button>
                </div>
              </div>

              {ingestMode === "csv" ? (
                <div className="space-y-3">
                  <textarea
                    rows={5}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={`account,competitor,outcome,deal_value,segment,driver,note\nAcme Corp,ApexCloud,lost,65000,Enterprise,pricing,Lost on bundled enterprise seat tier\nNorthstar Labs,ApexCloud,won,48000,Mid-Market,reliability,Won on 99.95% SLA and faster onboarding`}
                    className={`font-mono ${inputCls}`}
                    required
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#57534E]">
                      Header columns auto-mapped (account, competitor, outcome, deal_value, driver, note)
                    </span>
                    <button
                      type="submit"
                      disabled={submittingWl}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                    >
                      {submittingWl ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Import CSV / Gong Rows
                    </button>
                  </div>
                </div>
              ) : ingestMode === "structured" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="lg:col-span-2">
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        Account / Deal Name
                      </label>
                      <input
                        value={wlAccount}
                        onChange={(e) => setWlAccount(e.target.value)}
                        placeholder="e.g. Horizon BioLabs"
                        className={inputCls}
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        Competitor
                      </label>
                      <input
                        value={wlCompetitor}
                        onChange={(e) => setWlCompetitor(e.target.value)}
                        className={inputCls}
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        Outcome
                      </label>
                      <select
                        value={wlOutcome}
                        onChange={(e) => setWlOutcome(e.target.value as DealOutcome)}
                        className={inputCls}
                      >
                        <option value="won">Won</option>
                        <option value="lost">Lost</option>
                        <option value="churned">Churned</option>
                        <option value="expanded">Expanded</option>
                        <option value="feedback">Customer Feedback</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        ARR (USD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={wlValue}
                        onChange={(e) => setWlValue(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        Primary Driver
                      </label>
                      <select
                        value={wlDriver}
                        onChange={(e) => setWlDriver(e.target.value as LossDriverCategory)}
                        className={inputCls}
                      >
                        {Object.entries(DRIVER_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
                    <div className="lg:col-span-3">
                      <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                        Verbatim Deal Note / Customer Quote
                      </label>
                      <textarea
                        rows={2}
                        value={wlNote}
                        onChange={(e) => setWlNote(e.target.value)}
                        placeholder="e.g. Lost $65k Enterprise renewal to VelocityGrid because procurement required SOC2 Type II + SAML SSO without custom add-on fees."
                        className={inputCls}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                          Source Ref
                        </label>
                        <input
                          value={wlSourceRef}
                          onChange={(e) => setWlSourceRef(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submittingWl}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                      >
                        {submittingWl ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        Save &amp; Correlate
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={4}
                    value={rawNotesText}
                    onChange={(e) => setRawNotesText(e.target.value)}
                    placeholder={`- Acme Freight ($84k) — Won against VelocityGrid on 99.95% SLA uptime guarantee\n- Delta Retail ($32k) — Lost to VelocityGrid due to $18 bundled Pro pricing\n- Orbit Labs — Churned to CloudPulse citing missing SAML SSO on Growth tier`}
                    className={inputCls}
                    required
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[#57534E]">Default Rival:</span>
                      <input
                        value={wlCompetitor}
                        onChange={(e) => setWlCompetitor(e.target.value)}
                        className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1 text-xs text-[#111110]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingWl}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                    >
                      {submittingWl ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Parse &amp; Ingest Batch
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Win-Loss Ledger */}
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex items-center justify-between">
              <h3 className="font-display text-[17px] font-medium text-[#111110]">
                Persisted Win-Loss &amp; Customer Feedback Ledger ({winLossRecords.length})
              </h3>
              <span className="font-mono text-[10px] text-[#57534E]">
                Every record auto-linked to Evidence &amp; Entity Memory
              </span>
            </div>
            <div className="divide-y divide-[#EDEAE4]">
              {winLossRecords.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#78716C]">
                  No records logged yet.
                </div>
              ) : (
                winLossRecords.slice(0, 20).map((rec) => (
                  <div key={rec.id} className="px-5 py-3.5 space-y-1.5 hover:bg-[#FAFAF7] transition">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] uppercase font-semibold ${OUTCOME_BADGE[rec.outcome]}`}
                        >
                          {rec.outcome}
                        </span>
                        <span className="text-xs font-semibold text-[#111110]">
                          {rec.accountName}
                        </span>
                        <span className="font-mono text-[11px] text-[#57534E]">
                          vs {rec.competitor}
                        </span>
                        <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
                          {DRIVER_LABELS[rec.driverCategory]}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        {rec.dealValueUsd > 0 && (
                          <span className="text-[#111110] font-semibold">
                            {fmtUsd(rec.dealValueUsd)}
                          </span>
                        )}
                        {rec.evidenceId && (
                          <button
                            type="button"
                            onClick={() => openEvidenceInspector(rec.evidenceId!)}
                            title={`Inspect verified evidence ${rec.evidenceId}`}
                            className="inline-flex items-center gap-1 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-medium text-[#166534] hover:bg-[#DCFCE7] transition cursor-pointer"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            <span>{rec.evidenceId}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                          </button>
                        )}
                        {uxLayer === "advanced" && (
                          <span className="text-[10px] text-[#78716C]">
                            Conf {rec.confidenceScore}% · {rec.id}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#57534E] leading-relaxed">{rec.rawNote}</p>
                    <div className="font-mono text-[10px] text-[#78716C]">
                      Source: {rec.sourceRef} · Segment: {rec.segment} · {rec.recordedAt.slice(0, 10)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: EXPERIMENTS & DECISION JOURNAL ==================== */}
      {activeTab === "experiments" && (
        <div className="space-y-5">
          {/* Loop E Outcome Summary Strip */}
          {outcomeSummary && (
            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#C2410C] font-semibold">
                  Loop E Outcome Ledger
                </span>
                <span className="text-[#57534E] font-mono tabular-nums">
                  Measured: <strong className="text-[#166534]">{outcomeSummary.measuredCount}</strong>
                </span>
                <span className="text-[#57534E] font-mono tabular-nums">
                  User-Reported:{" "}
                  <strong className="text-[#B45309]">{outcomeSummary.userReportedCount}</strong>
                </span>
                <span className="text-[#57534E] font-mono tabular-nums">
                  Measured Time Recovered:{" "}
                  <strong className="text-[#111110]">{outcomeSummary.measuredMinutesRecovered}m</strong>
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#78716C]">
                Measured outcomes strictly separated from estimates &amp; projections
              </span>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[19px] font-medium text-[#111110]">
              Tracked Competitive Experiments ({experiments.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDecForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#FAFAF7] transition"
              >
                <BookMarked className="h-3.5 w-3.5 text-[#57534E]" />
                {showDecForm ? "Hide Decision Form" : "Log Decision"}
              </button>
              <button
                type="button"
                onClick={() => setShowExpForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                <Plus className="h-3.5 w-3.5" />
                {showExpForm ? "Hide Experiment Form" : "New Experiment"}
              </button>
            </div>
          </div>

          {/* Create Strategic Experiment Form */}
          {showExpForm && (
            <form
              onSubmit={handleCreateExperiment}
              className="rounded-[6px] border border-[#C2410C] bg-[#FFFFFF] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E2DC]">
                <h3 className="font-display text-[17px] font-medium text-[#111110]">
                  Propose Strategic Counter-Move Experiment
                </h3>
                {result.materialSignals[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      const top = result.materialSignals[0];
                      setExpCompetitor(top.competitor);
                      setExpRivalRef(`${top.competitor}: ${top.field} (${top.deltaSummary})`);
                      setExpTitle(`Counter ${top.competitor} ${top.category} shift (${top.field})`);
                      setExpHypothesis(
                        `Targeting buyers impacted by ${top.competitor}'s ${top.field} shift will lift competitive win rate without discounting list ACV.`
                      );
                      setExpTargetMetric("Competitive Win Rate +10% over 30d");
                      setExpBaseline("Current 30-day bake-off win rate");
                    }}
                    className="font-mono text-[10px] font-medium text-[#C2410C] hover:underline"
                  >
                    Prefill from Top War Room Signal ({result.materialSignals[0].competitor})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Experiment Title
                  </label>
                  <input
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="e.g. Zero-Migration-Fee Switch Campaign"
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Competitor
                  </label>
                  <input
                    value={expCompetitor}
                    onChange={(e) => setExpCompetitor(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Falsifiable Hypothesis
                </label>
                <textarea
                  rows={2}
                  value={expHypothesis}
                  onChange={(e) => setExpHypothesis(e.target.value)}
                  placeholder="If we offer [counter-play], then [segment] will convert at [target] without hurting gross margin..."
                  className={inputCls}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Rival Move Ref
                  </label>
                  <input
                    value={expRivalRef}
                    onChange={(e) => setExpRivalRef(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Owner
                  </label>
                  <input
                    value={expOwner}
                    onChange={(e) => setExpOwner(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Target Metric (optional)
                  </label>
                  <input
                    value={expTargetMetric}
                    onChange={(e) => setExpTargetMetric(e.target.value)}
                    placeholder="Default: Competitive Win Rate Lift (+10%)"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Baseline Value (optional)
                  </label>
                  <input
                    value={expBaseline}
                    onChange={(e) => setExpBaseline(e.target.value)}
                    placeholder="Default: Current 30-day baseline"
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Causal Inference Design (Correlation vs Causation)
                  </label>
                  <select
                    value={expCausalDesign}
                    onChange={(e) =>
                      setExpCausalDesign(
                        e.target.value as
                          | "controlled_split"
                          | "pre_post_observational"
                          | "correlational_only"
                      )
                    }
                    className={inputCls}
                  >
                    <option value="controlled_split">Controlled Split / Holdout (Causal)</option>
                    <option value="pre_post_observational">Pre / Post Observational (Quasi-Causal)</option>
                    <option value="correlational_only">Correlational Only (Non-Causal)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Known Confounders (comma-separated)
                  </label>
                  <input
                    value={expConfounders}
                    onChange={(e) => setExpConfounders(e.target.value)}
                    placeholder="e.g. Q4 seasonality, simultaneous ad campaign"
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingExp}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                >
                  {submittingExp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Create Experiment
                </button>
              </div>
            </form>
          )}

          {/* Create Decision Journal Form */}
          {showDecForm && (
            <form
              onSubmit={handleCreateDecision}
              className="rounded-[6px] border border-[#111110] bg-[#FFFFFF] p-5 space-y-3"
            >
              <h3 className="font-display text-[17px] font-medium text-[#111110] pb-2.5 border-b border-[#E5E2DC]">
                Record Executive Decision Journal Entry
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Decision Title
                  </label>
                  <input
                    value={decTitle}
                    onChange={(e) => setDecTitle(e.target.value)}
                    placeholder="e.g. Hold Enterprise ACV Flat Through Q1"
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Competitor / Scope
                  </label>
                  <input
                    value={decCompetitor}
                    onChange={(e) => setDecCompetitor(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Decision Made
                  </label>
                  <textarea
                    rows={2}
                    value={decSummary}
                    onChange={(e) => setDecSummary(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Evidence-Backed Rationale
                  </label>
                  <textarea
                    rows={2}
                    value={decRationale}
                    onChange={(e) => setDecRationale(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                    Alternatives Considered (one per line)
                  </label>
                  <textarea
                    rows={2}
                    value={decAlts}
                    onChange={(e) => setDecAlts(e.target.value)}
                    placeholder="Match rival 20% discount (rejected due to ACV erosion)"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                      Review Date
                    </label>
                    <input
                      type="date"
                      value={decReviewDate}
                      onChange={(e) => setDecReviewDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingDec}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#111110] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#292524] transition"
                  >
                    {submittingDec ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BookMarked className="h-3.5 w-3.5" />}
                    Save Decision Entry
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Experiment Cards */}
          <div className="space-y-3">
            {experiments.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FFFFFF] p-6 text-center space-y-3 text-xs text-[#57534E]">
                <p>No strategic experiments tracked for this organisation yet.</p>
                <button
                  type="button"
                  onClick={() => setShowExpForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Propose First Experiment
                </button>
              </div>
            ) : (
              experiments.map((exp) => {
                const isEvalOpen = evaluatingId === exp.id;
                const busy = updatingExpId === exp.id;
                const isNewlyCreated = highlightedExpId === exp.id;
                return (
                  <div
                    key={exp.id}
                    className={`rounded-[6px] border bg-[#FFFFFF] p-4 space-y-3 transition ${
                      isNewlyCreated
                        ? "border-[#C2410C] ring-1 ring-[#C2410C]/20"
                        : "border-[#E5E2DC]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase font-semibold ${STATUS_BADGE[exp.status]}`}
                          >
                            {exp.status}
                          </span>
                          <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111110]">
                            {exp.competitor}
                          </span>
                          <span
                            className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase ${
                              exp.causalDesign === "controlled_split"
                                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                                : exp.causalDesign === "correlational_only"
                                  ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                                  : "border-[#E5E2DC] bg-[#F3F2EE] text-[#57534E]"
                            }`}
                          >
                            {exp.causalDesign === "controlled_split"
                              ? "Causal Split"
                              : exp.causalDesign === "correlational_only"
                                ? "Correlation Only"
                                : "Pre/Post Obs"}
                          </span>
                          {exp.outcomeVerdict !== "pending" && (
                            <span
                              className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase font-medium ${
                                exp.outcomeVerdict === "validated"
                                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                                  : exp.outcomeVerdict === "invalidated"
                                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                              }`}
                            >
                              Verdict: {exp.outcomeVerdict.replace(/_/g, " ")}
                            </span>
                          )}
                          {exp.linkedOutcomeId && (
                            <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[10px] text-[#166534]">
                              Loop E: {exp.linkedOutcomeId}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-[17px] font-medium text-[#111110]">
                          {exp.title}
                        </h3>
                        <p className="text-xs text-[#57534E] leading-relaxed">
                          {exp.hypothesis}
                        </p>
                      </div>

                      {/* Lifecycle Controls */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {exp.status === "proposed" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateExperimentStatus(exp.id, "approved")}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1.5 text-[11px] font-medium text-[#C2410C] hover:bg-[#FFEDD5] transition"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                        {exp.status === "approved" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateExperimentStatus(exp.id, "running")}
                            className="inline-flex items-center gap-1 rounded-[6px] bg-[#111110] px-2.5 py-1.5 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#292524] transition"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Launch
                          </button>
                        )}
                        {(exp.status === "running" ||
                          exp.status === "approved" ||
                          exp.status === "evaluated") && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isEvalOpen) {
                                setEvaluatingId(null);
                              } else {
                                setEvaluatingId(exp.id);
                                setEvalActualValue(exp.actualValue || "");
                                setEvalVerdict(
                                  exp.outcomeVerdict === "pending"
                                    ? "validated"
                                    : exp.outcomeVerdict
                                );
                                setEvalBasis(exp.metricBasis || "measured");
                                setEvalLessons(exp.lessonsLearned || "");
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-[6px] bg-[#C2410C] px-2.5 py-1.5 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Log Outcome (Loop E)
                          </button>
                        )}
                        {exp.status !== "stopped" && exp.status !== "evaluated" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateExperimentStatus(exp.id, "stopped")}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-1.5 text-[11px] text-[#57534E] hover:text-[#B91C1C] hover:border-[#FECACA] transition"
                            title="Stop experiment"
                          >
                            <StopCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Metrics Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 text-[11px]">
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                          Rival Move Ref
                        </span>
                        <span className="text-[#111110]">{exp.rivalMoveRef}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                          Target Metric
                        </span>
                        <span className="font-medium text-[#111110]">{exp.targetMetric}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                          Baseline Value
                        </span>
                        <span className="font-mono text-[#57534E]">{exp.baselineValue}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                          Actual Outcome ({exp.metricBasis})
                        </span>
                        <span className="font-mono font-medium text-[#166534]">
                          {exp.actualValue || "Awaiting measurement"}
                        </span>
                      </div>
                    </div>

                    {exp.lessonsLearned && (
                      <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#111110]">
                        <span className="font-mono text-[10px] uppercase font-semibold text-[#166534] mr-2">
                          Lessons Learned:
                        </span>
                        {exp.lessonsLearned}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#78716C]">
                      <span>
                        Owner: {exp.owner}
                        {exp.approvedBy ? ` · Approved by ${exp.approvedBy}` : ""}
                      </span>
                      <span>
                        {uxLayer === "advanced" ? `${exp.id} · ` : ""}Updated{" "}
                        {exp.updatedAt.slice(0, 10)}
                      </span>
                    </div>

                    {/* Inline Loop E Outcome Form */}
                    {isEvalOpen && (
                      <form
                        onSubmit={(e) => void handleSubmitEvaluation(e, exp.id)}
                        className="rounded-[6px] border border-[#C2410C] bg-[#FAFAF7] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold uppercase text-[#C2410C]">
                            Close Loop E — Record Measured Experiment Outcome
                          </span>
                          <button
                            type="button"
                            onClick={() => setEvaluatingId(null)}
                            className="text-[#78716C] hover:text-[#111110]"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                              Actual Measured Value
                            </label>
                            <input
                              value={evalActualValue}
                              onChange={(e) => setEvalActualValue(e.target.value)}
                              placeholder="e.g. 76% win rate, 0% ACV discount"
                              className={inputCls}
                              required
                            />
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                              Outcome Verdict
                            </label>
                            <select
                              value={evalVerdict}
                              onChange={(e) => setEvalVerdict(e.target.value as OutcomeVerdict)}
                              className={inputCls}
                            >
                              <option value="validated">Validated</option>
                              <option value="partially_validated">Partially Validated</option>
                              <option value="invalidated">Invalidated</option>
                              <option value="inconclusive">Inconclusive</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                              Epistemic Basis
                            </label>
                            <select
                              value={evalBasis}
                              onChange={(e) => setEvalBasis(e.target.value as MetricBasis)}
                              className={inputCls}
                            >
                              <option value="measured">Measured (Telemetry / CRM)</option>
                              <option value="user_reported">User Reported</option>
                              <option value="estimated">Estimated</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                            Lessons Learned (Persisted to Organisational Memory)
                          </label>
                          <textarea
                            rows={2}
                            value={evalLessons}
                            onChange={(e) => setEvalLessons(e.target.value)}
                            placeholder="What should future war-games remember from this outcome?"
                            className={inputCls}
                            required
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                            Save Outcome to Loop E
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Decision Journal Timeline */}
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-[#57534E]" />
                <h3 className="font-display text-[17px] font-medium text-[#111110]">
                  Executive Decision Journal ({decisionJournal.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#57534E]">
                Immutable decision provenance &amp; rejected alternatives
              </span>
            </div>
            <div className="divide-y divide-[#EDEAE4]">
              {decisionJournal.length === 0 ? (
                <div className="p-6 text-center space-y-3 text-xs text-[#78716C]">
                  <p>No decisions logged yet.</p>
                  <button
                    type="button"
                    onClick={() => setShowDecForm(true)}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                  >
                    <BookMarked className="h-3.5 w-3.5 text-[#57534E]" />
                    Log First Decision
                  </button>
                </div>
              ) : (
                decisionJournal.map((dec) => (
                  <div key={dec.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#111110]">
                          {dec.title}
                        </span>
                        <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
                          {dec.competitor}
                        </span>
                        <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[9.5px] uppercase font-medium text-[#166534]">
                          {dec.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {dec.evidenceIds.map((evId) => (
                          <button
                            key={evId}
                            type="button"
                            onClick={() => openEvidenceInspector(evId)}
                            title={`Inspect linked evidence ${evId}`}
                            className="inline-flex items-center gap-1 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#166534] hover:bg-[#DCFCE7] transition cursor-pointer"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            <span>{evId}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                          </button>
                        ))}
                        <span className="font-mono text-[10px] text-[#78716C]">
                          Owner: {dec.owner}
                          {dec.reviewDate ? ` · Review ${dec.reviewDate}` : ""}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#111110]">{dec.decision}</p>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      <span className="font-mono text-[10px] uppercase font-semibold text-[#C2410C] mr-1.5">
                        Rationale:
                      </span>
                      {dec.rationale}
                    </p>
                    {dec.alternativesConsidered.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {dec.alternativesConsidered.map((alt, i) => (
                          <span
                            key={i}
                            className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 text-[10.5px] text-[#57534E]"
                          >
                            Rejected alt: {alt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: LONGITUDINAL SNAPSHOT TIMELINE ==================== */}
      {activeTab === "snapshots" && (
        <div className="space-y-4">
          {/* Quick Live Snapshot Capture Bar */}
          <form
            onSubmit={handleCaptureSnapshot}
            className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#57534E]" />
                <div>
                  <h3 className="font-display text-[17px] font-medium text-[#111110]">
                    Capture &amp; Deduplicate Live Competitor Snapshot
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    Persists SHA-256 history to the server org store and automatically suppresses duplicate announcements
                  </p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                value={snapUrl}
                onChange={(e) => setSnapUrl(e.target.value)}
                placeholder="https://competitor.com/pricing"
                className={`sm:col-span-6 ${inputCls}`}
                required
              />
              <input
                value={snapComp}
                onChange={(e) => setSnapComp(e.target.value)}
                placeholder="Competitor (optional)"
                className={`sm:col-span-2 ${inputCls}`}
              />
              <select
                value={snapCat}
                onChange={(e) => setSnapCat(e.target.value as SignalCategory)}
                className={`sm:col-span-2 ${inputCls}`}
              >
                <option value="pricing">Pricing</option>
                <option value="packaging">Packaging</option>
                <option value="changelog">Changelog</option>
                <option value="hiring">Hiring</option>
                <option value="outage">Status / Outage</option>
              </select>
              <button
                type="submit"
                disabled={capturingSnap}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                {capturingSnap ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                Capture
              </button>
            </div>
          </form>

          {/* Timeline */}
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#57534E]" />
                <h3 className="font-display text-[17px] font-medium text-[#111110]">
                  Server-Persisted Longitudinal Snapshot Diff Timeline ({snapshots.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] font-medium text-[#166534]">
                {totalSuppressedDuplicates} duplicate announcement(s) suppressed
              </span>
            </div>

            <div className="divide-y divide-[#EDEAE4]">
              {snapshots.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#78716C]">
                  No longitudinal snapshots persisted yet. Capture a public competitor URL above or
                  from Live Watchlist.
                </div>
              ) : (
                snapshots.map((snap) => (
                  <div key={snap.id} className="p-4 space-y-2.5 hover:bg-[#FAFAF7] transition">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#111110]">
                            {snap.competitor}
                          </span>
                          <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#57534E]">
                            {snap.category}
                          </span>
                          <span
                            className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[9.5px] uppercase font-medium ${
                              snap.isMaterialChange
                                ? "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]"
                                : "border-[#E5E2DC] bg-[#FAFAF7] text-[#57534E]"
                            }`}
                          >
                            {snap.isMaterialChange ? "Material Delta" : "Baseline / Minor"}
                          </span>
                          {snap.duplicateSuppressedCount > 0 && (
                            <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[9.5px] text-[#166534]">
                              {snap.duplicateSuppressedCount} duplicate(s) suppressed
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-[#57534E] break-all">
                          {snap.url}
                        </div>
                      </div>

                      <div className="text-right font-mono text-[10px] text-[#78716C] space-y-0.5 shrink-0 tabular-nums">
                        <div className="text-[#57534E]">
                          SHA-256:{" "}
                          <span className="font-semibold text-[#111110]">
                            {uxLayer === "advanced"
                              ? snap.contentHash
                              : `${snap.contentHash.slice(0, 14)}…`}
                          </span>
                        </div>
                        <div>
                          Captured {snap.capturedAt.slice(0, 10)} · {snap.wordCount} words
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110]">
                      {snap.diffSummary}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {snap.extractedPrices.slice(0, 5).map((p) => (
                        <span
                          key={p}
                          className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-medium text-[#C2410C]"
                        >
                          {p}
                        </span>
                      ))}
                      {snap.securityKeywords.slice(0, 5).map((k) => (
                        <span
                          key={k}
                          className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-2 py-0.5 font-mono text-[10px] text-[#57534E]"
                        >
                          {k}
                        </span>
                      ))}
                      {snap.evidenceId && (
                        <button
                          type="button"
                          onClick={() => openEvidenceInspector(snap.evidenceId!)}
                          title={`Inspect snapshot evidence ${snap.evidenceId}`}
                          className="ml-auto inline-flex items-center gap-1 rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#166534] hover:bg-[#DCFCE7] transition cursor-pointer"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          <span>{snap.evidenceId}</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                        </button>
                      )}
                    </div>

                    {uxLayer === "advanced" && (
                      <div className="font-mono text-[10px] text-[#78716C] break-all">
                        Announcement Hash: {snap.announcementHash}
                        {snap.previousSnapshotId ? ` · Prior: ${snap.previousSnapshotId}` : ""}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
