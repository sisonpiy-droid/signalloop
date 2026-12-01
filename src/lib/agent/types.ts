export type SignalCategory =
  | "pricing"
  | "packaging"
  | "changelog"
  | "reviews"
  | "hiring"
  | "outage"
  | "marketing";

export type CompanyStage = "Seed" | "Series A" | "Growth";

export type PriorityKPI = "Growth" | "Balanced" | "Margin";

export interface CompanyConstraints {
  companyName: string;
  stage: CompanyStage;
  priority: PriorityKPI;
  runwayMonths: number;
  teamSize: number;
  primaryKpi: string;
  targetSegment: string;
  productPositioning?: string;
  debateFocusNote?: string;
}

export interface AttributionWeights {
  revenueImpact: number;
  moatThreat: number;
  executionVelocity: number;
  evidenceStrength: number;
}

export interface CustomPromptDirectives {
  offense?: string;
  defense?: string;
  fieldReality?: string;
  judge?: string;
}

export interface CompetitorSnapshotItem {
  id: string;
  competitor: string;
  category: SignalCategory;
  field: string;
  baselineValue: string;
  currentValue: string;
  detectedAt: string;
  evidenceSnippet: string;
  sourceUrl?: string;
}

export interface LiveUrlTarget {
  competitor: string;
  url: string;
  category?: SignalCategory;
  baselineText?: string;
}

export interface LiveSnapshotRecord {
  id: string;
  url: string;
  competitor: string;
  category: SignalCategory;
  capturedAt: string;
  httpStatus: number;
  title: string;
  wordCount: number;
  contentHash: string;
  extractedPrices: string[];
  extractedHeadings: string[];
  securityKeywords: string[];
  featureKeywords: string[];
  summaryText: string;
  byteLength: number;
}

export interface SnapshotDiffResult {
  hasChanged: boolean;
  hashChanged: boolean;
  addedPrices: string[];
  removedPrices: string[];
  addedHeadings: string[];
  removedHeadings: string[];
  addedKeywords: string[];
  removedKeywords: string[];
  wordCountDelta: number;
  wordCountDeltaPct: number | null;
  generatedSnapshots: CompetitorSnapshotItem[];
  diffSummary: string;
}

export interface WatchlistItem {
  id: string;
  competitor: string;
  url: string;
  category: SignalCategory;
  label: string;
  createdAt: string;
  baselineSnapshot?: LiveSnapshotRecord;
  latestSnapshot?: LiveSnapshotRecord;
  history: LiveSnapshotRecord[];
  lastDiff?: SnapshotDiffResult;
}

export interface WebhookDeliveryLog {
  id: string;
  timestamp: string;
  targetUrlMasked: string;
  status: "delivered" | "blocked" | "failed" | "preview";
  httpStatus?: number;
  latencyMs: number;
  message: string;
}

export type DiffChangeType = "added" | "removed" | "modified" | "spike";

export interface StructuredDiff {
  id: string;
  competitor: string;
  category: SignalCategory;
  field: string;
  before: string;
  after: string;
  deltaSummary: string;
  deltaPercent: number | null;
  changeType: DiffChangeType;
  sourceUrl?: string;
  evidenceSnippet: string;
  detectedAt: string;
}

export type UrgencyLevel = "High" | "Med" | "Low";

export interface FeatureAttribution {
  revenueImpact: number; // 0-100 (weight 32%)
  moatThreat: number; // 0-100 (weight 26%)
  executionVelocity: number; // 0-100 (weight 22%)
  evidenceStrength: number; // 0-100 (weight 20%)
  noisePenalty: number; // <= 0 deduction for cosmetic/PR indicators
  weights: {
    revenueImpact: number;
    moatThreat: number;
    executionVelocity: number;
    evidenceStrength: number;
  };
  dominantDriver: string;
  explanation: string;
}

export interface ScoredSignal extends StructuredDiff {
  materialityScore: number;
  urgency: UrgencyLevel;
  evidenceConfidence: number;
  classification: "signal" | "noise";
  strategicTag: string;
  rationale: string;
  matchedRules: string[];
  attribution: FeatureAttribution;
}

export type PatternArchetype =
  | "upmarket-pivot"
  | "margin-squeeze-crack"
  | "moat-leapfrog"
  | "predatory-blitz"
  | "incumbent-fragility"
  | "isolated-move"
  | "baseline-calm";

export interface CompoundPattern {
  id: string;
  name: string;
  archetype: PatternArchetype;
  threatScore: number; // 0-100
  urgencyWindowDays: number;
  supportingSignalIds: string[];
  channelsCorrelated: SignalCategory[];
  competitorsInvolved: string[];
  strategicImplication: string;
  counterOpportunity: string;
}

export interface DebateMove {
  title: string;
  impact: string;
  metric: string;
}

export type DebateAgentRole = "Offense" | "Defense" | "FieldReality";

export interface DebateArgument {
  agent: DebateAgentRole;
  agentLabel: string;
  round: 1 | 2;
  headline: string;
  thesis: string;
  moves: DebateMove[];
  targetObjection?: string;
  challengesAgents?: DebateAgentRole[];
  quantifiedTradeoff: string;
  confidence: number;
}

export interface ConstraintCheck {
  constraint: string;
  status: "pass" | "warn";
  note: string;
}

export interface DeepeningCheck {
  triggered: boolean;
  initialConfidence: number;
  finalConfidence: number;
  evidenceGaps: string[];
  additionalChecks: string[];
}

export type VerdictStance =
  | "Targeted Offense"
  | "Balanced Counter-Play"
  | "Disciplined Defense";

export type ScenarioId =
  | "aggressive-counter"
  | "balanced-precision"
  | "hold-and-defend";

export interface ScenarioProjection {
  id: ScenarioId;
  label: "Aggressive Counter" | "Balanced Precision" | "Hold & Defend";
  recommended: boolean;
  arrImpactPct: number;
  cacDeltaPct: number;
  engWeeks: number;
  winRateShiftPct: number;
  riskScore: number; // 0-100
  paybackMonths: number;
  summary: string;
}

export interface JudgeVerdict {
  stance: VerdictStance;
  headline: string;
  synthesis: string;
  confidenceScore: number;
  converged: boolean;
  constraintChecks: ConstraintCheck[];
  winningPoints: {
    offense: string[];
    defense: string[];
    fieldReality: string[];
  };
  deepeningLoop: DeepeningCheck;
  recommendedWindowDays: number;
  scenarios: ScenarioProjection[];
}

export interface BattlecardEntry {
  competitor: string;
  buyerPersona: string;
  objection: string;
  counter: string;
  proofPoint: string;
  winTheme: string;
  trapSettingQuestions: string[];
}

export interface ExperimentTicket {
  id: string;
  title: string;
  owner: string;
  lane: "GTM" | "Product" | "Pricing" | "Engineering";
  effort: "S" | "M" | "L";
  impact: "High" | "Medium";
  reach: number;
  impactScore: number;
  confidencePct: number;
  effortWeeks: number;
  riceScore: number;
  priority: "P0" | "P1" | "P2";
  labels: string[];
  successMetric14d: string;
  linkedSignalId: string;
}

export interface ExecutionArtifacts {
  slackBriefMarkdown: string;
  slackBlockKit: Record<string, unknown>;
  battlecard: BattlecardEntry[];
  tickets: ExperimentTicket[];
  boardMemoMarkdown: string;
  boardDeckHtml: string;
  jiraLinearExport: {
    schema: "signalloop-backlog-v3";
    projectKey: string;
    generatedAt: string;
    issues: Array<{
      key: string;
      summary: string;
      assigneeRole: string;
      priority: string;
      labels: string[];
      riceScore: number;
      effortWeeks: number;
      acceptanceCriteria: string;
      linkedSignalId: string;
    }>;
  };
}

export type LLMProvider = "local" | "gemini" | "openai" | "anthropic";

export interface LLMConfig {
  provider?: LLMProvider;
  apiKey?: string;
  model?: string;
}

export interface AnalysisRequest {
  presetId?: string;
  constraints: CompanyConstraints;
  snapshots: CompetitorSnapshotItem[];
  liveUrls?: LiveUrlTarget[];
  llmConfig?: LLMConfig;
  attributionWeights?: Partial<AttributionWeights>;
  customPromptDirectives?: CustomPromptDirectives;
}

export type PipelineNodeId =
  | "watcher-diff"
  | "signal-filter"
  | "pattern-correlator"
  | "debate-r1"
  | "debate-r2"
  | "judge-simulator"
  | "execution-packager";

export interface NodeTelemetry {
  id: PipelineNodeId;
  step: number;
  name: string;
  shortLabel: string;
  agentFile: string;
  status: "completed" | "looped" | "skipped";
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  estimatedCostUsd: number;
  confidenceAfter: number;
  highlight: string;
  payload: Record<string, unknown>;
}

export interface AnalysisTelemetry {
  totalSnapshots: number;
  diffCount: number;
  materialCount: number;
  noiseCount: number;
  patternCount: number;
  signalToNoiseRatio: number;
  debateRounds: number;
  agentCount: number;
  deepeningTriggered: boolean;
  totalTokensEstimate: number;
  estimatedCostUsd: number;
  confidenceProgression: Array<{ stage: string; confidence: number }>;
  nodes: NodeTelemetry[];
}

export interface AnalysisResult {
  runId: string;
  engineVersion: string;
  timestamp: string;
  mode: "live-llm" | "hybrid-deterministic";
  providerUsed: string;
  fallbackReason?: string;
  latencyMs: number;
  appliedWeights: AttributionWeights;
  constraints: CompanyConstraints;
  diffs: StructuredDiff[];
  scoredSignals: ScoredSignal[];
  materialSignals: ScoredSignal[];
  filteredNoise: ScoredSignal[];
  patterns: CompoundPattern[];
  headlinePattern: CompoundPattern;
  debate: {
    round1: {
      offense: DebateArgument;
      defense: DebateArgument;
      fieldReality: DebateArgument;
    };
    round2: {
      offense: DebateArgument;
      defense: DebateArgument;
      fieldReality: DebateArgument;
    };
    verdict: JudgeVerdict;
  };
  artifacts: ExecutionArtifacts;
  telemetry: AnalysisTelemetry;
}

export interface SavedReport {
  id: string;
  runId: string;
  timestamp: string;
  companyName: string;
  presetId?: string;
  stance: VerdictStance;
  headline: string;
  threatScore: number;
  materialCount: number;
  confidenceScore: number;
  result: AnalysisResult;
}

export interface MarketPreset {
  id: string;
  name: string;
  sector: string;
  tagline: string;
  competitors: string[];
  constraints: CompanyConstraints;
  snapshots: CompetitorSnapshotItem[];
}
