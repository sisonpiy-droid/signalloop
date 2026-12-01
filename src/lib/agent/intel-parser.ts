import type { CompetitorSnapshotItem, SignalCategory } from "./types";

function inferCategoryFromText(text: string, fallback: SignalCategory): SignalCategory {
  if (/\b(\$\d|₹\d|€\d|price\s*hike|per\s*seat|mdr|overage|surcharge|fee\s*hike|billing|pricing)\b/i.test(text)) {
    return "pricing";
  }
  if (/\b(soc\s*2|saml|sso|enterprise\s*tier|seat\s*minimum|audit\s*log|paywall|free\s*tier|gated)\b/i.test(text)) {
    return "packaging";
  }
  if (/\b(outage|downtime|p0|p1|5xx|webhook\s*drop|sla\s*breach|degraded|incident)\b/i.test(text)) {
    return "outage";
  }
  if (/\b(g2|trustpilot|1-star|review|churn|switching\s*away|support\s*sla|reddit|billing\s*dispute)\b/i.test(text)) {
    return "reviews";
  }
  if (/\b(hiring|careers|staff\s*ai|principal\s*ml|enterprise\s*ae|solution\s*architect|vp\s*engineering)\b/i.test(text)) {
    return "hiring";
  }
  if (/\b(logo|favicon|font\s*change|blog\s*redesign|award\s*badge|cookie\s*banner|podcast|retreat|typo)\b/i.test(text)) {
    return "marketing";
  }
  if (/\b(changelog|released|shipped|ga\b|sdk|mcp|api|latency|ttfb|copilot)\b/i.test(text)) {
    return "changelog";
  }
  return fallback;
}

/**
 * Structures raw pasted competitive intelligence (release notes, pricing text, G2 reviews,
 * or Slack notes — either before-vs-after or raw signal lines) into CompetitorSnapshotItem[].
 * Client-safe pure TypeScript (zero Node built-ins).
 */
export function structureRawIntelText(params: {
  competitor: string;
  defaultCategory: SignalCategory;
  fieldLabel?: string;
  rawText: string;
  baselineText?: string;
  sourceUrl?: string;
}): CompetitorSnapshotItem[] {
  const competitor = params.competitor.trim() || "Tracked Competitor";
  const raw = (params.rawText ?? "").trim();
  const base = (params.baselineText ?? "").trim();
  if (!raw) return [];

  const now = new Date().toISOString();

  if (base) {
    const inferred = inferCategoryFromText(`${base} ${raw}`, params.defaultCategory);
    return [
      {
        id: `ingest-diff-${Date.now().toString(36)}`,
        competitor,
        category: inferred,
        field: params.fieldLabel?.trim() || `${competitor} Competitive Diff`,
        baselineValue: base.slice(0, 260),
        currentValue: raw.slice(0, 260),
        detectedAt: now,
        evidenceSnippet: `Structured from pasted before/after competitive intel (${base.length} -> ${raw.length} chars).`,
        sourceUrl: params.sourceUrl?.trim() || undefined,
      },
    ];
  }

  const lines = raw
    .split(/\r?\n+/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 12);

  const chunks = lines.length > 0 ? lines.slice(0, 8) : [raw];

  return chunks.map((line, idx) => {
    const arrowMatch = line.match(/^(.*?):\s*(.+?)\s*(?:->|→)\s*(.+)$/);
    const fromToMatch = line.match(/from\s+([^,;]+?)\s+to\s+([^,;]+)/i);

    let field = params.fieldLabel?.trim() || `Ingested Intel #${idx + 1}`;
    let baselineValue = "Prior observed baseline";
    let currentValue = line.slice(0, 220);

    if (arrowMatch) {
      field = arrowMatch[1].trim().slice(0, 80);
      baselineValue = arrowMatch[2].trim().slice(0, 140);
      currentValue = arrowMatch[3].trim().slice(0, 180);
    } else if (fromToMatch) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 2 && colonIdx < 64) {
        field = line.slice(0, colonIdx).trim();
      }
      baselineValue = fromToMatch[1].trim();
      currentValue = fromToMatch[2].trim();
    } else {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 2 && colonIdx < 64) {
        field = line.slice(0, colonIdx).trim();
        currentValue = line.slice(colonIdx + 1).trim();
      }
    }

    const category = inferCategoryFromText(`${field} ${line}`, params.defaultCategory);

    return {
      id: `ingest-${Date.now().toString(36)}-${idx + 1}`,
      competitor,
      category,
      field,
      baselineValue,
      currentValue,
      detectedAt: now,
      evidenceSnippet: line.slice(0, 280),
      sourceUrl: params.sourceUrl?.trim() || undefined,
    };
  });
}
