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
  Send,
  Swords,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/agent/types";

interface ArtifactsPanelProps {
  result: AnalysisResult;
  onExportBoardDeck?: () => void;
  onOpenIntegrations?: () => void;
}

export function ArtifactsPanel({
  result,
  onExportBoardDeck,
  onOpenIntegrations,
}: ArtifactsPanelProps) {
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
        ? "Copy Memo MD"
        : tab === "battlecard"
          ? "Copy Battlecard"
          : "Copy Linear/Jira JSON";

  return (
    <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
      <div className="border-b border-white/[0.06] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#f7f8f8]">
            Board-Ready Execution Artifacts
          </h2>
          <p className="text-xs text-[#8a8f98]">
            Compiled directly from 3-Agent Verdict &amp; 90-Day Scenarios — ship to Slack, Sales, Linear/Jira, or print Board Deck.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText("current", currentCopyPayload)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#191a1b] px-2.5 py-1.5 font-mono text-[11px] text-[#d0d6e0] hover:bg-[#222428] transition"
          >
            {copied === "current" ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#10b981]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {currentCopyLabel}
              </>
            )}
          </button>

          {onOpenIntegrations && (
            <button
              type="button"
              onClick={onOpenIntegrations}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#191a1b] px-2.5 py-1.5 font-mono text-[11px] text-[#d0d6e0] hover:bg-[#222428] transition"
            >
              <Send className="h-3.5 w-3.5 text-[#38bdf8]" />
              Slack Webhook
            </button>
          )}

          {tab === "tickets" ? (
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  `signalloop-backlog-${result.runId.toLowerCase()}.json`,
                  artifacts.jiraLinearExport
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3 py-1.5 font-mono text-[11px] font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Linear/Jira JSON
            </button>
          ) : onExportBoardDeck ? (
            <button
              type="button"
              onClick={onExportBoardDeck}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3 py-1.5 font-mono text-[11px] font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Board Deck (.html)
            </button>
          ) : null}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="border-b border-white/[0.06] bg-[#08090a]/50 px-5 flex flex-wrap gap-1">
        {(
          [
            { id: "slack", label: "Executive Slack Brief", icon: MessageSquareText },
            {
              id: "battlecard",
              label: `Sales Battlecard (${artifacts.battlecard.length})`,
              icon: Swords,
            },
            {
              id: "tickets",
              label: `RICE 14-Day Backlog (${artifacts.tickets.length})`,
              icon: KanbanSquare,
            },
            { id: "memo", label: "Founder Board Memo", icon: FileText },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium transition ${
                active
                  ? "border-[#0ea5e9] text-[#f7f8f8]"
                  : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-5">
        {tab === "slack" && (
          <pre className="rounded-md border border-white/[0.06] bg-[#08090a] p-4 font-mono text-xs text-[#d0d6e0] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {artifacts.slackBriefMarkdown}
          </pre>
        )}

        {tab === "battlecard" && (
          <div className="space-y-3.5">
            {artifacts.battlecard.map((row, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.06] bg-[#191a1b] p-4 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-white/[0.08] bg-[#08090a] px-2 py-0.5 font-mono text-[11px] font-medium text-[#f7f8f8]">
                      vs {row.competitor}
                    </span>
                    <span className="font-mono text-[10px] text-[#38bdf8]">
                      {row.winTheme}
                    </span>
                    <span className="font-mono text-[10px] text-[#62666d]">
                      · {row.buyerPersona}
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
                    className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#0f1011] px-2 py-1 font-mono text-[10px] text-[#d0d6e0] hover:bg-[#222428] transition"
                  >
                    {copied === `bc-${idx}` ? (
                      <>
                        <Check className="h-3 w-3 text-[#10b981]" />
                        Copied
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
                    <div className="font-mono text-[10px] uppercase text-[#62666d] mb-1">
                      Buyer Objection
                    </div>
                    <p className="text-xs text-[#d0d6e0] leading-relaxed">{row.objection}</p>
                  </div>
                  <div className="lg:col-span-5">
                    <div className="font-mono text-[10px] uppercase text-[#62666d] mb-1">
                      Counter-Positioning Script
                    </div>
                    <p className="text-xs text-[#f7f8f8] leading-relaxed">{row.counter}</p>
                  </div>
                  <div className="lg:col-span-4">
                    <div className="font-mono text-[10px] uppercase text-[#62666d] mb-1">
                      Verified Proof Point
                    </div>
                    <p className="font-mono text-[11px] text-[#10b981] leading-relaxed">
                      {row.proofPoint}
                    </p>
                  </div>
                </div>

                <div className="rounded border border-white/[0.06] bg-[#08090a] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#8a8f98]">
                    <HelpCircle className="h-3 w-3 text-[#38bdf8]" />
                    Trap-Setting Discovery Questions
                  </div>
                  <ul className="space-y-1 text-xs text-[#d0d6e0]">
                    {row.trapSettingQuestions.map((q, qIdx) => (
                      <li key={qIdx} className="leading-relaxed">
                        <span className="font-mono text-[#62666d] mr-1.5">Q{qIdx + 1}.</span>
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
                className="rounded-lg border border-white/[0.06] bg-[#191a1b] p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#38bdf8]">{t.id}</span>
                      <span className="rounded border border-white/[0.08] bg-[#08090a] px-1.5 py-0.5 font-mono text-[10px] text-[#f7f8f8]">
                        {t.priority}
                      </span>
                      <span className="font-mono text-[10px] text-[#8a8f98]">{t.lane}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
                      <span className="rounded border border-[#0ea5e9]/30 bg-[#0ea5e9]/10 px-2 py-0.5 font-medium text-[#38bdf8]">
                        RICE {t.riceScore}
                      </span>
                      <span className="rounded border border-white/[0.08] bg-[#08090a] px-1.5 py-0.5 text-[#8a8f98]">
                        {t.effort} ({t.effortWeeks}w)
                      </span>
                    </div>
                  </div>

                  <h4 className="text-[13px] font-semibold text-[#f7f8f8]">{t.title}</h4>

                  <div className="grid grid-cols-4 gap-1.5 rounded border border-white/[0.05] bg-[#08090a] p-2 font-mono text-[10px] tabular-nums">
                    <div>
                      <span className="text-[#62666d] block">Reach</span>
                      <span className="text-[#d0d6e0]">{t.reach}</span>
                    </div>
                    <div>
                      <span className="text-[#62666d] block">Impact</span>
                      <span className="text-[#10b981]">{t.impactScore}x</span>
                    </div>
                    <div>
                      <span className="text-[#62666d] block">Conf</span>
                      <span className="text-[#f7f8f8]">{t.confidencePct}%</span>
                    </div>
                    <div>
                      <span className="text-[#62666d] block">Effort</span>
                      <span className="text-[#8a8f98]">{t.effortWeeks}w</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-white/[0.06] text-xs">
                  <div className="flex items-center justify-between text-[#8a8f98]">
                    <span>Owner</span>
                    <span className="font-mono text-[#d0d6e0]">{t.owner}</span>
                  </div>
                  <div className="rounded border border-white/[0.06] bg-[#08090a] px-2.5 py-1.5 font-mono text-[11px] text-[#10b981]">
                    14d KPI: {t.successMetric14d}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "memo" && (
          <pre className="rounded-md border border-white/[0.06] bg-[#08090a] p-4 sm:p-5 font-mono text-xs text-[#d0d6e0] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {artifacts.boardMemoMarkdown}
          </pre>
        )}
      </div>
    </section>
  );
}
