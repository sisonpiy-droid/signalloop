"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  HelpCircle,
  KanbanSquare,
  MessageSquareText,
  Swords,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/agent/types";

interface ArtifactsPanelProps {
  result: AnalysisResult;
}

export function ArtifactsPanel({ result }: ArtifactsPanelProps) {
  const [tab, setTab] = useState<"slack" | "battlecard" | "tickets" | "memo">("slack");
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

  const downloadFile = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const effortStyle: Record<string, string> = {
    S: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
    M: "border-amber-500/30 bg-amber-500/15 text-amber-300",
    L: "border-rose-500/30 bg-rose-500/15 text-rose-300",
  };

  const currentCopyPayload =
    tab === "slack"
      ? artifacts.slackBriefMarkdown
      : tab === "memo"
        ? artifacts.boardMemoMarkdown
        : tab === "battlecard"
          ? JSON.stringify(artifacts.battlecard, null, 2)
          : JSON.stringify(artifacts.jiraLinearExport, null, 2);

  const currentCopyLabel =
    tab === "slack"
      ? "Copy Slack MD"
      : tab === "memo"
        ? "Copy Board Memo MD"
        : tab === "battlecard"
          ? "Copy Battlecard JSON"
          : "Copy Jira/Linear JSON";

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
      <div className="border-b border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            4 Board-Ready Execution Artifacts
          </h2>
          <p className="text-xs text-slate-400">
            Compiled directly from 3-Agent War-Game Verdict &amp; 90-Day Scenarios — ship to Slack,
            Sales, Jira/Linear, and Board Decks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText("current", currentCopyPayload)}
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
                {currentCopyLabel}
              </>
            )}
          </button>

          {tab === "tickets" ? (
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  `signalloop-jira-linear-${result.runId.toLowerCase()}.json`,
                  artifacts.jiraLinearExport
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs text-emerald-200 hover:bg-emerald-500/25 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Jira/Linear JSON
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                downloadFile(`signalloop-${result.runId.toLowerCase()}.json`, result)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Full JSON
            </button>
          )}
        </div>
      </div>

      {/* 4 Sub-tabs */}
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
          RICE 14-Day Backlog ({artifacts.tickets.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("memo")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium transition ${
            tab === "memo"
              ? "border-cyan-400 text-cyan-300"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Founder Board Memo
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
          <div className="space-y-4">
            {artifacts.battlecard.map((row, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-[#070B14] p-4 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                      vs {row.competitor}
                    </span>
                    <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                      Theme: {row.winTheme}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Persona: {row.buyerPersona}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `bc-${idx}`,
                        `vs ${row.competitor} (${row.winTheme})\nObjection: ${row.objection}\nCounter: ${row.counter}\nProof: ${row.proofPoint}\nTrap Questions:\n- ${row.trapSettingQuestions.join("\n- ")}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 transition"
                  >
                    {copied === `bc-${idx}` ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied Card
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Card
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-3">
                    <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                      Buyer Objection
                    </div>
                    <p className="text-xs text-amber-200/90 leading-relaxed">{row.objection}</p>
                  </div>
                  <div className="lg:col-span-5">
                    <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                      Counter-Positioning Script
                    </div>
                    <p className="text-xs text-slate-100 leading-relaxed">{row.counter}</p>
                  </div>
                  <div className="lg:col-span-4">
                    <div className="font-mono text-[10px] uppercase text-slate-500 mb-1">
                      Verified Proof Point
                    </div>
                    <p className="font-mono text-[11px] text-emerald-300 leading-relaxed">
                      {row.proofPoint}
                    </p>
                  </div>
                </div>

                {/* Trap-Setting Discovery Questions */}
                <div className="rounded-lg border border-violet-500/25 bg-violet-500/[0.06] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-violet-300">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Trap-Setting Discovery Questions (Ask Prospect Directly)
                  </div>
                  <ul className="space-y-1 text-xs text-slate-200">
                    {row.trapSettingQuestions.map((q, qIdx) => (
                      <li key={qIdx} className="leading-relaxed">
                        <span className="font-mono text-violet-300 mr-1.5">Q{qIdx + 1}.</span>
                        &ldquo;{q}&rdquo;
                      </li>
                    ))}
                  </ul>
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{t.id}</span>
                      <span className="rounded border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                        {t.priority}
                      </span>
                      <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                        {t.lane}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-200">
                        RICE {t.riceScore}
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 ${effortStyle[t.effort] ?? ""}`}>
                        {t.effort} ({t.effortWeeks}w)
                      </span>
                    </div>
                  </div>

                  <h4 className="text-sm font-semibold text-white">{t.title}</h4>

                  <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 p-2 font-mono text-[10px]">
                    <div>
                      <span className="text-slate-500 block">Reach</span>
                      <span className="text-slate-200">{t.reach} accts</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Impact</span>
                      <span className="text-emerald-300">{t.impactScore}x</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Conf</span>
                      <span className="text-cyan-300">{t.confidencePct}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Effort</span>
                      <span className="text-amber-300">{t.effortWeeks}w</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Owner:</span>
                    <span className="font-mono text-slate-200">{t.owner}</span>
                  </div>
                  <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
                    14d KPI: {t.successMetric14d}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "memo" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs text-violet-200">
              <span>
                Board-ready competitive memo formatted in clean Markdown — ready for Notion, Linear
                Docs, or investor updates.
              </span>
              <button
                type="button"
                onClick={() => copyText("memo-inline", artifacts.boardMemoMarkdown)}
                className="inline-flex items-center gap-1 rounded border border-violet-400/50 bg-violet-500/20 px-2.5 py-1 font-mono text-[11px] text-white hover:bg-violet-500/30 transition"
              >
                {copied === "memo-inline" ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-300" />
                    Copied Markdown!
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    1-Click Copy Markdown
                  </>
                )}
              </button>
            </div>
            <pre className="rounded-xl border border-slate-800 bg-[#070B14] p-4 sm:p-5 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {artifacts.boardMemoMarkdown}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
