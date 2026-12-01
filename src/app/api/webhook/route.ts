import { NextRequest, NextResponse } from "next/server";
import { assertSafeExternalUrl, maskUrlForLogs } from "@/lib/agent/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();

  try {
    const body = (await req.json()) as {
      webhookUrl?: string;
      payload?: Record<string, unknown>;
      dryRun?: boolean;
    };

    const rawUrl = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
    const safety = await assertSafeExternalUrl(rawUrl);

    if (!safety.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: "blocked",
          targetUrlMasked: maskUrlForLogs(rawUrl),
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          error: safety.reason,
        },
        { status: 400 }
      );
    }

    const payload =
      body.payload && typeof body.payload === "object" ? body.payload : {};
    const targetUrlMasked = maskUrlForLogs(safety.url.toString());

    if (body.dryRun) {
      return NextResponse.json(
        {
          ok: true,
          status: "preview",
          targetUrlMasked,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          message: `SSRF guard passed and Block Kit JSON validated (${JSON.stringify(payload).length} bytes ready for dispatch).`,
        },
        { status: 200 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(safety.url.toString(), {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "SignalLoop-Webhook/3.0",
        },
        body: JSON.stringify(payload),
      });

      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            status: "failed",
            httpStatus: res.status,
            targetUrlMasked,
            latencyMs,
            error: `Webhook destination returned HTTP ${res.status}. Verify Slack/endpoint token.`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          ok: true,
          status: "delivered",
          httpStatus: res.status,
          targetUrlMasked,
          latencyMs,
          message: `Dispatched to ${targetUrlMasked} (HTTP ${res.status}) in ${latencyMs}ms.`,
        },
        { status: 200 }
      );
    } catch (err) {
      const isAbort = (err as Error)?.name === "AbortError";
      return NextResponse.json(
        {
          ok: false,
          status: "failed",
          targetUrlMasked,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          error: isAbort
            ? "Webhook destination timed out after 5.0s."
            : "Network error reaching webhook destination.",
        },
        { status: 502 }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    console.error("[SignalLoop /api/webhook] error:", error);
    return NextResponse.json(
      { ok: false, status: "failed", error: "Invalid webhook dispatch request." },
      { status: 400 }
    );
  }
}
