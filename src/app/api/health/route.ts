import { NextResponse } from "next/server";
import { MARKET_PRESETS } from "@/lib/agent/presets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY);

  return NextResponse.json(
    {
      status: "ok",
      service: "signalloop",
      version: "1.0.0",
      presetsLoaded: MARKET_PRESETS.length,
      defaultMode: hasGeminiKey || hasOpenAIKey ? "live-llm" : "hybrid-deterministic",
      envProviders: {
        gemini: hasGeminiKey,
        openai: hasOpenAIKey,
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
