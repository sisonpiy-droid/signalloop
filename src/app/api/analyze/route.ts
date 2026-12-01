import { NextRequest, NextResponse } from "next/server";
import { runSignalLoop } from "@/lib/agent/engine";
import { getPresetById, MARKET_PRESETS } from "@/lib/agent/presets";
import type { AnalysisRequest, CompanyConstraints, CompetitorSnapshotItem } from "@/lib/agent/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeConstraints(
  input: Partial<CompanyConstraints> | undefined,
  fallback: CompanyConstraints
): CompanyConstraints {
  const validStages = new Set(["Seed", "Series A", "Growth"]);
  const validPriorities = new Set(["Growth", "Balanced", "Margin"]);

  return {
    companyName:
      typeof input?.companyName === "string" && input.companyName.trim()
        ? input.companyName.trim().slice(0, 80)
        : fallback.companyName,
    stage:
      typeof input?.stage === "string" && validStages.has(input.stage)
        ? (input.stage as CompanyConstraints["stage"])
        : fallback.stage,
    priority:
      typeof input?.priority === "string" && validPriorities.has(input.priority)
        ? (input.priority as CompanyConstraints["priority"])
        : fallback.priority,
    runwayMonths:
      typeof input?.runwayMonths === "number" && Number.isFinite(input.runwayMonths)
        ? Math.max(3, Math.min(60, Math.round(input.runwayMonths)))
        : fallback.runwayMonths,
    teamSize:
      typeof input?.teamSize === "number" && Number.isFinite(input.teamSize)
        ? Math.max(1, Math.min(1000, Math.round(input.teamSize)))
        : fallback.teamSize,
    primaryKpi:
      typeof input?.primaryKpi === "string" && input.primaryKpi.trim()
        ? input.primaryKpi.trim().slice(0, 120)
        : fallback.primaryKpi,
    targetSegment:
      typeof input?.targetSegment === "string" && input.targetSegment.trim()
        ? input.targetSegment.trim().slice(0, 140)
        : fallback.targetSegment,
    productPositioning:
      typeof input?.productPositioning === "string" && input.productPositioning.trim()
        ? input.productPositioning.trim().slice(0, 320)
        : fallback.productPositioning,
    debateFocusNote:
      typeof input?.debateFocusNote === "string" && input.debateFocusNote.trim()
        ? input.debateFocusNote.trim().slice(0, 360)
        : fallback.debateFocusNote,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<AnalysisRequest>;
    const preset = body.presetId
      ? getPresetById(body.presetId) ?? MARKET_PRESETS[0]
      : MARKET_PRESETS[0];

    const constraints = sanitizeConstraints(body.constraints, preset.constraints);
    const snapshots: CompetitorSnapshotItem[] =
      Array.isArray(body.snapshots) && body.snapshots.length > 0
        ? body.snapshots
        : preset.snapshots;

    const result = await runSignalLoop({
      presetId: body.presetId,
      constraints,
      snapshots,
      liveUrls: Array.isArray(body.liveUrls) ? body.liveUrls : [],
      llmConfig: body.llmConfig,
      attributionWeights: body.attributionWeights,
      customPromptDirectives: body.customPromptDirectives,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[SignalLoop /api/analyze] error:", error);
    return NextResponse.json(
      {
        error: "Unable to complete competitive analysis pipeline. Verify payload format and retry.",
      },
      { status: 400 }
    );
  }
}
