"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Cpu,
  Eye,
  Filter,
  GitCompareArrows,
  KeyRound,
  Layers,
  Network,
  Radar,
  ShieldAlert,
  Sparkles,
  TerminalSquare,
} from "lucide-react";
import { MARKET_PRESETS } from "@/lib/agent/presets";
import type {
  AnalysisResult,
  CompanyConstraints,
  CompetitorSnapshotItem,
  LiveUrlTarget,
  ScoredSignal,
} from "@/lib/agent/types";
import { ByokModal, type ByokSettings } from "./ByokModal";
import { ExecutiveVerdictHero } from "./ExecutiveVerdictHero";
import { CustomSignalBuilder } from "./CustomSignalBuilder";
import { AgentDagWaterfall } from "./AgentDagWaterfall";
import { DebateArena } from "./DebateArena";
import { ArtifactsPanel } from "./ArtifactsPanel";
import { EvalsPanel } from "./EvalsPanel";
import { ArchitectureSvg } from "./ArchitectureSvg";

interface MissionControlProps {
  initialResult: AnalysisResult;
  initialPresetId: string;
}

export function MissionControl({
  initialResult,
  initialPresetId,
}: MissionControlProps) {
  const [activeTab, setActiveTab] = useState<"mission" | "evals" | "architecture">(
    "mission"
  );
  const [viewMode, setViewMode] = useState<"executive" | "telemetry">("executive");
  const [selectedPresetId, setSelectedPresetId] = useState(initialPresetId);
  const [constraints, setConstraints] = useState<CompanyConstraints>(
    initialResult.constraints
  );
  const [customSnapshots, setCustomSnapshots] = useState<CompetitorSnapshotItem[]>([]);
  const [liveUrls, setLiveUrls] = useState<LiveUrlTarget[]>([]);
  const [result, setResult] = useState<AnalysisResult>(initialResult);
  const [signalView, setSignalView] = useState<"material" | "noise">("material");
  const [highlightedPatternId, setHighlightedPatternId] = useState<string | null>(null);
  const [expandedAttributionIds, setExpandedAttributionIds] = useState<Record<string, boolean>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [animateSignal, setAnimateSignal] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [byokOpen, setByokOpen] = useState(false);
  const [byokSettings, setByokSettings] = useState<ByokSettings>({
    provider: "gemini",
    apiKey: "",
    model: "gemini-2.5-flash",
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const executePipeline = async (params: {
    presetId: string;
    nextConstraints: CompanyConstraints;
    nextCustomSnapshots: CompetitorSnapshotItem[];
    nextLiveUrls: LiveUrlTarget[];
    nextByok?: ByokSettings;
    animateDag?: boolean;
  }) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setErrorMsg(null);
    const preset =
      MARKET_PRESETS.find((p) => p.id === params.presetId) ?? MARKET_PRESETS[0];
    const llm = params.nextByok ?? byokSettings;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetId: preset.id,
          constraints: params.nextConstraints,
          snapshots: [...preset.snapshots, ...params.nextCustomSnapshots],
          liveUrls: params.nextLiveUrls,
          llmConfig: llm.apiKey
            ? {
                provider: llm.provider,
                apiKey: llm.apiKey,
                model: llm.model,
              }
            : undefined,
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
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = MARKET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSelectedPresetId(presetId);
    setConstraints(preset.constraints);
    setCustomSnapshots([]);
    setLiveUrls([]);
    setHighlightedPatternId(null);
    void executePipeline({
      presetId,
      nextConstraints: preset.constraints,
      nextCustomSnapshots: [],
      nextLiveUrls: [],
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
          presetId: selectedPresetId,
          nextConstraints: next,
          nextCustomSnapshots: customSnapshots,
          nextLiveUrls: liveUrls,
          animateDag: false,
        });
      }, 150);
    } else {
      void executePipeline({
        presetId: selectedPresetId,
        nextConstraints: next,
        nextCustomSnapshots: customSnapshots,
        nextLiveUrls: liveUrls,
        animateDag: false,
      });
    }
  };

  const handleAddSnapshot = (item: CompetitorSnapshotItem) => {
    const nextSnapshots = [...customSnapshots, item];
    setCustomSnapshots(nextSnapshots);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: nextSnapshots,
      nextLiveUrls: liveUrls,
      animateDag: true,
    });
  };

  const handleAddBatchSnapshots = (items: CompetitorSnapshotItem[]) => {
    const nextSnapshots = [...customSnapshots, ...items];
    setCustomSnapshots(nextSnapshots);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: nextSnapshots,
      nextLiveUrls: liveUrls,
      animateDag: true,
    });
  };

  const handleRemoveSnapshot = (id: string) => {
    const nextSnapshots = customSnapshots.filter((x) => x.id !== id);
    setCustomSnapshots(nextSnapshots);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: nextSnapshots,
      nextLiveUrls: liveUrls,
      animateDag: false,
    });
  };

  const handleAddLiveUrl = (item: LiveUrlTarget) => {
    const nextUrls = [...liveUrls, item];
    setLiveUrls(nextUrls);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: customSnapshots,
      nextLiveUrls: nextUrls,
      animateDag: true,
    });
  };

  const handleRemoveLiveUrl = (idx: number) => {
    const nextUrls = liveUrls.filter((_, i) => i !== idx);
    setLiveUrls(nextUrls);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: customSnapshots,
      nextLiveUrls: nextUrls,
      animateDag: false,
    });
  };

  const handleRunAnalysis = () => {
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: customSnapshots,
      nextLiveUrls: liveUrls,
      animateDag: true,
    });
  };

  const handleSaveByok = (next: ByokSettings) => {
    setByokSettings(next);
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: customSnapshots,
      nextLiveUrls: liveUrls,
      nextByok: next,
      animateDag: true,
    });
  };

  const displayedSignals: ScoredSignal[] =
    signalView === "material" ? result.materialSignals : result.filteredNoise;

  const activePattern = result.patterns.find((p) => p.id === highlightedPatternId);
  const highlightedSignalIds = new Set(activePattern?.supportingSignalIds ?? []);

  const urgencyBadge = (u: ScoredSignal["urgency"]) => {
    if (u === "High") return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    if (u === "Med") return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    return "border-slate-700 bg-slate-800 text-slate-400";
  };

  return (
    <div className="min-h-screen bg-[#070B14] mission-grid-bg">
      {/* Top Sticky War Room Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#070B14]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-inner">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold tracking-tight text-white">
                  SignalLoop
                </span>
                <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                  v2.0
                </span>
              </div>
              <p className="hidden xl:block text-[11px] text-slate-400">
                7-Node Multi-Agent War-Gaming &amp; Scenario Intelligence
              </p>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F172A] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("mission")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "mission"
                  ? "bg-slate-800 text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              War Room
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("evals")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "evals"
                  ? "bg-slate-800 text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Evals
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("architecture")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "architecture"
                  ? "bg-slate-800 text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              Architecture
            </button>
          </nav>

          {/* Right: Executive vs Deep Telemetry Toggle + Engine Badge + BYOK */}
          <div className="flex items-center gap-2">
            {activeTab === "mission" && (
              <div className="hidden md:inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode("executive")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                    viewMode === "executive"
                      ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  Executive
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("telemetry")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                    viewMode === "telemetry"
                      ? "bg-violet-500/20 text-violet-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <TerminalSquare className="h-3 w-3" />
                  Deep Telemetry
                </button>
              </div>
            )}

            <span
              className={`hidden lg:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium ${
                result.mode === "live-llm"
                  ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              }`}
              title={result.providerUsed}
            >
              {result.mode === "live-llm" ? (
                <Sparkles className="h-3 w-3" />
              ) : (
                <Cpu className="h-3 w-3" />
              )}
              {result.mode === "live-llm" ? "Live LLM" : "Deterministic V2"}
            </span>

            <button
              type="button"
              onClick={() => setByokOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 transition"
            >
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">BYOK</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-5 space-y-5">
        {result.fallbackReason && activeTab === "mission" && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="font-mono">{result.fallbackReason}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {activeTab === "mission" && (
          <>
            {/* 1. Clean 1-Click Market Preset Bar */}
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    1-Click Market Presets
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="md:hidden inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => setViewMode("executive")}
                      className={`rounded px-2 py-0.5 ${
                        viewMode === "executive" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400"
                      }`}
                    >
                      Exec
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("telemetry")}
                      className={`rounded px-2 py-0.5 ${
                        viewMode === "telemetry" ? "bg-violet-500/20 text-violet-300" : "text-slate-400"
                      }`}
                    >
                      Telemetry
                    </button>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    Run <strong className="text-slate-300">{result.runId}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {MARKET_PRESETS.map((preset) => {
                  const active = preset.id === selectedPresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`text-left rounded-xl border px-3.5 py-2.5 transition ${
                        active
                          ? "border-cyan-500/70 bg-cyan-500/[0.09] shadow-md shadow-cyan-500/10"
                          : "border-slate-800 bg-[#0F172A] hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">
                          {preset.name}
                        </span>
                        {active && (
                          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {preset.competitors.map((comp) => (
                          <span
                            key={comp}
                            className="rounded border border-slate-700/80 bg-[#070B14] px-1.5 py-0.5 font-mono text-[9px] text-slate-300"
                          >
                            {comp}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Prominent Executive Verdict Hero Card + 3-Column 90-Day Scenarios */}
            <ExecutiveVerdictHero result={result} isUpdating={isRunning} />

            {/* 3. Live Interactive What-If Constraint Bar + Collapsible Custom Drawer */}
            <CustomSignalBuilder
              constraints={constraints}
              onChangeConstraintsLive={handleChangeConstraintsLive}
              customSnapshots={customSnapshots}
              onAddSnapshot={handleAddSnapshot}
              onAddBatchSnapshots={handleAddBatchSnapshots}
              onRemoveSnapshot={handleRemoveSnapshot}
              liveUrls={liveUrls}
              onAddLiveUrl={handleAddLiveUrl}
              onRemoveLiveUrl={handleRemoveLiveUrl}
              onRunAnalysis={handleRunAnalysis}
              isRunning={isRunning}
            />

            {/* 4. Interactive Live 7-Node Multi-Agent DAG & Telemetry Waterfall */}
            <AgentDagWaterfall
              result={result}
              viewMode={viewMode}
              animateSignal={animateSignal}
            />

            {/* 5. Cross-Signal Compound Patterns + Signal Diff Matrix with Feature Attribution */}
            <section className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
              <div className="border-b border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <GitCompareArrows className="h-4 w-4 text-emerald-400" />
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Cross-Signal Patterns &amp; Factor Attribution Matrix
                    </h2>
                    <p className="text-xs text-slate-400">
                      Every diff exposes exact weighted scores (Revenue 32%, Moat 26%, Velocity
                      22%, Evidence 20%) + multi-channel correlation.
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-lg border border-slate-800 bg-[#070B14] p-0.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => setSignalView("material")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                      signalView === "material"
                        ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Filter className="h-3 w-3" />
                    Material Signals ({result.materialSignals.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignalView("noise")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                      signalView === "noise"
                        ? "bg-rose-500/20 text-rose-300 font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Filtered Noise ({result.filteredNoise.length})
                  </button>
                </div>
              </div>

              {/* Correlated Compound Strategic Patterns Strip */}
              {result.patterns.length > 0 && (
                <div className="border-b border-slate-800 bg-[#070B14]/70 px-5 py-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                      Synthesized Compound Patterns (Click to highlight supporting signals)
                    </span>
                    {highlightedPatternId && (
                      <button
                        type="button"
                        onClick={() => setHighlightedPatternId(null)}
                        className="font-mono text-[10px] text-cyan-300 hover:underline"
                      >
                        Clear highlight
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
                              ? "border-amber-400 bg-amber-500/15"
                              : "border-slate-800 bg-[#0F172A] hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">
                              {pat.name}
                            </span>
                            <span className="rounded border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 shrink-0">
                              Threat {pat.threatScore}/100
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                            {pat.strategicImplication}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            {pat.channelsCorrelated.map((ch) => (
                              <span
                                key={ch}
                                className="rounded border border-slate-700 bg-[#070B14] px-1.5 py-0.5 uppercase text-cyan-300"
                              >
                                {ch}
                              </span>
                            ))}
                            <span className="text-slate-500">
                              • {pat.supportingSignalIds.length} signal(s)
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-800/80">
                {displayedSignals.length === 0 ? (
                  <div className="p-8 text-center font-mono text-xs text-slate-400">
                    No entries in this bucket for the current snapshot set.
                  </div>
                ) : (
                  displayedSignals.map((sig) => {
                    const isHighlighted = highlightedSignalIds.has(sig.id);
                    const showAttr =
                      viewMode === "telemetry" || Boolean(expandedAttributionIds[sig.id]);

                    return (
                      <div
                        key={sig.id}
                        className={`p-4 sm:px-5 transition space-y-3 ${
                          isHighlighted
                            ? "bg-amber-500/[0.07] ring-1 ring-inset ring-amber-400/40"
                            : "hover:bg-slate-800/25"
                        }`}
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                          <div className="lg:col-span-3 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-sm text-white">
                                {sig.competitor}
                              </span>
                              <span className="rounded border border-slate-700 bg-[#070B14] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                                {sig.category}
                              </span>
                            </div>
                            <div className="text-xs font-medium text-slate-200">
                              {sig.field}
                            </div>
                            <div className="font-mono text-[10px] text-cyan-300">
                              Driver: {sig.attribution.dominantDriver}
                            </div>
                          </div>

                          <div className="lg:col-span-6 space-y-2">
                            <div className="rounded-lg border border-slate-800 bg-[#070B14] p-2.5 font-mono text-[11px] space-y-1">
                              <div className="text-rose-300/90">
                                <span className="inline-block w-4 text-rose-400">-</span>
                                {sig.before}
                              </div>
                              <div className="text-emerald-300">
                                <span className="inline-block w-4 text-emerald-400">+</span>
                                {sig.after}
                              </div>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {sig.evidenceSnippet}
                            </p>
                          </div>

                          <div className="lg:col-span-3 flex lg:flex-col items-end justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${urgencyBadge(
                                  sig.urgency
                                )}`}
                              >
                                {sig.urgency}
                              </span>
                              {sig.deltaPercent !== null && (
                                <span className="rounded-md border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-amber-300">
                                  {sig.deltaPercent > 0 ? "+" : ""}
                                  {sig.deltaPercent}%
                                </span>
                              )}
                            </div>

                            <div className="w-full max-w-[190px] space-y-1">
                              <div className="flex justify-between font-mono text-[11px]">
                                <span className="text-slate-400">Materiality</span>
                                <span
                                  className={
                                    sig.classification === "signal"
                                      ? "text-cyan-300 font-semibold"
                                      : "text-rose-300 font-semibold"
                                  }
                                >
                                  {sig.materialityScore}/100
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    sig.classification === "signal"
                                      ? "bg-gradient-to-r from-cyan-400 to-emerald-400"
                                      : "bg-rose-500/70"
                                  }`}
                                  style={{ width: `${sig.materialityScore}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                                <span>Conf: {sig.evidenceConfidence}%</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAttributionIds((prev) => ({
                                      ...prev,
                                      [sig.id]: !prev[sig.id],
                                    }))
                                  }
                                  className="text-cyan-400 hover:text-cyan-300 underline"
                                >
                                  {showAttr ? "Hide factors" : "Why?"}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Feature Attribution Breakdown Micro-Panel */}
                        {showAttr && (
                          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                                Feature Attribution Breakdown
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {sig.attribution.explanation}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[10px]">
                              {[
                                {
                                  label: "Revenue Impact (32%)",
                                  val: sig.attribution.revenueImpact,
                                  bar: "bg-emerald-400",
                                },
                                {
                                  label: "Moat Threat (26%)",
                                  val: sig.attribution.moatThreat,
                                  bar: "bg-violet-400",
                                },
                                {
                                  label: "Exec Velocity (22%)",
                                  val: sig.attribution.executionVelocity,
                                  bar: "bg-amber-400",
                                },
                                {
                                  label: "Evidence Strength (20%)",
                                  val: sig.attribution.evidenceStrength,
                                  bar: "bg-cyan-400",
                                },
                              ].map((f) => (
                                <div key={f.label} className="space-y-1">
                                  <div className="flex justify-between text-slate-400">
                                    <span className="truncate">{f.label}</span>
                                    <span className="text-slate-100 font-semibold">{f.val}</span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${f.bar}`}
                                      style={{ width: `${f.val}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                            {sig.attribution.noisePenalty < 0 && (
                              <div className="font-mono text-[10px] text-rose-300">
                                Noise Penalty Applied: {sig.attribution.noisePenalty} pts (
                                {sig.matchedRules.join(", ")})
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* 6. 3-Agent Adversarial Strategy Debate Arena */}
            <DebateArena debate={result.debate} />

            {/* 7. 4 Board-Ready Execution Artifacts */}
            <ArtifactsPanel result={result} />
          </>
        )}

        {activeTab === "evals" && <EvalsPanel />}

        {activeTab === "architecture" && <ArchitectureSvg />}
      </main>

      <footer className="border-t border-slate-800/80 mt-12 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-slate-500">
          <span>SignalLoop v2.0 • 7-Node Strategic Intelligence &amp; 3-Agent War-Gaming Engine</span>
          <span>Zero External DB • Live What-If Simulator • Dual-Mode LLM / Deterministic</span>
        </div>
      </footer>

      <ByokModal
        open={byokOpen}
        onClose={() => setByokOpen(false)}
        settings={byokSettings}
        onSave={handleSaveByok}
      />
    </div>
  );
}
