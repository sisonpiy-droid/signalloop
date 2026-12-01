import { NextRequest, NextResponse } from "next/server";
import { testModelConnectivity } from "@/lib/agent/llm";
import type { LLMConfig } from "@/lib/agent/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as LLMConfig;
    const result = await testModelConnectivity({
      provider: body.provider,
      apiKey: body.apiKey,
      model: body.model,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 200 });
  } catch (error) {
    console.error("[SignalLoop /api/test-model] error:", error);
    return NextResponse.json(
      {
        ok: false,
        provider: "unknown",
        model: "unknown",
        latencyMs: 0,
        message: "Unable to parse model connectivity check request.",
      },
      { status: 400 }
    );
  }
}
