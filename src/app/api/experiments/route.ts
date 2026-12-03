import { NextRequest, NextResponse } from "next/server";
import { resolvePrincipal } from "@/lib/platform/auth";
import { listOutcomesForOrg } from "@/lib/platform/outcomes";
import type { MetricBasis } from "@/lib/platform/types";
import {
  createDecisionJournalEntry,
  createStrategicExperiment,
  listStrategyOpsForOrg,
  updateDecisionJournalStatus,
  updateStrategicExperiment,
  type CausalDesignType,
  type DecisionJournalEntry,
  type ExperimentStatus,
  type OutcomeVerdict,
} from "@/lib/agent/experiments";
import "@/lib/agent/v3Handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const data = await listStrategyOpsForOrg(principal);
  return NextResponse.json({
    orgId: principal.orgId,
    orgName: principal.orgName,
    role: principal.role,
    ...data,
  });
}

export async function POST(req: NextRequest) {
  const principal = await resolvePrincipal(req);

  let body: {
    kind?: "experiment" | "decision";
    // Experiment fields
    title?: string;
    hypothesis?: string;
    rivalMoveRef?: string;
    competitor?: string;
    owner?: string;
    status?: ExperimentStatus;
    targetMetric?: string;
    baselineValue?: string;
    metricBasis?: MetricBasis;
    causalDesign?: CausalDesignType;
    confounders?: string[];
    causalConfidenceNote?: string;
    baselineMinutes?: number;
    actualMinutes?: number;
    // Decision Journal fields
    decision?: string;
    rationale?: string;
    alternativesConsidered?: string[];
    evidenceIds?: string[];
    experimentId?: string;
    reviewDate?: string;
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
    if (body.kind === "decision") {
      const entry = await createDecisionJournalEntry(principal, {
        title: body.title || "",
        competitor: body.competitor,
        decision: body.decision || "",
        rationale: body.rationale || "",
        alternativesConsidered: body.alternativesConsidered,
        evidenceIds: body.evidenceIds,
        experimentId: body.experimentId,
        owner: body.owner,
        reviewDate: body.reviewDate,
      });
      return NextResponse.json({ orgId: principal.orgId, decision: entry }, { status: 201 });
    }

    const experiment = await createStrategicExperiment(principal, {
      title: body.title || "",
      hypothesis: body.hypothesis || "",
      rivalMoveRef: body.rivalMoveRef || "",
      competitor: body.competitor,
      owner: body.owner,
      status: body.status,
      targetMetric: body.targetMetric || "",
      baselineValue: body.baselineValue || "",
      metricBasis: body.metricBasis,
      causalDesign: body.causalDesign,
      confounders: body.confounders,
      causalConfidenceNote: body.causalConfidenceNote,
      baselineMinutes: body.baselineMinutes,
      actualMinutes: body.actualMinutes,
    });

    return NextResponse.json(
      { orgId: principal.orgId, experiment },
      { status: 201 }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to create strategy record.";
    return NextResponse.json(
      { error: msg },
      { status: msg.startsWith("FORBIDDEN") ? 403 : 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const principal = await resolvePrincipal(req);

  let body: {
    kind?: "experiment" | "decision";
    id?: string;
    status?: ExperimentStatus | DecisionJournalEntry["status"];
    owner?: string;
    targetMetric?: string;
    baselineValue?: string;
    actualValue?: string;
    outcomeVerdict?: OutcomeVerdict;
    lessonsLearned?: string;
    metricBasis?: MetricBasis;
    baselineMinutes?: number;
    actualMinutes?: number;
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
    if (body.kind === "decision") {
      if (!body.id || !body.status) {
        return NextResponse.json(
          { error: "Decision id and status are required." },
          { status: 400 }
        );
      }
      const updated = await updateDecisionJournalStatus(
        principal,
        body.id,
        body.status as DecisionJournalEntry["status"]
      );
      return NextResponse.json({ orgId: principal.orgId, decision: updated });
    }

    const { experiment, outcomeRecord } = await updateStrategicExperiment(principal, {
      id: body.id || "",
      status: body.status as ExperimentStatus | undefined,
      owner: body.owner,
      targetMetric: body.targetMetric,
      baselineValue: body.baselineValue,
      actualValue: body.actualValue,
      outcomeVerdict: body.outcomeVerdict,
      lessonsLearned: body.lessonsLearned,
      metricBasis: body.metricBasis,
      baselineMinutes: body.baselineMinutes,
      actualMinutes: body.actualMinutes,
    });

    const { summary: outcomeSummary } = await listOutcomesForOrg(principal);
    return NextResponse.json({
      orgId: principal.orgId,
      experiment,
      outcomeRecord: outcomeRecord ?? null,
      outcomeSummary,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to update strategy record.";
    const status = msg.startsWith("FORBIDDEN")
      ? 403
      : msg.includes("not found")
        ? 404
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
