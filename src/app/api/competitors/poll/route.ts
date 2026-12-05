import { NextRequest, NextResponse } from "next/server";
import { assertRole, resolvePrincipal } from "@/lib/platform/auth";
import { isAuthorizedSchedulerRequest, verifySameOriginRequest } from "@/lib/platform/crypto";
import {
  generateOrUpdateBattlecard,
  listCompetitorsWorkspace,
  pollCompetitorSources,
  runLiveExaCompetitorIntel,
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
    action?: "poll" | "live_exa_intel" | "poll_and_exa";
    competitorId?: string;
    sourceId?: string;
    query?: string;
    includeExa?: boolean;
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
    // Dedicated Exa Neural Search + Gemini 3.5 Flash Battlecard Synthesis action
    if (body.action === "live_exa_intel") {
      const exaIntel = await runLiveExaCompetitorIntel(principal, {
        competitorId: body.competitorId,
        query: body.query,
        autoRefreshBattlecards: body.autoRefreshBattlecards !== false,
      });
      const workspace = await listCompetitorsWorkspace(principal);
      return NextResponse.json({
        mode: "live_exa_intel",
        exaIntel,
        updatedBattlecardIds: exaIntel.updatedBattlecardIds,
        ...workspace,
      });
    }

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

    const wantsExa = body.action === "poll_and_exa" || body.includeExa === true;
    const exaIntel = wantsExa
      ? await runLiveExaCompetitorIntel(principal, {
          competitorId: body.competitorId,
          query: body.query,
          autoRefreshBattlecards: false,
        })
      : undefined;

    const updatedBattlecardIds: string[] = [];
    const impactedCompIds = new Set<string>(
      poll.timelineEventsCreated.map((e) => e.competitorId)
    );
    if (exaIntel) {
      for (const b of exaIntel.bundles) {
        if (b.findings.length > 0) impactedCompIds.add(b.competitorId);
      }
    }

    if (body.autoRefreshBattlecards !== false && impactedCompIds.size > 0) {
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
      mode: wantsExa ? "firecrawl_and_exa_poll" : "direct_layered_poll",
      ...poll,
      exaIntel,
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
