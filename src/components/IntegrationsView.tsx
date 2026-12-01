"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import type { AnalysisResult, WebhookDeliveryLog } from "@/lib/agent/types";

interface IntegrationsViewProps {
  result: AnalysisResult;
  webhookUrl: string;
  webhookLogs: WebhookDeliveryLog[];
  onSaveWebhookUrl: (url: string) => void;
  onAddWebhookLog: (log: WebhookDeliveryLog) => void;
  onExportBoardDeck: () => void;
}

export function IntegrationsView({
  result,
  webhookUrl,
  webhookLogs,
  onSaveWebhookUrl,
  onAddWebhookLog,
  onExportBoardDeck,
}: IntegrationsViewProps) {
  const [urlInput, setUrlInput] = useState(webhookUrl);
  const [sending, setSending] = useState(false);
  const [copiedBlockKit, setCopiedBlockKit] = useState(false);

  const openBoardDeckInTab = () => {
    const blob = new Blob([result.artifacts.boardDeckHtml], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const copyBlockKit = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(result.artifacts.slackBlockKit, null, 2)
      );
      setCopiedBlockKit(true);
      setTimeout(() => setCopiedBlockKit(false), 1800);
    } catch {
      // ignore headless clipboard errors
    }
  };

  const dispatchWebhook = async (dryRun: boolean) => {
    const target = urlInput.trim();
    if (!target) return;
    onSaveWebhookUrl(target);
    setSending(true);

    try {
      const res = await fetch("/api/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: target,
          payload: result.artifacts.slackBlockKit,
          dryRun,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: WebhookDeliveryLog["status"];
        httpStatus?: number;
        targetUrlMasked?: string;
        latencyMs?: number;
        message?: string;
        error?: string;
      };

      onAddWebhookLog({
        id: `wh-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        targetUrlMasked: data.targetUrlMasked || target,
        status: data.status || (res.ok ? "delivered" : "failed"),
        httpStatus: data.httpStatus,
        latencyMs: data.latencyMs ?? 0,
        message: data.message || data.error || "Dispatch completed.",
      });
    } catch {
      onAddWebhookLog({
        id: `wh-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        targetUrlMasked: target,
        status: "failed",
        latencyMs: 0,
        message: "Network error reaching /api/webhook.",
      });
    } finally {
      setSending(false);
    }
  };

  const statusDot = (status: WebhookDeliveryLog["status"]) => {
    if (status === "delivered") return "bg-[#10b981]";
    if (status === "preview") return "bg-[#38bdf8]";
    if (status === "blocked") return "bg-[#f59e0b]";
    return "bg-[#ef4444]";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
          Executive Export &amp; Webhook Integrations
        </h1>
        <p className="text-[13px] text-[#8a8f98] mt-0.5">
          Export print-to-PDF HTML Board Strategy Briefs and dispatch structured Slack Block Kit alerts
          through an SSRF-guarded server endpoint.
        </p>
      </div>

      {/* Board Deck HTML Export Card */}
      <section className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#38bdf8]" />
            <h2 className="text-sm font-semibold text-[#f7f8f8]">
              Executive Board Strategy Brief (.html — Print-to-PDF Ready)
            </h2>
          </div>
          <p className="text-xs text-[#8a8f98] max-w-2xl">
            Self-contained HTML brief for <strong className="text-[#d0d6e0]">{result.constraints.companyName}</strong>{" "}
            including Correlated Compound Threats, 3-Agent Synthesis, 90-Day Scenario Comparison Table,
            RICE Roadmap, 4-Factor Signal Audit, and Battlecard Highlights.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openBoardDeckInTab}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-2 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#8a8f98]" />
            Open &amp; Print PDF
          </button>
          <button
            type="button"
            onClick={onExportBoardDeck}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3.5 py-2 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
          >
            <Download className="h-3.5 w-3.5" />
            Download .html Brief
          </button>
        </div>
      </section>

      {/* Slack / Webhook Dispatch + Payload Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-[#38bdf8]" />
              <h2 className="text-sm font-medium text-[#f7f8f8]">
                Slack / Custom Webhook Dispatch
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#8a8f98]">
              <ShieldCheck className="h-3 w-3 text-[#10b981]" />
              SSRF Protected
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[#8a8f98]">
              Incoming Webhook URL (Slack, Discord, Teams, or Zapier)
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://hooks.slack.com/services/T000/B000/XXXX"
              className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
            />
            <p className="text-[11px] text-[#62666d]">
              Server blocks localhost, RFC1918 private IPs, cloud metadata hosts, and non-HTTP(S) schemes before sending.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sending || !urlInput.trim()}
              onClick={() => void dispatchWebhook(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] disabled:opacity-50 transition"
            >
              Validate URL &amp; Dry-Run
            </button>
            <button
              type="button"
              disabled={sending || !urlInput.trim()}
              onClick={() => void dispatchWebhook(false)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3.5 py-1.5 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] disabled:opacity-50 transition"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Send Live Webhook
            </button>
          </div>

          {/* Delivery Log */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
              <span>Delivery Log ({webhookLogs.length})</span>
              <span className="font-mono text-[10px] text-[#62666d]">POST /api/webhook</span>
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.05] rounded-md border border-white/[0.06] bg-[#08090a]">
              {webhookLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#62666d]">
                  No dispatches logged yet. Run a Dry-Run or live webhook send.
                </div>
              ) : (
                webhookLogs.map((log) => (
                  <div key={log.id} className="px-3 py-2 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="inline-flex items-center gap-1.5 text-[#f7f8f8] uppercase">
                        <span className={`h-1.5 w-1.5 rounded-full ${statusDot(log.status)}`} />
                        {log.status}
                        {log.httpStatus ? ` (${log.httpStatus})` : ""}
                      </span>
                      <span className="text-[#62666d]">
                        {log.latencyMs}ms · {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#d0d6e0]">{log.message}</div>
                    <div className="font-mono text-[10px] text-[#62666d] truncate">
                      {log.targetUrlMasked}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Slack Block Kit Payload Inspector */}
        <div className="lg:col-span-6 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 flex flex-col space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
            <div>
              <h2 className="text-sm font-medium text-[#f7f8f8]">
                Slack Block Kit Payload Inspector
              </h2>
              <p className="text-[11px] text-[#8a8f98]">
                Generated dynamically from Run {result.runId}
              </p>
            </div>
            <button
              type="button"
              onClick={copyBlockKit}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#191a1b] px-2.5 py-1 font-mono text-[11px] text-[#d0d6e0] hover:bg-[#222428] transition"
            >
              {copiedBlockKit ? (
                <>
                  <Check className="h-3 w-3 text-[#10b981]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy JSON
                </>
              )}
            </button>
          </div>
          <pre className="flex-1 max-h-[430px] overflow-auto rounded-md border border-white/[0.06] bg-[#08090a] p-3.5 font-mono text-[11px] text-[#d0d6e0] leading-relaxed">
            {JSON.stringify(result.artifacts.slackBlockKit, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}
