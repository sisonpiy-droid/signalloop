import { NextRequest, NextResponse } from "next/server";
import { diffSnapshots } from "@/lib/agent/snapshot";
import { layeredRetrieve } from "@/lib/agent/layeredFetch";
import {
  listLongitudinalSnapshots,
  recordLongitudinalSnapshot,
} from "@/lib/agent/experiments";
import type { LiveSnapshotRecord, SignalCategory } from "@/lib/agent/types";
import { resolvePrincipal } from "@/lib/platform/auth";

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

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const competitor = req.nextUrl.searchParams.get("competitor") || undefined;
  const url = req.nextUrl.searchParams.get("url") || undefined;
  const snapshots = await listLongitudinalSnapshots(principal, { competitor, url });
  return NextResponse.json({
    orgId: principal.orgId,
    snapshots,
    count: snapshots.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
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
        : "Monitored Competitor";

    const retrieved = await layeredRetrieve(url, {
      competitor,
      category,
    });

    if (!retrieved.ok || !retrieved.snapshot) {
      const httpCode =
        retrieved.healthStatus === "ssrf_blocked"
          ? 400
          : retrieved.healthStatus === "blocked_waf" ||
              retrieved.healthStatus === "blocked_captcha" ||
              retrieved.healthStatus === "blocked_auth_or_paywall"
            ? 422
            : 502;
      return NextResponse.json(
        {
          error: retrieved.honestNote,
          healthStatus: retrieved.healthStatus,
          httpStatus: retrieved.httpStatus,
          layerUsed: retrieved.layerUsed,
          layersAttempted: retrieved.layersAttempted,
          ethicalCompliance: retrieved.ethicalCompliance,
        },
        { status: httpCode }
      );
    }

    const directDiff = body.baseline
      ? diffSnapshots(body.baseline, retrieved.snapshot)
      : undefined;

    const persisted = await recordLongitudinalSnapshot(
      principal,
      retrieved.snapshot,
      directDiff
    );

    return NextResponse.json(
      {
        snapshot: retrieved.snapshot,
        diff: directDiff ?? persisted.computedDiff ?? null,
        latencyMs: retrieved.latencyMs,
        healthStatus: retrieved.healthStatus,
        layerUsed: retrieved.layerUsed,
        layersAttempted: retrieved.layersAttempted,
        honestNote: retrieved.honestNote,
        metadata: retrieved.metadata,
        persistedEntry: persisted.entry,
        deduplicated: persisted.deduplicated,
        duplicateReason: persisted.duplicateReason ?? null,
        duplicateOfId: persisted.duplicateOfId ?? null,
        suppressedCount: persisted.suppressedCount,
        historyCount: persisted.historyCount,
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
