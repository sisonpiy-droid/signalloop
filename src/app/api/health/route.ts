import { NextResponse } from "next/server";
import { MARKET_PRESETS } from "@/lib/agent/presets";
import {
  registerSignalLoopV3Handlers,
  SIGNALLOOP_V3_HANDLER_KEYS,
} from "@/lib/agent/v3Handlers";
import { isAuthSecretConfigured } from "@/lib/platform/auth";
import { listRegisteredStepHandlers } from "@/lib/platform/controlPlane";
import { isEncryptionKeyConfigured } from "@/lib/platform/crypto";
import {
  GOOGLE_PROVIDER_ROUTING,
  isOpenRouterConfigured,
  VERIFIED_GOOGLE_MODELS,
} from "@/lib/platform/openrouter";
import {
  getDbStatusSummary,
  getStorageMode,
  loadPlatformState,
} from "@/lib/platform/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  registerSignalLoopV3Handlers();
  const state = await loadPlatformState();
  const databaseStatus = getDbStatusSummary();
  const openRouterConfigured = isOpenRouterConfigured();
  const registeredHandlers = listRegisteredStepHandlers();

  return NextResponse.json(
    {
      status: "ok",
      service: "signalloop",
      version: "3.0.0",
      pipelineNodes: 7,
      debateAgents: 3,
      presetsLoaded: MARKET_PRESETS.length,
      strictEmptyWorkspacePolicy: true,
      defaultMode: openRouterConfigured ? "openrouter-google" : "hybrid-deterministic",
      localEngine: "Local Quantitative Engine (V3)",
      storageMode: getStorageMode(),
      schemaVersion: state.schemaVersion,
      databaseStatus,
      authSecretConfigured: isAuthSecretConfigured(),
      encryptionKeyConfigured: isEncryptionKeyConfigured(),
      openRouterConfigured,
      llmPolicy: {
        gateway: "openrouter",
        allowedModelPrefix: "google/",
        defaultModel: VERIFIED_GOOGLE_MODELS.default,
        reasoningModel: VERIFIED_GOOGLE_MODELS.reasoning,
        providerRouting: GOOGLE_PROVIDER_ROUTING,
      },
      registeredV3Handlers: SIGNALLOOP_V3_HANDLER_KEYS.filter((k) =>
        registeredHandlers.includes(k)
      ),
      browserRenderAdapter: {
        browserlessConfigured: Boolean(process.env.BROWSERLESS_URL?.trim()),
        playwrightEnabled: process.env.SIGNALLOOP_ENABLE_PLAYWRIGHT === "1",
        ethicalPolicy: "no_captcha_paywall_or_auth_bypass",
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
