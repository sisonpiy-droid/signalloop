"use client";

import { useEffect, useRef, useState } from "react";
import { BusinessImpactCard } from "./BusinessImpactCard";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  Compass,
  Cpu,
  Download,
  FileInput,
  Filter,
  GitCompareArrows,
  Globe,
  Keyboard,
  Loader2,
  Radar,
  Scale,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  TrendingUp,
  Users,
  Webhook,
  Zap,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/agent/types";
import { animateStaggerReveal, gsap } from "@/lib/gsap";
import type { AppViewId } from "./CommandPalette";
import { StrategyCharts } from "./StrategyCharts";

interface HowToUseViewProps {
  result: AnalysisResult;
  companyName: string;
  watchlistCount: number;
  materialSignalCount: number;
  engineMode: "live-llm" | "hybrid-deterministic";
  providerUsed: string;
  isScanningUrl?: boolean;
  scanUrlError?: string | null;
  onQuickScanUrl: (rawUrl: string) => Promise<void>;
  onLaunchMarketWarGame: (presetId: string) => void;
  onNavigate: (view: AppViewId) => void;
  onOpenCompanyProfile: () => void;
  onOpenModels: () => void;
  onOpenCommandPalette: () => void;
  onExportBoardDeck: () => void;
}

export function HowToUseView({
  result,
  companyName,
  watchlistCount,
  materialSignalCount,
  engineMode,
  providerUsed,
  isScanningUrl = false,
  scanUrlError = null,
  onQuickScanUrl,
  onLaunchMarketWarGame,
  onNavigate,
  onOpenCompanyProfile,
  onOpenModels,
  onOpenCommandPalette,
  onExportBoardDeck,
}: HowToUseViewProps) {
  const [urlInput, setUrlInput] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      animateStaggerReveal(".sl-home-reveal", {
        y: 16,
        duration: 0.55,
        stagger: 0.065,
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned || isScanningUrl) return;
    await onQuickScanUrl(cleaned);
  };

  const walkthroughSteps = [
    {
      step: "01",
      title: "Configure Your Company & Runway Guardrails",
      desc: "Pick a starter template (Seed SaaS, Series-A Fintech, D2C) or enter your exact company name, positioning moat, runway, team size, and Founder Focus Note that steers the Judge and Board Memo.",
      cta: "Configure Company Profile",
      icon: Building2,
      meta: `Active: ${companyName}`,
      onClick: onOpenCompanyProfile,
    },
    {
      step: "02",
      title: "Capture Live Competitor URL Snapshots",
      desc: "Monitor any public pricing, changelog, or careers URL. SignalLoop captures real HTTP snapshots, extracts prices & SOC2/SSO keywords, and hashes pages with SHA-256 to detect structural diffs.",
      cta: "Open Live Watchlist",
      icon: Globe,
      meta: `${watchlistCount} URLs watched`,
      onClick: () => onNavigate("watchlist"),
    },
    {
      step: "03",
      title: "Ingest Pricing, Changelog, G2 or Slack Intel",
      desc: "Paste messy field notes, competitor release notes, or G2 reviews into Ingest Intel to auto-parse structured competitor diffs and pipe them directly into your War Room.",
      cta: "Ingest Raw Intel",
      icon: FileInput,
      meta: "Paste unstructured intel",
      onClick: () => onNavigate("ingest"),
    },
    {
      step: "04",
      title: "Watch 3-Agent Debate & Drag What-If Sliders",
      desc: "Inspect how Offense, Defense, and Field Reality cross-rebut each other, then drag Runway, Stage, or Priority controls live to watch the Judge stance and 90-day projections adapt in real time.",
      cta: "Enter War Room",
      icon: Activity,
      meta: `${materialSignalCount} material signals active`,
      onClick: () => onNavigate("war-room"),
    },
    {
      step: "05",
      title: "Export Board Deck HTML & Dispatch to Slack",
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
      badge: "NODE 1 · WATCHER",
      accent: "text-[#38BDF8]",
      desc: "Fetches live competitor HTML with SSRF protection, strips boilerplate, extracts pricing tiers and SOC2/SSO keywords, and flags exact hash & structural changes.",
    },
    {
      icon: Filter,
      title: "4-Factor Signal-vs-Noise Filtering",
      badge: "NODE 2 · ATTRIBUTION",
      accent: "text-[#FBBF24]",
      desc: "Scores every diff across Revenue Impact, Moat Threat, Execution Velocity, and Evidence Strength so cosmetic blog/logo noise never triggers executive panic.",
    },
    {
      icon: GitCompareArrows,
      title: "Cross-Signal Pattern Detection",
      badge: "NODE 3 · CORRELATOR",
      accent: "text-[#FB7185]",
      desc: "Connects pricing hikes, hiring pods, outages, and changelog releases into named threat archetypes (e.g., Coordinated Upmarket Pivot) with a 0–100 threat score.",
    },
    {
      icon: Swords,
      title: "3-Agent Strategy Debate + Deepening Loop",
      badge: "NODES 4–6 · WAR-GAME",
      accent: "text-[#A78BFA]",
      desc: "Offense, Defense, and Field Reality argue across 2 structured rebuttal rounds before the Chief-of-Staff Judge synthesizes a decision—auto-looping if confidence dips under 80%.",
    },
    {
      icon: TrendingUp,
      title: "90-Day Scenario Simulator",
      badge: "NODE 6 · SIMULATOR",
      accent: "text-[#34D399]",
      desc: "Models Aggressive Counter, Balanced Precision, and Hold & Defend trajectories across 90-day ARR lift, CAC delta, engineering weeks, payback months, and runway risk.",
    },
    {
      icon: Download,
      title: "Printable HTML Board Deck & Slack Webhooks",
      badge: "NODE 7 · PACKAGER",
      accent: "text-[#FBBF24]",
      desc: "Compiles 4 ready-to-ship deliverables every run: Board Deck HTML, Executive Slack Block Kit, Sales Trap-Question Battlecards, and RICE-prioritized tickets.",
    },
  ];

  const agentRoles = [
    {
      name: "Offense",
      subtitle: "Aggressive Growth Agent",
      icon: Zap,
      accent: "text-[#FBBF24] border-[#F59E0B]/40 bg-[#F59E0B]/12",
      desc: "Hunts 14–30 day competitor openings—proposing switcher wedges, outbound blitzes, and fast parity counters to maximize pipeline velocity.",
    },
    {
      name: "Defense",
      subtitle: "Margin & Moat Agent",
      icon: Shield,
      accent: "text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/12",
      desc: "Protects gross margin, runway burn, and roadmap focus—blocking permanent price wars and enforcing Day-14 payback kill-switches.",
    },
    {
      name: "Field Reality",
      subtitle: "Customer Voice & Win-Loss",
      icon: Users,
      accent: "text-[#A78BFA] border-[#A78BFA]/40 bg-[#A78BFA]/12",
      desc: "Challenges BOTH Offense and Defense with buyer switching friction, procurement timelines, and shadow-pilot proof required to win deals.",
    },
    {
      name: "Judge",
      subtitle: "Chief-of-Staff Synthesizer",
      icon: Scale,
      accent: "text-[#34D399] border-[#34D399]/40 bg-[#34D399]/12",
      desc: "Enforces your runway, stage, KPI, and Founder Focus Note to issue a converged stance (Targeted Offense, Balanced Counter-Play, or Disciplined Defense).",
    },
  ];

  return (
    <div ref={containerRef} className="space-y-6">
      {/* 1. Executive Terminal Hero + Inline Quick-Scan & Market War-Game Launcher */}
      <section className="sl-home-reveal rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md p-6 sm:p-8 relative overflow-hidden shadow-[0_24px_70px_-30px_rgba(56,189,248,0.35)]">
        <div
          className="pointer-events-none absolute -top-28 -right-20 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{
            background: "radial-gradient(circle, #F59E0B 0%, rgba(56,189,248,0.4) 55%, transparent 75%)",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{
            background: "radial-gradient(circle, #38BDF8 0%, transparent 72%)",
          }}
        />

        <div className="relative space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                <Compass className="h-3 w-3" />
                <span>STRATEGIC INTELLIGENCE TERMINAL · SIGNALLOOP 3.0</span>
              </div>

              <h1 className="font-display text-2xl sm:text-[32px] font-bold tracking-[-0.025em] text-[#F8FAFC] leading-[1.16]">
                Turn noisy competitor moves into{" "}
                <span className="bg-gradient-to-r from-[#FBBF24] via-[#FDE68A] to-[#38BDF8] bg-clip-text text-transparent">
                  board-ready war-game strategy
                </span>{" "}
                in 60 seconds.
              </h1>

              <p className="text-[14px] text-[#CBD5E1] leading-relaxed max-w-2xl">
                Built for <strong className="text-[#F8FAFC] font-medium">Founders, Chiefs of Staff, and Strategy Leads</strong>.
                Capture live competitor URLs, strip out cosmetic PR noise via 4-factor attribution,
                run a 3-agent adversarial debate constrained by your runway, and export an executive Board Deck.
              </p>
            </div>

            <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenCompanyProfile}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2.5 text-xs font-semibold text-[#060A18] hover:brightness-110 shadow-[0_8px_24px_-8px_rgba(245,158,11,0.75)] transition"
              >
                <Building2 className="h-3.5 w-3.5" />
                Customize for My Business
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("war-room")}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2A3B66] bg-[#080E20]/90 px-4 py-2.5 text-xs font-medium text-[#F8FAFC] hover:border-[#38BDF8]/60 hover:bg-[#111A36] transition"
              >
                <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
                Enter Live War Room
              </button>
            </div>
          </div>

          {/* INLINE QUICK-SCAN & MARKET WAR-GAME CARD */}
          <div className="rounded-xl border border-[#2A3B66] bg-[#080E20]/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#38BDF8]">
                  <Radar className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                    Scan Any Competitor URL or Launch a Market War-Game
                  </h2>
                  <p className="text-[11.5px] text-[#7C8DB5]">
                    Capture a live SSRF-guarded HTML snapshot right now — or jump straight into one of 4 live industry war-games.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#FBBF24] uppercase tracking-wider">
                Activates Your Workspace
              </span>
            </div>

            {/* Competitor URL Quick-Scan Form */}
            <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#38BDF8]" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Enter any competitor URL (e.g. linear.app/pricing, stripe.com/pricing, vercel.com/pricing)"
                  aria-label="Competitor URL to capture"
                  className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] pl-9 pr-3 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#53648E] focus:border-[#38BDF8] focus:outline-none transition"
                />
              </div>
              <button
                type="submit"
                disabled={isScanningUrl || !urlInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-xs font-semibold text-[#060A18] hover:bg-[#7DD3FC] disabled:opacity-50 transition shrink-0"
              >
                {isScanningUrl ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Capturing Live Snapshot...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Capture Live Snapshot
                  </>
                )}
              </button>
            </form>

            {scanUrlError && (
              <div className="rounded-lg border border-[#FB7185]/40 bg-[#FB7185]/10 px-3 py-2 text-xs text-[#F8FAFC] flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 text-[#FB7185] shrink-0" />
                <span>{scanUrlError}</span>
              </div>
            )}

            {/* Clean Workflow Quick-Launch Cards (Zero Fabricated Presets) */}
            <div className="pt-2 border-t border-[#1E2B4D]/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#7C8DB5]">
                  Guided Competitive Intelligence Workflow (Zero Fake Data)
                </span>
                <span className="font-mono text-[10px] text-[#53648E] hidden sm:inline">
                  Add Company → Add Competitors → Poll Live Sources → Update Battlecards
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  {
                    id: "command-centre" as AppViewId,
                    title: "1. Command Centre",
                    sub: "Add your company & launch live monitor polls",
                    meta: "Strict Empty-Workspace Onboarding",
                  },
                  {
                    id: "competitors" as AppViewId,
                    title: "2. Competitors & Matrix",
                    sub: "Manage sources, health & pricing/feature matrices",
                    meta: "6-Layer Ethical Retrieval",
                  },
                  {
                    id: "battlecards" as AppViewId,
                    title: "3. Battlecards & Digest",
                    sub: "Evidence-backed sales battlecards & weekly digest",
                    meta: "Verified Snapshot Citations",
                  },
                  {
                    id: "strategy-ops" as AppViewId,
                    title: "4. Win-Loss & Experiments",
                    sub: "CSV/Gong import, causal experiments & journal",
                    meta: "Loop E Outcome Attribution",
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onNavigate(card.id)}
                    className="group text-left rounded-lg border border-[#1E2B4D] bg-[#0C1226]/90 p-3 hover:border-[#F59E0B]/55 hover:bg-[#111A36] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-semibold text-[#F8FAFC] group-hover:text-[#FBBF24] transition truncate">
                        {card.title}
                      </span>
                      <ArrowRight className="h-3 w-3 text-[#38BDF8] group-hover:text-[#FBBF24] group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                    <div className="mt-1 text-[11px] text-[#7C8DB5]">
                      {card.sub}
                    </div>
                    <div className="mt-1.5 font-mono text-[9.5px] text-[#38BDF8]">
                      {card.meta}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Boardroom Intelligence Briefing Snapshot (Threat Radar + 90-Day Scenario Trajectory) */}
      <section className="sl-home-reveal space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
              <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Live Boardroom Intelligence Briefing ({result.constraints.companyName})
              </h2>
            </div>
            <p className="text-xs text-[#7C8DB5] mt-0.5">
              Real-time quantitative readout from the active workspace — open the War Room to drag What-If Runway &amp; Priority controls live.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("war-room")}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#FBBF24] hover:underline"
          >
            Inspect Full War Room &amp; 4-Factor Stack
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <StrategyCharts result={result} variant="briefing" />
      </section>

      {/* 3. Interactive 5-Step Getting Started Walkthrough */}
      <section className="sl-home-reveal rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md overflow-hidden">
        <div className="border-b border-[#1E2B4D]/85 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 bg-[#080E20]/60">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
              5-Step Executive Quick-Start Walkthrough
            </h2>
            <p className="text-xs text-[#7C8DB5] mt-0.5">
              Configure SignalLoop for your exact startup, real rivals, and board cadence.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
            Click any step to launch
          </span>
        </div>

        <div className="divide-y divide-[#1E2B4D]/70">
          {walkthroughSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#111A36]/60 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 font-mono text-xs font-bold text-[#FBBF24]">
                    {item.step}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
                      <h3 className="font-display text-[13.5px] font-semibold text-[#F8FAFC]">
                        {item.title}
                      </h3>
                      <span className="rounded-md border border-[#1E2B4D] bg-[#080E20] px-2 py-0.5 font-mono text-[10px] text-[#7C8DB5]">
                        {item.meta}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1]/85 leading-relaxed max-w-3xl">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-11 md:pl-0">
                  {item.step === "05" && (
                    <button
                      type="button"
                      onClick={onExportBoardDeck}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1.5 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Deck
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#080E20] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#38BDF8]/60 hover:bg-[#111A36] transition"
                  >
                    <span>{item.cta}</span>
                    <ArrowRight className="h-3 w-3 text-[#38BDF8]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. What SignalLoop Can Do — 6-Card Capability Matrix */}
      <section className="sl-home-reveal space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
              7-Node Competitive Intelligence Pipeline
            </h2>
            <p className="text-xs text-[#7C8DB5] mt-0.5">
              End-to-end architecture from live HTML snapshot diffing to boardroom deliverables.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("architecture")}
            className="font-mono text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1"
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
                className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md p-4 space-y-2.5 hover:border-[#2A3B66] hover:bg-[#111A36]/75 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg border border-[#1E2B4D] bg-[#080E20] ${cap.accent}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="font-mono text-[9.5px] tracking-wider text-[#7C8DB5]">
                    {cap.badge}
                  </span>
                </div>
                <h3 className="font-display text-[13px] font-semibold text-[#F8FAFC]">
                  {cap.title}
                </h3>
                <p className="text-xs text-[#CBD5E1]/80 leading-relaxed">
                  {cap.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Quick Reference: 4 Agent Roles + Shortcuts + Engine Modes */}
      <section className="sl-home-reveal grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Offense vs Defense vs Field Reality vs Judge */}
        <div className="xl:col-span-7 rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                3-Agent Adversarial War-Game + Chief-of-Staff Judge
              </h2>
              <p className="text-xs text-[#7C8DB5] mt-0.5">
                Eliminates single-prompt sycophancy through structured 2-round cross-rebuttals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("calibration")}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#2A3B66] bg-[#080E20] px-2.5 py-1 text-[11px] text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F8FAFC] transition"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#38BDF8]" />
              Tune Prompts
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {agentRoles.map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.name}
                  className="rounded-lg border border-[#1E2B4D] bg-[#080E20]/80 p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${role.accent}`}
                    >
                      <Icon className="h-3 w-3" />
                      {role.name}
                    </span>
                    <span className="text-[11px] text-[#7C8DB5] truncate">
                      {role.subtitle}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1]/80 leading-relaxed">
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
          <div className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[#FBBF24]" />
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Terminal Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="rounded-md border border-[#2A3B66] bg-[#080E20] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8] hover:border-[#38BDF8]/60 transition"
              >
                Open ⌘K
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#080E20] border border-[#1E2B4D] px-3 py-2">
                <span className="text-[#CBD5E1]">Open Command Palette (any view)</span>
                <kbd className="rounded border border-[#2A3B66] bg-[#0C1226] px-1.5 py-0.5 font-mono text-[10px] text-[#FBBF24]">
                  ⌘K / Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#080E20] border border-[#1E2B4D] px-3 py-2">
                <span className="text-[#CBD5E1]">Navigate palette results</span>
                <kbd className="rounded border border-[#2A3B66] bg-[#0C1226] px-1.5 py-0.5 font-mono text-[10px] text-[#F8FAFC]">
                  ↑ ↓ · ↵ · ESC
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#080E20] border border-[#1E2B4D] px-3 py-2">
                <span className="text-[#CBD5E1]">Switch presets or custom company</span>
                <span className="font-mono text-[10px] text-[#38BDF8]">
                  Top Brand Bar
                </span>
              </div>
            </div>
          </div>

          {/* Engine Mode Card */}
          <div className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 backdrop-blur-md p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#34D399]" />
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Inference Engine Modes
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenModels}
                className="font-mono text-[10px] text-[#38BDF8] hover:underline"
              >
                Configure
              </button>
            </div>

            <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 flex items-center justify-between text-[11px]">
              <span className="text-[#7C8DB5]">Active Engine</span>
              <span className="font-mono text-[#F8FAFC] inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                {engineMode === "live-llm" ? providerUsed : "Local Quantitative Engine (V3)"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1">
                <div className="font-medium text-[#F8FAFC]">Local Engine (Default)</div>
                <p className="text-[11px] text-[#7C8DB5] leading-relaxed">
                  Zero API key, sub-5ms deterministic scoring, correlation &amp; 90d math—ideal for instant what-if sliders.
                </p>
              </div>
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1">
                <div className="font-medium text-[#F8FAFC]">Live LLM (BYOK)</div>
                <p className="text-[11px] text-[#7C8DB5] leading-relaxed">
                  Bring Gemini, OpenAI, or Anthropic keys in Settings for bespoke prose debates with automatic local failover.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <BusinessImpactCard />
    </div>
  );
}
