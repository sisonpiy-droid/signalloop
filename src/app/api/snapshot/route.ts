import { NextRequest, NextResponse } from "next/server";
import { captureLiveSnapshot } from "@/lib/agent/snapshot";
import type { LiveSnapshotRecord, SignalCategory } from "@/lib/agent/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<SignalCategory>([
  "pricing",
  "packaging",
  "changelog",
  "reviews",
  "hiring",
  "outage",
  "marketing",
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      competitor?: string;
      category?: string;
      baseline?: LiveSnapshotRecord;
    };

    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url) {
      return NextResponse.json(
        { error: "Target URL is required." },
        { status: 400 }
      );
    }

    const category: SignalCategory =
      typeof body.category === "string" &&
      VALID_CATEGORIES.has(body.category as SignalCategory)
        ? (body.category as SignalCategory)
        : "pricing";

    const competitor =
      typeof body.competitor === "string" && body.competitor.trim()
        ? body.competitor.trim().slice(0, 80)
        : "";

    const captured = await captureLiveSnapshot({
      url,
      competitor,
      category,
      baseline: body.baseline,
    });

    if (!captured.ok) {
      return NextResponse.json(
        { error: captured.error },
        { status: captured.status }
      );
    }

    return NextResponse.json(
      {
        snapshot: captured.snapshot,
        diff: captured.diff ?? null,
        latencyMs: captured.latencyMs,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[SignalLoop /api/snapshot] error:", error);
    return NextResponse.json(
      { error: "Unable to parse snapshot request payload." },
      { status: 400 }
    );
  }
}
