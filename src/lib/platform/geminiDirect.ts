// SignalLoop — Google AI Studio Direct Client with Multi-Key Failover
// Primary LLM provider reading credentials strictly from process.env:
//   - GEMINI_API_KEY
//   - GEMINI_API_KEY_FALLBACK (comma-separated backup keys)
//   - GEMINI_API_KEYS (optional comma-separated list)
// Never hardcodes, logs, or returns any API key.
// Enforces Google-only Gemini models (rejects OpenAI/Anthropic/non-Google identifiers).

export const GEMINI_DIRECT_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';

export const GEMINI_DIRECT_MODELS = {
  fastLite: 'gemini-3.5-flash-lite',
  default: 'gemini-3.5-flash',
  reasoning: 'gemini-3.1-pro-preview',
} as const;

export type GeminiDirectModelId =
  (typeof GEMINI_DIRECT_MODELS)[keyof typeof GEMINI_DIRECT_MODELS];

const BLOCKED_PROVIDER_RE =
  /(?:^|\/)(?:openai|anthropic|gpt-|claude-|o1-|o3-|xai|grok|meta-llama|llama|mistral|deepseek|cohere|qwen)/i;

function splitKeyList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 10);
}

export function getGeminiDirectApiKeys(explicitKey?: string): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  const pushAll = (keys: string[]) => {
    for (const k of keys) {
      if (!seen.has(k)) {
        seen.add(k);
        ordered.push(k);
      }
    }
  };

  if (explicitKey?.trim()) {
    pushAll(splitKeyList(explicitKey));
  }
  pushAll(splitKeyList(process.env.GEMINI_API_KEY));
  pushAll(splitKeyList(process.env.GEMINI_API_KEY_FALLBACK));
  pushAll(splitKeyList(process.env.GEMINI_API_KEYS));

  return ordered;
}

export function isGeminiDirectConfigured(explicitKey?: string): boolean {
  return getGeminiDirectApiKeys(explicitKey).length > 0;
}

export function getGeminiDirectKeyCount(): number {
  return getGeminiDirectApiKeys().length;
}

export function normalizeGeminiDirectModelId(
  requestedModel?: string,
  tier: 'fast' | 'default' | 'reasoning' = 'default'
): GeminiDirectModelId {
  const clean = requestedModel?.trim() || '';
  if (!clean) {
    if (tier === 'fast') return GEMINI_DIRECT_MODELS.fastLite;
    if (tier === 'reasoning') return GEMINI_DIRECT_MODELS.reasoning;
    return GEMINI_DIRECT_MODELS.default;
  }

  if (BLOCKED_PROVIDER_RE.test(clean)) {
    throw new Error(
      `POLICY_BLOCKED: Only Google Gemini models are permitted. Rejected model "${clean}".`
    );
  }

  const bare = clean.replace(/^google\//i, '').toLowerCase();
  if (bare === GEMINI_DIRECT_MODELS.fastLite) return GEMINI_DIRECT_MODELS.fastLite;
  if (bare === GEMINI_DIRECT_MODELS.default) return GEMINI_DIRECT_MODELS.default;
  if (bare === GEMINI_DIRECT_MODELS.reasoning) return GEMINI_DIRECT_MODELS.reasoning;

  if (bare.includes('lite')) return GEMINI_DIRECT_MODELS.fastLite;
  if (bare.includes('pro')) return GEMINI_DIRECT_MODELS.reasoning;
  if (bare.includes('gemini') || bare.includes('flash') || bare.includes('gemma')) {
    return GEMINI_DIRECT_MODELS.default;
  }

  throw new Error(
    `POLICY_BLOCKED: Only Google Gemini models are permitted. Rejected model "${clean}".`
  );
}

export interface GeminiDirectCallParams {
  apiKey?: string;
  model?: string;
  tier?: 'fast' | 'default' | 'reasoning';
  systemPrompt?: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface GeminiDirectCallResult {
  ok: boolean;
  text?: string;
  modelUsed: string;
  providerServed?: 'google-ai-studio-direct';
  keysAttempted: number;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
  httpStatus?: number;
  error?: string;
}

function shouldRotateKey(httpStatus?: number): boolean {
  if (!httpStatus) return true; // network / timeout error
  return httpStatus === 401 || httpStatus === 403 || httpStatus === 429 || httpStatus >= 500;
}

function sanitizeErrorText(msg: string, keys: string[]): string {
  let clean = msg;
  for (const k of keys) {
    if (k.length >= 6) {
      clean = clean.split(k).join('[REDACTED]');
    }
  }
  return clean.slice(0, 240);
}

export async function callGeminiDirect(
  params: GeminiDirectCallParams
): Promise<GeminiDirectCallResult> {
  const started = Date.now();
  let modelUsed: GeminiDirectModelId;
  try {
    modelUsed = normalizeGeminiDirectModelId(params.model, params.tier ?? 'default');
  } catch (err) {
    return {
      ok: false,
      modelUsed: params.model || GEMINI_DIRECT_MODELS.default,
      keysAttempted: 0,
      latencyMs: Math.max(1, Date.now() - started),
      error: err instanceof Error ? err.message : 'Invalid Gemini model identifier.',
    };
  }

  const keys = getGeminiDirectApiKeys(params.apiKey);
  if (keys.length === 0) {
    return {
      ok: false,
      modelUsed,
      keysAttempted: 0,
      latencyMs: Math.max(1, Date.now() - started),
      error: 'GEMINI_API_KEY is not configured in environment.',
    };
  }

  const totalBudgetMs = Math.min(20_000, Math.max(3_000, params.timeoutMs ?? 16_000));
  const deadline = started + totalBudgetMs;

  const bodyPayload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: params.userPrompt }],
      },
    ],
    generationConfig: {
      temperature: params.temperature ?? 0.2,
      maxOutputTokens: params.maxTokens ?? 1024,
      ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (params.systemPrompt?.trim()) {
    bodyPayload.systemInstruction = {
      parts: [{ text: params.systemPrompt.trim() }],
    };
  }

  const endpoint = `${GEMINI_DIRECT_BASE_URL}/${encodeURIComponent(modelUsed)}:generateContent`;
  let lastError = 'Google AI Studio request failed.';
  let lastStatus: number | undefined;
  let keysAttempted = 0;

  for (let i = 0; i < keys.length; i++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < 1_000) {
      lastError = `Google AI Studio timed out after ${totalBudgetMs}ms.`;
      break;
    }

    keysAttempted += 1;
    const key = keys[i];
    const perAttemptMs = i < keys.length - 1 ? Math.min(remainingMs, Math.max(4_000, Math.floor(remainingMs * 0.65))) : remainingMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), perAttemptMs);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (!res.ok) {
        lastStatus = res.status;
        let detail = '';
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          if (errJson.error?.message) {
            detail = ` (${sanitizeErrorText(errJson.error.message, keys)})`;
          }
        } catch {
          // Ignore non-JSON error bodies
        }
        lastError = `Google AI Studio HTTP ${res.status}${detail}`;
        if (shouldRotateKey(res.status) && i < keys.length - 1) {
          continue;
        }
        break;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      if (!text) {
        lastError = 'Google AI Studio returned empty completion text.';
        if (i < keys.length - 1) continue;
        break;
      }

      const usage =
        typeof data.usageMetadata?.promptTokenCount === 'number' &&
        typeof data.usageMetadata?.candidatesTokenCount === 'number'
          ? {
              promptTokens: data.usageMetadata.promptTokenCount,
              completionTokens: data.usageMetadata.candidatesTokenCount,
              totalTokens:
                data.usageMetadata.totalTokenCount ??
                data.usageMetadata.promptTokenCount + data.usageMetadata.candidatesTokenCount,
            }
          : undefined;

      return {
        ok: true,
        text,
        modelUsed,
        providerServed: 'google-ai-studio-direct',
        keysAttempted,
        usage,
        latencyMs: Math.max(1, Date.now() - started),
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastError = isAbort
        ? `Google AI Studio request timed out (${perAttemptMs}ms).`
        : sanitizeErrorText(
            err instanceof Error ? err.message : 'Google AI Studio network error.',
            keys
          );
      if (i < keys.length - 1) {
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    modelUsed,
    keysAttempted,
    latencyMs: Math.max(1, Date.now() - started),
    httpStatus: lastStatus,
    error: lastError,
  };
}
