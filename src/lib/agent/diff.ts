import { assertSafeExternalUrl } from "./security";
import type {
  CompetitorSnapshotItem,
  DiffChangeType,
  LiveUrlTarget,
  StructuredDiff,
} from "./types";

function extractPrimaryNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  // Prefer currency, percentage, latency, or rating numbers
  const priorityMatch = cleaned.match(
    /(?:₹|\$|€|£)?\s*(-?\d+(?:\.\d+)?)\s*(?:%|x|ms|s|★|\/mo|\/seat|\/min|bps|cr|k|m)?/i
  );
  if (!priorityMatch) return null;
  const parsed = Number.parseFloat(priorityMatch[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function classifyChangeType(
  before: string,
  after: string,
  deltaPercent: number | null
): DiffChangeType {
  const b = before.trim().toLowerCase();
  const a = after.trim().toLowerCase();

  if (!b || b === "none" || b === "n/a" || b === "not offered" || b === "absent") {
    return "added";
  }
  if (!a || a === "none" || a === "removed" || a === "deprecated" || a === "discontinued") {
    return "removed";
  }
  if (deltaPercent !== null && Math.abs(deltaPercent) >= 80) {
    return "spike";
  }
  if (/\b(spike|surge|outage|incident|3x|4x|5x)\b/i.test(a)) {
    return "spike";
  }
  return "modified";
}

function buildDeltaSummary(
  field: string,
  before: string,
  after: string,
  deltaPercent: number | null,
  changeType: DiffChangeType
): string {
  if (changeType === "added") {
    return `Newly introduced ${field}: "${after}"`;
  }
  if (changeType === "removed") {
    return `Removed / sunset ${field} (was "${before}")`;
  }
  if (deltaPercent !== null && deltaPercent !== 0) {
    const sign = deltaPercent > 0 ? "+" : "";
    const verb =
      changeType === "spike"
        ? "sharp spike"
        : deltaPercent > 0
          ? "increase"
          : "reduction";
    return `${sign}${deltaPercent.toFixed(1)}% ${verb} in ${field} (${before} -> ${after})`;
  }
  return `Changed ${field} from "${before}" to "${after}"`;
}

export function computeStructuredDiffs(
  snapshots: CompetitorSnapshotItem[]
): StructuredDiff[] {
  const diffs: StructuredDiff[] = [];

  for (const item of snapshots) {
    const before = (item.baselineValue ?? "").trim();
    const after = (item.currentValue ?? "").trim();

    // Skip unchanged items
    if (before.toLowerCase() === after.toLowerCase()) {
      continue;
    }

    const numBefore = extractPrimaryNumber(before);
    const numAfter = extractPrimaryNumber(after);

    let deltaPercent: number | null = null;
    if (
      numBefore !== null &&
      numAfter !== null &&
      numBefore !== 0 &&
      Math.abs(numAfter - numBefore) > 1e-9
    ) {
      deltaPercent = Number((((numAfter - numBefore) / Math.abs(numBefore)) * 100).toFixed(1));
    }

    const changeType = classifyChangeType(before, after, deltaPercent);
    const deltaSummary = buildDeltaSummary(
      item.field,
      before,
      after,
      deltaPercent,
      changeType
    );

    diffs.push({
      id: item.id,
      competitor: item.competitor,
      category: item.category,
      field: item.field,
      before,
      after,
      deltaSummary,
      deltaPercent,
      changeType,
      sourceUrl: item.sourceUrl,
      evidenceSnippet: item.evidenceSnippet,
      detectedAt: item.detectedAt || new Date().toISOString(),
    });
  }

  return diffs;
}

function stripHtmlToSummary(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Extract pricing or feature-rich snippets if present
  const signalMatch = cleaned.match(
    /(.{0,90}(?:\$\d+|₹\d+|pricing|enterprise|plan|api|release|changelog|uptime).{0,110})/i
  );
  if (signalMatch) {
    return `${title ? `${title} — ` : ""}${signalMatch[1].trim()}`.slice(0, 220);
  }
  return `${title ? `${title} — ` : ""}${cleaned.slice(0, 180)}`.trim();
}

export async function fetchLiveUrlSnapshot(
  target: LiveUrlTarget,
  index = 0
): Promise<CompetitorSnapshotItem | null> {
  const safety = await assertSafeExternalUrl(target.url);
  if (!safety.ok) {
    return null;
  }
  const rawUrl = safety.url.toString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(rawUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "SignalLoop-Watcher/1.0 (+https://signalloop.dev)",
        Accept: "text/html,application/json,text/plain;q=0.9",
      },
    });

    if (!res.ok) {
      return {
        id: `live-url-${index + 1}`,
        competitor: target.competitor || new URL(rawUrl).hostname,
        category: target.category || "changelog",
        field: `Live URL Snapshot (${new URL(rawUrl).hostname})`,
        baselineValue: target.baselineText?.trim() || "HTTP 200 baseline snapshot",
        currentValue: `HTTP ${res.status} response on watched endpoint`,
        detectedAt: new Date().toISOString(),
        evidenceSnippet: `Watcher polled ${rawUrl} and received HTTP ${res.status}; endpoint change or access restriction detected.`,
        sourceUrl: rawUrl,
      };
    }

    const body = await res.text();
    const extracted = stripHtmlToSummary(body);
    return {
      id: `live-url-${index + 1}`,
      competitor: target.competitor || new URL(rawUrl).hostname,
      category: target.category || "pricing",
      field: `Live Page Snapshot (${new URL(rawUrl).pathname || "/"})`,
      baselineValue:
        target.baselineText?.trim() || "Previous baseline snapshot (archived)",
      currentValue: extracted || "Empty page body",
      detectedAt: new Date().toISOString(),
      evidenceSnippet: `Live HTTP 200 capture from ${rawUrl} (${body.length} bytes parsed).`,
      sourceUrl: rawUrl,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
