"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  CompanyConstraints,
  CompanyStage,
  CompetitorSnapshotItem,
  LiveUrlTarget,
  PriorityKPI,
  SignalCategory,
} from "@/lib/agent/types";

interface CustomSignalBuilderProps {
  constraints: CompanyConstraints;
  onChangeConstraintsLive: (
    next: CompanyConstraints,
    options?: { debounce?: boolean }
  ) => void;
  customSnapshots: CompetitorSnapshotItem[];
  onAddSnapshot: (item: CompetitorSnapshotItem) => void;
  onAddBatchSnapshots: (items: CompetitorSnapshotItem[]) => void;
  onRemoveSnapshot: (id: string) => void;
  liveUrls: LiveUrlTarget[];
  onAddLiveUrl: (item: LiveUrlTarget) => void;
  onRemoveLiveUrl: (index: number) => void;
  onRunAnalysis: () => void;
  isRunning: boolean;
}

const CATEGORIES: { value: SignalCategory; label: string }[] = [
  { value: "pricing", label: "Pricing" },
  { value: "packaging", label: "Packaging / Tiers" },
  { value: "outage", label: "Outage / SLA" },
  { value: "changelog", label: "Changelog / Launch" },
  { value: "reviews", label: "Reviews / G2" },
  { value: "hiring", label: "Hiring Signal" },
  { value: "marketing", label: "Marketing / PR" },
];

export function CustomSignalBuilder({
  constraints,
  onChangeConstraintsLive,
  customSnapshots,
  onAddSnapshot,
  onAddBatchSnapshots,
  onRemoveSnapshot,
  liveUrls,
  onAddLiveUrl,
  onRemoveLiveUrl,
  onRunAnalysis,
  isRunning,
}: CustomSignalBuilderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [competitor, setCompetitor] = useState("");
  const [category, setCategory] = useState<SignalCategory>("pricing");
  const [field, setField] = useState("");
  const [baselineValue, setBaselineValue] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [evidenceSnippet, setEvidenceSnippet] = useState("");

  const [urlCompetitor, setUrlCompetitor] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [urlBaseline, setUrlBaseline] = useState("");

  const attachedCount = customSnapshots.length + liveUrls.length;

  const handleAddCustomSignal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!competitor.trim() || !field.trim() || !currentValue.trim()) return;

    onAddSnapshot({
      id: `custom-${Date.now().toString(36)}`,
      competitor: competitor.trim(),
      category,
      field: field.trim(),
      baselineValue: baselineValue.trim() || "Baseline unchanged",
      currentValue: currentValue.trim(),
      detectedAt: new Date().toISOString(),
      evidenceSnippet:
        evidenceSnippet.trim() ||
        `User-submitted intelligence diff for ${competitor.trim()} on ${field.trim()}.`,
    });

    setCompetitor("");
    setField("");
    setBaselineValue("");
    setCurrentValue("");
    setEvidenceSnippet("");
  };

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveUrl.trim()) return;
    onAddLiveUrl({
      competitor: urlCompetitor.trim() || "Watched Rival",
      url: liveUrl.trim(),
      category: "pricing",
      baselineText: urlBaseline.trim() || undefined,
    });
    setUrlCompetitor("");
    setLiveUrl("");
    setUrlBaseline("");
  };

  const injectSampleRumor = () => {
    onAddSnapshot({
      id: `rumor-${Date.now().toString(36)}`,
      competitor: "RivalX",
      category: "changelog",
      field: "Unconfirmed AI Copilot Enterprise Tier",
      baselineValue: "Not offered",
      currentValue: "Unconfirmed rumor of AI copilot launch",
      detectedAt: new Date().toISOString(),
      evidenceSnippet: "Unconfirmed hearsay thread; no official changelog URL yet.",
    });
  };

  const injectUpmarketPivotTrio = () => {
    const ts = Date.now().toString(36);
    onAddBatchSnapshots([
      {
        id: `pivot-price-${ts}`,
        competitor: "ApexRival",
        category: "pricing",
        field: "Pro Per-Seat Pricing",
        baselineValue: "$18/seat/mo",
        currentValue: "$26/seat/mo (+44% price hike)",
        detectedAt: new Date().toISOString(),
        evidenceSnippet: "Pricing page audit confirms +44% Pro seat hike.",
        sourceUrl: "https://apexrival.example.com/pricing",
      },
      {
        id: `pivot-hire-${ts}`,
        competitor: "ApexRival",
        category: "hiring",
        field: "Enterprise AE Pod & Solution Architects",
        baselineValue: "2 enterprise roles",
        currentValue: "11 Enterprise AE & Regional VP roles open",
        detectedAt: new Date().toISOString(),
        evidenceSnippet: "Careers page diff reveals rapid enterprise field sales expansion.",
        sourceUrl: "https://apexrival.example.com/careers",
      },
      {
        id: `pivot-soc2-${ts}`,
        competitor: "ApexRival",
        category: "changelog",
        field: "SOC2 Type II & SAML SSO Enterprise Gate",
        baselineValue: "Standard login",
        currentValue: "SOC 2 Type II + SAML SSO gated to Enterprise Tier (50-seat min)",
        detectedAt: new Date().toISOString(),
        evidenceSnippet: "Changelog shipped SOC2 Type II compliance tied to Enterprise contracts.",
        sourceUrl: "https://apexrival.example.com/changelog",
      },
    ]);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
      {/* Live Interactive What-If Constraint Bar */}
      <div className="px-4 sm:px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 flex-1">
          {/* Live Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )}
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-white">Live What-If</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="font-mono text-[10px] text-slate-400">Instant re-sim</div>
            </div>
          </div>

          <div className="hidden sm:block h-7 w-px bg-slate-800" />

          {/* Stage Pills */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase text-slate-400">Stage</span>
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070B14] p-0.5">
              {(["Seed", "Series A", "Growth"] as CompanyStage[]).map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() =>
                    onChangeConstraintsLive({ ...constraints, stage }, { debounce: false })
                  }
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    constraints.stage === stage
                      ? "bg-slate-800 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>
          </div>

          {/* Priority Pills */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase text-slate-400">Priority</span>
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070B14] p-0.5">
              {(["Growth", "Balanced", "Margin"] as PriorityKPI[]).map((priority) => (
                <button
                  key={priority}
                  type="button"
                  onClick={() =>
                    onChangeConstraintsLive({ ...constraints, priority }, { debounce: false })
                  }
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    constraints.priority === priority
                      ? priority === "Growth"
                        ? "bg-amber-500/20 text-amber-300 font-semibold"
                        : priority === "Margin"
                          ? "bg-emerald-500/20 text-emerald-300 font-semibold"
                          : "bg-cyan-500/20 text-cyan-300 font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {priority}
                </button>
              ))}
            </div>
          </div>

          {/* Live Runway Slider (3-36m) */}
          <div className="flex items-center gap-2.5 min-w-[205px] flex-1 max-w-[260px]">
            <span className="font-mono text-[10px] uppercase text-slate-400 shrink-0">
              Runway
            </span>
            <input
              type="range"
              min={3}
              max={36}
              value={constraints.runwayMonths}
              onChange={(e) =>
                onChangeConstraintsLive(
                  { ...constraints, runwayMonths: Number(e.target.value) },
                  { debounce: true }
                )
              }
              aria-label="Runway in months"
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <span
              className={`font-mono text-xs font-bold w-11 text-right shrink-0 ${
                constraints.runwayMonths <= 9
                  ? "text-rose-400"
                  : constraints.runwayMonths <= 14
                    ? "text-amber-300"
                    : "text-emerald-300"
              }`}
            >
              {constraints.runwayMonths}m
            </span>
          </div>
        </div>

        {/* Right: Collapsible Custom Signals & Live URL Drawer Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              drawerOpen || attachedCount > 0
                ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-200"
                : "border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-600"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Custom Signals &amp; Live URL</span>
            {attachedCount > 0 && (
              <span className="rounded-full bg-cyan-400/20 px-1.5 py-0.2 font-mono text-[10px] text-cyan-200">
                {attachedCount}
              </span>
            )}
            {drawerOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Active Custom Chips Ribbon (when drawer closed but custom items attached) */}
      {!drawerOpen && attachedCount > 0 && (
        <div className="px-4 sm:px-5 pb-3 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase text-slate-500">Injected:</span>
          {customSnapshots.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200"
            >
              {s.competitor}: {s.field}
              <button
                type="button"
                onClick={() => onRemoveSnapshot(s.id)}
                className="text-cyan-300/70 hover:text-rose-300"
                aria-label="Remove custom snapshot"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
          {liveUrls.map((u, idx) => (
            <span
              key={`${u.url}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-200"
            >
              <Globe className="h-2.5 w-2.5" />
              {u.competitor}
              <button
                type="button"
                onClick={() => onRemoveLiveUrl(idx)}
                className="text-violet-300/70 hover:text-rose-300"
                aria-label="Remove live URL"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Collapsible Drawer: Startup Profile + Custom Signal Injector + Live URL Watcher */}
      {drawerOpen && (
        <div className="border-t border-slate-800 bg-[#070B14]/70 p-4 sm:p-5 space-y-4">
          {/* Fine-grain Startup Profile Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                Your Startup Name
              </label>
              <input
                type="text"
                value={constraints.companyName}
                onChange={(e) =>
                  onChangeConstraintsLive(
                    { ...constraints, companyName: e.target.value },
                    { debounce: true }
                  )
                }
                className="w-full rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                Team Size (FTE)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={constraints.teamSize}
                onChange={(e) =>
                  onChangeConstraintsLive(
                    { ...constraints, teamSize: Math.max(1, Number(e.target.value) || 1) },
                    { debounce: true }
                  )
                }
                className="w-full rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                Primary KPI
              </label>
              <input
                type="text"
                value={constraints.primaryKpi}
                onChange={(e) =>
                  onChangeConstraintsLive(
                    { ...constraints, primaryKpi: e.target.value },
                    { debounce: true }
                  )
                }
                className="w-full rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handleAddCustomSignal}
              className="rounded-xl border border-slate-800 bg-[#0F172A] p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-cyan-300">
                  + Custom Competitor Signal
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={injectUpmarketPivotTrio}
                    className="inline-flex items-center gap-1 rounded border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] font-mono text-violet-300 hover:bg-violet-500/20"
                  >
                    <Zap className="h-2.5 w-2.5" />
                    Test Upmarket Pivot
                  </button>
                  <button
                    type="button"
                    onClick={injectSampleRumor}
                    className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono text-amber-300 hover:bg-amber-500/20"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Low-Conf Rumor
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Competitor (e.g. Stripe)"
                  value={competitor}
                  onChange={(e) => setCompetitor(e.target.value)}
                  className="rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  required
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SignalCategory)}
                  className="rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Watched Field (e.g. Pro Tier Seat Price)"
                value={field}
                onChange={(e) => setField(e.target.value)}
                className="w-full rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Before (e.g. $29/seat)"
                  value={baselineValue}
                  onChange={(e) => setBaselineValue(e.target.value)}
                  className="rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="After (e.g. $39/seat + SSO gated)"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  required
                />
              </div>
              <input
                type="text"
                placeholder="Evidence snippet (optional)"
                value={evidenceSnippet}
                onChange={(e) => setEvidenceSnippet(e.target.value)}
                className="w-full rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-md border border-cyan-500/40 bg-cyan-500/15 py-1.5 font-mono text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition"
              >
                Inject Signal &amp; Re-Run War-Game
              </button>
            </form>

            <form
              onSubmit={handleAddUrl}
              className="rounded-xl border border-slate-800 bg-[#0F172A] p-3.5 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-violet-300">
                  <Globe className="h-3.5 w-3.5" />
                  Live URL Snapshot Watcher (HTTP Fetch)
                </div>
                <p className="text-[11px] text-slate-400">
                  Watcher fetches live HTML from a competitor pricing or changelog page and diffs
                  extracted text against your baseline.
                </p>
                <input
                  type="text"
                  placeholder="Competitor name (e.g. Linear)"
                  value={urlCompetitor}
                  onChange={(e) => setUrlCompetitor(e.target.value)}
                  className="w-full rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
                <input
                  type="url"
                  placeholder="https://competitor.com/pricing"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  className="w-full rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  placeholder="Baseline snapshot text (e.g. Pro tier $12/seat)"
                  value={urlBaseline}
                  onChange={(e) => setUrlBaseline(e.target.value)}
                  className="w-full rounded-md border border-slate-800 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-md border border-violet-500/40 bg-violet-500/15 py-1.5 font-mono text-xs font-medium text-violet-200 hover:bg-violet-500/25 transition"
                >
                  Attach Live URL &amp; Run
                </button>
                <button
                  type="button"
                  onClick={onRunAnalysis}
                  disabled={isRunning}
                  className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Re-Run
                </button>
              </div>
            </form>
          </div>

          {attachedCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
              <span className="font-mono text-[11px] text-slate-400">Active Custom Queue:</span>
              {customSnapshots.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
                >
                  {s.competitor}: {s.field}
                  <button
                    type="button"
                    onClick={() => onRemoveSnapshot(s.id)}
                    className="text-cyan-300/70 hover:text-rose-300"
                    aria-label="Remove custom snapshot"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {liveUrls.map((u, idx) => (
                <span
                  key={`${u.url}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 font-mono text-[11px] text-violet-200"
                >
                  <Globe className="h-3 w-3" />
                  {u.competitor} ({u.url.slice(0, 32)})
                  <button
                    type="button"
                    onClick={() => onRemoveLiveUrl(idx)}
                    className="text-violet-300/70 hover:text-rose-300"
                    aria-label="Remove live URL"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
