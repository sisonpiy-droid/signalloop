import crypto from "node:crypto";
import { assertSafeExternalUrl } from "./security";
import type {
  CompetitorSnapshotItem,
  LiveSnapshotRecord,
  SignalCategory,
  SnapshotDiffResult,
} from "./types";

const SECURITY_KEYWORD_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "SOC 2", regex: /\bsoc\s*2(?:\s*type\s*ii)?\b/i },
  { label: "SAML SSO", regex: /\b(?:saml|sso|single\s*sign[-\s]*on)\b/i },
  { label: "HIPAA", regex: /\bhipaa\b/i },
  { label: "ISO 27001", regex: /\biso\s*27001\b/i },
  { label: "GDPR", regex: /\bgdpr\b/i },
  { label: "FedRAMP", regex: /\bfedramp\b/i },
  { label: "Audit Logs", regex: /\baudit\s*logs?\b/i },
  { label: "RBAC", regex: /\b(?:rbac|role[-\s]*based\s*access)\b/i },
  { label: "On-Prem / Self-Hosted", regex: /\b(?:on[-\s]*prem|self[-\s]*hosted)\b/i },
  { label: "Enterprise Tier", regex: /\benterprise(?:\s*(?:plan|tier|edition|contract))?\b/i },
  { label: "SLA Guarantee", regex: /\b(?:99\.\d+%|sla\b|uptime\s*sla)\b/i },
];

const FEATURE_KEYWORD_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "AI / Copilot", regex: /\b(?:ai\s*copilot|ai\s*agent|copilot|autonomous\s*agent|llm)\b/i },
  { label: "MCP / Tooling", regex: /\b(?:mcp|model\s*context\s*protocol)\b/i },
  { label: "API / Webhooks", regex: /\b(?:api\s*ga|rest\s*api|graphql|webhooks?|sdk)\b/i },
  { label: "Free Tier", regex: /\bfree\s*(?:tier|plan|forever)\b/i },
  { label: "Usage-Based Pricing", regex: /\b(?:usage[-\s]*based|credits?|overage|per\s*minute|per\s*seat)\b/i },
  { label: "Annual Lock-In", regex: /\b(?:billed\s*annually|annual\s*commit|seat\s*minimum)\b/i },
  { label: "Real-Time / Low-Latency", regex: /\b(?:sub-\d+ms|real[-\s]*time|streaming|webrtc|instant\s*settlement)\b/i },
  { label: "Enterprise Hiring", regex: /\b(?:staff\s*ai|principal\s*ml|enterprise\s*ae|solution\s*architect|vp\s*engineering)\b/i },
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8377;/gi, "₹")
    .replace(/&#x20b9;/gi, "₹");
}

function uniqueOrdered(items: string[], max = 20): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Parses raw HTML into a structured LiveSnapshotRecord with SHA-256 content hash,
 * extracted pricing tokens, headings, security/feature keywords, and word count.
 */
export function parseHtmlSnapshot(params: {
  url: string;
  competitor: string;
  category: SignalCategory;
  html: string;
  httpStatus?: number;
  capturedAt?: string;
}): LiveSnapshotRecord {
  const html = params.html ?? "";
  const capturedAt = params.capturedAt || new Date().toISOString();

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, " ").trim().slice(0, 140)
    : params.competitor;

  // Extract headings h1-h3 before stripping tags
  const headingMatches: string[] = [];
  const headingRe = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let m: RegExpExecArray | null;
  while ((m = headingRe.exec(html)) !== null) {
    const text = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    if (text.length >= 3 && text.length <= 120) {
      headingMatches.push(text);
    }
  }
  const extractedHeadings = uniqueOrdered(headingMatches, 14);

  // Clean body text (remove scripts, styles, noscript, svg)
  const stripped = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();

  const words = stripped ? stripped.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  // Extract pricing tokens (currency + optional cadence/unit)
  const priceMatches: string[] = [];
  const priceRe =
    /(?:(?:\$|₹|€|£)\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:\/|\bper\s*)(?:mo|month|yr|year|seat|user|min|credit|gb|1k|order))?|\b\d+(?:\.\d+)?%\s*(?:mdr|fee|commission|take\s*rate|discount)\b)/gi;
  let pm: RegExpExecArray | null;
  while ((pm = priceRe.exec(stripped)) !== null) {
    priceMatches.push(pm[0].replace(/\s+/g, " ").trim());
  }
  const extractedPrices = uniqueOrdered(priceMatches, 16);

  // Extract security/compliance & feature keywords
  const securityKeywords = SECURITY_KEYWORD_PATTERNS.filter((p) =>
    p.regex.test(stripped)
  ).map((p) => p.label);

  const featureKeywords = FEATURE_KEYWORD_PATTERNS.filter((p) =>
    p.regex.test(stripped)
  ).map((p) => p.label);

  // Compute deterministic SHA-256 fingerprint over normalized text
  const normalizedForHash = stripped.toLowerCase().replace(/\d{4}-\d{2}-\d{2}t\d{2}:\d{2}:\d{2}/g, "");
  const contentHash = crypto
    .createHash("sha256")
    .update(normalizedForHash || html)
    .digest("hex");

  // Build concise executive summary snippet
  const pricePreview =
    extractedPrices.length > 0 ? `Prices: ${extractedPrices.slice(0, 5).join(", ")}. ` : "";
  const headingPreview =
    extractedHeadings.length > 0
      ? `Headings: ${extractedHeadings.slice(0, 4).join(" | ")}. `
      : "";
  const summaryText = `${title} — ${pricePreview}${headingPreview}${stripped.slice(0, 220)}`.trim().slice(0, 360);

  return {
    id: `snap-${Date.now().toString(36)}-${contentHash.slice(0, 6)}`,
    url: params.url,
    competitor: params.competitor,
    category: params.category,
    capturedAt,
    httpStatus: params.httpStatus ?? 200,
    title,
    wordCount,
    contentHash,
    extractedPrices,
    extractedHeadings,
    securityKeywords,
    featureKeywords,
    summaryText,
    byteLength: Buffer.byteLength(html, "utf8"),
  };
}

function setDiff(prev: string[], next: string[]): { added: string[]; removed: string[] } {
  const prevSet = new Set(prev.map((x) => x.toLowerCase()));
  const nextSet = new Set(next.map((x) => x.toLowerCase()));
  return {
    added: next.filter((x) => !prevSet.has(x.toLowerCase())),
    removed: prev.filter((x) => !nextSet.has(x.toLowerCase())),
  };
}

/**
 * Computes real structural diffs between a baseline snapshot and a newly captured live snapshot,
 * emitting CompetitorSnapshotItem[] ready to pipe into SignalLoop's 7-node debate engine.
 */
export function diffSnapshots(
  baseline: LiveSnapshotRecord,
  current: LiveSnapshotRecord
): SnapshotDiffResult {
  const hashChanged = baseline.contentHash !== current.contentHash;
  const priceDiff = setDiff(baseline.extractedPrices, current.extractedPrices);
  const headingDiff = setDiff(baseline.extractedHeadings, current.extractedHeadings);
  const prevKeywords = [...baseline.securityKeywords, ...baseline.featureKeywords];
  const currKeywords = [...current.securityKeywords, ...current.featureKeywords];
  const keywordDiff = setDiff(prevKeywords, currKeywords);

  const wordCountDelta = current.wordCount - baseline.wordCount;
  const wordCountDeltaPct =
    baseline.wordCount > 0
      ? Number(((wordCountDelta / baseline.wordCount) * 100).toFixed(1))
      : null;

  const hasChanged =
    hashChanged ||
    priceDiff.added.length > 0 ||
    priceDiff.removed.length > 0 ||
    headingDiff.added.length > 0 ||
    headingDiff.removed.length > 0 ||
    keywordDiff.added.length > 0 ||
    keywordDiff.removed.length > 0;

  const generatedSnapshots: CompetitorSnapshotItem[] = [];
  const ts = current.capturedAt;

  if (priceDiff.added.length > 0 || priceDiff.removed.length > 0) {
    generatedSnapshots.push({
      id: `live-price-${current.contentHash.slice(0, 8)}`,
      competitor: current.competitor,
      category: "pricing",
      field: `Live Pricing Diff (${new URL(current.url).pathname || "/"})`,
      baselineValue:
        priceDiff.removed.length > 0
          ? priceDiff.removed.slice(0, 4).join(", ")
          : baseline.extractedPrices.slice(0, 4).join(", ") || "No public pricing listed",
      currentValue:
        priceDiff.added.length > 0
          ? priceDiff.added.slice(0, 4).join(", ")
          : current.extractedPrices.slice(0, 4).join(", ") || "Pricing removed",
      detectedAt: ts,
      evidenceSnippet: `Live HTML snapshot diff on ${current.url}: SHA-256 ${baseline.contentHash.slice(0, 8)} -> ${current.contentHash.slice(0, 8)}. Added prices: [${priceDiff.added.join(", ") || "none"}]; Removed: [${priceDiff.removed.join(", ") || "none"}].`,
      sourceUrl: current.url,
    });
  }

  if (keywordDiff.added.length > 0 || keywordDiff.removed.length > 0) {
    const isSecurityShift = [...keywordDiff.added, ...keywordDiff.removed].some((k) =>
      /soc\s*2|saml|sso|hipaa|iso|enterprise|audit|sla/i.test(k)
    );
    generatedSnapshots.push({
      id: `live-kw-${current.contentHash.slice(0, 8)}`,
      competitor: current.competitor,
      category: isSecurityShift ? "packaging" : current.category,
      field: isSecurityShift
        ? "Enterprise Security & Tier Packaging Signals"
        : `Capability & Keyword Diff (${current.title.slice(0, 40)})`,
      baselineValue:
        keywordDiff.removed.length > 0
          ? `Included: ${keywordDiff.removed.join(", ")}`
          : prevKeywords.slice(0, 5).join(", ") || "Baseline capabilities",
      currentValue:
        keywordDiff.added.length > 0
          ? `Newly surfaced: ${keywordDiff.added.join(", ")}`
          : `Removed: ${keywordDiff.removed.join(", ")}`,
      detectedAt: ts,
      evidenceSnippet: `Live page scan detected capability/compliance shift on ${current.url} (word count ${baseline.wordCount} -> ${current.wordCount}).`,
      sourceUrl: current.url,
    });
  }

  if (
    generatedSnapshots.length === 0 &&
    (headingDiff.added.length > 0 || headingDiff.removed.length > 0 || hashChanged)
  ) {
    generatedSnapshots.push({
      id: `live-body-${current.contentHash.slice(0, 8)}`,
      competitor: current.competitor,
      category: current.category,
      field: `Live Page Content Diff (${new URL(current.url).pathname || "/"})`,
      baselineValue:
        headingDiff.removed.slice(0, 3).join(" | ") ||
        `${baseline.wordCount} words (hash ${baseline.contentHash.slice(0, 8)})`,
      currentValue:
        headingDiff.added.slice(0, 3).join(" | ") ||
        `${current.wordCount} words (${wordCountDelta >= 0 ? "+" : ""}${wordCountDelta} words, hash ${current.contentHash.slice(0, 8)})`,
      detectedAt: ts,
      evidenceSnippet: `Live HTTP ${current.httpStatus} capture from ${current.url}. Content hash changed (${baseline.contentHash.slice(0, 8)} -> ${current.contentHash.slice(0, 8)}).`,
      sourceUrl: current.url,
    });
  }

  const parts: string[] = [];
  if (!hasChanged) {
    parts.push("No structural or textual changes detected (identical SHA-256 fingerprint).");
  } else {
    if (priceDiff.added.length || priceDiff.removed.length) {
      parts.push(
        `Pricing shifted (+${priceDiff.added.length}/-${priceDiff.removed.length} tokens)`
      );
    }
    if (keywordDiff.added.length || keywordDiff.removed.length) {
      parts.push(
        `Capabilities/compliance shifted (+${keywordDiff.added.length}/-${keywordDiff.removed.length})`
      );
    }
    if (headingDiff.added.length || headingDiff.removed.length) {
      parts.push(
        `Headings updated (+${headingDiff.added.length}/-${headingDiff.removed.length})`
      );
    }
    if (wordCountDelta !== 0) {
      parts.push(
        `Word count ${wordCountDelta > 0 ? "+" : ""}${wordCountDelta}${wordCountDeltaPct !== null ? ` (${wordCountDeltaPct > 0 ? "+" : ""}${wordCountDeltaPct}%)` : ""}`
      );
    }
  }

  return {
    hasChanged,
    hashChanged,
    addedPrices: priceDiff.added,
    removedPrices: priceDiff.removed,
    addedHeadings: headingDiff.added,
    removedHeadings: headingDiff.removed,
    addedKeywords: keywordDiff.added,
    removedKeywords: keywordDiff.removed,
    wordCountDelta,
    wordCountDeltaPct,
    generatedSnapshots,
    diffSummary: parts.join(" • "),
  };
}

/**
 * Fetches live HTML from an external URL with SSRF protection and 4.5s timeout.
 */
export async function captureLiveSnapshot(params: {
  url: string;
  competitor: string;
  category: SignalCategory;
  baseline?: LiveSnapshotRecord;
}): Promise<
  | { ok: true; snapshot: LiveSnapshotRecord; diff?: SnapshotDiffResult; latencyMs: number }
  | { ok: false; error: string; status: number }
> {
  const safety = await assertSafeExternalUrl(params.url);
  if (!safety.ok) {
    return { ok: false, error: safety.reason, status: 400 };
  }

  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(safety.url.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "SignalLoop-IntelBot/3.0 (+https://signalloop.ai)",
        Accept: "text/html,application/xhtml+xml,text/plain,application/json;q=0.9",
      },
    });

    const rawBody = await res.text();
    // Cap parsed HTML to 400KB for fast deterministic extraction
    const boundedHtml = rawBody.slice(0, 400_000);
    const snapshot = parseHtmlSnapshot({
      url: safety.url.toString(),
      competitor: params.competitor.trim() || safety.url.hostname,
      category: params.category,
      html: boundedHtml,
      httpStatus: res.status,
    });

    const diff = params.baseline ? diffSnapshots(params.baseline, snapshot) : undefined;
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    return { ok: true, snapshot, diff, latencyMs };
  } catch (err) {
    const isAbort = (err as Error)?.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? "Target URL timed out after 4.5s. Confirm the endpoint is publicly reachable."
        : "Unable to fetch target URL (network or TLS error).",
      status: 502,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export { structureRawIntelText } from "./intel-parser";
