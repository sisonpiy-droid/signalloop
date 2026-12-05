import { NextRequest, NextResponse } from "next/server";
import { assertRole, resolvePrincipal } from "@/lib/platform/auth";
import {
  evaluateStrategicInference,
  ingestRawWinLossBatch,
  ingestWinLossCsv,
  ingestWinLossRecord,
  listWinLossForOrg,
  type DealOutcome,
  type LossDriverCategory,
  type RivalSignalInput,
  type StrategicInferenceCheckInput,
} from "@/lib/agent/winLossEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseFlexibleUsd(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, Math.round(val));
  if (typeof val !== "string") return undefined;
  const cleaned = val.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return undefined;
  const m = cleaned.match(/^(\d+(?:\.\d+)?)([kKmM])?$/);
  if (!m) return undefined;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return undefined;
  const mult = m[2]?.toLowerCase() === "m" ? 1_000_000 : m[2]?.toLowerCase() === "k" ? 1_000 : 1;
  return Math.max(0, Math.round(base * mult));
}

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const competitor = req.nextUrl.searchParams.get("competitor") || undefined;
  const data = await listWinLossForOrg(principal, { competitor });
  return NextResponse.json({
    orgId: principal.orgId,
    orgName: principal.orgName,
    records: data.records,
    analysis: data.analysis,
  });
}

export async function POST(req: NextRequest) {
  const principal = await resolvePrincipal(req);

  let body: {
    action?: "ingest" | "ingest_batch" | "ingest_csv" | "evaluate_inference" | "correlate";
    accountName?: string;
    competitor?: string;
    outcome?: DealOutcome;
    dealValueUsd?: number | string;
    segment?: string;
    driverCategory?: LossDriverCategory;
    secondaryDrivers?: LossDriverCategory[];
    rawNote?: string;
    note?: string;
    notes?: string;
    sourceRef?: string;
    rawNotesText?: string;
    csvText?: string;
    defaultCompetitor?: string;
    defaultSegment?: string;
    rivalSignals?: RivalSignalInput[];
    inference?: StrategicInferenceCheckInput;
    proposedAction?: string;
    claimedDriver?: LossDriverCategory;
    claimText?: string;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const rivalSignals = Array.isArray(body.rivalSignals) ? body.rivalSignals : [];

  try {
    if (body.action === "correlate") {
      const data = await listWinLossForOrg(principal, {
        competitor: body.competitor,
        rivalSignals,
      });
      return NextResponse.json({
        orgId: principal.orgId,
        records: data.records,
        analysis: data.analysis,
      });
    }

    if (body.action === "evaluate_inference") {
      const infCompetitor = (body.inference?.competitor || body.competitor || "").trim();
      const infAction = (body.inference?.proposedAction || body.proposedAction || "").trim();
      if (!infCompetitor || !infAction) {
        return NextResponse.json(
          {
            error:
              "Please specify both a competitor name and a proposed strategic action to validate against win-loss records.",
          },
          { status: 400 }
        );
      }
      const { records } = await listWinLossForOrg(principal);
      const evaluation = evaluateStrategicInference(
        {
          competitor: infCompetitor,
          claimedDriver: body.inference?.claimedDriver || body.claimedDriver || "pricing",
          proposedAction: infAction,
          claimText: body.inference?.claimText || body.claimText,
          minSupportingLosses: body.inference?.minSupportingLosses,
        },
        records,
        rivalSignals
      );
      return NextResponse.json({ orgId: principal.orgId, evaluation });
    }

    // Mutating actions require analyst+ for authenticated users, while guest sandbox works smoothly
    if (principal.authenticated) {
      try {
        assertRole(principal, "analyst");
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Forbidden" },
          { status: 403 }
        );
      }
    }

    if (body.action === "ingest_csv" || typeof body.csvText === "string") {
      const csv = (body.csvText || "").trim();
      if (!csv) {
        return NextResponse.json(
          {
            error:
              "Paste CSV rows with a header (e.g. account,competitor,outcome,deal_value,driver,note) to import Win-Loss / Gong records.",
          },
          { status: 400 }
        );
      }
      const batch = await ingestWinLossCsv(
        principal,
        csv,
        body.defaultCompetitor || body.competitor || "Unattributed Rival",
        body.defaultSegment || body.segment || "Mid-Market"
      );
      const refreshed = await listWinLossForOrg(principal, { rivalSignals });
      return NextResponse.json(
        {
          orgId: principal.orgId,
          ingestedCount: batch.ingested.length,
          ingested: batch.ingested,
          evidenceIds: batch.evidenceIds,
          records: refreshed.records,
          analysis: refreshed.analysis,
        },
        { status: 201 }
      );
    }

    if (body.action === "ingest_batch" || typeof body.rawNotesText === "string") {
      const rawText = (body.rawNotesText || "").trim();
      if (!rawText) {
        return NextResponse.json(
          {
            error:
              "Paste at least one deal debrief or customer feedback line to ingest in batch mode.",
          },
          { status: 400 }
        );
      }
      const batch = await ingestRawWinLossBatch(
        principal,
        rawText,
        body.defaultCompetitor || body.competitor || "Primary Rival",
        body.defaultSegment || body.segment || "Mid-Market"
      );
      const refreshed = await listWinLossForOrg(principal, { rivalSignals });
      return NextResponse.json(
        {
          orgId: principal.orgId,
          ingestedCount: batch.ingested.length,
          ingested: batch.ingested,
          evidenceIds: batch.evidenceIds,
          records: refreshed.records,
          analysis: refreshed.analysis,
        },
        { status: 201 }
      );
    }

    const accountName = body.accountName?.trim() || "";
    const competitor = body.competitor?.trim() || (accountName ? "Primary Rival" : "");
    const rawNoteInput = (body.rawNote ?? body.note ?? body.notes ?? "").trim();
    const outcome = body.outcome || "feedback";
    const resolvedNote =
      rawNoteInput ||
      (accountName && competitor
        ? `${accountName}: ${outcome} vs ${competitor}${body.driverCategory ? ` (primary driver: ${body.driverCategory})` : ""}.`
        : "");

    if (!competitor) {
      return NextResponse.json(
        { error: "Please enter the competitor name (e.g. Acme Cloud) to log this deal debrief." },
        { status: 400 }
      );
    }
    if (!resolvedNote) {
      return NextResponse.json(
        { error: "Please enter a brief deal debrief or customer feedback note." },
        { status: 400 }
      );
    }

    const { record, evidence } = await ingestWinLossRecord(principal, {
      accountName: accountName || undefined,
      competitor,
      outcome,
      dealValueUsd: parseFlexibleUsd(body.dealValueUsd),
      segment: body.segment,
      driverCategory: body.driverCategory,
      secondaryDrivers: body.secondaryDrivers,
      rawNote: resolvedNote,
      sourceRef: body.sourceRef,
    });

    const refreshed = await listWinLossForOrg(principal, { rivalSignals });
    return NextResponse.json(
      {
        orgId: principal.orgId,
        record,
        evidence,
        records: refreshed.records,
        analysis: refreshed.analysis,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to process win-loss request.";
    return NextResponse.json(
      { error: msg },
      { status: msg.startsWith("FORBIDDEN") ? 403 : 400 }
    );
  }
}
