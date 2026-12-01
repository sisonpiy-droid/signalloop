import type {
  CompanyConstraints,
  CompoundPattern,
  DebateArgument,
  JudgeVerdict,
  LLMConfig,
  ScoredSignal,
} from "./types";
import type { DeterministicDebateOutput } from "./debate";
import { simulate90DayScenarios } from "./simulator";

export interface LLMDebateAttempt {
  usedLive: boolean;
  providerUsed: string;
  fallbackReason?: string;
  debate?: DeterministicDebateOutput;
}

const DETERMINISTIC_LABEL = "SignalLoop V2 War-Gaming Engine (Deterministic)";

interface ResolvedProvider {
  provider: "gemini" | "openai";
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveLLMProvider(llmConfig?: LLMConfig): ResolvedProvider | null {
  const byokKey = llmConfig?.apiKey?.trim();
  const requestedProvider = llmConfig?.provider;

  if (byokKey) {
    const provider =
      requestedProvider || (byokKey.startsWith("AIza") ? "gemini" : "openai");
    return {
      provider,
      apiKey: byokKey,
      model:
        llmConfig?.model?.trim() ||
        (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini"),
      baseUrl: process.env.OPENAI_BASE_URL,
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

  return null;
}

function buildDebatePrompt(
  materialSignals: ScoredSignal[],
  filteredNoiseCount: number,
  constraints: CompanyConstraints,
  headlinePattern: CompoundPattern
): string {
  const compactSignals = materialSignals.slice(0, 5).map((s) => ({
    competitor: s.competitor,
    category: s.category,
    field: s.field,
    before: s.before,
    after: s.after,
    deltaSummary: s.deltaSummary,
    materialityScore: s.materialityScore,
    urgency: s.urgency,
    evidenceConfidence: s.evidenceConfidence,
    dominantDriver: s.attribution.dominantDriver,
  }));

  return [
    "You are SignalLoop V2's 3-Agent Strategic War-Gaming Synthesizer.",
    "Run a structured 2-round adversarial debate across 3 distinct agents:",
    "1) offense (Aggressive Growth Agent): counter-positioning, pricing/packaging moves, rapid GTM capture.",
    "2) defense (Margin & Moat Agent): CAC/LTV protection, engineering bandwidth, cannibalization risk, durable moat.",
    "3) fieldReality (Customer Voice / Win-Loss Agent): buyer switching-cost, procurement/security friction, migration risk, and renewal churn reality challenging BOTH offense and defense.",
    "Round 2 MUST explicitly rebut the strongest Round 1 objections with quantified trade-offs.",
    "Then run a Chief-of-Staff Judge evaluation against company constraints.",
    "",
    `Detected Compound Pattern: ${JSON.stringify(headlinePattern)}`,
    `Company Constraints: ${JSON.stringify(constraints)}`,
    `Material Signals (${materialSignals.length} surfaced, ${filteredNoiseCount} noise filtered): ${JSON.stringify(compactSignals)}`,
    "",
    "Return ONLY valid JSON matching this exact shape (no markdown fences):",
    JSON.stringify({
      round1: {
        offense: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 85,
        },
        defense: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 84,
        },
        fieldReality: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 86,
        },
      },
      round2: {
        offense: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 86,
        },
        defense: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 88,
        },
        fieldReality: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 89,
        },
      },
      verdict: {
        stance: "Targeted Offense | Balanced Counter-Play | Disciplined Defense",
        headline: "string",
        synthesis: "string",
        confidenceScore: 86,
        converged: true,
        winningPoints: {
          offense: ["string"],
          defense: ["string"],
          fieldReality: ["string"],
        },
        recommendedWindowDays: 14,
      },
    }),
  ].join("\n");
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
    return `${provider} rejected API key (HTTP ${status}); fell back to Hybrid Deterministic Engine.`;
  }
  if (status === 429) {
    return `${provider} rate limit reached (HTTP 429); fell back to Hybrid Deterministic Engine.`;
  }
  return `${provider} service unavailable (HTTP ${status}); fell back to Hybrid Deterministic Engine.`;
}

export async function attemptLiveLLMDebate(
  materialSignals: ScoredSignal[],
  filteredNoiseCount: number,
  constraints: CompanyConstraints,
  headlinePattern: CompoundPattern,
  baseline: DeterministicDebateOutput,
  llmConfig?: LLMConfig
): Promise<LLMDebateAttempt> {
  const resolved = resolveLLMProvider(llmConfig);
  if (!resolved) {
    return {
      usedLive: false,
      providerUsed: DETERMINISTIC_LABEL,
    };
  }

  const prompt = buildDebatePrompt(
    materialSignals,
    filteredNoiseCount,
    constraints,
    headlinePattern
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
          providerUsed: DETERMINISTIC_LABEL,
          fallbackReason: mapHttpError(res.status, "Gemini"),
        };
      }

      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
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
          providerUsed: DETERMINISTIC_LABEL,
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
        providerUsed: DETERMINISTIC_LABEL,
        fallbackReason: `Live ${resolved.provider} response failed JSON schema validation; fell back to Hybrid Deterministic Engine.`,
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
        providerUsed: DETERMINISTIC_LABEL,
        fallbackReason: `Live ${resolved.provider} debate missed required round fields; fell back to Hybrid Deterministic Engine.`,
      };
    }

    return {
      usedLive: true,
      providerUsed: `${resolved.provider === "gemini" ? "Gemini" : "OpenAI"} (${resolved.model})`,
      debate: merged,
    };
  } catch {
    return {
      usedLive: false,
      providerUsed: DETERMINISTIC_LABEL,
      fallbackReason: `Live ${resolved.provider} call timed out or failed network check; fell back to Hybrid Deterministic Engine.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
