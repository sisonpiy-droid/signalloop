"use client";

import { useMemo, useState } from "react";
import { ArrowRight, FileInput, Layers, Sparkles } from "lucide-react";
import { structureRawIntelText } from "@/lib/agent/intel-parser";
import type { CompetitorSnapshotItem, SignalCategory } from "@/lib/agent/types";

interface IngestIntelViewProps {
  onRunIngestedAnalysis: (snapshots: CompetitorSnapshotItem[], replacePreset: boolean) => void;
  isRunning: boolean;
}

const SAMPLE_TEMPLATES = [
  {
    id: "pricing-diff",
    label: "Pricing Page Diff (Before vs After)",
    mode: "diff" as const,
    competitor: "ApexCloud",
    category: "pricing" as SignalCategory,
    field: "Pro Tier Seat Price & SSO Gating",
    baselineText: "Pro Plan: $18/seat/month. Includes SAML SSO, 100GB bandwidth, and unlimited audit logs.",
    rawText: "Pro Plan: $26/seat/month (+44% price hike). SAML SSO and SOC 2 audit logs moved strictly to Enterprise Tier (50-seat minimum annual lock).",
    sourceUrl: "https://apexcloud.example.com/pricing",
  },
  {
    id: "g2-slack",
    label: "G2 Reviews + Slack Field Notes",
    mode: "raw" as const,
    competitor: "DataGrid Inc",
    category: "reviews" as SignalCategory,
    field: "Field Competitive Intel",
    baselineText: "",
    rawText: `- Pricing Shock: DataGrid raised compute overage rates from $2.00/credit to $2.85/credit (+42.5%) on mid-market renewals\n- Outage Spike: 4-hour P1 webhook drop across US-East caused billing reconciliation failures for 3 enterprise prospects\n- G2 Sentiment: 1-star review spike (up 3x this week) citing 48-hour support SLA delays and surprise annual lock-in\n- Marketing Noise: Refreshed homepage hero banner illustration and blog footer font change`,
    sourceUrl: "https://g2.com/products/datagrid/reviews",
  },
  {
    id: "release-notes",
    label: "Competitor Release Notes & Hiring",
    mode: "raw" as const,
    competitor: "SynthVoice AI",
    category: "changelog" as SignalCategory,
    field: "Product & Talent Intel",
    baselineText: "",
    rawText: `- Streaming TTS Latency: Cut p95 TTFB from 140ms to 64ms (-54%) with native WebRTC SDK GA\n- Enterprise Hiring: Opened 8 Principal ML / CUDA Inference and Enterprise AE Pod roles across US & EMEA\n- Packaging Gate: Free tier monthly voice credit pool cut from 50,000 credits to 10,000 credits with 30-day expiry\n- PR Fluff: Published Great Place to Work award badge and company retreat blog recap`,
    sourceUrl: "https://synthvoice.example.com/changelog",
  },
];

export function IngestIntelView({
  onRunIngestedAnalysis,
  isRunning,
}: IngestIntelViewProps) {
  const [mode, setMode] = useState<"raw" | "diff">("raw");
  const [competitor, setCompetitor] = useState("DataGrid Inc");
  const [category, setCategory] = useState<SignalCategory>("pricing");
  const [fieldLabel, setFieldLabel] = useState("Competitive Field Notes");
  const [sourceUrl, setSourceUrl] = useState("");
  const [baselineText, setBaselineText] = useState("");
  const [rawText, setRawText] = useState(SAMPLE_TEMPLATES[1].rawText);
  const [replacePreset, setReplacePreset] = useState(true);

  const structuredPreview = useMemo(
    () =>
      structureRawIntelText({
        competitor,
        defaultCategory: category,
        fieldLabel,
        rawText,
        baselineText: mode === "diff" ? baselineText : undefined,
        sourceUrl,
      }),
    [competitor, category, fieldLabel, rawText, baselineText, mode, sourceUrl]
  );

  const applyTemplate = (tpl: (typeof SAMPLE_TEMPLATES)[number]) => {
    setMode(tpl.mode);
    setCompetitor(tpl.competitor);
    setCategory(tpl.category);
    setFieldLabel(tpl.field);
    setBaselineText(tpl.baselineText);
    setRawText(tpl.rawText);
    setSourceUrl(tpl.sourceUrl);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
            Ingest Competitive Intel
          </h1>
          <p className="text-[13px] text-[#8a8f98] mt-0.5">
            Paste raw competitor release notes, pricing page text, G2 reviews, or Slack competitive notes.
            SignalLoop automatically structures diffs, filters cosmetic noise, and executes the 7-node War-Game.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-white/[0.07] bg-[#0f1011] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("raw")}
            className={`rounded px-3 py-1 font-medium transition ${
              mode === "raw"
                ? "bg-[#222428] text-[#f7f8f8]"
                : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            Raw Intel / Multi-Note Paste
          </button>
          <button
            type="button"
            onClick={() => setMode("diff")}
            className={`rounded px-3 py-1 font-medium transition ${
              mode === "diff"
                ? "bg-[#222428] text-[#f7f8f8]"
                : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            Before vs. After Diff
          </button>
        </div>
      </div>

      {/* Realistic Quick-Load Templates */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#62666d] uppercase tracking-wider">
          Load Example:
        </span>
        {SAMPLE_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => applyTemplate(tpl)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#0f1011] px-2.5 py-1 text-xs text-[#d0d6e0] hover:bg-[#191a1b] hover:text-[#f7f8f8] transition"
          >
            <Sparkles className="h-3 w-3 text-[#38bdf8]" />
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Ingestion Editor */}
        <div className="lg:col-span-7 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                Competitor Name
              </label>
              <input
                type="text"
                value={competitor}
                onChange={(e) => setCompetitor(e.target.value)}
                className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                Default Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SignalCategory)}
                className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
              >
                <option value="pricing">Pricing</option>
                <option value="packaging">Packaging / Tiers</option>
                <option value="changelog">Changelog / Product</option>
                <option value="reviews">G2 / Customer Reviews</option>
                <option value="outage">Outage / SLA</option>
                <option value="hiring">Hiring / Careers</option>
                <option value="marketing">Marketing / PR</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                Source URL (optional)
              </label>
              <input
                type="url"
                placeholder="https://..."
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
              />
            </div>
          </div>

          {mode === "diff" ? (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Field / Surface Name
                </label>
                <input
                  type="text"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                    Before (Baseline Text)
                  </label>
                  <textarea
                    rows={7}
                    value={baselineText}
                    onChange={(e) => setBaselineText(e.target.value)}
                    placeholder="Paste previous pricing page copy, SLA terms, or plan matrix..."
                    className="w-full rounded-md border border-white/[0.07] bg-[#08090a] p-3 font-mono text-xs text-[#d0d6e0] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                    After (Current Observed Text)
                  </label>
                  <textarea
                    rows={7}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste updated pricing copy, new tier limits, or announcement..."
                    className="w-full rounded-md border border-white/[0.07] bg-[#08090a] p-3 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                Raw Competitive Notes (one signal per line, bullet, or paragraph)
              </label>
              <textarea
                rows={10}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste release notes, Slack #competitive-intel threads, G2 reviews, or pricing updates..."
                className="w-full rounded-md border border-white/[0.07] bg-[#08090a] p-3 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] leading-relaxed focus:border-[#0ea5e9] focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
            <label className="inline-flex items-center gap-2 text-xs text-[#8a8f98] cursor-pointer">
              <input
                type="checkbox"
                checked={replacePreset}
                onChange={(e) => setReplacePreset(e.target.checked)}
                className="rounded border-white/20 bg-[#191a1b] accent-[#0ea5e9]"
              />
              Run strictly on ingested intel (isolate from preset signals)
            </label>

            <button
              type="button"
              disabled={isRunning || structuredPreview.length === 0}
              onClick={() => onRunIngestedAnalysis(structuredPreview, replacePreset)}
              className="inline-flex items-center gap-2 rounded-md bg-[#0ea5e9] px-4 py-2 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] disabled:opacity-50 transition"
            >
              <FileInput className="h-3.5 w-3.5" />
              Run 7-Node War-Game ({structuredPreview.length} items)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Auto-Structured Diff Preview */}
        <div className="lg:col-span-5 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#38bdf8]" />
              <h2 className="text-sm font-medium text-[#f7f8f8]">
                Auto-Structured Diff Queue
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#8a8f98]">
              {structuredPreview.length} detected
            </span>
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {structuredPreview.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#62666d]">
                Paste competitive text on the left to preview structured diffs.
              </div>
            ) : (
              structuredPreview.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-white/[0.06] bg-[#191a1b] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f7f8f8] truncate">
                      {item.competitor} · {item.field}
                    </span>
                    <span className="rounded border border-white/[0.08] bg-[#08090a] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#8a8f98] shrink-0">
                      {item.category}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] space-y-0.5">
                    <div className="text-[#8a8f98] truncate">- {item.baselineValue}</div>
                    <div className="text-[#d0d6e0] line-clamp-2">+ {item.currentValue}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
