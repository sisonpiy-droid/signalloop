"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Code2,
  FastForward,
  GitBranch,
  Play,
  RefreshCw,
  Terminal,
  X,
} from "lucide-react";
import type { AnalysisResult, NodeTelemetry } from "@/lib/agent/types";

interface AgentDagWaterfallProps {
  result: AnalysisResult;
  viewMode: "executive" | "telemetry";
  animateSignal: number;
  skipAnimationInitially?: boolean;
}

export function AgentDagWaterfall({
  result,
  viewMode,
  animateSignal,
  skipAnimationInitially = false,
}: AgentDagWaterfallProps) {
  const nodes = result.telemetry.nodes;
  const [completedCount, setCompletedCount] = useState<number>(
    skipAnimationInitially ? nodes.length : 0
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(!skipAnimationInitially);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    viewMode === "telemetry" ? nodes[1]?.id ?? null : null
  );
  const [showRawJson, setShowRawJson] = useState<boolean>(false);

  // Trigger smooth ~2.5s progressive execution (~350ms per node across 7 nodes)
  useEffect(() => {
    if (skipAnimationInitially && animateSignal === 0) {
      setCompletedCount(nodes.length);
      setIsPlaying(false);
      return;
    }

    setCompletedCount(0);
    setIsPlaying(true);

    let step = 0;
    const interval = setInterval(() => {
      step += 1;
      setCompletedCount(step);
      if (step >= nodes.length) {
        clearInterval(interval);
        setIsPlaying(false);
      }
    }, 355);

    return () => clearInterval(interval);
  }, [animateSignal, nodes.length, skipAnimationInitially]);

  // Auto-select a node when switching to Deep Telemetry mode
  useEffect(() => {
    if (viewMode === "telemetry" && !selectedNodeId && nodes[1]) {
      setSelectedNodeId(nodes[1].id);
    }
  }, [viewMode, selectedNodeId, nodes]);

  const handleReplay = () => {
    setCompletedCount(0);
    setIsPlaying(true);
    let step = 0;
    const interval = setInterval(() => {
      step += 1;
      setCompletedCount(step);
      if (step >= nodes.length) {
        clearInterval(interval);
        setIsPlaying(false);
      }
    }, 355);
  };

  const handleSkip = () => {
    setCompletedCount(nodes.length);
    setIsPlaying(false);
  };

  const selectedNode: NodeTelemetry | undefined = nodes.find(
    (n) => n.id === selectedNodeId
  );

  const maxLatency = Math.max(...nodes.map((n) => n.latencyMs), 1);
  const deepeningTriggered = result.telemetry.deepeningTriggered;

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0F172A] overflow-hidden">
      {/* Header Bar */}
      <div className="border-b border-slate-800 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <GitBranch className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                7-Node Multi-Agent War-Gaming DAG
              </h2>
              {isPlaying ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
                  Executing {Math.min(completedCount + 1, nodes.length)}/{nodes.length}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  7/7 Complete • {result.latencyMs}ms
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Click any node to inspect factor attributions &amp; raw JSON payloads •{" "}
              <span className="font-mono text-slate-300">
                ~{result.telemetry.totalTokensEstimate.toLocaleString()} tokens
              </span>{" "}
              •{" "}
              <span className="font-mono text-emerald-300">
                ${result.telemetry.estimatedCostUsd.toFixed(4)} est. cost
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isPlaying ? (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-500/50 transition"
            >
              <FastForward className="h-3 w-3 text-cyan-400" />
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-500/50 transition"
            >
              <Play className="h-3 w-3 text-cyan-400" />
              Replay (~2.5s)
            </button>
          )}
        </div>
      </div>

      {/* Interactive 7-Node Horizontal DAG */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="overflow-x-auto pb-1">
          <div className="flex items-stretch gap-1.5 min-w-[820px]">
            {nodes.map((node, idx) => {
              const isDone = idx < completedCount;
              const isActive = isPlaying && idx === completedCount;
              const isSelected = selectedNodeId === node.id;
              const isDeepeningNode = node.id === "judge-simulator" && deepeningTriggered;

              const nodeTone = isSelected
                ? "border-cyan-400 bg-cyan-500/15 shadow-lg shadow-cyan-500/15"
                : isDeepeningNode && isDone
                  ? "border-amber-400/70 bg-amber-500/15 shadow-md shadow-amber-500/15"
                  : isActive
                    ? "border-cyan-400/80 bg-cyan-500/10 ring-1 ring-cyan-400/40"
                    : isDone
                      ? "border-slate-700/90 bg-[#070B14] hover:border-cyan-500/50"
                      : "border-slate-800/70 bg-[#070B14]/40 opacity-50";

              return (
                <div key={node.id} className="flex items-center flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
                    }
                    className={`w-full text-left rounded-xl border p-2.5 transition-all duration-300 relative ${nodeTone}`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        N{node.step}
                      </span>
                      {isDeepeningNode && isDone ? (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-amber-300">
                          <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                          LOOP
                        </span>
                      ) : isDone ? (
                        <span className="font-mono text-[10px] text-emerald-400">
                          {node.latencyMs}ms
                        </span>
                      ) : isActive ? (
                        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                      ) : (
                        <span className="font-mono text-[10px] text-slate-600">...</span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-white truncate">
                      {node.shortLabel}
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-slate-400">
                      <span>{node.confidenceAfter}% conf</span>
                      <span className="text-slate-500">
                        {node.tokensIn + node.tokensOut}t
                      </span>
                    </div>
                  </button>

                  {idx < nodes.length - 1 && (
                    <ChevronRight
                      className={`h-3.5 w-3.5 shrink-0 mx-0.5 transition-colors ${
                        isDone ? "text-cyan-400" : "text-slate-700"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Glowing Deepening Verification Loop Arc Indicator */}
        {deepeningTriggered && (
          <div className="rounded-lg border border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-amber-500/15 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 animate-pulse">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-amber-200">
              <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
              Deepening Verification Loop Fired on Node 6 (Initial Conf{" "}
              {result.debate.verdict.deepeningLoop.initialConfidence}% &lt; 80% -&gt;{" "}
              {result.debate.verdict.deepeningLoop.finalConfidence}%)
            </div>
            <span className="font-mono text-[10px] text-amber-300/90">
              {result.debate.verdict.deepeningLoop.additionalChecks[0]}
            </span>
          </div>
        )}

        {/* Clickable Node Payload & Attribution Inspector */}
        {selectedNode && (
          <div className="rounded-xl border border-cyan-500/35 bg-[#070B14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                <span className="font-mono text-xs font-semibold text-white">
                  Node {selectedNode.step}: {selectedNode.name}
                </span>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {selectedNode.agentFile}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRawJson((p) => !p)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] transition ${
                    showRawJson
                      ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                      : "border-slate-700 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <Code2 className="h-3 w-3" />
                  {showRawJson ? "Structured View" : "Raw JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close inspector"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Latency</div>
                <div className="text-emerald-300 font-semibold">{selectedNode.latencyMs} ms</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Tokens In / Out</div>
                <div className="text-slate-200 font-semibold">
                  {selectedNode.tokensIn} / {selectedNode.tokensOut}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Est. Cost</div>
                <div className="text-cyan-300 font-semibold">
                  ${selectedNode.estimatedCostUsd.toFixed(5)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-slate-500">Post-Node Conf.</div>
                <div className="text-violet-300 font-semibold">
                  {selectedNode.confidenceAfter}%
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300">{selectedNode.highlight}</p>

            {/* Special Attribution Breakdown View when inspecting Node 2 */}
            {!showRawJson && selectedNode.id === "signal-filter" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.scoredSignals.slice(0, 6).map((sig) => (
                  <div
                    key={sig.id}
                    className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {sig.competitor}: {sig.field}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          sig.classification === "signal"
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {sig.materialityScore}/100 ({sig.classification})
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
                      <div>
                        <span className="text-slate-500 block">Rev</span>
                        <span className="text-emerald-300">{sig.attribution.revenueImpact}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Moat</span>
                        <span className="text-violet-300">{sig.attribution.moatThreat}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Vel</span>
                        <span className="text-amber-300">{sig.attribution.executionVelocity}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Evid</span>
                        <span className="text-cyan-300">{sig.attribution.evidenceStrength}</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400">{sig.attribution.explanation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#020617] p-3 font-mono text-[11px] text-cyan-200/90 leading-relaxed">
                {JSON.stringify(selectedNode.payload, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* Deep Telemetry Mode: Waterfall Bars + Confidence Progression */}
        {viewMode === "telemetry" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-800/80">
            <div className="lg:col-span-8 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Execution Latency &amp; Token Waterfall
              </div>
              <div className="space-y-1.5">
                {nodes.map((node) => {
                  const pct = Math.max(8, Math.round((node.latencyMs / maxLatency) * 100));
                  return (
                    <div
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-800/70 bg-[#070B14] px-3 py-1.5 hover:border-cyan-500/40 transition"
                    >
                      <span className="col-span-4 font-mono text-[11px] text-slate-200 truncate">
                        N{node.step}. {node.shortLabel}
                      </span>
                      <div className="col-span-4 h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            node.status === "looped"
                              ? "bg-amber-400"
                              : "bg-gradient-to-r from-cyan-400 to-emerald-400"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-mono text-[10px] text-emerald-300">
                        {node.latencyMs}ms
                      </span>
                      <span className="col-span-2 text-right font-mono text-[10px] text-slate-400">
                        {node.tokensIn + node.tokensOut} tok
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#070B14] p-3.5 flex flex-col justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-3">
                  Confidence Progression Across Pipeline
                </div>
                <div className="flex items-end justify-between gap-1.5 h-28 pt-2">
                  {result.telemetry.confidenceProgression.map((pt, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <span className="font-mono text-[9px] text-cyan-300">{pt.confidence}%</span>
                      <div
                        className={`w-full rounded-t transition-all duration-500 ${
                          idx === 5 && deepeningTriggered
                            ? "bg-amber-400"
                            : "bg-gradient-to-t from-cyan-500/60 to-emerald-400"
                        }`}
                        style={{ height: `${Math.max(18, pt.confidence)}%` }}
                      />
                      <span className="font-mono text-[8px] text-slate-500 truncate w-full text-center">
                        N{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>Mode: {result.mode}</span>
                <span className="text-emerald-300">
                  Final: {result.debate.verdict.confidenceScore}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
