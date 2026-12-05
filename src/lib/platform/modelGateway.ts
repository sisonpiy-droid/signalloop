// Project Ascension — Google-Only Model Intelligence Gateway
// Primary: Google AI Studio Direct (gemini-3.5-flash-lite / gemini-3.5-flash / gemini-3.1-pro-preview) with multi-key failover
// Secondary: OpenRouter Google-Only (pinned strictly to google-vertex / google-ai-studio)
// Fallback: Validated deterministic local TypeScript engine
// Task-based routing:
//   - fast_extract       -> gemini-3.5-flash-lite
//   - deep_reasoning     -> gemini-3.1-pro-preview
//   - deterministic_math -> validated local TypeScript calculator (NEVER LLM arithmetic!)
// Enforces prompt versioning, TTL response cache, telemetry, and transparent deterministic fallback.

import crypto from 'node:crypto';
import {
  GEMINI_DIRECT_MODELS,
  callGeminiDirect,
  isGeminiDirectConfigured,
  normalizeGeminiDirectModelId,
} from './geminiDirect';
import {
  VERIFIED_GOOGLE_MODELS,
  callGoogleViaOpenRouter,
  getOpenRouterApiKey,
  normalizeGoogleModelId,
} from './openrouter';
import { mutatePlatformState } from './store';

export type GatewayTaskKind = 'fast_extract' | 'deep_reasoning' | 'deterministic_math';
export type GatewayProvider = 'local' | 'openrouter' | 'gemini';

export interface GatewayRequest<T> {
  taskKind: GatewayTaskKind;
  promptVersion: string;
  cacheKeyPayload: unknown;
  ttlMs?: number;
  provider?: GatewayProvider;
  apiKey?: string;
  modelOverride?: string;
  systemPrompt?: string;
  userPrompt?: string;
  deterministicCompute: () => T;
  validateOutput: (data: unknown) => data is T;
}

export interface GatewayResult<T> {
  data: T;
  routeUsed: string;
  modelUsed: string;
  promptVersion: string;
  cacheHit: boolean;
  fallbackTriggered: boolean;
  latencyMs: number;
  notice?: string;
}

const responseCache = new Map<string, { expiresAt: number; value: unknown; modelUsed: string }>();

export function selectModelForTask(
  provider: GatewayProvider,
  taskKind: GatewayTaskKind,
  override?: string
): string {
  if (taskKind === 'deterministic_math') return 'deterministic-ts-calculator-v2';
  if (provider === 'local') {
    return taskKind === 'fast_extract' ? 'local-fast-classifier-v2' : 'local-structured-reasoner-v2';
  }
  const tier = taskKind === 'fast_extract' ? 'fast' : 'reasoning';
  if (provider === 'gemini') {
    return normalizeGeminiDirectModelId(
      override || (tier === 'fast' ? GEMINI_DIRECT_MODELS.fastLite : GEMINI_DIRECT_MODELS.reasoning),
      tier
    );
  }
  return normalizeGoogleModelId(
    override || (tier === 'fast' ? VERIFIED_GOOGLE_MODELS.fastLite : VERIFIED_GOOGLE_MODELS.reasoning),
    tier
  );
}

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function invokeModelGateway<T>(
  req: GatewayRequest<T>
): Promise<GatewayResult<T>> {
  const start = Date.now();
  const geminiConfigured = isGeminiDirectConfigured(
    req.provider === 'gemini' ? req.apiKey : undefined
  );
  const openRouterKey = getOpenRouterApiKey(
    req.provider === 'openrouter' ? req.apiKey : undefined
  );
  const provider: GatewayProvider =
    req.taskKind === 'deterministic_math'
      ? 'local'
      : req.provider ?? (geminiConfigured ? 'gemini' : openRouterKey ? 'openrouter' : 'local');
  const modelUsed = selectModelForTask(provider, req.taskKind, req.modelOverride);
  const routeKey = `${req.taskKind}:${provider}`;

  const cacheKey = crypto
    .createHash('sha256')
    .update(JSON.stringify({ routeKey, promptVersion: req.promptVersion, payload: req.cacheKeyPayload }))
    .digest('hex');

  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() && req.validateOutput(cached.value)) {
    const latencyMs = Math.max(1, Date.now() - start);
    void recordGatewayMetrics(routeKey, latencyMs, true, false, false);
    return {
      data: cached.value,
      routeUsed: routeKey,
      modelUsed: cached.modelUsed,
      promptVersion: req.promptVersion,
      cacheHit: true,
      fallbackTriggered: false,
      latencyMs,
    };
  }

  // Numerical/financial metrics ALWAYS execute deterministically in validated code
  if (
    req.taskKind === 'deterministic_math' ||
    provider === 'local' ||
    (!geminiConfigured && !openRouterKey)
  ) {
    const data = req.deterministicCompute();
    if (!req.validateOutput(data)) {
      throw new Error(`ModelGateway schema validation failed for ${routeKey}`);
    }
    const latencyMs = Math.max(1, Date.now() - start);
    if (req.ttlMs && req.ttlMs > 0) {
      responseCache.set(cacheKey, { expiresAt: Date.now() + req.ttlMs, value: data, modelUsed });
    }
    void recordGatewayMetrics(routeKey, latencyMs, false, false, false);
    return {
      data,
      routeUsed: routeKey,
      modelUsed,
      promptVersion: req.promptVersion,
      cacheHit: false,
      fallbackTriggered: false,
      latencyMs,
    };
  }

  const tier = req.taskKind === 'fast_extract' ? 'fast' : 'reasoning';
  let lastError = 'No live Google provider succeeded';

  // Primary: Google AI Studio Direct (multi-key failover)
  if (provider === 'gemini' || (provider !== 'openrouter' && geminiConfigured)) {
    const directCall = await callGeminiDirect({
      apiKey: req.provider === 'gemini' ? req.apiKey : undefined,
      model: selectModelForTask('gemini', req.taskKind, req.modelOverride),
      tier,
      systemPrompt: req.systemPrompt || 'Return strict JSON matching the requested schema.',
      userPrompt: req.userPrompt || '',
      jsonMode: true,
      timeoutMs: 16_000,
    });

    if (directCall.ok && directCall.text) {
      try {
        const parsed = JSON.parse(stripJsonFence(directCall.text));
        if (req.validateOutput(parsed)) {
          const latencyMs = Math.max(1, Date.now() - start);
          if (req.ttlMs && req.ttlMs > 0) {
            responseCache.set(cacheKey, {
              expiresAt: Date.now() + req.ttlMs,
              value: parsed,
              modelUsed: directCall.modelUsed,
            });
          }
          void recordGatewayMetrics(routeKey, latencyMs, false, false, false);
          return {
            data: parsed,
            routeUsed: `${routeKey}:google-ai-studio-direct`,
            modelUsed: directCall.modelUsed,
            promptVersion: req.promptVersion,
            cacheHit: false,
            fallbackTriggered: false,
            latencyMs,
          };
        }
        lastError = 'Google AI Studio response failed schema validation';
      } catch {
        lastError = 'Google AI Studio response was not valid JSON';
      }
    } else if (directCall.error) {
      lastError = directCall.error;
    }
  }

  // Secondary: Google-only OpenRouter execution (pinned strictly to google-vertex / google-ai-studio)
  if (openRouterKey) {
    const call = await callGoogleViaOpenRouter({
      apiKey: openRouterKey,
      model: selectModelForTask('openrouter', req.taskKind, req.modelOverride),
      tier,
      systemPrompt: req.systemPrompt || 'Return strict JSON matching the requested schema.',
      userPrompt: req.userPrompt || '',
      jsonMode: true,
      timeoutMs: 14_000,
    });

    if (call.ok && call.text) {
      try {
        const parsed = JSON.parse(stripJsonFence(call.text));
        if (req.validateOutput(parsed)) {
          const latencyMs = Math.max(1, Date.now() - start);
          if (req.ttlMs && req.ttlMs > 0) {
            responseCache.set(cacheKey, {
              expiresAt: Date.now() + req.ttlMs,
              value: parsed,
              modelUsed: call.modelUsed,
            });
          }
          void recordGatewayMetrics(routeKey, latencyMs, false, false, false);
          return {
            data: parsed,
            routeUsed: `${routeKey}:${call.providerServed || 'google'}`,
            modelUsed: call.modelUsed,
            promptVersion: req.promptVersion,
            cacheHit: false,
            fallbackTriggered: false,
            latencyMs,
          };
        }
        lastError = 'OpenRouter Google response failed schema validation';
      } catch {
        lastError = 'OpenRouter Google response was not valid JSON';
      }
    } else if (call.error) {
      lastError = call.error;
    }
  }

  // Explicit transparent fallback — never silently pretend live model succeeded
  const fallbackData = req.deterministicCompute();
  const latencyMs = Math.max(1, Date.now() - start);
  void recordGatewayMetrics(routeKey, latencyMs, false, true, true);
  return {
    data: fallbackData,
    routeUsed: `${routeKey}->deterministic_fallback`,
    modelUsed: 'deterministic-fallback-v2',
    promptVersion: req.promptVersion,
    cacheHit: false,
    fallbackTriggered: true,
    latencyMs,
    notice: `Google AI gateway unavailable (${lastError}); executed validated deterministic fallback.`,
  };
}

async function recordGatewayMetrics(
  routeKey: string,
  latencyMs: number,
  cacheHit: boolean,
  fallback: boolean,
  failure: boolean
): Promise<void> {
  try {
    await mutatePlatformState((state) => {
      const m = state.gatewayMetrics;
      const prevTotal = m.totalCalls;
      m.totalCalls += 1;
      if (cacheHit) m.cacheHits += 1;
      if (fallback) m.fallbackCount += 1;
      if (failure) m.failureCount += 1;
      m.avgLatencyMs = Number(((m.avgLatencyMs * prevTotal + latencyMs) / m.totalCalls).toFixed(1));
      m.routes[routeKey] = (m.routes[routeKey] ?? 0) + 1;
    });
  } catch {
    // Telemetry must never crash primary execution
  }
}
