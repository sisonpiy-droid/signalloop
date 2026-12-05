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
  ChevronDown,
  Cpu,
  Download,
  FileInput,
  Filter,
  FlaskConical,
  GitCompareArrows,
  Globe,
  Home,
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
  loadWorkspaceState,
  markWorkspaceActivated,
  resetOnboarding,
  resetWorkspaceState,
  saveWorkspaceState,
  type ModelSettingsState,
  type WorkspaceState,
} from "@/lib/workspace-storage";
import { CommandPalette, type AppViewId } from "./CommandPalette";
import { HomeShowcaseView } from "./HomeShowcaseView";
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
  mode: "light",
  accentBg: "bg-[#C2410C] hover:bg-[#9A3412]",
  accentText: "text-[#FFFFFF]",
  accentBorder: "border-[#C2410C]",
  panelBg: "bg-[#FFFFFF]",
  cardBg: "bg-[#FAFAF7]",
  borderColor: "border-[#E5E2DC]",
  primaryText: "text-[#111110]",
  mutedText: "text-[#57534E]",
};

interface SignalLoopAppProps {
  initialResult: AnalysisResult;
  initialPresetId: string;
}

type WarRoomDrilldown = "overview" | "charts" | "telemetry" | "signals" | "debate" | "artifacts";

const PRIMARY_NAV_TABS: Array<{
  id: AppViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Home", icon: Home },
  { id: "command-centre", label: "Desk", icon: Radar },
  { id: "competitors", label: "Competitors", icon: Globe },
  { id: "battlecards", label: "Battlecards", icon: Bookmark },
  { id: "war-room", label: "War Room", icon: Activity },
];

const SECONDARY_NAV_TABS: Array<{
  id: AppViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "strategy-ops", label: "Win-Loss", icon: FlaskConical },
  { id: "ingest", label: "Ingest", icon: FileInput },
  { id: "integrations", label: "Integrations", icon: Webhook },
  { id: "calibration", label: "Calibration", icon: Sliders },
  { id: "evals", label: "Evals", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "guide", label: "Guide", icon: BookOpen },
];

const UTILITY_NAV_TABS: Array<{
  id: AppViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "watchlist", label: "Live Watchlist", icon: Globe },
  { id: "architecture", label: "Architecture", icon: Network },
];

const ALL_MORE_TABS = [...SECONDARY_NAV_TABS, ...UTILITY_NAV_TABS];
const NAV_TABS = [...PRIMARY_NAV_TABS, ...ALL_MORE_TABS];

export function SignalLoopApp({
  initialResult,
  initialPresetId,
}: SignalLoopAppProps) {
  // Default to the calm interactive Home screen
  const [activeView, setActiveView] = useState<AppViewId>("home");
  const [uxLayer, setUxLayer] = useState<UxLayer>("executive");
  const [tenantRefreshKey, setTenantRefreshKey] = useState(0);
  const [settingsTab, setSettingsTab] = useState<"models" | "workspace" | "reports">("models");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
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

  // Reset dropdown state and cleanly return to top when switching views
  useEffect(() => {
    setToolsMenuOpen(false);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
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
    // Sync to server-side competitive intelligence workspace so Desk/Battlecards stay aligned
    void fetch("/api/competitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_company",
        companyName: nextProfile.companyName,
        stage: nextProfile.stage,
        priority: nextProfile.priority,
        runwayMonths: nextProfile.runwayMonths,
        teamSize: nextProfile.teamSize,
        primaryKpi: nextProfile.primaryKpi,
        targetSegment: nextProfile.targetSegment,
        productPositioning: nextProfile.productPositioning,
      }),
    })
      .then(() => setTenantRefreshKey((n) => n + 1))
      .catch(() => undefined);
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
    setActiveView("home");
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
    if (u === "High") return "bg-[#B91C1C]";
    if (u === "Med") return "bg-[#B45309]";
    return "bg-[#78716C]";
  };

  const activeEngineLabel =
    result.mode === "live-llm" ? result.providerUsed : "Local Engine V3";

  const activeSecondaryTab = ALL_MORE_TABS.find((t) => t.id === activeView);

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#111110] flex flex-col overflow-x-hidden">
      {/* Mobile Slide-Over Navigation Drawer (< lg) */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className="absolute inset-0 bg-[#111110]/30"
          onClick={() => setMobileMenuOpen(false)}
        />
        <div
          className={`relative w-[280px] max-w-[85vw] h-full bg-[#FFFFFF] border-r border-[#E5E2DC] flex flex-col justify-between transition-transform duration-200 ease-out ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="overflow-y-auto">
            {/* Mobile Drawer Brand Header */}
            <div className="flex items-center justify-between px-4 h-[52px] border-b border-[#E5E2DC]">
              <button
                type="button"
                onClick={() => {
                  setActiveView("home");
                  setMobileMenuOpen(false);
                }}
                className="flex items-baseline gap-2 text-left"
              >
                <span className="font-display text-[19px] font-medium tracking-[-0.025em] text-[#111110]">
                  SignalLoop
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-[6px] p-1.5 text-[#57534E] hover:bg-[#F3F2EE] hover:text-[#111110] transition"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile Workspace Badge */}
            <div className="p-3 space-y-2 border-b border-[#E5E2DC] bg-[#FAFAF7]">
              <button
                type="button"
                onClick={openCompanyProfile}
                className="w-full flex items-center justify-between gap-2 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-left hover:border-[#111110] transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#111110] truncate">
                    <Building2 className="h-3.5 w-3.5 text-[#57534E] shrink-0" />
                    <span className="truncate">{constraints.companyName}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#78716C]">
                    {constraints.stage} · {constraints.runwayMonths}m runway · Edit profile
                  </div>
                </div>
              </button>
            </div>

            {/* Mobile Navigation Links */}
            <nav className="p-3 space-y-0.5">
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
                    className={`w-full flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-[13px] font-medium transition ${
                      active
                        ? "bg-[#F3F2EE] text-[#111110]"
                        : "text-[#57534E] hover:bg-[#FAFAF7] hover:text-[#111110]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#C2410C]" : "text-[#78716C]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.id === "watchlist" && (
                      <span className="ml-auto rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] tabular-nums">
                        {workspace.watchlist.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Drawer Footer */}
          <div className="border-t border-[#E5E2DC] p-3 space-y-2 bg-[#FAFAF7]">
            <button
              type="button"
              onClick={() => {
                setSettingsTab("models");
                setActiveView("settings");
                setMobileMenuOpen(false);
              }}
              className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-left hover:border-[#111110] transition"
            >
              <div className="flex items-center gap-2 text-[11px] font-medium text-[#111110] truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-[#166534] shrink-0" />
                <span className="truncate">{activeEngineLabel}</span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#78716C] truncate">
                {workspace.savedReports.length} saved runs · Configure engine
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleSaveReport();
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
            >
              {reportSavedFlash ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#166534]" />
                  Run Archived
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5 text-[#57534E]" />
                  Save Current Run
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Razor-Sharp 52px Sticky Editorial Header */}
      <header className="sticky top-0 z-30 h-[52px] bg-[#FFFFFF] border-b border-[#E5E2DC]">
        <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Editorial Typographic Wordmark + Primary Hairline Nav */}
          <div className="flex items-center gap-4 lg:gap-6 h-full min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F3F2EE] hover:text-[#111110] transition"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveView("home")}
                className="flex items-baseline gap-2 shrink-0 focus:outline-none group"
                title="SignalLoop Home"
              >
                <span className="font-display text-[20px] font-medium tracking-[-0.025em] text-[#111110] group-hover:text-[#C2410C] transition">
                  SignalLoop
                </span>
              </button>
            </div>

            {/* Flat Underline Hairline Navigation Tabs (Desktop >= lg) */}
            <nav
              aria-label="Primary desk navigation"
              className="hidden lg:flex items-stretch h-full gap-0.5 min-w-0"
            >
              {PRIMARY_NAV_TABS.map((tab) => {
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveView(tab.id)}
                    className={`relative inline-flex items-center px-2.5 xl:px-3 text-[12.5px] font-medium whitespace-nowrap transition shrink-0 ${
                      active
                        ? "text-[#111110]"
                        : "text-[#57534E] hover:text-[#111110]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0 h-[2px] bg-[#C2410C]"
                      />
                    )}
                  </button>
                );
              })}

              {/* Compact Desk Tools Dropdown for Secondary Views */}
              <div className="relative flex items-stretch shrink-0">
                <button
                  type="button"
                  onClick={() => setToolsMenuOpen((o) => !o)}
                  aria-expanded={toolsMenuOpen}
                  className={`relative inline-flex items-center gap-1 px-2.5 xl:px-3 text-[12.5px] font-medium whitespace-nowrap transition ${
                    activeSecondaryTab
                      ? "text-[#111110]"
                      : "text-[#57534E] hover:text-[#111110]"
                  }`}
                >
                  <span>{activeSecondaryTab ? activeSecondaryTab.label : "More"}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${
                      toolsMenuOpen ? "rotate-180 text-[#C2410C]" : "text-[#78716C]"
                    }`}
                  />
                  {activeSecondaryTab && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2px] bg-[#C2410C]"
                    />
                  )}
                </button>

                {toolsMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setToolsMenuOpen(false)}
                    />
                    <div className="absolute left-0 top-full mt-1 z-40 w-52 rounded-[8px] border border-[#E5E2DC] bg-[#FFFFFF] py-1.5 shadow-[0_10px_28px_rgba(17,17,16,0.09)]">
                      {SECONDARY_NAV_TABS.map((item) => {
                        const Icon = item.icon;
                        const active = activeView === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setActiveView(item.id);
                              setToolsMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] transition ${
                              active
                                ? "bg-[#F3F2EE] font-medium text-[#111110]"
                                : "text-[#57534E] hover:bg-[#FAFAF7] hover:text-[#111110]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  active ? "text-[#C2410C]" : "text-[#78716C]"
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                          </button>
                        );
                      })}
                      <div className="my-1 border-t border-[#E5E2DC]" />
                      {UTILITY_NAV_TABS.map((item) => {
                        const Icon = item.icon;
                        const active = activeView === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setActiveView(item.id);
                              setToolsMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-[12px] transition ${
                              active
                                ? "bg-[#F3F2EE] font-medium text-[#111110]"
                                : "text-[#78716C] hover:bg-[#FAFAF7] hover:text-[#111110]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  active ? "text-[#C2410C]" : "text-[#78716C]"
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.id === "watchlist" && workspace.watchlist.length > 0 && (
                              <span className="font-mono text-[10px] text-[#78716C] tabular-nums">
                                {workspace.watchlist.length}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <div className="my-1 border-t border-[#E5E2DC]" />
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsTab("models");
                          setActiveView("settings");
                          setToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left font-mono text-[10.5px] text-[#57534E] hover:bg-[#FAFAF7] hover:text-[#111110]"
                      >
                        <Cpu className="h-3 w-3 text-[#166534] shrink-0" />
                        <span className="truncate">{activeEngineLabel}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </nav>
          </div>

          {/* Right Cluster: Calm Search Pill on Home, Full Workspace Controls on Working Views */}
          <div className="flex items-center gap-2 shrink-0">
            {activeView !== "home" && (
              <>
                <button
                  type="button"
                  onClick={openCompanyProfile}
                  title="Edit company profile, stage, runway and positioning moat"
                  className="hidden md:inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1 text-[11.5px] hover:border-[#111110] transition max-w-[220px]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#166534] shrink-0" />
                  <span className="font-medium text-[#111110] truncate">
                    {constraints.companyName}
                  </span>
                  <span className="text-[#E5E2DC]">|</span>
                  <span
                    className={`font-mono text-[10.5px] tabular-nums shrink-0 ${
                      constraints.runwayMonths <= 9
                        ? "text-[#B91C1C]"
                        : constraints.runwayMonths <= 14
                          ? "text-[#B45309]"
                          : "text-[#57534E]"
                    }`}
                  >
                    {constraints.runwayMonths}m
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveReport}
                  className="hidden xl:inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-medium text-[#57534E] hover:bg-[#F3F2EE] hover:text-[#111110] transition"
                  title="Save current war-game report to workspace history"
                >
                  {reportSavedFlash ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#166534]" />
                      <span className="text-[#166534]">Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5 text-[#78716C]" />
                      <span>Save</span>
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1 text-[11.5px] text-[#57534E] hover:border-[#111110] hover:text-[#111110] transition"
              title="Open Command Palette (Cmd+K / Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-[#78716C]" />
              {activeView === "home" && (
                <span className="hidden sm:inline text-[11.5px] text-[#57534E]">Search</span>
              )}
              <kbd className="font-mono text-[10px] text-[#57534E]">⌘K</kbd>
            </button>

            {activeView !== "home" && (
              <button
                type="button"
                onClick={handleExportBoardDeck}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-2.5 sm:px-3 py-1.5 text-[11.5px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export Brief</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Canvas */}
      <main
        ref={mainCanvasRef}
        className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 space-y-6"
      >
        {result.fallbackReason && activeView === "war-room" && (
          <div className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#B45309] flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono text-[11px]">{result.fallbackReason}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C] flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div key={activeView} className="view-enter space-y-6">
        {activeView === "home" && (
          <HomeShowcaseView
            onNavigate={(v) => setActiveView(v)}
            onOpenCommandPalette={() => setCmdOpen(true)}
            watchlistCount={workspace.watchlist.length}
            materialSignalCount={result.materialSignals.length}
            savedReportsCount={workspace.savedReports.length}
            companyName={constraints.companyName}
            tenantRefreshKey={tenantRefreshKey}
          />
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
              <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-[#111110]">
                    Ready for your competitor data
                  </div>
                  <p className="text-xs text-[#57534E]">
                    Add a competitor URL in Competitors or paste field notes in Ingest to run a strategy debate on real market changes.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView("competitors")}
                    className="rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                  >
                    Add competitor
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView("ingest")}
                    className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                  >
                    Paste field notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView("watchlist")}
                    className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                  >
                    Scan live URL
                  </button>
                </div>
              </div>
            )}

            {/* 1. Executive Verdict Hero + 3-Scenario 90-Day Comparison */}
            <ExecutiveVerdictHero result={result} isUpdating={isRunning} />

            {/* 2. Live What-If Constraint Bar */}
            <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-4 sm:px-5 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
              <div className="flex flex-wrap items-center gap-4 flex-1">
                <div className="flex items-center gap-2 shrink-0">
                  {isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2410C]" />
                  ) : (
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#57534E]" />
                  )}
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#111110]">
                    What-If Controls
                  </span>
                </div>

                <div className="hidden sm:block h-4 w-px bg-[#E5E2DC]" />

                {/* Stage */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#78716C]">Stage</span>
                  <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5">
                    {(["Seed", "Series A", "Growth"] as CompanyStage[]).map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        onClick={() =>
                          handleChangeConstraintsLive({ ...constraints, stage }, { debounce: false })
                        }
                        className={`rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition ${
                          constraints.stage === stage
                            ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                            : "text-[#57534E] hover:text-[#111110]"
                        }`}
                      >
                        {stage}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Priority */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#78716C]">Priority</span>
                  <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5">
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
                        className={`rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition ${
                          constraints.priority === priority
                            ? "bg-[#FFFFFF] text-[#C2410C] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                            : "text-[#57534E] hover:text-[#111110]"
                        }`}
                      >
                        {priority}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Runway Slider */}
                <div className="flex items-center gap-2.5 min-w-[205px] max-w-[260px] flex-1">
                  <span className="font-mono text-[10px] uppercase text-[#78716C] shrink-0">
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
                    className="w-full accent-[#C2410C] cursor-pointer"
                  />
                  <span
                    className={`font-mono text-xs font-semibold w-9 text-right tabular-nums shrink-0 ${
                      constraints.runwayMonths <= 9
                        ? "text-[#B91C1C]"
                        : constraints.runwayMonths <= 14
                          ? "text-[#B45309]"
                          : "text-[#166534]"
                    }`}
                  >
                    {constraints.runwayMonths}m
                  </span>
                </div>
              </div>

              {/* 1-Click Drilldown Switcher */}
              <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5 text-[11px] shrink-0 overflow-x-auto">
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
                    className={`rounded-[4px] px-2.5 py-1 font-medium whitespace-nowrap transition ${
                      drilldown === d.id
                        ? "bg-[#FFFFFF] text-[#C2410C] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                        : "text-[#57534E] hover:text-[#111110]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </section>

            {/* 3. Interactive Strategy Charts */}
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
              <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <GitCompareArrows className="h-4 w-4 text-[#57534E]" />
                    <div>
                      <h2 className="font-display text-[17px] font-medium text-[#111110]">
                        Compound Threat Patterns &amp; 4-Factor Signal Attribution
                      </h2>
                      <p className="text-[11px] text-[#57534E] font-mono tabular-nums mt-0.5">
                        Active Weights: Rev {Math.round(result.appliedWeights.revenueImpact * 100)}% ·
                        Moat {Math.round(result.appliedWeights.moatThreat * 100)}% · Vel{" "}
                        {Math.round(result.appliedWeights.executionVelocity * 100)}% · Evid{" "}
                        {Math.round(result.appliedWeights.evidenceStrength * 100)}%
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSignalBucket("material")}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 transition ${
                        signalBucket === "material"
                          ? "bg-[#F3F2EE] text-[#111110] font-medium"
                          : "text-[#57534E] hover:text-[#111110]"
                      }`}
                    >
                      <Filter className="h-3 w-3 text-[#166534]" />
                      Material ({result.materialSignals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignalBucket("noise")}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 transition ${
                        signalBucket === "noise"
                          ? "bg-[#F3F2EE] text-[#111110] font-medium"
                          : "text-[#57534E] hover:text-[#111110]"
                      }`}
                    >
                      Noise Blocked ({result.filteredNoise.length})
                    </button>
                  </div>
                </div>

                {/* Compound Patterns Strip */}
                {result.patterns.length > 0 && (
                  <div className="border-b border-[#E5E2DC] bg-[#FAFAF7] px-5 py-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono uppercase tracking-[0.06em] text-[#78716C]">
                        Synthesized Compound Patterns (click to highlight contributing diffs)
                      </span>
                      {highlightedPatternId && (
                        <button
                          type="button"
                          onClick={() => setHighlightedPatternId(null)}
                          className="font-mono text-[10px] text-[#C2410C] hover:underline"
                        >
                          Clear filter
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                            className={`text-left rounded-[6px] border p-3.5 transition ${
                              isSelected
                                ? "border-[#C2410C] bg-[#FFF7ED]"
                                : "border-[#E5E2DC] bg-[#FFFFFF] hover:border-[#111110]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#111110]">
                                {pat.name}
                              </span>
                              <span className="font-mono text-[10.5px] font-semibold text-[#B91C1C] tabular-nums shrink-0">
                                Threat {pat.threatScore}/100
                              </span>
                            </div>
                            <p className="text-[11.5px] text-[#57534E] mt-1 leading-relaxed">
                              {pat.strategicImplication}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              {pat.channelsCorrelated.map((ch) => (
                                <span
                                  key={ch}
                                  className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 uppercase text-[#57534E]"
                                >
                                  {ch}
                                </span>
                              ))}
                              <span className="text-[#78716C]">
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
                <div className="divide-y divide-[#E5E2DC]">
                  {displayedSignals.length === 0 ? (
                    <div className="p-8 text-center font-mono text-xs text-[#78716C]">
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
                            isHighlighted ? "bg-[#FFF7ED]" : "hover:bg-[#FAFAF7]"
                          }`}
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                            <div className="lg:col-span-3 space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${urgencyDot(sig.urgency)}`}
                                />
                                <span className="font-medium text-[13px] text-[#111110]">
                                  {sig.competitor}
                                </span>
                                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#57534E]">
                                  {sig.category}
                                </span>
                              </div>
                              <div className="text-xs text-[#57534E]">{sig.field}</div>
                              <div className="font-mono text-[10px] text-[#C2410C]">
                                {sig.attribution.dominantDriver}
                              </div>
                            </div>

                            <div className="lg:col-span-6 space-y-2">
                              <div className="rounded-[6px] border border-[#E5E2DC] overflow-hidden font-mono text-[11px]">
                                <div className="bg-[#FEF2F2] px-2.5 py-1.5 text-[#B91C1C]">
                                  <span className="inline-block w-4 font-semibold">-</span>
                                  {sig.before}
                                </div>
                                <div className="bg-[#F0FDF4] px-2.5 py-1.5 text-[#166534] border-t border-[#E5E2DC]">
                                  <span className="inline-block w-4 font-semibold">+</span>
                                  {sig.after}
                                </div>
                              </div>
                              <p className="text-xs text-[#57534E] leading-relaxed">
                                {sig.evidenceSnippet}
                              </p>
                            </div>

                            <div className="lg:col-span-3 flex lg:flex-col items-end justify-between gap-2">
                              <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
                                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-2 py-0.5 uppercase text-[#57534E]">
                                  {sig.urgency}
                                </span>
                                {sig.deltaPercent !== null && (
                                  <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-[#C2410C] font-medium">
                                    {sig.deltaPercent > 0 ? "+" : ""}
                                    {sig.deltaPercent}%
                                  </span>
                                )}
                              </div>

                              <div className="w-full max-w-[185px] space-y-1.5">
                                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                                  <span className="text-[#78716C]">Materiality</span>
                                  <span className="text-[#111110] font-semibold">
                                    {sig.materialityScore}/100
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#E5E2DC] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      sig.classification === "signal"
                                        ? "bg-[#C2410C]"
                                        : "bg-[#78716C]"
                                    }`}
                                    style={{ width: `${sig.materialityScore}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#78716C]">
                                  <button
                                    type="button"
                                    onClick={() => openEvidenceInspector(sig.competitor)}
                                    title={`Inspect ${sig.competitor} evidence provenance`}
                                    className="text-[#166534] hover:underline transition cursor-pointer"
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
                                    className="text-[#C2410C] hover:underline"
                                  >
                                    {showAttr ? "Hide factors" : "Factors"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {showAttr && (
                            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                                <span className="uppercase font-medium text-[#111110]">
                                  4-Factor Attribution Breakdown
                                </span>
                                <span className="text-[#57534E]">{sig.attribution.explanation}</span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[10px] tabular-nums">
                                {[
                                  {
                                    label: `Revenue (${Math.round(sig.attribution.weights.revenueImpact * 100)}%)`,
                                    val: sig.attribution.revenueImpact,
                                    color: "bg-[#C2410C]",
                                  },
                                  {
                                    label: `Moat (${Math.round(sig.attribution.weights.moatThreat * 100)}%)`,
                                    val: sig.attribution.moatThreat,
                                    color: "bg-[#111110]",
                                  },
                                  {
                                    label: `Velocity (${Math.round(sig.attribution.weights.executionVelocity * 100)}%)`,
                                    val: sig.attribution.executionVelocity,
                                    color: "bg-[#78716C]",
                                  },
                                  {
                                    label: `Evidence (${Math.round(sig.attribution.weights.evidenceStrength * 100)}%)`,
                                    val: sig.attribution.evidenceStrength,
                                    color: "bg-[#166534]",
                                  },
                                ].map((f) => (
                                  <div key={f.label} className="space-y-1">
                                    <div className="flex justify-between text-[#57534E]">
                                      <span className="truncate">{f.label}</span>
                                      <span className="text-[#111110] font-medium">{f.val}</span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[#E5E2DC] overflow-hidden">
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
        </div>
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
        defaultCollapsed={true}
      />
    </div>
  );
}
