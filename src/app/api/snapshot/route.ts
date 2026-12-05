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
export const maxDuration = 60;

const VALID_CATEGORIES = new Set<SignalCategory>([
  "pricing",
  "packaging",
  "changelog",
  "reviews",
  "hiring",
  "outage",
  "marketing",
]);

function normalizeSnapshotUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Preserve explicit schemes (including file:/ftp:/javascript:) so SSRF checks reject non-http(s)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function inferCompetitorFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    const root = host.split(".")[0] || "Competitor";
    return root.charAt(0).toUpperCase() + root.slice(1);
  } catch {
    return "Monitored Competitor";
  }
}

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
  let body: {
    url?: string;
    competitor?: string;
    category?: string;
    baseline?: LiveSnapshotRecord;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  try {
    const principal = await resolvePrincipal(req);
    const url = typeof body.url === "string" ? normalizeSnapshotUrl(body.url) : "";
    if (!url) {
      return NextResponse.json(
        { error: "Target URL is required (e.g. https://competitor.com/pricing)." },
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
        : inferCompetitorFromUrl(url);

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
      {
        error:
          error instanceof Error
            ? error.message
            : "Live URL snapshot capture failed.",
      },
      { status: 500 }
    );
  }
}
