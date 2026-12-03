"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpen,
  Bookmark,
  Building2,
  Check,
  Cpu,
  Download,
  FileInput,
  Filter,
  FlaskConical,
  GitCompareArrows,
  Globe,
  Loader2,
  Menu,
  Network,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  SlidersHorizontal,
  Webhook,
  X,
} from "lucide-react";
import { DEFAULT_EMPTY_CONSTRAINTS } from "@/lib/agent/presets";
import type {
  AnalysisResult,
  AttributionWeights,
  CompanyConstraints,
  CompanyStage,
  CompetitorSnapshotItem,
  CustomPromptDirectives,
  LiveSnapshotRecord,
  PriorityKPI,
  SavedReport,
  ScoredSignal,
  SignalCategory,
  SnapshotDiffResult,
  WatchlistItem,
  WebhookDeliveryLog,
} from "@/lib/agent/types";
import {
  DEFAULT_WORKSPACE,
  getHasWorked,
  loadWorkspaceState,
  markWorkspaceActivated,
  resetOnboarding,
  resetWorkspaceState,
  saveWorkspaceState,
  type ModelSettingsState,
  type WorkspaceState,
} from "@/lib/workspace-storage";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { CommandPalette, type AppViewId } from "./CommandPalette";
import { CommandCentreView } from "./CommandCentreView";
import { HowToUseView } from "./HowToUseView";
import { ExecutiveVerdictHero } from "./ExecutiveVerdictHero";
import { StrategyCharts } from "./StrategyCharts";
import { AgentDagWaterfall } from "./AgentDagWaterfall";
import { DebateArena } from "./DebateArena";
import { ArtifactsPanel } from "./ArtifactsPanel";
import { WatchlistView } from "./WatchlistView";
import { IngestIntelView } from "./IngestIntelView";
import { CalibrationView } from "./CalibrationView";
import { IntegrationsView } from "./IntegrationsView";
import { EvalsPanel } from "./EvalsPanel";
import { ArchitectureSvg } from "./ArchitectureSvg";
import { SettingsView } from "./SettingsView";
import { StrategyOpsStudio } from "./StrategyOpsStudio";
import {
  AscensionPlatformDock,
  openEvidenceInspector,
  type PlatformTheme,
} from "./platform/AscensionPlatformDock";
import type { UxLayer } from "@/lib/platform/types";

const SIGNALLOOP_PLATFORM_THEME: PlatformTheme = {
  mode: "dark",
  accentBg: "bg-gradient-to-r from-[#F59E0B] to-[#FBBF24]",
  accentText: "text-[#060A18]",
  accentBorder: "border-[#F59E0B]/50",
  panelBg: "bg-[#080D1F]/95",
  cardBg: "bg-[#0C1226]",
  borderColor: "border-[#1E2B4D]",
  primaryText: "text-[#F8FAFC]",
  mutedText: "text-[#7C8DB5]",
};

interface SignalLoopAppProps {
  initialResult: AnalysisResult;
  initialPresetId: string;
}

type WarRoomDrilldown = "overview" | "charts" | "telemetry" | "signals" | "debate" | "artifacts";

const NAV_TABS: Array<{
  id: AppViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "command-centre", label: "Command Centre", icon: Radar },
  { id: "competitors", label: "Competitors & Matrix", icon: Globe },
  { id: "battlecards", label: "Battlecards & Digest", icon: Bookmark },
  { id: "war-room", label: "War Room", icon: Activity },
  { id: "strategy-ops", label: "Win-Loss & Experiments", icon: FlaskConical },
  { id: "ingest", label: "Ingest Intel", icon: FileInput },
  { id: "integrations", label: "Integrations", icon: Webhook },
  { id: "calibration", label: "Calibration", icon: Sliders },
  { id: "evals", label: "Evals", icon: BarChart3 },
  { id: "architecture", label: "Architecture", icon: Network },
  { id: "settings", label: "Settings", icon: Settings },
];

export function SignalLoopApp({
  initialResult,
  initialPresetId,
}: SignalLoopAppProps) {
  // Default to clean workflow-driven Command Centre (strict empty-workspace policy)
  const [activeView, setActiveView] = useState<AppViewId>("command-centre");
  const [uxLayer, setUxLayer] = useState<UxLayer>("executive");
  const [tenantRefreshKey, setTenantRefreshKey] = useState(0);
  const [settingsTab, setSettingsTab] = useState<"models" | "workspace" | "reports">("models");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [selectedPresetId, setSelectedPresetId] = useState(initialPresetId || "custom");
  const [constraints, setConstraints] = useState<CompanyConstraints>(
    initialResult.constraints
  );
  const [activeSnapshots, setActiveSnapshots] = useState<CompetitorSnapshotItem[]>([]);
  const [result, setResult] = useState<AnalysisResult>(initialResult);
  const [drilldown, setDrilldown] = useState<WarRoomDrilldown>("overview");
  const [signalBucket, setSignalBucket] = useState<"material" | "noise">("material");
  const [highlightedPatternId, setHighlightedPatternId] = useState<string | null>(null);
  const [expandedSignalIds, setExpandedSignalIds] = useState<Record<string, boolean>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [animateSignal, setAnimateSignal] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportSavedFlash, setReportSavedFlash] = useState(false);

  // Quick-Scan from Home Guide state
  const [isQuickScanning, setIsQuickScanning] = useState(false);
  const [quickScanError, setQuickScanError] = useState<string | null>(null);
  const [watchlistSelectedId, setWatchlistSelectedId] = useState<string | null>(null);

  // Persistent Workspace State (localStorage)
  const [workspace, setWorkspace] = useState<WorkspaceState>(DEFAULT_WORKSPACE);
  const [workspaceHydrated, setWorkspaceHydrated] = useState(false);
  const [modelSettings, setModelSettings] = useState<ModelSettingsState>({
    provider: "local",
    model: "Local Quantitative Engine (V3)",
    apiKey: "",
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mainCanvasRef = useRef<HTMLElement | null>(null);

  // Hydrate persistent workspace & onboarding activation flag from localStorage on client mount
  useEffect(() => {
    const loaded = loadWorkspaceState();
    setWorkspace(loaded);
    setModelSettings({
      provider: loaded.modelPreference.provider,
      model: loaded.modelPreference.model,
      apiKey: "",
    });
    if (loaded.companyProfile) {
      setConstraints(loaded.companyProfile);
      setSelectedPresetId("custom");
    }
    setWorkspaceHydrated(true);
  }, []);

  // GSAP subtle editorial fade-in on view/tab transition
  useEffect(() => {
    if (prefersReducedMotion() || !mainCanvasRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        mainCanvasRef.current,
        { opacity: 0.2, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.36,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    }, mainCanvasRef);
    return () => ctx.revert();
  }, [activeView]);

  // Persist workspace changes cleanly
  useEffect(() => {
    if (!workspaceHydrated) return;
    saveWorkspaceState(workspace);
  }, [workspace, workspaceHydrated]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const executePipeline = useCallback(
    async (params: {
      presetId?: string;
      nextConstraints: CompanyConstraints;
      nextSnapshots: CompetitorSnapshotItem[];
      nextWeights?: AttributionWeights;
      nextDirectives?: CustomPromptDirectives;
      nextModels?: ModelSettingsState;
      animateDag?: boolean;
    }) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setErrorMsg(null);

      const llm = params.nextModels ?? modelSettings;
      const weights = params.nextWeights ?? workspace.attributionWeights;
      const directives = params.nextDirectives ?? workspace.customPromptDirectives;

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            presetId: params.presetId ?? selectedPresetId,
            constraints: params.nextConstraints,
            snapshots: params.nextSnapshots,
            attributionWeights: weights,
            customPromptDirectives: directives,
            llmConfig: {
              provider: llm.provider,
              model: llm.model,
              apiKey: llm.provider === "local" ? undefined : llm.apiKey || undefined,
            },
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Analysis request failed.");
        } else {
          setResult(data as AnalysisResult);
          if (params.animateDag) {
            setAnimateSignal((n) => n + 1);
          }
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setErrorMsg("Network error reaching /api/analyze.");
        }
      } finally {
        if (abortRef.current === controller) {
          setIsRunning(false);
        }
      }
    },
    [modelSettings, selectedPresetId, workspace.attributionWeights, workspace.customPromptDirectives]
  );

  const openCompanyProfile = () => {
    setSettingsTab("workspace");
    setActiveView("settings");
    setMobileMenuOpen(false);
  };

  const handleSelectPreset = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    markWorkspaceActivated();
    setSelectedPresetId("custom");
    const customProfile = workspace.companyProfile ?? constraints;
    const watchlistDiffSnapshots = workspace.watchlist.flatMap(
      (item) => item.lastDiff?.generatedSnapshots ?? []
    );
    const nextSnapshots =
      watchlistDiffSnapshots.length > 0 ? watchlistDiffSnapshots : activeSnapshots;
    setConstraints(customProfile);
    setActiveSnapshots(nextSnapshots);
    setHighlightedPatternId(null);
    void executePipeline({
      presetId: "custom",
      nextConstraints: customProfile,
      nextSnapshots,
      animateDag: true,
    });
  };

  const handleLaunchMarketWarGame = () => {
    markWorkspaceActivated();
    setActiveView("command-centre");
  };

  const handleQuickScanUrl = async (rawUrl: string) => {
    setIsQuickScanning(true);
    setQuickScanError(null);

    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let competitorName = "Competitor";
    let category: SignalCategory = "pricing";
    try {
      const parsed = new URL(normalizedUrl);
      const hostParts = parsed.hostname.replace(/^www\./i, "").split(".");
      const brand = hostParts[0] || "Competitor";
      competitorName = brand.charAt(0).toUpperCase() + brand.slice(1);
      const pathLower = parsed.pathname.toLowerCase();
      if (pathLower.includes("changelog") || pathLower.includes("release")) {
        category = "changelog";
      } else if (pathLower.includes("career") || pathLower.includes("job")) {
        category = "hiring";
      } else if (pathLower.includes("status")) {
        category = "outage";
      } else if (pathLower.includes("security") || pathLower.includes("enterprise")) {
        category = "packaging";
      }
    } catch {
      setQuickScanError("Please enter a valid competitor URL (e.g. linear.app/pricing).");
      setIsQuickScanning(false);
      return;
    }

    const existing = workspace.watchlist.find(
      (item) => item.url.replace(/\/+$/, "") === normalizedUrl.replace(/\/+$/, "")
    );

    try {
      const res = await fetch("/api/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: normalizedUrl,
          competitor: existing?.competitor ?? competitorName,
          category: existing?.category ?? category,
          baseline: existing?.baselineSnapshot,
        }),
      });

      const data = (await res.json()) as {
        snapshot?: LiveSnapshotRecord;
        diff?: SnapshotDiffResult | null;
        error?: string;
      };

      if (!res.ok || !data.snapshot) {
        setQuickScanError(data.error || "Live snapshot capture failed for that URL.");
        return;
      }

      const snap = data.snapshot;
      const targetId = existing?.id ?? `wl-${Date.now().toString(36)}`;

      setWorkspace((prev) => {
        const existsNow = prev.watchlist.some((w) => w.id === targetId);
        const nextWatchlist: WatchlistItem[] = existsNow
          ? prev.watchlist.map((w) =>
              w.id === targetId
                ? {
                    ...w,
                    baselineSnapshot: w.baselineSnapshot ?? snap,
                    latestSnapshot: snap,
                    history: [snap, ...w.history].slice(0, 8),
                    lastDiff: data.diff ?? w.lastDiff,
                  }
                : w
            )
          : [
              {
                id: targetId,
                competitor: competitorName,
                url: normalizedUrl,
                category,
                label: `${category.charAt(0).toUpperCase() + category.slice(1)} Live Scan`,
                createdAt: new Date().toISOString(),
                baselineSnapshot: snap,
                latestSnapshot: snap,
                history: [snap],
                lastDiff: data.diff ?? undefined,
              },
              ...prev.watchlist,
            ];
        return { ...prev, watchlist: nextWatchlist };
      });

      markWorkspaceActivated();
      setWatchlistSelectedId(targetId);
      setActiveView("watchlist");
    } catch {
      setQuickScanError("Network error reaching /api/snapshot.");
    } finally {
      setIsQuickScanning(false);
    }
  };

  const handleChangeConstraintsLive = (
    next: CompanyConstraints,
    options?: { debounce?: boolean }
  ) => {
    markWorkspaceActivated();
    setConstraints(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (options?.debounce) {
      debounceRef.current = setTimeout(() => {
        void executePipeline({
          nextConstraints: next,
          nextSnapshots: activeSnapshots,
          animateDag: false,
        });
      }, 140);
    } else {
      void executePipeline({
        nextConstraints: next,
        nextSnapshots: activeSnapshots,
        animateDag: false,
      });
    }
  };

  const handleSaveCompanyProfile = (nextProfile: CompanyConstraints) => {
    markWorkspaceActivated();
    setConstraints(nextProfile);
    setSelectedPresetId("custom");
    setWorkspace((prev) => ({ ...prev, companyProfile: nextProfile }));
    void executePipeline({
      presetId: "custom",
      nextConstraints: nextProfile,
      nextSnapshots: activeSnapshots,
      animateDag: false,
    });
  };

  const handleImportWorkspace = (nextState: WorkspaceState) => {
    markWorkspaceActivated();
    setWorkspace(nextState);
    setModelSettings({
      provider: nextState.modelPreference.provider,
      model: nextState.modelPreference.model,
      apiKey: "",
    });
    const nextProfile = nextState.companyProfile ?? constraints;
    setConstraints(nextProfile);
    if (nextState.companyProfile) {
      setSelectedPresetId("custom");
    }
    void executePipeline({
      nextConstraints: nextProfile,
      nextSnapshots: activeSnapshots,
      nextWeights: nextState.attributionWeights,
      nextDirectives: nextState.customPromptDirectives,
      animateDag: true,
    });
  };

  const handleResetWorkspace = () => {
    const fresh = resetWorkspaceState();
    setWorkspace(fresh);
    setModelSettings({
      provider: fresh.modelPreference.provider,
      model: fresh.modelPreference.model,
      apiKey: "",
    });
    setSelectedPresetId("custom");
    setConstraints(DEFAULT_EMPTY_CONSTRAINTS);
    setActiveSnapshots([]);
    void executePipeline({
      presetId: "custom",
      nextConstraints: DEFAULT_EMPTY_CONSTRAINTS,
      nextSnapshots: [],
      nextWeights: fresh.attributionWeights,
      nextDirectives: fresh.customPromptDirectives,
      animateDag: true,
    });
  };

  const handleResetOnboarding = () => {
    resetOnboarding();
    setActiveView("command-centre");
    setMobileMenuOpen(false);
  };

  const handleApplyCalibration = (
    nextWeights: AttributionWeights,
    nextDirectives: CustomPromptDirectives
  ) => {
    markWorkspaceActivated();
    setWorkspace((prev) => ({
      ...prev,
      attributionWeights: nextWeights,
      customPromptDirectives: nextDirectives,
    }));
    void executePipeline({
      nextConstraints: constraints,
      nextSnapshots: activeSnapshots,
      nextWeights,
      nextDirectives,
      animateDag: true,
    });
  };

  const handleSaveModelSettings = (next: ModelSettingsState) => {
    setModelSettings(next);
    setWorkspace((prev) => ({
      ...prev,
      modelPreference: { provider: next.provider, model: next.model },
    }));
    void executePipeline({
      nextConstraints: constraints,
      nextSnapshots: activeSnapshots,
      nextModels: next,
      animateDag: true,
    });
  };

  const handlePipeDiffsToWarRoom = (newSnapshots: CompetitorSnapshotItem[]) => {
    markWorkspaceActivated();
    const merged = [...newSnapshots, ...activeSnapshots];
    setActiveSnapshots(merged);
    setActiveView("war-room");
    setDrilldown("overview");
    void executePipeline({
      nextConstraints: constraints,
      nextSnapshots: merged,
      animateDag: true,
    });
  };

  const handleRunIngestedAnalysis = (
    ingested: CompetitorSnapshotItem[],
    replacePreset: boolean
  ) => {
    markWorkspaceActivated();
    const nextSnapshots = replacePreset ? ingested : [...ingested, ...activeSnapshots];
    setActiveSnapshots(nextSnapshots);
    setActiveView("war-room");
    setDrilldown("overview");
    void executePipeline({
      nextConstraints: constraints,
      nextSnapshots,
      animateDag: true,
    });
  };

  const handleExportBoardDeck = () => {
    const blob = new Blob([result.artifacts.boardDeckHtml], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `signalloop-board-brief-${result.constraints.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${result.runId.toLowerCase()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveReport = () => {
    const report: SavedReport = {
      id: `rep-${Date.now().toString(36)}`,
      runId: result.runId,
      timestamp: result.timestamp,
      companyName: result.constraints.companyName,
      presetId: selectedPresetId,
      stance: result.debate.verdict.stance,
      headline: result.debate.verdict.headline,
      threatScore: result.headlinePattern.threatScore,
      materialCount: result.materialSignals.length,
      confidenceScore: result.debate.verdict.confidenceScore,
      result,
    };
    setWorkspace((prev) => ({
      ...prev,
      savedReports: [report, ...prev.savedReports.filter((r) => r.runId !== report.runId)].slice(
        0,
        12
      ),
    }));
    setReportSavedFlash(true);
    setTimeout(() => setReportSavedFlash(false), 1800);
  };

  const handleLoadReport = (rep: SavedReport) => {
    setResult(rep.result);
    setConstraints(rep.result.constraints);
    setActiveView("war-room");
    setDrilldown("overview");
  };

  const handleDeleteReport = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      savedReports: prev.savedReports.filter((r) => r.id !== id),
    }));
  };

  const handleUpdateWatchlist = (next: WatchlistItem[]) => {
    setWorkspace((prev) => ({ ...prev, watchlist: next }));
  };

  const handleAddWebhookLog = (log: WebhookDeliveryLog) => {
    setWorkspace((prev) => ({
      ...prev,
      webhookLogs: [log, ...prev.webhookLogs].slice(0, 25),
    }));
  };

  const handleSaveWebhookUrl = (url: string) => {
    setWorkspace((prev) => ({ ...prev, webhookUrl: url }));
  };

  const displayedSignals: ScoredSignal[] =
    signalBucket === "material" ? result.materialSignals : result.filteredNoise;
  const activePattern = result.patterns.find((p) => p.id === highlightedPatternId);
  const highlightedSignalIds = new Set(activePattern?.supportingSignalIds ?? []);

  const urgencyDot = (u: ScoredSignal["urgency"]) => {
    if (u === "High") return "bg-[#FB7185]";
    if (u === "Med") return "bg-[#F59E0B]";
    return "bg-[#53648E]";
  };

  const activeEngineLabel =
    result.mode === "live-llm" ? result.providerUsed : "Local Engine V3";

  return (
    <div className="min-h-screen text-[#F8FAFC] flex flex-col">
      {/* Mobile Slide-Over Navigation Drawer (< lg) */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className="absolute inset-0 bg-[#030612]/80 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
        <div
          className={`relative w-[280px] max-w-[85vw] h-full bg-[#080D1F] border-r border-[#1E2B4D] shadow-2xl flex flex-col justify-between transition-transform duration-200 ease-out ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="overflow-y-auto">
            {/* Mobile Drawer Brand Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#1E2B4D]/80">
              <button
                type="button"
                onClick={() => {
                  setActiveView("command-centre");
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#F59E0B] via-[#FBBF24] to-[#38BDF8] text-[#060A18] shadow-[0_0_20px_-4px_rgba(245,158,11,0.75)]">
                  <Radar className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold tracking-tight text-[#F8FAFC]">
                      SignalLoop
                    </span>
                    <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-1 py-0.2 font-mono text-[9px] font-semibold text-[#FBBF24]">
                      3.0
                    </span>
                  </div>
                  <div className="font-mono text-[9.5px] text-[#7C8DB5]">
                    STRATEGY TERMINAL
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#7C8DB5] hover:bg-[#111A36] hover:text-[#F8FAFC] transition"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile Company Badge + Market Switcher */}
            <div className="p-3 space-y-2.5 border-b border-[#1E2B4D]/70 bg-[#060A18]/50">
              <button
                type="button"
                onClick={openCompanyProfile}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-[#F59E0B]/35 bg-[#0C1226] px-3 py-2 text-left hover:border-[#F59E0B]/60 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] truncate">
                    <Building2 className="h-3.5 w-3.5 text-[#FBBF24] shrink-0" />
                    <span className="truncate">{constraints.companyName}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#7C8DB5]">
                    {constraints.stage} · {constraints.runwayMonths}m runway · Edit profile
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveView("command-centre");
                  setMobileMenuOpen(false);
                }}
                className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-left text-xs text-[#38BDF8] hover:border-[#38BDF8]/50 transition"
              >
                Command Centre · Live Verified Intel
              </button>
            </div>

            {/* Mobile Navigation Links */}
            <nav className="p-3 space-y-1">
              {NAV_TABS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                      active
                        ? "bg-[#111A36] text-[#F8FAFC] border border-[#2A3B66]"
                        : "text-[#7C8DB5] hover:bg-[#0C1226] hover:text-[#F8FAFC] border border-transparent"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-gradient-to-b from-[#F59E0B] to-[#38BDF8]"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[#FBBF24]" : "text-[#53648E]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.id === "watchlist" && (
                      <span className="ml-auto rounded border border-[#1E2B4D] bg-[#060A18] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                        {workspace.watchlist.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Drawer Footer: Model Engine + Save Run */}
          <div className="border-t border-[#1E2B4D]/80 p-3 space-y-2 bg-[#060A18]/60">
            <button
              type="button"
              onClick={() => {
                setSettingsTab("models");
                setActiveView("settings");
                setMobileMenuOpen(false);
              }}
              className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-left hover:border-[#38BDF8]/50 transition"
            >
              <div className="flex items-center gap-2 text-[11px] font-medium text-[#F8FAFC] truncate">
                <span className="h-2 w-2 rounded-full bg-[#34D399] shrink-0" />
                <span className="truncate">{activeEngineLabel}</span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#7C8DB5] truncate">
                {workspace.savedReports.length} saved runs · Tap to configure
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleSaveReport();
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#0C1226] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#111A36] transition"
            >
              {reportSavedFlash ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  Run Archived
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5 text-[#FBBF24]" />
                  Save Current Run
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Two-Tier Executive Terminal Header (Desktop + Mobile) */}
      <header className="sticky top-0 z-30 bg-[#080D1F]/90 backdrop-blur-md border-b border-[#1E2B4D]/80 shadow-[0_12px_36px_-22px_rgba(0,0,0,0.9)]">
        {/* Tier 1: Brand Bar */}
        <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          {/* Left Cluster: Mobile Menu + Emblem + Company Badge + Market Switcher */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-[#1E2B4D] bg-[#0C1226] p-1.5 text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F8FAFC] transition"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* SignalLoop Brand Emblem */}
            <button
              type="button"
              onClick={() => setActiveView("command-centre")}
              className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
              title="SignalLoop Command Centre"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#F59E0B] via-[#FBBF24] to-[#38BDF8] text-[#060A18] shadow-[0_0_22px_-4px_rgba(245,158,11,0.7)] group-hover:brightness-110 transition">
                <Radar className="h-4 w-4" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-display text-[14px] font-bold tracking-tight text-[#F8FAFC]">
                    SignalLoop
                  </span>
                  <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#FBBF24]">
                    3.0
                  </span>
                </div>
              </div>
            </button>

            <div className="hidden md:block h-5 w-px bg-[#1E2B4D]" />

            {/* Customized Company Badge (Company Name · Stage · Runway months) */}
            <button
              type="button"
              onClick={openCompanyProfile}
              title="Click to customize your company name, stage, runway & positioning moat"
              className="hidden md:inline-flex items-center gap-2 rounded-lg border border-[#F59E0B]/35 bg-[#0C1226]/95 px-2.5 py-1.5 text-xs hover:border-[#F59E0B]/65 hover:bg-[#111A36] transition max-w-[260px]"
            >
              <Building2 className="h-3.5 w-3.5 text-[#FBBF24] shrink-0" />
              <span className="font-medium text-[#F8FAFC] truncate">
                {constraints.companyName}
              </span>
              <span className="text-[#53648E]">·</span>
              <span className="font-mono text-[10.5px] text-[#38BDF8] shrink-0">
                {constraints.stage}
              </span>
              <span className="text-[#53648E]">·</span>
              <span
                className={`font-mono text-[10.5px] font-semibold tabular-nums shrink-0 ${
                  constraints.runwayMonths <= 9
                    ? "text-[#FB7185]"
                    : constraints.runwayMonths <= 14
                      ? "text-[#FBBF24]"
                      : "text-[#34D399]"
                }`}
              >
                {constraints.runwayMonths}m
              </span>
            </button>

            {/* Live Workspace Mode Pill (Zero Fabricated Presets) */}
            <button
              type="button"
              onClick={() => setActiveView("command-centre")}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[10.5px] text-emerald-300 hover:bg-emerald-500/15 transition"
              title="Strict Empty-Workspace Policy: live verified intelligence only"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Verified Intel Mode
            </button>
          </div>

          {/* Right Cluster: Model Status Pill + Save Run + Cmd+K + Export Board Deck */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Model Engine Status Pill */}
            <button
              type="button"
              onClick={() => {
                setSettingsTab("models");
                setActiveView("settings");
              }}
              title={`Active inference engine: ${result.providerUsed}. Click to switch provider or bring your own API key.`}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 font-mono text-[10.5px] text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F8FAFC] transition max-w-[175px]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399] shrink-0" />
              <Cpu className="h-3 w-3 text-[#38BDF8] shrink-0" />
              <span className="truncate">{activeEngineLabel}</span>
            </button>

            {/* Save Run */}
            <button
              type="button"
              onClick={handleSaveReport}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:border-[#2A3B66] hover:bg-[#111A36] hover:text-[#F8FAFC] transition"
              title="Save current war-game report to workspace history"
            >
              {reportSavedFlash ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  <span className="text-[#34D399]">Saved</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5 text-[#7C8DB5]" />
                  <span>Save Run</span>
                </>
              )}
            </button>

            {/* Cmd+K Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-[#7C8DB5] hover:border-[#38BDF8]/50 hover:bg-[#111A36] hover:text-[#F8FAFC] transition"
              title="Open Command Palette (Cmd+K / Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="hidden sm:inline">Command</span>
              <kbd className="rounded border border-[#2A3B66] bg-[#060A18] px-1.5 py-0.2 font-mono text-[10px] text-[#FBBF24]">
                ⌘K
              </kbd>
            </button>

            {/* Export Board Deck Gold-Accent Button */}
            <button
              type="button"
              onClick={handleExportBoardDeck}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3 py-1.5 text-xs font-semibold text-[#060A18] hover:brightness-110 shadow-[0_6px_20px_-6px_rgba(245,158,11,0.75)] transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export Board Deck</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Segmented Executive Navigation Ribbon (Desktop >= lg) */}
        <div className="hidden lg:block border-t border-[#1E2B4D]/65 bg-[#060A18]/55">
          <nav
            aria-label="Primary terminal navigation"
            className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-3.5 py-2.5 text-[12.5px] font-medium whitespace-nowrap transition ${
                    active
                      ? "text-[#F8FAFC] bg-[#0C1226]/70"
                      : "text-[#7C8DB5] hover:text-[#F8FAFC] hover:bg-[#0C1226]/40"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 transition ${
                      active ? "text-[#FBBF24]" : "text-[#53648E]"
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.id === "watchlist" && (
                    <span
                      className={`rounded px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                        active
                          ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35"
                          : "bg-[#0C1226] text-[#7C8DB5] border border-[#1E2B4D]"
                      }`}
                    >
                      {workspace.watchlist.length}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FBBF24] to-[#38BDF8] shadow-[0_0_10px_rgba(245,158,11,0.75)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Scrollable Canvas */}
      <main
        ref={mainCanvasRef}
        className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 space-y-5"
      >
        {result.fallbackReason && activeView === "war-room" && (
          <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#F8FAFC] flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
            <span className="font-mono text-[11px]">{result.fallbackReason}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-4 py-2.5 text-xs text-[#F8FAFC] flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#FB7185]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {(activeView === "command-centre" ||
          activeView === "competitors" ||
          activeView === "battlecards") && (
          <CommandCentreView
            section={
              activeView === "competitors"
                ? "competitors"
                : activeView === "battlecards"
                  ? "battlecards"
                  : "overview"
            }
            tenantRefreshKey={tenantRefreshKey}
            onPrincipalChange={() => setTenantRefreshKey((n) => n + 1)}
            onCompanyProfileSynced={(profile) => {
              setConstraints(profile);
            }}
            onSendSignalsToWarRoom={(signals) => {
              handleRunIngestedAnalysis(signals, true);
            }}
            onNavigate={(v) => setActiveView(v)}
          />
        )}

        {activeView === "guide" && (
          <HowToUseView
            result={result}
            companyName={constraints.companyName}
            watchlistCount={workspace.watchlist.length}
            materialSignalCount={result.materialSignals.length}
            engineMode={result.mode}
            providerUsed={result.providerUsed}
            isScanningUrl={isQuickScanning}
            scanUrlError={quickScanError}
            onQuickScanUrl={handleQuickScanUrl}
            onLaunchMarketWarGame={handleLaunchMarketWarGame}
            onNavigate={(v) => setActiveView(v)}
            onOpenCompanyProfile={openCompanyProfile}
            onOpenModels={() => {
              setSettingsTab("models");
              setActiveView("settings");
            }}
            onOpenCommandPalette={() => setCmdOpen(true)}
            onExportBoardDeck={handleExportBoardDeck}
          />
        )}

        {activeView === "war-room" && (
          <>
            {activeSnapshots.length === 0 && (
              <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0C1226]/95 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-white">
                    Clean War Room — Zero Fabricated Competitor Signals Loaded
                  </div>
                  <p className="text-xs text-slate-400">
                    Poll real competitor sources in the Command Centre or paste verified field intel in Ingest Intel to run adversarial war-gaming on real market changes.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView("command-centre")}
                    className="rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#060A18]"
                  >
                    Open Command Centre
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView("ingest")}
                    className="rounded-lg border border-[#2A3B66] bg-[#080E20] px-3 py-1.5 text-xs text-slate-200"
                  >
                    Ingest Field Intel
                  </button>
                </div>
              </div>
            )}
            {/* 1. Executive Verdict Hero + 3-Scenario 90-Day Comparison */}
            <ExecutiveVerdictHero result={result} isUpdating={isRunning} />

            {/* 2. Live What-If Constraint Bar */}
            <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md px-4 sm:px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 shadow-[0_12px_36px_-24px_rgba(56,189,248,0.3)]">
              <div className="flex flex-wrap items-center gap-4 flex-1">
                <div className="flex items-center gap-2 shrink-0">
                  {isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FBBF24]" />
                  ) : (
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#FBBF24]" />
                  )}
                  <span className="font-display text-xs font-semibold text-[#F8FAFC]">
                    What-If Controls
                  </span>
                </div>

                <div className="hidden sm:block h-5 w-px bg-[#1E2B4D]" />

                {/* Stage */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#7C8DB5]">Stage</span>
                  <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5">
                    {(["Seed", "Series A", "Growth"] as CompanyStage[]).map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        onClick={() =>
                          handleChangeConstraintsLive({ ...constraints, stage }, { debounce: false })
                        }
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          constraints.stage === stage
                            ? "bg-[#162140] text-[#F8FAFC] shadow-sm"
                            : "text-[#7C8DB5] hover:text-[#CBD5E1]"
                        }`}
                      >
                        {stage}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Priority */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#7C8DB5]">Priority</span>
                  <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5">
                    {(["Growth", "Balanced", "Margin"] as PriorityKPI[]).map((priority) => (
                      <button
                        key={priority}
                        type="button"
                        onClick={() =>
                          handleChangeConstraintsLive(
                            { ...constraints, priority },
                            { debounce: false }
                          )
                        }
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          constraints.priority === priority
                            ? "bg-[#162140] text-[#FBBF24] shadow-sm"
                            : "text-[#7C8DB5] hover:text-[#CBD5E1]"
                        }`}
                      >
                        {priority}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Runway Slider */}
                <div className="flex items-center gap-2.5 min-w-[205px] max-w-[260px] flex-1">
                  <span className="font-mono text-[10px] uppercase text-[#7C8DB5] shrink-0">
                    Runway
                  </span>
                  <input
                    type="range"
                    min={3}
                    max={36}
                    value={constraints.runwayMonths}
                    onChange={(e) =>
                      handleChangeConstraintsLive(
                        { ...constraints, runwayMonths: Number(e.target.value) },
                        { debounce: true }
                      )
                    }
                    aria-label="Runway in months"
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                  <span
                    className={`font-mono text-xs font-semibold w-9 text-right tabular-nums shrink-0 ${
                      constraints.runwayMonths <= 9
                        ? "text-[#FB7185]"
                        : constraints.runwayMonths <= 14
                          ? "text-[#FBBF24]"
                          : "text-[#34D399]"
                    }`}
                  >
                    {constraints.runwayMonths}m
                  </span>
                </div>
              </div>

              {/* 1-Click Drilldown Switcher */}
              <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5 text-[11px] shrink-0 overflow-x-auto">
                {(
                  [
                    { id: "overview", label: "Full Brief" },
                    { id: "charts", label: "Charts" },
                    { id: "telemetry", label: "OTel DAG" },
                    { id: "signals", label: "Signals" },
                    { id: "debate", label: "3-Agent Debate" },
                    { id: "artifacts", label: "Artifacts" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDrilldown(d.id)}
                    className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap transition ${
                      drilldown === d.id
                        ? "bg-[#162140] text-[#FBBF24]"
                        : "text-[#7C8DB5] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </section>

            {/* 3. Interactive Strategy Charts (Threat Radar + 90-Day Scenario Trajectory + 4-Factor Stack) */}
            {(drilldown === "overview" || drilldown === "charts") && (
              <StrategyCharts result={result} variant="full" />
            )}

            {/* 4. OpenTelemetry Span Waterfall + 7-Node Interactive DAG */}
            {(drilldown === "overview" || drilldown === "telemetry") && (
              <AgentDagWaterfall
                result={result}
                showWaterfall={drilldown === "telemetry"}
                animateSignal={animateSignal}
                skipAnimationInitially={true}
              />
            )}

            {/* 5. Cross-Signal Compound Patterns + 4-Factor Attribution Matrix */}
            {(drilldown === "overview" || drilldown === "signals") && (
              <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md overflow-hidden">
                <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <GitCompareArrows className="h-4 w-4 text-[#38BDF8]" />
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                        Compound Threat Patterns &amp; 4-Factor Signal Attribution
                      </h2>
                      <p className="text-xs text-[#7C8DB5] font-mono tabular-nums">
                        Active Weights: Rev {Math.round(result.appliedWeights.revenueImpact * 100)}% ·
                        Moat {Math.round(result.appliedWeights.moatThreat * 100)}% · Vel{" "}
                        {Math.round(result.appliedWeights.executionVelocity * 100)}% · Evid{" "}
                        {Math.round(result.appliedWeights.evidenceStrength * 100)}%
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#080E20] p-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSignalBucket("material")}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition ${
                        signalBucket === "material"
                          ? "bg-[#162140] text-[#F8FAFC]"
                          : "text-[#7C8DB5] hover:text-[#CBD5E1]"
                      }`}
                    >
                      <Filter className="h-3 w-3 text-[#34D399]" />
                      Material ({result.materialSignals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignalBucket("noise")}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition ${
                        signalBucket === "noise"
                          ? "bg-[#162140] text-[#F8FAFC]"
                          : "text-[#7C8DB5] hover:text-[#CBD5E1]"
                      }`}
                    >
                      Noise Blocked ({result.filteredNoise.length})
                    </button>
                  </div>
                </div>

                {/* Compound Patterns Strip */}
                {result.patterns.length > 0 && (
                  <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/45 px-5 py-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono uppercase tracking-wider text-[#7C8DB5]">
                        Synthesized Compound Patterns (click to highlight contributing diffs)
                      </span>
                      {highlightedPatternId && (
                        <button
                          type="button"
                          onClick={() => setHighlightedPatternId(null)}
                          className="font-mono text-[10px] text-[#38BDF8] hover:underline"
                        >
                          Clear filter
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {result.patterns.map((pat) => {
                        const isSelected = highlightedPatternId === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() =>
                              setHighlightedPatternId((prev) =>
                                prev === pat.id ? null : pat.id
                              )
                            }
                            className={`text-left rounded-lg border p-3 transition ${
                              isSelected
                                ? "border-[#F59E0B]/55 bg-[#111A36]"
                                : "border-[#1E2B4D] bg-[#0C1226] hover:border-[#2A3B66] hover:bg-[#111A36]/70"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-xs font-semibold text-[#F8FAFC]">
                                {pat.name}
                              </span>
                              <span className="font-mono text-[10px] font-semibold text-[#FB7185] tabular-nums shrink-0">
                                Threat {pat.threatScore}/100
                              </span>
                            </div>
                            <p className="text-[11px] text-[#CBD5E1]/85 mt-1 leading-relaxed">
                              {pat.strategicImplication}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              {pat.channelsCorrelated.map((ch) => (
                                <span
                                  key={ch}
                                  className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 uppercase text-[#38BDF8]"
                                >
                                  {ch}
                                </span>
                              ))}
                              <span className="text-[#7C8DB5]">
                                · {pat.supportingSignalIds.length} signal(s)
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Signals List */}
                <div className="divide-y divide-[#1E2B4D]/70">
                  {displayedSignals.length === 0 ? (
                    <div className="p-8 text-center font-mono text-xs text-[#7C8DB5]">
                      No entries in this bucket for the current dataset.
                    </div>
                  ) : (
                    displayedSignals.map((sig) => {
                      const isHighlighted = highlightedSignalIds.has(sig.id);
                      const showAttr =
                        drilldown === "signals" || Boolean(expandedSignalIds[sig.id]);

                      return (
                        <div
                          key={sig.id}
                          className={`px-5 py-4 space-y-3 transition ${
                            isHighlighted ? "bg-[#111A36]" : "hover:bg-[#111A36]/45"
                          }`}
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                            <div className="lg:col-span-3 space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${urgencyDot(sig.urgency)}`}
                                />
                                <span className="font-medium text-[13px] text-[#F8FAFC]">
                                  {sig.competitor}
                                </span>
                                <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#7C8DB5]">
                                  {sig.category}
                                </span>
                              </div>
                              <div className="text-xs text-[#CBD5E1]">{sig.field}</div>
                              <div className="font-mono text-[10px] text-[#38BDF8]">
                                {sig.attribution.dominantDriver}
                              </div>
                            </div>

                            <div className="lg:col-span-6 space-y-2">
                              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-2.5 font-mono text-[11px] space-y-1">
                                <div className="text-[#7C8DB5]">
                                  <span className="inline-block w-4 text-[#FB7185]">-</span>
                                  {sig.before}
                                </div>
                                <div className="text-[#F8FAFC]">
                                  <span className="inline-block w-4 text-[#34D399]">+</span>
                                  {sig.after}
                                </div>
                              </div>
                              <p className="text-xs text-[#CBD5E1]/80 leading-relaxed">
                                {sig.evidenceSnippet}
                              </p>
                            </div>

                            <div className="lg:col-span-3 flex lg:flex-col items-end justify-between gap-2">
                              <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
                                <span className="rounded border border-[#1E2B4D] bg-[#111A36] px-2 py-0.5 uppercase text-[#CBD5E1]">
                                  {sig.urgency}
                                </span>
                                {sig.deltaPercent !== null && (
                                  <span className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 text-[#FBBF24]">
                                    {sig.deltaPercent > 0 ? "+" : ""}
                                    {sig.deltaPercent}%
                                  </span>
                                )}
                              </div>

                              <div className="w-full max-w-[185px] space-y-1.5">
                                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                                  <span className="text-[#7C8DB5]">Materiality</span>
                                  <span className="text-[#F8FAFC] font-medium">
                                    {sig.materialityScore}/100
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#1E2B4D] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      sig.classification === "signal"
                                        ? "bg-gradient-to-r from-[#F59E0B] to-[#38BDF8]"
                                        : "bg-[#53648E]"
                                    }`}
                                    style={{ width: `${sig.materialityScore}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#7C8DB5]">
                                  <button
                                    type="button"
                                    onClick={() => openEvidenceInspector(sig.competitor)}
                                    title={`Inspect ${sig.competitor} evidence provenance`}
                                    className="text-[#34D399] hover:text-[#6EE7B7] hover:underline transition cursor-pointer"
                                  >
                                    Conf {sig.evidenceConfidence}% · Provenance
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSignalIds((prev) => ({
                                        ...prev,
                                        [sig.id]: !prev[sig.id],
                                      }))
                                    }
                                    className="text-[#38BDF8] hover:underline"
                                  >
                                    {showAttr ? "Hide factors" : "Factors"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {showAttr && (
                            <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                                <span className="uppercase text-[#FBBF24]">
                                  4-Factor Attribution Breakdown
                                </span>
                                <span className="text-[#7C8DB5]">{sig.attribution.explanation}</span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[10px] tabular-nums">
                                {[
                                  {
                                    label: `Revenue (${Math.round(sig.attribution.weights.revenueImpact * 100)}%)`,
                                    val: sig.attribution.revenueImpact,
                                    color: "bg-[#F59E0B]",
                                  },
                                  {
                                    label: `Moat (${Math.round(sig.attribution.weights.moatThreat * 100)}%)`,
                                    val: sig.attribution.moatThreat,
                                    color: "bg-[#A78BFA]",
                                  },
                                  {
                                    label: `Velocity (${Math.round(sig.attribution.weights.executionVelocity * 100)}%)`,
                                    val: sig.attribution.executionVelocity,
                                    color: "bg-[#38BDF8]",
                                  },
                                  {
                                    label: `Evidence (${Math.round(sig.attribution.weights.evidenceStrength * 100)}%)`,
                                    val: sig.attribution.evidenceStrength,
                                    color: "bg-[#34D399]",
                                  },
                                ].map((f) => (
                                  <div key={f.label} className="space-y-1">
                                    <div className="flex justify-between text-[#7C8DB5]">
                                      <span className="truncate">{f.label}</span>
                                      <span className="text-[#F8FAFC]">{f.val}</span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[#1E2B4D] overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${f.color}`}
                                        style={{ width: `${f.val}%` }}
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}

            {/* 6. 3-Agent Debate Arena */}
            {(drilldown === "overview" || drilldown === "debate") && (
              <DebateArena debate={result.debate} />
            )}

            {/* 7. 4 Board Artifacts */}
            {(drilldown === "overview" || drilldown === "artifacts") && (
              <ArtifactsPanel
                result={result}
                onExportBoardDeck={handleExportBoardDeck}
                onOpenIntegrations={() => setActiveView("integrations")}
              />
            )}
          </>
        )}

        {activeView === "strategy-ops" && (
          <StrategyOpsStudio
            result={result}
            uxLayer={uxLayer}
            tenantRefreshKey={tenantRefreshKey}
          />
        )}

        {activeView === "watchlist" && (
          <WatchlistView
            watchlist={workspace.watchlist}
            initialSelectedId={watchlistSelectedId}
            onUpdateWatchlist={handleUpdateWatchlist}
            onSnapshotCaptured={() => markWorkspaceActivated()}
            onPipeDiffsToWarRoom={handlePipeDiffsToWarRoom}
          />
        )}

        {activeView === "ingest" && (
          <IngestIntelView
            onRunIngestedAnalysis={handleRunIngestedAnalysis}
            isRunning={isRunning}
          />
        )}

        {activeView === "calibration" && (
          <CalibrationView
            weights={workspace.attributionWeights}
            directives={workspace.customPromptDirectives}
            onApplyCalibration={handleApplyCalibration}
            isRunning={isRunning}
          />
        )}

        {activeView === "integrations" && (
          <IntegrationsView
            result={result}
            webhookUrl={workspace.webhookUrl}
            webhookLogs={workspace.webhookLogs}
            onSaveWebhookUrl={handleSaveWebhookUrl}
            onAddWebhookLog={handleAddWebhookLog}
            onExportBoardDeck={handleExportBoardDeck}
          />
        )}

        {activeView === "evals" && <EvalsPanel />}

        {activeView === "architecture" && <ArchitectureSvg />}

        {activeView === "settings" && (
          <SettingsView
            initialTab={settingsTab}
            modelSettings={modelSettings}
            onSaveModelSettings={handleSaveModelSettings}
            constraints={constraints}
            onSaveCompanyProfile={handleSaveCompanyProfile}
            workspace={workspace}
            onImportWorkspace={handleImportWorkspace}
            onResetWorkspace={handleResetWorkspace}
            onResetOnboarding={handleResetOnboarding}
            savedReports={workspace.savedReports}
            onLoadReport={handleLoadReport}
            onDeleteReport={handleDeleteReport}
          />
        )}
      </main>

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={(v) => setActiveView(v)}
        onSelectPreset={handleSelectPreset}
        onExportBoardDeck={handleExportBoardDeck}
        onSaveReport={handleSaveReport}
        onOpenModels={() => {
          setSettingsTab("models");
          setActiveView("settings");
        }}
        onOpenCompanyProfile={openCompanyProfile}
        onCaptureFirstWatchlist={() => {
          setActiveView("watchlist");
        }}
      />

      {/* Project Ascension Autonomous Platform Dock (AI Workspace · Evidence · Control & Memory · Org RBAC) */}
      <AscensionPlatformDock
        appName="SignalLoop"
        theme={SIGNALLOOP_PLATFORM_THEME}
        activeEntityName={
          result.headlinePattern.competitorsInvolved[0] ||
          result.materialSignals[0]?.competitor ||
          constraints.companyName
        }
        activeView={activeView}
        contextSummary={`${constraints.companyName} (${constraints.stage}, ${constraints.runwayMonths}m runway, ${constraints.priority}) · Verdict: ${result.debate.verdict.stance} · Threat ${result.headlinePattern.threatScore}/100 (${result.headlinePattern.name}) · ${result.materialSignals.length} material signal(s)`}
        uxLayer={uxLayer}
        onUxLayerChange={setUxLayer}
        onPrincipalChange={() => setTenantRefreshKey((n) => n + 1)}
      />
    </div>
  );
}
