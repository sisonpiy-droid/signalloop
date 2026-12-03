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
  Sparkles,
  StopCircle,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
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
  won: "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399]",
  expanded: "border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8]",
  lost: "border-[#FB7185]/40 bg-[#FB7185]/12 text-[#FB7185]",
  churned: "border-[#FB7185]/50 bg-[#FB7185]/15 text-[#FB7185]",
  feedback: "border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FBBF24]",
};

const STATUS_BADGE: Record<ExperimentStatus, string> = {
  proposed: "border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FBBF24]",
  approved: "border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8]",
  running: "border-[#A78BFA]/45 bg-[#A78BFA]/12 text-[#C4B5FD]",
  evaluated: "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399]",
  stopped: "border-[#53648E]/50 bg-[#111A36] text-[#7C8DB5]",
};

const PRESSURE_BADGE: Record<string, string> = {
  critical: "border-[#FB7185]/50 bg-[#FB7185]/15 text-[#FB7185]",
  elevated: "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]",
  moderate: "border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8]",
  favorable: "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399]",
  insufficient_data: "border-[#2A3B66] bg-[#111A36] text-[#7C8DB5]",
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
    "VelocityGrid";

  // Win-Loss State
  const [winLossRecords, setWinLossRecords] = useState<WinLossRecord[]>([]);
  const [analysis, setAnalysis] = useState<WinLossCorrelationReport | null>(null);
  const [showWinLossForm, setShowWinLossForm] = useState(uxLayer !== "executive");
  const [ingestMode, setIngestMode] = useState<"structured" | "raw">("structured");
  const [wlAccount, setWlAccount] = useState("");
  const [wlCompetitor, setWlCompetitor] = useState(primaryScenarioRival);
  const [wlOutcome, setWlOutcome] = useState<DealOutcome>("lost");
  const [wlValue, setWlValue] = useState("45000");
  const [wlSegment, setWlSegment] = useState("Enterprise");
  const [wlDriver, setWlDriver] = useState<LossDriverCategory>("pricing");
  const [wlNote, setWlNote] = useState("");
  const [wlSourceRef, setWlSourceRef] = useState("CRM Deal Debrief");
  const [rawNotesText, setRawNotesText] = useState("");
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
        ingestMode === "raw"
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
      if (ingestMode === "raw") {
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
    "w-full rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#53648E] focus:border-[#38BDF8] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Studio Header */}
      <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/95 p-5 shadow-[0_14px_40px_-24px_rgba(245,158,11,0.35)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                <FlaskConical className="h-3 w-3" />
                Strategy Ops Studio
              </span>
              <span className="rounded-md border border-[#1E2B4D] bg-[#080E20] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                {orgName} · {role.toUpperCase()}
              </span>
              <span className="rounded-md border border-[#1E2B4D] bg-[#080E20] px-2 py-0.5 font-mono text-[10px] text-[#7C8DB5]">
                Depth: {uxLayer.toUpperCase()}
              </span>
            </div>
            <h1 className="font-display text-lg font-bold tracking-tight text-[#F8FAFC]">
              Win-Loss Attribution, Strategic Experiments &amp; Longitudinal Snapshot Timeline
            </h1>
            <p className="text-xs text-[#CBD5E1]/80 max-w-3xl">
              Correlate live competitor signals from the War Room against real closed-won/lost deals,
              block unsupported reactive plays, track hypothesis-driven experiments into Loop E, and
              audit SHA-256 deduplicated competitor page history.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-1.5 text-xs text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F8FAFC] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#FBBF24]" : "text-[#38BDF8]"}`} />
            Refresh Org Store
          </button>
        </div>

        {/* Executive KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/90 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7C8DB5]">
              Head-to-Head Win Rate
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold text-[#F8FAFC] tabular-nums">
                {analysis?.overallWinRatePct !== null && analysis?.overallWinRatePct !== undefined
                  ? `${analysis.overallWinRatePct}%`
                  : "—"}
              </span>
              <span className="font-mono text-[10px] text-[#34D399]">
                {fmtUsd(analysis?.totalWonArrUsd ?? 0)} won
              </span>
              <span className="font-mono text-[10px] text-[#FB7185]">
                {fmtUsd(analysis?.totalLostArrUsd ?? 0)} lost
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#53648E]">
              {analysis?.decidedDeals ?? 0} decided deal(s) · {analysis?.totalRecords ?? 0} total logs
            </div>
          </div>

          <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/90 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7C8DB5]">
              Inference Guard Alerts
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold text-[#FBBF24] tabular-nums">
                {analysis?.unsupportedInferences.length ?? 0}
              </span>
              <span className="font-mono text-[10px] text-[#7C8DB5]">
                reactive moves gated
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#53648E]">
              Requires &ge;3 losses before price cuts
            </div>
          </div>

          <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/90 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7C8DB5]">
              Experiments &amp; Loop E
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold text-[#38BDF8] tabular-nums">
                {experiments.length}
              </span>
              <span className="font-mono text-[10px] text-[#34D399]">
                {outcomeSummary?.measuredCount ?? 0} measured
              </span>
              <span className="font-mono text-[10px] text-[#7C8DB5]">
                · {decisionJournal.length} decisions
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#53648E]">
              {outcomeSummary?.acceptanceRatePct !== null &&
              outcomeSummary?.acceptanceRatePct !== undefined
                ? `${outcomeSummary.acceptanceRatePct}% play acceptance rate`
                : "Log actuals to close Loop E"}
            </div>
          </div>

          <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/90 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#7C8DB5]">
              Longitudinal Snapshots
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold text-[#F8FAFC] tabular-nums">
                {snapshots.length}
              </span>
              <span className="font-mono text-[10px] text-[#FBBF24]">
                {totalSuppressedDuplicates} dupes suppressed
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#53648E]">
              SHA-256 content + announcement dedup
            </div>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#1E2B4D]/80 pt-4">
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
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-[#F59E0B]/55 bg-gradient-to-r from-[#F59E0B]/15 to-[#38BDF8]/10 text-[#F8FAFC]"
                    : "border-[#1E2B4D] bg-[#080E20] text-[#7C8DB5] hover:border-[#2A3B66] hover:text-[#CBD5E1]"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-[#FBBF24]" : "text-[#53648E]"}`} />
                <span>{t.label}</span>
                <span className="rounded border border-[#1E2B4D] bg-[#060A18] px-1.5 py-0.2 font-mono text-[10px] text-[#38BDF8] tabular-nums">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs flex items-center gap-2 ${
            banner.tone === "ok"
              ? "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]"
              : "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]"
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
              <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/95 p-5 space-y-3.5 shadow-[0_14px_42px_-24px_rgba(56,189,248,0.28)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#FBBF24]" />
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                        Competitor Win-Rate vs Signal Pressure &amp; Revenue Impact
                      </h2>
                      <span className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-1.5 py-0.5 font-mono text-[9.5px] text-[#FBBF24]">
                        INTERACTIVE SVG
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#7C8DB5]">
                      Compare head-to-head win rate (%) and signal pressure index against closed-won vs closed-lost ARR — click any rival row to lock &amp; inspect
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeCount > 0 && activeCount < analysis.competitorAttributions.length && (
                      <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => setChartScope("all")}
                          className={`rounded-md px-2 py-1 transition ${
                            chartScope === "all"
                              ? "bg-[#162140] text-[#FBBF24]"
                              : "text-[#7C8DB5] hover:text-[#F8FAFC]"
                          }`}
                        >
                          All Rivals ({analysis.competitorAttributions.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartScope("active")}
                          className={`rounded-md px-2 py-1 transition ${
                            chartScope === "active"
                              ? "bg-[#162140] text-[#38BDF8]"
                              : "text-[#7C8DB5] hover:text-[#F8FAFC]"
                          }`}
                        >
                          Active War Room ({activeCount})
                        </button>
                      </div>
                    )}
                    <div className="hidden sm:flex items-center gap-3 font-mono text-[10px] text-[#7C8DB5]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-[#34D399]" />
                        Won ARR
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-[#FB7185]" />
                        Lost ARR
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rotate-45 bg-[#FBBF24]" />
                        Pressure
                      </span>
                    </div>
                  </div>
                </div>

                {/* SVG Canvas */}
                <div className="overflow-x-auto rounded-lg border border-[#1E2B4D]/80 bg-[#060A18]/80 px-2 py-2">
                  <svg
                    viewBox={`0 0 880 ${svgHeight}`}
                    className="w-full min-w-[660px] h-auto block font-mono"
                    role="img"
                    aria-label="Horizontal competitor win-rate, signal pressure, and closed-won vs closed-lost ARR bar chart"
                  >
                    <defs>
                      <linearGradient id="sl-wr-high" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#10B981" />
                        <stop offset="100%" stopColor="#38BDF8" />
                      </linearGradient>
                      <linearGradient id="sl-wr-mid" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#FBBF24" />
                      </linearGradient>
                      <linearGradient id="sl-wr-low" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#E11D48" />
                        <stop offset="100%" stopColor="#F59E0B" />
                      </linearGradient>
                      <linearGradient id="sl-arr-won" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#059669" />
                        <stop offset="100%" stopColor="#34D399" />
                      </linearGradient>
                      <linearGradient id="sl-arr-lost" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#BE123C" />
                        <stop offset="100%" stopColor="#FB7185" />
                      </linearGradient>
                      <filter id="sl-bar-glow" x="-10%" y="-30%" width="120%" height="160%">
                        <feGaussianBlur stdDeviation="2.4" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    {/* Column Headers */}
                    <text x="16" y="16" fill="#7C8DB5" fontSize="9.5" fontWeight="600">
                      RIVAL / RECORD
                    </text>
                    <text x={barStartX} y="16" fill="#FBBF24" fontSize="9.5" fontWeight="600">
                      HEAD-TO-HEAD WIN RATE (%) · ◆ SIGNAL PRESSURE
                    </text>
                    <text x={arrStartX} y="16" fill="#38BDF8" fontSize="9.5" fontWeight="600">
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
                            stroke={isBreakEven ? "#F59E0B" : "#1E2B4D"}
                            strokeOpacity={isBreakEven ? 0.5 : 0.7}
                            strokeWidth={isBreakEven ? 1.2 : 0.9}
                            strokeDasharray={isBreakEven ? "3,3" : "2,4"}
                          />
                          <text
                            x={gx}
                            y={headerH - 9}
                            fill={isBreakEven ? "#FBBF24" : "#53648E"}
                            fontSize="8.5"
                            textAnchor="middle"
                          >
                            {pct}%
                          </text>
                          <text
                            x={gx}
                            y={svgHeight - 6}
                            fill={isBreakEven ? "#FBBF24" : "#53648E"}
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
                      stroke="#1E2B4D"
                      strokeDasharray="2,3"
                      strokeWidth="1"
                    />

                    {/* Rival Rows */}
                    {chartRivals.map((comp, idx) => {
                      const rowY = headerH + idx * rowH;
                      const isSelected = selectedChartComp === comp.competitor;
                      const isHovered = hoveredChartComp === comp.competitor;
                      const isActive = isSelected || isHovered;
                      const isScenarioRival = activeScenarioCompetitorKeys.has(
                        comp.competitor.trim().toLowerCase()
                      );

                      const wr = comp.winRatePct ?? 0;
                      const wrBarW = comp.winRatePct !== null ? Math.max(6, (wr / 100) * barMaxW) : 0;
                      const wrFill =
                        comp.winRatePct === null
                          ? "#2A3B66"
                          : wr >= 70
                            ? "url(#sl-wr-high)"
                            : wr >= 50
                              ? "url(#sl-wr-mid)"
                              : "url(#sl-wr-low)";
                      const wrTextColor =
                        comp.winRatePct === null
                          ? "#7C8DB5"
                          : wr >= 70
                            ? "#34D399"
                            : wr >= 50
                              ? "#FBBF24"
                              : "#FB7185";

                      const pressureX = barStartX + (Math.min(100, Math.max(0, comp.pressureScore)) / 100) * barMaxW;
                      const pressureColor =
                        comp.pressureScore >= 65
                          ? "#FB7185"
                          : comp.pressureScore >= 45
                            ? "#FBBF24"
                            : "#38BDF8";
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
                            rx="8"
                            fill={
                              isSelected
                                ? "rgba(245,158,11,0.10)"
                                : isHovered
                                  ? "rgba(56,189,248,0.07)"
                                  : idx % 2 === 0
                                    ? "rgba(12,18,38,0.55)"
                                    : "rgba(8,14,32,0.35)"
                            }
                            stroke={
                              isSelected
                                ? "rgba(245,158,11,0.55)"
                                : isHovered
                                  ? "rgba(56,189,248,0.4)"
                                  : "rgba(30,43,77,0.45)"
                            }
                            strokeWidth={isSelected ? "1.3" : "0.9"}
                          />

                          {/* Col 1: Rival Identity */}
                          {isScenarioRival && (
                            <circle
                              cx="13"
                              cy={rowY + 23}
                              r="3"
                              fill="#38BDF8"
                            />
                          )}
                          <text
                            x={isScenarioRival ? 22 : 14}
                            y={rowY + 27}
                            fill="#F8FAFC"
                            fontSize="11.5"
                            fontWeight="700"
                          >
                            {displayLabel}
                          </text>
                          <text
                            x="14"
                            y={rowY + 45}
                            fill="#7C8DB5"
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
                            rx="5"
                            fill="#080E20"
                            stroke="#1E2B4D"
                            strokeWidth="1"
                          />
                          {wrBarW > 0 && (
                            <rect
                              x={barStartX}
                              y={rowY + 15}
                              width={wrBarW}
                              height="20"
                              rx="5"
                              fill={wrFill}
                              filter={isActive ? "url(#sl-bar-glow)" : undefined}
                            />
                          )}
                          {/* Signal Pressure Diamond Marker */}
                          <g transform={`translate(${pressureX}, ${rowY + 25})`}>
                            <circle
                              r="8"
                              fill={pressureColor}
                              fillOpacity="0.16"
                            />
                            <polygon
                              points="0,-5.5 5.5,0 0,5.5 -5.5,0"
                              fill={pressureColor}
                              stroke="#060A18"
                              strokeWidth="1.3"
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
                            ◆ Press {comp.pressureScore}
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
                            fill="#53648E"
                            fontSize="8.2"
                          >
                            WIN RATE
                          </text>

                          {/* Col 3: Closed-Won vs Closed-Lost ARR Dual Mini-Bars */}
                          {/* Won ARR Bar */}
                          <rect
                            x={arrStartX}
                            y={rowY + 13}
                            width={arrMaxW}
                            height="10"
                            rx="3"
                            fill="#080E20"
                            stroke="#1E2B4D"
                            strokeWidth="0.8"
                          />
                          {wonW > 0 && (
                            <rect
                              x={arrStartX}
                              y={rowY + 13}
                              width={wonW}
                              height="10"
                              rx="3"
                              fill="url(#sl-arr-won)"
                            />
                          )}
                          <text
                            x="864"
                            y={rowY + 21.5}
                            fill="#34D399"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="end"
                          >
                            +{fmtUsd(comp.totalWonArrUsd)}
                          </text>

                          {/* Lost ARR Bar */}
                          <rect
                            x={arrStartX}
                            y={rowY + 29}
                            width={arrMaxW}
                            height="10"
                            rx="3"
                            fill="#080E20"
                            stroke="#1E2B4D"
                            strokeWidth="0.8"
                          />
                          {lostW > 0 && (
                            <rect
                              x={arrStartX}
                              y={rowY + 29}
                              width={lostW}
                              height="10"
                              rx="3"
                              fill="url(#sl-arr-lost)"
                            />
                          )}
                          <text
                            x="864"
                            y={rowY + 37.5}
                            fill="#FB7185"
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
                            fill={netArr >= 0 ? "#34D399" : "#FB7185"}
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
                  <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FBBF24]">
                        {selectedChartComp === focusedChartRival.competitor ? "LOCKED" : "INSPECTING"}:{" "}
                        {focusedChartRival.competitor}
                      </span>
                      <span className="font-mono text-[#CBD5E1] tabular-nums">
                        Win Rate{" "}
                        <strong className="text-[#F8FAFC]">
                          {focusedChartRival.winRatePct !== null
                            ? `${focusedChartRival.winRatePct}%`
                            : "N/A"}
                        </strong>{" "}
                        · Pressure{" "}
                        <strong className="text-[#FBBF24]">
                          {focusedChartRival.pressureScore}/100
                        </strong>
                      </span>
                      {focusedChartRival.topVerifiedLossDrivers[0] && (
                        <span className="text-[#7C8DB5] truncate">
                          Top Loss Driver:{" "}
                          <strong className="text-[#FB7185]">
                            {DRIVER_LABELS[focusedChartRival.topVerifiedLossDrivers[0].driver]}
                          </strong>
                          {focusedChartRival.topVerifiedLossDrivers[0].corroboratedByRivalSignal && (
                            <span className="ml-1 font-mono text-[9.5px] text-[#FBBF24]">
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
                        className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/35 bg-[#34D399]/10 px-2 py-1 font-mono text-[10px] text-[#34D399] hover:border-[#34D399]/65 hover:bg-[#34D399]/18 transition"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        Inspect Evidence
                      </button>
                      <button
                        type="button"
                        disabled={convertingCompetitor === focusedChartRival.competitor}
                        onClick={() => void handleConvertRivalToExperiment(focusedChartRival)}
                        className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-60 transition"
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

          {/* Competitor Win-Rate Attribution Cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Competitor Win-Rate Attribution &amp; Verified Loss Drivers
                </h2>
                <p className="text-xs text-[#7C8DB5]">
                  Correlated live against {activeRivalSignals.length} material War Room signal(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWinLossForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-1.5 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
                    className={`rounded-xl border bg-[#0C1226]/90 p-4 flex flex-col justify-between gap-3 transition ${
                      isChartSelected
                        ? "border-[#F59E0B]/60 ring-1 ring-[#F59E0B]/40 shadow-[0_0_28px_-12px_rgba(245,158,11,0.45)]"
                        : "border-[#1E2B4D] hover:border-[#2A3B66]"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                              {comp.competitor}
                            </h3>
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                PRESSURE_BADGE[comp.winRatePressure] || PRESSURE_BADGE.insufficient_data
                              }`}
                            >
                              {comp.winRatePressure.replace(/_/g, " ")} ({comp.pressureScore})
                            </span>
                            {isScenarioRival && (
                              <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#38BDF8]">
                                LIVE SIGNAL
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-[#7C8DB5] tabular-nums">
                            {comp.wins} Won ({fmtUsd(comp.totalWonArrUsd)}) · {comp.losses} Lost (
                            {fmtUsd(comp.totalLostArrUsd)}) · {comp.feedbackOnly} Feedback
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono text-xl font-bold tabular-nums ${
                              comp.winRatePct === null
                                ? "text-[#7C8DB5]"
                                : comp.winRatePct >= 70
                                  ? "text-[#34D399]"
                                  : comp.winRatePct >= 50
                                    ? "text-[#FBBF24]"
                                    : "text-[#FB7185]"
                            }`}
                          >
                            {comp.winRatePct !== null ? `${comp.winRatePct}%` : "N/A"}
                          </div>
                          <div className="font-mono text-[10px] text-[#7C8DB5]">WIN RATE</div>
                        </div>
                      </div>

                      {/* Verified Loss Drivers */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#FB7185]">
                            <TrendingDown className="h-3 w-3" />
                            Top Verified Loss Drivers
                          </div>
                          {comp.topVerifiedLossDrivers.length === 0 ? (
                            <div className="text-[11px] text-[#53648E]">No closed losses logged.</div>
                          ) : (
                            comp.topVerifiedLossDrivers.slice(0, 3).map((d) => (
                              <div
                                key={d.driver}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[#CBD5E1] truncate">
                                  {DRIVER_LABELS[d.driver]}
                                  {d.corroboratedByRivalSignal && (
                                    <button
                                      type="button"
                                      onClick={() => openEvidenceInspector(linkedEvQuery)}
                                      title={`Inspect corroborated evidence for ${comp.competitor}`}
                                      className="ml-1.5 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/12 px-1 py-0.2 font-mono text-[9px] text-[#FBBF24] hover:border-[#FBBF24] hover:bg-[#F59E0B]/25 transition cursor-pointer"
                                    >
                                      SIGNAL MATCH
                                    </button>
                                  )}
                                </span>
                                <span className="font-mono text-[10px] text-[#FB7185] shrink-0 tabular-nums">
                                  {d.count} ({d.sharePct}%)
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1.5">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#34D399]">
                            <TrendingUp className="h-3 w-3" />
                            Verified Win Themes
                          </div>
                          {comp.topWinThemes.length === 0 ? (
                            <div className="text-[11px] text-[#53648E]">No wins logged yet.</div>
                          ) : (
                            comp.topWinThemes.slice(0, 3).map((w) => (
                              <div
                                key={w.driver}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[#CBD5E1] truncate">
                                  {DRIVER_LABELS[w.driver]}
                                </span>
                                <span className="font-mono text-[10px] text-[#34D399] shrink-0 tabular-nums">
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
                          <div className="font-mono text-[10px] uppercase text-[#38BDF8]">
                            Live Signal-to-Outcome Correlation
                          </div>
                          {comp.correlatedSignals.slice(0, 3).map((cs, i) => (
                            <div
                              key={`${cs.rivalField}-${i}`}
                              className="rounded-lg border border-[#1E2B4D]/80 bg-[#080E20]/80 px-3 py-2 text-[11px] flex items-start justify-between gap-2"
                            >
                              <span className="text-[#CBD5E1]">{cs.summary}</span>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                                  cs.correlationStatus === "corroborated_threat"
                                    ? "bg-[#FB7185]/15 text-[#FB7185]"
                                    : cs.correlationStatus === "counter_evidenced"
                                      ? "bg-[#34D399]/15 text-[#34D399]"
                                      : "bg-[#F59E0B]/15 text-[#FBBF24]"
                                }`}
                              >
                                {cs.correlationStatus.replace(/_/g, " ")}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Card Footer: Evidence Provenance + 1-Click Convert Signal -> Tracked Experiment */}
                    <div className="pt-3 border-t border-[#1E2B4D]/80 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEvidenceInspector(linkedEvQuery)}
                        title={`Open Ascension Evidence Inspector for ${linkedEvQuery}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#34D399]/30 bg-[#080E20] px-2.5 py-1.5 font-mono text-[10px] text-[#34D399] hover:border-[#34D399]/65 hover:bg-[#34D399]/12 transition cursor-pointer"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        <span>{linkedEvQuery}</span>
                        <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                      </button>

                      <button
                        type="button"
                        disabled={isConverting}
                        onClick={() => void handleConvertRivalToExperiment(comp)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-1.5 text-[11px] font-semibold text-[#060A18] hover:brightness-110 shadow-[0_6px_18px_-8px_rgba(245,158,11,0.75)] disabled:opacity-60 transition"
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
              <div className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/80 p-6 text-center text-xs text-[#7C8DB5]">
                No win-loss records in this organisation yet. Ingest CRM deal notes below to start
                correlating competitor moves against revenue reality.
              </div>
            )}
          </section>

          {/* Unsupported Strategic Inference Guard + Interactive Claim Checker */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl border border-[#F59E0B]/35 bg-[#0C1226]/95 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#FBBF24]" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                    Unsupported Strategic Inference Guard
                  </h3>
                  <p className="text-[11px] text-[#7C8DB5]">
                    Flags reactive competitive plays lacking closed-deal win-loss backing or contradicted by actual wins
                  </p>
                </div>
              </div>

              {analysis && analysis.unsupportedInferences.length > 0 ? (
                <div className="space-y-2">
                  {analysis.unsupportedInferences.slice(0, 4).map((inf, idx) => (
                    <div
                      key={`${inf.competitor}-${inf.claimedDriver}-${idx}`}
                      className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F8FAFC]">
                          {inf.proposedAction}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                            inf.status === "contradicted_by_winloss"
                              ? "border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]"
                              : "border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#FBBF24]"
                          }`}
                        >
                          {inf.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#CBD5E1]/85">{inf.reasons[0]}</p>
                      <p className="font-mono text-[10px] text-[#38BDF8]">
                        Guardrail: {inf.recommendedAction}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-[#34D399]/30 bg-[#34D399]/8 p-3 text-xs text-[#34D399] flex items-center gap-2">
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
              className="lg:col-span-5 rounded-xl border border-[#1E2B4D] bg-[#0C1226]/95 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#38BDF8]" />
                <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Test Strategic Inference Against Win-Loss
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/12 px-3 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition"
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
                  className={`rounded-lg border p-3 space-y-1 text-[11px] ${
                    claimResult.supported
                      ? "border-[#34D399]/40 bg-[#34D399]/10 text-[#CBD5E1]"
                      : "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#CBD5E1]"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
                    <span
                      className={claimResult.supported ? "text-[#34D399]" : "text-[#FB7185]"}
                    >
                      {claimResult.supported ? "SUPPORTED" : claimResult.status.toUpperCase()}
                    </span>
                    <span className="text-[#7C8DB5]">
                      {claimResult.supportingDealCount}/{claimResult.requiredEvidenceThreshold} losses · Conf{" "}
                      {claimResult.confidencePct}%
                    </span>
                  </div>
                  <p>{claimResult.reasons[0]}</p>
                  <p className="font-mono text-[10px] text-[#FBBF24]">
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
              className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/95 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                    Ingest CRM Win-Loss Record or Raw Customer Feedback
                  </h3>
                  <p className="text-[11px] text-[#7C8DB5]">
                    Auto-persists org-scoped EvidenceRecord, updates Competitor Entity Memory, and recomputes attribution
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setIngestMode("structured")}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      ingestMode === "structured"
                        ? "bg-[#162140] text-[#FBBF24]"
                        : "text-[#7C8DB5] hover:text-[#F8FAFC]"
                    }`}
                  >
                    Structured Deal
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngestMode("raw")}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      ingestMode === "raw"
                        ? "bg-[#162140] text-[#FBBF24]"
                        : "text-[#7C8DB5] hover:text-[#F8FAFC]"
                    }`}
                  >
                    Raw Batch Paste
                  </button>
                </div>
              </div>

              {ingestMode === "structured" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="lg:col-span-2">
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                      <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                        <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
                      <span className="font-mono text-[10px] text-[#7C8DB5]">Default Rival:</span>
                      <input
                        value={wlCompetitor}
                        onChange={(e) => setWlCompetitor(e.target.value)}
                        className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2.5 py-1 text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingWl}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
          <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
            <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Persisted Win-Loss &amp; Customer Feedback Ledger ({winLossRecords.length})
              </h3>
              <span className="font-mono text-[10px] text-[#7C8DB5]">
                Every record auto-linked to Evidence &amp; Entity Memory
              </span>
            </div>
            <div className="divide-y divide-[#1E2B4D]/70">
              {winLossRecords.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#7C8DB5]">
                  No records logged yet.
                </div>
              ) : (
                winLossRecords.slice(0, 20).map((rec) => (
                  <div key={rec.id} className="px-5 py-3.5 space-y-1.5 hover:bg-[#111A36]/40 transition">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase font-semibold ${OUTCOME_BADGE[rec.outcome]}`}
                        >
                          {rec.outcome}
                        </span>
                        <span className="text-xs font-semibold text-[#F8FAFC]">
                          {rec.accountName}
                        </span>
                        <span className="font-mono text-[11px] text-[#7C8DB5]">
                          vs {rec.competitor}
                        </span>
                        <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                          {DRIVER_LABELS[rec.driverCategory]}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        {rec.dealValueUsd > 0 && (
                          <span className="text-[#FBBF24] font-semibold">
                            {fmtUsd(rec.dealValueUsd)}
                          </span>
                        )}
                        {rec.evidenceId && (
                          <button
                            type="button"
                            onClick={() => openEvidenceInspector(rec.evidenceId!)}
                            title={`Inspect verified evidence ${rec.evidenceId}`}
                            className="inline-flex items-center gap-1 rounded border border-[#34D399]/30 bg-[#080E20] px-1.5 py-0.5 text-[10px] text-[#34D399] hover:border-[#34D399]/70 hover:bg-[#34D399]/15 transition cursor-pointer"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            <span>{rec.evidenceId}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                          </button>
                        )}
                        {uxLayer === "advanced" && (
                          <span className="text-[10px] text-[#53648E]">
                            Conf {rec.confidenceScore}% · {rec.id}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#CBD5E1]/85 leading-relaxed">{rec.rawNote}</p>
                    <div className="font-mono text-[10px] text-[#53648E]">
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
            <div className="rounded-xl border border-[#38BDF8]/30 bg-[#0C1226]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8] font-semibold">
                  Loop E Outcome Ledger
                </span>
                <span className="text-[#CBD5E1] font-mono tabular-nums">
                  Measured: <strong className="text-[#34D399]">{outcomeSummary.measuredCount}</strong>
                </span>
                <span className="text-[#CBD5E1] font-mono tabular-nums">
                  User-Reported:{" "}
                  <strong className="text-[#FBBF24]">{outcomeSummary.userReportedCount}</strong>
                </span>
                <span className="text-[#CBD5E1] font-mono tabular-nums">
                  Measured Time Recovered:{" "}
                  <strong className="text-[#F8FAFC]">{outcomeSummary.measuredMinutesRecovered}m</strong>
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#7C8DB5]">
                Measured outcomes strictly separated from estimates &amp; projections
              </span>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
              Tracked Competitive Experiments ({experiments.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDecForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition"
              >
                <BookMarked className="h-3.5 w-3.5" />
                {showDecForm ? "Hide Decision Form" : "Log Decision"}
              </button>
              <button
                type="button"
                onClick={() => setShowExpForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-1.5 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
              className="rounded-xl border border-[#F59E0B]/35 bg-[#0C1226]/95 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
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
                    className="font-mono text-[10px] text-[#38BDF8] hover:underline"
                  >
                    Prefill from Top War Room Signal ({result.materialSignals[0].competitor})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
                    Target Metric
                  </label>
                  <input
                    value={expTargetMetric}
                    onChange={(e) => setExpTargetMetric(e.target.value)}
                    placeholder="e.g. >= 70% bake-off win rate"
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
                    Baseline Value
                  </label>
                  <input
                    value={expBaseline}
                    onChange={(e) => setExpBaseline(e.target.value)}
                    placeholder="e.g. 58% win rate"
                    className={inputCls}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
              className="rounded-xl border border-[#38BDF8]/35 bg-[#0C1226]/95 p-5 space-y-3"
            >
              <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Record Executive Decision Journal Entry
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                  <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                    <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25 transition"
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
              <div className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/80 p-6 text-center text-xs text-[#7C8DB5]">
                No strategic experiments tracked for this organisation yet.
              </div>
            ) : (
              experiments.map((exp) => {
                const isEvalOpen = evaluatingId === exp.id;
                const busy = updatingExpId === exp.id;
                const isNewlyCreated = highlightedExpId === exp.id;
                return (
                  <div
                    key={exp.id}
                    className={`rounded-xl border bg-[#0C1226]/95 p-4 space-y-3 transition ${
                      isNewlyCreated
                        ? "border-[#F59E0B]/70 ring-1 ring-[#F59E0B]/45 shadow-[0_0_28px_-10px_rgba(245,158,11,0.55)]"
                        : "border-[#1E2B4D]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase font-semibold ${STATUS_BADGE[exp.status]}`}
                          >
                            {exp.status}
                          </span>
                          <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                            {exp.competitor}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                              exp.causalDesign === "controlled_split"
                                ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                                : exp.causalDesign === "correlational_only"
                                  ? "border-amber-500/40 bg-amber-500/12 text-amber-300"
                                  : "border-sky-500/35 bg-sky-500/10 text-sky-300"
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
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                exp.outcomeVerdict === "validated"
                                  ? "border-[#34D399]/45 bg-[#34D399]/12 text-[#34D399]"
                                  : exp.outcomeVerdict === "invalidated"
                                    ? "border-[#FB7185]/45 bg-[#FB7185]/12 text-[#FB7185]"
                                    : "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]"
                              }`}
                            >
                              Verdict: {exp.outcomeVerdict.replace(/_/g, " ")}
                            </span>
                          )}
                          {exp.linkedOutcomeId && (
                            <span className="rounded border border-[#34D399]/35 bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] text-[#34D399]">
                              Loop E: {exp.linkedOutcomeId}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                          {exp.title}
                        </h3>
                        <p className="text-xs text-[#CBD5E1]/85 leading-relaxed">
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
                            className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20 transition"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-[#A78BFA]/45 bg-[#A78BFA]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#C4B5FD] hover:bg-[#A78BFA]/20 transition"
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
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-2.5 py-1.5 text-[11px] font-semibold text-[#060A18] hover:brightness-110 transition"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Log Outcome (Loop E)
                          </button>
                        )}
                        {exp.status !== "stopped" && exp.status !== "evaluated" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateExperimentStatus(exp.id, "stopped")}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2 py-1.5 text-[11px] text-[#7C8DB5] hover:text-[#FB7185] hover:border-[#FB7185]/40 transition"
                            title="Stop experiment"
                          >
                            <StopCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Metrics Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-lg border border-[#1E2B4D]/80 bg-[#080E20] p-3 text-[11px]">
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#53648E]">
                          Rival Move Ref
                        </span>
                        <span className="text-[#CBD5E1]">{exp.rivalMoveRef}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#53648E]">
                          Target Metric
                        </span>
                        <span className="text-[#F8FAFC]">{exp.targetMetric}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#53648E]">
                          Baseline Value
                        </span>
                        <span className="font-mono text-[#7C8DB5]">{exp.baselineValue}</span>
                      </div>
                      <div>
                        <span className="block font-mono text-[9.5px] uppercase text-[#53648E]">
                          Actual Outcome ({exp.metricBasis})
                        </span>
                        <span className="font-mono text-[#34D399]">
                          {exp.actualValue || "Awaiting measurement"}
                        </span>
                      </div>
                    </div>

                    {exp.lessonsLearned && (
                      <div className="rounded-lg border border-[#34D399]/25 bg-[#34D399]/6 px-3 py-2 text-xs text-[#CBD5E1]">
                        <span className="font-mono text-[10px] uppercase text-[#34D399] mr-2">
                          Lessons Learned:
                        </span>
                        {exp.lessonsLearned}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#53648E]">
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
                        className="rounded-lg border border-[#F59E0B]/40 bg-[#080E20] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold uppercase text-[#FBBF24]">
                            Close Loop E — Record Measured Experiment Outcome
                          </span>
                          <button
                            type="button"
                            onClick={() => setEvaluatingId(null)}
                            className="text-[#7C8DB5] hover:text-[#F8FAFC]"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                            <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                            <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                          <label className="block font-mono text-[10px] uppercase text-[#7C8DB5] mb-1">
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
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-1.5 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
          <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
            <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-[#FBBF24]" />
                <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Executive Decision Journal ({decisionJournal.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#7C8DB5]">
                Immutable decision provenance &amp; rejected alternatives
              </span>
            </div>
            <div className="divide-y divide-[#1E2B4D]/70">
              {decisionJournal.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#7C8DB5]">
                  No decisions logged yet.
                </div>
              ) : (
                decisionJournal.map((dec) => (
                  <div key={dec.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold text-[#F8FAFC]">
                          {dec.title}
                        </span>
                        <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                          {dec.competitor}
                        </span>
                        <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#34D399]">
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
                            className="inline-flex items-center gap-1 rounded border border-[#34D399]/30 bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] text-[#34D399] hover:border-[#34D399]/70 hover:bg-[#34D399]/15 transition cursor-pointer"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            <span>{evId}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                          </button>
                        ))}
                        <span className="font-mono text-[10px] text-[#7C8DB5]">
                          Owner: {dec.owner}
                          {dec.reviewDate ? ` · Review ${dec.reviewDate}` : ""}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#F8FAFC]/90">{dec.decision}</p>
                    <p className="text-xs text-[#CBD5E1]/75 leading-relaxed">
                      <span className="font-mono text-[10px] uppercase text-[#FBBF24] mr-1.5">
                        Rationale:
                      </span>
                      {dec.rationale}
                    </p>
                    {dec.alternativesConsidered.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {dec.alternativesConsidered.map((alt, i) => (
                          <span
                            key={i}
                            className="rounded border border-[#1E2B4D] bg-[#080E20] px-2 py-0.5 text-[10.5px] text-[#7C8DB5]"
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
            className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/95 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#38BDF8]" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                    Capture &amp; Deduplicate Live Competitor Snapshot
                  </h3>
                  <p className="text-[11px] text-[#7C8DB5]">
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
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 transition"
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
          <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
            <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#FBBF24]" />
                <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Server-Persisted Longitudinal Snapshot Diff Timeline ({snapshots.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#34D399]">
                {totalSuppressedDuplicates} duplicate announcement(s) suppressed
              </span>
            </div>

            <div className="divide-y divide-[#1E2B4D]/70">
              {snapshots.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#7C8DB5]">
                  No longitudinal snapshots persisted yet. Capture a public competitor URL above or
                  from Live Watchlist.
                </div>
              ) : (
                snapshots.map((snap) => (
                  <div key={snap.id} className="p-4 space-y-2.5 hover:bg-[#111A36]/40 transition">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-xs font-bold text-[#F8FAFC]">
                            {snap.competitor}
                          </span>
                          <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#38BDF8]">
                            {snap.category}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase ${
                              snap.isMaterialChange
                                ? "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FBBF24]"
                                : "border-[#1E2B4D] bg-[#080E20] text-[#7C8DB5]"
                            }`}
                          >
                            {snap.isMaterialChange ? "Material Delta" : "Baseline / Minor"}
                          </span>
                          {snap.duplicateSuppressedCount > 0 && (
                            <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1.5 py-0.5 font-mono text-[9.5px] text-[#34D399]">
                              {snap.duplicateSuppressedCount} duplicate(s) suppressed
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-[#7C8DB5] break-all">
                          {snap.url}
                        </div>
                      </div>

                      <div className="text-right font-mono text-[10px] text-[#7C8DB5] space-y-0.5 shrink-0">
                        <div className="text-[#CBD5E1]">
                          SHA-256:{" "}
                          <span className="text-[#FBBF24]">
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

                    <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-[#CBD5E1]">
                      {snap.diffSummary}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {snap.extractedPrices.slice(0, 5).map((p) => (
                        <span
                          key={p}
                          className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[10px] text-[#FBBF24]"
                        >
                          {p}
                        </span>
                      ))}
                      {snap.securityKeywords.slice(0, 5).map((k) => (
                        <span
                          key={k}
                          className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]"
                        >
                          {k}
                        </span>
                      ))}
                      {snap.evidenceId && (
                        <button
                          type="button"
                          onClick={() => openEvidenceInspector(snap.evidenceId!)}
                          title={`Inspect snapshot evidence ${snap.evidenceId}`}
                          className="ml-auto inline-flex items-center gap-1 rounded border border-[#34D399]/30 bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] text-[#34D399] hover:border-[#34D399]/70 hover:bg-[#34D399]/15 transition cursor-pointer"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          <span>{snap.evidenceId}</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                        </button>
                      )}
                    </div>

                    {uxLayer === "advanced" && (
                      <div className="font-mono text-[10px] text-[#53648E] break-all">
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
