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
  ChevronRight,
  Download,
  FileInput,
  Filter,
  GitCompareArrows,
  Globe,
  Loader2,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  SlidersHorizontal,
  Webhook,
  X,
} from "lucide-react";
import { MARKET_PRESETS } from "@/lib/agent/presets";
import type {
  AnalysisResult,
  AttributionWeights,
  CompanyConstraints,
  CompanyStage,
  CompetitorSnapshotItem,
  CustomPromptDirectives,
  PriorityKPI,
  SavedReport,
  ScoredSignal,
  WatchlistItem,
  WebhookDeliveryLog,
} from "@/lib/agent/types";
import {
  DEFAULT_WORKSPACE,
  loadWorkspaceState,
  resetWorkspaceState,
  saveWorkspaceState,
  type ModelSettingsState,
  type WorkspaceState,
} from "@/lib/workspace-storage";
import { CommandPalette, type AppViewId } from "./CommandPalette";
import { HowToUseView } from "./HowToUseView";
import { ExecutiveVerdictHero } from "./ExecutiveVerdictHero";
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

interface SignalLoopAppProps {
  initialResult: AnalysisResult;
  initialPresetId: string;
}

type WarRoomDrilldown = "overview" | "telemetry" | "signals" | "debate" | "artifacts";

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{
    id: AppViewId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    label: "Get Started",
    items: [{ id: "guide", label: "How to Use", icon: BookOpen }],
  },
  {
    label: "Intelligence",
    items: [
      { id: "war-room", label: "War Room", icon: Activity },
      { id: "watchlist", label: "Live Watchlist", icon: Globe },
      { id: "ingest", label: "Ingest Intel", icon: FileInput },
    ],
  },
  {
    label: "Operations",
    items: [
      { id: "calibration", label: "Calibration & Prompts", icon: Sliders },
      { id: "integrations", label: "Integrations", icon: Webhook },
    ],
  },
  {
    label: "Research",
    items: [
      { id: "evals", label: "Research & Evals", icon: BarChart3 },
      { id: "architecture", label: "Architecture", icon: Network },
    ],
  },
  {
    label: "System",
    items: [{ id: "settings", label: "Settings", icon: Settings }],
  },
];

const VIEW_LABELS: Record<AppViewId, string> = {
  guide: "How to Use",
  "war-room": "War Room",
  watchlist: "Live Watchlist",
  ingest: "Ingest Intel",
  calibration: "Calibration & Prompts",
  integrations: "Integrations",
  evals: "Research & Evals",
  architecture: "Architecture",
  settings: "Settings",
};

export function SignalLoopApp({
  initialResult,
  initialPresetId,
}: SignalLoopAppProps) {
  const [activeView, setActiveView] = useState<AppViewId>("war-room");
  const [settingsTab, setSettingsTab] = useState<"models" | "workspace" | "reports">("models");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [selectedPresetId, setSelectedPresetId] = useState(initialPresetId);
  const [constraints, setConstraints] = useState<CompanyConstraints>(
    initialResult.constraints
  );
  const [activeSnapshots, setActiveSnapshots] = useState<CompetitorSnapshotItem[]>(
    MARKET_PRESETS.find((p) => p.id === initialPresetId)?.snapshots ??
      MARKET_PRESETS[0].snapshots
  );
  const [result, setResult] = useState<AnalysisResult>(initialResult);
  const [drilldown, setDrilldown] = useState<WarRoomDrilldown>("overview");
  const [signalBucket, setSignalBucket] = useState<"material" | "noise">("material");
  const [highlightedPatternId, setHighlightedPatternId] = useState<string | null>(null);
  const [expandedSignalIds, setExpandedSignalIds] = useState<Record<string, boolean>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [animateSignal, setAnimateSignal] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportSavedFlash, setReportSavedFlash] = useState(false);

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

  // Hydrate persistent workspace from localStorage on client mount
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

  const handleSelectPreset = (presetId: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (presetId === "custom") {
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
      return;
    }

    const preset = MARKET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(presetId);
    setConstraints(preset.constraints);
    setActiveSnapshots(preset.snapshots);
    setHighlightedPatternId(null);
    void executePipeline({
      presetId,
      nextConstraints: preset.constraints,
      nextSnapshots: preset.snapshots,
      animateDag: true,
    });
  };

  const handleChangeConstraintsLive = (
    next: CompanyConstraints,
    options?: { debounce?: boolean }
  ) => {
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
    const defaultPreset = MARKET_PRESETS.find((p) => p.id === initialPresetId) ?? MARKET_PRESETS[0];
    setSelectedPresetId(defaultPreset.id);
    setConstraints(defaultPreset.constraints);
    setActiveSnapshots(defaultPreset.snapshots);
    void executePipeline({
      presetId: defaultPreset.id,
      nextConstraints: defaultPreset.constraints,
      nextSnapshots: defaultPreset.snapshots,
      nextWeights: fresh.attributionWeights,
      nextDirectives: fresh.customPromptDirectives,
      animateDag: true,
    });
  };

  const handleApplyCalibration = (
    nextWeights: AttributionWeights,
    nextDirectives: CustomPromptDirectives
  ) => {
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
    if (u === "High") return "bg-[#ef4444]";
    if (u === "Med") return "bg-[#f59e0b]";
    return "bg-[#62666d]";
  };

  const renderSidebarContent = (collapsed: boolean, isMobileDrawer = false) => (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4 overflow-y-auto">
        {/* Brand + Workspace Header */}
        <div className="flex items-center justify-between px-3 py-2.5 min-h-[52px] border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0ea5e9] text-[#08090a]">
              <Radar className="h-3.5 w-3.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-semibold tracking-tight text-[#f7f8f8] truncate">
                    SignalLoop
                  </span>
                  <span className="font-mono text-[9px] text-[#38bdf8]">3.0</span>
                </div>
                <button
                  type="button"
                  onClick={openCompanyProfile}
                  title="Edit company profile"
                  className="block max-w-[140px] truncate text-left font-mono text-[10px] text-[#8a8f98] hover:text-[#38bdf8] transition"
                >
                  {constraints.companyName}
                </button>
              </div>
            )}
          </div>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded p-1 text-[#8a8f98] hover:bg-[#222428] hover:text-[#f7f8f8] transition"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:inline-flex rounded p-1 text-[#62666d] hover:bg-[#222428] hover:text-[#d0d6e0] transition"
              aria-label="Toggle sidebar"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="px-2 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#62666d]">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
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
                    title={collapsed ? item.label : undefined}
                    className={`relative w-full flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
                      active
                        ? "bg-[#222428] text-[#f7f8f8]"
                        : "text-[#8a8f98] hover:bg-[#191a1b] hover:text-[#d0d6e0]"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#38bdf8]"
                      />
                    )}
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#38bdf8]" : "text-[#62666d]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {!collapsed && item.id === "watchlist" && (
                      <span className="ml-auto font-mono text-[10px] text-[#62666d]">
                        {workspace.watchlist.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer: Active Engine + Workspace Company */}
      <div className="border-t border-white/[0.06] p-3 space-y-2">
        {!collapsed ? (
          <>
            <button
              type="button"
              onClick={() => {
                setSettingsTab("models");
                setActiveView("settings");
                setMobileMenuOpen(false);
              }}
              className="w-full rounded-md border border-white/[0.06] bg-[#191a1b] px-2.5 py-2 text-left hover:bg-[#222428] transition"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#f7f8f8] truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] shrink-0" />
                <span className="truncate">
                  {result.mode === "live-llm"
                    ? result.providerUsed
                    : "Local Quantitative Engine"}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#62666d] truncate">
                {constraints.companyName} · {workspace.savedReports.length} saved runs
              </div>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSettingsTab("models");
              setActiveView("settings");
            }}
            className="mx-auto flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.07] bg-[#191a1b]"
            title={result.providerUsed}
          >
            <span className="h-2 w-2 rounded-full bg-[#10b981]" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08090a] text-[#f7f8f8] flex">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-white/[0.07] bg-[#0f1011] sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? "w-[60px]" : "w-[236px]"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer Sidebar */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className="absolute inset-0 bg-black/75 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        />
        <div
          className={`relative w-[264px] max-w-[82vw] h-full bg-[#0f1011] border-r border-white/[0.08] shadow-2xl transition-transform duration-200 ease-out ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {renderSidebarContent(false, true)}
        </div>
      </div>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb & Command Bar */}
        <header className="sticky top-0 z-30 h-12 border-b border-white/[0.07] bg-[#0f1011]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded p-1.5 text-[#8a8f98] hover:bg-[#222428] hover:text-[#f7f8f8]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Breadcrumbs */}
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-[#62666d] hidden sm:inline">SignalLoop</span>
              <ChevronRight className="h-3 w-3 text-[#62666d] hidden sm:inline shrink-0" />
              <span className="font-medium text-[#f7f8f8] shrink-0">
                {VIEW_LABELS[activeView]}
              </span>
              <ChevronRight className="h-3 w-3 text-[#62666d] shrink-0" />
              <select
                value={selectedPresetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                aria-label="Market Workspace"
                className="rounded border border-white/[0.07] bg-[#191a1b] px-2 py-0.5 text-xs text-[#d0d6e0] focus:border-[#0ea5e9] focus:outline-none max-w-[215px] truncate"
              >
                <option value="custom">
                  ★ My Custom Company ({workspace.companyProfile?.companyName ?? constraints.companyName})
                </option>
                <optgroup label="Industry Starter Presets">
                  {MARKET_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Customize Company Quick Button */}
            <button
              type="button"
              onClick={openCompanyProfile}
              className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-[#0ea5e9]/35 bg-[#0ea5e9]/10 px-2.5 py-1 text-xs font-medium text-[#38bdf8] hover:bg-[#0ea5e9]/20 transition"
              title="Customize SignalLoop for your own company & positioning"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Customize Company</span>
            </button>

            {/* Cmd+K Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1 text-xs text-[#8a8f98] hover:bg-[#222428] hover:text-[#f7f8f8] transition"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Command...</span>
              <kbd className="rounded border border-white/[0.08] bg-[#08090a] px-1.5 py-0.2 font-mono text-[10px] text-[#62666d]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleSaveReport}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1 text-xs text-[#d0d6e0] hover:bg-[#222428] transition"
              title="Save current war-game report to workspace history"
            >
              {reportSavedFlash ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#10b981]" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5 text-[#8a8f98]" />
                  Save Run
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportBoardDeck}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-2.5 py-1 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Board Deck</span>
            </button>
          </div>
        </header>

        {/* Main Scrollable Canvas */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {result.fallbackReason && activeView === "war-room" && (
            <div className="rounded-md border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3.5 py-2 text-xs text-[#f7f8f8] flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
              <span className="font-mono text-[11px]">{result.fallbackReason}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-md border border-[#ef4444]/35 bg-[#ef4444]/10 px-3.5 py-2 text-xs text-[#f7f8f8] flex items-center gap-2">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#ef4444]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeView === "guide" && (
            <HowToUseView
              companyName={constraints.companyName}
              watchlistCount={workspace.watchlist.length}
              materialSignalCount={result.materialSignals.length}
              engineMode={result.mode}
              providerUsed={result.providerUsed}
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
              {/* 1. Executive Verdict Hero + 3-Scenario 90-Day Comparison */}
              <ExecutiveVerdictHero result={result} isUpdating={isRunning} />

              {/* 2. Live What-If Constraint Bar */}
              <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] px-4 sm:px-5 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 flex-1">
                  <div className="flex items-center gap-2 shrink-0">
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38bdf8]" />
                    ) : (
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#8a8f98]" />
                    )}
                    <span className="text-xs font-medium text-[#f7f8f8]">What-If Controls</span>
                  </div>

                  <div className="hidden sm:block h-5 w-px bg-white/[0.07]" />

                  {/* Stage */}
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase text-[#62666d]">Stage</span>
                    <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5">
                      {(["Seed", "Series A", "Growth"] as CompanyStage[]).map((stage) => (
                        <button
                          key={stage}
                          type="button"
                          onClick={() =>
                            handleChangeConstraintsLive({ ...constraints, stage }, { debounce: false })
                          }
                          className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                            constraints.stage === stage
                              ? "bg-[#222428] text-[#f7f8f8]"
                              : "text-[#8a8f98] hover:text-[#d0d6e0]"
                          }`}
                        >
                          {stage}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Priority */}
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase text-[#62666d]">Priority</span>
                    <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5">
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
                          className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                            constraints.priority === priority
                              ? "bg-[#222428] text-[#38bdf8]"
                              : "text-[#8a8f98] hover:text-[#d0d6e0]"
                          }`}
                        >
                          {priority}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Runway Slider */}
                  <div className="flex items-center gap-2.5 min-w-[200px] max-w-[250px] flex-1">
                    <span className="font-mono text-[10px] uppercase text-[#62666d] shrink-0">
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
                      className="w-full accent-[#0ea5e9] cursor-pointer"
                    />
                    <span
                      className={`font-mono text-xs font-medium w-9 text-right tabular-nums shrink-0 ${
                        constraints.runwayMonths <= 9
                          ? "text-[#ef4444]"
                          : constraints.runwayMonths <= 14
                            ? "text-[#f59e0b]"
                            : "text-[#10b981]"
                      }`}
                    >
                      {constraints.runwayMonths}m
                    </span>
                  </div>
                </div>

                {/* 1-Click Drilldown Switcher */}
                <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5 text-[11px] shrink-0 overflow-x-auto">
                  {(
                    [
                      { id: "overview", label: "Full Brief" },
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
                      className={`rounded px-2.5 py-1 font-medium whitespace-nowrap transition ${
                        drilldown === d.id
                          ? "bg-[#222428] text-[#f7f8f8]"
                          : "text-[#8a8f98] hover:text-[#d0d6e0]"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* 3. OpenTelemetry Span Waterfall + 7-Node Interactive DAG */}
              {(drilldown === "overview" || drilldown === "telemetry") && (
                <AgentDagWaterfall
                  result={result}
                  showWaterfall={drilldown === "telemetry"}
                  animateSignal={animateSignal}
                  skipAnimationInitially={true}
                />
              )}

              {/* 4. Cross-Signal Compound Patterns + 4-Factor Attribution Matrix */}
              {(drilldown === "overview" || drilldown === "signals") && (
                <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
                  <div className="border-b border-white/[0.06] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <GitCompareArrows className="h-4 w-4 text-[#38bdf8]" />
                      <div>
                        <h2 className="text-sm font-semibold text-[#f7f8f8]">
                          Compound Threat Patterns &amp; 4-Factor Signal Attribution
                        </h2>
                        <p className="text-xs text-[#8a8f98] font-mono tabular-nums">
                          Active Weights: Rev {Math.round(result.appliedWeights.revenueImpact * 100)}% ·
                          Moat {Math.round(result.appliedWeights.moatThreat * 100)}% · Vel{" "}
                          {Math.round(result.appliedWeights.executionVelocity * 100)}% · Evid{" "}
                          {Math.round(result.appliedWeights.evidenceStrength * 100)}%
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex rounded-md border border-white/[0.07] bg-[#08090a] p-0.5 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSignalBucket("material")}
                        className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition ${
                          signalBucket === "material"
                            ? "bg-[#222428] text-[#f7f8f8]"
                            : "text-[#8a8f98] hover:text-[#d0d6e0]"
                        }`}
                      >
                        <Filter className="h-3 w-3 text-[#10b981]" />
                        Material ({result.materialSignals.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSignalBucket("noise")}
                        className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition ${
                          signalBucket === "noise"
                            ? "bg-[#222428] text-[#f7f8f8]"
                            : "text-[#8a8f98] hover:text-[#d0d6e0]"
                        }`}
                      >
                        Noise Blocked ({result.filteredNoise.length})
                      </button>
                    </div>
                  </div>

                  {/* Compound Patterns Strip */}
                  {result.patterns.length > 0 && (
                    <div className="border-b border-white/[0.06] bg-[#08090a]/50 px-5 py-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-wider text-[#8a8f98]">
                          Synthesized Compound Patterns (click to highlight contributing diffs)
                        </span>
                        {highlightedPatternId && (
                          <button
                            type="button"
                            onClick={() => setHighlightedPatternId(null)}
                            className="font-mono text-[10px] text-[#38bdf8] hover:underline"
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
                              className={`text-left rounded-md border p-3 transition ${
                                isSelected
                                  ? "border-[#0ea5e9]/50 bg-[#191a1b]"
                                  : "border-white/[0.06] bg-[#0f1011] hover:bg-[#191a1b]/70"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-[#f7f8f8]">
                                  {pat.name}
                                </span>
                                <span className="font-mono text-[10px] font-medium text-[#ef4444] tabular-nums shrink-0">
                                  Threat {pat.threatScore}/100
                                </span>
                              </div>
                              <p className="text-[11px] text-[#8a8f98] mt-1 leading-relaxed">
                                {pat.strategicImplication}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                {pat.channelsCorrelated.map((ch) => (
                                  <span
                                    key={ch}
                                    className="rounded border border-white/[0.07] bg-[#08090a] px-1.5 py-0.5 uppercase text-[#8a8f98]"
                                  >
                                    {ch}
                                  </span>
                                ))}
                                <span className="text-[#62666d]">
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
                  <div className="divide-y divide-white/[0.05]">
                    {displayedSignals.length === 0 ? (
                      <div className="p-8 text-center font-mono text-xs text-[#62666d]">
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
                              isHighlighted ? "bg-[#191a1b]" : "hover:bg-[#191a1b]/40"
                            }`}
                          >
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                              <div className="lg:col-span-3 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${urgencyDot(sig.urgency)}`}
                                  />
                                  <span className="font-medium text-[13px] text-[#f7f8f8]">
                                    {sig.competitor}
                                  </span>
                                  <span className="rounded border border-white/[0.07] bg-[#08090a] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#8a8f98]">
                                    {sig.category}
                                  </span>
                                </div>
                                <div className="text-xs text-[#d0d6e0]">{sig.field}</div>
                                <div className="font-mono text-[10px] text-[#8a8f98]">
                                  {sig.attribution.dominantDriver}
                                </div>
                              </div>

                              <div className="lg:col-span-6 space-y-2">
                                <div className="rounded border border-white/[0.06] bg-[#08090a] p-2.5 font-mono text-[11px] space-y-1">
                                  <div className="text-[#8a8f98]">
                                    <span className="inline-block w-4 text-[#ef4444]">-</span>
                                    {sig.before}
                                  </div>
                                  <div className="text-[#f7f8f8]">
                                    <span className="inline-block w-4 text-[#10b981]">+</span>
                                    {sig.after}
                                  </div>
                                </div>
                                <p className="text-xs text-[#8a8f98] leading-relaxed">
                                  {sig.evidenceSnippet}
                                </p>
                              </div>

                              <div className="lg:col-span-3 flex lg:flex-col items-end justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
                                  <span className="rounded border border-white/[0.07] bg-[#191a1b] px-2 py-0.5 uppercase text-[#d0d6e0]">
                                    {sig.urgency}
                                  </span>
                                  {sig.deltaPercent !== null && (
                                    <span className="rounded border border-white/[0.07] bg-[#08090a] px-2 py-0.5 text-[#f59e0b]">
                                      {sig.deltaPercent > 0 ? "+" : ""}
                                      {sig.deltaPercent}%
                                    </span>
                                  )}
                                </div>

                                <div className="w-full max-w-[185px] space-y-1.5">
                                  <div className="flex justify-between font-mono text-[11px] tabular-nums">
                                    <span className="text-[#62666d]">Materiality</span>
                                    <span className="text-[#f7f8f8] font-medium">
                                      {sig.materialityScore}/100
                                    </span>
                                  </div>
                                  <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        sig.classification === "signal"
                                          ? "bg-[#0ea5e9]"
                                          : "bg-[#62666d]"
                                      }`}
                                      style={{ width: `${sig.materialityScore}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between font-mono text-[10px] text-[#62666d]">
                                    <span>Conf {sig.evidenceConfidence}%</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedSignalIds((prev) => ({
                                          ...prev,
                                          [sig.id]: !prev[sig.id],
                                        }))
                                      }
                                      className="text-[#38bdf8] hover:underline"
                                    >
                                      {showAttr ? "Hide factors" : "Factors"}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {showAttr && (
                              <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                                  <span className="uppercase text-[#8a8f98]">
                                    4-Factor Attribution Breakdown
                                  </span>
                                  <span className="text-[#62666d]">{sig.attribution.explanation}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[10px] tabular-nums">
                                  {[
                                    {
                                      label: `Revenue (${Math.round(sig.attribution.weights.revenueImpact * 100)}%)`,
                                      val: sig.attribution.revenueImpact,
                                    },
                                    {
                                      label: `Moat (${Math.round(sig.attribution.weights.moatThreat * 100)}%)`,
                                      val: sig.attribution.moatThreat,
                                    },
                                    {
                                      label: `Velocity (${Math.round(sig.attribution.weights.executionVelocity * 100)}%)`,
                                      val: sig.attribution.executionVelocity,
                                    },
                                    {
                                      label: `Evidence (${Math.round(sig.attribution.weights.evidenceStrength * 100)}%)`,
                                      val: sig.attribution.evidenceStrength,
                                    },
                                  ].map((f) => (
                                    <div key={f.label} className="space-y-1">
                                      <div className="flex justify-between text-[#8a8f98]">
                                        <span className="truncate">{f.label}</span>
                                        <span className="text-[#f7f8f8]">{f.val}</span>
                                      </div>
                                      <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-[#0ea5e9]"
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

              {/* 5. 3-Agent Debate Arena */}
              {(drilldown === "overview" || drilldown === "debate") && (
                <DebateArena debate={result.debate} />
              )}

              {/* 6. 4 Board Artifacts */}
              {(drilldown === "overview" || drilldown === "artifacts") && (
                <ArtifactsPanel
                  result={result}
                  onExportBoardDeck={handleExportBoardDeck}
                  onOpenIntegrations={() => setActiveView("integrations")}
                />
              )}
            </>
          )}

          {activeView === "watchlist" && (
            <WatchlistView
              watchlist={workspace.watchlist}
              onUpdateWatchlist={handleUpdateWatchlist}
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
              savedReports={workspace.savedReports}
              onLoadReport={handleLoadReport}
              onDeleteReport={handleDeleteReport}
            />
          )}
        </main>
      </div>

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
    </div>
  );
}
