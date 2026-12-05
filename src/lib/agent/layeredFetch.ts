// SignalLoop V3 — 6-Layer Ethical Retrieval & Semantic Snapshot Differ
// Layer 1: SSRF-hardened standard HTTP fetch (via src/lib/platform/ssrf.ts)
// Layer 2: Structured metadata extraction (JSON-LD, OpenGraph, pricing tables, changelog headings, RSS/Atom)
// Layer 3: Browser rendering adapter (Playwright dynamic hook / configured BROWSERLESS_URL) for legitimate JS-heavy public pages
// Layer 4: Authorised external API / feed adapters (GitHub Releases API, Greenhouse/Lever public job boards, RSS/Atom, JSON APIs)
// Layer 5: Noise-stripped normalized text extraction (ignoring HTML nonces/timestamps/build hashes) + SHA-256 semantic diffing
// Layer 6: Explicit honest health reporting (blocked_waf, blocked_captcha, blocked_auth_or_paywall, ssrf_blocked, source_error)
//
// ETHICAL POLICY (NON-NEGOTIABLE):
// NEVER attempts to bypass CAPTCHAs, WAF blocks, paywalls, or authentication walls.

import crypto from "node:crypto";
import { assertSafeExternalUrl, safeFetchExternal, type SafeFetchResult } from "../platform/ssrf";
import { parseHtmlSnapshot } from "./snapshot";
import type { CompetitorSnapshotItem, LiveSnapshotRecord, SignalCategory } from "./types";

export type RetrievalLayerId =
  | "1_http"
  | "2_structured_metadata"
  | "3_firecrawl"
  | "3_browser_render"
  | "4_api_adapter"
  | "5_normalized_diff"
  | "6_honest_health";

export type SourceHealthStatus =
  | "idle"
  | "ok"
  | "degraded_js_shell"
  | "blocked_waf"
  | "blocked_captcha"
  | "blocked_auth_or_paywall"
  | "ssrf_blocked"
  | "source_error";

export type MonitoredSourceType =
  | "website"
  | "pricing"
  | "changelog"
  | "docs"
  | "jobs"
  | "reviews"
  | "press"
  | "github_releases"
  | "rss_feed";

export interface ExtractedStructuredMetadata {
  title: string;
  metaDescription: string;
  openGraph: Record<string, string>;
  jsonLdTypes: string[];
  jsonLdOffers: Array<{ name?: string; price?: string; currency?: string; url?: string }>;
  pricingRows: string[];
  changelogHeadings: string[];
  feedItems: Array<{ title: string; link?: string; publishedAt?: string; summary?: string }>;
  jobListings: Array<{ title: string; department?: string; location?: string; url?: string }>;
  githubReleases: Array<{ tag: string; name: string; publishedAt?: string; bodyExcerpt?: string; url?: string }>;
}

export interface BrowserRenderOutput {
  ok: boolean;
  html?: string;
  finalUrl?: string;
  status?: number;
  adapter: "browserless" | "playwright" | "custom" | "unavailable";
  error?: string;
}

export type BrowserRenderAdapter = (
  url: string,
  options?: { timeoutMs?: number }
) => Promise<BrowserRenderOutput>;

export interface LayeredRetrievalResult {
  ok: boolean;
  url: string;
  finalUrl: string;
  httpStatus: number;
  contentType: string;
  latencyMs: number;
  healthStatus: SourceHealthStatus;
  layerUsed: RetrievalLayerId;
  layersAttempted: RetrievalLayerId[];
  canonicalText: string;
  contentHash: string;
  metadata: ExtractedStructuredMetadata;
  snapshot: LiveSnapshotRecord | null;
  jsShellDetected: boolean;
  browserRenderAttempted: boolean;
  honestNote: string;
  error?: string;
  ethicalCompliance: {
    captchaBypassed: false;
    paywallBypassed: false;
    authBypassed: false;
  };
}

export interface SemanticSnapshotDiff {
  changed: boolean;
  hashChanged: boolean;
  materialityScore: number; // 0-100
  severity: "none" | "cosmetic_noise" | "moderate" | "high" | "critical";
  changeCategories: SignalCategory[];
  addedPrices: string[];
  removedPrices: string[];
  addedHeadings: string[];
  removedHeadings: string[];
  addedCapabilities: string[];
  removedCapabilities: string[];
  addedLines: string[];
  removedLines: string[];
  addedFeedOrReleaseItems: string[];
  wordCountDelta: number;
  diffSummary: string;
  evidenceExcerpt: string;
  generatedSignals: CompetitorSnapshotItem[];
}

export interface LayeredRetrieveOptions {
  competitor: string;
  category?: SignalCategory;
  sourceType?: MonitoredSourceType;
  timeoutMs?: number;
  maxBytes?: number;
  preferFirecrawl?: boolean;
  customFetcher?: typeof safeFetchExternal;
  customBrowserRenderer?: BrowserRenderAdapter;
  /** Strictly for automated local HTTP test suites when process.env.ASCENSION_TEST_LOOPBACK === '1' and NODE_ENV !== 'production' */
  allowLoopbackForLocalTest?: boolean;
}

export function isFirecrawlConfigured(): boolean {
  return Boolean(process.env.FIRECRAWL_API_KEY?.trim());
}

export interface FirecrawlScrapeResult {
  ok: boolean;
  html?: string;
  markdown?: string;
  title?: string;
  finalUrl?: string;
  status?: number;
  latencyMs: number;
  error?: string;
}

/**
 * SSRF-guarded Firecrawl v1/scrape adapter (8s timeout).
 * Always validates the target URL through assertSafeExternalUrl BEFORE sending to Firecrawl.
 */
export async function scrapeWithFirecrawl(
  rawUrl: string,
  options?: { timeoutMs?: number }
): Promise<FirecrawlScrapeResult> {
  const started = performance.now();
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      error: "FIRECRAWL_API_KEY is not configured.",
    };
  }

  let safeUrl: URL;
  try {
    safeUrl = await assertSafeExternalUrl(rawUrl);
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      error: err instanceof Error ? err.message : "SSRF_BLOCKED",
    };
  }

  const timeoutMs = Math.min(10_000, Math.max(2_000, options?.timeoutMs ?? 8_000));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: safeUrl.toString(),
        formats: ["html", "markdown"],
        onlyMainContent: false,
      }),
      signal: controller.signal,
    });

    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        error: `Firecrawl returned HTTP ${res.status}`,
      };
    }

    const body = (await res.json()) as {
      success?: boolean;
      data?: {
        html?: string;
        markdown?: string;
        metadata?: { title?: string; sourceURL?: string; statusCode?: number };
      };
      error?: string;
    };

    if (!body.success || !body.data) {
      return {
        ok: false,
        latencyMs,
        error: body.error || "Firecrawl returned empty scrape payload.",
      };
    }

    const html = typeof body.data.html === "string" ? body.data.html.slice(0, 400_000) : "";
    const markdown =
      typeof body.data.markdown === "string" ? body.data.markdown.slice(0, 200_000) : "";
    const title = body.data.metadata?.title || "";
    const finalUrl = body.data.metadata?.sourceURL || safeUrl.toString();
    const status = body.data.metadata?.statusCode ?? 200;

    if (!html && !markdown) {
      return {
        ok: false,
        status,
        latencyMs,
        error: "Firecrawl returned neither HTML nor Markdown content.",
      };
    }

    return {
      ok: true,
      html:
        html ||
        `<html><head><title>${title || safeUrl.hostname}</title></head><body><pre>${markdown}</pre></body></html>`,
      markdown,
      title,
      finalUrl,
      status,
      latencyMs,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      error: isAbort
        ? `Firecrawl request timed out after ${timeoutMs}ms.`
        : err instanceof Error
          ? err.message
          : "Firecrawl network error.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function mapSourceTypeToSignalCategory(sourceType?: MonitoredSourceType): SignalCategory {
  switch (sourceType) {
    case "pricing":
      return "pricing";
    case "changelog":
    case "github_releases":
    case "docs":
      return "changelog";
    case "jobs":
      return "hiring";
    case "reviews":
      return "reviews";
    case "press":
    case "rss_feed":
      return "marketing";
    case "website":
    default:
      return "packaging";
  }
}

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8377;|&#x20b9;/gi, "₹");
}

function uniqueClean(items: string[], max = 25): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.replace(/\s+/g, " ").trim();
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
 * Layer 6 Classifier: detects CAPTCHA, WAF/bot blocks, and Auth/Paywall barriers honestly.
 * NEVER attempts evasion or bypass.
 */
export function classifyAccessBarrier(
  status: number,
  body: string
): {
  blocked: boolean;
  healthStatus: SourceHealthStatus;
  honestNote: string;
} {
  const head = body.slice(0, 6000);
  const lower = head.toLowerCase();

  // CAPTCHA signatures (checked first so CAPTCHA is reported distinctly from generic WAF)
  const captchaPattern =
    /(?:g-recaptcha|hcaptcha|cf-turnstile|challenges\.cloudflare\.com\/turnstile|verify\s+you\s+are\s+(?:a\s+)?human|complete\s+the\s+captcha|arkoselabs|funcaptcha|geetest|bot\s+verification\s+challenge)/i;
  if (captchaPattern.test(head)) {
    return {
      blocked: true,
      healthStatus: "blocked_captcha",
      honestNote: `Source presented a CAPTCHA / human-verification challenge (HTTP ${status}). Reported honestly without attempting CAPTCHA bypass; switch to an authorised API, RSS feed, or manual intel ingest.`,
    };
  }

  // WAF / Bot mitigation signatures
  const wafPattern =
    /(?:just\s+a\s+moment|attention\s+required!\s*\|\s*cloudflare|cf-ray|cloudflare\s+ray\s+id|akamai\s+ghost|access\s+denied\s*-\s*sucuri|imperva|incapsula|datadome|perimeterx|aws\s*waf|request\s+blocked\s+by\s+security\s+policy|ddos-guard)/i;
  if (status === 429 || (status === 403 && wafPattern.test(head)) || (status === 503 && wafPattern.test(head))) {
    return {
      blocked: true,
      healthStatus: "blocked_waf",
      honestNote: `Source blocked automated retrieval via WAF / rate-limit protection (HTTP ${status}). Reported honestly without evasion; use an official feed/API or ingest updates manually.`,
    };
  }
  if (status === 403) {
    return {
      blocked: true,
      healthStatus: "blocked_waf",
      honestNote: `Upstream returned HTTP 403 Forbidden (WAF or access control restriction). Reported honestly without bypassing access controls.`,
    };
  }

  // Authentication or Paywall barriers
  const paywallPattern =
    /(?:subscribe\s+to\s+(?:continue|read)|sign\s+in\s+to\s+view|login\s+required|paywall|members[-\s]*only\s+content)/i;
  if (status === 401 || status === 402 || (status === 200 && body.length < 4000 && paywallPattern.test(lower) && !lower.includes("pricing"))) {
    return {
      blocked: true,
      healthStatus: "blocked_auth_or_paywall",
      honestNote: `Source requires authentication or a paid subscription (HTTP ${status}). Reported honestly without bypassing login or paywall controls.`,
    };
  }

  return {
    blocked: false,
    healthStatus: "ok",
    honestNote: "",
  };
}

/**
 * Layer 2: Structured Metadata Extractor (JSON-LD, OpenGraph, pricing tables, changelog headings, RSS/Atom)
 */
export function extractStructuredMetadata(body: string, contentType = ""): ExtractedStructuredMetadata {
  const openGraph: Record<string, string> = {};
  const jsonLdTypes: string[] = [];
  const jsonLdOffers: ExtractedStructuredMetadata["jsonLdOffers"] = [];
  const pricingRows: string[] = [];
  const changelogHeadings: string[] = [];
  const feedItems: ExtractedStructuredMetadata["feedItems"] = [];

  const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim().slice(0, 180) : "";

  const descMatch =
    body.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    body.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const metaDescription = descMatch ? decodeEntities(descMatch[1]).replace(/\s+/g, " ").trim().slice(0, 320) : "";

  // OpenGraph tags
  const ogRe =
    /<meta[^>]+property=["'](og:[^"']+|article:[^"']+)["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+property=["'](og:[^"']+|article:[^"']+)["']/gi;
  let ogMatch: RegExpExecArray | null;
  while ((ogMatch = ogRe.exec(body)) !== null) {
    const prop = (ogMatch[1] || ogMatch[4] || "").trim().toLowerCase();
    const val = decodeEntities(ogMatch[2] || ogMatch[3] || "").replace(/\s+/g, " ").trim();
    if (prop && val) openGraph[prop] = val.slice(0, 260);
  }

  // JSON-LD scripts
  const ldRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  const collectLdNode = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) collectLdNode(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (typeof obj["@type"] === "string") jsonLdTypes.push(obj["@type"]);
    else if (Array.isArray(obj["@type"])) {
      for (const t of obj["@type"]) if (typeof t === "string") jsonLdTypes.push(t);
    }
    if (obj.offers) {
      const offers = Array.isArray(obj.offers) ? obj.offers : [obj.offers];
      for (const off of offers) {
        if (off && typeof off === "object") {
          const o = off as Record<string, unknown>;
          const price = o.price !== undefined ? String(o.price) : undefined;
          const currency = typeof o.priceCurrency === "string" ? o.priceCurrency : undefined;
          const name = typeof o.name === "string" ? o.name : typeof obj.name === "string" ? obj.name : undefined;
          const url = typeof o.url === "string" ? o.url : undefined;
          if (price || name) {
            jsonLdOffers.push({ name, price, currency, url });
          }
        }
      }
    }
    if (Array.isArray(obj["@graph"])) collectLdNode(obj["@graph"]);
  };

  while ((ldMatch = ldRe.exec(body)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      collectLdNode(parsed);
    } catch {
      // Malformed JSON-LD skipped cleanly
    }
  }

  // Pricing table rows & pricing-like list items
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRe.exec(body)) !== null) {
    const cells = trMatch[1]
      .replace(/<t[dh][^>]*>/gi, " | ")
      .replace(/<[^>]+>/g, " ");
    const clean = decodeEntities(cells).replace(/\s+/g, " ").replace(/^\|\s*/, "").trim();
    if (clean.length >= 6 && clean.length <= 240 && /(?:\$|₹|€|£|\bseat\b|\bplan\b|\btier\b|\benterprise\b|\bpro\b|\bfree\b|\bsso\b|\bsoc\s*2\b)/i.test(clean)) {
      pricingRows.push(clean);
    }
  }

  // Headings (h1-h3)
  const hRe = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = hRe.exec(body)) !== null) {
    const text = decodeEntities(hMatch[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (text.length >= 3 && text.length <= 140) {
      changelogHeadings.push(text);
    }
  }

  // RSS / Atom feed detection
  const isXmlFeed =
    /xml|rss|atom/i.test(contentType) ||
    /<rss[\s>]|<feed[\s>]|<channel[\s>]/i.test(body.slice(0, 1000));
  if (isXmlFeed) {
    const itemRe = /<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi;
    let im: RegExpExecArray | null;
    while ((im = itemRe.exec(body)) !== null && feedItems.length < 15) {
      const block = im[1];
      const t = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const l =
        block.match(/<link[^>]*href=["']([^"']+)["']/i) ||
        block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
      const d = block.match(/<(?:pubDate|updated|published)[^>]*>([\s\S]*?)<\/(?:pubDate|updated|published)>/i);
      const s = block.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i);
      const itemTitle = t ? decodeEntities(t[1]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
      if (!itemTitle) continue;
      feedItems.push({
        title: itemTitle.slice(0, 180),
        link: l ? decodeEntities(l[1]).trim() : undefined,
        publishedAt: d ? decodeEntities(d[1]).trim() : undefined,
        summary: s
          ? decodeEntities(s[1]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 260)
          : undefined,
      });
    }
  }

  return {
    title: title || openGraph["og:title"] || feedItems[0]?.title || "",
    metaDescription: metaDescription || openGraph["og:description"] || "",
    openGraph,
    jsonLdTypes: uniqueClean(jsonLdTypes, 12),
    jsonLdOffers: jsonLdOffers.slice(0, 15),
    pricingRows: uniqueClean(pricingRows, 20),
    changelogHeadings: uniqueClean(changelogHeadings, 20),
    feedItems,
    jobListings: [],
    githubReleases: [],
  };
}

/**
 * Layer 5: Noise-resistant text normalizer that strips volatile nonces, build hashes,
 * CSRF tokens, session IDs, live timestamps, and cosmetic HTML attributes before SHA-256 hashing.
 */
export function extractNormalizedCanonicalText(
  rawBody: string,
  metadata?: ExtractedStructuredMetadata
): { canonicalText: string; contentHash: string } {
  const withoutVolatileTags = rawBody
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|dt|dd)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeEntities(withoutVolatileTags);

  const cleanedLines = decoded
    .split(/\r?\n/)
    .map((line) =>
      line
        // Strip volatile ISO timestamps, relative times, nonces, build IDs, cache busters, copyright years
        .replace(/\b\d{4}-\d{2}-\d{2}t\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:z|[+-]\d{2}:?\d{2})?\b/gi, " ")
        .replace(/\b(?:updated|generated|refreshed|cached|rendered|fetched)\s+(?:at\s+)?(?:\d+\s+(?:sec|second|min|minute|hour|day)s?\s+ago|\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm|utc|gmt))?)\b/gi, " ")
        .replace(/\b(?:nonce|csrf|request[-_]?id|trace[-_]?id|build[-_]?id|session[-_]?id)\s*[:=]\s*[a-z0-9_-]{6,}\b/gi, " ")
        .replace(/(?:©|\(c\)|copyright)\s*\d{4}(?:\s*[-–]\s*\d{4})?/gi, " ")
        .replace(/[ \t]+/g, " ")
        .trim()
    )
    .filter((line) => line.length >= 3);

  const structuredExtras: string[] = [];
  if (metadata?.jsonLdOffers?.length) {
    for (const off of metadata.jsonLdOffers) {
      structuredExtras.push(
        `Offer: ${off.name || "Plan"} ${off.currency || ""} ${off.price || ""}`.replace(/\s+/g, " ").trim()
      );
    }
  }
  if (metadata?.feedItems?.length) {
    for (const item of metadata.feedItems) {
      structuredExtras.push(`Feed: ${item.title}${item.summary ? ` — ${item.summary}` : ""}`);
    }
  }
  if (metadata?.githubReleases?.length) {
    for (const rel of metadata.githubReleases) {
      structuredExtras.push(`Release ${rel.tag}: ${rel.name}${rel.bodyExcerpt ? ` — ${rel.bodyExcerpt}` : ""}`);
    }
  }
  if (metadata?.jobListings?.length) {
    for (const job of metadata.jobListings) {
      structuredExtras.push(`Job: ${job.title}${job.department ? ` (${job.department})` : ""}`);
    }
  }

  const combined = [...cleanedLines, ...structuredExtras].join("\n").trim().slice(0, 36_000);
  const hashBasis = combined.toLowerCase().replace(/\s+/g, " ").trim();
  const contentHash = crypto.createHash("sha256").update(hashBasis || "empty").digest("hex");

  return { canonicalText: combined, contentHash };
}

function detectJsHeavySpaShell(rawHtml: string, canonicalText: string): boolean {
  if (!/<html|<body|<div/i.test(rawHtml)) return false;
  const wordCount = canonicalText.split(/\s+/).filter(Boolean).length;
  if (wordCount >= 40) return false;
  return (
    /<div[^>]+id=["'](?:__next|root|app|nuxt)["']/i.test(rawHtml) ||
    /<noscript[^>]*>[\s\S]{0,200}(?:enable\s+javascript|javascript\s+is\s+required)/i.test(rawHtml) ||
    /window\.__INITIAL_STATE__|__NEXT_DATA__/i.test(rawHtml)
  );
}

/**
 * Layer 3: Legitimate Browser Rendering Adapter for public JS-heavy SPA pages.
 * Supports configured BROWSERLESS_URL or optional installed Playwright.
 * NEVER attempts CAPTCHA or WAF bypass.
 */
async function defaultBrowserRenderAdapter(
  url: string,
  options?: { timeoutMs?: number }
): Promise<BrowserRenderOutput> {
  const browserlessUrl = process.env.BROWSERLESS_URL?.trim();
  const timeoutMs = options?.timeoutMs ?? 12_000;

  if (browserlessUrl) {
    const token = process.env.BROWSERLESS_TOKEN?.trim();
    const endpoint = `${browserlessUrl.replace(/\/+$/, "")}/content${token ? `?token=${encodeURIComponent(token)}` : ""}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, gotoOptions: { waitUntil: "networkidle2", timeout: timeoutMs } }),
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          adapter: "browserless",
          error: `Browserless adapter returned HTTP ${res.status}`,
        };
      }
      const html = await res.text();
      return { ok: true, html: html.slice(0, 400_000), finalUrl: url, status: 200, adapter: "browserless" };
    } catch (err) {
      return {
        ok: false,
        adapter: "browserless",
        error: err instanceof Error ? err.message : "Browserless rendering failed",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // Optional dynamic Playwright check (only when explicitly enabled & installed in runtime)
  if (process.env.SIGNALLOOP_ENABLE_PLAYWRIGHT === "1") {
    try {
      const modName = "playwright";
      const pw = (await import(/* webpackIgnore: true */ modName)) as {
        chromium?: {
          launch: (opts: { headless: boolean }) => Promise<{
            newPage: () => Promise<{
              goto: (u: string, opts: { waitUntil: string; timeout: number }) => Promise<{ status: () => number } | null>;
              content: () => Promise<string>;
              url: () => string;
            }>;
            close: () => Promise<void>;
          }>;
        };
      };
      if (pw.chromium) {
        const browser = await pw.chromium.launch({ headless: true });
        try {
          const page = await browser.newPage();
          const resp = await page.goto(url, { waitUntil: "networkidle", timeout: timeoutMs });
          const html = await page.content();
          return {
            ok: true,
            html: html.slice(0, 400_000),
            finalUrl: page.url() || url,
            status: resp?.status() ?? 200,
            adapter: "playwright",
          };
        } finally {
          await browser.close();
        }
      }
    } catch (err) {
      return {
        ok: false,
        adapter: "playwright",
        error: err instanceof Error ? err.message : "Playwright unavailable",
      };
    }
  }

  return {
    ok: false,
    adapter: "unavailable",
    error: "No headless browser renderer configured (set BROWSERLESS_URL or SIGNALLOOP_ENABLE_PLAYWRIGHT=1).",
  };
}

/**
 * Layer 4: Authorised External API / Feed Adapter detection
 * Converts known public API/feed endpoints (GitHub repo releases, Greenhouse/Lever job boards)
 * into clean structured JSON retrieval without scraping HTML.
 */
function resolveApiAdapterUrl(
  rawUrl: string,
  sourceType?: MonitoredSourceType
): { adapterKind: "github_releases" | "greenhouse_jobs" | "lever_jobs" | null; apiUrl: string; headers?: Record<string, string> } {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    // GitHub releases: https://github.com/owner/repo(/releases) -> https://api.github.com/repos/owner/repo/releases
    if (
      (host === "github.com" || host === "www.github.com") &&
      (sourceType === "github_releases" || /\/releases\/?$/i.test(parsed.pathname))
    ) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts.length >= 2) {
        const headers: Record<string, string> = {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        };
        if (process.env.GITHUB_TOKEN?.trim()) {
          headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
        }
        return {
          adapterKind: "github_releases",
          apiUrl: `https://api.github.com/repos/${parts[0]}/${parts[1]}/releases?per_page=8`,
          headers,
        };
      }
    }

    // Greenhouse public job board: boards.greenhouse.io/<slug>
    if (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") {
      const slug = parsed.pathname.split("/").filter(Boolean)[0];
      if (slug) {
        return {
          adapterKind: "greenhouse_jobs",
          apiUrl: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`,
        };
      }
    }

    // Lever public job board: jobs.lever.co/<slug>
    if (host === "jobs.lever.co") {
      const slug = parsed.pathname.split("/").filter(Boolean)[0];
      if (slug) {
        return {
          adapterKind: "lever_jobs",
          apiUrl: `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
        };
      }
    }
  } catch {
    // Fall through to standard HTTP fetch
  }
  return { adapterKind: null, apiUrl: rawUrl };
}

async function fetchForLocalTestServer(
  rawUrl: string,
  options?: { headers?: Record<string, string>; timeoutMs?: number; maxBytes?: number }
): Promise<SafeFetchResult> {
  const started = performance.now();
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      url: rawUrl,
      finalUrl: rawUrl,
      status: 0,
      contentType: "",
      body: "",
      latencyMs: 1,
      blockedReason: "SSRF_BLOCKED: Protocol not permitted.",
      error: "SSRF_BLOCKED: Protocol not permitted.",
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);
  const maxBytes = options?.maxBytes ?? 350_000;
  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      headers: {
        "User-Agent": "SignalLoop-LayeredMonitor/3.0 (public-change-check)",
        Accept: "text/html,application/json,application/xml,application/rss+xml,text/plain;q=0.9,*/*;q=0.5",
        ...(options?.headers ?? {}),
      },
      redirect: "follow",
      signal: controller.signal,
    });
    const buf = await res.arrayBuffer();
    const sliced = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
    const body = new TextDecoder("utf-8", { fatal: false }).decode(sliced);
    return {
      ok: res.ok,
      url: parsed.toString(),
      finalUrl: res.url || parsed.toString(),
      status: res.status,
      contentType: res.headers.get("content-type") || "",
      body,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      error: res.ok ? undefined : `Upstream returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      url: parsed.toString(),
      finalUrl: parsed.toString(),
      status: 0,
      contentType: "",
      body: "",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      error: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Full 6-layer ethical retrieval pipeline for a single monitored competitor source.
 */
export async function layeredRetrieve(
  rawUrl: string,
  options: LayeredRetrieveOptions
): Promise<LayeredRetrievalResult> {
  const started = performance.now();
  const layersAttempted: RetrievalLayerId[] = [];
  const category = options.category ?? mapSourceTypeToSignalCategory(options.sourceType);
  const allowLocalTest =
    options.allowLoopbackForLocalTest === true &&
    process.env.ASCENSION_TEST_LOOPBACK === "1" &&
    process.env.NODE_ENV !== "production";

  const fetcher: typeof safeFetchExternal =
    options.customFetcher ?? (allowLocalTest ? fetchForLocalTestServer : safeFetchExternal);

  // SSRF guard check (skipped ONLY for explicitly permitted local loopback test harnesses)
  if (!allowLocalTest && !options.customFetcher) {
    try {
      await assertSafeExternalUrl(rawUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "SSRF_BLOCKED";
      layersAttempted.push("1_http", "6_honest_health");
      return {
        ok: false,
        url: rawUrl,
        finalUrl: rawUrl,
        httpStatus: 0,
        contentType: "",
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        healthStatus: "ssrf_blocked",
        layerUsed: "6_honest_health",
        layersAttempted,
        canonicalText: "",
        contentHash: "",
        metadata: extractStructuredMetadata(""),
        snapshot: null,
        jsShellDetected: false,
        browserRenderAttempted: false,
        honestNote: msg,
        error: msg,
        ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
      };
    }
  }

  // Layer 4 check: does this URL map to an authorised public API adapter?
  const apiTarget = resolveApiAdapterUrl(rawUrl, options.sourceType);
  if (apiTarget.adapterKind) {
    layersAttempted.push("4_api_adapter");
    const apiRes = await fetcher(apiTarget.apiUrl, {
      headers: apiTarget.headers,
      timeoutMs: options.timeoutMs ?? 9000,
      maxBytes: options.maxBytes ?? 350_000,
    });

    if (apiRes.ok) {
      try {
        const parsedJson = JSON.parse(apiRes.body);
        const metadata = extractStructuredMetadata("", "application/json");
        let syntheticHtml = `<html><head><title>${options.competitor} (${apiTarget.adapterKind})</title></head><body>`;

        if (apiTarget.adapterKind === "github_releases" && Array.isArray(parsedJson)) {
          metadata.title = `${options.competitor} GitHub Releases`;
          metadata.githubReleases = parsedJson.slice(0, 8).map((r: Record<string, unknown>) => ({
            tag: String(r.tag_name ?? ""),
            name: String(r.name ?? r.tag_name ?? "Release"),
            publishedAt: r.published_at ? String(r.published_at) : undefined,
            bodyExcerpt: typeof r.body === "string" ? r.body.replace(/\s+/g, " ").trim().slice(0, 260) : undefined,
            url: typeof r.html_url === "string" ? r.html_url : rawUrl,
          }));
          metadata.changelogHeadings = metadata.githubReleases.map((r) => `${r.tag} — ${r.name}`);
          syntheticHtml += metadata.githubReleases
            .map((r) => `<h2>${r.tag} ${r.name}</h2><p>${r.bodyExcerpt || ""}</p>`)
            .join("\n");
        } else if (apiTarget.adapterKind === "greenhouse_jobs" && parsedJson && Array.isArray(parsedJson.jobs)) {
          metadata.title = `${options.competitor} Open Roles (Greenhouse)`;
          metadata.jobListings = parsedJson.jobs.slice(0, 25).map((j: Record<string, unknown>) => ({
            title: String(j.title ?? ""),
            location:
              j.location && typeof j.location === "object" && "name" in j.location
                ? String((j.location as Record<string, unknown>).name ?? "")
                : undefined,
            url: typeof j.absolute_url === "string" ? j.absolute_url : rawUrl,
          }));
          metadata.changelogHeadings = metadata.jobListings.slice(0, 12).map((j) => j.title);
          syntheticHtml += `<h1>${metadata.jobListings.length} Open Roles</h1>` +
            metadata.jobListings.map((j) => `<p>${j.title} ${j.location || ""}</p>`).join("\n");
        } else if (apiTarget.adapterKind === "lever_jobs" && Array.isArray(parsedJson)) {
          metadata.title = `${options.competitor} Open Roles (Lever)`;
          metadata.jobListings = parsedJson.slice(0, 25).map((j: Record<string, unknown>) => ({
            title: String(j.text ?? ""),
            department:
              j.categories && typeof j.categories === "object" && "team" in j.categories
                ? String((j.categories as Record<string, unknown>).team ?? "")
                : undefined,
            url: typeof j.hostedUrl === "string" ? j.hostedUrl : rawUrl,
          }));
          metadata.changelogHeadings = metadata.jobListings.slice(0, 12).map((j) => j.title);
          syntheticHtml += `<h1>${metadata.jobListings.length} Open Roles</h1>` +
            metadata.jobListings.map((j) => `<p>${j.title} ${j.department || ""}</p>`).join("\n");
        }

        syntheticHtml += "</body></html>";
        layersAttempted.push("5_normalized_diff");
        const { canonicalText, contentHash } = extractNormalizedCanonicalText("", metadata);
        const snap = parseHtmlSnapshot({
          url: rawUrl,
          competitor: options.competitor,
          category,
          html: syntheticHtml,
          httpStatus: apiRes.status,
        });
        snap.contentHash = contentHash;

        return {
          ok: true,
          url: rawUrl,
          finalUrl: apiRes.finalUrl,
          httpStatus: apiRes.status,
          contentType: apiRes.contentType,
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          healthStatus: "ok",
          layerUsed: "4_api_adapter",
          layersAttempted,
          canonicalText,
          contentHash,
          metadata,
          snapshot: snap,
          jsShellDetected: false,
          browserRenderAttempted: false,
          honestNote: `Retrieved structured data via authorised public API adapter (${apiTarget.adapterKind}).`,
          ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
        };
      } catch {
        // Fall through to Layer 1 HTTP fetch if JSON parse failed
      }
    }
  }

  // Layer 3A (Primary live web scrape when FIRECRAWL_API_KEY is configured):
  // SSRF-guarded Firecrawl scrape (8s timeout) for public web/pricing/changelog/docs pages,
  // with automatic fallback to Layer 1 direct SSRF-hardened HTTP fetch.
  const canUseFirecrawl =
    !allowLocalTest &&
    !options.customFetcher &&
    options.preferFirecrawl !== false &&
    isFirecrawlConfigured() &&
    options.sourceType !== "rss_feed" &&
    options.sourceType !== "github_releases";

  if (canUseFirecrawl) {
    layersAttempted.push("3_firecrawl");
    const fc = await scrapeWithFirecrawl(rawUrl, { timeoutMs: 8_000 });
    if (fc.ok && fc.html) {
      const fcBarrier = classifyAccessBarrier(fc.status ?? 200, fc.html);
      if (fcBarrier.blocked) {
        layersAttempted.push("6_honest_health");
        return {
          ok: false,
          url: rawUrl,
          finalUrl: fc.finalUrl || rawUrl,
          httpStatus: fc.status ?? 403,
          contentType: "text/html",
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          healthStatus: fcBarrier.healthStatus,
          layerUsed: "6_honest_health",
          layersAttempted,
          canonicalText: "",
          contentHash: "",
          metadata: extractStructuredMetadata(""),
          snapshot: null,
          jsShellDetected: false,
          browserRenderAttempted: true,
          honestNote: fcBarrier.honestNote,
          error: fcBarrier.honestNote,
          ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
        };
      }

      layersAttempted.push("2_structured_metadata", "5_normalized_diff");
      const metadata = extractStructuredMetadata(fc.html, "text/html");
      if (fc.title && !metadata.title) metadata.title = fc.title;
      const normalized = extractNormalizedCanonicalText(fc.html, metadata);
      const snapshot = parseHtmlSnapshot({
        url: fc.finalUrl || rawUrl,
        competitor: options.competitor,
        category,
        html: fc.html,
        httpStatus: fc.status ?? 200,
      });
      snapshot.contentHash = normalized.contentHash;
      if (metadata.title) snapshot.title = metadata.title;
      if (metadata.jsonLdOffers.length > 0) {
        const ldPrices = metadata.jsonLdOffers
          .filter((o) => o.price)
          .map((o) => `${o.currency === "INR" ? "₹" : o.currency === "EUR" ? "€" : "$"}${o.price}`);
        snapshot.extractedPrices = uniqueClean([...snapshot.extractedPrices, ...ldPrices], 18);
      }

      return {
        ok: true,
        url: rawUrl,
        finalUrl: fc.finalUrl || rawUrl,
        httpStatus: fc.status ?? 200,
        contentType: "text/html",
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        healthStatus: "ok",
        layerUsed: "3_firecrawl",
        layersAttempted,
        canonicalText: normalized.canonicalText,
        contentHash: normalized.contentHash,
        metadata,
        snapshot,
        jsShellDetected: false,
        browserRenderAttempted: true,
        honestNote: `Scraped via SSRF-guarded Firecrawl v1/scrape (${fc.latencyMs}ms) and extracted ${snapshot.extractedPrices.length} pricing token(s), ${snapshot.extractedHeadings.length} heading(s).`,
        ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
      };
    }
    // Firecrawl unavailable or timed out -> fall through cleanly to Layer 1 direct SSRF HTTP fetch
  }

  // Layer 1: SSRF-hardened standard HTTP fetch
  layersAttempted.push("1_http");
  const fetched = await fetcher(rawUrl, {
    timeoutMs: options.timeoutMs ?? 9000,
    maxBytes: options.maxBytes ?? 350_000,
  });

  if (fetched.blockedReason?.startsWith("SSRF_BLOCKED")) {
    layersAttempted.push("6_honest_health");
    return {
      ok: false,
      url: rawUrl,
      finalUrl: fetched.finalUrl,
      httpStatus: 0,
      contentType: "",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      healthStatus: "ssrf_blocked",
      layerUsed: "6_honest_health",
      layersAttempted,
      canonicalText: "",
      contentHash: "",
      metadata: extractStructuredMetadata(""),
      snapshot: null,
      jsShellDetected: false,
      browserRenderAttempted: false,
      honestNote: fetched.blockedReason,
      error: fetched.blockedReason,
      ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
    };
  }

  // Layer 6 Barrier Check BEFORE attempting any browser render (NEVER bypass WAF/CAPTCHA/paywall!)
  const barrier = classifyAccessBarrier(fetched.status, fetched.body || "");
  if (barrier.blocked) {
    layersAttempted.push("6_honest_health");
    return {
      ok: false,
      url: rawUrl,
      finalUrl: fetched.finalUrl,
      httpStatus: fetched.status,
      contentType: fetched.contentType,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      healthStatus: barrier.healthStatus,
      layerUsed: "6_honest_health",
      layersAttempted,
      canonicalText: "",
      contentHash: "",
      metadata: extractStructuredMetadata(""),
      snapshot: null,
      jsShellDetected: false,
      browserRenderAttempted: false,
      honestNote: barrier.honestNote,
      error: fetched.error || barrier.honestNote,
      ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
    };
  }

  if (!fetched.ok) {
    layersAttempted.push("6_honest_health");
    return {
      ok: false,
      url: rawUrl,
      finalUrl: fetched.finalUrl,
      httpStatus: fetched.status,
      contentType: fetched.contentType,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      healthStatus: "source_error",
      layerUsed: "6_honest_health",
      layersAttempted,
      canonicalText: "",
      contentHash: "",
      metadata: extractStructuredMetadata(""),
      snapshot: null,
      jsShellDetected: false,
      browserRenderAttempted: false,
      honestNote: fetched.error || `Source returned HTTP ${fetched.status}.`,
      error: fetched.error || `HTTP ${fetched.status}`,
      ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
    };
  }

  // Layer 2: Structured Metadata Extraction (JSON-LD, OpenGraph, pricing tables, changelog headings, RSS/Atom)
  layersAttempted.push("2_structured_metadata");
  let activeBody = fetched.body;
  let layerUsed: RetrievalLayerId = "2_structured_metadata";
  let metadata = extractStructuredMetadata(activeBody, fetched.contentType);
  let normalized = extractNormalizedCanonicalText(activeBody, metadata);

  // If XML RSS/Atom feed succeeded directly, mark layer as 4_api_adapter
  if (metadata.feedItems.length > 0) {
    layersAttempted.push("4_api_adapter");
    layerUsed = "4_api_adapter";
  }

  // Layer 3: Browser rendering adapter for legitimate JS-heavy public pages ONLY (never WAF/CAPTCHA)
  const jsShellDetected = metadata.feedItems.length === 0 && detectJsHeavySpaShell(activeBody, normalized.canonicalText);
  let browserRenderAttempted = false;
  let healthStatus: SourceHealthStatus = "ok";
  let honestNote =
    layerUsed === "4_api_adapter"
      ? `Parsed ${metadata.feedItems.length} RSS/Atom feed item(s) cleanly.`
      : `Extracted structured metadata (${metadata.jsonLdOffers.length} JSON-LD offer(s), ${metadata.pricingRows.length} pricing row(s), ${metadata.changelogHeadings.length} heading(s)).`;

  if (jsShellDetected) {
    browserRenderAttempted = true;
    layersAttempted.push("3_browser_render");
    const renderer = options.customBrowserRenderer ?? defaultBrowserRenderAdapter;
    const rendered = await renderer(fetched.finalUrl, { timeoutMs: options.timeoutMs ?? 12_000 });
    if (rendered.ok && rendered.html) {
      // Re-check rendered HTML for CAPTCHA/paywall honestly
      const postBarrier = classifyAccessBarrier(rendered.status ?? 200, rendered.html);
      if (postBarrier.blocked) {
        layersAttempted.push("6_honest_health");
        return {
          ok: false,
          url: rawUrl,
          finalUrl: rendered.finalUrl || fetched.finalUrl,
          httpStatus: rendered.status ?? fetched.status,
          contentType: "text/html",
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          healthStatus: postBarrier.healthStatus,
          layerUsed: "6_honest_health",
          layersAttempted,
          canonicalText: "",
          contentHash: "",
          metadata: extractStructuredMetadata(""),
          snapshot: null,
          jsShellDetected: true,
          browserRenderAttempted: true,
          honestNote: postBarrier.honestNote,
          error: postBarrier.honestNote,
          ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
        };
      }
      activeBody = rendered.html;
      metadata = extractStructuredMetadata(activeBody, "text/html");
      normalized = extractNormalizedCanonicalText(activeBody, metadata);
      layerUsed = "3_browser_render";
      honestNote = `Rendered public JS application via ${rendered.adapter} browser adapter and extracted normalized text.`;
    } else {
      healthStatus = "degraded_js_shell";
      honestNote = `Public page rendered as a client-side JS shell with minimal static HTML (${rendered.error || "no browser renderer configured"}). Configure BROWSERLESS_URL or monitor an RSS/changelog feed for full coverage.`;
    }
  }

  // Layer 5: Normalized snapshot construction
  layersAttempted.push("5_normalized_diff");
  const snapshot = parseHtmlSnapshot({
    url: fetched.finalUrl,
    competitor: options.competitor,
    category,
    html:
      metadata.feedItems.length > 0
        ? `<html><head><title>${metadata.title || options.competitor}</title></head><body>${metadata.feedItems
            .map((i) => `<h2>${i.title}</h2><p>${i.summary || ""}</p>`)
            .join("\n")}</body></html>`
        : activeBody,
    httpStatus: fetched.status,
  });

  // Override contentHash with our noise-stripped canonical SHA-256 hash
  snapshot.contentHash = normalized.contentHash;
  if (metadata.title) snapshot.title = metadata.title;
  if (metadata.jsonLdOffers.length > 0) {
    const ldPrices = metadata.jsonLdOffers
      .filter((o) => o.price)
      .map((o) => `${o.currency === "INR" ? "₹" : o.currency === "EUR" ? "€" : "$"}${o.price}`);
    snapshot.extractedPrices = uniqueClean([...snapshot.extractedPrices, ...ldPrices], 18);
  }
  if (metadata.changelogHeadings.length > 0 && snapshot.extractedHeadings.length === 0) {
    snapshot.extractedHeadings = metadata.changelogHeadings.slice(0, 14);
  }

  return {
    ok: true,
    url: rawUrl,
    finalUrl: fetched.finalUrl,
    httpStatus: fetched.status,
    contentType: fetched.contentType,
    latencyMs: Math.max(1, Math.round(performance.now() - started)),
    healthStatus,
    layerUsed,
    layersAttempted,
    canonicalText: normalized.canonicalText,
    contentHash: normalized.contentHash,
    metadata,
    snapshot,
    jsShellDetected,
    browserRenderAttempted,
    honestNote,
    ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false },
  };
}

function setDelta(prev: string[], next: string[]): { added: string[]; removed: string[] } {
  const pSet = new Set(prev.map((x) => x.toLowerCase()));
  const nSet = new Set(next.map((x) => x.toLowerCase()));
  return {
    added: next.filter((x) => !pSet.has(x.toLowerCase())),
    removed: prev.filter((x) => !nSet.has(x.toLowerCase())),
  };
}

/**
 * Layer 5 Semantic Snapshot Differ:
 * Compares previous vs current canonical snapshots and emits materiality score,
 * categorized deltas, and CompetitorSnapshotItem[] ready for War Room / Battlecards.
 */
export function computeSemanticSnapshotDiff(params: {
  competitor: string;
  url: string;
  category: SignalCategory;
  previousText: string;
  previousHash: string;
  previousSnapshot?: Partial<LiveSnapshotRecord> | null;
  currentText: string;
  currentHash: string;
  currentSnapshot: LiveSnapshotRecord;
  currentMetadata?: ExtractedStructuredMetadata;
}): SemanticSnapshotDiff {
  const hashChanged = params.previousHash !== params.currentHash;

  const prevPrices = params.previousSnapshot?.extractedPrices ?? [];
  const prevHeadings = params.previousSnapshot?.extractedHeadings ?? [];
  const prevCaps = [
    ...(params.previousSnapshot?.securityKeywords ?? []),
    ...(params.previousSnapshot?.featureKeywords ?? []),
  ];
  const currCaps = [
    ...params.currentSnapshot.securityKeywords,
    ...params.currentSnapshot.featureKeywords,
  ];

  const priceDelta = setDelta(prevPrices, params.currentSnapshot.extractedPrices);
  const headingDelta = setDelta(prevHeadings, params.currentSnapshot.extractedHeadings);
  const capDelta = setDelta(prevCaps, currCaps);

  const normLines = (text: string) =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 10);
  const prevLineSet = new Set(normLines(params.previousText).map((l) => l.toLowerCase()));
  const currLines = normLines(params.currentText);
  const prevLines = normLines(params.previousText);
  const currLineSet = new Set(currLines.map((l) => l.toLowerCase()));

  const addedLines = currLines.filter((l) => !prevLineSet.has(l.toLowerCase())).slice(0, 12);
  const removedLines = prevLines.filter((l) => !currLineSet.has(l.toLowerCase())).slice(0, 12);

  const addedFeedOrReleaseItems = [
    ...(params.currentMetadata?.feedItems ?? [])
      .filter((i) => !prevLineSet.has(`feed: ${i.title}${i.summary ? ` — ${i.summary}` : ""}`.toLowerCase()))
      .map((i) => i.title),
    ...(params.currentMetadata?.githubReleases ?? [])
      .filter((r) => !prevLineSet.has(`release ${r.tag}: ${r.name}${r.bodyExcerpt ? ` — ${r.bodyExcerpt}` : ""}`.toLowerCase()))
      .map((r) => `${r.tag}: ${r.name}`),
  ].slice(0, 8);

  const wordCountDelta =
    params.currentSnapshot.wordCount - (params.previousSnapshot?.wordCount ?? params.currentSnapshot.wordCount);

  const changed =
    hashChanged ||
    priceDelta.added.length > 0 ||
    priceDelta.removed.length > 0 ||
    headingDelta.added.length > 0 ||
    headingDelta.removed.length > 0 ||
    capDelta.added.length > 0 ||
    capDelta.removed.length > 0 ||
    addedLines.length > 0 ||
    removedLines.length > 0;

  if (!changed) {
    return {
      changed: false,
      hashChanged: false,
      materialityScore: 0,
      severity: "none",
      changeCategories: [],
      addedPrices: [],
      removedPrices: [],
      addedHeadings: [],
      removedHeadings: [],
      addedCapabilities: [],
      removedCapabilities: [],
      addedLines: [],
      removedLines: [],
      addedFeedOrReleaseItems: [],
      wordCountDelta: 0,
      diffSummary: "No material or textual changes detected (identical normalized SHA-256 fingerprint).",
      evidenceExcerpt: params.currentText.slice(0, 320),
      generatedSignals: [],
    };
  }

  const changeCategories = new Set<SignalCategory>();
  let score = 15;

  if (priceDelta.added.length > 0 || priceDelta.removed.length > 0) {
    changeCategories.add("pricing");
    score += 48;
  }
  if (capDelta.added.length > 0 || capDelta.removed.length > 0) {
    const isSecurityGate = [...capDelta.added, ...capDelta.removed].some((c) =>
      /soc\s*2|saml|sso|hipaa|enterprise|audit|sla|rbac/i.test(c)
    );
    changeCategories.add(isSecurityGate ? "packaging" : params.category);
    score += isSecurityGate ? 34 : 26;
  }
  if (addedFeedOrReleaseItems.length > 0) {
    changeCategories.add("changelog");
    score += 28;
  }

  const combinedChangedText = [...addedLines, ...removedLines, ...headingDelta.added].join(" ");
  const highSignalRegex =
    /\b(price|pricing|per\s*seat|seat\s*minimum|enterprise\s*tier|saml|sso|soc\s*2|ai\s*copilot|ai\s*agent|mcp|deprecated|outage|sla|ga\b|generally\s*available|hiring|vp\s+|staff\s+ai)\b/i;
  const cosmeticRegex =
    /\b(favicon|font|copyright|cookie\s*banner|logo\s*color|blog\s*redesign|footer\s*link|holiday\s*banner)\b/i;

  if (highSignalRegex.test(combinedChangedText)) {
    score += 22;
    if (changeCategories.size === 0) changeCategories.add(params.category);
  } else if (cosmeticRegex.test(combinedChangedText) && priceDelta.added.length === 0 && capDelta.added.length === 0) {
    score = Math.min(score, 28);
  }

  if (headingDelta.added.length > 0 || headingDelta.removed.length > 0) {
    score += 12;
  }
  if (Math.abs(wordCountDelta) >= 40) {
    score += 8;
  }

  const materialityScore = Math.max(0, Math.min(98, Math.round(score)));
  const severity: SemanticSnapshotDiff["severity"] =
    materialityScore >= 80
      ? "critical"
      : materialityScore >= 60
        ? "high"
        : materialityScore >= 40
          ? "moderate"
          : "cosmetic_noise";

  const generatedSignals: CompetitorSnapshotItem[] = [];
  const detectedAt = params.currentSnapshot.capturedAt;
  const pathname = (() => {
    try {
      return new URL(params.url).pathname || "/";
    } catch {
      return "/";
    }
  })();

  if (priceDelta.added.length > 0 || priceDelta.removed.length > 0) {
    generatedSignals.push({
      id: `diff-price-${params.currentHash.slice(0, 8)}`,
      competitor: params.competitor,
      category: "pricing",
      field: `Verified Pricing Shift (${pathname})`,
      baselineValue:
        priceDelta.removed.length > 0
          ? priceDelta.removed.slice(0, 4).join(", ")
          : prevPrices.slice(0, 4).join(", ") || "Prior pricing baseline",
      currentValue:
        priceDelta.added.length > 0
          ? priceDelta.added.slice(0, 4).join(", ")
          : params.currentSnapshot.extractedPrices.slice(0, 4).join(", ") || "Pricing tokens updated",
      detectedAt,
      evidenceSnippet: `Verified SHA-256 diff (${params.previousHash.slice(0, 8)} -> ${params.currentHash.slice(0, 8)}) on ${params.url}. Added pricing: [${priceDelta.added.join(", ") || "none"}]; Removed: [${priceDelta.removed.join(", ") || "none"}].`,
      sourceUrl: params.url,
    });
  }

  if (capDelta.added.length > 0 || capDelta.removed.length > 0) {
    const isPackaging = [...capDelta.added, ...capDelta.removed].some((k) =>
      /soc\s*2|saml|sso|hipaa|enterprise|audit|sla|rbac/i.test(k)
    );
    generatedSignals.push({
      id: `diff-cap-${params.currentHash.slice(0, 8)}`,
      competitor: params.competitor,
      category: isPackaging ? "packaging" : params.category,
      field: isPackaging ? `Enterprise Tier & Security Packaging (${pathname})` : `Capability & Feature Shift (${pathname})`,
      baselineValue:
        capDelta.removed.length > 0
          ? `Removed: ${capDelta.removed.join(", ")}`
          : prevCaps.slice(0, 5).join(", ") || "Baseline capabilities",
      currentValue:
        capDelta.added.length > 0
          ? `Newly detected: ${capDelta.added.join(", ")}`
          : `Changed capabilities (${capDelta.removed.join(", ")})`,
      detectedAt,
      evidenceSnippet: `Verified capability diff on ${params.url}: +[${capDelta.added.join(", ") || "none"}] / -[${capDelta.removed.join(", ") || "none"}].`,
      sourceUrl: params.url,
    });
  }

  if (generatedSignals.length === 0 && (addedLines.length > 0 || headingDelta.added.length > 0 || addedFeedOrReleaseItems.length > 0)) {
    generatedSignals.push({
      id: `diff-text-${params.currentHash.slice(0, 8)}`,
      competitor: params.competitor,
      category: params.category,
      field: `Verified Content Update (${pathname})`,
      baselineValue:
        headingDelta.removed.slice(0, 2).join(" | ") ||
        removedLines[0]?.slice(0, 120) ||
        `Prior snapshot (${params.previousHash.slice(0, 8)})`,
      currentValue:
        addedFeedOrReleaseItems.slice(0, 2).join(" | ") ||
        headingDelta.added.slice(0, 2).join(" | ") ||
        addedLines[0]?.slice(0, 120) ||
        `Updated snapshot (${params.currentHash.slice(0, 8)})`,
      detectedAt,
      evidenceSnippet: `Verified content diff (${params.previousHash.slice(0, 8)} -> ${params.currentHash.slice(0, 8)}) on ${params.url}: ${addedLines.slice(0, 2).join(" | ")}`,
      sourceUrl: params.url,
    });
  }

  const parts: string[] = [];
  if (priceDelta.added.length || priceDelta.removed.length) {
    parts.push(`Pricing changed (+${priceDelta.added.join(", ") || "0"} / -${priceDelta.removed.join(", ") || "0"})`);
  }
  if (capDelta.added.length || capDelta.removed.length) {
    parts.push(`Capabilities/packaging shifted (+${capDelta.added.join(", ") || "0"} / -${capDelta.removed.join(", ") || "0"})`);
  }
  if (addedFeedOrReleaseItems.length > 0) {
    parts.push(`New release/feed entries: ${addedFeedOrReleaseItems.slice(0, 2).join("; ")}`);
  }
  if (headingDelta.added.length > 0) {
    parts.push(`New headings: ${headingDelta.added.slice(0, 2).join("; ")}`);
  }
  if (parts.length === 0) {
    parts.push(`${addedLines.length} line(s) added, ${removedLines.length} line(s) removed`);
  }

  return {
    changed: true,
    hashChanged,
    materialityScore,
    severity,
    changeCategories: [...changeCategories],
    addedPrices: priceDelta.added,
    removedPrices: priceDelta.removed,
    addedHeadings: headingDelta.added,
    removedHeadings: headingDelta.removed,
    addedCapabilities: capDelta.added,
    removedCapabilities: capDelta.removed,
    addedLines,
    removedLines,
    addedFeedOrReleaseItems,
    wordCountDelta,
    diffSummary: parts.join(" • "),
    evidenceExcerpt: (addedLines.slice(0, 3).join(" | ") || params.currentText.slice(0, 360)).slice(0, 500),
    generatedSignals,
  };
}

/**
 * Convenience wrapper comparing two LayeredRetrievalResult objects directly.
 */
export function diffLayeredSnapshots(
  previous: LayeredRetrievalResult,
  current: LayeredRetrievalResult,
  competitor: string,
  category: SignalCategory = "pricing"
): SemanticSnapshotDiff {
  if (!current.snapshot) {
    return {
      changed: false,
      hashChanged: false,
      materialityScore: 0,
      severity: "none",
      changeCategories: [],
      addedPrices: [],
      removedPrices: [],
      addedHeadings: [],
      removedHeadings: [],
      addedCapabilities: [],
      removedCapabilities: [],
      addedLines: [],
      removedLines: [],
      addedFeedOrReleaseItems: [],
      wordCountDelta: 0,
      diffSummary: "Current retrieval produced no snapshot to diff.",
      evidenceExcerpt: current.honestNote || "",
      generatedSignals: [],
    };
  }
  return computeSemanticSnapshotDiff({
    competitor,
    url: current.finalUrl || current.url,
    category,
    previousText: previous.canonicalText,
    previousHash: previous.contentHash,
    previousSnapshot: previous.snapshot,
    currentText: current.canonicalText,
    currentHash: current.contentHash,
    currentSnapshot: current.snapshot,
    currentMetadata: current.metadata,
  });
}
