"use client";

export function ArchitectureSvg() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
          Platform Architecture
        </h1>
        <p className="text-[13px] text-[#8a8f98] mt-0.5">
          SignalLoop V3 end-to-end topology: SSRF-guarded live snapshot ingestion, calibrated 4-factor
          attribution, 7-node multi-agent war-gaming, multi-provider inference routing, and executive delivery.
        </p>
      </div>

      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 overflow-x-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
            <h2 className="font-mono text-xs font-medium text-[#f7f8f8]">
              SignalLoop V3 — 7-Node Competitive Intelligence &amp; Strategic War-Gaming Topology
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#8a8f98]">
            SSRF Guard · Live HTML Diffs · Editable Weights · Multi-Provider LLM · Board HTML &amp; Slack Webhook
          </span>
        </div>

        <svg
          viewBox="0 0 1180 760"
          className="w-full min-w-[920px] h-auto block font-mono"
          role="img"
          aria-label="SignalLoop V3 Architecture Diagram"
        >
          <defs>
            <marker id="v3-cyan" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#38bdf8" />
            </marker>
            <marker id="v3-green" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#10b981" />
            </marker>
            <marker id="v3-amber" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#f59e0b" />
            </marker>
            <marker id="v3-muted" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#8a8f98" />
            </marker>
          </defs>

          <rect width="1180" height="760" fill="#08090a" rx="6" />

          {/* Boundary: Serverless 7-Node Engine */}
          <rect
            x="224"
            y="24"
            width="932"
            height="624"
            rx="8"
            fill="#0f1011"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
            strokeDasharray="6,4"
          />
          <text x="240" y="45" fill="#8a8f98" fontSize="10" fontWeight="500">
            SERVERLESS 7-NODE WAR-GAMING PIPELINE (POST /api/analyze · /api/snapshot · /api/webhook · /api/test-model)
          </text>

          {/* Boundary: 3-Agent Arena */}
          <rect
            x="484"
            y="68"
            width="414"
            height="446"
            rx="8"
            fill="#08090a"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
          />
          <text x="498" y="86" fill="#8a8f98" fontSize="9" fontWeight="500">
            NODES 4–6: 3-AGENT DEBATE (2 ROUNDS) + JUDGE + 90D SIMULATOR
          </text>

          {/* Connectors */}
          <line x1="196" y1="138" x2="246" y2="138" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />
          <path d="M 196 310 L 214 310 L 214 176 L 246 176" fill="none" stroke="#10b981" strokeWidth="1.3" markerEnd="url(#v3-green)" />
          <line x1="348" y1="202" x2="348" y2="246" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />
          <line x1="348" y1="346" x2="348" y2="390" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />
          <line x1="348" y1="494" x2="348" y2="544" stroke="#8a8f98" strokeWidth="1.2" strokeDasharray="4,3" markerEnd="url(#v3-muted)" />

          {/* Node 3 -> 3-Agent Arena */}
          <path d="M 446 440 L 468 440 L 468 138 L 504 138" fill="none" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />
          <path d="M 468 224 L 504 224" fill="none" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />
          <path d="M 468 310 L 504 310" fill="none" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />

          {/* Rebuttal Bus */}
          <line x1="690" y1="168" x2="690" y2="192" stroke="#f59e0b" strokeWidth="1.3" markerEnd="url(#v3-amber)" />
          <line x1="690" y1="256" x2="690" y2="280" stroke="#10b981" strokeWidth="1.3" markerEnd="url(#v3-green)" />
          <line x1="690" y1="346" x2="690" y2="388" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />

          {/* Deepening Loop */}
          <path
            d="M 552 444 L 502 444 L 502 498 L 880 498 L 880 444 L 832 444"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.3"
            strokeDasharray="4,3"
            markerEnd="url(#v3-amber)"
          />
          <text x="690" y="509" fill="#f59e0b" fontSize="8" textAnchor="middle">
            Deepening Verification Loop (fires when initialConfidence &lt; 80%)
          </text>

          {/* Multi-Provider Inference -> Arena */}
          <line x1="690" y1="546" x2="690" y2="518" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="4,3" markerEnd="url(#v3-cyan)" />

          {/* Judge -> Packager -> Deliverables */}
          <path d="M 832 430 L 920 430 L 920 194 L 942 194" fill="none" stroke="#10b981" strokeWidth="1.4" markerEnd="url(#v3-green)" />
          <line x1="1040" y1="250" x2="1040" y2="304" stroke="#38bdf8" strokeWidth="1.4" markerEnd="url(#v3-cyan)" />

          {/* Left Column: App Shell + Live Watchlist */}
          <rect x="24" y="82" width="172" height="122" rx="6" fill="#191a1b" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <text x="110" y="106" fill="#f7f8f8" fontSize="11" fontWeight="600" textAnchor="middle">Enterprise SaaS UI</text>
          <text x="110" y="124" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Left Sidebar + Cmd+K</text>
          <text x="110" y="140" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Live What-If Simulator</text>
          <text x="110" y="156" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Calibration &amp; Prompts</text>
          <text x="110" y="172" fill="#38bdf8" fontSize="8.5" textAnchor="middle">localStorage Workspace</text>
          <text x="110" y="188" fill="#8a8f98" fontSize="8" textAnchor="middle">Saved Reports History</text>

          <rect x="24" y="246" width="172" height="134" rx="6" fill="#191a1b" stroke="rgba(16,185,129,0.4)" strokeWidth="1" />
          <text x="110" y="270" fill="#f7f8f8" fontSize="11" fontWeight="600" textAnchor="middle">Live Intel Ingestion</text>
          <text x="110" y="288" fill="#10b981" fontSize="8.5" textAnchor="middle">POST /api/snapshot</text>
          <text x="110" y="305" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• SSRF &amp; DNS Guard</text>
          <text x="110" y="320" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• SHA-256 Fingerprint</text>
          <text x="110" y="335" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• Price &amp; Security Parser</text>
          <text x="110" y="350" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• Raw Intel Structurer</text>
          <text x="110" y="366" fill="#38bdf8" fontSize="8" textAnchor="middle">4.5s Timeout · Live Diffs</text>

          {/* Node 1 */}
          <rect x="250" y="96" width="196" height="106" rx="6" fill="#191a1b" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <text x="348" y="119" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">1. Watcher &amp; Diff Agent</text>
          <text x="348" y="135" fill="#38bdf8" fontSize="8.5" textAnchor="middle">diff.ts · snapshot.ts</text>
          <text x="348" y="153" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• Quantitative % Deltas</text>
          <text x="348" y="168" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• Live HTML Baseline Diff</text>
          <text x="348" y="183" fill="#8a8f98" fontSize="8.5" textAnchor="middle">• Added / Modified / Spike</text>

          {/* Node 2 */}
          <rect x="250" y="248" width="196" height="98" rx="6" fill="#191a1b" stroke="rgba(14,165,233,0.45)" strokeWidth="1" />
          <text x="348" y="271" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">2. Filter &amp; Attribution</text>
          <text x="348" y="287" fill="#38bdf8" fontSize="8.5" textAnchor="middle">filter.ts (Editable Weights)</text>
          <text x="348" y="305" fill="#d0d6e0" fontSize="8.5" textAnchor="middle">Rev · Moat · Vel · Evid</text>
          <text x="348" y="320" fill="#8a8f98" fontSize="8" textAnchor="middle">Auto-Normalized Live Weights</text>
          <text x="348" y="334" fill="#ef4444" fontSize="8" textAnchor="middle">Cosmetic Noise Penalties</text>

          {/* Node 3 */}
          <rect x="250" y="392" width="196" height="102" rx="6" fill="#191a1b" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <text x="348" y="415" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">3. Pattern Correlator</text>
          <text x="348" y="431" fill="#f59e0b" fontSize="8.5" textAnchor="middle">correlator.ts</text>
          <text x="348" y="449" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Multi-Channel Clustering</text>
          <text x="348" y="464" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Upmarket Pivot · Crack</text>
          <text x="348" y="479" fill="#f59e0b" fontSize="8" textAnchor="middle">Compound Threat 0–100</text>

          {/* Noise Sink */}
          <rect x="250" y="546" width="196" height="72" rx="6" fill="#191a1b" stroke="rgba(239,68,68,0.35)" strokeWidth="1" />
          <text x="348" y="570" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">Blocked PR / UI Noise</text>
          <text x="348" y="587" fill="#8a8f98" fontSize="8.5" textAnchor="middle">0.0% FP Rate (24-Case Eval)</text>
          <text x="348" y="603" fill="#ef4444" fontSize="8" textAnchor="middle">Isolated From Roadmap</text>

          {/* Nodes 4A, 4B, 4C */}
          <rect x="506" y="102" width="368" height="66" rx="6" fill="#191a1b" stroke="rgba(245,158,11,0.35)" strokeWidth="1" />
          <text x="690" y="124" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">4A. Aggressive Growth Agent (Offense)</text>
          <text x="690" y="141" fill="#8a8f98" fontSize="8.5" textAnchor="middle">R1: Switcher strike · R2: Verified credit + shadow pilot</text>
          <text x="690" y="156" fill="#f59e0b" fontSize="8" textAnchor="middle">Prompt inspectable + custom workspace directives</text>

          <rect x="506" y="194" width="368" height="62" rx="6" fill="#191a1b" stroke="rgba(56,189,248,0.35)" strokeWidth="1" />
          <text x="690" y="216" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">4B. Margin &amp; Moat Agent (Defense)</text>
          <text x="690" y="233" fill="#8a8f98" fontSize="8.5" textAnchor="middle">R1: CAC/LTV &amp; eng cap · R2: Day-14 kill-switch gate</text>
          <text x="690" y="247" fill="#38bdf8" fontSize="8" textAnchor="middle">Zero list-price cuts · Payback &lt;= 4.0 months</text>

          <rect x="506" y="282" width="368" height="64" rx="6" fill="#191a1b" stroke="rgba(16,185,129,0.35)" strokeWidth="1" />
          <text x="690" y="304" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">4C–5. Customer Voice &amp; Win-Loss (Field Reality)</text>
          <text x="690" y="321" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Challenges BOTH Offense (migration) &amp; Defense (renewal bleed)</text>
          <text x="690" y="336" fill="#10b981" fontSize="8" textAnchor="middle">48-hr parallel pilot &amp; trap-setting discovery questions</text>

          {/* Node 6 */}
          <rect x="554" y="390" width="276" height="84" rx="6" fill="#191a1b" stroke="rgba(56,189,248,0.45)" strokeWidth="1" />
          <text x="692" y="413" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">6. Chief-of-Staff Judge + 90d Sim</text>
          <text x="692" y="429" fill="#38bdf8" fontSize="8.5" textAnchor="middle">debate.ts · simulator.ts</text>
          <text x="692" y="446" fill="#8a8f98" fontSize="8" textAnchor="middle">Runway Guardrails · Monotonic 3-Scenario Engine</text>
          <text x="692" y="461" fill="#10b981" fontSize="8" textAnchor="middle">ARR % · CAC Delta · Eng Wks · Payback · Risk</text>

          {/* Multi-Provider Model Router */}
          <rect x="506" y="548" width="368" height="72" rx="6" fill="#191a1b" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <text x="690" y="570" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">Multi-Provider Model Router (/api/test-model)</text>
          <text x="690" y="587" fill="#38bdf8" fontSize="8.5" textAnchor="middle">Gemini 2.5 Flash · OpenAI gpt-4o-mini · Claude 3.5 Haiku</text>
          <text x="690" y="604" fill="#10b981" fontSize="8" textAnchor="middle">+ Built-in Local Quantitative Engine (Automatic Failover)</text>

          {/* Node 7 */}
          <rect x="944" y="138" width="192" height="112" rx="6" fill="#191a1b" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <text x="1040" y="162" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">7. Execution Packager</text>
          <text x="1040" y="179" fill="#38bdf8" fontSize="8.5" textAnchor="middle">packager.ts</text>
          <text x="1040" y="198" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Compiles Verdict, Patterns</text>
          <text x="1040" y="213" fill="#8a8f98" fontSize="8.5" textAnchor="middle">&amp; 90d Scenarios into</text>
          <text x="1040" y="228" fill="#8a8f98" fontSize="8.5" textAnchor="middle">Executive Deliverables</text>

          {/* Deliverables */}
          <rect x="944" y="306" width="192" height="238" rx="6" fill="#191a1b" stroke="rgba(14,165,233,0.45)" strokeWidth="1" />
          <text x="1040" y="330" fill="#f7f8f8" fontSize="10.5" fontWeight="600" textAnchor="middle">Enterprise Deliverables</text>
          <text x="1040" y="356" fill="#38bdf8" fontSize="9" textAnchor="middle">1. Board Deck (.html)</text>
          <text x="1040" y="370" fill="#8a8f98" fontSize="8" textAnchor="middle">Print-to-PDF Executive Brief</text>
          <text x="1040" y="396" fill="#38bdf8" fontSize="9" textAnchor="middle">2. Slack Webhook Dispatch</text>
          <text x="1040" y="410" fill="#8a8f98" fontSize="8" textAnchor="middle">SSRF-Safe Block Kit POST</text>
          <text x="1040" y="436" fill="#d0d6e0" fontSize="9" textAnchor="middle">3. Sales Battlecards</text>
          <text x="1040" y="450" fill="#8a8f98" fontSize="8" textAnchor="middle">Trap-Setting Discovery Qs</text>
          <text x="1040" y="476" fill="#d0d6e0" fontSize="9" textAnchor="middle">4. RICE 14d Backlog</text>
          <text x="1040" y="490" fill="#8a8f98" fontSize="8" textAnchor="middle">Linear/Jira JSON Export</text>
          <text x="1040" y="516" fill="#10b981" fontSize="9" textAnchor="middle">5. Board Memo (MD)</text>
          <text x="1040" y="530" fill="#8a8f98" fontSize="8" textAnchor="middle">Notion / Docs Ready</text>

          {/* Legend */}
          <rect x="24" y="672" width="1132" height="64" rx="6" fill="#0f1011" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <text x="44" y="694" fill="#f7f8f8" fontSize="10" fontWeight="600">TOPOLOGY LEGEND</text>
          <circle cx="50" cy="716" r="4" fill="#38bdf8" />
          <text x="62" y="720" fill="#d0d6e0" fontSize="9">Primary Data &amp; Control Flow</text>
          <circle cx="250" cy="716" r="4" fill="#10b981" />
          <text x="262" y="720" fill="#d0d6e0" fontSize="9">Live Ingestion, Field Reality &amp; Verified Output</text>
          <circle cx="548" cy="716" r="4" fill="#f59e0b" />
          <text x="560" y="720" fill="#d0d6e0" fontSize="9">Offense, Pattern Correlation &amp; Deepening Loop</text>
          <circle cx="852" cy="716" r="4" fill="#ef4444" />
          <text x="864" y="720" fill="#d0d6e0" fontSize="9">Noise Gate &amp; SSRF Security Boundary</text>
        </svg>
      </div>
    </div>
  );
}
