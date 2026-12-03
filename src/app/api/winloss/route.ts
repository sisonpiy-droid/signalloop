import { NextRequest, NextResponse } from "next/server";
import { resolvePrincipal } from "@/lib/platform/auth";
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
    dealValueUsd?: number;
    segment?: string;
    driverCategory?: LossDriverCategory;
    secondaryDrivers?: LossDriverCategory[];
    rawNote?: string;
    sourceRef?: string;
    rawNotesText?: string;
    csvText?: string;
    defaultCompetitor?: string;
    defaultSegment?: string;
    rivalSignals?: RivalSignalInput[];
    inference?: StrategicInferenceCheckInput;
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
      if (!body.inference?.competitor || !body.inference?.proposedAction) {
        return NextResponse.json(
          { error: "inference.competitor and inference.proposedAction are required." },
          { status: 400 }
        );
      }
      const { records } = await listWinLossForOrg(principal);
      const evaluation = evaluateStrategicInference(
        {
          competitor: body.inference.competitor,
          claimedDriver: body.inference.claimedDriver || "pricing",
          proposedAction: body.inference.proposedAction,
          claimText: body.inference.claimText,
          minSupportingLosses: body.inference.minSupportingLosses,
        },
        records,
        rivalSignals
      );
      return NextResponse.json({ orgId: principal.orgId, evaluation });
    }

    if (body.action === "ingest_csv" || typeof body.csvText === "string") {
      const csv = (body.csvText || "").trim();
      if (!csv) {
        return NextResponse.json(
          { error: "csvText is required for CSV/Gong import." },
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
          { error: "rawNotesText is required for batch ingestion." },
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

    const { record, evidence } = await ingestWinLossRecord(principal, {
      accountName: body.accountName,
      competitor: body.competitor || "",
      outcome: body.outcome || "feedback",
      dealValueUsd: body.dealValueUsd,
      segment: body.segment,
      driverCategory: body.driverCategory,
      secondaryDrivers: body.secondaryDrivers,
      rawNote: body.rawNote || "",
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
