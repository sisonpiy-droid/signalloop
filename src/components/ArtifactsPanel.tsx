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
    <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
      <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[17px] font-medium text-[#111110]">
            Board-Ready Execution Artifacts
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Compiled directly from 3-Agent Verdict &amp; 90-Day Scenarios — ship to Slack, Sales, Linear/Jira, or print Board Deck.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText("current", currentCopyPayload)}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11px] text-[#111110] hover:bg-[#FAFAF7] transition"
          >
            {copied === "current" ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#166534]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#57534E]" />
                {currentCopyLabel}
              </>
            )}
          </button>

          {onOpenIntegrations && (
            <button
              type="button"
              onClick={onOpenIntegrations}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11px] text-[#111110] hover:bg-[#FAFAF7] transition"
            >
              <Send className="h-3.5 w-3.5 text-[#57534E]" />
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
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 font-mono text-[11px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Linear/Jira JSON
            </button>
          ) : onExportBoardDeck ? (
            <button
              type="button"
              onClick={onExportBoardDeck}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 font-mono text-[11px] font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Board Deck (.html)
            </button>
          ) : null}
        </div>
      </div>

      {/* Flat Hairline Sub-tabs */}
      <div className="border-b border-[#E5E2DC] bg-[#FFFFFF] px-5 flex flex-wrap gap-1">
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
                  ? "border-[#C2410C] text-[#111110]"
                  : "border-transparent text-[#57534E] hover:text-[#111110]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-[#C2410C]" : "text-[#78716C]"}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-5">
        {tab === "slack" && (
          <pre className="rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-4 font-mono text-xs text-[#111110] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {artifacts.slackBriefMarkdown}
          </pre>
        )}

        {tab === "battlecard" && (
          <div className="space-y-3.5">
            {artifacts.battlecard.map((row, idx) => (
              <div
                key={idx}
                className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E2DC]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111110]">
                      vs {row.competitor}
                    </span>
                    <span className="font-mono text-[10px] text-[#C2410C] font-medium">
                      {row.winTheme}
                    </span>
                    <span className="font-mono text-[10px] text-[#78716C]">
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
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-1 font-mono text-[10px] text-[#111110] hover:bg-[#F3F2EE] transition"
                  >
                    {copied === `bc-${idx}` ? (
                      <>
                        <Check className="h-3 w-3 text-[#166534]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-[#57534E]" />
                        Copy Card
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-3">
                    <div className="font-mono text-[10px] uppercase text-[#78716C] mb-1">
                      Buyer Objection
                    </div>
                    <p className="text-xs text-[#57534E] leading-relaxed">{row.objection}</p>
                  </div>
                  <div className="lg:col-span-5">
                    <div className="font-mono text-[10px] uppercase text-[#78716C] mb-1">
                      Counter-Positioning Script
                    </div>
                    <p className="text-xs text-[#111110] leading-relaxed">{row.counter}</p>
                  </div>
                  <div className="lg:col-span-4">
                    <div className="font-mono text-[10px] uppercase text-[#78716C] mb-1">
                      Verified Proof Point
                    </div>
                    <p className="font-mono text-[11px] text-[#166534] leading-relaxed">
                      {row.proofPoint}
                    </p>
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#78716C]">
                    <HelpCircle className="h-3 w-3 text-[#C2410C]" />
                    Trap-Setting Discovery Questions
                  </div>
                  <ul className="space-y-1 text-xs text-[#111110]">
                    {row.trapSettingQuestions.map((q, qIdx) => (
                      <li key={qIdx} className="leading-relaxed">
                        <span className="font-mono text-[#78716C] mr-1.5">Q{qIdx + 1}.</span>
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
                className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#C2410C]">{t.id}</span>
                      <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#111110]">
                        {t.priority}
                      </span>
                      <span className="font-mono text-[10px] text-[#78716C]">{t.lane}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-medium text-[#C2410C]">
                        RICE {t.riceScore}
                      </span>
                      <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 text-[#57534E]">
                        {t.effort} ({t.effortWeeks}w)
                      </span>
                    </div>
                  </div>

                  <h4 className="text-[13px] font-semibold text-[#111110]">{t.title}</h4>

                  <div className="grid grid-cols-4 gap-1.5 rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] p-2 font-mono text-[10px] tabular-nums">
                    <div>
                      <span className="text-[#78716C] block">Reach</span>
                      <span className="text-[#111110] font-medium">{t.reach}</span>
                    </div>
                    <div>
                      <span className="text-[#78716C] block">Impact</span>
                      <span className="text-[#166534] font-medium">{t.impactScore}x</span>
                    </div>
                    <div>
                      <span className="text-[#78716C] block">Conf</span>
                      <span className="text-[#111110] font-medium">{t.confidencePct}%</span>
                    </div>
                    <div>
                      <span className="text-[#78716C] block">Effort</span>
                      <span className="text-[#57534E] font-medium">{t.effortWeeks}w</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#E5E2DC] text-xs">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span>Owner</span>
                    <span className="font-mono text-[#111110]">{t.owner}</span>
                  </div>
                  <div className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 font-mono text-[11px] text-[#166534]">
                    14d KPI: {t.successMetric14d}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "memo" && (
          <pre className="rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-4 sm:p-5 font-mono text-xs text-[#111110] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {artifacts.boardMemoMarkdown}
          </pre>
        )}
      </div>
    </section>
  );
}
