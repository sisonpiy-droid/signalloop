"use client";

import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  Cpu,
  Download,
  FileInput,
  Filter,
  GitCompareArrows,
  Globe,
  Keyboard,
  Scale,
  Shield,
  SlidersHorizontal,
  Swords,
  TrendingUp,
  Users,
  Webhook,
  Zap,
} from "lucide-react";
import type { AppViewId } from "./CommandPalette";

interface HowToUseViewProps {
  companyName: string;
  watchlistCount: number;
  materialSignalCount: number;
  engineMode: "live-llm" | "hybrid-deterministic";
  providerUsed: string;
  onNavigate: (view: AppViewId) => void;
  onOpenCompanyProfile: () => void;
  onOpenModels: () => void;
  onOpenCommandPalette: () => void;
  onExportBoardDeck: () => void;
}

export function HowToUseView({
  companyName,
  watchlistCount,
  materialSignalCount,
  engineMode,
  providerUsed,
  onNavigate,
  onOpenCompanyProfile,
  onOpenModels,
  onOpenCommandPalette,
  onExportBoardDeck,
}: HowToUseViewProps) {
  const walkthroughSteps = [
    {
      step: "01",
      title: "Set Up Your Company & Runway Constraints",
      desc: "Pick a starter template (Seed SaaS, Series-A Fintech, D2C) or enter your exact company name, positioning moat, runway, team size, and a Founder Focus Note that steers the Judge and Board Memo.",
      cta: "Configure Company Profile",
      icon: Building2,
      meta: `Active: ${companyName}`,
      onClick: onOpenCompanyProfile,
    },
    {
      step: "02",
      title: "Add Your Real Competitors to Live Watchlist",
      desc: "Add any public pricing, changelog, or careers URL. SignalLoop captures real HTTP snapshots, extracts prices & security keywords, and hashes pages with SHA-256 to detect structural diffs.",
      cta: "Open Live Watchlist",
      icon: Globe,
      meta: `${watchlistCount} URLs watched`,
      onClick: () => onNavigate("watchlist"),
    },
    {
      step: "03",
      title: "Ingest Pricing, Changelog, G2 or Slack Intel",
      desc: "Have messy field notes, competitor release notes, or G2 reviews? Paste raw text into Ingest Intel to parse structured competitor diffs and pipe them directly into your War Room.",
      cta: "Ingest Raw Intel",
      icon: FileInput,
      meta: "Paste any unstructured text",
      onClick: () => onNavigate("ingest"),
    },
    {
      step: "04",
      title: "Watch 3-Agent Debate & Drag What-If Sliders",
      desc: "Inspect how Offense, Defense, and Field Reality cross-rebut each other, then drag Runway, Stage, or Priority sliders live to watch the Judge stance and 90-day scenarios adapt in real time.",
      cta: "Enter War Room",
      icon: Activity,
      meta: `${materialSignalCount} material signals active`,
      onClick: () => onNavigate("war-room"),
    },
    {
      step: "05",
      title: "Export Board Deck HTML & Push to Slack",
      desc: "Download a print-ready HTML Board Strategy Brief (Save as PDF), copy RICE-ranked Jira/Linear backlog JSON, or dispatch formatted Slack Block Kit alerts straight to your leadership channel.",
      cta: "Open Integrations & Export",
      icon: Webhook,
      meta: "HTML Deck · Slack · Jira JSON",
      onClick: () => onNavigate("integrations"),
    },
  ];

  const capabilities = [
    {
      icon: Globe,
      title: "Live URL Snapshot & SHA-256 Diffing",
      badge: "Node 1 · Watcher",
      desc: "Fetches live competitor HTML with SSRF protection, strips boilerplate, extracts pricing tiers and SOC2/SSO keywords, and flags exact hash & structural changes.",
    },
    {
      icon: Filter,
      title: "4-Factor Signal-vs-Noise Filtering",
      badge: "Node 2 · Attribution",
      desc: "Scores every diff across Revenue Impact, Moat Threat, Execution Velocity, and Evidence Strength so cosmetic blog/logo noise never triggers executive panic.",
    },
    {
      icon: GitCompareArrows,
      title: "Cross-Signal Pattern Detection",
      badge: "Node 3 · Correlator",
      desc: "Connects pricing hikes, hiring pods, outages, and changelog releases into named threat archetypes (e.g., Coordinated Upmarket Pivot) with a 0–100 threat score.",
    },
    {
      icon: Swords,
      title: "3-Agent Strategy Debate + Deepening Loop",
      badge: "Nodes 4–6 · War-Game",
      desc: "Offense, Defense, and Field Reality argue across 2 structured rebuttal rounds before the Chief-of-Staff Judge synthesizes a decision—auto-looping if confidence dips under 80%.",
    },
    {
      icon: TrendingUp,
      title: "90-Day Scenario Simulator",
      badge: "Node 6 · Simulator",
      desc: "Models Aggressive Counter, Balanced Precision, and Hold & Defend trajectories across 90-day ARR lift, CAC delta, engineering weeks, payback months, and runway risk.",
    },
    {
      icon: Download,
      title: "Printable HTML Board Deck & Slack Webhooks",
      badge: "Node 7 · Packager",
      desc: "Compiles 4 ready-to-ship deliverables every run: Board Deck HTML, Executive Slack Block Kit, Sales Trap-Question Battlecards, and RICE-prioritized tickets.",
    },
  ];

  const agentRoles = [
    {
      name: "Offense",
      subtitle: "Aggressive Growth Agent",
      icon: Zap,
      accent: "text-[#38bdf8] border-[#0ea5e9]/30 bg-[#0ea5e9]/10",
      desc: "Hunts 14–30 day competitor openings—proposing switcher wedges, outbound blitzes, and fast parity counters to maximize pipeline velocity.",
    },
    {
      name: "Defense",
      subtitle: "Margin & Moat Agent",
      icon: Shield,
      accent: "text-[#10b981] border-[#10b981]/30 bg-[#10b981]/10",
      desc: "Protects gross margin, runway burn, and roadmap focus—blocking permanent price wars and enforcing Day-14 payback kill-switches.",
    },
    {
      name: "Field Reality",
      subtitle: "Customer Voice & Win-Loss Agent",
      icon: Users,
      accent: "text-[#f59e0b] border-[#f59e0b]/30 bg-[#f59e0b]/10",
      desc: "Challenges BOTH Offense and Defense with buyer switching friction, procurement timelines, and shadow-pilot proof required to actually win deals.",
    },
    {
      name: "Judge",
      subtitle: "Chief-of-Staff Synthesizer",
      icon: Scale,
      accent: "text-[#f7f8f8] border-white/[0.14] bg-[#222428]",
      desc: "Enforces your runway, stage, KPI, and Founder Focus Note to issue a converged stance (Targeted Offense, Balanced Counter-Play, or Disciplined Defense).",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Overview */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0f1011] p-6 sm:p-7 relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{
            background: "radial-gradient(circle, #0ea5e9 0%, transparent 70%)",
          }}
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0ea5e9]/30 bg-[#0ea5e9]/10 px-3 py-1 font-mono text-[11px] text-[#38bdf8]">
              <BookOpen className="h-3 w-3" />
              <span>QUICK START GUIDE · SIGNALLOOP 3.0</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#f7f8f8]">
              Turn noisy competitor changes into board-ready strategy in 60 seconds.
            </h1>

            <p className="text-[13.5px] text-[#8a8f98] leading-relaxed">
              Built for <span className="text-[#d0d6e0] font-medium">Founders, Chiefs of Staff, and PMM teams</span>.
              SignalLoop watches competitor URLs and field intel, filters out cosmetic PR noise,
              runs a 3-agent strategic debate tailored to your runway and positioning, and outputs
              a Board Deck, Sales Battlecards, and RICE-ranked execution tickets.
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCompanyProfile}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0ea5e9] px-4 py-2 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
            >
              <Building2 className="h-3.5 w-3.5" />
              Customize for My Business
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("war-room")}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.09] bg-[#191a1b] px-4 py-2 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
            >
              <Activity className="h-3.5 w-3.5 text-[#38bdf8]" />
              Jump to Live War Room
            </button>
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Getting Started Walkthrough */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0f1011] overflow-hidden">
        <div className="border-b border-white/[0.06] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#f7f8f8]">
              5-Step Getting Started Walkthrough
            </h2>
            <p className="text-xs text-[#8a8f98] mt-0.5">
              Follow these five steps to configure SignalLoop for your own company and real competitors.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#38bdf8]">
            Click any step to launch
          </span>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {walkthroughSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#191a1b]/55 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#0ea5e9]/30 bg-[#0ea5e9]/10 font-mono text-xs font-semibold text-[#38bdf8]">
                    {item.step}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-[#8a8f98] shrink-0" />
                      <h3 className="text-[13.5px] font-medium text-[#f7f8f8]">
                        {item.title}
                      </h3>
                      <span className="rounded border border-white/[0.07] bg-[#08090a] px-2 py-0.5 font-mono text-[10px] text-[#8a8f98]">
                        {item.meta}
                      </span>
                    </div>
                    <p className="text-xs text-[#8a8f98] leading-relaxed max-w-3xl">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-11 md:pl-0">
                  {item.step === "05" && (
                    <button
                      type="button"
                      onClick={onExportBoardDeck}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-1.5 text-xs font-medium text-[#d0d6e0] hover:bg-[#222428] transition"
                    >
                      <Download className="h-3.5 w-3.5 text-[#38bdf8]" />
                      Download Deck
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:border-[#0ea5e9]/50 hover:bg-[#222428] transition"
                  >
                    <span>{item.cta}</span>
                    <ArrowRight className="h-3 w-3 text-[#38bdf8]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* What SignalLoop Can Do — 6-Card Capability Matrix */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#f7f8f8]">
              What SignalLoop Can Do
            </h2>
            <p className="text-xs text-[#8a8f98] mt-0.5">
              End-to-end 7-node competitive intelligence architecture from raw URL capture to executive execution.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("architecture")}
            className="font-mono text-[11px] text-[#38bdf8] hover:underline inline-flex items-center gap-1"
          >
            Inspect Architecture Topology
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-4 space-y-2.5 hover:border-white/[0.14] hover:bg-[#191a1b]/60 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#191a1b] text-[#38bdf8]">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="font-mono text-[10px] text-[#62666d]">
                    {cap.badge}
                  </span>
                </div>
                <h3 className="text-[13px] font-semibold text-[#f7f8f8]">
                  {cap.title}
                </h3>
                <p className="text-xs text-[#8a8f98] leading-relaxed">
                  {cap.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Reference: 4 Agent Roles + Shortcuts + Engine Modes */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Offense vs Defense vs Field Reality vs Judge */}
        <div className="xl:col-span-7 rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f7f8f8]">
                Quick Reference: The 3-Agent Debate + Judge
              </h2>
              <p className="text-xs text-[#8a8f98] mt-0.5">
                Why SignalLoop avoids single-prompt sycophancy by forcing structured adversarial trade-offs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("calibration")}
              className="hidden sm:inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#191a1b] px-2.5 py-1 text-[11px] text-[#d0d6e0] hover:bg-[#222428] transition"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#38bdf8]" />
              Tune Prompts
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {agentRoles.map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.name}
                  className="rounded-md border border-white/[0.07] bg-[#08090a] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${role.accent}`}
                    >
                      <Icon className="h-3 w-3" />
                      {role.name}
                    </span>
                    <span className="text-[11px] text-[#62666d] truncate">
                      {role.subtitle}
                    </span>
                  </div>
                  <p className="text-xs text-[#8a8f98] leading-relaxed">
                    {role.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Keyboard Shortcuts + Engine Comparison */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          {/* Shortcuts Card */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[#38bdf8]" />
                <h2 className="text-sm font-semibold text-[#f7f8f8]">
                  Shortcuts &amp; Fast Navigation
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] text-[#38bdf8] hover:bg-[#222428] transition"
              >
                Open ⌘K
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 rounded bg-[#08090a] border border-white/[0.06] px-3 py-2">
                <span className="text-[#d0d6e0]">Open Command Palette (any view)</span>
                <kbd className="rounded border border-white/[0.1] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[10px] text-[#f7f8f8]">
                  ⌘K / Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-[#08090a] border border-white/[0.06] px-3 py-2">
                <span className="text-[#d0d6e0]">Navigate palette results</span>
                <kbd className="rounded border border-white/[0.1] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[10px] text-[#f7f8f8]">
                  ↑ ↓ · ↵ · ESC
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-[#08090a] border border-white/[0.06] px-3 py-2">
                <span className="text-[#d0d6e0]">Switch presets or your custom company</span>
                <span className="font-mono text-[10px] text-[#8a8f98]">
                  Top Bar Dropdown
                </span>
              </div>
            </div>
          </div>

          {/* Engine Mode Card */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#10b981]" />
                <h2 className="text-sm font-semibold text-[#f7f8f8]">
                  Live LLM vs Local Quantitative Engine
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenModels}
                className="font-mono text-[10px] text-[#38bdf8] hover:underline"
              >
                Configure
              </button>
            </div>

            <div className="rounded-md border border-white/[0.06] bg-[#08090a] px-3 py-2 flex items-center justify-between text-[11px]">
              <span className="text-[#8a8f98]">Current Engine</span>
              <span className="font-mono text-[#f7f8f8] inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                {engineMode === "live-llm" ? providerUsed : "Local Quantitative Engine (V3)"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3 space-y-1">
                <div className="font-medium text-[#f7f8f8]">Local Engine (Default)</div>
                <p className="text-[11px] text-[#8a8f98] leading-relaxed">
                  Zero API key, sub-5ms deterministic scoring, correlation &amp; 90d math—ideal for instant what-if sliders.
                </p>
              </div>
              <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3 space-y-1">
                <div className="font-medium text-[#f7f8f8]">Live LLM (BYOK)</div>
                <p className="text-[11px] text-[#8a8f98] leading-relaxed">
                  Bring Gemini, OpenAI, or Anthropic keys in Settings for bespoke prose debates with automatic local failover.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
