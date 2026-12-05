import { NextRequest, NextResponse } from 'next/server';
import { APP_PLATFORM_CONFIG } from '@/lib/platform/appConfig';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import {
  buildMonthlyImpactReportMarkdown,
  listOutcomesForOrg,
  recordOutcomeAndFeedback,
} from '@/lib/platform/outcomes';
import type { MetricBasis } from '@/lib/platform/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  const { outcomes, summary } = await listOutcomesForOrg(principal);
  const wantReport = req.nextUrl.searchParams.get('format') === 'markdown';
  if (wantReport) {
    const markdown = buildMonthlyImpactReportMarkdown(
      principal.orgName,
      APP_PLATFORM_CONFIG.appName,
      outcomes,
      summary
    );
    return new NextResponse(markdown, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="${APP_PLATFORM_CONFIG.appSlug}-monthly-impact.md"`,
      },
    });
  }
  return NextResponse.json({ outcomes, summary });
}

export async function POST(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  if (principal.authenticated) {
    try {
      assertRole(principal, 'analyst');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }
  let body: {
    runId?: string;
    entityId?: string;
    category?: string;
    metricBasis?: MetricBasis;
    recommendationAccepted?: boolean;
    reworkRequired?: boolean;
    baselineMinutes?: number | string;
    actualMinutes?: number | string;
    expectedOutcome?: string;
    actualOutcome?: string;
    userCorrection?: string;
    suggestedImprovement?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parseOptMinutes = (v: number | string | undefined): number | undefined => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  try {
    const outcome = await recordOutcomeAndFeedback(principal, {
      runId: body.runId,
      entityId: body.entityId,
      category: body.category || 'workflow-outcome',
      metricBasis: body.metricBasis || 'user_reported',
      recommendationAccepted: body.recommendationAccepted,
      reworkRequired: body.reworkRequired,
      baselineMinutes: parseOptMinutes(body.baselineMinutes),
      actualMinutes: parseOptMinutes(body.actualMinutes),
      expectedOutcome: body.expectedOutcome?.trim() || 'Workflow outcome logged',
      actualOutcome: body.actualOutcome?.trim() || body.expectedOutcome?.trim() || 'Observed outcome recorded',
      userCorrection: body.userCorrection,
      suggestedImprovement: body.suggestedImprovement,
    });
    const { summary } = await listOutcomesForOrg(principal);
    return NextResponse.json({ outcome, summary }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to log outcome.' },
      { status: 400 }
    );
  }
}
