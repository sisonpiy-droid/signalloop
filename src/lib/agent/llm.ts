import {
  GEMINI_DIRECT_MODELS,
  callGeminiDirect,
  getGeminiDirectApiKeys,
  isGeminiDirectConfigured,
  normalizeGeminiDirectModelId,
} from "../platform/geminiDirect";
import {
  VERIFIED_GOOGLE_MODELS,
  callGoogleViaOpenRouter,
  getOpenRouterApiKey,
  normalizeGoogleModelId,
} from "../platform/openrouter";
import type {
  CompanyConstraints,
  CompoundPattern,
  CustomPromptDirectives,
  DebateArgument,
  JudgeVerdict,
  LLMConfig,
  ScoredSignal,
} from "./types";
import type { DeterministicDebateOutput } from "./debate";
import { simulate90DayScenarios } from "./simulator";
import { buildFullDebatePrompt } from "./prompts";

export interface LLMDebateAttempt {
  usedLive: boolean;
  providerUsed: string;
  fallbackReason?: string;
  debate?: DeterministicDebateOutput;
}

export const LOCAL_ENGINE_LABEL = "Local Quantitative Engine (V3)";

interface ResolvedProvider {
  provider: "gemini_direct" | "openrouter";
  apiKey: string;
  model: string;
  secondaryOpenRouterKey?: string;
}

export function resolveLLMProvider(llmConfig?: LLMConfig): ResolvedProvider | null {
  if (llmConfig?.provider === "local") {
    return null;
  }
  if (llmConfig?.provider === "openai" || llmConfig?.provider === "anthropic") {
    return null;
  }

  const explicitKey = llmConfig?.apiKey?.trim() || "";
  const isExplicitOpenRouter = explicitKey.startsWith("sk-or-");
  const directKeys = getGeminiDirectApiKeys(isExplicitOpenRouter ? undefined : explicitKey);
  const openRouterKey = getOpenRouterApiKey(isExplicitOpenRouter ? explicitKey : undefined);

  // Primary: Google AI Studio Direct (multi-key failover)
  if (directKeys.length > 0 && !isExplicitOpenRouter) {
    let model: string = GEMINI_DIRECT_MODELS.reasoning;
    try {
      model = normalizeGeminiDirectModelId(llmConfig?.model, "reasoning");
    } catch {
      model = GEMINI_DIRECT_MODELS.default;
    }
    return {
      provider: "gemini_direct",
      apiKey: directKeys[0],
      model,
      secondaryOpenRouterKey: openRouterKey || undefined,
    };
  }

  // Secondary: OpenRouter Google-Only
  if (openRouterKey) {
    let model: string = VERIFIED_GOOGLE_MODELS.reasoning;
    try {
      model = normalizeGoogleModelId(llmConfig?.model, "reasoning");
    } catch {
      model = VERIFIED_GOOGLE_MODELS.default;
    }
    return {
      provider: "openrouter",
      apiKey: openRouterKey,
      model,
    };
  }

  return null;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function mergeWithBaseline(
  parsed: Record<string, unknown>,
  baseline: DeterministicDebateOutput,
  materialSignals: ScoredSignal[],
  headlinePattern: CompoundPattern,
  constraints: CompanyConstraints
): DeterministicDebateOutput | null {
  const r1 = parsed.round1 as Record<string, Record<string, unknown>> | undefined;
  const r2 = parsed.round2 as Record<string, Record<string, unknown>> | undefined;
  const v = parsed.verdict as Record<string, unknown> | undefined;

  if (
    !r1?.offense?.thesis ||
    !r1?.defense?.thesis ||
    !r2?.offense?.thesis ||
    !r2?.defense?.thesis ||
    !v?.synthesis
  ) {
    return null;
  }

  const normalizeArg = (
    raw: Record<string, unknown> | undefined,
    fallback: DebateArgument
  ): DebateArgument => {
    if (!raw) return fallback;
    const rawMoves = Array.isArray(raw.moves) ? raw.moves : [];
    const moves = rawMoves
      .filter(
        (m): m is { title: string; impact: string; metric: string } =>
          Boolean(m && typeof m === "object" && "title" in m && "impact" in m && "metric" in m)
      )
      .slice(0, 3);

    return {
      agent: fallback.agent,
      agentLabel: fallback.agentLabel,
      round: fallback.round,
      headline:
        typeof raw.headline === "string" && raw.headline.trim()
          ? raw.headline.trim()
          : fallback.headline,
      thesis:
        typeof raw.thesis === "string" && raw.thesis.trim()
          ? raw.thesis.trim()
          : fallback.thesis,
      moves: moves.length > 0 ? moves : fallback.moves,
      targetObjection:
        typeof raw.targetObjection === "string" && raw.targetObjection.trim()
          ? raw.targetObjection.trim()
          : fallback.targetObjection,
      challengesAgents: fallback.challengesAgents,
      quantifiedTradeoff:
        typeof raw.quantifiedTradeoff === "string" && raw.quantifiedTradeoff.trim()
          ? raw.quantifiedTradeoff.trim()
          : fallback.quantifiedTradeoff,
      confidence:
        typeof raw.confidence === "number" && Number.isFinite(raw.confidence)
          ? Math.max(40, Math.min(98, Math.round(raw.confidence)))
          : fallback.confidence,
    };
  };

  const validStances = new Set([
    "Targeted Offense",
    "Balanced Counter-Play",
    "Disciplined Defense",
  ]);
  const stance =
    typeof v.stance === "string" && validStances.has(v.stance)
      ? (v.stance as JudgeVerdict["stance"])
      : baseline.verdict.stance;

  const wp = v.winningPoints as
    | { offense?: unknown; defense?: unknown; fieldReality?: unknown }
    | undefined;

  const scenarios = simulate90DayScenarios({
    materialSignals,
    headlinePattern,
    constraints,
    recommendedStance: stance,
  });

  const mergedVerdict: JudgeVerdict = {
    ...baseline.verdict,
    stance,
    headline:
      typeof v.headline === "string" && v.headline.trim()
        ? v.headline.trim()
        : baseline.verdict.headline,
    synthesis:
      typeof v.synthesis === "string" && v.synthesis.trim()
        ? v.synthesis.trim()
        : baseline.verdict.synthesis,
    confidenceScore:
      typeof v.confidenceScore === "number" && Number.isFinite(v.confidenceScore)
        ? Math.max(50, Math.min(98, Math.round(v.confidenceScore)))
        : baseline.verdict.confidenceScore,
    converged:
      typeof v.converged === "boolean" ? v.converged : baseline.verdict.converged,
    winningPoints: {
      offense:
        Array.isArray(wp?.offense) &&
        wp.offense.every((x) => typeof x === "string") &&
        wp.offense.length > 0
          ? (wp.offense as string[]).slice(0, 3)
          : baseline.verdict.winningPoints.offense,
      defense:
        Array.isArray(wp?.defense) &&
        wp.defense.every((x) => typeof x === "string") &&
        wp.defense.length > 0
          ? (wp.defense as string[]).slice(0, 3)
          : baseline.verdict.winningPoints.defense,
      fieldReality:
        Array.isArray(wp?.fieldReality) &&
        wp.fieldReality.every((x) => typeof x === "string") &&
        wp.fieldReality.length > 0
          ? (wp.fieldReality as string[]).slice(0, 3)
          : baseline.verdict.winningPoints.fieldReality,
    },
    recommendedWindowDays:
      typeof v.recommendedWindowDays === "number" && Number.isFinite(v.recommendedWindowDays)
        ? Math.max(7, Math.min(45, Math.round(v.recommendedWindowDays)))
        : baseline.verdict.recommendedWindowDays,
    scenarios,
  };

  return {
    round1: {
      offense: normalizeArg(r1.offense, baseline.round1.offense),
      defense: normalizeArg(r1.defense, baseline.round1.defense),
      fieldReality: normalizeArg(r1.fieldReality, baseline.round1.fieldReality),
    },
    round2: {
      offense: normalizeArg(r2.offense, baseline.round2.offense),
      defense: normalizeArg(r2.defense, baseline.round2.defense),
      fieldReality: normalizeArg(r2.fieldReality, baseline.round2.fieldReality),
    },
    verdict: mergedVerdict,
  };
}

function mapHttpError(status: number, provider: string): string {
  if (status === 401 || status === 403) {
    return `${provider} rejected API credentials (HTTP ${status}); routed to Local Quantitative Engine.`;
  }
  if (status === 429) {
    return `${provider} rate limit reached (HTTP 429); routed to Local Quantitative Engine.`;
  }
  return `${provider} endpoint returned HTTP ${status}; routed to Local Quantitative Engine.`;
}

export async function testModelConnectivity(llmConfig?: LLMConfig): Promise<{
  ok: boolean;
  provider: string;
  model: string;
  latencyMs: number;
  message: string;
}> {
  const startedAt = performance.now();
  const providerChoice = llmConfig?.provider ?? "local";

  if (providerChoice === "local") {
    return {
      ok: true,
      provider: "local",
      model: LOCAL_ENGINE_LABEL,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      message: "Local Quantitative Engine online — zero external latency, deterministic 7-node execution ready.",
    };
  }

  if (providerChoice === "openai" || providerChoice === "anthropic") {
    return {
      ok: false,
      provider: providerChoice,
      model: llmConfig?.model || VERIFIED_GOOGLE_MODELS.default,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      message: 'POLICY_BLOCKED: Only Google models ("google/...") via OpenRouter are permitted.',
    };
  }

  const resolved = resolveLLMProvider(llmConfig);
  if (!resolved) {
    return {
      ok: false,
      provider: providerChoice,
      model: llmConfig?.model || GEMINI_DIRECT_MODELS.default,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      message:
        "Neither GEMINI_API_KEY (Google AI Studio) nor OPENROUTER_API_KEY is configured. Add a key or use Local Quantitative Engine.",
    };
  }

  if (resolved.provider === "gemini_direct") {
    const directProbe = await callGeminiDirect({
      apiKey: llmConfig?.apiKey?.trim() || undefined,
      model: resolved.model,
      tier: "default",
      userPrompt: "Respond with OK.",
      maxTokens: 16,
      temperature: 0,
      timeoutMs: 8000,
    });

    if (directProbe.ok) {
      return {
        ok: true,
        provider: "google-ai-studio-direct",
        model: directProbe.modelUsed,
        latencyMs: directProbe.latencyMs,
        message: `Connected to Google AI Studio Direct (${directProbe.modelUsed}) in ${directProbe.latencyMs}ms.`,
      };
    }

    if (!resolved.secondaryOpenRouterKey) {
      return {
        ok: false,
        provider: "google-ai-studio-direct",
        model: resolved.model,
        latencyMs: directProbe.latencyMs,
        message: directProbe.error || "Google AI Studio connectivity check failed.",
      };
    }
  }

  const orKey =
    resolved.provider === "openrouter"
      ? resolved.apiKey
      : resolved.secondaryOpenRouterKey;
  const orModel = (() => {
    try {
      return normalizeGoogleModelId(llmConfig?.model, "default");
    } catch {
      return VERIFIED_GOOGLE_MODELS.default;
    }
  })();

  const probe = await callGoogleViaOpenRouter({
    apiKey: orKey,
    model: orModel,
    userPrompt: "Respond with OK.",
    maxTokens: 12,
    temperature: 0,
    timeoutMs: 8000,
  });

  if (!probe.ok) {
    return {
      ok: false,
      provider: "openrouter",
      model: orModel,
      latencyMs: probe.latencyMs,
      message: probe.error || "OpenRouter Google check failed.",
    };
  }

  return {
    ok: true,
    provider: "openrouter",
    model: probe.modelUsed,
    latencyMs: probe.latencyMs,
    message: `Connected to Google via OpenRouter (${probe.modelUsed}) in ${probe.latencyMs}ms.`,
  };
}

export async function attemptLiveLLMDebate(
  materialSignals: ScoredSignal[],
  filteredNoiseCount: number,
  constraints: CompanyConstraints,
  headlinePattern: CompoundPattern,
  baseline: DeterministicDebateOutput,
  llmConfig?: LLMConfig,
  customDirectives?: CustomPromptDirectives
): Promise<LLMDebateAttempt> {
  const resolved = resolveLLMProvider(llmConfig);
  if (!resolved) {
    return {
      usedLive: false,
      providerUsed: LOCAL_ENGINE_LABEL,
    };
  }

  const prompt = buildFullDebatePrompt(
    materialSignals,
    filteredNoiseCount,
    constraints,
    headlinePattern,
    customDirectives
  );
  const sysPrompt =
    "You are SignalLoop's quantitative 3-agent strategic war-gaming synthesizer. Return strictly valid JSON with no markdown fences.";

  let lastError: string | undefined;

  // Primary: Google AI Studio Direct (multi-key failover)
  if (resolved.provider === "gemini_direct" || isGeminiDirectConfigured()) {
    const directCall = await callGeminiDirect({
      apiKey:
        llmConfig?.apiKey?.trim() && !llmConfig.apiKey.trim().startsWith("sk-or-")
          ? llmConfig.apiKey.trim()
          : undefined,
      model: resolved.provider === "gemini_direct" ? resolved.model : GEMINI_DIRECT_MODELS.reasoning,
      tier: "reasoning",
      systemPrompt: sysPrompt,
      userPrompt: prompt,
      temperature: 0.3,
      maxTokens: 2400,
      jsonMode: true,
      timeoutMs: 16_000,
    });

    if (directCall.ok && directCall.text) {
      const parsed = extractJsonObject(directCall.text);
      if (parsed) {
        const merged = mergeWithBaseline(
          parsed,
          baseline,
          materialSignals,
          headlinePattern,
          constraints
        );
        if (merged) {
          return {
            usedLive: true,
            providerUsed: `Google AI Studio (${directCall.modelUsed})`,
            debate: merged,
          };
        }
        lastError = "Google AI Studio debate missed required round fields; falling back.";
      } else {
        lastError = "Google AI Studio response failed JSON schema validation; falling back.";
      }
    } else {
      lastError =
        directCall.error ||
        mapHttpError(directCall.httpStatus ?? 503, "Google AI Studio");
    }
  }

  // Secondary: OpenRouter Google-Only
  const orKey =
    resolved.provider === "openrouter"
      ? resolved.apiKey
      : resolved.secondaryOpenRouterKey || getOpenRouterApiKey();
  if (orKey) {
    const orModel = (() => {
      try {
        return normalizeGoogleModelId(llmConfig?.model, "reasoning");
      } catch {
        return VERIFIED_GOOGLE_MODELS.reasoning;
      }
    })();

    const call = await callGoogleViaOpenRouter({
      apiKey: orKey,
      model: orModel,
      tier: "reasoning",
      systemPrompt: sysPrompt,
      userPrompt: prompt,
      temperature: 0.3,
      maxTokens: 2400,
      jsonMode: true,
      timeoutMs: 16_000,
    });

    if (call.ok && call.text) {
      const parsed = extractJsonObject(call.text);
      if (parsed) {
        const merged = mergeWithBaseline(
          parsed,
          baseline,
          materialSignals,
          headlinePattern,
          constraints
        );
        if (merged) {
          return {
            usedLive: true,
            providerUsed: `OpenRouter Google (${call.modelUsed})`,
            debate: merged,
          };
        }
        lastError =
          "Live OpenRouter Google debate missed required round fields; routed to Local Quantitative Engine.";
      } else {
        lastError =
          "Live OpenRouter Google response failed JSON schema validation; routed to Local Quantitative Engine.";
      }
    } else {
      lastError =
        call.error || mapHttpError(call.httpStatus ?? 503, "OpenRouter Google");
    }
  }

  return {
    usedLive: false,
    providerUsed: LOCAL_ENGINE_LABEL,
    fallbackReason:
      lastError || "Live Google AI providers unavailable; routed to Local Quantitative Engine.",
  };
}
