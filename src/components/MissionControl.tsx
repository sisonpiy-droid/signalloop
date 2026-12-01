"use client";

import { useState } from "react";
import {
  Activity,
  Cpu,
  Filter,
  GitCompareArrows,
  KeyRound,
  Layers,
  Network,
  Radar,
  ShieldAlert,
  Sparkles,
  BarChart3,
  AlertCircle,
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
import { CustomSignalBuilder } from "./CustomSignalBuilder";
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
  const [selectedPresetId, setSelectedPresetId] = useState(initialPresetId);
  const [constraints, setConstraints] = useState<CompanyConstraints>(
    initialResult.constraints
  );
  const [customSnapshots, setCustomSnapshots] = useState<CompetitorSnapshotItem[]>([]);
  const [liveUrls, setLiveUrls] = useState<LiveUrlTarget[]>([]);
  const [result, setResult] = useState<AnalysisResult>(initialResult);
  const [signalView, setSignalView] = useState<"material" | "noise">("material");
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [byokOpen, setByokOpen] = useState(false);
  const [byokSettings, setByokSettings] = useState<ByokSettings>({
    provider: "gemini",
    apiKey: "",
    model: "gemini-2.5-flash",
  });

  const executePipeline = async (params: {
    presetId: string;
    nextConstraints: CompanyConstraints;
    nextCustomSnapshots: CompetitorSnapshotItem[];
    nextLiveUrls: LiveUrlTarget[];
    nextByok?: ByokSettings;
  }) => {
    setIsRunning(true);
    setErrorMsg(null);
    const preset =
      MARKET_PRESETS.find((p) => p.id === params.presetId) ?? MARKET_PRESETS[0];
    const llm = params.nextByok ?? byokSettings;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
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
      }
    } catch {
      setErrorMsg("Network error reaching /api/analyze.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = MARKET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(presetId);
    setConstraints(preset.constraints);
    setCustomSnapshots([]);
    setLiveUrls([]);
    void executePipeline({
      presetId,
      nextConstraints: preset.constraints,
      nextCustomSnapshots: [],
      nextLiveUrls: [],
    });
  };

  const handleRunAnalysis = () => {
    void executePipeline({
      presetId: selectedPresetId,
      nextConstraints: constraints,
      nextCustomSnapshots: customSnapshots,
      nextLiveUrls: liveUrls,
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
    });
  };

  const displayedSignals: ScoredSignal[] =
    signalView === "material" ? result.materialSignals : result.filteredNoise;

  const urgencyBadge = (u: ScoredSignal["urgency"]) => {
    if (u === "High") return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    if (u === "Med") return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    return "border-slate-700 bg-slate-800 text-slate-400";
  };

  return (
    <div className="min-h-screen bg-[#070B14] mission-grid-bg">
      {/* Top Sticky Mission Control Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#070B14]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-inner">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold tracking-tight text-white">
                  SignalLoop
                </span>
                <span className="hidden sm:inline-block rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  v1.0
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-slate-400">
                Multi-Agent Competitor Intelligence &amp; Strategy Debate Workflow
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
              Mission Control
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
              Evals &amp; Benchmarks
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

          {/* Active Engine Badge + BYOK */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${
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
              {result.mode === "live-llm" ? "Live LLM Mode" : "Hybrid Deterministic"}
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

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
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
            {/* 4 Startup Market Preset Selector Cards */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-cyan-400" />
                  <h1 className="text-sm font-semibold text-white">
                    Startup Market Intelligence Presets
                  </h1>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  Run ID: <strong className="text-slate-200">{result.runId}</strong> •{" "}
                  {result.latencyMs}ms • {result.providerUsed}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {MARKET_PRESETS.map((preset) => {
                  const active = preset.id === selectedPresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`text-left rounded-xl border p-3.5 transition ${
                        active
                          ? "border-cyan-500/70 bg-cyan-500/[0.08] shadow-lg shadow-cyan-500/10"
                          : "border-slate-800 bg-[#0F172A] hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                          {preset.sector}
                        </span>
                        {active && (
                          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                        )}
                      </div>
                      <div className="text-sm font-semibold text-white mt-1">
                        {preset.name}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {preset.tagline}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {preset.competitors.map((comp) => (
                          <span
                            key={comp}
                            className="rounded border border-slate-700/80 bg-[#070B14] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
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

            {/* Constraints + Custom Signal Builder */}
            <CustomSignalBuilder
              constraints={constraints}
              onChangeConstraints={setConstraints}
              customSnapshots={customSnapshots}
              onAddSnapshot={(item) => setCustomSnapshots((prev) => [...prev, item])}
              onRemoveSnapshot={(id) =>
                setCustomSnapshots((prev) => prev.filter((x) => x.id !== id))
              }
              liveUrls={liveUrls}
              onAddLiveUrl={(item) => setLiveUrls((prev) => [...prev, item])}
              onRemoveLiveUrl={(idx) =>
                setLiveUrls((prev) => prev.filter((_, i) => i !== idx))
              }
              onRunAnalysis={handleRunAnalysis}
              isRunning={isRunning}
            />

            {/* Telemetry KPI Ribbon */}
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-3">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  Structured Diffs
                </div>
                <div className="font-mono text-xl font-bold text-white mt-1">
                  {result.telemetry.diffCount}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  of {result.telemetry.totalSnapshots} snapshots
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-3">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  Material Signals
                </div>
                <div className="font-mono text-xl font-bold text-cyan-400 mt-1">
                  {result.telemetry.materialCount}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  Score &gt;= 55/100
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-3">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  PR Noise Filtered
                </div>
                <div className="font-mono text-xl font-bold text-rose-400 mt-1">
                  {result.telemetry.noiseCount}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  Blocked from roadmap
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-3">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  Judge Verdict
                </div>
                <div className="font-mono text-sm font-bold text-emerald-300 mt-2 truncate">
                  {result.debate.verdict.stance}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {result.debate.verdict.confidenceScore}% confidence
                </div>
              </div>
              <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-3">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  Deepening Loop
                </div>
                <div className="font-mono text-sm font-bold text-amber-300 mt-2">
                  {result.telemetry.deepeningTriggered ? "TRIGGERED" : "NOT NEEDED"}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  2-Round Debate • {result.latencyMs}ms
                </div>
              </div>
            </section>

            {/* Signal Diff Matrix */}
            <section className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
              <div className="border-b border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <GitCompareArrows className="h-4 w-4 text-emerald-400" />
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Signal Diff Matrix
                    </h2>
                    <p className="text-xs text-slate-400">
                      Watcher &amp; Diff Agent -&gt; Signal-vs-Noise Filter (Materiality 0–100,
                      Urgency, Evidence Confidence).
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

              <div className="divide-y divide-slate-800/80">
                {displayedSignals.length === 0 ? (
                  <div className="p-8 text-center font-mono text-xs text-slate-400">
                    No entries in this bucket for the current snapshot set.
                  </div>
                ) : (
                  displayedSignals.map((sig) => (
                    <div
                      key={sig.id}
                      className="p-4 sm:px-5 hover:bg-slate-800/25 transition grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                    >
                      <div className="lg:col-span-3 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm text-white">
                            {sig.competitor}
                          </span>
                          <span className="rounded border border-slate-700 bg-[#070B14] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                            {sig.category}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-slate-200">{sig.field}</div>
                        <div className="font-mono text-[11px] text-cyan-300">
                          {sig.strategicTag}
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
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${urgencyBadge(
                              sig.urgency
                            )}`}
                          >
                            {sig.urgency} Urgency
                          </span>
                          {sig.deltaPercent !== null && (
                            <span className="rounded-md border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-amber-300">
                              {sig.deltaPercent > 0 ? "+" : ""}
                              {sig.deltaPercent}%
                            </span>
                          )}
                        </div>

                        <div className="w-full max-w-[180px] space-y-1">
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
                          <div className="flex justify-between font-mono text-[10px] text-slate-500">
                            <span>Evidence Conf.</span>
                            <span className="text-slate-300">{sig.evidenceConfidence}%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Adversarial Debate Arena + Chief-of-Staff Verdict */}
            <DebateArena debate={result.debate} />

            {/* Founder Execution Artifacts */}
            <ArtifactsPanel result={result} />
          </>
        )}

        {activeTab === "evals" && <EvalsPanel />}

        {activeTab === "architecture" && <ArchitectureSvg />}
      </main>

      <footer className="border-t border-slate-800/80 mt-12 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-slate-500">
          <span>SignalLoop • Multi-Agent Competitor Intelligence &amp; Strategy Debate</span>
          <span>Zero External DB • Vercel Serverless Ready • Dual-Mode LLM / Deterministic</span>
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
