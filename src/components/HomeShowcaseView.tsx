"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  FileInput,
  Globe,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Swords,
} from "lucide-react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import type { AppViewId } from "./CommandPalette";

export interface HomeShowcaseViewProps {
  onNavigate: (view: AppViewId) => void;
  onOpenCommandPalette: () => void;
  watchlistCount: number;
  materialSignalCount: number;
  savedReportsCount: number;
  companyName: string;
  tenantRefreshKey: number;
}

type StudioChapterId = "watch" | "filter" | "brief";

interface StudioChapter {
  id: StudioChapterId;
  step: string;
  label: string;
  summary: string;
}

const STUDIO_CHAPTERS: StudioChapter[] = [
  {
    id: "watch",
    step: "01",
    label: "Watch changes",
    summary: "Compare pricing and packaging snapshots line by line, ignoring markup churn.",
  },
  {
    id: "filter",
    step: "02",
    label: "Cut the noise",
    summary: "Score each detected edit so sales only hears about real competitive moves.",
  },
  {
    id: "brief",
    step: "03",
    label: "Brief the team",
    summary: "Turn verified changes into objection responses and a one-page leadership note.",
  },
];

interface WalkthroughSignalCard {
  id: string;
  score: number;
  category: string;
  title: string;
  detail: string;
}

const WALKTHROUGH_SIGNALS: WalkthroughSignalCard[] = [
  {
    id: "sig-pricing",
    score: 92,
    category: "Pricing",
    title: "Team tier raised from $49 to $69 and SSO moved to Enterprise",
    detail: "Affects active mid-market evaluations and renewal benchmarks.",
  },
  {
    id: "sig-soc2",
    score: 81,
    category: "Changelog",
    title: "SOC 2 Type II report published with HIPAA add-on",
    detail: "Removes a common security blocker in healthcare accounts.",
  },
  {
    id: "sig-hiring",
    score: 68,
    category: "Hiring",
    title: "Six enterprise account executive roles opened in New York",
    detail: "Points to an upmarket sales push over the next two quarters.",
  },
  {
    id: "sig-trial",
    score: 52,
    category: "Packaging",
    title: "Self-serve trial window shortened from 30 days to 14 days",
    detail: "Tightens conversion funnel; moderate pressure on inbound signups.",
  },
  {
    id: "sig-headline",
    score: 24,
    category: "Copy",
    title: 'Homepage hero wording changed from "fast" to "instant"',
    detail: "Routine marketing refresh with no change to product or terms.",
  },
  {
    id: "sig-footer",
    score: 11,
    category: "Markup",
    title: "Footer copyright year updated and JS bundle hash rotated",
    detail: "Build artifact churn; stripped before scoring.",
  },
];

interface BattlecardPreviewItem {
  id: string;
  objection: string;
  answer: string;
  evidence: string;
}

const BATTLECARD_PREVIEW_ITEMS: BattlecardPreviewItem[] = [
  {
    id: "bc-1",
    objection: '"Their starter seat price looks lower on paper."',
    answer:
      "Their Team plan just moved from $49 to $69 per seat and gated SAML SSO behind a 25-seat Enterprise minimum. For a 15-person rollout that needs SSO, their annual total comes out higher before add-ons.",
    evidence: "Pricing diff · Team tier & SSO packaging",
  },
  {
    id: "bc-2",
    objection: '"Their rep told us security compliance is now identical."',
    answer:
      "SOC 2 Type II appeared in their latest changelog, but HIPAA compliance and dedicated audit exports still sit in a paid enterprise tier. Ask the buyer whether they need audit exports in quarter one.",
    evidence: "Changelog diff · Security release note",
  },
  {
    id: "bc-3",
    objection: '"Should we discount 20% to hold renewals this month?"',
    answer:
      "Keep list pricing steady. Offer a 60-day switching credit and keep SSO included on standard seats so you win the evaluation without cutting recurring margin.",
    evidence: "Aligned to Margin & Runway guardrails",
  },
];

interface WorkspaceCounts {
  competitors: number;
  changes: number;
}

export function HomeShowcaseView({
  onNavigate,
  onOpenCommandPalette,
  watchlistCount,
  materialSignalCount,
  savedReportsCount,
  companyName,
  tenantRefreshKey,
}: HomeShowcaseViewProps) {
  const [activeChapter, setActiveChapter] = useState<StudioChapterId>("watch");
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [isStageHovered, setIsStageHovered] = useState(false);

  // Chapter 1: Before/After Pricing Diff Wipe
  const [wipePercent, setWipePercent] = useState(100);
  const [wipeRunKey, setWipeRunKey] = useState(0);
  const wipeTweenRef = useRef<gsap.core.Tween | null>(null);
  const diffStageRef = useRef<HTMLDivElement | null>(null);
  const draggingWipeRef = useRef(false);

  // Chapter 2: Signal vs. Noise Threshold Slider
  const [threshold, setThreshold] = useState(55);
  const prevMaterialIdsRef = useRef<Set<string>>(
    new Set(WALKTHROUGH_SIGNALS.filter((s) => s.score >= 55).map((s) => s.id))
  );
  const [recentlyMovedIds, setRecentlyMovedIds] = useState<string[]>([]);

  // Chapter 3: Battlecard vs Board Brief Preview
  const [briefMode, setBriefMode] = useState<"battlecard" | "board">("battlecard");
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);

  // Live workspace status (quiet & honest, fetched non-blocking)
  const [liveCounts, setLiveCounts] = useState<WorkspaceCounts>({ competitors: 0, changes: 0 });

  // Refs for hero cursor light & sliding chapter indicator
  const heroRef = useRef<HTMLElement | null>(null);
  const rafPointerRef = useRef<number | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<StudioChapterId, HTMLButtonElement | null>>({
    watch: null,
    filter: null,
    brief: null,
  });
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const hasMeasuredIndicatorRef = useRef(false);
  const stagePanelRef = useRef<HTMLDivElement | null>(null);

  // Quietly read actual workspace counts from durable backend store (never blocks rendering)
  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch("/api/competitors", { cache: "no-store" });
        if (!res.ok || !active) return;
        const payload = (await res.json()) as {
          competitors?: unknown[];
          timeline?: unknown[];
        };
        if (!active) return;
        setLiveCounts({
          competitors: Array.isArray(payload.competitors) ? payload.competitors.length : 0,
          changes: Array.isArray(payload.timeline) ? payload.timeline.length : 0,
        });
      } catch {
        // Non-blocking: home screen remains calm even offline
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [tenantRefreshKey]);

  // Cursor-reactive subtle warm light accent in Hero
  const handleHeroPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion() || !heroRef.current) return;
    const el = heroRef.current;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (rafPointerRef.current !== null) {
      cancelAnimationFrame(rafPointerRef.current);
    }
    rafPointerRef.current = requestAnimationFrame(() => {
      el.style.setProperty("--hero-mx", `${x.toFixed(1)}px`);
      el.style.setProperty("--hero-my", `${y.toFixed(1)}px`);
      el.style.setProperty("--hero-glow", "1");
    });
  }, []);

  const handleHeroPointerLeave = useCallback(() => {
    if (!heroRef.current) return;
    heroRef.current.style.setProperty("--hero-glow", "0");
  }, []);

  useEffect(() => {
    return () => {
      if (rafPointerRef.current !== null) {
        cancelAnimationFrame(rafPointerRef.current);
      }
    };
  }, []);

  // Animate sliding indicator under active studio chapter tab
  const syncTabIndicator = useCallback((animate: boolean) => {
    const activeBtn = tabButtonRefs.current[activeChapter];
    const indicator = indicatorRef.current;
    if (!activeBtn || !indicator) return;

    const targetX = activeBtn.offsetLeft;
    const targetW = activeBtn.offsetWidth;

    if (!animate || prefersReducedMotion()) {
      gsap.set(indicator, { x: targetX, width: targetW, opacity: 1 });
      return;
    }

    gsap.to(indicator, {
      x: targetX,
      width: targetW,
      opacity: 1,
      duration: 0.42,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [activeChapter]);

  useEffect(() => {
    syncTabIndicator(hasMeasuredIndicatorRef.current);
    hasMeasuredIndicatorRef.current = true;
  }, [syncTabIndicator]);

  useEffect(() => {
    const tabList = tabListRef.current;
    if (!tabList || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => syncTabIndicator(false));
    observer.observe(tabList);
    return () => observer.disconnect();
  }, [syncTabIndicator]);

  // Smooth spring entrance for chapter stage body (never hides opacity)
  useEffect(() => {
    if (prefersReducedMotion() || !stagePanelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stagePanelRef.current,
        { y: 7 },
        {
          y: 0,
          duration: 0.34,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, stagePanelRef);
    return () => ctx.revert();
  }, [activeChapter]);

  // Auto-advance chapters gently; pauses immediately on hover or user interaction
  useEffect(() => {
    if (!autoAdvance || isStageHovered || prefersReducedMotion()) return;
    const timer = window.setTimeout(() => {
      setActiveChapter((prev) => {
        const idx = STUDIO_CHAPTERS.findIndex((c) => c.id === prev);
        return STUDIO_CHAPTERS[(idx + 1) % STUDIO_CHAPTERS.length].id;
      });
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [activeChapter, autoAdvance, isStageHovered]);

  // Chapter 1: Run animated pricing diff wipe smoothly whenever Chapter 1 is entered or replayed
  const playDiffWipe = useCallback((fromPct = 14, toPct = 100) => {
    if (wipeTweenRef.current) {
      wipeTweenRef.current.kill();
    }
    if (prefersReducedMotion()) {
      setWipePercent(toPct);
      return;
    }
    const proxy = { val: fromPct };
    setWipePercent(fromPct);
    wipeTweenRef.current = gsap.to(proxy, {
      val: toPct,
      duration: 1.05,
      delay: 0.14,
      ease: "power3.inOut",
      onUpdate: () => {
        setWipePercent(Math.round(proxy.val));
      },
    });
  }, []);

  useEffect(() => {
    if (activeChapter === "watch") {
      playDiffWipe(14, 100);
    }
    return () => {
      if (wipeTweenRef.current) {
        wipeTweenRef.current.kill();
      }
    };
  }, [activeChapter, wipeRunKey, playDiffWipe]);

  const handleSelectChapter = (chapterId: StudioChapterId) => {
    setAutoAdvance(false);
    setActiveChapter(chapterId);
  };

  // Interactive pointer drag on the Before/After Pricing Diff card
  const updateWipeFromClientX = useCallback((clientX: number) => {
    const el = diffStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    if (wipeTweenRef.current) wipeTweenRef.current.kill();
    setWipePercent(Math.round(pct));
  }, []);

  const handleWipePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setAutoAdvance(false);
    draggingWipeRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateWipeFromClientX(e.clientX);
  };

  const handleWipePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingWipeRef.current) return;
    updateWipeFromClientX(e.clientX);
  };

  const handleWipePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingWipeRef.current) return;
    draggingWipeRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  // Chapter 2: Live threshold sorting & highlight pulse on newly reclassified cards
  const { materialCards, noiseCards } = useMemo(() => {
    const material = WALKTHROUGH_SIGNALS.filter((item) => item.score >= threshold);
    const noise = WALKTHROUGH_SIGNALS.filter((item) => item.score < threshold);
    return { materialCards: material, noiseCards: noise };
  }, [threshold]);

  const handleThresholdChange = (nextVal: number) => {
    setAutoAdvance(false);
    setThreshold(nextVal);
    const nextMaterial = new Set(
      WALKTHROUGH_SIGNALS.filter((item) => item.score >= nextVal).map((item) => item.id)
    );
    const prevMaterial = prevMaterialIdsRef.current;
    const moved: string[] = [];
    for (const item of WALKTHROUGH_SIGNALS) {
      const wasMat = prevMaterial.has(item.id);
      const isMat = nextMaterial.has(item.id);
      if (wasMat !== isMat) moved.push(item.id);
    }
    prevMaterialIdsRef.current = nextMaterial;
    if (moved.length > 0) {
      setRecentlyMovedIds(moved);
      window.setTimeout(() => {
        setRecentlyMovedIds((curr) => curr.filter((id) => !moved.includes(id)));
      }, 420);
    }
  };

  // Chapter 3: Copy talk track feedback
  const handleCopyTalkTrack = (item: BattlecardPreviewItem) => {
    setAutoAdvance(false);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(`${item.objection}\n${item.answer}`);
    }
    setCopiedCardId(item.id);
    window.setTimeout(() => {
      setCopiedCardId((curr) => (curr === item.id ? null : curr));
    }, 1600);
  };

  // Quiet & honest workspace status calculation (only shown when real work exists)
  const trackedCompetitors = Math.max(liveCounts.competitors, watchlistCount);
  const loggedChanges = Math.max(liveCounts.changes, materialSignalCount);
  const hasActiveWorkspace =
    trackedCompetitors > 0 || loggedChanges > 0 || savedReportsCount > 0;

  const workspaceSummaryParts: string[] = [];
  if (trackedCompetitors > 0) {
    workspaceSummaryParts.push(
      `${trackedCompetitors} ${trackedCompetitors === 1 ? "competitor" : "competitors"} tracked`
    );
  }
  if (loggedChanges > 0) {
    workspaceSummaryParts.push(
      `${loggedChanges} ${loggedChanges === 1 ? "change" : "changes"} logged`
    );
  }
  if (workspaceSummaryParts.length === 0 && savedReportsCount > 0) {
    workspaceSummaryParts.push(
      `${savedReportsCount} saved ${savedReportsCount === 1 ? "brief" : "briefs"}`
    );
  }

  const sliderPct = Math.round(((threshold - 20) / (90 - 20)) * 100);
  const activeChapterMeta = STUDIO_CHAPTERS.find((c) => c.id === activeChapter) ?? STUDIO_CHAPTERS[0];

  return (
    <div className="mx-auto max-w-[1160px] space-y-14 sm:space-y-16 pb-8">
      {/* 1. Calm Editorial Hero */}
      <section
        ref={heroRef}
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative overflow-hidden rounded-[14px] px-4 sm:px-8 pt-10 sm:pt-14 pb-8 sm:pb-12"
      >
        {/* Whisper-subtle architectural hairline grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 editorial-grid-bg opacity-80"
        />

        {/* Subtle warm cursor-following light accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: "var(--hero-glow, 0)",
            background:
              "radial-gradient(520px circle at var(--hero-mx, 50%) var(--hero-my, 35%), rgba(194, 65, 12, 0.055), transparent 68%)",
          }}
        />

        <div className="relative mx-auto max-w-[760px] text-center">
          {/* Quiet & Honest Live Workspace Status Pill — only when real items exist */}
          {hasActiveWorkspace && (
            <div className="mb-6 flex justify-center editorial-rise">
              <button
                type="button"
                onClick={() => onNavigate("command-centre")}
                className="group inline-flex items-center gap-2 rounded-full border border-[#E5E2DC] bg-[#FFFFFF]/95 px-3.5 py-1.5 text-[12px] text-[#57534E] shadow-[0_1px_4px_rgba(17,17,16,0.04)] hover:border-[#111110] hover:text-[#111110] transition"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#166534] shrink-0" />
                <span className="font-medium text-[#111110]">
                  Resume {companyName && companyName !== "Your Workspace" ? companyName : "your desk"}
                </span>
                <span className="text-[#E5E2DC]">|</span>
                <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                  {workspaceSummaryParts.join(" · ")}
                </span>
                <ArrowRight className="h-3 w-3 text-[#C2410C] transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          )}

          {/* Crisp Newsreader Serif Headline */}
          <h1 className="font-display text-[36px] sm:text-[48px] lg:text-[56px] font-medium tracking-[-0.03em] leading-[1.06] text-[#111110] editorial-rise">
            Know when a rival moves,{" "}
            <span className="block sm:inline">before your deals feel it.</span>
          </h1>

          {/* Short plain-English 2-line explanation */}
          <p className="mx-auto mt-5 max-w-[58ch] text-[15.5px] sm:text-[17px] leading-[1.6] text-[#57534E] editorial-rise editorial-rise-delay-1">
            Watch competitor pricing, changelogs, and packaging pages without checking tabs by hand.
            SignalLoop filters out page churn and turns verified shifts into clear sales briefs.
          </p>

          {/* Confident Primary CTA + Calm Secondary CTA + Keyboard Hint */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 editorial-rise editorial-rise-delay-2">
            <button
              type="button"
              onClick={() => onNavigate("competitors")}
              className="magnetic-btn inline-flex items-center gap-2 rounded-[7px] bg-[#C2410C] px-5 py-2.5 text-[14px] font-medium text-[#FFFFFF] hover:bg-[#9A3412]"
            >
              <span>Track a competitor</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("command-centre")}
              className="magnetic-btn inline-flex items-center gap-2 rounded-[7px] border border-[#E5E2DC] bg-[#FFFFFF] px-5 py-2.5 text-[14px] font-medium text-[#111110] hover:border-[#111110]"
            >
              <span>Open live desk</span>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-1.5 rounded-[7px] px-3 py-2 text-[12.5px] text-[#78716C] hover:text-[#111110] transition"
            >
              <span>Press</span>
              <kbd className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10.5px] text-[#57534E]">
                ⌘K
              </kbd>
              <span>anytime</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Signature Interactive Homescreen Stage: Live Signal Diff Studio */}
      <section
        aria-label="Live Signal Diff Studio interactive walkthrough"
        onPointerEnter={() => setIsStageHovered(true)}
        onPointerLeave={() => setIsStageHovered(false)}
        className="editorial-rise editorial-rise-delay-3"
      >
        <div className="rounded-[12px] border border-[#E5E2DC] bg-[#FFFFFF] shadow-[0_18px_50px_-28px_rgba(17,17,16,0.14)] overflow-hidden">
          {/* Top Walkthrough Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DC] bg-[#FAFAF7] px-4 sm:px-6 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#C2410C]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C2410C]" />
                Live Signal Diff Studio
              </span>
              <span className="hidden sm:inline text-[#E5E2DC]">|</span>
              <span className="text-[#57534E]">
                Interactive walkthrough — click any step to see how SignalLoop works
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAutoAdvance((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10.5px] text-[#57534E] hover:border-[#111110] hover:text-[#111110] transition"
              title={autoAdvance ? "Pause chapter walkthrough" : "Resume chapter walkthrough"}
            >
              {autoAdvance && !isStageHovered ? (
                <>
                  <Pause className="h-3 w-3 text-[#78716C]" />
                  <span>Auto-play</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 text-[#C2410C]" />
                  <span>{isStageHovered && autoAdvance ? "Paused on hover" : "Paused"}</span>
                </>
              )}
            </button>
          </div>

          {/* Sliding Tab Switcher */}
          <div className="relative border-b border-[#E5E2DC] bg-[#FFFFFF] px-4 sm:px-6">
            <div
              ref={tabListRef}
              role="tablist"
              aria-label="SignalLoop walkthrough chapters"
              className="relative grid grid-cols-3 gap-2 sm:gap-4"
            >
              {STUDIO_CHAPTERS.map((chapter) => {
                const isActive = activeChapter === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    ref={(el) => {
                      tabButtonRefs.current[chapter.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`studio-tab-${chapter.id}`}
                    aria-selected={isActive}
                    aria-controls={`studio-panel-${chapter.id}`}
                    onClick={() => handleSelectChapter(chapter.id)}
                    className={`group relative py-3.5 text-left transition focus:outline-none ${
                      isActive ? "text-[#111110]" : "text-[#78716C] hover:text-[#111110]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10.5px] tabular-nums transition ${
                          isActive ? "text-[#C2410C] font-semibold" : "text-[#78716C]"
                        }`}
                      >
                        {chapter.step}
                      </span>
                      <span className="text-[13px] sm:text-[14px] font-medium truncate">
                        {chapter.label}
                      </span>
                    </div>
                    <p className="mt-1 hidden md:block text-[12px] leading-snug text-[#57534E] line-clamp-1">
                      {chapter.summary}
                    </p>
                  </button>
                );
              })}

              {/* Spring-Animated Sliding Hairline Indicator */}
              <div
                ref={indicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-[#C2410C] opacity-0"
              >
                {autoAdvance && !isStageHovered && (
                  <div
                    key={activeChapter}
                    className="h-full w-full bg-[#111110]/30 stage-progress-fill"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Mobile active chapter subtitle */}
          <div className="md:hidden border-b border-[#EDEAE4] bg-[#FAFAF7]/70 px-4 py-2 text-[12px] text-[#57534E]">
            {activeChapterMeta.summary}
          </div>

          {/* Interactive Stage Canvas */}
          <div
            ref={stagePanelRef}
            id={`studio-panel-${activeChapter}`}
            role="tabpanel"
            aria-labelledby={`studio-tab-${activeChapter}`}
            className="p-4 sm:p-6 lg:p-8 bg-[#FFFFFF]"
          >
            {/* ==================== CHAPTER 1: WATCH CHANGES ==================== */}
            {activeChapter === "watch" && (
              <div className="space-y-5">
                {/* Mock Browser / Snapshot Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E5E2DC] bg-[#FAFAF7] px-2.5 py-1 font-mono text-[11px] text-[#111110]">
                      <Globe className="h-3 w-3 text-[#78716C]" />
                      northstar-cloud.example/pricing
                    </span>
                    <span className="font-mono text-[10.5px] text-[#78716C]">
                      Sample pricing snapshot
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        if (wipeTweenRef.current) wipeTweenRef.current.kill();
                        setWipePercent(0);
                      }}
                      className={`rounded-[5px] border px-2.5 py-1 font-mono text-[10.5px] transition ${
                        wipePercent <= 10
                          ? "border-[#111110] bg-[#111110] text-[#FFFFFF]"
                          : "border-[#E5E2DC] bg-[#FAFAF7] text-[#57534E] hover:border-[#111110]"
                      }`}
                    >
                      Before
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        if (wipeTweenRef.current) wipeTweenRef.current.kill();
                        setWipePercent(50);
                      }}
                      className={`rounded-[5px] border px-2.5 py-1 font-mono text-[10.5px] transition ${
                        wipePercent > 10 && wipePercent < 90
                          ? "border-[#C2410C] bg-[#FFF7ED] text-[#C2410C]"
                          : "border-[#E5E2DC] bg-[#FAFAF7] text-[#57534E] hover:border-[#111110]"
                      }`}
                    >
                      Split compare
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        if (wipeTweenRef.current) wipeTweenRef.current.kill();
                        setWipePercent(100);
                      }}
                      className={`rounded-[5px] border px-2.5 py-1 font-mono text-[10.5px] transition ${
                        wipePercent >= 90
                          ? "border-[#C2410C] bg-[#C2410C] text-[#FFFFFF]"
                          : "border-[#E5E2DC] bg-[#FAFAF7] text-[#57534E] hover:border-[#111110]"
                      }`}
                    >
                      Detected diff
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        setWipeRunKey((k) => k + 1);
                      }}
                      className="inline-flex items-center gap-1 rounded-[5px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10.5px] text-[#57534E] hover:border-[#111110] hover:text-[#111110] transition"
                      title="Replay pricing diff wipe"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Replay</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Before / After Diff Wipe Canvas */}
                <div
                  ref={diffStageRef}
                  onPointerDown={handleWipePointerDown}
                  onPointerMove={handleWipePointerMove}
                  onPointerUp={handleWipePointerUp}
                  className="relative select-none rounded-[10px] border border-[#E5E2DC] bg-[#FAFAF7] overflow-hidden cursor-ew-resize"
                  title="Drag horizontally to compare the baseline snapshot against the detected diff"
                >
                  {/* BASE LAYER: BEFORE SNAPSHOT */}
                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-3">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#78716C]">
                        Baseline snapshot · Last Tuesday
                      </span>
                      <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] text-[#57534E]">
                        SHA-256 archived
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Pricing Card (Before) */}
                      <div className="md:col-span-7 rounded-[8px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 sm:p-5 space-y-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#78716C]">
                              Team Plan
                            </div>
                            <div className="mt-1 flex items-baseline gap-1.5">
                              <span className="font-display text-[30px] font-medium text-[#111110] tabular-nums">
                                $49
                              </span>
                              <span className="text-[12.5px] text-[#57534E]">/ seat / month</span>
                            </div>
                          </div>
                          <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] text-[#78716C]">
                            Unchanged
                          </span>
                        </div>

                        <div className="space-y-1.5 border-t border-[#EDEAE4] pt-3 text-[12.5px] text-[#57534E]">
                          <div className="flex items-center justify-between gap-2 px-2 py-1">
                            <span>SAML SSO &amp; SCIM</span>
                            <span className="font-mono text-[11px] text-[#111110]">Included</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 px-2 py-1">
                            <span>Minimum seats</span>
                            <span className="font-mono text-[11px] text-[#111110]">5 seats</span>
                          </div>
                        </div>
                      </div>

                      {/* Footer Block (Before) */}
                      <div className="md:col-span-5 rounded-[8px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 sm:p-5 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#78716C]">
                            Page Footer &amp; Assets
                          </div>
                          <div className="rounded-[6px] border border-[#EDEAE4] bg-[#FAFAF7] p-3 font-mono text-[11px] text-[#57534E] space-y-1">
                            <div>© 2025 Northstar Cloud Inc.</div>
                            <div className="text-[#78716C]">build: chunk-8a19f.js</div>
                          </div>
                        </div>
                        <div className="font-mono text-[10.5px] text-[#78716C]">
                          Stored in canonical text format
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* OVERLAY LAYER: AFTER DIFF (Clipped by wipePercent) */}
                  <div
                    aria-hidden={wipePercent === 0}
                    className="absolute inset-0 bg-[#FAFAF7] p-4 sm:p-6 space-y-4"
                    style={{
                      clipPath: `inset(0 ${100 - wipePercent}% 0 0)`,
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-3">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#C2410C] font-medium">
                        Detected diff · Today 09:14
                      </span>
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-medium text-[#C2410C]">
                        1 material move · 1 muted
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Pricing Card (After - Highlighted Material Move) */}
                      <div className="md:col-span-7 rounded-[8px] border border-[#C2410C]/45 bg-[#FFFFFF] p-4 sm:p-5 space-y-3 shadow-[0_6px_22px_-12px_rgba(194,65,12,0.22)]">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#C2410C]">
                              Team Plan · Material move
                            </div>
                            <div className="mt-1 flex flex-wrap items-baseline gap-2">
                              <span className="font-mono text-[14px] line-through text-[#B91C1C]/75 tabular-nums">
                                $49
                              </span>
                              <span className="font-display text-[30px] font-medium text-[#111110] tabular-nums">
                                $69
                              </span>
                              <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#C2410C] tabular-nums">
                                +40.8%
                              </span>
                            </div>
                          </div>
                          <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] font-medium text-[#166534]">
                            Alert ready
                          </span>
                        </div>

                        <div className="space-y-1.5 border-t border-[#EDEAE4] pt-3 text-[12.5px]">
                          <div className="flex items-center justify-between gap-2 rounded-[5px] bg-[#FFF7ED]/70 px-2 py-1">
                            <span className="text-[#111110]">SAML SSO &amp; SCIM</span>
                            <span className="font-mono text-[11px] font-medium text-[#C2410C]">
                              Enterprise only
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 px-2 py-1">
                            <span className="text-[#57534E]">Minimum seats</span>
                            <span className="font-mono text-[11px] text-[#111110]">
                              25 seats
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Footer Block (After - Quiet Cosmetic Edit Automatically Muted) */}
                      <div className="md:col-span-5 rounded-[8px] border border-dashed border-[#E5E2DC] bg-[#F3F2EE]/80 p-4 sm:p-5 flex flex-col justify-between gap-3 opacity-80">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#78716C]">
                              Page Footer &amp; Assets
                            </span>
                            <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[9.5px] text-[#78716C]">
                              Muted
                            </span>
                          </div>
                          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 font-mono text-[11px] text-[#78716C] space-y-1">
                            <div>© 2026 Northstar Cloud, Inc.</div>
                            <div>build: chunk-9c04b.js</div>
                          </div>
                        </div>
                        <div className="font-mono text-[10.5px] text-[#78716C]">
                          Cosmetic edit ignored · 0 alerts sent
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Hairline Wipe Divider */}
                  {wipePercent > 1 && wipePercent < 99 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-[#C2410C]"
                      style={{ left: `${wipePercent}%` }}
                    >
                      <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[#C2410C] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(17,17,16,0.14)]">
                        <span className="font-mono text-[10px] font-semibold text-[#C2410C]">
                          ↔
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Scrubber hint row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-[380px]">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#78716C] shrink-0">
                      Diff wipe
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={wipePercent}
                      onChange={(e) => {
                        setAutoAdvance(false);
                        if (wipeTweenRef.current) wipeTweenRef.current.kill();
                        setWipePercent(Number(e.target.value));
                      }}
                      aria-label="Compare before snapshot and detected diff"
                      className="sl-range w-full"
                      style={{ "--slider-pct": `${wipePercent}%` } as React.CSSProperties}
                    />
                    <span className="font-mono text-[11px] tabular-nums text-[#57534E] w-9 text-right">
                      {wipePercent}%
                    </span>
                  </div>
                  <p className="text-[12px] text-[#78716C]">
                    Drag the card or slider to inspect what changed and what stayed quiet.
                  </p>
                </div>
              </div>
            )}

            {/* ==================== CHAPTER 2: CUT THE NOISE ==================== */}
            {activeChapter === "filter" && (
              <div className="space-y-6">
                {/* Interactive Signal vs. Noise Threshold Control Bar */}
                <div className="rounded-[9px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#C2410C]" />
                      <span className="text-[13px] font-medium text-[#111110]">
                        Signal vs. noise threshold
                      </span>
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C2410C] tabular-nums">
                        {threshold} / 100
                      </span>
                    </div>
                    <p className="text-[12px] text-[#57534E]">
                      Drag the slider to decide how strong a change must be before it reaches your team.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 lg:min-w-[380px]">
                    <input
                      type="range"
                      min={20}
                      max={90}
                      value={threshold}
                      onChange={(e) => handleThresholdChange(Number(e.target.value))}
                      aria-label="Materiality score threshold"
                      className="sl-range w-full sm:w-52"
                      style={{ "--slider-pct": `${sliderPct}%` } as React.CSSProperties}
                    />
                    <div className="inline-flex items-center gap-1 shrink-0">
                      {[
                        { label: "Broad", value: 35 },
                        { label: "Balanced", value: 55 },
                        { label: "Strict", value: 75 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleThresholdChange(preset.value)}
                          className={`rounded-[5px] border px-2 py-1 font-mono text-[10.5px] transition ${
                            threshold === preset.value
                              ? "border-[#111110] bg-[#111110] text-[#FFFFFF]"
                              : "border-[#E5E2DC] bg-[#FFFFFF] text-[#57534E] hover:border-[#111110]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Two Live-Sorting Columns: Material vs Cosmetic Noise */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Material Moves Column */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-[#C2410C]" />
                        <span className="text-[12.5px] font-medium text-[#111110]">
                          Material moves
                        </span>
                      </div>
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#C2410C] tabular-nums">
                        {materialCards.length} active
                      </span>
                    </div>

                    <div className="space-y-2 min-h-[228px] rounded-[9px] border border-[#E5E2DC] bg-[#FFFFFF] p-3">
                      {materialCards.length === 0 ? (
                        <div className="flex h-[200px] items-center justify-center text-center text-[12.5px] text-[#78716C] px-4">
                          No sample changes sit above {threshold}. Lower the slider to bring signals into view.
                        </div>
                      ) : (
                        materialCards.map((item) => {
                          const justMoved = recentlyMovedIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`rounded-[7px] border p-3 transition-all duration-300 ${
                                justMoved
                                  ? "border-[#C2410C] bg-[#FFF7ED] scale-[1.01]"
                                  : "border-[#E5E2DC] bg-[#FFFFFF] hover:border-[#C2410C]/50"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#C2410C]">
                                      {item.category}
                                    </span>
                                    <span className="text-[13px] font-medium text-[#111110] leading-snug">
                                      {item.title}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11.5px] text-[#57534E]">
                                    {item.detail}
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono text-[12px] font-semibold text-[#C2410C] tabular-nums">
                                  {item.score}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Cosmetic Noise Column */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-[#A8A29E]" />
                        <span className="text-[12.5px] font-medium text-[#57534E]">
                          Cosmetic noise (muted)
                        </span>
                      </div>
                      <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-2 py-0.5 font-mono text-[10.5px] text-[#57534E] tabular-nums">
                        {noiseCards.length} quiet
                      </span>
                    </div>

                    <div className="space-y-2 min-h-[228px] rounded-[9px] border border-[#E5E2DC] bg-[#FAFAF7] p-3">
                      {noiseCards.length === 0 ? (
                        <div className="flex h-[200px] items-center justify-center text-center text-[12.5px] text-[#78716C] px-4">
                          Every sample change is marked material at {threshold}. Raise the slider to filter routine edits.
                        </div>
                      ) : (
                        noiseCards.map((item) => {
                          const justMoved = recentlyMovedIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`rounded-[7px] border p-3 transition-all duration-300 ${
                                justMoved
                                  ? "border-[#78716C] bg-[#FFFFFF] scale-[1.01]"
                                  : "border-[#EDEAE4] bg-[#F3F2EE]/75 opacity-80"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#78716C]">
                                      {item.category}
                                    </span>
                                    <span className="text-[12.5px] font-medium text-[#57534E] leading-snug">
                                      {item.title}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11.5px] text-[#78716C]">
                                    {item.detail}
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono text-[11.5px] text-[#78716C] tabular-nums">
                                  {item.score}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== CHAPTER 3: BRIEF THE TEAM ==================== */}
            {activeChapter === "brief" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-[7px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        setBriefMode("battlecard");
                      }}
                      className={`rounded-[5px] px-3 py-1.5 text-[12px] font-medium transition ${
                        briefMode === "battlecard"
                          ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                          : "text-[#57534E] hover:text-[#111110]"
                      }`}
                    >
                      Sales battlecard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoAdvance(false);
                        setBriefMode("board");
                      }}
                      className={`rounded-[5px] px-3 py-1.5 text-[12px] font-medium transition ${
                        briefMode === "board"
                          ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                          : "text-[#57534E] hover:text-[#111110]"
                      }`}
                    >
                      Board brief
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate("battlecards")}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#C2410C] hover:text-[#9A3412] transition"
                  >
                    <span>Open your battlecards</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {briefMode === "battlecard" ? (
                  <div key="battlecard-cards" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {BATTLECARD_PREVIEW_ITEMS.map((item, idx) => {
                      const isCopied = copiedCardId === item.id;
                      return (
                        <article
                          key={item.id}
                          className="card-reveal rounded-[9px] border border-[#E5E2DC] bg-[#FAFAF7] p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-[#111110]/35 transition"
                          style={
                            { "--reveal-delay": `${idx * 90}ms` } as React.CSSProperties
                          }
                        >
                          <div className="space-y-3">
                            <div>
                              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
                                Buyer objection
                              </div>
                              <h3 className="mt-1 font-display text-[17px] font-medium leading-snug text-[#111110]">
                                {item.objection}
                              </h3>
                            </div>

                            <div className="border-t border-[#E5E2DC] pt-3">
                              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C2410C]">
                                Evidence-backed answer
                              </div>
                              <p className="mt-1.5 text-[13px] leading-[1.58] text-[#57534E]">
                                {item.answer}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-[#EDEAE4] pt-3">
                            <span className="font-mono text-[10px] text-[#78716C] truncate">
                              {item.evidence}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyTalkTrack(item)}
                              className="inline-flex items-center gap-1 rounded-[5px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-1 font-mono text-[10px] text-[#57534E] hover:border-[#111110] hover:text-[#111110] transition shrink-0"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-[#166534]" />
                                  <span className="text-[#166534]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    key="board-preview"
                    className="card-reveal rounded-[9px] border border-[#E5E2DC] bg-[#FAFAF7] p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E2DC] pb-4">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C2410C]">
                          Sample weekly executive note
                        </div>
                        <h3 className="mt-1 font-display text-[22px] font-medium text-[#111110]">
                          Counter-position on mid-market packaging, hold list pricing
                        </h3>
                      </div>
                      <span className="rounded-[5px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#166534]">
                        Grounded in 2 verified diffs
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
                      <div className="rounded-[7px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                          What changed
                        </div>
                        <p className="text-[#111110] leading-relaxed">
                          Northstar raised Team pricing 40.8% and moved SAML SSO into a 25-seat Enterprise minimum.
                        </p>
                      </div>
                      <div className="rounded-[7px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                          30-day response
                        </div>
                        <p className="text-[#111110] leading-relaxed">
                          Keep SSO included on Team plans, publish a clean seat-cost calculator, and arm reps with the updated comparison card.
                        </p>
                      </div>
                      <div className="rounded-[7px] border border-[#E5E2DC] bg-[#FFFFFF] p-4 space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                          What to watch next
                        </div>
                        <p className="text-[#111110] leading-relaxed">
                          Track whether enterprise AE hiring translates into deeper healthcare compliance claims next month.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Zero-Anxiety "Start in One Click" Path Strip */}
      <section aria-label="Start in one click" className="space-y-5 editorial-rise editorial-rise-delay-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[24px] sm:text-[26px] font-medium text-[#111110]">
              Start in one click
            </h2>
            <p className="mt-1 text-[14px] text-[#57534E]">
              Pick the piece you have handy today. Your workspace builds cleanly from there.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#57534E] hover:text-[#111110] transition"
          >
            <Search className="h-3.5 w-3.5 text-[#78716C]" />
            <span>Search any view with ⌘K</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Action 1: Add a competitor URL */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigate("competitors")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate("competitors");
              }
            }}
            className="spring-lift group cursor-pointer rounded-[10px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#111110]/40 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/30"
          >
            <div className="space-y-3">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#E5E2DC] bg-[#FAFAF7] text-[#C2410C] group-hover:bg-[#FFF7ED] group-hover:border-[#FED7AA] transition">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[15.5px] font-medium text-[#111110]">
                  Add a competitor URL
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#57534E]">
                  Drop in a pricing page, changelog, or careers link to record a baseline snapshot right away.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#EDEAE4] text-[12.5px] font-medium text-[#111110]">
              <span>Open Competitors</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#C2410C] transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </div>

          {/* Action 2: Paste field notes or CSV */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigate("ingest")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate("ingest");
              }
            }}
            className="spring-lift group cursor-pointer rounded-[10px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#111110]/40 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/30"
          >
            <div className="space-y-3">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#E5E2DC] bg-[#FAFAF7] text-[#C2410C] group-hover:bg-[#FFF7ED] group-hover:border-[#FED7AA] transition">
                <FileInput className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[15.5px] font-medium text-[#111110]">
                  Paste field notes or CSV
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#57534E]">
                  Bring sales call notes, release copy, or a win-loss CSV export without formatting it first.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDEAE4] text-[12.5px] font-medium text-[#111110]">
              <div className="flex items-center gap-2">
                <span>Open Ingest</span>
                <span className="text-[#E5E2DC]">·</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate("strategy-ops");
                  }}
                  className="text-[#57534E] hover:text-[#C2410C] transition"
                >
                  Win-Loss
                </button>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-[#C2410C] transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </div>

          {/* Action 3: Run a live strategy debate */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigate("war-room")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate("war-room");
              }
            }}
            className="spring-lift group cursor-pointer rounded-[10px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#111110]/40 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/30"
          >
            <div className="space-y-3">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#E5E2DC] bg-[#FAFAF7] text-[#C2410C] group-hover:bg-[#FFF7ED] group-hover:border-[#FED7AA] transition">
                <Swords className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[15.5px] font-medium text-[#111110]">
                  Run a live strategy debate
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#57534E]">
                  Weigh an offensive move against a defensive hold using your real runway and team priority.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#EDEAE4] text-[12.5px] font-medium text-[#111110]">
              <span>Open War Room</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#C2410C] transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
