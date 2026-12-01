"use client";

export function ArchitectureSvg() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#020617] p-4 sm:p-6 overflow-x-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />
            <h2 className="font-mono text-sm font-semibold text-white">
              SignalLoop V2 — 7-Node Strategic Intelligence &amp; 3-Agent War-Gaming Architecture
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Zero-DB Serverless • 3-Agent Debate • 90d Simulator • Dual-Mode LLM / Deterministic
          </span>
        </div>

        <svg
          viewBox="0 0 1180 780"
          className="w-full min-w-[920px] h-auto block font-mono"
          role="img"
          aria-label="SignalLoop V2 7-Node Multi-Agent War-Gaming Architecture Diagram"
        >
          <defs>
            <pattern id="sl2-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.6" />
            </pattern>
            <marker id="arr2-cyan" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#22d3ee" />
            </marker>
            <marker id="arr2-emerald" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#34d399" />
            </marker>
            <marker id="arr2-amber" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#fb923c" />
            </marker>
            <marker id="arr2-violet" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#a78bfa" />
            </marker>
            <marker id="arr2-rose" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#fb7185" />
            </marker>
          </defs>

          {/* Grid background */}
          <rect width="1180" height="780" fill="url(#sl2-grid)" />

          {/* Boundary: 7-Node Serverless Pipeline (bottom y = 660) */}
          <rect
            x="212"
            y="24"
            width="942"
            height="636"
            rx="12"
            fill="rgba(15, 23, 42, 0.28)"
            stroke="#fb923c"
            strokeWidth="1"
            strokeDasharray="8,4"
          />
          <text x="228" y="44" fill="#fb923c" fontSize="10" fontWeight="600">
            7-NODE SERVERLESS WAR-GAMING PIPELINE (POST /api/analyze • src/lib/agent/engine.ts)
          </text>

          {/* Boundary: 3-Agent Adversarial War-Game Arena */}
          <rect
            x="472"
            y="66"
            width="426"
            height="454"
            rx="10"
            fill="rgba(136, 19, 55, 0.08)"
            stroke="#fb7185"
            strokeWidth="1"
            strokeDasharray="4,4"
          />
          <text x="486" y="84" fill="#fb7185" fontSize="9" fontWeight="600">
            NODES 4–6: 3-AGENT ADVERSARIAL DEBATE (2 ROUNDS) + JUDGE + 90D SIMULATOR
          </text>

          {/* === ARROWS (drawn BEFORE component boxes) === */}
          {/* UI -> Node 1 */}
          <line x1="184" y1="142" x2="238" y2="142" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arr2-cyan)" />
          <text x="211" y="134" fill="#94a3b8" fontSize="8" textAnchor="middle">What-If</text>

          {/* Market Feeds -> Node 1 */}
          <path d="M 106 270 L 106 184 L 238 184" fill="none" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="4,3" markerEnd="url(#arr2-cyan)" />
          <text x="166" y="176" fill="#94a3b8" fontSize="8" textAnchor="middle">HTTP Poll</text>

          {/* Node 1 -> Node 2 */}
          <line x1="336" y1="204" x2="336" y2="246" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <text x="346" y="230" fill="#94a3b8" fontSize="8">Diffs</text>

          {/* Node 2 -> Node 3 */}
          <line x1="336" y1="340" x2="336" y2="386" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <text x="346" y="368" fill="#34d399" fontSize="8">Signals (&gt;=55)</text>

          {/* Node 2 -> Noise Sink */}
          <line x1="336" y1="490" x2="336" y2="546" stroke="#fb7185" strokeWidth="1.3" strokeDasharray="4,4" markerEnd="url(#arr2-rose)" />
          <text x="346" y="523" fill="#fb7185" fontSize="8">Noise (&lt;55)</text>

          {/* Node 3 -> 3-Agent Arena (Offense, Defense, Field Reality) */}
          <path d="M 432 436 L 456 436 L 456 138 L 494 138" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <path d="M 456 226 L 494 226" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <path d="M 456 312 L 494 312" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />

          {/* Cross-Agent Rebuttal Bus (Offense <-> Defense <-> Field Reality) */}
          <line x1="686" y1="168" x2="686" y2="194" stroke="#fb923c" strokeWidth="1.5" markerEnd="url(#arr2-amber)" />
          <line x1="664" y1="194" x2="664" y2="168" stroke="#fb923c" strokeWidth="1.5" markerEnd="url(#arr2-amber)" />
          <line x1="686" y1="256" x2="686" y2="282" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <line x1="664" y1="282" x2="664" y2="256" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <text x="760" y="185" fill="#fb923c" fontSize="7.5">R2 Rebuttal Bus</text>
          <text x="768" y="273" fill="#34d399" fontSize="7.5">Challenges Both</text>

          {/* Field Reality / R2 -> Node 6 Judge + 90d Simulator */}
          <line x1="685" y1="348" x2="685" y2="390" stroke="#a78bfa" strokeWidth="1.5" markerEnd="url(#arr2-violet)" />

          {/* Glowing Deepening Loop Arc around Node 6 */}
          <path
            d="M 538 446 L 490 446 L 490 502 L 878 502 L 878 446 L 832 446"
            fill="none"
            stroke="#fb7185"
            strokeWidth="1.5"
            strokeDasharray="4,3"
            markerEnd="url(#arr2-rose)"
          />
          <text x="685" y="514" fill="#fb7185" fontSize="8" textAnchor="middle">
            Deepening Verification Loop (auto-triggers when initialConfidence &lt; 80%)
          </text>

          {/* Dual-Mode LLM Bridge -> Arena */}
          <line x1="685" y1="552" x2="685" y2="524" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="4,3" markerEnd="url(#arr2-violet)" />

          {/* Node 6 -> Node 7 Packager */}
          <path d="M 830 432 L 916 432 L 916 196 L 936 196" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr2-emerald)" />
          <text x="908" y="314" fill="#34d399" fontSize="8" textAnchor="middle" transform="rotate(-90 908 314)">Verdict + 3 Scenarios</text>

          {/* Node 7 -> 4 Board-Ready Deliverables */}
          <line x1="1034" y1="250" x2="1034" y2="306" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arr2-cyan)" />

          {/* === COMPONENT BOXES (Double-rect masking: #0f172a + semantic fill) === */}

          {/* Frontend: War Room UI */}
          <rect x="24" y="88" width="160" height="108" rx="6" fill="#0f172a" />
          <rect x="24" y="88" width="160" height="108" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="104" y="112" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">War Room UI</text>
          <text x="104" y="129" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Next.js 15 + React 19</text>
          <text x="104" y="145" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Live What-If Slider</text>
          <text x="104" y="161" fill="#22d3ee" fontSize="8" textAnchor="middle">Animated 7-Node DAG</text>
          <text x="104" y="177" fill="#a78bfa" fontSize="8" textAnchor="middle">Exec vs Telemetry View</text>

          {/* External Feeds */}
          <rect x="24" y="272" width="160" height="114" rx="6" fill="#0f172a" />
          <rect x="24" y="272" width="160" height="114" rx="6" fill="rgba(30, 41, 59, 0.55)" stroke="#94a3b8" strokeWidth="1.5" />
          <text x="104" y="296" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Market Feeds</text>
          <text x="104" y="314" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Pricing &amp; Tier Diffs</text>
          <text x="104" y="329" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• SOC2 / MCP Changelogs</text>
          <text x="104" y="344" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• G2 / Store Outage Spikes</text>
          <text x="104" y="359" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Enterprise / AI Hiring</text>
          <text x="104" y="374" fill="#22d3ee" fontSize="8" textAnchor="middle">• Live URL HTTP Fetch</text>

          {/* Node 1: Watcher & Diff */}
          <rect x="240" y="96" width="192" height="108" rx="6" fill="#0f172a" />
          <rect x="240" y="96" width="192" height="108" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="336" y="119" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">1. Watcher &amp; Diff Agent</text>
          <text x="336" y="136" fill="#34d399" fontSize="8.5" textAnchor="middle">diff.ts</text>
          <text x="336" y="154" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Quantitative % Delta</text>
          <text x="336" y="169" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Live URL HTML Snapshot</text>
          <text x="336" y="184" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Added / Modified / Spike</text>

          {/* Node 2: Signal-vs-Noise + Attribution */}
          <rect x="240" y="248" width="192" height="92" rx="6" fill="#0f172a" />
          <rect x="240" y="248" width="192" height="92" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="336" y="270" fill="#ffffff" fontSize="10.5" fontWeight="600" textAnchor="middle">2. Filter + Attribution</text>
          <text x="336" y="286" fill="#34d399" fontSize="8.5" textAnchor="middle">filter.ts</text>
          <text x="336" y="303" fill="#94a3b8" fontSize="8" textAnchor="middle">Rev (32%) • Moat (26%)</text>
          <text x="336" y="317" fill="#94a3b8" fontSize="8" textAnchor="middle">Vel (22%) • Evid (20%)</text>
          <text x="336" y="331" fill="#fb7185" fontSize="8" textAnchor="middle">Cosmetic Noise Penalties</text>

          {/* Node 3: Cross-Signal Pattern Correlator */}
          <rect x="240" y="388" width="192" height="102" rx="6" fill="#0f172a" />
          <rect x="240" y="388" width="192" height="102" rx="6" fill="rgba(120, 53, 15, 0.35)" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="336" y="411" fill="#ffffff" fontSize="10.5" fontWeight="600" textAnchor="middle">3. Pattern Correlator</text>
          <text x="336" y="427" fill="#fbbf24" fontSize="8.5" textAnchor="middle">correlator.ts</text>
          <text x="336" y="445" fill="#94a3b8" fontSize="8" textAnchor="middle">Multi-Channel Clustering</text>
          <text x="336" y="460" fill="#94a3b8" fontSize="8" textAnchor="middle">e.g. Upmarket Pivot /</text>
          <text x="336" y="474" fill="#fbbf24" fontSize="8" textAnchor="middle">Threat Score 0–100</text>

          {/* Noise Sink */}
          <rect x="240" y="548" width="192" height="72" rx="6" fill="#0f172a" />
          <rect x="240" y="548" width="192" height="72" rx="6" fill="rgba(136, 19, 55, 0.35)" stroke="#fb7185" strokeWidth="1.5" />
          <text x="336" y="572" fill="#ffffff" fontSize="10.5" fontWeight="600" textAnchor="middle">Filtered PR / UI Noise</text>
          <text x="336" y="589" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Logos, Blog Tweaks, Awards</text>
          <text x="336" y="605" fill="#fb7185" fontSize="8" textAnchor="middle">Blocked From Roadmap</text>

          {/* Node 4A: Offense */}
          <rect x="496" y="102" width="376" height="66" rx="6" fill="#0f172a" />
          <rect x="496" y="102" width="376" height="66" rx="6" fill="rgba(251, 146, 60, 0.25)" stroke="#fb923c" strokeWidth="1.5" />
          <text x="684" y="124" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">4A. Aggressive Growth Agent (&quot;Offense&quot;)</text>
          <text x="684" y="141" fill="#94a3b8" fontSize="8.5" textAnchor="middle">R1: Switcher campaign &amp; GTM blitz • R2: Ring-fenced credit</text>
          <text x="684" y="156" fill="#fb923c" fontSize="8" textAnchor="middle">Adopts 48-hr shadow pilot to answer Field Reality</text>

          {/* Node 4B: Defense */}
          <rect x="496" y="196" width="376" height="60" rx="6" fill="#0f172a" />
          <rect x="496" y="196" width="376" height="60" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="684" y="218" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">4B. Margin &amp; Moat Agent (&quot;Defense&quot;)</text>
          <text x="684" y="235" fill="#94a3b8" fontSize="8.5" textAnchor="middle">R1: Guards CAC/LTV &amp; eng cap • R2: Day-14 kill-switch gate</text>
          <text x="684" y="248" fill="#22d3ee" fontSize="8" textAnchor="middle">Zero permanent list-price cuts • Payback &lt;= 4.0 mo</text>

          {/* Node 4C: Customer Voice / Field Reality */}
          <rect x="496" y="284" width="376" height="64" rx="6" fill="#0f172a" />
          <rect x="496" y="284" width="376" height="64" rx="6" fill="rgba(6, 78, 59, 0.45)" stroke="#34d399" strokeWidth="1.5" />
          <text x="684" y="306" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">4C–5. Customer Voice / Win-Loss (&quot;Field Reality&quot;)</text>
          <text x="684" y="323" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Challenges BOTH Offense (migration risk) &amp; Defense (renewal bleed)</text>
          <text x="684" y="337" fill="#34d399" fontSize="8" textAnchor="middle">Procurement friction, shadow pilots &amp; trap-setting discovery</text>

          {/* Node 6: Chief-of-Staff Judge + 90-Day Scenario Simulator */}
          <rect x="540" y="392" width="290" height="84" rx="6" fill="#0f172a" />
          <rect x="540" y="392" width="290" height="84" rx="6" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.5" />
          <text x="685" y="414" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">6. Judge + 90-Day Scenario Simulator</text>
          <text x="685" y="431" fill="#a78bfa" fontSize="8.5" textAnchor="middle">debate.ts + simulator.ts</text>
          <text x="685" y="448" fill="#94a3b8" fontSize="8" textAnchor="middle">Stage/Runway/KPI Gates • Aggressive vs Balanced vs Hold</text>
          <text x="685" y="463" fill="#34d399" fontSize="8" textAnchor="middle">ARR % • CAC Delta • Eng Wks • Win-Rate • Risk Score</text>

          {/* Dual-Mode Inference Layer */}
          <rect x="496" y="554" width="376" height="72" rx="6" fill="#0f172a" />
          <rect x="496" y="554" width="376" height="72" rx="6" fill="rgba(76, 29, 149, 0.32)" stroke="#a78bfa" strokeWidth="1.5" />
          <text x="684" y="576" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Dual-Mode Inference &amp; Telemetry Layer</text>
          <text x="684" y="593" fill="#a78bfa" fontSize="8.5" textAnchor="middle">Gemini 2.5 Flash / OpenAI (BYOK) + Deterministic V2 Fallback</text>
          <text x="684" y="610" fill="#34d399" fontSize="8" textAnchor="middle">Per-Node Latency, Token Estimates, Cost &amp; Confidence Waterfall</text>

          {/* Node 7: Execution Packager */}
          <rect x="938" y="138" width="192" height="112" rx="6" fill="#0f172a" />
          <rect x="938" y="138" width="192" height="112" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="1034" y="162" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">7. Execution Packager</text>
          <text x="1034" y="179" fill="#34d399" fontSize="8.5" textAnchor="middle">packager.ts</text>
          <text x="1034" y="198" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Compiles Verdict, Patterns</text>
          <text x="1034" y="213" fill="#94a3b8" fontSize="8.5" textAnchor="middle">&amp; 90d Scenarios into 4</text>
          <text x="1034" y="228" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Board-Ready Deliverables</text>

          {/* 4 Board-Ready Deliverables */}
          <rect x="938" y="308" width="192" height="214" rx="6" fill="#0f172a" />
          <rect x="938" y="308" width="192" height="214" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="1034" y="332" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">4 Board-Ready Artifacts</text>
          <text x="1034" y="358" fill="#22d3ee" fontSize="9" textAnchor="middle">1. Executive Slack Brief</text>
          <text x="1034" y="372" fill="#94a3b8" fontSize="8" textAnchor="middle">Copyable Markdown</text>
          <text x="1034" y="398" fill="#22d3ee" fontSize="9" textAnchor="middle">2. Interactive Battlecards</text>
          <text x="1034" y="412" fill="#94a3b8" fontSize="8" textAnchor="middle">Trap-Setting Questions</text>
          <text x="1034" y="438" fill="#22d3ee" fontSize="9" textAnchor="middle">3. RICE 14d Backlog</text>
          <text x="1034" y="452" fill="#94a3b8" fontSize="8" textAnchor="middle">Jira/Linear JSON Export</text>
          <text x="1034" y="478" fill="#a78bfa" fontSize="9" textAnchor="middle">4. Founder Board Memo</text>
          <text x="1034" y="492" fill="#94a3b8" fontSize="8" textAnchor="middle">1-Click Markdown + Table</text>

          {/* === LEGEND (strictly >= 20px below lowest boundary y=660 -> placed at y=684) === */}
          <rect x="24" y="684" width="1130" height="72" rx="8" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />
          <text x="44" y="706" fill="#ffffff" fontSize="10" fontWeight="600">LEGEND</text>

          <rect x="44" y="718" width="14" height="10" rx="2" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.2" />
          <text x="64" y="727" fill="#cbd5e1" fontSize="9">Frontend / Artifacts / Defense</text>

          <rect x="246" y="718" width="14" height="10" rx="2" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.2" />
          <text x="266" y="727" fill="#cbd5e1" fontSize="9">Core Agents &amp; Field Reality</text>

          <rect x="446" y="718" width="14" height="10" rx="2" fill="rgba(120, 53, 15, 0.35)" stroke="#fbbf24" strokeWidth="1.2" />
          <text x="466" y="727" fill="#cbd5e1" fontSize="9">Pattern Correlator</text>

          <rect x="596" y="718" width="14" height="10" rx="2" fill="rgba(251, 146, 60, 0.3)" stroke="#fb923c" strokeWidth="1.2" />
          <text x="616" y="727" fill="#cbd5e1" fontSize="9">Offense &amp; Rebuttal Bus</text>

          <rect x="766" y="718" width="14" height="10" rx="2" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.2" />
          <text x="786" y="727" fill="#cbd5e1" fontSize="9">Judge, 90d Sim &amp; LLM</text>

          <rect x="936" y="718" width="14" height="10" rx="2" fill="rgba(136, 19, 55, 0.35)" stroke="#fb7185" strokeWidth="1.2" />
          <text x="956" y="727" fill="#cbd5e1" fontSize="9">Noise Gate &amp; Deepening Loop</text>
        </svg>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Nodes 1–3: Attribution &amp; Pattern Correlation</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every diff receives transparent 4-factor attribution (Revenue 32%, Moat 26%, Velocity
            22%, Evidence 20%), stripping PR noise before the Pattern Correlator synthesizes
            multi-channel threats like Coordinated Upmarket Pivots.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            <h3 className="text-sm font-semibold text-white">Nodes 4–6: 3-Agent War-Game &amp; 90d Simulator</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Customer Voice (&ldquo;Field Reality&rdquo;) challenges both Offense and Defense on
            switching friction and renewal bleed. The Judge runs constraint checks, triggers a
            Deepening Loop when confidence &lt; 80%, and simulates 3 monotonic 90-day scenarios.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Node 7: 4 Board-Ready Artifacts &amp; Live Telemetry</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Outputs Executive Slack Brief, Interactive Battlecards with Trap-Setting Questions,
            RICE-scored 14-day backlog (exportable Jira/Linear JSON), and a 1-click Founder Board
            Memo — backed by full per-node latency, token, and cost telemetry.
          </p>
        </div>
      </div>
    </div>
  );
}
