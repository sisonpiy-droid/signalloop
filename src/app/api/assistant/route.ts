import { NextRequest, NextResponse } from 'next/server';
import { runWorkspaceAssistant } from '@/lib/platform/assistant';
import { resolvePrincipal } from '@/lib/platform/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const principal = await resolvePrincipal(req);
  let body: {
    query?: string;
    activeEntityId?: string;
    activeEntityName?: string;
    activeView?: string;
    contextSummary?: string;
    launchWorkflowIfRequested?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.query?.trim()) {
    return NextResponse.json(
      { error: 'Please enter a question or workflow instruction for the assistant.' },
      { status: 400 }
    );
  }

  try {
    const response = await runWorkspaceAssistant(principal, {
      query: body.query || '',
      activeEntityId: body.activeEntityId,
      activeEntityName: body.activeEntityName,
      activeView: body.activeView,
      contextSummary: body.contextSummary,
      launchWorkflowIfRequested: body.launchWorkflowIfRequested,
    });
    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Assistant query failed.' },
      { status: 400 }
    );
  }
}
