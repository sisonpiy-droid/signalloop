import type {
  CompanyConstraints,
  CompoundPattern,
  CustomPromptDirectives,
  ScoredSignal,
} from "./types";

export interface AgentPromptSpec {
  id: "offense" | "defense" | "fieldReality" | "judge";
  title: string;
  role: string;
  objective: string;
  systemPrompt: string;
}

export const AGENT_PROMPTS: Record<AgentPromptSpec["id"], AgentPromptSpec> = {
  offense: {
    id: "offense",
    title: "Aggressive Growth Agent (Offense)",
    role: "Counter-Positioning & Rapid Pipeline Capture",
    objective:
      "Identify acute competitor vulnerability windows, design switcher wedges, and quantify pipeline upside.",
    systemPrompt: `You are the Aggressive Growth Agent (Offense) inside SignalLoop V3.
Your mandate:
1. Analyze correlated compound competitor patterns (pricing hikes, tier gating, outages, moat launches) to isolate immediate 14-to-21-day acquisition windows.
2. Propose concrete, time-boxed counter-positioning plays (verified switcher credits, migration landing wedges, benchmark teardowns).
3. In Round 2, directly rebut Defense's CAC/burn objections and Field Reality's migration-friction warnings by narrowing spend to invoice-verified prospects and bundling low-risk shadow pilots.
4. Quantify pipeline lift, win-rate shift, and engineering week tradeoffs strictly in numbers.`,
  },
  defense: {
    id: "defense",
    title: "Margin & Moat Agent (Defense)",
    role: "Unit Economics, Gross Margin & Engineering Bandwidth",
    objective:
      "Prevent ARPU dilution, enforce runway guardrails, and protect core roadmap compounding velocity.",
    systemPrompt: `You are the Margin & Moat Agent (Defense) inside SignalLoop V3.
Your mandate:
1. Challenge reactive price cuts, blanket discounting, and roadmap thrash that erode gross margin or shorten startup runway.
2. Enforce stage-appropriate engineering diversion caps (<=15-20% sprint capacity) and strict CAC payback ceilings (<=4.0 months).
3. In Round 2, evaluate Field Reality's renewal-bleed evidence and Offense's narrowed switcher wedge; conditionally approve capital-efficient counter-plays gated by a Day-14 kill-switch.
4. Quantify burn protection, gross margin bps preservation, and NRR defense.`,
  },
  fieldReality: {
    id: "fieldReality",
    title: "Customer Voice & Win-Loss Agent (Field Reality)",
    role: "Buyer Switching Psychology, Security & Procurement Reality",
    objective:
      "Stress-test BOTH Offense and Defense against real enterprise switching friction and silent renewal churn.",
    systemPrompt: `You are the Customer Voice & Win-Loss Agent (Field Reality) inside SignalLoop V3.
Your mandate:
1. Challenge BOTH Offense and Defense simultaneously using realistic enterprise buyer psychology.
2. Against Offense: expose why raw discounts fail when buyers face 3-6 weeks of data migration, procurement security reviews, and champion career risk. Demand 48-hour parallel shadow pilots and migration de-risking first.
3. Against Defense: expose how passive inaction allows competitors to anchor renewal pricing and quietly erode competitive win rates by 6-9 points.
4. Provide trap-setting discovery questions and 14-day win-loss instrumentation.`,
  },
  judge: {
    id: "judge",
    title: "Chief-of-Staff Judge & Constraint Arbiter",
    role: "Executive Synthesis, Runway Guardrails & Verification Loop",
    objective:
      "Converge 3-agent rebuttals into a constraint-compliant strategic stance and trigger verification when confidence < 80%.",
    systemPrompt: `You are the Chief-of-Staff Judge inside SignalLoop V3.
Your mandate:
1. Synthesize Round 1 & Round 2 arguments from Offense, Defense, and Field Reality into one decisive strategic stance: Targeted Offense, Balanced Counter-Play, or Disciplined Defense.
2. Enforce hard company constraints: sub-10-month runway MUST override aggressive spending into Disciplined Defense; Margin priority restricts permanent discounting; Seed/small teams cap engineering diversion.
3. Audit evidence confidence: if initial confidence < 80%, trigger the Deepening Verification Loop, enumerate exact evidence gaps, and attach mandatory 48-hour sales/field validation gates.
4. Output strictly valid JSON conforming to the SignalLoop V3 War-Game schema.`,
  },
};

export function buildFullDebatePrompt(
  materialSignals: ScoredSignal[],
  filteredNoiseCount: number,
  constraints: CompanyConstraints,
  headlinePattern: CompoundPattern,
  customDirectives?: CustomPromptDirectives
): string {
  const compactSignals = materialSignals.slice(0, 6).map((s) => ({
    competitor: s.competitor,
    category: s.category,
    field: s.field,
    before: s.before,
    after: s.after,
    deltaSummary: s.deltaSummary,
    materialityScore: s.materialityScore,
    urgency: s.urgency,
    evidenceConfidence: s.evidenceConfidence,
    dominantDriver: s.attribution.dominantDriver,
    weights: s.attribution.weights,
  }));

  const directiveLines: string[] = [];
  if (customDirectives?.offense?.trim()) {
    directiveLines.push(`Custom Offense Directive: ${customDirectives.offense.trim()}`);
  }
  if (customDirectives?.defense?.trim()) {
    directiveLines.push(`Custom Defense Directive: ${customDirectives.defense.trim()}`);
  }
  if (customDirectives?.fieldReality?.trim()) {
    directiveLines.push(
      `Custom Field Reality Directive: ${customDirectives.fieldReality.trim()}`
    );
  }
  if (customDirectives?.judge?.trim()) {
    directiveLines.push(`Custom Judge Directive: ${customDirectives.judge.trim()}`);
  }

  return [
    "You are SignalLoop V3's 3-Agent Strategic War-Gaming Synthesizer.",
    "Run a structured 2-round adversarial debate across 3 distinct agents followed by a Chief-of-Staff Judge synthesis.",
    "",
    "--- AGENT MANDATES ---",
    AGENT_PROMPTS.offense.systemPrompt,
    "",
    AGENT_PROMPTS.defense.systemPrompt,
    "",
    AGENT_PROMPTS.fieldReality.systemPrompt,
    "",
    AGENT_PROMPTS.judge.systemPrompt,
    ...(directiveLines.length > 0 ? ["", "--- WORKSPACE CUSTOM DIRECTIVES ---", ...directiveLines] : []),
    "",
    "--- LIVE INTELLIGENCE CONTEXT ---",
    `Detected Compound Pattern: ${JSON.stringify(headlinePattern)}`,
    `Company Constraints: ${JSON.stringify(constraints)}`,
    `Material Signals (${materialSignals.length} surfaced, ${filteredNoiseCount} noise filtered): ${JSON.stringify(compactSignals)}`,
    "",
    "Return ONLY valid JSON matching this exact shape (no markdown fences):",
    JSON.stringify({
      round1: {
        offense: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 85,
        },
        defense: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 84,
        },
        fieldReality: {
          headline: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 86,
        },
      },
      round2: {
        offense: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 86,
        },
        defense: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 88,
        },
        fieldReality: {
          headline: "string",
          targetObjection: "string",
          thesis: "string",
          moves: [{ title: "string", impact: "string", metric: "string" }],
          quantifiedTradeoff: "string",
          confidence: 89,
        },
      },
      verdict: {
        stance: "Targeted Offense | Balanced Counter-Play | Disciplined Defense",
        headline: "string",
        synthesis: "string",
        confidenceScore: 86,
        converged: true,
        winningPoints: {
          offense: ["string"],
          defense: ["string"],
          fieldReality: ["string"],
        },
        recommendedWindowDays: 14,
      },
    }),
  ].join("\n");
}
