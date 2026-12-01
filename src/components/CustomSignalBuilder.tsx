"use client";

import { useState } from "react";
import {
  Plus,
  Globe,
  SlidersHorizontal,
  Trash2,
  Play,
  Loader2,
  Sparkles,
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
  onChangeConstraints: (next: CompanyConstraints) => void;
  customSnapshots: CompetitorSnapshotItem[];
  onAddSnapshot: (item: CompetitorSnapshotItem) => void;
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
  onChangeConstraints,
  customSnapshots,
  onAddSnapshot,
  onRemoveSnapshot,
  liveUrls,
  onAddLiveUrl,
  onRemoveLiveUrl,
  onRunAnalysis,
  isRunning,
}: CustomSignalBuilderProps) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [competitor, setCompetitor] = useState("");
  const [category, setCategory] = useState<SignalCategory>("pricing");
  const [field, setField] = useState("");
  const [baselineValue, setBaselineValue] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [evidenceSnippet, setEvidenceSnippet] = useState("");

  const [urlCompetitor, setUrlCompetitor] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [urlBaseline, setUrlBaseline] = useState("");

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

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">
            Company Constraints & Custom Signal Injector
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            {showCustomForm ? "Hide Custom Builder" : "Add Custom Signal / Live URL"}
          </button>

          <button
            type="button"
            onClick={onRunAnalysis}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition shadow-lg shadow-cyan-500/20"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running Debate...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Run SignalLoop
              </>
            )}
          </button>
        </div>
      </div>

      {/* Constraints Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400 mb-1">
            Your Startup
          </label>
          <input
            type="text"
            value={constraints.companyName}
            onChange={(e) =>
              onChangeConstraints({ ...constraints, companyName: e.target.value })
            }
            className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400 mb-1">
            Stage
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#070B14] p-0.5">
            {(["Seed", "Series A", "Growth"] as CompanyStage[]).map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => onChangeConstraints({ ...constraints, stage })}
                className={`rounded-md py-1 text-[11px] font-medium transition ${
                  constraints.stage === stage
                    ? "bg-slate-800 text-cyan-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {stage}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400 mb-1">
            Priority Mode
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#070B14] p-0.5">
            {(["Growth", "Balanced", "Margin"] as PriorityKPI[]).map((priority) => (
              <button
                key={priority}
                type="button"
                onClick={() => onChangeConstraints({ ...constraints, priority })}
                className={`rounded-md py-1 text-[11px] font-medium transition ${
                  constraints.priority === priority
                    ? priority === "Growth"
                      ? "bg-amber-500/20 text-amber-300"
                      : priority === "Margin"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {priority}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-mono text-[11px] uppercase text-slate-400">
              Runway
            </label>
            <span
              className={`font-mono text-xs font-semibold ${
                constraints.runwayMonths <= 9
                  ? "text-rose-400"
                  : constraints.runwayMonths <= 14
                    ? "text-amber-300"
                    : "text-emerald-300"
              }`}
            >
              {constraints.runwayMonths} mo
            </span>
          </div>
          <input
            type="range"
            min={4}
            max={36}
            value={constraints.runwayMonths}
            onChange={(e) =>
              onChangeConstraints({
                ...constraints,
                runwayMonths: Number(e.target.value),
              })
            }
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400 mb-1">
            Team Size / Primary KPI
          </label>
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1}
              max={500}
              value={constraints.teamSize}
              onChange={(e) =>
                onChangeConstraints({
                  ...constraints,
                  teamSize: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="w-16 rounded-lg border border-slate-800 bg-[#070B14] px-2 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
              title="Team size"
            />
            <input
              type="text"
              value={constraints.primaryKpi}
              onChange={(e) =>
                onChangeConstraints({ ...constraints, primaryKpi: e.target.value })
              }
              className="flex-1 min-w-0 rounded-lg border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Active Custom Signals & URLs chips */}
      {(customSnapshots.length > 0 || liveUrls.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          <span className="font-mono text-[11px] text-slate-400">Custom Injected:</span>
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

      {/* Collapsible Custom Competitor Signal + Live URL Builder */}
      {showCustomForm && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
          <form
            onSubmit={handleAddCustomSignal}
            className="rounded-lg border border-slate-800 bg-[#070B14] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-cyan-300">
                + Custom Competitor Move
              </span>
              <button
                type="button"
                onClick={injectSampleRumor}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-300 hover:text-amber-200"
              >
                <Sparkles className="h-3 w-3" />
                Inject Low-Conf Rumor
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Competitor (e.g. Stripe)"
                value={competitor}
                onChange={(e) => setCompetitor(e.target.value)}
                className="rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                required
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SignalCategory)}
                className="rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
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
              className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Before (e.g. $29/seat)"
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                className="rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <input
                type="text"
                placeholder="After (e.g. $39/seat + SSO gated)"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                className="rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                required
              />
            </div>
            <input
              type="text"
              placeholder="Evidence snippet (optional)"
              value={evidenceSnippet}
              onChange={(e) => setEvidenceSnippet(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-md border border-cyan-500/40 bg-cyan-500/15 py-1.5 font-mono text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              Add Diff to Watch Queue
            </button>
          </form>

          <form
            onSubmit={handleAddUrl}
            className="rounded-lg border border-slate-800 bg-[#070B14] p-3.5 space-y-2.5 flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-violet-300">
                <Globe className="h-3.5 w-3.5" />
                Live URL Snapshot Differ (HTTP Fetch)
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
                className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <input
                type="url"
                placeholder="https://competitor.com/pricing"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                required
              />
              <input
                type="text"
                placeholder="Baseline snapshot text (e.g. Pro tier $12/seat)"
                value={urlBaseline}
                onChange={(e) => setUrlBaseline(e.target.value)}
                className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md border border-violet-500/40 bg-violet-500/15 py-1.5 font-mono text-xs font-medium text-violet-200 hover:bg-violet-500/25 transition"
            >
              Attach Live URL to Next Run
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
