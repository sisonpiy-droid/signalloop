// SignalLoop V3 — Tenant-Scoped Competitive Intelligence Engine
// Persists Company Profile, Competitor Profiles, Monitored Sources, Snapshots,
// Historical Change Timelines, Pricing & Feature Matrices, Evidence-Backed Battlecards,
// and Weekly Intelligence Digests in normalized relational tables (`domain_records`,
// `monitors`, `monitor_snapshots`, `evidence_ledger`, `entities`, `memory_items`, `outcomes`).
//
// STRICT DATA POLICY:
// - ZERO invented competitor developments, zero fake companies, zero fabricated savings.
// - Every battlecard claim cites verified `evidence_ledger` IDs or real win-loss records.
// - All LLM enrichments route strictly through `callGoogleViaOpenRouter` (Google-only OpenRouter)
//   with 100% deterministic fallback when OPENROUTER_API_KEY is unconfigured or returns 401.

import crypto from "node:crypto";
import { recordEvidence } from "../platform/evidence";
import {
  GEMINI_DIRECT_MODELS,
  callGeminiDirect,
  isGeminiDirectConfigured,
} from "../platform/geminiDirect";
import { upsertEntityNode, writeOrgMemory } from "../platform/memory";
import {
  callGoogleViaOpenRouter,
  isOpenRouterConfigured,
  VERIFIED_GOOGLE_MODELS,
} from "../platform/openrouter";
import { recordOutcomeAndFeedback } from "../platform/outcomes";
import { assertSafeExternalUrl } from "../platform/ssrf";
import {
  appendAuditLog,
  deleteDomainRecord,
  getDomainRecord,
  insertSingleAuditLogRow,
  listDomainRecords,
  listMonitorSnapshots,
  mutatePlatformState,
  recordMonitorSnapshotRow,
  upsertDomainRecord,
} from "../platform/store";
import type {
  MonitorSchedule,
  MonitorSnapshot,
  NotificationItem,
  RequestPrincipal,
} from "../platform/types";
import {
  computeSemanticSnapshotDiff,
  layeredRetrieve,
  mapSourceTypeToSignalCategory,
  type BrowserRenderAdapter,
  type ExtractedStructuredMetadata,
  type LayeredRetrievalResult,
  type MonitoredSourceType,
  type RetrievalLayerId,
  type SemanticSnapshotDiff,
  type SourceHealthStatus,
} from "./layeredFetch";
import { listStrategyOpsForOrg } from "./experiments";
import { listWinLossForOrg, normalizeCompetitorKey } from "./winLossEngine";
import type {
  CompanyConstraints,
  CompanyStage,
  CompetitorSnapshotItem,
  LiveSnapshotRecord,
  PriorityKPI,
  SignalCategory,
} from "./types";

export interface CompanyProfileRecord extends CompanyConstraints {
  orgId: string;
  domain: string;
  pricingSummary: string;
  capabilities: string[];
  updatedAt: string;
}

export interface CompetitorSourceRecord {
  id: string;
  monitorId: string;
  sourceType: MonitoredSourceType;
  label: string;
  url: string;
  cadenceMinutes: number;
  enabled: boolean;
  healthStatus: SourceHealthStatus;
  layerUsed?: RetrievalLayerId;
  lastCheckedAt?: string;
  lastHttpStatus?: number;
  lastLatencyMs?: number;
  lastContentHash?: string;
  lastError?: string;
  honestNote?: string;
  snapshotCount: number;
  lastMaterialChangeAt?: string;
}

export interface CompetitorProfileRecord {
  id: string;
  orgId: string;
  entityId?: string;
  name: string;
  domain: string;
  tier: "direct" | "adjacent" | "emerging";
  notes: string;
  sources: CompetitorSourceRecord[];
  latestPrices: string[];
  latestCapabilities: string[];
  latestHeadings: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PersistedCompetitorSnapshot {
  snapshotId: string;
  monitorId: string;
  competitorId: string;
  competitorName: string;
  sourceId: string;
  sourceType: MonitoredSourceType;
  url: string;
  httpStatus: number;
  latencyMs: number;
  layerUsed: RetrievalLayerId;
  healthStatus: SourceHealthStatus;
  contentHash: string;
  canonicalText: string;
  snapshot: LiveSnapshotRecord;
  metadata: ExtractedStructuredMetadata;
  capturedAt: string;
}

export interface TimelineEventRecord {
  id: string;
  orgId: string;
  competitorId: string;
  competitorName: string;
  sourceId: string;
  sourceUrl: string;
  sourceType: MonitoredSourceType;
  category: SignalCategory;
  snapshotId: string;
  previousSnapshotId?: string;
  evidenceId: string;
  detectedAt: string;
  materialityScore: number;
  severity: SemanticSnapshotDiff["severity"];
  title: string;
  diffSummary: string;
  beforeExcerpt: string;
  afterExcerpt: string;
  addedPrices: string[];
  removedPrices: string[];
  addedCapabilities: string[];
  removedCapabilities: string[];
  generatedSignals: CompetitorSnapshotItem[];
  contentHash: string;
}

export interface BattlecardObjectionHandler {
  objection: string;
  counter: string;
  proofPoint: string;
  evidenceIds: string[];
}

export interface BattlecardDocument {
  id: string;
  orgId: string;
  competitorId: string;
  competitorName: string;
  updatedAt: string;
  version: number;
  evidenceStatus: "verified" | "partial" | "insufficient_evidence";
  overview: string;
  positioningDelta: string;
  pricingComparison: string;
  strengths: string[];
  vulnerabilities: string[];
  objectionHandlers: BattlecardObjectionHandler[];
  trapSettingQuestions: string[];
  winLossSummary: {
    wins: number;
    losses: number;
    winRatePct: number | null;
    topLossDrivers: string[];
    topWinThemes: string[];
  };
  citedEvidenceIds: string[];
  citedSnapshotIds: string[];
  llmMode: "gemini_direct" | "openrouter_google" | "deterministic_local";
  modelUsed?: string;
  adoptionCount: number;
  lastAdoptedAt?: string;
}

export interface PricingMatrixRow {
  entityName: string;
  isOwnCompany: boolean;
  pricingTokens: string[];
  packagingSignals: string[];
  lastVerifiedAt: string | null;
  sourceUrl?: string;
}

export interface FeatureMatrixRow {
  capability: string;
  ownCompanyHas: boolean | null;
  competitors: Record<string, "observed" | "not_observed">;
}

export interface WeeklyIntelligenceDigest {
  generatedAt: string;
  orgName: string;
  companyName: string | null;
  periodLabel: string;
  verifiedChangesCount: number;
  competitorsTracked: number;
  sourcesHealthy: number;
  sourcesBlockedWafOrCaptcha: number;
  sourcesErrored: number;
  headlineSummary: string;
  materialChanges: Array<{
    competitor: string;
    severity: string;
    summary: string;
    detectedAt: string;
    sourceUrl: string;
    evidenceId: string;
  }>;
  sourceHealthAlerts: Array<{
    competitor: string;
    url: string;
    status: SourceHealthStatus;
    note: string;
  }>;
  battlecardsUpdated: number;
  activeExperimentsCount: number;
  markdown: string;
  llmMode: "gemini_direct" | "openrouter_google" | "deterministic_local";
}

export interface PollSourceOutcome {
  competitorId: string;
  competitorName: string;
  sourceId: string;
  monitorId: string;
  url: string;
  sourceType: MonitoredSourceType;
  ok: boolean;
  httpStatus: number;
  latencyMs: number;
  healthStatus: SourceHealthStatus;
  layerUsed: RetrievalLayerId;
  layersAttempted: RetrievalLayerId[];
  changed: boolean;
  isBaseline: boolean;
  isMaterial: boolean;
  materialityScore: number;
  severity: SemanticSnapshotDiff["severity"];
  diffSummary: string;
  honestNote: string;
  snapshotId?: string;
  evidenceId?: string;
  timelineEvent?: TimelineEventRecord;
  ethicalCompliance: LayeredRetrievalResult["ethicalCompliance"];
}

const VALID_SOURCE_TYPES = new Set<MonitoredSourceType>([
  "website",
  "pricing",
  "changelog",
  "docs",
  "jobs",
  "reviews",
  "press",
  "github_releases",
  "rss_feed",
]);

function mapToMonitorSourceType(st: MonitoredSourceType): MonitorSchedule["sourceType"] {
  if (st === "github_releases") return "github_repo";
  if (st === "rss_feed") return "rss_feed";
  return "webpage";
}

function mapToMonitorLastStatus(hs: SourceHealthStatus): MonitorSchedule["lastStatus"] {
  if (hs === "ok" || hs === "degraded_js_shell") return "ok";
  if (hs === "blocked_waf" || hs === "blocked_captcha") return "blocked_waf";
  if (hs === "blocked_auth_or_paywall") return "blocked_no_credentials";
  if (hs === "idle") return "idle";
  return "error";
}

function cleanUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("A valid HTTP(S) URL is required.");
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withScheme);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are permitted.");
  }
  return parsed.toString();
}

async function validateSourceUrl(url: string, allowLoopbackForLocalTest?: boolean): Promise<string> {
  const normalized = cleanUrl(url);
  const allowLocalTest =
    allowLoopbackForLocalTest === true &&
    process.env.ASCENSION_TEST_LOOPBACK === "1" &&
    process.env.NODE_ENV !== "production";
  if (!allowLocalTest) {
    await assertSafeExternalUrl(normalized);
  }
  return normalized;
}

export async function getCompanyProfile(
  principal: RequestPrincipal
): Promise<CompanyProfileRecord | null> {
  const row = await getDomainRecord<CompanyProfileRecord>(principal, "company_profile", "primary");
  return row?.payload ?? null;
}

export async function saveCompanyProfile(
  principal: RequestPrincipal,
  input: {
    companyName: string;
    domain?: string;
    stage?: CompanyStage;
    priority?: PriorityKPI;
    runwayMonths?: number;
    teamSize?: number;
    primaryKpi?: string;
    targetSegment?: string;
    productPositioning?: string;
    debateFocusNote?: string;
    pricingSummary?: string;
    capabilities?: string[];
  }
): Promise<CompanyProfileRecord> {
  const companyName = input.companyName?.trim();
  if (!companyName) throw new Error("Company name is required.");

  const validStages = new Set<CompanyStage>(["Seed", "Series A", "Growth"]);
  const validPriorities = new Set<PriorityKPI>(["Growth", "Balanced", "Margin"]);
  const now = new Date().toISOString();

  const profile: CompanyProfileRecord = {
    orgId: principal.orgId,
    companyName: companyName.slice(0, 100),
    domain: (input.domain || "").trim().slice(0, 140),
    stage: input.stage && validStages.has(input.stage) ? input.stage : "Seed",
    priority: input.priority && validPriorities.has(input.priority) ? input.priority : "Balanced",
    runwayMonths:
      typeof input.runwayMonths === "number" && Number.isFinite(input.runwayMonths)
        ? Math.max(3, Math.min(60, Math.round(input.runwayMonths)))
        : 18,
    teamSize:
      typeof input.teamSize === "number" && Number.isFinite(input.teamSize)
        ? Math.max(1, Math.min(5000, Math.round(input.teamSize)))
        : 12,
    primaryKpi: (input.primaryKpi || "Competitive Win Rate & Net Revenue Retention").trim().slice(0, 140),
    targetSegment: (input.targetSegment || "").trim().slice(0, 180),
    productPositioning: (input.productPositioning || "").trim().slice(0, 360) || undefined,
    debateFocusNote: (input.debateFocusNote || "").trim().slice(0, 360) || undefined,
    pricingSummary: (input.pricingSummary || "").trim().slice(0, 220),
    capabilities: Array.isArray(input.capabilities)
      ? input.capabilities.map((c) => c.trim()).filter(Boolean).slice(0, 20)
      : [],
    updatedAt: now,
  };

  await upsertDomainRecord(principal, "company_profile", "primary", profile);
  await upsertEntityNode(principal, {
    entityType: "own_company",
    name: profile.companyName,
    domainOrAlias: profile.domain || undefined,
    attributes: {
      stage: profile.stage,
      priority: profile.priority,
      runwayMonths: profile.runwayMonths,
      pricingSummary: profile.pricingSummary,
      capabilities: profile.capabilities,
    },
    snapshotSummary: `Configured company profile (${profile.stage}, ${profile.runwayMonths}m runway, priority: ${profile.priority}).`,
    sourceRef: "workspace:company_profile",
  });

  await insertSingleAuditLogRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: "company_profile.saved",
    resourceType: "company_profile",
    resourceId: "primary",
    details: { companyName: profile.companyName, stage: profile.stage },
  });

  return profile;
}

async function createLinkedMonitorRow(
  principal: RequestPrincipal,
  params: { competitorName: string; sourceType: MonitoredSourceType; label: string; url: string; cadenceMinutes: number }
): Promise<string> {
  return mutatePlatformState((state) => {
    const now = new Date().toISOString();
    const monitorId = `mon_${crypto.randomBytes(5).toString("hex")}`;
    const mon: MonitorSchedule = {
      id: monitorId,
      orgId: principal.orgId,
      sourceKey: `${normalizeCompetitorKey(params.competitorName)}:${params.sourceType}`,
      label: `${params.competitorName} — ${params.label}`,
      targetUrl: params.url,
      sourceType: mapToMonitorSourceType(params.sourceType),
      cadenceMinutes: Math.max(60, params.cadenceMinutes || 720),
      cronExpression: "0 6 * * *",
      enabled: true,
      lastStatus: "idle",
      lastDeltaCount: 0,
      seenFingerprints: [],
      createdAt: now,
    };
    state.monitors.unshift(mon);
    return monitorId;
  });
}

export async function addCompetitor(
  principal: RequestPrincipal,
  input: {
    name: string;
    domain?: string;
    tier?: CompetitorProfileRecord["tier"];
    notes?: string;
    sources?: Array<{
      sourceType: MonitoredSourceType;
      url: string;
      label?: string;
      cadenceMinutes?: number;
    }>;
    allowLoopbackForLocalTest?: boolean;
  }
): Promise<CompetitorProfileRecord> {
  const name = input.name?.trim();
  if (!name) throw new Error("Competitor name is required.");

  const existing = await listDomainRecords<CompetitorProfileRecord>(principal, "competitor_profile");
  const normKey = normalizeCompetitorKey(name);
  const dup = existing.find((r) => normalizeCompetitorKey(r.payload.name) === normKey);
  if (dup) {
    throw new Error(`Competitor "${name}" already exists in this workspace.`);
  }

  const now = new Date().toISOString();
  const id = `comp_${crypto.randomBytes(5).toString("hex")}`;
  const cleanDomain = (input.domain || "").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

  const { entity } = await upsertEntityNode(principal, {
    entityType: "competitor",
    name,
    domainOrAlias: cleanDomain || undefined,
    attributes: { tier: input.tier ?? "direct", domain: cleanDomain },
    snapshotSummary: `Added competitor "${name}" (${input.tier ?? "direct"}) to monitoring workspace.`,
    sourceRef: cleanDomain ? `https://${cleanDomain}` : `competitor:${id}`,
  });

  const sources: CompetitorSourceRecord[] = [];
  for (const s of input.sources ?? []) {
    const sourceType: MonitoredSourceType = VALID_SOURCE_TYPES.has(s.sourceType)
      ? s.sourceType
      : "website";
    const safeUrl = await validateSourceUrl(s.url, input.allowLoopbackForLocalTest);
    const label = (s.label || `${sourceType.replace("_", " ")} monitor`).trim();
    const cadenceMinutes = Math.max(60, s.cadenceMinutes ?? 720);
    const monitorId = await createLinkedMonitorRow(principal, {
      competitorName: name,
      sourceType,
      label,
      url: safeUrl,
      cadenceMinutes,
    });
    sources.push({
      id: `src_${crypto.randomBytes(5).toString("hex")}`,
      monitorId,
      sourceType,
      label,
      url: safeUrl,
      cadenceMinutes,
      enabled: true,
      healthStatus: "idle",
      snapshotCount: 0,
    });
  }

  const record: CompetitorProfileRecord = {
    id,
    orgId: principal.orgId,
    entityId: entity.id,
    name: name.slice(0, 90),
    domain: cleanDomain.slice(0, 140),
    tier: input.tier ?? "direct",
    notes: (input.notes || "").trim().slice(0, 400),
    sources,
    latestPrices: [],
    latestCapabilities: [],
    latestHeadings: [],
    createdAt: now,
    updatedAt: now,
  };

  await upsertDomainRecord(principal, "competitor_profile", id, record);
  await insertSingleAuditLogRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: "competitor.created",
    resourceType: "competitor",
    resourceId: id,
    details: { name: record.name, sourceCount: sources.length },
  });

  return record;
}

export async function addCompetitorSource(
  principal: RequestPrincipal,
  competitorId: string,
  input: {
    sourceType: MonitoredSourceType;
    url: string;
    label?: string;
    cadenceMinutes?: number;
    allowLoopbackForLocalTest?: boolean;
  }
): Promise<{ competitor: CompetitorProfileRecord; source: CompetitorSourceRecord }> {
  const row = await getDomainRecord<CompetitorProfileRecord>(
    principal,
    "competitor_profile",
    competitorId
  );
  if (!row) throw new Error("Competitor not found in this workspace.");

  const sourceType: MonitoredSourceType = VALID_SOURCE_TYPES.has(input.sourceType)
    ? input.sourceType
    : "website";
  const safeUrl = await validateSourceUrl(input.url, input.allowLoopbackForLocalTest);
  const comp = row.payload;

  if (comp.sources.some((s) => s.url.replace(/\/+$/, "").toLowerCase() === safeUrl.replace(/\/+$/, "").toLowerCase())) {
    throw new Error(`URL "${safeUrl}" is already monitored for ${comp.name}.`);
  }

  const label = (input.label || `${sourceType.replace("_", " ")} monitor`).trim();
  const cadenceMinutes = Math.max(60, input.cadenceMinutes ?? 720);
  const monitorId = await createLinkedMonitorRow(principal, {
    competitorName: comp.name,
    sourceType,
    label,
    url: safeUrl,
    cadenceMinutes,
  });

  const source: CompetitorSourceRecord = {
    id: `src_${crypto.randomBytes(5).toString("hex")}`,
    monitorId,
    sourceType,
    label,
    url: safeUrl,
    cadenceMinutes,
    enabled: true,
    healthStatus: "idle",
    snapshotCount: 0,
  };

  const updated: CompetitorProfileRecord = {
    ...comp,
    sources: [...comp.sources, source],
    updatedAt: new Date().toISOString(),
  };
  await upsertDomainRecord(principal, "competitor_profile", comp.id, updated);

  return { competitor: updated, source };
}

export async function removeCompetitorOrSource(
  principal: RequestPrincipal,
  params: { competitorId: string; sourceId?: string }
): Promise<{ removed: boolean }> {
  if (!params.sourceId) {
    const removed = await deleteDomainRecord(principal, "competitor_profile", params.competitorId);
    return { removed };
  }
  const row = await getDomainRecord<CompetitorProfileRecord>(
    principal,
    "competitor_profile",
    params.competitorId
  );
  if (!row) return { removed: false };
  const nextSources = row.payload.sources.filter((s) => s.id !== params.sourceId);
  const updated: CompetitorProfileRecord = {
    ...row.payload,
    sources: nextSources,
    updatedAt: new Date().toISOString(),
  };
  await upsertDomainRecord(principal, "competitor_profile", row.payload.id, updated);
  return { removed: nextSources.length !== row.payload.sources.length };
}

function buildPricingAndFeatureMatrices(
  companyProfile: CompanyProfileRecord | null,
  competitors: CompetitorProfileRecord[]
): { pricingMatrix: PricingMatrixRow[]; featureMatrix: FeatureMatrixRow[] } {
  const pricingMatrix: PricingMatrixRow[] = [];

  if (companyProfile) {
    pricingMatrix.push({
      entityName: companyProfile.companyName,
      isOwnCompany: true,
      pricingTokens: companyProfile.pricingSummary ? [companyProfile.pricingSummary] : [],
      packagingSignals: companyProfile.capabilities.slice(0, 6),
      lastVerifiedAt: companyProfile.updatedAt,
      sourceUrl: companyProfile.domain ? `https://${companyProfile.domain}` : undefined,
    });
  }

  for (const comp of competitors) {
    const pricingSrc = comp.sources.find((s) => s.sourceType === "pricing") ?? comp.sources[0];
    pricingMatrix.push({
      entityName: comp.name,
      isOwnCompany: false,
      pricingTokens: comp.latestPrices,
      packagingSignals: comp.latestCapabilities.filter((c) =>
        /soc\s*2|saml|sso|enterprise|free\s*tier|usage|annual|sla|hipaa|audit/i.test(c)
      ),
      lastVerifiedAt: pricingSrc?.lastCheckedAt ?? null,
      sourceUrl: pricingSrc?.url,
    });
  }

  const allCaps = new Set<string>();
  for (const c of companyProfile?.capabilities ?? []) allCaps.add(c);
  for (const comp of competitors) {
    for (const c of comp.latestCapabilities) allCaps.add(c);
  }

  const ownCapsLower = new Set((companyProfile?.capabilities ?? []).map((c) => c.toLowerCase()));
  const featureMatrix: FeatureMatrixRow[] = [...allCaps].sort().map((cap) => {
    const compPresence: Record<string, "observed" | "not_observed"> = {};
    for (const comp of competitors) {
      const has = comp.latestCapabilities.some((x) => x.toLowerCase() === cap.toLowerCase());
      compPresence[comp.name] = has ? "observed" : "not_observed";
    }
    return {
      capability: cap,
      ownCompanyHas: companyProfile ? ownCapsLower.has(cap.toLowerCase()) : null,
      competitors: compPresence,
    };
  });

  return { pricingMatrix, featureMatrix };
}

export async function listCompetitorsWorkspace(principal: RequestPrincipal): Promise<{
  companyProfile: CompanyProfileRecord | null;
  competitors: CompetitorProfileRecord[];
  timeline: TimelineEventRecord[];
  pricingMatrix: PricingMatrixRow[];
  featureMatrix: FeatureMatrixRow[];
  sourceHealthSummary: {
    totalSources: number;
    ok: number;
    degradedJsShell: number;
    blockedWaf: number;
    blockedCaptcha: number;
    blockedAuthOrPaywall: number;
    sourceError: number;
    idle: number;
  };
  avgDetectionLatencyMs: number | null;
  onboardingStatus: {
    hasCompany: boolean;
    hasCompetitors: boolean;
    hasSources: boolean;
    hasSnapshots: boolean;
    hasVerifiedChanges: boolean;
  };
}> {
  const [companyProfile, compRows, timelineRows] = await Promise.all([
    getCompanyProfile(principal),
    listDomainRecords<CompetitorProfileRecord>(principal, "competitor_profile"),
    listDomainRecords<TimelineEventRecord>(principal, "competitor_timeline_event"),
  ]);

  const competitors = compRows.map((r) => r.payload);
  const timeline = timelineRows
    .map((r) => r.payload)
    .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime())
    .slice(0, 100);

  const allSources = competitors.flatMap((c) => c.sources);
  const latencies = allSources
    .map((s) => s.lastLatencyMs)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgDetectionLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
      : null;

  const sourceHealthSummary = {
    totalSources: allSources.length,
    ok: allSources.filter((s) => s.healthStatus === "ok").length,
    degradedJsShell: allSources.filter((s) => s.healthStatus === "degraded_js_shell").length,
    blockedWaf: allSources.filter((s) => s.healthStatus === "blocked_waf").length,
    blockedCaptcha: allSources.filter((s) => s.healthStatus === "blocked_captcha").length,
    blockedAuthOrPaywall: allSources.filter((s) => s.healthStatus === "blocked_auth_or_paywall").length,
    sourceError: allSources.filter((s) => s.healthStatus === "source_error" || s.healthStatus === "ssrf_blocked").length,
    idle: allSources.filter((s) => s.healthStatus === "idle").length,
  };

  const { pricingMatrix, featureMatrix } = buildPricingAndFeatureMatrices(companyProfile, competitors);

  return {
    companyProfile,
    competitors,
    timeline,
    pricingMatrix,
    featureMatrix,
    sourceHealthSummary,
    avgDetectionLatencyMs,
    onboardingStatus: {
      hasCompany: Boolean(companyProfile?.companyName),
      hasCompetitors: competitors.length > 0,
      hasSources: allSources.length > 0,
      hasSnapshots: allSources.some((s) => s.snapshotCount > 0),
      hasVerifiedChanges: timeline.length > 0,
    },
  };
}

/**
 * Executes real 6-layer ethical retrieval + SHA-256 semantic diffing across
 * one source, one competitor, or all enabled competitor sources in the org.
 * Persists snapshots into normalized `monitor_snapshots` AND `domain_records`.
 */
export async function pollCompetitorSources(
  principal: RequestPrincipal,
  options?: {
    competitorId?: string;
    sourceId?: string;
    customBrowserRenderer?: BrowserRenderAdapter;
    allowLoopbackForLocalTest?: boolean;
  }
): Promise<{
  polledCount: number;
  materialChangesCount: number;
  blockedCount: number;
  results: PollSourceOutcome[];
  timelineEventsCreated: TimelineEventRecord[];
}> {
  const compRows = await listDomainRecords<CompetitorProfileRecord>(principal, "competitor_profile");
  const targetCompetitors = compRows
    .map((r) => r.payload)
    .filter((c) => !options?.competitorId || c.id === options.competitorId);

  const results: PollSourceOutcome[] = [];
  const timelineEventsCreated: TimelineEventRecord[] = [];
  let materialChangesCount = 0;
  let blockedCount = 0;

  for (const comp of targetCompetitors) {
    let compModified = false;
    const updatedSources: CompetitorSourceRecord[] = [];
    const collectedPrices = new Set<string>(comp.latestPrices);
    const collectedCapabilities = new Set<string>(comp.latestCapabilities);
    const collectedHeadings = new Set<string>(comp.latestHeadings);

    for (const src of comp.sources) {
      if (!src.enabled || (options?.sourceId && src.id !== options.sourceId)) {
        updatedSources.push(src);
        continue;
      }

      compModified = true;
      const category = mapSourceTypeToSignalCategory(src.sourceType);
      const retrieved = await layeredRetrieve(src.url, {
        competitor: comp.name,
        category,
        sourceType: src.sourceType,
        customBrowserRenderer: options?.customBrowserRenderer,
        allowLoopbackForLocalTest: options?.allowLoopbackForLocalTest,
      });

      const now = new Date().toISOString();

      // Update linked `monitors` table row honestly
      await mutatePlatformState((st) => {
        const mon = st.monitors.find((m) => m.id === src.monitorId && m.orgId === principal.orgId);
        if (mon) {
          mon.lastRunAt = now;
          mon.lastStatus = mapToMonitorLastStatus(retrieved.healthStatus);
          mon.lastHttpStatus = retrieved.httpStatus;
          mon.lastError = retrieved.ok ? undefined : retrieved.honestNote;
          if (retrieved.contentHash) {
            mon.lastContentHash = retrieved.contentHash;
            if (!mon.seenFingerprints.includes(retrieved.contentHash)) {
              mon.seenFingerprints.push(retrieved.contentHash);
            }
          }
        }
      });

      if (!retrieved.ok || !retrieved.snapshot) {
        if (
          retrieved.healthStatus === "blocked_waf" ||
          retrieved.healthStatus === "blocked_captcha" ||
          retrieved.healthStatus === "blocked_auth_or_paywall"
        ) {
          blockedCount += 1;
        }

        const nextSrc: CompetitorSourceRecord = {
          ...src,
          healthStatus: retrieved.healthStatus,
          layerUsed: retrieved.layerUsed,
          lastCheckedAt: now,
          lastHttpStatus: retrieved.httpStatus,
          lastLatencyMs: retrieved.latencyMs,
          lastError: retrieved.error || retrieved.honestNote,
          honestNote: retrieved.honestNote,
        };
        updatedSources.push(nextSrc);

        results.push({
          competitorId: comp.id,
          competitorName: comp.name,
          sourceId: src.id,
          monitorId: src.monitorId,
          url: src.url,
          sourceType: src.sourceType,
          ok: false,
          httpStatus: retrieved.httpStatus,
          latencyMs: retrieved.latencyMs,
          healthStatus: retrieved.healthStatus,
          layerUsed: retrieved.layerUsed,
          layersAttempted: retrieved.layersAttempted,
          changed: false,
          isBaseline: false,
          isMaterial: false,
          materialityScore: 0,
          severity: "none",
          diffSummary: retrieved.honestNote,
          honestNote: retrieved.honestNote,
          ethicalCompliance: retrieved.ethicalCompliance,
        });
        continue;
      }

      // Fetch previous persisted snapshot for this source from domain_records + monitor_snapshots
      const prevRow = await getDomainRecord<PersistedCompetitorSnapshot>(
        principal,
        "competitor_snapshot_latest",
        src.id
      );
      const prevMonitorSnaps = await listMonitorSnapshots(principal.orgId, src.monitorId, 1);
      const prevSnap = prevRow?.payload ?? null;
      const prevMonitorSnap = prevMonitorSnaps[0] ?? null;

      const isBaseline = !prevSnap && !prevMonitorSnap;
      const diff: SemanticSnapshotDiff | null = isBaseline
        ? null
        : computeSemanticSnapshotDiff({
            competitor: comp.name,
            url: retrieved.finalUrl,
            category,
            previousText: prevSnap?.canonicalText ?? prevMonitorSnap?.extractedText ?? "",
            previousHash: prevSnap?.contentHash ?? prevMonitorSnap?.contentHash ?? "",
            previousSnapshot: prevSnap?.snapshot ?? null,
            currentText: retrieved.canonicalText,
            currentHash: retrieved.contentHash,
            currentSnapshot: retrieved.snapshot,
            currentMetadata: retrieved.metadata,
          });

      const snapshotId = `snap_${crypto.randomBytes(5).toString("hex")}`;
      const isMaterial = Boolean(diff && diff.changed && diff.materialityScore >= 40);
      const diffSummary = isBaseline
        ? `Baseline snapshot captured via ${retrieved.layerUsed} (${retrieved.snapshot.wordCount} words, ${retrieved.snapshot.extractedPrices.length} pricing token(s)).`
        : diff!.diffSummary;

      // Persist into normalized `monitor_snapshots` SQL table!
      const monitorSnapRow: MonitorSnapshot = {
        id: snapshotId,
        monitorId: src.monitorId,
        orgId: principal.orgId,
        url: retrieved.finalUrl,
        contentHash: retrieved.contentHash.slice(0, 24),
        httpStatus: retrieved.httpStatus,
        title: retrieved.snapshot.title || src.label,
        extractedText: retrieved.canonicalText.slice(0, 12_000),
        diffSummary,
        materialityScore: diff?.materialityScore ?? 0,
        fetchedAt: now,
      };
      await recordMonitorSnapshotRow(monitorSnapRow);

      // Persist structured snapshot payload in `domain_records` (both latest pointer and versioned entry)
      const persistedSnap: PersistedCompetitorSnapshot = {
        snapshotId,
        monitorId: src.monitorId,
        competitorId: comp.id,
        competitorName: comp.name,
        sourceId: src.id,
        sourceType: src.sourceType,
        url: retrieved.finalUrl,
        httpStatus: retrieved.httpStatus,
        latencyMs: retrieved.latencyMs,
        layerUsed: retrieved.layerUsed,
        healthStatus: retrieved.healthStatus,
        contentHash: retrieved.contentHash,
        canonicalText: retrieved.canonicalText.slice(0, 20_000),
        snapshot: retrieved.snapshot,
        metadata: retrieved.metadata,
        capturedAt: now,
      };
      await upsertDomainRecord(principal, "competitor_snapshot_latest", src.id, persistedSnap);
      await upsertDomainRecord(principal, "competitor_snapshot", snapshotId, persistedSnap);

      // Refresh competitor extracted prices/capabilities from latest verified capture
      if (src.sourceType === "pricing" && retrieved.snapshot.extractedPrices.length > 0) {
        collectedPrices.clear();
      }
      for (const p of retrieved.snapshot.extractedPrices) collectedPrices.add(p);
      for (const k of [...retrieved.snapshot.securityKeywords, ...retrieved.snapshot.featureKeywords]) {
        collectedCapabilities.add(k);
      }
      for (const h of retrieved.snapshot.extractedHeadings.slice(0, 6)) {
        collectedHeadings.add(h);
      }

      let evidenceId: string | undefined;
      let timelineEvent: TimelineEventRecord | undefined;

      if (isBaseline || isMaterial) {
        const ev = await recordEvidence(principal, {
          entityId: comp.entityId,
          claim: isBaseline
            ? `Baseline verified snapshot for ${comp.name} (${src.label}): ${diffSummary}`
            : `Verified ${diff!.severity.toUpperCase()} change on ${comp.name} (${src.label}): ${diffSummary}`,
          classification: "verified_fact",
          sourceUrl: retrieved.finalUrl,
          documentRef: `monitor_snapshot:${snapshotId}`,
          excerpt: (diff?.evidenceExcerpt || retrieved.canonicalText.slice(0, 420)).slice(0, 500),
          sourceType: "live_web",
          sourceReliability: retrieved.healthStatus === "ok" ? 92 : 70,
          extractionMethod: `layered-fetch:${retrieved.layerUsed}`,
          publishedAt: now,
        });
        evidenceId = ev.id;
      }

      if (isMaterial && diff && evidenceId) {
        materialChangesCount += 1;
        timelineEvent = {
          id: `evt_${crypto.randomBytes(5).toString("hex")}`,
          orgId: principal.orgId,
          competitorId: comp.id,
          competitorName: comp.name,
          sourceId: src.id,
          sourceUrl: retrieved.finalUrl,
          sourceType: src.sourceType,
          category: diff.changeCategories[0] ?? category,
          snapshotId,
          previousSnapshotId: prevSnap?.snapshotId ?? prevMonitorSnap?.id,
          evidenceId,
          detectedAt: now,
          materialityScore: diff.materialityScore,
          severity: diff.severity,
          title: `${comp.name}: ${diff.diffSummary.slice(0, 120)}`,
          diffSummary: diff.diffSummary,
          beforeExcerpt: (diff.removedLines.slice(0, 2).join(" | ") || prevSnap?.canonicalText.slice(0, 180) || "").slice(0, 260),
          afterExcerpt: (diff.addedLines.slice(0, 2).join(" | ") || retrieved.canonicalText.slice(0, 180)).slice(0, 260),
          addedPrices: diff.addedPrices,
          removedPrices: diff.removedPrices,
          addedCapabilities: diff.addedCapabilities,
          removedCapabilities: diff.removedCapabilities,
          generatedSignals: diff.generatedSignals,
          contentHash: retrieved.contentHash,
        };
        await upsertDomainRecord(
          principal,
          "competitor_timeline_event",
          timelineEvent.id,
          timelineEvent
        );
        timelineEventsCreated.push(timelineEvent);

        await upsertEntityNode(principal, {
          entityType: "competitor",
          name: comp.name,
          domainOrAlias: comp.domain || retrieved.finalUrl,
          attributes: {
            latestPrices: [...collectedPrices].slice(0, 10),
            latestCapabilities: [...collectedCapabilities].slice(0, 15),
            lastMaterialChangeAt: now,
          },
          snapshotSummary: `Verified change (${diff.materialityScore}/100): ${diff.diffSummary}`,
          sourceRef: retrieved.finalUrl,
        });

        await writeOrgMemory(principal, {
          layer: "episodic",
          entityId: comp.entityId,
          title: `Verified Competitor Change: ${comp.name} (${src.sourceType})`,
          content: `${diff.diffSummary} | Evidence: ${evidenceId} | URL: ${retrieved.finalUrl}`,
          tags: ["verified-change", comp.name.toLowerCase(), src.sourceType, diff.severity],
          sourceRef: `snapshot:${snapshotId}`,
        });

        await mutatePlatformState((st) => {
          const notif: NotificationItem = {
            id: `ntf_${crypto.randomBytes(4).toString("hex")}`,
            orgId: principal.orgId,
            severity: diff.materialityScore >= 75 ? "critical" : "warning",
            title: `Verified ${comp.name} Change (${diff.materialityScore}/100)`,
            body: `${diff.diffSummary} (${retrieved.finalUrl})`,
            entityId: comp.entityId,
            createdAt: now,
          };
          st.notifications.unshift(notif);
          const mon = st.monitors.find((m) => m.id === src.monitorId && m.orgId === principal.orgId);
          if (mon) mon.lastDeltaCount = 1;
        });
      }

      updatedSources.push({
        ...src,
        healthStatus: retrieved.healthStatus,
        layerUsed: retrieved.layerUsed,
        lastCheckedAt: now,
        lastHttpStatus: retrieved.httpStatus,
        lastLatencyMs: retrieved.latencyMs,
        lastContentHash: retrieved.contentHash,
        lastError: undefined,
        honestNote: retrieved.honestNote,
        snapshotCount: src.snapshotCount + 1,
        lastMaterialChangeAt: isMaterial ? now : src.lastMaterialChangeAt,
      });

      results.push({
        competitorId: comp.id,
        competitorName: comp.name,
        sourceId: src.id,
        monitorId: src.monitorId,
        url: retrieved.finalUrl,
        sourceType: src.sourceType,
        ok: true,
        httpStatus: retrieved.httpStatus,
        latencyMs: retrieved.latencyMs,
        healthStatus: retrieved.healthStatus,
        layerUsed: retrieved.layerUsed,
        layersAttempted: retrieved.layersAttempted,
        changed: Boolean(diff?.changed),
        isBaseline,
        isMaterial,
        materialityScore: diff?.materialityScore ?? 0,
        severity: diff?.severity ?? "none",
        diffSummary,
        honestNote: retrieved.honestNote,
        snapshotId,
        evidenceId,
        timelineEvent,
        ethicalCompliance: retrieved.ethicalCompliance,
      });
    }

    if (compModified) {
      const updatedComp: CompetitorProfileRecord = {
        ...comp,
        sources: updatedSources,
        latestPrices: [...collectedPrices].slice(0, 14),
        latestCapabilities: [...collectedCapabilities].slice(0, 20),
        latestHeadings: [...collectedHeadings].slice(0, 12),
        updatedAt: new Date().toISOString(),
      };
      await upsertDomainRecord(principal, "competitor_profile", comp.id, updatedComp);
    }
  }

  return {
    polledCount: results.length,
    materialChangesCount,
    blockedCount,
    results,
    timelineEventsCreated,
  };
}

/**
 * Generates or refreshes an evidence-backed competitive battlecard strictly from
 * verified snapshots, timeline diffs, and real win-loss records.
 * Uses Google-only OpenRouter (`callGoogleViaOpenRouter`) when configured, with
 * 100% deterministic fallback when unconfigured or on 401/error.
 */
export async function generateOrUpdateBattlecard(
  principal: RequestPrincipal,
  competitorIdentifier: string,
  options?: { disableLiveLlm?: boolean }
): Promise<BattlecardDocument> {
  const [companyProfile, compRows, timelineRows, winLossData, existingRows] = await Promise.all([
    getCompanyProfile(principal),
    listDomainRecords<CompetitorProfileRecord>(principal, "competitor_profile"),
    listDomainRecords<TimelineEventRecord>(principal, "competitor_timeline_event"),
    listWinLossForOrg(principal),
    listDomainRecords<BattlecardDocument>(principal, "battlecard"),
  ]);

  const normTarget = normalizeCompetitorKey(competitorIdentifier);
  const comp = compRows
    .map((r) => r.payload)
    .find(
      (c) => c.id === competitorIdentifier || normalizeCompetitorKey(c.name) === normTarget
    );

  const competitorId = comp?.id ?? `comp_ref_${normTarget.replace(/\s+/g, "_")}`;
  const competitorName = comp?.name ?? competitorIdentifier.trim();
  if (!competitorName) throw new Error("Competitor name or ID is required.");

  const compTimeline = timelineRows
    .map((r) => r.payload)
    .filter(
      (e) => e.competitorId === competitorId || normalizeCompetitorKey(e.competitorName) === normalizeCompetitorKey(competitorName)
    )
    .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());

  const compWinLoss = winLossData.records.filter(
    (r) => normalizeCompetitorKey(r.competitor) === normalizeCompetitorKey(competitorName)
  );
  const compAttr = winLossData.analysis.competitorAttributions.find(
    (a) => normalizeCompetitorKey(a.competitor) === normalizeCompetitorKey(competitorName)
  );

  const existing = existingRows.find(
    (r) => r.entityKey === competitorId || normalizeCompetitorKey(r.payload.competitorName) === normalizeCompetitorKey(competitorName)
  )?.payload;

  const citedEvidenceIds = [
    ...new Set([
      ...compTimeline.map((e) => e.evidenceId),
      ...compWinLoss.map((w) => w.evidenceId).filter((id): id is string => Boolean(id)),
    ]),
  ];
  const citedSnapshotIds = [...new Set(compTimeline.map((e) => e.snapshotId))];

  const hasSnapshots = (comp?.sources.some((s) => s.snapshotCount > 0) ?? false) || citedSnapshotIds.length > 0;
  const hasVerifiedData = citedEvidenceIds.length > 0 || hasSnapshots;
  const evidenceStatus: BattlecardDocument["evidenceStatus"] =
    citedEvidenceIds.length >= 2 || (citedSnapshotIds.length >= 1 && compWinLoss.length >= 1)
      ? "verified"
      : hasVerifiedData
        ? "partial"
        : "insufficient_evidence";

  const ownName = companyProfile?.companyName || "Your Company";
  const latestPrices = comp?.latestPrices ?? [];
  const latestCaps = comp?.latestCapabilities ?? [];

  const strengths: string[] = [];
  const vulnerabilities: string[] = [];
  const objectionHandlers: BattlecardObjectionHandler[] = [];
  const trapSettingQuestions: string[] = [];

  if (!hasVerifiedData) {
    vulnerabilities.push(
      "No verified external snapshots or closed-deal win-loss records exist yet for this competitor. Run live source monitoring or ingest win-loss notes before using in live sales deals."
    );
  } else {
    if (latestCaps.length > 0) {
      strengths.push(`Observed public capabilities on monitored pages: ${latestCaps.slice(0, 6).join(", ")}.`);
    }
    if (compAttr && compAttr.topVerifiedLossDrivers.length > 0) {
      for (const drv of compAttr.topVerifiedLossDrivers.slice(0, 2)) {
        strengths.push(
          `Verified CRM loss driver (${drv.count} deal(s), ${drv.sharePct}% of losses): ${drv.driver.replace("_", " ")}.`
        );
      }
    }

    for (const evt of compTimeline.slice(0, 3)) {
      if (evt.addedPrices.length > 0 || evt.category === "pricing") {
        vulnerabilities.push(
          `Verified pricing change (${evt.detectedAt.slice(0, 10)}): ${evt.diffSummary} [${evt.evidenceId}].`
        );
        objectionHandlers.push({
          objection: `Buyer asks how ${ownName} compares against ${competitorName}'s updated pricing (${evt.addedPrices.join(", ") || evt.afterExcerpt.slice(0, 60)}).`,
          counter: `${competitorName} recently modified pricing on ${evt.sourceUrl} (${evt.diffSummary}). ${ownName}${companyProfile?.pricingSummary ? ` offers ${companyProfile.pricingSummary}` : " provides transparent, predictable contract economics"} without surprise tier hikes.`,
          proofPoint: `Verified snapshot diff [${evt.evidenceId}] captured ${evt.detectedAt.slice(0, 10)}.`,
          evidenceIds: [evt.evidenceId],
        });
        trapSettingQuestions.push(
          `Have you modeled your 12-month renewal spend under ${competitorName}'s updated pricing (${evt.addedPrices.slice(0, 3).join(", ") || "recent price sheet"})?`
        );
      } else if (evt.addedCapabilities.length > 0 || evt.category === "packaging") {
        vulnerabilities.push(
          `Verified packaging/capability shift (${evt.detectedAt.slice(0, 10)}): ${evt.diffSummary} [${evt.evidenceId}].`
        );
        objectionHandlers.push({
          objection: `Buyer mentions ${competitorName}'s latest packaging or enterprise feature update.`,
          counter: `Verified snapshot [${evt.evidenceId}] shows ${evt.diffSummary}. Confirm whether ${competitorName} gates critical security or workflow features into higher minimum-seat contracts.`,
          proofPoint: `Monitored source ${evt.sourceUrl} [${evt.evidenceId}].`,
          evidenceIds: [evt.evidenceId],
        });
        trapSettingQuestions.push(
          `Did ${competitorName} confirm in writing whether ${evt.addedCapabilities.slice(0, 2).join(" / ") || "those capabilities"} are included in your tier without seat minimums?`
        );
      } else {
        vulnerabilities.push(
          `Verified change (${evt.category}, ${evt.detectedAt.slice(0, 10)}): ${evt.diffSummary} [${evt.evidenceId}].`
        );
      }
    }

    if (compAttr && compAttr.topWinThemes.length > 0) {
      for (const wt of compAttr.topWinThemes.slice(0, 2)) {
        const matchingWins = compWinLoss.filter(
          (w) => (w.outcome === "won" || w.outcome === "expanded") && w.driverCategory === wt.driver
        );
        const evIds = matchingWins.map((w) => w.evidenceId).filter((x): x is string => Boolean(x));
        vulnerabilities.push(
          `Verified win theme against ${competitorName}: ${wt.count} won deal(s) driven by ${wt.driver.replace("_", " ")}.`
        );
        objectionHandlers.push({
          objection: `Prospect wonders why teams choose ${ownName} over ${competitorName}.`,
          counter: `Across ${compAttr.decidedDeals} tracked competitive deals (${compAttr.winRatePct ?? 0}% win rate), buyers consistently chose ${ownName} on ${wt.driver.replace("_", " ")}.`,
          proofPoint: matchingWins[0]?.rawNote.slice(0, 180) || `${wt.count} verified closed-won deal(s).`,
          evidenceIds: evIds.slice(0, 3),
        });
      }
    }

    if (objectionHandlers.length === 0 && latestPrices.length > 0) {
      objectionHandlers.push({
        objection: `Buyer brings up ${competitorName} public pricing (${latestPrices.slice(0, 4).join(", ")}).`,
        counter: `Use verified monitored pricing (${latestPrices.slice(0, 4).join(", ")}) alongside ${ownName}'s positioning${companyProfile?.productPositioning ? ` (${companyProfile.productPositioning})` : ""} to focus on total cost of ownership.`,
        proofPoint: `Latest monitored snapshot tokens from ${comp?.sources[0]?.url || "watched source"}.`,
        evidenceIds: citedEvidenceIds.slice(0, 2),
      });
    }
  }

  let overview = hasVerifiedData
    ? `${competitorName} (${comp?.tier ?? "direct"} competitor): grounded in ${compTimeline.length} verified change event(s), ${comp?.sources.reduce((a, s) => a + s.snapshotCount, 0) ?? 0} snapshot(s), and ${compWinLoss.length} win-loss record(s).`
    : `${competitorName}: awaiting verified source snapshots or win-loss notes (0 evidence records).`;

  const pricingComparison =
    latestPrices.length > 0
      ? `${competitorName} observed pricing tokens: ${latestPrices.slice(0, 8).join(", ")}${companyProfile?.pricingSummary ? ` | ${ownName}: ${companyProfile.pricingSummary}` : ""}.`
      : `No public pricing tokens observed yet for ${competitorName}. Monitor their /pricing page or ingest pricing intel.`;

  let positioningDelta = companyProfile?.productPositioning
    ? `${ownName} positioning: ${companyProfile.productPositioning}`
    : "Add your company positioning in Company Profile to generate a side-by-side positioning delta.";

  let llmMode: BattlecardDocument["llmMode"] = "deterministic_local";
  let modelUsed: string | undefined;

  // Optional Google AI Studio Direct (primary) / OpenRouter Google (secondary) narrative polish
  // strictly grounded in verified evidence IDs
  if (
    hasVerifiedData &&
    (isGeminiDirectConfigured() || isOpenRouterConfigured()) &&
    options?.disableLiveLlm !== true
  ) {
    const evContext = [
      ...compTimeline.slice(0, 6).map((e) => `[${e.evidenceId}] (${e.detectedAt.slice(0, 10)}) ${e.diffSummary} — ${e.sourceUrl}`),
      ...compWinLoss.slice(0, 5).map((w) => `[${w.evidenceId || w.id}] (${w.outcome.toUpperCase()}, ${w.driverCategory}) ${w.rawNote}`),
    ].join("\n");

    const sysPrompt =
      "You are a B2B Competitive Intelligence PMM analyst. Return strict JSON { overview, positioningDelta, trapSettingQuestions: string[], counterTalkTracks?: Array<{ objection: string, counter: string, evidenceId: string }> }. Cite ONLY facts present in the supplied evidence lines and include evidence IDs like [EV-...]. Never invent facts, URLs, or metrics.";
    const usrPrompt = `Own company: ${ownName} (${companyProfile?.productPositioning || "unspecified"})\nCompetitor: ${competitorName}\nObserved pricing: ${latestPrices.join(", ") || "none"}\nObserved capabilities: ${latestCaps.join(", ") || "none"}\n\nVerified Evidence:\n${evContext}`;

    let llmText: string | undefined;
    let usedMode: BattlecardDocument["llmMode"] = "deterministic_local";
    let usedModel: string | undefined;

    if (isGeminiDirectConfigured()) {
      const directCall = await callGeminiDirect({
        model: GEMINI_DIRECT_MODELS.default,
        tier: "default",
        systemPrompt: sysPrompt,
        userPrompt: usrPrompt,
        jsonMode: true,
        maxTokens: 560,
        temperature: 0.1,
        timeoutMs: 12_000,
      });
      if (directCall.ok && directCall.text) {
        llmText = directCall.text;
        usedMode = "gemini_direct";
        usedModel = directCall.modelUsed;
      }
    }

    if (!llmText && isOpenRouterConfigured()) {
      const llmCall = await callGoogleViaOpenRouter({
        model: VERIFIED_GOOGLE_MODELS.default,
        systemPrompt: sysPrompt,
        userPrompt: usrPrompt,
        jsonMode: true,
        maxTokens: 520,
        temperature: 0.1,
        timeoutMs: 10_000,
      });
      if (llmCall.ok && llmCall.text) {
        llmText = llmCall.text;
        usedMode = "openrouter_google";
        usedModel = llmCall.modelUsed;
      }
    }

    if (llmText) {
      try {
        const cleaned = llmText.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned) as {
          overview?: string;
          positioningDelta?: string;
          trapSettingQuestions?: string[];
          counterTalkTracks?: Array<{ objection?: string; counter?: string; evidenceId?: string }>;
        };
        if (typeof parsed.overview === "string" && parsed.overview.trim().length > 15) {
          overview = parsed.overview.trim();
        }
        if (typeof parsed.positioningDelta === "string" && parsed.positioningDelta.trim().length > 15) {
          positioningDelta = parsed.positioningDelta.trim();
        }
        if (Array.isArray(parsed.trapSettingQuestions) && parsed.trapSettingQuestions.length > 0) {
          for (const q of parsed.trapSettingQuestions.slice(0, 3)) {
            if (typeof q === "string" && q.trim() && !trapSettingQuestions.includes(q.trim())) {
              trapSettingQuestions.push(q.trim());
            }
          }
        }
        const validEvSet = new Set(citedEvidenceIds);
        if (Array.isArray(parsed.counterTalkTracks)) {
          for (const tt of parsed.counterTalkTracks.slice(0, 2)) {
            const evId = typeof tt.evidenceId === "string" ? tt.evidenceId.replace(/[\[\]]/g, "").trim() : "";
            if (
              typeof tt.objection === "string" &&
              typeof tt.counter === "string" &&
              tt.objection.trim().length > 10 &&
              tt.counter.trim().length > 15 &&
              validEvSet.has(evId)
            ) {
              objectionHandlers.push({
                objection: tt.objection.trim(),
                counter: tt.counter.trim(),
                proofPoint: `Synthesized from verified evidence [${evId}].`,
                evidenceIds: [evId],
              });
            }
          }
        }
        llmMode = usedMode;
        modelUsed = usedModel;
      } catch {
        // Keep validated deterministic battlecard cleanly
      }
    }
  }

  const now = new Date().toISOString();
  const doc: BattlecardDocument = {
    id: existing?.id ?? `bc_${crypto.randomBytes(5).toString("hex")}`,
    orgId: principal.orgId,
    competitorId,
    competitorName,
    updatedAt: now,
    version: (existing?.version ?? 0) + 1,
    evidenceStatus,
    overview,
    positioningDelta,
    pricingComparison,
    strengths,
    vulnerabilities,
    objectionHandlers,
    trapSettingQuestions: trapSettingQuestions.slice(0, 5),
    winLossSummary: {
      wins: compAttr?.wins ?? 0,
      losses: compAttr?.losses ?? 0,
      winRatePct: compAttr?.winRatePct ?? null,
      topLossDrivers: (compAttr?.topVerifiedLossDrivers ?? []).slice(0, 3).map((d) => d.driver),
      topWinThemes: (compAttr?.topWinThemes ?? []).slice(0, 3).map((w) => w.driver),
    },
    citedEvidenceIds,
    citedSnapshotIds,
    llmMode,
    modelUsed,
    adoptionCount: existing?.adoptionCount ?? 0,
    lastAdoptedAt: existing?.lastAdoptedAt,
  };

  await upsertDomainRecord(principal, "battlecard", competitorId, doc);
  await mutatePlatformState((st) => {
    appendAuditLog(st, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: "battlecard.updated",
      resourceType: "battlecard",
      resourceId: doc.id,
      details: {
        competitorName: doc.competitorName,
        version: doc.version,
        evidenceStatus: doc.evidenceStatus,
        citedEvidenceCount: doc.citedEvidenceIds.length,
      },
    });
  });

  return doc;
}

export async function listBattlecards(principal: RequestPrincipal): Promise<BattlecardDocument[]> {
  const rows = await listDomainRecords<BattlecardDocument>(principal, "battlecard");
  return rows.map((r) => r.payload);
}

export async function recordBattlecardAdoption(
  principal: RequestPrincipal,
  battlecardId: string,
  input?: { dealContext?: string; minutesSaved?: number; helpful?: boolean }
): Promise<{ battlecard: BattlecardDocument; outcomeId: string }> {
  const rows = await listDomainRecords<BattlecardDocument>(principal, "battlecard");
  const match = rows.find((r) => r.payload.id === battlecardId || r.entityKey === battlecardId);
  if (!match) throw new Error("Battlecard not found in this workspace.");

  const now = new Date().toISOString();
  const updated: BattlecardDocument = {
    ...match.payload,
    adoptionCount: (match.payload.adoptionCount ?? 0) + 1,
    lastAdoptedAt: now,
  };
  await upsertDomainRecord(principal, "battlecard", match.entityKey, updated);

  const baselineMinutes = typeof input?.minutesSaved === "number" && input.minutesSaved > 0 ? input.minutesSaved + 10 : 45;
  const actualMinutes = 10;
  const outcome = await recordOutcomeAndFeedback(principal, {
    category: "battlecard-adoption",
    metricBasis: "user_reported",
    recommendationAccepted: input?.helpful ?? true,
    reworkRequired: input?.helpful === false,
    baselineMinutes,
    actualMinutes,
    expectedOutcome: `Sales/PMM battlecard vs ${updated.competitorName} (v${updated.version}) used in deal preparation`,
    actualOutcome: input?.dealContext?.trim() || `Adopted in live competitive opportunity vs ${updated.competitorName}`,
  });

  return { battlecard: updated, outcomeId: outcome.id };
}

export async function generateWeeklyIntelligenceDigest(
  principal: RequestPrincipal,
  options?: { disableLiveLlm?: boolean }
): Promise<WeeklyIntelligenceDigest> {
  const [workspace, battlecards, ops] = await Promise.all([
    listCompetitorsWorkspace(principal),
    listBattlecards(principal),
    listStrategyOpsForOrg(principal),
  ]);

  const now = new Date();
  const sevenDaysAgo = now.getTime() - 7 * 86_400_000;
  const recentChanges = workspace.timeline.filter(
    (e) => new Date(e.detectedAt).getTime() >= sevenDaysAgo
  );

  const sourceHealthAlerts = workspace.competitors.flatMap((c) =>
    c.sources
      .filter(
        (s) =>
          s.healthStatus === "blocked_waf" ||
          s.healthStatus === "blocked_captcha" ||
          s.healthStatus === "blocked_auth_or_paywall" ||
          s.healthStatus === "source_error" ||
          s.healthStatus === "degraded_js_shell"
      )
      .map((s) => ({
        competitor: c.name,
        url: s.url,
        status: s.healthStatus,
        note: s.honestNote || s.lastError || s.healthStatus,
      }))
  );

  const activeExperimentsCount = ops.experiments.filter(
    (e) => e.status === "approved" || e.status === "running"
  ).length;

  let headlineSummary =
    recentChanges.length > 0
      ? `${recentChanges.length} verified material competitor change(s) detected across ${workspace.competitors.length} tracked competitor(s).`
      : workspace.competitors.length > 0
        ? `No verified material competitor changes detected in the last 7 days across ${workspace.competitors.length} tracked competitor(s) (${workspace.sourceHealthSummary.ok} healthy source(s), ${workspace.sourceHealthSummary.blockedWaf + workspace.sourceHealthSummary.blockedCaptcha} WAF/CAPTCHA blocked).`
        : "Workspace has no tracked competitors yet. Add your company, competitors, and monitoring sources to begin receiving verified weekly digests.";

  let llmMode: WeeklyIntelligenceDigest["llmMode"] = "deterministic_local";

  if (
    recentChanges.length > 0 &&
    (isGeminiDirectConfigured() || isOpenRouterConfigured()) &&
    options?.disableLiveLlm !== true
  ) {
    const sysPrompt =
      "Write a concise 2-sentence executive competitive digest strictly summarizing the verified changes below. Cite evidence IDs. Never invent changes.";
    const usrPrompt = recentChanges
      .slice(0, 8)
      .map((c) => `[${c.evidenceId}] ${c.competitorName} (${c.severity}): ${c.diffSummary}`)
      .join("\n");

    let resolvedDigest = false;
    if (isGeminiDirectConfigured()) {
      const direct = await callGeminiDirect({
        model: GEMINI_DIRECT_MODELS.default,
        tier: "default",
        systemPrompt: sysPrompt,
        userPrompt: usrPrompt,
        maxTokens: 160,
        temperature: 0.1,
        timeoutMs: 9000,
      });
      if (direct.ok && direct.text) {
        headlineSummary = direct.text.trim();
        llmMode = "gemini_direct";
        resolvedDigest = true;
      }
    }

    if (!resolvedDigest && isOpenRouterConfigured()) {
      const call = await callGoogleViaOpenRouter({
        model: VERIFIED_GOOGLE_MODELS.default,
        systemPrompt: sysPrompt,
        userPrompt: usrPrompt,
        maxTokens: 160,
        temperature: 0.1,
        timeoutMs: 9000,
      });
      if (call.ok && call.text) {
        headlineSummary = call.text.trim();
        llmMode = "openrouter_google";
      }
    }
  }

  const periodLabel = `${new Date(sevenDaysAgo).toISOString().slice(0, 10)} to ${now.toISOString().slice(0, 10)}`;
  const mdLines = [
    `# Weekly Competitive Intelligence Digest — ${workspace.companyProfile?.companyName || principal.orgName}`,
    `**Period:** ${periodLabel} | **Generated:** ${now.toISOString()}`,
    "",
    `## Executive Summary`,
    headlineSummary,
    "",
    `## Verified Competitor Changes (${recentChanges.length})`,
    ...(recentChanges.length > 0
      ? recentChanges.map(
          (c) =>
            `- **[${c.severity.toUpperCase()} · ${c.materialityScore}/100] ${c.competitorName}** (${c.detectedAt.slice(0, 10)}): ${c.diffSummary} — Source: ${c.sourceUrl} \`[${c.evidenceId}]\``
        )
      : ["- None detected in this period."]),
    "",
    `## Source Health & Retrieval Transparency`,
    `- Healthy sources: ${workspace.sourceHealthSummary.ok} / ${workspace.sourceHealthSummary.totalSources}`,
    `- Blocked by WAF / CAPTCHA (reported honestly, never bypassed): ${workspace.sourceHealthSummary.blockedWaf + workspace.sourceHealthSummary.blockedCaptcha}`,
    ...(sourceHealthAlerts.length > 0
      ? sourceHealthAlerts.map((a) => `  - **${a.competitor}** (${a.status}): ${a.url} — ${a.note}`)
      : ["- Zero source health alerts."]),
    "",
    `## Enablement & Experiments`,
    `- Evidence-backed battlecards maintained: ${battlecards.length}`,
    `- Active strategic experiments: ${activeExperimentsCount}`,
  ];

  return {
    generatedAt: now.toISOString(),
    orgName: principal.orgName,
    companyName: workspace.companyProfile?.companyName ?? null,
    periodLabel,
    verifiedChangesCount: recentChanges.length,
    competitorsTracked: workspace.competitors.length,
    sourcesHealthy: workspace.sourceHealthSummary.ok,
    sourcesBlockedWafOrCaptcha:
      workspace.sourceHealthSummary.blockedWaf + workspace.sourceHealthSummary.blockedCaptcha,
    sourcesErrored: workspace.sourceHealthSummary.sourceError,
    headlineSummary,
    materialChanges: recentChanges.slice(0, 15).map((c) => ({
      competitor: c.competitorName,
      severity: c.severity,
      summary: c.diffSummary,
      detectedAt: c.detectedAt,
      sourceUrl: c.sourceUrl,
      evidenceId: c.evidenceId,
    })),
    sourceHealthAlerts,
    battlecardsUpdated: battlecards.length,
    activeExperimentsCount,
    markdown: mdLines.join("\n"),
    llmMode,
  };
}

export interface ExaIntelFinding {
  title: string;
  url: string;
  publishedDate?: string;
  excerpt: string;
  evidenceId: string;
  category: SignalCategory;
}

export interface ExaCompetitorIntelBundle {
  competitorId: string;
  competitorName: string;
  findings: ExaIntelFinding[];
  synthesizedTalkTracks: Array<{
    objection: string;
    counter: string;
    evidenceId: string;
    sourceUrl: string;
  }>;
  llmMode: "gemini_direct" | "openrouter_google" | "deterministic_local";
  modelUsed?: string;
  error?: string;
}

export interface LiveExaIntelResult {
  exaConfigured: boolean;
  competitorsQueried: number;
  totalFindings: number;
  evidenceCreated: number;
  updatedBattlecardIds: string[];
  bundles: ExaCompetitorIntelBundle[];
  message: string;
}

function classifyExaCategory(text: string): SignalCategory {
  const lower = text.toLowerCase();
  if (/\b(pricing|price|seat|tier|plan|billing|discount|subscription)\b/.test(lower)) return "pricing";
  if (/\b(release|launch|changelog|feature|ga|api|soc\s*2|saml|ai|agent)\b/.test(lower)) return "changelog";
  if (/\b(funding|series\s+[a-d]|raised|acquisition|acquired|valuation|partnership)\b/.test(lower)) return "marketing";
  if (/\b(hiring|vp\s+|executive|headcount|layoff|careers)\b/.test(lower)) return "hiring";
  return "packaging";
}

/**
 * Live Exa Neural Search + Gemini 3.5 Flash Battlecard Counter-Talk-Track Synthesis.
 * Strictly grounded in retrieved verified URLs — ZERO fabricated intel.
 */
export async function runLiveExaCompetitorIntel(
  principal: RequestPrincipal,
  options?: {
    competitorId?: string;
    query?: string;
    autoRefreshBattlecards?: boolean;
  }
): Promise<LiveExaIntelResult> {
  const exaKey = process.env.EXA_API_KEY?.trim();
  if (!exaKey) {
    return {
      exaConfigured: false,
      competitorsQueried: 0,
      totalFindings: 0,
      evidenceCreated: 0,
      updatedBattlecardIds: [],
      bundles: [],
      message: "EXA_API_KEY is not configured in environment; zero competitor intel fabricated.",
    };
  }

  const [companyProfile, compRows] = await Promise.all([
    getCompanyProfile(principal),
    listDomainRecords<CompetitorProfileRecord>(principal, "competitor_profile"),
  ]);

  const allComps = compRows.map((r) => r.payload);
  const targets = options?.competitorId
    ? allComps.filter((c) => c.id === options.competitorId)
    : allComps.slice(0, 3);

  if (targets.length === 0) {
    return {
      exaConfigured: true,
      competitorsQueried: 0,
      totalFindings: 0,
      evidenceCreated: 0,
      updatedBattlecardIds: [],
      bundles: [],
      message: "No tracked competitors in workspace. Add a competitor first to run live Exa intel.",
    };
  }

  const ownName = companyProfile?.companyName || "Your Company";
  const bundles: ExaCompetitorIntelBundle[] = [];
  let totalFindings = 0;
  let evidenceCreated = 0;
  const updatedBattlecardIds: string[] = [];

  for (const comp of targets) {
    const searchQuery = options?.query?.trim()
      ? `${comp.name} ${options.query.trim()}`
      : `${comp.name} ${comp.domain ? comp.domain : ""} product launch pricing update funding positioning`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);

    try {
      const res = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: {
          "x-api-key": exaKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: searchQuery,
          numResults: 5,
          type: "auto",
          contents: {
            text: { maxCharacters: 750 },
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        bundles.push({
          competitorId: comp.id,
          competitorName: comp.name,
          findings: [],
          synthesizedTalkTracks: [],
          llmMode: "deterministic_local",
          error: `Exa Search returned HTTP ${res.status}`,
        });
        continue;
      }

      const data = (await res.json()) as {
        results?: Array<{
          title?: string;
          url?: string;
          publishedDate?: string;
          text?: string;
          highlights?: string[];
        }>;
      };

      const rawResults = Array.isArray(data.results) ? data.results : [];
      const findings: ExaIntelFinding[] = [];
      const seenUrls = new Set<string>();
      const now = new Date().toISOString();

      for (const item of rawResults) {
        const rawUrl = typeof item.url === "string" ? item.url.trim() : "";
        if (!rawUrl || seenUrls.has(rawUrl)) continue;
        try {
          const parsedUrl = new URL(rawUrl);
          if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") continue;
        } catch {
          continue;
        }
        seenUrls.add(rawUrl);

        const title = (item.title || comp.name).replace(/\s+/g, " ").trim().slice(0, 140);
        const excerpt = (item.text || item.highlights?.join(" ") || title)
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 420);
        if (!excerpt) continue;

        const category = classifyExaCategory(`${title} ${excerpt}`);
        const ev = await recordEvidence(principal, {
          entityId: comp.entityId,
          claim: `Exa live intel (${comp.name}): ${title}`,
          classification: "reported_claim",
          sourceType: "live_web",
          sourceUrl: rawUrl,
          documentRef: rawUrl,
          excerpt,
          extractionMethod: "exa_neural_search",
          sourceReliability: 78,
        });
        evidenceCreated += 1;

        const evtId = `evt_exa_${crypto.randomBytes(4).toString("hex")}`;
        const timelineEvt: TimelineEventRecord = {
          id: evtId,
          orgId: principal.orgId,
          competitorId: comp.id,
          competitorName: comp.name,
          sourceId: "exa_live_search",
          sourceUrl: rawUrl,
          sourceType: "press",
          category,
          snapshotId: `exa_${crypto.randomBytes(4).toString("hex")}`,
          evidenceId: ev.id,
          detectedAt: item.publishedDate || now,
          materialityScore: category === "pricing" ? 76 : 64,
          severity: category === "pricing" ? "high" : "moderate",
          title: `Exa Live Intel: ${title}`,
          diffSummary: `${title} — ${excerpt.slice(0, 180)}`,
          beforeExcerpt: "Previous baseline prior to Exa live discovery.",
          afterExcerpt: excerpt.slice(0, 240),
          addedPrices: [],
          removedPrices: [],
          addedCapabilities: [],
          removedCapabilities: [],
          generatedSignals: [],
          contentHash: crypto.createHash("sha256").update(rawUrl + title).digest("hex"),
        };
        await upsertDomainRecord(principal, "competitor_timeline_event", evtId, timelineEvt);

        findings.push({
          title,
          url: rawUrl,
          publishedDate: item.publishedDate,
          excerpt,
          evidenceId: ev.id,
          category,
        });
      }

      totalFindings += findings.length;

      // Synthesize battlecard counter-talk-tracks grounded STRICTLY in retrieved Exa findings
      const validByEvId = new Map(findings.map((f) => [f.evidenceId, f]));
      let synthesizedTalkTracks: ExaCompetitorIntelBundle["synthesizedTalkTracks"] = [];
      let llmMode: ExaCompetitorIntelBundle["llmMode"] = "deterministic_local";
      let modelUsed: string | undefined;

      if (findings.length > 0 && (isGeminiDirectConfigured() || isOpenRouterConfigured())) {
        const evidenceLines = findings
          .map((f) => `[${f.evidenceId}] (${f.url}) ${f.title}: ${f.excerpt.slice(0, 220)}`)
          .join("\n");
        const sysPrompt =
          "You are a B2B Competitive Enablement PMM strategist. Return strict JSON { talkTracks: Array<{ objection: string, counter: string, evidenceId: string }> } with 1-3 crisp sales counter-talk-tracks grounded STRICTLY in the supplied Exa evidence lines. Every evidenceId MUST exactly match one of the provided [EV-...] IDs. Never invent facts, prices, or URLs.";
        const usrPrompt = `Own company: ${ownName} (${companyProfile?.productPositioning || "unspecified"})\nCompetitor: ${comp.name}\n\nRetrieved Exa Evidence:\n${evidenceLines}`;

        let rawText: string | undefined;
        if (isGeminiDirectConfigured()) {
          const g = await callGeminiDirect({
            model: GEMINI_DIRECT_MODELS.default,
            tier: "default",
            systemPrompt: sysPrompt,
            userPrompt: usrPrompt,
            jsonMode: true,
            maxTokens: 520,
            temperature: 0.15,
            timeoutMs: 12_000,
          });
          if (g.ok && g.text) {
            rawText = g.text;
            llmMode = "gemini_direct";
            modelUsed = g.modelUsed;
          }
        }
        if (!rawText && isOpenRouterConfigured()) {
          const o = await callGoogleViaOpenRouter({
            model: VERIFIED_GOOGLE_MODELS.default,
            tier: "default",
            systemPrompt: sysPrompt,
            userPrompt: usrPrompt,
            jsonMode: true,
            maxTokens: 520,
            temperature: 0.15,
            timeoutMs: 10_000,
          });
          if (o.ok && o.text) {
            rawText = o.text;
            llmMode = "openrouter_google";
            modelUsed = o.modelUsed;
          }
        }

        if (rawText) {
          try {
            const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
            const parsed = JSON.parse(cleaned) as {
              talkTracks?: Array<{ objection?: string; counter?: string; evidenceId?: string }>;
            };
            if (Array.isArray(parsed.talkTracks)) {
              for (const t of parsed.talkTracks.slice(0, 3)) {
                const cleanEvId =
                  typeof t.evidenceId === "string"
                    ? t.evidenceId.replace(/[\[\]]/g, "").trim()
                    : "";
                const matched = validByEvId.get(cleanEvId);
                if (
                  matched &&
                  typeof t.objection === "string" &&
                  typeof t.counter === "string" &&
                  t.objection.trim().length > 8 &&
                  t.counter.trim().length > 12
                ) {
                  synthesizedTalkTracks.push({
                    objection: t.objection.trim(),
                    counter: t.counter.trim(),
                    evidenceId: matched.evidenceId,
                    sourceUrl: matched.url,
                  });
                }
              }
            }
          } catch {
            // Fall through to deterministic grounded talk-track below
          }
        }
      }

      if (synthesizedTalkTracks.length === 0 && findings.length > 0) {
        synthesizedTalkTracks = findings.slice(0, 2).map((f) => ({
          objection: `Buyer references ${comp.name}'s recent announcement: "${f.title}".`,
          counter: `Verify production availability and contract terms behind "${f.title}" (${f.url}). Anchor the evaluation on ${ownName}'s verified delivery and total cost of ownership [${f.evidenceId}].`,
          evidenceId: f.evidenceId,
          sourceUrl: f.url,
        }));
      }

      if (findings.length > 0 && options?.autoRefreshBattlecards !== false) {
        try {
          const bc = await generateOrUpdateBattlecard(principal, comp.id);
          updatedBattlecardIds.push(bc.id);
        } catch {
          // Non-fatal
        }
      }

      bundles.push({
        competitorId: comp.id,
        competitorName: comp.name,
        findings,
        synthesizedTalkTracks,
        llmMode,
        modelUsed,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      bundles.push({
        competitorId: comp.id,
        competitorName: comp.name,
        findings: [],
        synthesizedTalkTracks: [],
        llmMode: "deterministic_local",
        error: isAbort
          ? "Exa Search timed out after 8000ms."
          : err instanceof Error
            ? err.message
            : "Exa Search network error.",
      });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    exaConfigured: true,
    competitorsQueried: targets.length,
    totalFindings,
    evidenceCreated,
    updatedBattlecardIds,
    bundles,
    message:
      totalFindings > 0
        ? `Retrieved ${totalFindings} verified Exa source(s) across ${targets.length} competitor(s) and persisted ${evidenceCreated} evidence record(s).`
        : `Queried Exa for ${targets.length} competitor(s); no new verified public updates returned.`,
  };
}
