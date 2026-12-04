import { NextRequest, NextResponse } from "next/server";
import { assertRole, resolvePrincipal } from "@/lib/platform/auth";
import { verifySameOriginRequest } from "@/lib/platform/crypto";
import {
  addCompetitor,
  addCompetitorSource,
  listCompetitorsWorkspace,
  removeCompetitorOrSource,
  saveCompanyProfile,
} from "@/lib/agent/competitiveIntel";
import type { MonitoredSourceType } from "@/lib/agent/layeredFetch";
import type { CompanyStage, PriorityKPI } from "@/lib/agent/types";
import "@/lib/agent/v3Handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const workspace = await listCompetitorsWorkspace(principal);
  return NextResponse.json({
    orgId: principal.orgId,
    orgName: principal.orgName,
    authenticated: principal.authenticated,
    role: principal.role,
    ...workspace,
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
    action?: "save_company" | "add_competitor" | "add_source" | "remove_competitor" | "remove_source";
    // Company fields
    companyName?: string;
    domain?: string;
    stage?: CompanyStage;
    priority?: PriorityKPI;
    runwayMonths?: number;
    teamSize?: number;
    primaryKpi?: string;
    targetSegment?: string;
    productPositioning?: string;
    debateFocusNote?: string;
    pricingSummary?: string;
    capabilities?: string[];
    // Competitor fields
    name?: string;
    tier?: "direct" | "adjacent" | "emerging";
    notes?: string;
    sources?: Array<{
      sourceType: MonitoredSourceType;
      url: string;
      label?: string;
      cadenceMinutes?: number;
    }>;
    // Source fields
    competitorId?: string;
    sourceId?: string;
    sourceType?: MonitoredSourceType;
    url?: string;
    label?: string;
    cadenceMinutes?: number;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    switch (body.action) {
      case "save_company": {
        const savedProfile = await saveCompanyProfile(principal, {
          companyName: body.companyName || "",
          domain: body.domain,
          stage: body.stage,
          priority: body.priority,
          runwayMonths: body.runwayMonths,
          teamSize: body.teamSize,
          primaryKpi: body.primaryKpi,
          targetSegment: body.targetSegment,
          productPositioning: body.productPositioning,
          debateFocusNote: body.debateFocusNote,
          pricingSummary: body.pricingSummary,
          capabilities: body.capabilities,
        });
        const workspace = await listCompetitorsWorkspace(principal);
        return NextResponse.json({ ...workspace, companyProfile: savedProfile }, { status: 200 });
      }

      case "add_competitor": {
        const competitor = await addCompetitor(principal, {
          name: body.name || "",
          domain: body.domain,
          tier: body.tier,
          notes: body.notes,
          sources: body.sources,
        });
        const workspace = await listCompetitorsWorkspace(principal);
        return NextResponse.json({ competitor, ...workspace }, { status: 201 });
      }

      case "add_source": {
        if (!body.competitorId || !body.url) {
          return NextResponse.json(
            { error: "competitorId and url are required." },
            { status: 400 }
          );
        }
        const added = await addCompetitorSource(principal, body.competitorId, {
          sourceType: body.sourceType || "website",
          url: body.url,
          label: body.label,
          cadenceMinutes: body.cadenceMinutes,
        });
        const workspace = await listCompetitorsWorkspace(principal);
        return NextResponse.json({ ...added, ...workspace }, { status: 201 });
      }

      case "remove_competitor":
      case "remove_source": {
        if (!body.competitorId) {
          return NextResponse.json({ error: "competitorId is required." }, { status: 400 });
        }
        const removed = await removeCompetitorOrSource(principal, {
          competitorId: body.competitorId,
          sourceId: body.action === "remove_source" ? body.sourceId : undefined,
        });
        const workspace = await listCompetitorsWorkspace(principal);
        return NextResponse.json({ ...removed, ...workspace }, { status: 200 });
      }

      default:
        return NextResponse.json(
          { error: "Unsupported action. Use save_company, add_competitor, add_source, remove_competitor, or remove_source." },
          { status: 400 }
        );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Competitor workspace mutation failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
