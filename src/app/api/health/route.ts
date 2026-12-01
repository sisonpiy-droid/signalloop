import { NextResponse } from "next/server";
import { MARKET_PRESETS } from "@/lib/agent/presets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropicKey = Boolean(process.env.ANTHROPIC_API_KEY);

  return NextResponse.json(
    {
      status: "ok",
      service: "signalloop",
      version: "3.0.0",
      pipelineNodes: 7,
      debateAgents: 3,
      presetsLoaded: MARKET_PRESETS.length,
      defaultMode:
        hasGeminiKey || hasOpenAIKey || hasAnthropicKey
          ? "live-llm"
          : "hybrid-deterministic",
      localEngine: "Local Quantitative Engine (V3)",
      envProviders: {
        gemini: hasGeminiKey,
        openai: hasOpenAIKey,
        anthropic: hasAnthropicKey,
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
