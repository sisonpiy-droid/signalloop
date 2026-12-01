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

export interface ScoredSignal extends StructuredDiff {
  materialityScore: number;
  urgency: UrgencyLevel;
  evidenceConfidence: number;
  classification: "signal" | "noise";
  strategicTag: string;
  rationale: string;
  matchedRules: string[];
}

export interface DebateMove {
  title: string;
  impact: string;
  metric: string;
}

export interface DebateArgument {
  agent: "Offense" | "Defense";
  agentLabel: string;
  round: 1 | 2;
  headline: string;
  thesis: string;
  moves: DebateMove[];
  targetObjection?: string;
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
  };
  deepeningLoop: DeepeningCheck;
  recommendedWindowDays: number;
}

export interface BattlecardEntry {
  competitor: string;
  objection: string;
  counter: string;
  proofPoint: string;
  winTheme: string;
}

export interface ExperimentTicket {
  id: string;
  title: string;
  owner: string;
  lane: "GTM" | "Product" | "Pricing" | "Engineering";
  effort: "S" | "M" | "L";
  impact: "High" | "Medium";
  successMetric14d: string;
  linkedSignalId: string;
}

export interface ExecutionArtifacts {
  slackBriefMarkdown: string;
  battlecard: BattlecardEntry[];
  tickets: ExperimentTicket[];
}

export interface LLMConfig {
  provider?: "gemini" | "openai";
  apiKey?: string;
  model?: string;
}

export interface AnalysisRequest {
  presetId?: string;
  constraints: CompanyConstraints;
  snapshots: CompetitorSnapshotItem[];
  liveUrls?: LiveUrlTarget[];
  llmConfig?: LLMConfig;
}

export interface AnalysisTelemetry {
  totalSnapshots: number;
  diffCount: number;
  materialCount: number;
  noiseCount: number;
  signalToNoiseRatio: number;
  debateRounds: number;
  deepeningTriggered: boolean;
}

export interface AnalysisResult {
  runId: string;
  timestamp: string;
  mode: "live-llm" | "hybrid-deterministic";
  providerUsed: string;
  fallbackReason?: string;
  latencyMs: number;
  constraints: CompanyConstraints;
  diffs: StructuredDiff[];
  scoredSignals: ScoredSignal[];
  materialSignals: ScoredSignal[];
  filteredNoise: ScoredSignal[];
  debate: {
    round1: {
      offense: DebateArgument;
      defense: DebateArgument;
    };
    round2: {
      offense: DebateArgument;
      defense: DebateArgument;
    };
    verdict: JudgeVerdict;
  };
  artifacts: ExecutionArtifacts;
  telemetry: AnalysisTelemetry;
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
