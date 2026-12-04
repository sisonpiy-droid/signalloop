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
  Globe,
  Keyboard,
  Loader2,
  Radar,
  Scale,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Users,
  Webhook,
  Zap,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/agent/types";
import { gsap } from "@/lib/gsap";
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
      gsap.fromTo(
        ".sl-home-reveal",
        { y: 6 },
        {
          y: 0,
          duration: 0.35,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "transform",
        }
      );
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
      desc: "Enter your exact company name, positioning moat, runway, team size, and Founder Focus Note that steers the Judge and Board Memo.",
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
      title: "Live URL Snapshot & SHA-256 Diffing",
      badge: "NODE 1 · WATCHER",
      desc: "Fetches live competitor HTML with SSRF protection, strips boilerplate, extracts pricing tiers and SOC2/SSO keywords, and flags exact hash & structural changes.",
    },
    {
      title: "4-Factor Signal-vs-Noise Filtering",
      badge: "NODE 2 · ATTRIBUTION",
      desc: "Scores every diff across Revenue Impact, Moat Threat, Execution Velocity, and Evidence Strength so cosmetic blog/logo noise never triggers executive panic.",
    },
    {
      title: "Cross-Signal Pattern Detection",
      badge: "NODE 3 · CORRELATOR",
      desc: "Connects pricing hikes, hiring pods, outages, and changelog releases into named threat archetypes (e.g., Coordinated Upmarket Pivot) with a 0–100 threat score.",
    },
    {
      title: "3-Agent Strategy Debate + Deepening Loop",
      badge: "NODES 4–6 · WAR-GAME",
      desc: "Offense, Defense, and Field Reality argue across 2 structured rebuttal rounds before the Chief-of-Staff Judge synthesizes a decision—auto-looping if confidence dips under 80%.",
    },
    {
      title: "90-Day Scenario Simulator",
      badge: "NODE 6 · SIMULATOR",
      desc: "Models Aggressive Counter, Balanced Precision, and Hold & Defend trajectories across 90-day ARR lift, CAC delta, engineering weeks, payback months, and runway risk.",
    },
    {
      title: "Printable HTML Board Deck & Slack Webhooks",
      badge: "NODE 7 · PACKAGER",
      desc: "Compiles 4 ready-to-ship deliverables every run: Board Deck HTML, Executive Slack Block Kit, Sales Trap-Question Battlecards, and RICE-prioritized tickets.",
    },
  ];

  const agentRoles = [
    {
      name: "Offense",
      subtitle: "Aggressive Growth Agent",
      icon: Zap,
      accent: "text-[#C2410C] border-[#FED7AA] bg-[#FFF7ED]",
      desc: "Hunts 14–30 day competitor openings—proposing switcher wedges, outbound blitzes, and fast parity counters to maximize pipeline velocity.",
    },
    {
      name: "Defense",
      subtitle: "Margin & Moat Agent",
      icon: Shield,
      accent: "text-[#111110] border-[#E5E2DC] bg-[#F3F2EE]",
      desc: "Protects gross margin, runway burn, and roadmap focus—blocking permanent price wars and enforcing Day-14 payback kill-switches.",
    },
    {
      name: "Field Reality",
      subtitle: "Customer Voice & Win-Loss",
      icon: Users,
      accent: "text-[#166534] border-[#BBF7D0] bg-[#F0FDF4]",
      desc: "Challenges BOTH Offense and Defense with buyer switching friction, procurement timelines, and shadow-pilot proof required to win deals.",
    },
    {
      name: "Judge",
      subtitle: "Chief-of-Staff Synthesizer",
      icon: Scale,
      accent: "text-[#B45309] border-[#FDE68A] bg-[#FFFBEB]",
      desc: "Enforces your runway, stage, KPI, and Founder Focus Note to issue a converged stance (Targeted Offense, Balanced Counter-Play, or Disciplined Defense).",
    },
  ];

  return (
    <div ref={containerRef} className="space-y-6">
      {/* 1. Asymmetric Monitor + Compare Editorial Header & Quick-Scan Sheet */}
      <section className="sl-home-reveal rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="h-[2px] w-full bg-[#C2410C]" />
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#78716C]">
                <Compass className="h-3.5 w-3.5 text-[#C2410C]" />
                <span>METHODOLOGY &amp; OPERATOR DESK · SIGNALLOOP V3</span>
              </div>

              <h1 className="font-display text-[26px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#111110] leading-[1.15]">
                Turn noisy competitor moves into board-ready war-game strategy.
              </h1>

              <p className="text-[13.5px] text-[#57534E] leading-relaxed max-w-2xl">
                Built for <strong className="text-[#111110] font-semibold">Founders, Chiefs of Staff, and Strategy Leads</strong>.
                Capture live competitor URLs, strip cosmetic PR noise via 4-factor attribution,
                run a 3-agent adversarial debate constrained by your runway, and export an executive Board Deck.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-2 border-t lg:border-t-0 lg:border-l border-[#E5E2DC] pt-4 lg:pt-0 lg:pl-6">
              <button
                type="button"
                onClick={onOpenCompanyProfile}
                className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#C2410C] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                <Building2 className="h-3.5 w-3.5" />
                Customize for My Business
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("war-room")}
                className="inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-4 py-2.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
              >
                <Activity className="h-3.5 w-3.5 text-[#C2410C]" />
                Enter Live War Room
              </button>
            </div>
          </div>

          {/* Inline Quick-Scan Ledger Bar */}
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-[#C2410C]" />
                <div>
                  <h2 className="text-[13.5px] font-semibold text-[#111110]">
                    Capture Any Public Competitor URL
                  </h2>
                  <p className="text-[11.5px] text-[#57534E]">
                    SSRF-guarded live HTML snapshot with SHA-256 fingerprinting and pricing/security extraction.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#78716C] uppercase tracking-[0.06em]">
                Activates Your Workspace
              </span>
            </div>

            <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C]" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Enter any competitor URL (e.g. linear.app/pricing, stripe.com/pricing, vercel.com/pricing)"
                  aria-label="Competitor URL to capture"
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] pl-9 pr-3 py-2.5 font-mono text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:outline-none transition"
                />
              </div>
              <button
                type="submit"
                disabled={isScanningUrl || !urlInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#111110] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#292524] disabled:opacity-50 transition shrink-0"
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
              <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{scanUrlError}</span>
              </div>
            )}

            {/* Guided Workflow Strip */}
            <div className="pt-3 border-t border-[#E5E2DC] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#57534E]">
                  Guided Competitive Intelligence Workflow (Zero Fake Data)
                </span>
                <span className="font-mono text-[10px] text-[#78716C] hidden sm:inline">
                  Add Company → Add Competitors → Poll Live Sources → Update Battlecards
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  {
                    id: "command-centre" as AppViewId,
                    title: "1. Command Desk",
                    sub: "Add your company & launch live monitor polls",
                    meta: "Strict Empty-Workspace",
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
                    meta: "Verified Citations",
                  },
                  {
                    id: "strategy-ops" as AppViewId,
                    title: "4. Win-Loss & Experiments",
                    sub: "CSV/Gong import, causal experiments & journal",
                    meta: "Loop E Attribution",
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onNavigate(card.id)}
                    className="group text-left rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-3 hover:border-[#C2410C] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111110] group-hover:text-[#C2410C] transition truncate">
                        {card.title}
                      </span>
                      <ArrowRight className="h-3 w-3 text-[#78716C] group-hover:text-[#C2410C] group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                    <div className="mt-1 text-[11px] text-[#57534E]">
                      {card.sub}
                    </div>
                    <div className="mt-1.5 font-mono text-[9.5px] text-[#78716C]">
                      {card.meta}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Boardroom Intelligence Briefing Snapshot */}
      <section className="sl-home-reveal space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#C2410C]" />
              <h2 className="font-display text-[19px] font-medium text-[#111110]">
                Live Boardroom Intelligence Briefing ({result.constraints.companyName})
              </h2>
            </div>
            <p className="text-xs text-[#57534E] mt-0.5">
              Real-time quantitative readout from the active workspace — open the War Room to drag What-If Runway &amp; Priority controls live.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("war-room")}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#C2410C] hover:underline"
          >
            Inspect Full War Room &amp; 4-Factor Stack
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <StrategyCharts result={result} variant="briefing" />
      </section>

      {/* 3. Asymmetric Split: 5-Step Walkthrough (Left 7) + 7-Node Spec Sheet (Right 5) */}
      <div className="sl-home-reveal grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#E5E2DC] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 bg-[#F3F2EE]">
            <div>
              <h2 className="font-display text-[17px] font-medium text-[#111110]">
                5-Step Operator Quick-Start
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Configure SignalLoop for your exact company, real rivals, and weekly board cadence.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
              Click any step
            </span>
          </div>

          <div className="divide-y divide-[#EDEAE4]">
            {walkthroughSteps.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF7] transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-[#C2410C] pt-0.5 shrink-0">
                      {item.step}
                    </span>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-[#57534E] shrink-0" />
                        <h3 className="text-[13px] font-semibold text-[#111110]">
                          {item.title}
                        </h3>
                        <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
                          {item.meta}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                    {item.step === "05" && (
                      <button
                        type="button"
                        onClick={onExportBoardDeck}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1.5 text-xs font-medium text-[#C2410C] hover:bg-[#FFEDD5] transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Deck
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:border-[#111110] transition"
                    >
                      <span>{item.cta}</span>
                      <ArrowRight className="h-3 w-3 text-[#C2410C]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5: 7-Node Specification Ledger */}
        <section className="xl:col-span-5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  7-Node Intelligence Pipeline
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Deterministic &amp; auditable stages
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("architecture")}
                className="font-mono text-[10.5px] font-medium text-[#C2410C] hover:underline inline-flex items-center gap-1"
              >
                Topology
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="divide-y divide-[#EDEAE4]">
              {capabilities.map((cap) => (
                <div key={cap.title} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[12.5px] font-semibold text-[#111110]">
                      {cap.title}
                    </h3>
                    <span className="font-mono text-[9.5px] tracking-[0.04em] text-[#78716C] shrink-0">
                      {cap.badge}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#57534E] leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 4. Quick Reference: 4 Agent Roles + Shortcuts + Engine Modes */}
      <section className="sl-home-reveal grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Offense vs Defense vs Field Reality vs Judge */}
        <div className="xl:col-span-7 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
            <div>
              <h2 className="font-display text-[17px] font-medium text-[#111110]">
                3-Agent Adversarial War-Game + Chief-of-Staff Judge
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Eliminates single-prompt sycophancy through structured 2-round cross-rebuttals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("calibration")}
              className="hidden sm:inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1 text-[11px] font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#C2410C]" />
              Tune Prompts
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {agentRoles.map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.name}
                  className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${role.accent}`}
                    >
                      <Icon className="h-3 w-3" />
                      {role.name}
                    </span>
                    <span className="text-[11px] text-[#57534E] truncate">
                      {role.subtitle}
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E] leading-relaxed">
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
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E2DC]">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[#57534E]" />
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  Desk Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] text-[#C2410C] hover:border-[#C2410C] transition"
              >
                Open ⌘K
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-[6px] bg-[#FAFAF7] border border-[#E5E2DC] px-3 py-2">
                <span className="text-[#57534E]">Open Command Palette (any view)</span>
                <kbd className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#111110]">
                  ⌘K / Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[6px] bg-[#FAFAF7] border border-[#E5E2DC] px-3 py-2">
                <span className="text-[#57534E]">Navigate palette results</span>
                <kbd className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#111110]">
                  ↑ ↓ · ↵ · ESC
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[6px] bg-[#FAFAF7] border border-[#E5E2DC] px-3 py-2">
                <span className="text-[#57534E]">Switch views &amp; tools</span>
                <span className="font-mono text-[10px] text-[#C2410C]">
                  Top Desk Header
                </span>
              </div>
            </div>
          </div>

          {/* Engine Mode Card */}
          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E2DC]">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#166534]" />
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  Inference Engine Modes
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenModels}
                className="font-mono text-[10.5px] font-medium text-[#C2410C] hover:underline"
              >
                Configure
              </button>
            </div>

            <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 flex items-center justify-between text-[11px]">
              <span className="text-[#57534E]">Active Engine</span>
              <span className="font-mono text-[#111110] inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#166534]" />
                {engineMode === "live-llm" ? providerUsed : "Local Quantitative Engine (V3)"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1">
                <div className="font-semibold text-[#111110]">Local Engine (Default)</div>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Zero API key, sub-5ms deterministic scoring, correlation &amp; 90d math—ideal for instant what-if sliders.
                </p>
              </div>
              <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1">
                <div className="font-semibold text-[#111110]">Live LLM (OpenRouter)</div>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Google via OpenRouter (google/*) for bespoke prose debates with automatic local quantitative failover.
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
