import { NextRequest, NextResponse } from "next/server";
import { assertRole, resolvePrincipal } from "@/lib/platform/auth";
import { verifySameOriginRequest } from "@/lib/platform/crypto";
import {
  generateOrUpdateBattlecard,
  generateWeeklyIntelligenceDigest,
  listBattlecards,
  listCompetitorsWorkspace,
  recordBattlecardAdoption,
} from "@/lib/agent/competitiveIntel";
import "@/lib/agent/v3Handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const [battlecards, workspace, weeklyDigest] = await Promise.all([
    listBattlecards(principal),
    listCompetitorsWorkspace(principal),
    generateWeeklyIntelligenceDigest(principal, { disableLiveLlm: true }),
  ]);

  return NextResponse.json({
    orgId: principal.orgId,
    authenticated: principal.authenticated,
    battlecards,
    pricingMatrix: workspace.pricingMatrix,
    featureMatrix: workspace.featureMatrix,
    weeklyDigest,
  });
}

export async function POST(req: NextRequest) {
  const originCheck = verifySameOriginRequest(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const principal = await resolvePrincipal(req);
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

  let body: {
    action?: "generate" | "generate_all" | "weekly_digest" | "record_adoption";
    competitorId?: string;
    competitorName?: string;
    battlecardId?: string;
    dealContext?: string;
    minutesSaved?: number;
    helpful?: boolean;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    if (body.action === "weekly_digest") {
      const weeklyDigest = await generateWeeklyIntelligenceDigest(principal);
      return NextResponse.json({ weeklyDigest });
    }

    if (body.action === "record_adoption") {
      if (!body.battlecardId) {
        return NextResponse.json({ error: "battlecardId is required." }, { status: 400 });
      }
      const adopted = await recordBattlecardAdoption(principal, body.battlecardId, {
        dealContext: body.dealContext,
        minutesSaved: body.minutesSaved,
        helpful: body.helpful,
      });
      const battlecards = await listBattlecards(principal);
      return NextResponse.json({ ...adopted, battlecards });
    }

    if (body.action === "generate_all") {
      const workspace = await listCompetitorsWorkspace(principal);
      const generated = [];
      for (const comp of workspace.competitors) {
        generated.push(await generateOrUpdateBattlecard(principal, comp.id));
      }
      const weeklyDigest = await generateWeeklyIntelligenceDigest(principal);
      return NextResponse.json({
        generatedCount: generated.length,
        battlecards: generated,
        pricingMatrix: workspace.pricingMatrix,
        featureMatrix: workspace.featureMatrix,
        weeklyDigest,
      });
    }

    const target = body.competitorId || body.competitorName || "";
    if (!target.trim()) {
      return NextResponse.json(
        { error: "competitorId or competitorName is required." },
        { status: 400 }
      );
    }

    const battlecard = await generateOrUpdateBattlecard(principal, target);
    const battlecards = await listBattlecards(principal);
    return NextResponse.json({ battlecard, battlecards }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Battlecard operation failed." },
      { status: 400 }
    );
  }
}
