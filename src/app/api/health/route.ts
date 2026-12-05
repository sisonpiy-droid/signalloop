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
  GEMINI_DIRECT_MODELS,
  getGeminiDirectKeyCount,
  isGeminiDirectConfigured,
} from "@/lib/platform/geminiDirect";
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
  const geminiDirectConfigured = isGeminiDirectConfigured();
  const geminiDirectKeySlots = getGeminiDirectKeyCount();
  const openRouterConfigured = isOpenRouterConfigured();
  const exaConfigured = Boolean(process.env.EXA_API_KEY?.trim());
  const firecrawlConfigured = Boolean(process.env.FIRECRAWL_API_KEY?.trim());
  const aiProviderActive = geminiDirectConfigured
    ? "google-ai-studio-direct"
    : openRouterConfigured
      ? "openrouter-google"
      : "deterministic-local";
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
      defaultMode: geminiDirectConfigured
        ? "gemini-direct"
        : openRouterConfigured
          ? "openrouter-google"
          : "hybrid-deterministic",
      aiProviderActive,
      localEngine: "Local Quantitative Engine (V3)",
      storageMode: getStorageMode(),
      schemaVersion: state.schemaVersion,
      databaseStatus,
      authSecretConfigured: isAuthSecretConfigured(),
      encryptionKeyConfigured: isEncryptionKeyConfigured(),
      geminiDirectConfigured,
      geminiDirectKeySlots,
      openRouterConfigured,
      exaConfigured,
      firecrawlConfigured,
      llmPolicy: {
        primaryProvider: "google-ai-studio-direct",
        secondaryGateway: "openrouter",
        gateway: geminiDirectConfigured ? "google-ai-studio-direct" : "openrouter",
        allowedModelPrefix: "google/",
        directModels: GEMINI_DIRECT_MODELS,
        defaultModel: geminiDirectConfigured
          ? GEMINI_DIRECT_MODELS.default
          : VERIFIED_GOOGLE_MODELS.default,
        reasoningModel: geminiDirectConfigured
          ? GEMINI_DIRECT_MODELS.reasoning
          : VERIFIED_GOOGLE_MODELS.reasoning,
        providerRouting: GOOGLE_PROVIDER_ROUTING,
      },
      registeredV3Handlers: SIGNALLOOP_V3_HANDLER_KEYS.filter((k) =>
        registeredHandlers.includes(k)
      ),
      browserRenderAdapter: {
        firecrawlConfigured,
        browserlessConfigured: Boolean(process.env.BROWSERLESS_URL?.trim()),
        playwrightEnabled: process.env.SIGNALLOOP_ENABLE_PLAYWRIGHT === "1",
        ethicalPolicy: "no_captcha_paywall_or_auth_bypass",
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
