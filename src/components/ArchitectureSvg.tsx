"use client";

export function ArchitectureSvg() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#020617] p-4 sm:p-6 overflow-x-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />
            <h2 className="font-mono text-sm font-semibold text-white">
              SignalLoop Multi-Agent Orchestration & Convergence Loop
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Zero-DB Serverless • Next.js 15 App Router • Dual-Mode LLM / Deterministic
          </span>
        </div>

        <svg
          viewBox="0 0 1120 720"
          className="w-full min-w-[880px] h-auto block font-mono"
          role="img"
          aria-label="SignalLoop Multi-Agent Architecture Diagram"
        >
          <defs>
            <pattern id="sl-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.6" />
            </pattern>
            <marker id="arr-cyan" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#22d3ee" />
            </marker>
            <marker id="arr-emerald" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#34d399" />
            </marker>
            <marker id="arr-amber" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#fb923c" />
            </marker>
            <marker id="arr-violet" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#a78bfa" />
            </marker>
            <marker id="arr-rose" markerWidth="9" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 9 3, 0 6" fill="#fb7185" />
            </marker>
          </defs>

          {/* Grid background */}
          <rect width="1120" height="720" fill="url(#sl-grid)" />

          {/* Boundary: Next.js API Orchestration Pipeline */}
          <rect
            x="220"
            y="28"
            width="870"
            height="572"
            rx="12"
            fill="rgba(15, 23, 42, 0.25)"
            stroke="#fb923c"
            strokeWidth="1"
            strokeDasharray="8,4"
          />
          <text x="236" y="48" fill="#fb923c" fontSize="10" fontWeight="600">
            SERVERLESS AGENT PIPELINE (POST /api/analyze • src/lib/agent/engine.ts)
          </text>

          {/* Boundary: Adversarial Debate Loop */}
          <rect
            x="490"
            y="72"
            width="360"
            height="355"
            rx="10"
            fill="rgba(136, 19, 55, 0.08)"
            stroke="#fb7185"
            strokeWidth="1"
            strokeDasharray="4,4"
          />
          <text x="504" y="90" fill="#fb7185" fontSize="9" fontWeight="600">
            ADVERSARIAL STRATEGY DEBATE ARENA (2 ROUNDS + CONVERGENCE)
          </text>

          {/* === ARROWS (drawn behind boxes) === */}
          {/* UI -> Watcher */}
          <line x1="185" y1="150" x2="248" y2="150" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arr-cyan)" />
          <text x="216" y="142" fill="#94a3b8" fontSize="8" textAnchor="middle">JSON</text>

          {/* Live URLs -> Watcher */}
          <path d="M 110 270 L 110 215 L 248 215" fill="none" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="4,3" markerEnd="url(#arr-cyan)" />
          <text x="176" y="208" fill="#94a3b8" fontSize="8" textAnchor="middle">HTTP Fetch</text>

          {/* Watcher -> Filter */}
          <line x1="345" y1="225" x2="345" y2="278" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr-emerald)" />
          <text x="355" y="255" fill="#94a3b8" fontSize="8">Structured Diffs</text>

          {/* Filter -> Noise Sink */}
          <line x1="345" y1="365" x2="345" y2="458" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="4,4" markerEnd="url(#arr-rose)" />
          <text x="355" y="415" fill="#fb7185" fontSize="8">Score &lt; 55 (Noise)</text>

          {/* Filter -> Debate R1 Offense & Defense */}
          <path d="M 440 310 L 470 310 L 470 155 L 512 155" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr-emerald)" />
          <path d="M 440 328 L 470 328 L 470 250 L 512 250" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr-emerald)" />
          <text x="455" y="228" fill="#34d399" fontSize="8" textAnchor="middle" transform="rotate(-90 455 228)">Material Signals (&gt;=55)</text>

          {/* Offense <-> Defense Rebuttal Bus */}
          <line x1="670" y1="185" x2="670" y2="215" stroke="#fb923c" strokeWidth="1.5" markerEnd="url(#arr-amber)" />
          <line x1="650" y1="215" x2="650" y2="185" stroke="#fb923c" strokeWidth="1.5" markerEnd="url(#arr-amber)" />
          <text x="742" y="204" fill="#fb923c" fontSize="8">R2 Cross-Rebuttal</text>

          {/* R2 -> Chief-of-Staff Judge */}
          <line x1="665" y1="290" x2="665" y2="332" stroke="#a78bfa" strokeWidth="1.5" markerEnd="url(#arr-violet)" />

          {/* Judge Deepening Loop (if conf < 80%) */}
          <path
            d="M 555 378 L 502 378 L 502 408 L 832 408 L 832 378 L 780 378"
            fill="none"
            stroke="#fb7185"
            strokeWidth="1.4"
            strokeDasharray="4,3"
            markerEnd="url(#arr-rose)"
          />
          <text x="667" y="420" fill="#fb7185" fontSize="8" textAnchor="middle">
            Deepening Verification Loop (triggered when confidence &lt; 80%)
          </text>

          {/* Dual-Mode LLM Bridge -> Judge/Debate */}
          <line x1="665" y1="472" x2="665" y2="432" stroke="#a78bfa" strokeWidth="1.5" strokeDasharray="4,3" markerEnd="url(#arr-violet)" />
          <text x="748" y="456" fill="#a78bfa" fontSize="8">BYOK / Env Key + Auto-Fallback</text>

          {/* Judge -> Execution Packager */}
          <path d="M 780 365 L 870 365 L 870 225 L 892 225" fill="none" stroke="#34d399" strokeWidth="1.5" markerEnd="url(#arr-emerald)" />
          <text x="862" y="295" fill="#34d399" fontSize="8" textAnchor="middle" transform="rotate(-90 862 295)">Verdict + Guardrails</text>

          {/* Packager -> Artifacts */}
          <line x1="980" y1="275" x2="980" y2="328" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arr-cyan)" />

          {/* === COMPONENT BOXES (Double-rect masking: opaque #0f172a + translucent semantic fill) === */}

          {/* 1. Mission Control UI (Frontend) */}
          <rect x="28" y="100" width="157" height="96" rx="6" fill="#0f172a" />
          <rect x="28" y="100" width="157" height="96" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="106" y="124" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Mission Control UI</text>
          <text x="106" y="142" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Next.js 15 + React 19</text>
          <text x="106" y="157" fill="#94a3b8" fontSize="8.5" textAnchor="middle">4 Presets + Constraints</text>
          <text x="106" y="172" fill="#22d3ee" fontSize="8" textAnchor="middle">BYOK Key Modal</text>

          {/* 2. External Data Sources */}
          <rect x="28" y="272" width="157" height="106" rx="6" fill="#0f172a" />
          <rect x="28" y="272" width="157" height="106" rx="6" fill="rgba(30, 41, 59, 0.55)" stroke="#94a3b8" strokeWidth="1.5" />
          <text x="106" y="296" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Market Feeds</text>
          <text x="106" y="314" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Pricing &amp; Tier Pages</text>
          <text x="106" y="328" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Product Changelogs</text>
          <text x="106" y="342" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• G2 / App Store Reviews</text>
          <text x="106" y="356" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Stealth AI Job Boards</text>

          {/* 3. Watcher & Diff Agent */}
          <rect x="250" y="108" width="190" height="116" rx="6" fill="#0f172a" />
          <rect x="250" y="108" width="190" height="116" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="345" y="132" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">1. Watcher &amp; Diff Agent</text>
          <text x="345" y="150" fill="#34d399" fontSize="8.5" textAnchor="middle">src/lib/agent/diff.ts</text>
          <text x="345" y="168" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Live URL HTML Snapshot</text>
          <text x="345" y="183" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Numeric Delta % Parser</text>
          <text x="345" y="198" fill="#94a3b8" fontSize="8.5" textAnchor="middle">• Added/Modified/Spike</text>

          {/* 4. Signal-vs-Noise Filter Agent */}
          <rect x="250" y="280" width="190" height="86" rx="6" fill="#0f172a" />
          <rect x="250" y="280" width="190" height="86" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="345" y="304" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">2. Signal-vs-Noise Filter</text>
          <text x="345" y="321" fill="#34d399" fontSize="8.5" textAnchor="middle">src/lib/agent/filter.ts</text>
          <text x="345" y="338" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Materiality 0–100 • Urgency</text>
          <text x="345" y="352" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Evidence Confidence Gate</text>

          {/* 5. Filtered Noise Sink */}
          <rect x="250" y="460" width="190" height="72" rx="6" fill="#0f172a" />
          <rect x="250" y="460" width="190" height="72" rx="6" fill="rgba(136, 19, 55, 0.3)" stroke="#fb7185" strokeWidth="1.5" />
          <text x="345" y="485" fill="#ffffff" fontSize="10.5" fontWeight="600" textAnchor="middle">Filtered PR / Cosmetic Noise</text>
          <text x="345" y="502" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Logos, Blog Tweaks, Awards</text>
          <text x="345" y="517" fill="#fb7185" fontSize="8" textAnchor="middle">Logged (No Roadmap Thrash)</text>

          {/* 6. Offense Agent */}
          <rect x="515" y="108" width="305" height="76" rx="6" fill="#0f172a" />
          <rect x="515" y="108" width="305" height="76" rx="6" fill="rgba(251, 146, 60, 0.25)" stroke="#fb923c" strokeWidth="1.5" />
          <text x="667" y="130" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Aggressive Growth Agent (&quot;Offense&quot;)</text>
          <text x="667" y="147" fill="#94a3b8" fontSize="8.5" textAnchor="middle">R1: Counter-positioning, switcher wedge, GTM capture</text>
          <text x="667" y="162" fill="#fb923c" fontSize="8" textAnchor="middle">R2: Ring-fenced promo rebuttal + quantified upside</text>

          {/* 7. Defense Agent */}
          <rect x="515" y="218" width="305" height="72" rx="6" fill="#0f172a" />
          <rect x="515" y="218" width="305" height="72" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="667" y="240" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Margin &amp; Moat Agent (&quot;Defense&quot;)</text>
          <text x="667" y="257" fill="#94a3b8" fontSize="8.5" textAnchor="middle">R1: Challenges CAC/LTV erosion &amp; eng bandwidth</text>
          <text x="667" y="272" fill="#22d3ee" fontSize="8" textAnchor="middle">R2: Day-14 payback gate &amp; anti-cannibalization floor</text>

          {/* 8. Chief-of-Staff Judge */}
          <rect x="555" y="335" width="225" height="62" rx="6" fill="#0f172a" />
          <rect x="555" y="335" width="225" height="62" rx="6" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.5" />
          <text x="667" y="357" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Chief-of-Staff Judge Agent</text>
          <text x="667" y="374" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Stage / Runway / KPI Constraint Check</text>
          <text x="667" y="388" fill="#a78bfa" fontSize="8" textAnchor="middle">Convergence &amp; Final Verdict Synthesis</text>

          {/* 9. Dual-Mode Engine Box */}
          <rect x="515" y="474" width="305" height="82" rx="6" fill="#0f172a" />
          <rect x="515" y="474" width="305" height="82" rx="6" fill="rgba(76, 29, 149, 0.35)" stroke="#a78bfa" strokeWidth="1.5" />
          <text x="667" y="497" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Dual-Mode Inference Layer</text>
          <text x="667" y="514" fill="#a78bfa" fontSize="8.5" textAnchor="middle">src/lib/agent/llm.ts + debate.ts</text>
          <text x="667" y="530" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Live LLM: Gemini 2.5 Flash / OpenAI GPT-4o-mini</text>
          <text x="667" y="544" fill="#34d399" fontSize="8" textAnchor="middle">Default / Fallback: Hybrid Deterministic Engine</text>

          {/* 10. Execution Packager Agent */}
          <rect x="894" y="168" width="174" height="106" rx="6" fill="#0f172a" />
          <rect x="894" y="168" width="174" height="106" rx="6" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.5" />
          <text x="981" y="192" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">4. Execution Packager</text>
          <text x="981" y="210" fill="#34d399" fontSize="8.5" textAnchor="middle">packager.ts</text>
          <text x="981" y="228" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Compiles Verdict into</text>
          <text x="981" y="242" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Shippable GTM &amp; Prod</text>
          <text x="981" y="256" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Founder Artifacts</text>

          {/* 11. Founder Output Artifacts */}
          <rect x="894" y="330" width="174" height="156" rx="6" fill="#0f172a" />
          <rect x="894" y="330" width="174" height="156" rx="6" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="981" y="354" fill="#ffffff" fontSize="11" fontWeight="600" textAnchor="middle">Founder Deliverables</text>
          <text x="981" y="378" fill="#22d3ee" fontSize="9" textAnchor="middle">1. Executive Slack Brief</text>
          <text x="981" y="392" fill="#94a3b8" fontSize="8" textAnchor="middle">Copyable Markdown</text>
          <text x="981" y="416" fill="#22d3ee" fontSize="9" textAnchor="middle">2. Sales Battlecards</text>
          <text x="981" y="430" fill="#94a3b8" fontSize="8" textAnchor="middle">Obj -&gt; Counter -&gt; Proof</text>
          <text x="981" y="454" fill="#22d3ee" fontSize="9" textAnchor="middle">3. 14d Roadmap Tickets</text>
          <text x="981" y="468" fill="#94a3b8" fontSize="8" textAnchor="middle">Effort • Impact • Owner</text>

          {/* === LEGEND (strictly BELOW lowest boundary y=600 -> placed at y=632) === */}
          <rect x="28" y="624" width="1062" height="72" rx="8" fill="rgba(15, 23, 42, 0.85)" stroke="#1e293b" strokeWidth="1" />
          <text x="48" y="646" fill="#ffffff" fontSize="10" fontWeight="600">LEGEND</text>

          <rect x="48" y="658" width="14" height="10" rx="2" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.2" />
          <text x="68" y="667" fill="#cbd5e1" fontSize="9">Frontend / Artifacts / Defense</text>

          <rect x="252" y="658" width="14" height="10" rx="2" fill="rgba(6, 78, 59, 0.4)" stroke="#34d399" strokeWidth="1.2" />
          <text x="272" y="667" fill="#cbd5e1" fontSize="9">Core Pipeline Agents</text>

          <rect x="424" y="658" width="14" height="10" rx="2" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.2" />
          <text x="444" y="667" fill="#cbd5e1" fontSize="9">Judge &amp; Dual-Mode LLM</text>

          <rect x="614" y="658" width="14" height="10" rx="2" fill="rgba(251, 146, 60, 0.3)" stroke="#fb923c" strokeWidth="1.2" />
          <text x="634" y="667" fill="#cbd5e1" fontSize="9">Offense &amp; Debate Bus</text>

          <rect x="788" y="658" width="14" height="10" rx="2" fill="rgba(136, 19, 55, 0.35)" stroke="#fb7185" strokeWidth="1.2" />
          <text x="808" y="667" fill="#cbd5e1" fontSize="9">Noise Gate &amp; Deepening Loop</text>
        </svg>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Deterministic Signal Hygiene</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every snapshot runs through numeric delta extraction and a calibrated materiality classifier
            before entering the debate arena — stripping cosmetic PR and UI fluff so executives never
            thrash roadmaps on false alarms.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            <h3 className="text-sm font-semibold text-white">Adversarial Convergence Check</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Round 2 requires explicit cross-rebuttals with quantified unit-economics trade-offs. When
            initial evidence confidence falls below 80%, the Chief-of-Staff Judge triggers a deepening
            verification loop before issuing a verdict.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Zero-Lockin Dual-Mode Engine</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Runs out of the box with sub-10ms deterministic execution and zero external database.
            Plug in a Gemini or OpenAI API key via env vars or BYOK modal for live LLM debate synthesis
            with automatic graceful fallback on rate limits or timeouts.
          </p>
        </div>
      </div>
    </div>
  );
}
