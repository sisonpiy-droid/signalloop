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
  showWaterfall: boolean;
  animateSignal: number;
  skipAnimationInitially?: boolean;
}

export function AgentDagWaterfall({
  result,
  showWaterfall,
  animateSignal,
  skipAnimationInitially = true,
}: AgentDagWaterfallProps) {
  const nodes = result.telemetry.nodes;
  const [completedCount, setCompletedCount] = useState<number>(
    skipAnimationInitially ? nodes.length : 0
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(!skipAnimationInitially);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    showWaterfall ? nodes[1]?.id ?? null : null
  );
  const [showRawJson, setShowRawJson] = useState<boolean>(false);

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
    }, 280);

    return () => clearInterval(interval);
  }, [animateSignal, nodes.length, skipAnimationInitially]);

  useEffect(() => {
    if (showWaterfall && !selectedNodeId && nodes[1]) {
      setSelectedNodeId(nodes[1].id);
    }
  }, [showWaterfall, selectedNodeId, nodes]);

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
    }, 280);
  };

  const handleSkip = () => {
    setCompletedCount(nodes.length);
    setIsPlaying(false);
  };

  const selectedNode: NodeTelemetry | undefined = nodes.find(
    (n) => n.id === selectedNodeId
  );

  const maxLatency = Math.max(...nodes.map((n) => n.latencyMs), 0.1);
  const deepeningTriggered = result.telemetry.deepeningTriggered;

  // Compute cumulative span offsets for OpenTelemetry waterfall
  let offsetAcc = 0;
  const totalSpanMs = Math.max(
    nodes.reduce((sum, n) => sum + n.latencyMs, 0),
    0.5
  );
  const spans = nodes.map((n) => {
    const startPct = (offsetAcc / totalSpanMs) * 100;
    const widthPct = Math.max(4, (n.latencyMs / totalSpanMs) * 100);
    offsetAcc += n.latencyMs;
    return { node: n, startPct, widthPct };
  });

  return (
    <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
      <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <GitBranch className="h-4 w-4 text-[#57534E]" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[17px] font-medium text-[#111110]">
                7-Node Execution DAG &amp; Telemetry Trace
              </h2>
              {isPlaying ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#C2410C]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C2410C] animate-ping" />
                  Node {Math.min(completedCount + 1, nodes.length)}/{nodes.length}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#166534] tabular-nums">
                  <CheckCircle2 className="h-3 w-3" />
                  7/7 Complete · {result.latencyMs}ms
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#57534E] font-mono tabular-nums mt-0.5">
              {result.telemetry.totalTokensEstimate.toLocaleString("en-US")} est. tokens · $
              {result.telemetry.estimatedCostUsd.toFixed(4)} · click any node to inspect payload
            </p>
          </div>
        </div>

        <div>
          {isPlaying ? (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#111110] hover:bg-[#FAFAF7] transition"
            >
              <FastForward className="h-3 w-3 text-[#C2410C]" />
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#111110] hover:bg-[#FAFAF7] transition"
            >
              <Play className="h-3 w-3 text-[#C2410C]" />
              Replay Trace
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* 7-Node Horizontal DAG */}
        <div className="overflow-x-auto pb-1">
          <div className="flex items-stretch gap-1.5 min-w-[820px]">
            {nodes.map((node, idx) => {
              const isDone = idx < completedCount;
              const isActive = isPlaying && idx === completedCount;
              const isSelected = selectedNodeId === node.id;
              const isDeepeningNode = node.id === "judge-simulator" && deepeningTriggered;

              const cardStyle = isSelected
                ? "border-[#C2410C] bg-[#FFF7ED]"
                : isDeepeningNode && isDone
                  ? "border-[#FDE68A] bg-[#FFFBEB]"
                  : isActive
                    ? "border-[#C2410C] bg-[#FAFAF7]"
                    : isDone
                      ? "border-[#E5E2DC] bg-[#FAFAF7] hover:border-[#111110]"
                      : "border-[#EDEAE4] bg-[#FAFAF7] opacity-50";

              return (
                <div key={node.id} className="flex items-center flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
                    }
                    className={`w-full text-left rounded-[6px] border p-2.5 transition ${cardStyle}`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1 font-mono text-[10px] tabular-nums">
                      <span className="text-[#78716C]">N{node.step}</span>
                      {isDeepeningNode && isDone ? (
                        <span className="inline-flex items-center gap-0.5 text-[#B45309] font-medium">
                          <RefreshCw className="h-2.5 w-2.5" />
                          LOOP
                        </span>
                      ) : isDone ? (
                        <span className="text-[#166534] font-medium">{node.latencyMs}ms</span>
                      ) : isActive ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C2410C] animate-ping" />
                      ) : (
                        <span className="text-[#78716C]">—</span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-[#111110] truncate">
                      {node.shortLabel}
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-[#57534E] tabular-nums">
                      <span>{node.confidenceAfter}%</span>
                      <span className="text-[#78716C]">
                        {node.tokensIn + node.tokensOut}t
                      </span>
                    </div>
                  </button>

                  {idx < nodes.length - 1 && (
                    <ChevronRight
                      className={`h-3 w-3 shrink-0 mx-0.5 ${
                        isDone ? "text-[#78716C]" : "text-[#E5E2DC]"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {deepeningTriggered && (
          <div className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-2 text-[#B45309] font-medium">
              <RefreshCw className="h-3.5 w-3.5" />
              Deepening Verification Loop triggered on Node 6 (
              {result.debate.verdict.deepeningLoop.initialConfidence}% →{" "}
              {result.debate.verdict.deepeningLoop.finalConfidence}%)
            </span>
            <span className="text-[#57534E]">
              {result.debate.verdict.deepeningLoop.additionalChecks[0]}
            </span>
          </div>
        )}

        {/* OpenTelemetry Span Waterfall */}
        {showWaterfall && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-[#E5E2DC]">
            <div className="lg:col-span-8 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#78716C]">
                <span>OpenTelemetry Span Waterfall (Run {result.runId})</span>
                <span>0ms → {totalSpanMs.toFixed(1)}ms</span>
              </div>
              <div className="space-y-1.5">
                {spans.map(({ node, startPct, widthPct }) => (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer grid grid-cols-12 items-center gap-2 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-1.5 hover:bg-[#F3F2EE] transition"
                  >
                    <span className="col-span-4 font-mono text-[11px] text-[#111110] truncate">
                      N{node.step}. {node.shortLabel}
                    </span>
                    <div className="col-span-5 relative h-2 rounded-full bg-[#E5E2DC] overflow-hidden">
                      <div
                        className={`absolute top-0 bottom-0 rounded-full ${
                          node.status === "looped" ? "bg-[#B45309]" : "bg-[#C2410C]"
                        }`}
                        style={{
                          left: `${Math.min(94, startPct)}%`,
                          width: `${Math.min(100 - startPct, Math.max(widthPct, (node.latencyMs / maxLatency) * 18))}%`,
                        }}
                      />
                    </div>
                    <span className="col-span-1 text-right font-mono text-[10px] text-[#166534] tabular-nums">
                      {node.latencyMs}ms
                    </span>
                    <span className="col-span-2 text-right font-mono text-[10px] text-[#78716C] tabular-nums">
                      {node.tokensIn + node.tokensOut} tok
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5 flex flex-col justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase text-[#78716C] mb-3">
                  Confidence Progression
                </div>
                <div className="flex items-end justify-between gap-1.5 h-28 pt-2">
                  {result.telemetry.confidenceProgression.map((pt, idx) => (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <span className="font-mono text-[9px] text-[#57534E] tabular-nums">
                        {pt.confidence}
                      </span>
                      <div
                        className={`w-full rounded-t-[2px] transition-all duration-500 ${
                          idx === 5 && deepeningTriggered ? "bg-[#B45309]" : "bg-[#111110]"
                        }`}
                        style={{ height: `${Math.max(16, pt.confidence)}%` }}
                      />
                      <span className="font-mono text-[8px] text-[#78716C]">N{idx + 1}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-[#E5E2DC] flex items-center justify-between font-mono text-[10px] text-[#57534E]">
                <span className="truncate">{result.providerUsed}</span>
                <span className="text-[#166534] font-medium shrink-0">
                  Final {result.debate.verdict.confidenceScore}%
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Selected Node Payload Inspector */}
        {selectedNode && (
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DC] pb-2.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#C2410C]" />
                <span className="font-mono text-xs font-medium text-[#111110]">
                  Node {selectedNode.step}: {selectedNode.name}
                </span>
                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
                  {selectedNode.agentFile}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRawJson((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-1 font-mono text-[10px] text-[#111110] hover:bg-[#F3F2EE] transition"
                >
                  <Code2 className="h-3 w-3" />
                  {showRawJson ? "Structured View" : "Raw JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="rounded p-1 text-[#78716C] hover:bg-[#F3F2EE] hover:text-[#111110]"
                  aria-label="Close inspector"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
              <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-[#78716C]">Latency</div>
                <div className="text-[#166534] font-medium">{selectedNode.latencyMs} ms</div>
              </div>
              <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-[#78716C]">Tokens In / Out</div>
                <div className="text-[#111110] font-medium">
                  {selectedNode.tokensIn} / {selectedNode.tokensOut}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-[#78716C]">Est. Cost</div>
                <div className="text-[#57534E] font-medium">
                  ${selectedNode.estimatedCostUsd.toFixed(5)}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5">
                <div className="text-[9px] uppercase text-[#78716C]">Confidence</div>
                <div className="text-[#C2410C] font-medium">
                  {selectedNode.confidenceAfter}%
                </div>
              </div>
            </div>

            {!showRawJson && selectedNode.id === "signal-filter" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.scoredSignals.slice(0, 6).map((sig) => (
                  <div
                    key={sig.id}
                    className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#111110] truncate">
                        {sig.competitor}: {sig.field}
                      </span>
                      <span className="font-mono text-[10px] text-[#C2410C] tabular-nums">
                        {sig.materialityScore}/100 ({sig.classification})
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px] tabular-nums text-[#57534E]">
                      <span>Rev {sig.attribution.revenueImpact}</span>
                      <span>Moat {sig.attribution.moatThreat}</span>
                      <span>Vel {sig.attribution.executionVelocity}</span>
                      <span>Evid {sig.attribution.evidenceStrength}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <pre className="max-h-60 overflow-auto rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-3 font-mono text-[11px] text-[#111110] leading-relaxed">
                {JSON.stringify(selectedNode.payload, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
