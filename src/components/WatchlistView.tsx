"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Fingerprint,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type {
  CompetitorSnapshotItem,
  LiveSnapshotRecord,
  SignalCategory,
  SnapshotDiffResult,
  WatchlistItem,
} from "@/lib/agent/types";

interface WatchlistViewProps {
  watchlist: WatchlistItem[];
  initialSelectedId?: string | null;
  onUpdateWatchlist: (next: WatchlistItem[]) => void;
  onSnapshotCaptured?: () => void;
  onPipeDiffsToWarRoom: (snapshots: CompetitorSnapshotItem[]) => void;
}

const WATCH_CATEGORIES: Array<{ value: SignalCategory; label: string }> = [
  { value: "pricing", label: "Pricing Page" },
  { value: "changelog", label: "Changelog / Releases" },
  { value: "packaging", label: "Packaging / Security" },
  { value: "hiring", label: "Careers / Hiring" },
  { value: "outage", label: "Status / SLA" },
];

export function WatchlistView({
  watchlist,
  initialSelectedId,
  onUpdateWatchlist,
  onSnapshotCaptured,
  onPipeDiffsToWarRoom,
}: WatchlistViewProps) {
  const [competitor, setCompetitor] = useState("");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<SignalCategory>("pricing");
  const [capturingId, setCapturingId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedId ?? watchlist[0]?.id ?? ""
  );

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const selectedItem =
    watchlist.find((w) => w.id === selectedId) ?? watchlist[0] ?? null;

  const handleAddTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!competitor.trim() || !url.trim()) return;
    const newItem: WatchlistItem = {
      id: `wl-${Date.now().toString(36)}`,
      competitor: competitor.trim(),
      url: url.trim(),
      category,
      label: label.trim() || `${category.charAt(0).toUpperCase() + category.slice(1)} Monitor`,
      createdAt: new Date().toISOString(),
      history: [],
    };
    const next = [newItem, ...watchlist];
    onUpdateWatchlist(next);
    setSelectedId(newItem.id);
    setCompetitor("");
    setUrl("");
    setLabel("");
  };

  const handleRemove = (id: string) => {
    const next = watchlist.filter((w) => w.id !== id);
    onUpdateWatchlist(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? "");
    }
  };

  const handleCapture = async (item: WatchlistItem) => {
    setCapturingId(item.id);
    setScanError(null);
    setSelectedId(item.id);

    try {
      const res = await fetch("/api/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: item.url,
          competitor: item.competitor,
          category: item.category,
          baseline: item.baselineSnapshot,
        }),
      });

      const data = (await res.json()) as {
        snapshot?: LiveSnapshotRecord;
        diff?: SnapshotDiffResult | null;
        error?: string;
      };

      if (!res.ok || !data.snapshot) {
        setScanError(data.error || "Live snapshot fetch failed.");
        return;
      }

      const snap = data.snapshot;
      const next = watchlist.map((w) => {
        if (w.id !== item.id) return w;
        const baselineSnapshot = w.baselineSnapshot ?? snap;
        const history = [snap, ...w.history].slice(0, 8);
        return {
          ...w,
          baselineSnapshot,
          latestSnapshot: snap,
          history,
          lastDiff: data.diff ?? w.lastDiff,
        };
      });
      onUpdateWatchlist(next);
      onSnapshotCaptured?.();
    } catch {
      setScanError("Network error invoking /api/snapshot.");
    } finally {
      setCapturingId(null);
    }
  };

  const handleSetBaselineToLatest = (item: WatchlistItem) => {
    if (!item.latestSnapshot) return;
    const next = watchlist.map((w) =>
      w.id === item.id
        ? { ...w, baselineSnapshot: item.latestSnapshot, lastDiff: undefined }
        : w
    );
    onUpdateWatchlist(next);
  };

  const handlePipeSnapshotToWarRoom = (item: WatchlistItem) => {
    if (item.lastDiff && item.lastDiff.generatedSnapshots.length > 0) {
      onPipeDiffsToWarRoom(item.lastDiff.generatedSnapshots);
      return;
    }
    if (!item.latestSnapshot) return;
    const snap = item.latestSnapshot;
    const synthesized: CompetitorSnapshotItem = {
      id: `live-snap-${snap.contentHash.slice(0, 8)}`,
      competitor: snap.competitor,
      category: snap.category,
      field: `Live Snapshot (${new URL(snap.url).pathname || "/"})`,
      baselineValue: "Prior monitored state",
      currentValue:
        snap.extractedPrices.length > 0
          ? `Live prices: ${snap.extractedPrices.slice(0, 5).join(", ")}`
          : snap.extractedHeadings.slice(0, 3).join(" | ") || snap.title,
      detectedAt: snap.capturedAt,
      evidenceSnippet: `${snap.summaryText} [SHA-256: ${snap.contentHash.slice(0, 12)}, ${snap.wordCount} words, HTTP ${snap.httpStatus}]`,
      sourceUrl: snap.url,
    };
    onPipeDiffsToWarRoom([synthesized]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
            Live Competitor Watchlist
          </h1>
          <p className="text-[13px] text-[#8a8f98] mt-0.5">
            Fetch live HTML from competitor pricing, changelog, or careers pages (SSRF-guarded, 4.5s timeout),
            fingerprint with SHA-256, and diff subsequent captures directly into the War Room.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-white/[0.07] bg-[#0f1011] px-2.5 py-1.5 font-mono text-[11px] text-[#8a8f98]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />
          SSRF Guard Active · {watchlist.length} Monitored URLs
        </div>
      </div>

      {scanError && (
        <div className="flex items-center gap-2 rounded-lg border border-[#ef4444]/30 bg-[#ef4444]/10 px-3.5 py-2.5 text-xs text-[#f7f8f8]">
          <AlertCircle className="h-4 w-4 text-[#ef4444] shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      {/* Add URL Form */}
      <form
        onSubmit={handleAddTarget}
        className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
            Competitor
          </label>
          <input
            type="text"
            placeholder="e.g. Linear"
            value={competitor}
            onChange={(e) => setCompetitor(e.target.value)}
            required
            className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
            Live Target URL (https://)
          </label>
          <input
            type="url"
            placeholder="https://competitor.com/pricing"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SignalCategory)}
            className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
          >
            {WATCH_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
            Monitor Label
          </label>
          <input
            type="text"
            placeholder="Pricing & Tiers"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-2.5 py-1.5 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0ea5e9] px-3 py-1.5 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Target
          </button>
        </div>
      </form>

      {/* Split Layout: Watchlist Table (Left) + Snapshot & Diff Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2">
          {watchlist.map((item) => {
            const isSelected = selectedItem?.id === item.id;
            const isCapturing = capturingId === item.id;
            const hasDiff = Boolean(item.lastDiff?.hasChanged);

            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`cursor-pointer rounded-lg border p-3.5 transition ${
                  isSelected
                    ? "border-[#0ea5e9]/50 bg-[#191a1b]"
                    : "border-white/[0.07] bg-[#0f1011] hover:bg-[#191a1b]/70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          hasDiff
                            ? "bg-[#f59e0b]"
                            : item.latestSnapshot
                              ? "bg-[#10b981]"
                              : "bg-[#62666d]"
                        }`}
                      />
                      <span className="text-[13px] font-medium text-[#f7f8f8] truncate">
                        {item.competitor}
                      </span>
                      <span className="rounded border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#8a8f98]">
                        {item.category}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#8a8f98] truncate">
                      {item.url}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(item.id);
                    }}
                    className="rounded p-1 text-[#62666d] hover:bg-[#222428] hover:text-[#ef4444] transition"
                    aria-label="Remove target"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.05]">
                  <div className="font-mono text-[10px] text-[#62666d]">
                    {item.latestSnapshot ? (
                      <span className="inline-flex items-center gap-1 text-[#8a8f98]">
                        <Fingerprint className="h-3 w-3" />
                        {item.latestSnapshot.contentHash.slice(0, 10)} · {item.history.length} snap
                      </span>
                    ) : (
                      <span>No baseline captured</span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isCapturing}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleCapture(item);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[#f7f8f8] hover:bg-[#222428] disabled:opacity-50 transition"
                  >
                    {isCapturing ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-[#38bdf8]" />
                        Fetching...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3 w-3 text-[#38bdf8]" />
                        Capture Live Snapshot
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Inspector */}
        <div className="lg:col-span-7 rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-4">
          {!selectedItem ? (
            <div className="py-16 text-center text-xs text-[#62666d]">
              Add a competitor URL to start live snapshot monitoring.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
                <div>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#38bdf8]" />
                    <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
                      {selectedItem.competitor} — {selectedItem.label}
                    </h2>
                  </div>
                  <a
                    href={selectedItem.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-[#8a8f98] hover:text-[#38bdf8]"
                  >
                    {selectedItem.url}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={capturingId === selectedItem.id}
                    onClick={() => void handleCapture(selectedItem)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-3 py-1.5 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] disabled:opacity-50 transition"
                  >
                    {capturingId === selectedItem.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {selectedItem.baselineSnapshot ? "Re-Scan & Diff" : "Capture Baseline"}
                  </button>
                  {selectedItem.latestSnapshot && (
                    <button
                      type="button"
                      onClick={() => handlePipeSnapshotToWarRoom(selectedItem)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
                    >
                      Send to War Room
                      <ArrowRight className="h-3.5 w-3.5 text-[#38bdf8]" />
                    </button>
                  )}
                </div>
              </div>

              {!selectedItem.latestSnapshot ? (
                <div className="rounded-lg border border-dashed border-white/[0.08] bg-[#08090a] p-8 text-center space-y-2">
                  <p className="text-[13px] font-medium text-[#d0d6e0]">
                    Ready for Live HTML Capture
                  </p>
                  <p className="text-xs text-[#8a8f98] max-w-md mx-auto">
                    Click &ldquo;Capture Baseline&rdquo; to fetch live HTML on the server, extract
                    pricing tokens, headings, security/feature keywords, and compute a SHA-256
                    content fingerprint.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Snapshot Metrics Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-md border border-white/[0.06] bg-[#191a1b] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#62666d]">HTTP Status</div>
                      <div className="font-mono text-sm font-medium text-[#10b981] mt-0.5">
                        {selectedItem.latestSnapshot.httpStatus} OK
                      </div>
                    </div>
                    <div className="rounded-md border border-white/[0.06] bg-[#191a1b] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#62666d]">Word Count</div>
                      <div className="font-mono text-sm font-medium text-[#f7f8f8] mt-0.5">
                        {selectedItem.latestSnapshot.wordCount.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-md border border-white/[0.06] bg-[#191a1b] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#62666d]">Price Tokens</div>
                      <div className="font-mono text-sm font-medium text-[#38bdf8] mt-0.5">
                        {selectedItem.latestSnapshot.extractedPrices.length}
                      </div>
                    </div>
                    <div className="rounded-md border border-white/[0.06] bg-[#191a1b] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#62666d]">SHA-256 Hash</div>
                      <div className="font-mono text-xs font-medium text-[#d0d6e0] mt-1 truncate">
                        {selectedItem.latestSnapshot.contentHash.slice(0, 14)}
                      </div>
                    </div>
                  </div>

                  {/* Diff Banner (if subsequent scan ran) */}
                  {selectedItem.lastDiff && (
                    <div className="rounded-lg border border-white/[0.08] bg-[#191a1b] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              selectedItem.lastDiff.hasChanged ? "bg-[#f59e0b]" : "bg-[#10b981]"
                            }`}
                          />
                          <span className="text-xs font-medium text-[#f7f8f8]">
                            Live Snapshot Diff vs Baseline
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSetBaselineToLatest(selectedItem)}
                          className="font-mono text-[10px] text-[#8a8f98] hover:text-[#f7f8f8]"
                        >
                          Promote Latest to Baseline
                        </button>
                      </div>
                      <p className="font-mono text-[11px] text-[#d0d6e0]">
                        {selectedItem.lastDiff.diffSummary}
                      </p>
                      {(selectedItem.lastDiff.addedPrices.length > 0 ||
                        selectedItem.lastDiff.removedPrices.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                          <div className="rounded border border-white/[0.06] bg-[#08090a] p-2 text-[#10b981]">
                            + Prices: {selectedItem.lastDiff.addedPrices.join(", ") || "None"}
                          </div>
                          <div className="rounded border border-white/[0.06] bg-[#08090a] p-2 text-[#ef4444]">
                            - Prices: {selectedItem.lastDiff.removedPrices.join(", ") || "None"}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Extracted Signals */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-white/[0.06] bg-[#08090a] p-3 space-y-2">
                      <div className="text-[11px] font-medium text-[#8a8f98]">
                        Extracted Pricing Tokens
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedItem.latestSnapshot.extractedPrices.length > 0 ? (
                          selectedItem.latestSnapshot.extractedPrices.map((p, i) => (
                            <span
                              key={i}
                              className="rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[11px] text-[#f7f8f8]"
                            >
                              {p}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#62666d]">
                            No currency/rate tokens detected on page
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/[0.06] bg-[#08090a] p-3 space-y-2">
                      <div className="text-[11px] font-medium text-[#8a8f98]">
                        Security &amp; Feature Signals
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ...selectedItem.latestSnapshot.securityKeywords,
                          ...selectedItem.latestSnapshot.featureKeywords,
                        ].length > 0 ? (
                          [
                            ...selectedItem.latestSnapshot.securityKeywords,
                            ...selectedItem.latestSnapshot.featureKeywords,
                          ].map((k) => (
                            <span
                              key={k}
                              className="rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] text-[#d0d6e0]"
                            >
                              {k}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#62666d]">No tier/security markers detected</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Extracted Headings */}
                  <div className="rounded-lg border border-white/[0.06] bg-[#08090a] p-3 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#8a8f98]">
                      Page Headings ({selectedItem.latestSnapshot.extractedHeadings.length})
                    </div>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {selectedItem.latestSnapshot.extractedHeadings.length > 0 ? (
                        selectedItem.latestSnapshot.extractedHeadings.map((h, i) => (
                          <div key={i} className="text-xs text-[#d0d6e0] truncate">
                            · {h}
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-[#62666d]">
                          Page rendered via JS or no H1–H3 elements present.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Capture History */}
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3 w-3" />
                        Snapshot History ({selectedItem.history.length})
                      </span>
                      <span className="font-mono text-[10px] text-[#62666d]">
                        Stored in browser workspace
                      </span>
                    </div>
                    <div className="divide-y divide-white/[0.05] rounded-md border border-white/[0.06] bg-[#08090a]">
                      {selectedItem.history.map((h, i) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between px-3 py-1.5 font-mono text-[10px] text-[#8a8f98]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3 w-3 text-[#10b981]" />
                            {i === 0 ? "Latest" : `Scan #${selectedItem.history.length - i}`} ·{" "}
                            {new Date(h.capturedAt).toLocaleTimeString()}
                          </span>
                          <span>
                            {h.wordCount}w · {h.extractedPrices.length} prices · {h.contentHash.slice(0, 10)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
