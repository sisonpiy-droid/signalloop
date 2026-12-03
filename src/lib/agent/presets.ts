// SignalLoop V3 — Strict Empty-Workspace Policy (Section 3)
// ZERO invented competitor developments, zero fake companies, zero fake signals.
// New customer workspaces start cleanly: Add your company -> Add competitors ->
// Select monitoring sources -> Start monitoring -> Receive verified changes.

import type { CompanyConstraints, MarketPreset } from "./types";
import type { MonitoredSourceType } from "./layeredFetch";

/**
 * Production customer workspaces ship with ZERO fabricated market presets or invented rival signals.
 */
export const MARKET_PRESETS: MarketPreset[] = [];

export const DEFAULT_EMPTY_CONSTRAINTS: CompanyConstraints = {
  companyName: "",
  stage: "Seed",
  priority: "Balanced",
  runwayMonths: 18,
  teamSize: 10,
  primaryKpi: "",
  targetSegment: "",
  productPositioning: "",
  debateFocusNote: "",
};

export interface SourceCoverageTemplate {
  sourceType: MonitoredSourceType;
  label: string;
  pathHint: string;
  description: string;
  defaultCadenceMinutes: number;
}

/**
 * Clean source-category taxonomy for competitor onboarding (contains zero fake companies or URLs).
 */
export const SOURCE_COVERAGE_CATALOG: SourceCoverageTemplate[] = [
  {
    sourceType: "pricing",
    label: "Pricing & Packaging",
    pathHint: "/pricing",
    description: "Track per-seat rates, tier thresholds, enterprise gates, and usage limits.",
    defaultCadenceMinutes: 720,
  },
  {
    sourceType: "changelog",
    label: "Product Changelog",
    pathHint: "/changelog",
    description: "Detect GA launches, deprecations, API updates, and new feature tiers.",
    defaultCadenceMinutes: 720,
  },
  {
    sourceType: "website",
    label: "Homepage & Positioning",
    pathHint: "/",
    description: "Capture ICP positioning shifts, category messaging, and headline claims.",
    defaultCadenceMinutes: 1440,
  },
  {
    sourceType: "docs",
    label: "Documentation & Security",
    pathHint: "/docs",
    description: "Monitor API capabilities, SOC 2 / SAML SSO docs, and SLA guarantees.",
    defaultCadenceMinutes: 1440,
  },
  {
    sourceType: "jobs",
    label: "Careers & Hiring (Greenhouse/Lever/Public)",
    pathHint: "/careers",
    description: "Spot strategic capability investments via public job board postings.",
    defaultCadenceMinutes: 1440,
  },
  {
    sourceType: "reviews",
    label: "Public Reviews & Status",
    pathHint: "/status",
    description: "Track public status pages, incident feeds, and accessible review summaries.",
    defaultCadenceMinutes: 720,
  },
  {
    sourceType: "press",
    label: "Press & Newsroom",
    pathHint: "/newsroom",
    description: "Monitor public announcements, partnerships, and funding disclosures.",
    defaultCadenceMinutes: 1440,
  },
  {
    sourceType: "github_releases",
    label: "GitHub Releases (Official API)",
    pathHint: "https://github.com/<org>/<repo>/releases",
    description: "Structured release tracking via official GitHub Releases REST API.",
    defaultCadenceMinutes: 720,
  },
  {
    sourceType: "rss_feed",
    label: "RSS / Atom Feed",
    pathHint: "/feed.xml",
    description: "Reliable structured monitoring via official RSS or Atom feeds (WAF-resilient).",
    defaultCadenceMinutes: 720,
  },
];

export function getPresetById(id: string): MarketPreset | undefined {
  return MARKET_PRESETS.find((p) => p.id === id);
}
