import { NextRequest, NextResponse } from "next/server";
import { assertRole, resolvePrincipal } from "@/lib/platform/auth";
import { isAuthorizedSchedulerRequest, verifySameOriginRequest } from "@/lib/platform/crypto";
import {
  generateOrUpdateBattlecard,
  listCompetitorsWorkspace,
  pollCompetitorSources,
} from "@/lib/agent/competitiveIntel";
import { runCompetitiveIntelligenceControlLoop } from "@/lib/agent/v3Handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const isCron = isAuthorizedSchedulerRequest(req);
  if (!isCron) {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.reason }, { status: 403 });
    }
  }

  const principal = await resolvePrincipal(req);
  if (!isCron && principal.authenticated) {
    try {
      assertRole(principal, "analyst");
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Forbidden" },
        { status: 403 }
      );
    }
  }

  let body: {
    competitorId?: string;
    sourceId?: string;
    runControlLoop?: boolean;
    autoRefreshBattlecards?: boolean;
  } = {};

  try {
    const text = await req.text();
    if (text.trim()) body = JSON.parse(text) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    // Optionally run full 5-step V3 Control-Plane loop (`sl.observe_source` -> ... -> `sl.record_experiment_outcome`)
    if (body.runControlLoop && (body.competitorId || body.sourceId)) {
      const loopRes = await runCompetitiveIntelligenceControlLoop(principal, {
        objective: `Execute full V3 competitive monitoring & battlecard loop (${body.sourceId || body.competitorId})`,
        competitorId: body.competitorId,
        sourceId: body.sourceId,
        approvalRequired: true,
        includeOutcomeStep: true,
      });
      const workspace = await listCompetitorsWorkspace(principal);
      return NextResponse.json({
        mode: "control_plane_loop",
        run: loopRes.run,
        deduplicated: loopRes.deduplicated,
        ...workspace,
      });
    }

    const poll = await pollCompetitorSources(principal, {
      competitorId: body.competitorId,
      sourceId: body.sourceId,
    });

    const updatedBattlecardIds: string[] = [];
    if (body.autoRefreshBattlecards !== false && poll.timelineEventsCreated.length > 0) {
      const impactedCompIds = [
        ...new Set(poll.timelineEventsCreated.map((e) => e.competitorId)),
      ];
      for (const compId of impactedCompIds) {
        try {
          const bc = await generateOrUpdateBattlecard(principal, compId);
          updatedBattlecardIds.push(bc.id);
        } catch {
          // Non-fatal; individual poll results already persisted
        }
      }
    }

    const workspace = await listCompetitorsWorkspace(principal);
    return NextResponse.json({
      mode: "direct_layered_poll",
      ...poll,
      updatedBattlecardIds,
      ...workspace,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to poll competitor sources." },
      { status: 400 }
    );
  }
}
