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
  provider: "gemini" | "openai" | "anthropic";
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveLLMProvider(llmConfig?: LLMConfig): ResolvedProvider | null {
  if (llmConfig?.provider === "local") {
    return null;
  }

  const byokKey = llmConfig?.apiKey?.trim();
  const requestedProvider = llmConfig?.provider;

  if (byokKey) {
    const inferredProvider =
      requestedProvider ||
      (byokKey.startsWith("AIza")
        ? "gemini"
        : byokKey.startsWith("sk-ant-")
          ? "anthropic"
          : "openai");

    const defaultModel =
      inferredProvider === "gemini"
        ? "gemini-2.5-flash"
        : inferredProvider === "anthropic"
          ? "claude-3-5-haiku-latest"
          : "gpt-4o-mini";

    return {
      provider: inferredProvider,
      apiKey: byokKey,
      model: llmConfig?.model?.trim() || defaultModel,
      baseUrl: process.env.OPENAI_BASE_URL,
    };
  }

  if (requestedProvider === "anthropic" && process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY,
      model:
        llmConfig?.model?.trim() ||
        process.env.ANTHROPIC_MODEL ||
        "claude-3-5-haiku-latest",
    };
  }

  if (requestedProvider === "openai" && process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      model: llmConfig?.model?.trim() || process.env.OPENAI_MODEL || "gpt-4o-mini",
      baseUrl: process.env.OPENAI_BASE_URL,
    };
  }

  if (process.env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      apiKey: process.env.GEMINI_API_KEY,
      model: llmConfig?.model?.trim() || process.env.GEMINI_MODEL || "gemini-2.5-flash",
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      model: llmConfig?.model?.trim() || process.env.OPENAI_MODEL || "gpt-4o-mini",
      baseUrl: process.env.OPENAI_BASE_URL,
    };
  }

  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY,
      model:
        llmConfig?.model?.trim() ||
        process.env.ANTHROPIC_MODEL ||
        "claude-3-5-haiku-latest",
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

  const resolved = resolveLLMProvider(llmConfig);
  if (!resolved) {
    return {
      ok: false,
      provider: providerChoice,
      model: llmConfig?.model || "default",
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      message: `No API key provided for ${providerChoice}. Add a key or switch to Local Quantitative Engine.`,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    if (resolved.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolved.model
      )}:generateContent?key=${encodeURIComponent(resolved.apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Respond with OK." }] }],
          generationConfig: { maxOutputTokens: 8, temperature: 0 },
        }),
      });
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
      if (!res.ok) {
        return {
          ok: false,
          provider: "gemini",
          model: resolved.model,
          latencyMs,
          message: `Gemini API check failed (HTTP ${res.status}). Verify key and model ID.`,
        };
      }
      return {
        ok: true,
        provider: "gemini",
        model: resolved.model,
        latencyMs,
        message: `Connected to Google Gemini (${resolved.model}) in ${latencyMs}ms.`,
      };
    }

    if (resolved.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": resolved.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: resolved.model,
          max_tokens: 12,
          messages: [{ role: "user", content: "Respond with OK." }],
        }),
      });
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
      if (!res.ok) {
        return {
          ok: false,
          provider: "anthropic",
          model: resolved.model,
          latencyMs,
          message: `Anthropic API check failed (HTTP ${res.status}). Verify key and model ID.`,
        };
      }
      return {
        ok: true,
        provider: "anthropic",
        model: resolved.model,
        latencyMs,
        message: `Connected to Anthropic (${resolved.model}) in ${latencyMs}ms.`,
      };
    }

    const base = (resolved.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resolved.apiKey}`,
      },
      body: JSON.stringify({
        model: resolved.model,
        max_tokens: 8,
        messages: [{ role: "user", content: "Respond with OK." }],
      }),
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    if (!res.ok) {
      return {
        ok: false,
        provider: "openai",
        model: resolved.model,
        latencyMs,
        message: `OpenAI API check failed (HTTP ${res.status}). Verify key and model ID.`,
      };
    }
    return {
      ok: true,
      provider: "openai",
      model: resolved.model,
      latencyMs,
      message: `Connected to OpenAI (${resolved.model}) in ${latencyMs}ms.`,
    };
  } catch {
    return {
      ok: false,
      provider: resolved.provider,
      model: resolved.model,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      message: `Connection to ${resolved.provider} timed out or failed network check.`,
    };
  } finally {
    clearTimeout(timeout);
  }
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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);

  try {
    let rawText = "";

    if (resolved.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        resolved.model
      )}:generateContent?key=${encodeURIComponent(resolved.apiKey)}`;

      const res = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!res.ok) {
        return {
          usedLive: false,
          providerUsed: LOCAL_ENGINE_LABEL,
          fallbackReason: mapHttpError(res.status, "Gemini"),
        };
      }

      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else if (resolved.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": resolved.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: resolved.model,
          max_tokens: 2400,
          temperature: 0.35,
          system:
            "You are SignalLoop V3's quantitative 3-agent strategic war-gaming synthesizer. Return strictly valid JSON with no markdown fences.",
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        return {
          usedLive: false,
          providerUsed: LOCAL_ENGINE_LABEL,
          fallbackReason: mapHttpError(res.status, "Anthropic"),
        };
      }

      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      rawText = data.content?.find((b) => b.type === "text")?.text ?? "";
    } else {
      const base = (resolved.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resolved.apiKey}`,
        },
        body: JSON.stringify({
          model: resolved.model,
          temperature: 0.35,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a concise, quantitative startup strategy 3-agent war-gaming synthesizer. Respond strictly in JSON.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) {
        return {
          usedLive: false,
          providerUsed: LOCAL_ENGINE_LABEL,
          fallbackReason: mapHttpError(res.status, "OpenAI"),
        };
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      rawText = data.choices?.[0]?.message?.content ?? "";
    }

    const parsed = extractJsonObject(rawText);
    if (!parsed) {
      return {
        usedLive: false,
        providerUsed: LOCAL_ENGINE_LABEL,
        fallbackReason: `Live ${resolved.provider} response failed JSON schema validation; routed to Local Quantitative Engine.`,
      };
    }

    const merged = mergeWithBaseline(
      parsed,
      baseline,
      materialSignals,
      headlinePattern,
      constraints
    );
    if (!merged) {
      return {
        usedLive: false,
        providerUsed: LOCAL_ENGINE_LABEL,
        fallbackReason: `Live ${resolved.provider} debate missed required round fields; routed to Local Quantitative Engine.`,
      };
    }

    const providerTitle =
      resolved.provider === "gemini"
        ? "Gemini"
        : resolved.provider === "anthropic"
          ? "Anthropic"
          : "OpenAI";

    return {
      usedLive: true,
      providerUsed: `${providerTitle} (${resolved.model})`,
      debate: merged,
    };
  } catch {
    return {
      usedLive: false,
      providerUsed: LOCAL_ENGINE_LABEL,
      fallbackReason: `Live ${resolved.provider} call timed out or failed network check; routed to Local Quantitative Engine.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
