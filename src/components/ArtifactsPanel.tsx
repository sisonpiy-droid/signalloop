"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  MessageSquareText,
  Swords,
  KanbanSquare,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/agent/types";

interface ArtifactsPanelProps {
  result: AnalysisResult;
}

export function ArtifactsPanel({ result }: ArtifactsPanelProps) {
  const [tab, setTab] = useState<"slack" | "battlecard" | "tickets">("slack");
  const [copied, setCopied] = useState<string | null>(null);

  const { artifacts } = result;

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Fallback ignored in headless environments
    }
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `signalloop-${result.runId.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const effortStyle: Record<string, string> = {
    S: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
    M: "border-amber-500/30 bg-amber-500/15 text-amber-300",
    L: "border-rose-500/30 bg-rose-500/15 text-rose-300",
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
      <div className="border-b border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Founder-Ready Execution Artifacts
          </h2>
          <p className="text-xs text-slate-400">
            Compiled directly from Judge Verdict &amp; material diffs — ship immediately to Slack,
            Sales, and Sprint Planning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              copyText(
                "current",
                tab === "slack"
                  ? artifacts.slackBriefMarkdown
                  : tab === "battlecard"
                    ? JSON.stringify(artifacts.battlecard, null, 2)
                    : JSON.stringify(artifacts.tickets, null, 2)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition"
          >
            {copied === "current" ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy {tab === "slack" ? "Markdown" : "JSON"}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={downloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs text-cyan-200 hover:bg-cyan-500/25 transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export Full JSON
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="border-b border-slate-800 bg-[#070B14]/60 px-5 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setTab("slack")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium transition ${
            tab === "slack"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          Executive Slack Brief
        </button>
        <button
          type="button"
          onClick={() => setTab("battlecard")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium transition ${
            tab === "battlecard"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Swords className="h-3.5 w-3.5" />
          Sales Battlecard ({artifacts.battlecard.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("tickets")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium transition ${
            tab === "tickets"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <KanbanSquare className="h-3.5 w-3.5" />
          14-Day Experiment Tickets ({artifacts.tickets.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="p-5">
        {tab === "slack" && (
          <pre className="rounded-xl border border-slate-800 bg-[#070B14] p-4 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {artifacts.slackBriefMarkdown}
          </pre>
        )}

        {tab === "battlecard" && (
          <div className="space-y-3">
            {artifacts.battlecard.map((row, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-[#070B14] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4"
              >
                <div className="lg:col-span-2 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                      vs {row.competitor}
                    </span>
                    <div className="mt-2 font-mono text-[11px] text-cyan-300">
                      Theme: {row.winTheme}
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-3">
                  <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                    Buyer Objection
                  </div>
                  <p className="text-xs text-amber-200/90 leading-relaxed">{row.objection}</p>
                </div>
                <div className="lg:col-span-4">
                  <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                    Counter-Positioning Script
                  </div>
                  <p className="text-xs text-slate-100 leading-relaxed">{row.counter}</p>
                </div>
                <div className="lg:col-span-3">
                  <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                    Verified Proof Point
                  </div>
                  <p className="font-mono text-[11px] text-emerald-300 leading-relaxed">
                    {row.proofPoint}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "tickets" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {artifacts.tickets.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-800 bg-[#070B14] p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{t.id}</span>
                      <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                        {t.lane}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className={`rounded border px-1.5 py-0.5 ${effortStyle[t.effort] ?? ""}`}>
                        Effort {t.effort}
                      </span>
                      <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-violet-300">
                        Impact {t.impact}
                      </span>
                    </div>
                  </div>
                  <h4 className="text-sm font-semibold text-white">{t.title}</h4>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Owner:</span>
                    <span className="font-mono text-slate-200">{t.owner}</span>
                  </div>
                  <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
                    14d Metric: {t.successMetric14d}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
