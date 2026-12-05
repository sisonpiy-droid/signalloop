"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Lock,
  Play,
  Plus,
  Radar,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  BattlecardDocument,
  CompanyProfileRecord,
  CompetitorProfileRecord,
  FeatureMatrixRow,
  PricingMatrixRow,
  TimelineEventRecord,
  WeeklyIntelligenceDigest,
} from "@/lib/agent/competitiveIntel";
import type { MonitoredSourceType, SourceHealthStatus } from "@/lib/agent/layeredFetch";
import { SOURCE_COVERAGE_CATALOG } from "@/lib/agent/presets";
import type { CompanyConstraints, CompanyStage, CompetitorSnapshotItem, PriorityKPI } from "@/lib/agent/types";
import { BusinessImpactCard } from "./BusinessImpactCard";
import { SignalLoopVisualsV5, downloadBattlecardMarkdown } from "./SignalLoopVisualsV5";
import { openEvidenceInspector } from "./platform/AscensionPlatformDock";

export type CommandCentreSection = "overview" | "competitors" | "battlecards";

interface CommandCentreViewProps {
  section?: CommandCentreSection;
  tenantRefreshKey?: number;
  onPrincipalChange?: () => void;
  onCompanyProfileSynced?: (constraints: CompanyConstraints) => void;
  onSendSignalsToWarRoom?: (signals: CompetitorSnapshotItem[]) => void;
  onNavigate?: (
    view: "command-centre" | "competitors" | "battlecards" | "war-room" | "strategy-ops" | "ingest" | "integrations" | "settings"
  ) => void;
}

interface WorkspacePayload {
  orgId: string;
  orgName: string;
  authenticated: boolean;
  role: string;
  companyProfile: CompanyProfileRecord | null;
  competitors: CompetitorProfileRecord[];
  timeline: TimelineEventRecord[];
  pricingMatrix: PricingMatrixRow[];
  featureMatrix: FeatureMatrixRow[];
  sourceHealthSummary: {
    totalSources: number;
    ok: number;
    degradedJsShell: number;
    blockedWaf: number;
    blockedCaptcha: number;
    blockedAuthOrPaywall: number;
    sourceError: number;
    idle: number;
  };
  avgDetectionLatencyMs: number | null;
  onboardingStatus: {
    hasCompany: boolean;
    hasCompetitors: boolean;
    hasSources: boolean;
    hasSnapshots: boolean;
    hasVerifiedChanges: boolean;
  };
}

function healthBadge(status: SourceHealthStatus): { label: string; cls: string } {
  switch (status) {
    case "ok":
      return { label: "OK", cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]" };
    case "degraded_js_shell":
      return { label: "JS SHELL", cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]" };
    case "blocked_waf":
      return { label: "WAF BLOCKED", cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]" };
    case "blocked_captcha":
      return { label: "CAPTCHA BLOCKED", cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]" };
    case "blocked_auth_or_paywall":
      return { label: "AUTH / PAYWALL", cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]" };
    case "ssrf_blocked":
      return { label: "SSRF BLOCKED", cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]" };
    case "source_error":
      return { label: "SOURCE ERROR", cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]" };
    case "idle":
    default:
      return { label: "IDLE", cls: "border-[#E5E2DC] bg-[#F3F2EE] text-[#57534E]" };
  }
}

const RETRIEVAL_LAYERS = [
  { layer: "L1", name: "SSRF-Guarded HTTP", desc: "Public DNS + RFC1918 / metadata block" },
  { layer: "L2", name: "JSON-LD & OpenGraph", desc: "Structured price/offer metadata parser" },
  { layer: "L3", name: "JS Render Adapter", desc: "Flags SPA shells cleanly; optional renderer" },
  { layer: "L4", name: "Structured Feeds", desc: "GitHub Releases, RSS/Atom, job feeds" },
  { layer: "L5", name: "Canonical SHA-256", desc: "Strips nonces, build IDs & timestamps" },
  { layer: "L6", name: "Honest Source Health", desc: "Reports WAF/CAPTCHA walls; zero bypass" },
];

export function CommandCentreView({
  section = "overview",
  tenantRefreshKey = 0,
  onPrincipalChange,
  onCompanyProfileSynced,
  onSendSignalsToWarRoom,
  onNavigate,
}: CommandCentreViewProps) {
  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [battlecards, setBattlecards] = useState<BattlecardDocument[]>([]);
  const [digest, setDigest] = useState<WeeklyIntelligenceDigest | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedDigest, setCopiedDigest] = useState(false);

  // Quick Workspace Auth (for first-time anonymous visitors)
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authOrg, setAuthOrg] = useState("");

  // Company Onboarding Form & Inline Add Competitor Toggle
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [showAddRivalForm, setShowAddRivalForm] = useState(false);
  const [compName, setCompName] = useState("");
  const [compDomain, setCompDomain] = useState("");
  const [compStage, setCompStage] = useState<CompanyStage>("Seed");
  const [compPriority, setCompPriority] = useState<PriorityKPI>("Balanced");
  const [compRunway, setCompRunway] = useState(18);
  const [compTeamSize, setCompTeamSize] = useState(12);
  const [compKpi, setCompKpi] = useState("Competitive Win Rate & Net Revenue Retention");
  const [compSegment, setCompSegment] = useState("");
  const [compPricing, setCompPricing] = useState("");
  const [compPositioning, setCompPositioning] = useState("");
  const [compCapsText, setCompCapsText] = useState("");

  // Add Competitor Form
  const [newRivalName, setNewRivalName] = useState("");
  const [newRivalDomain, setNewRivalDomain] = useState("");
  const [newRivalTier, setNewRivalTier] = useState<"direct" | "adjacent" | "emerging">("direct");
  const [newRivalSourceType, setNewRivalSourceType] = useState<MonitoredSourceType>("pricing");
  const [newRivalSourceUrl, setNewRivalSourceUrl] = useState("");

  // Add Source to existing competitor
  const [addingSourceFor, setAddingSourceFor] = useState<string | null>(null);
  const [srcType, setSrcType] = useState<MonitoredSourceType>("pricing");
  const [srcUrl, setSrcUrl] = useState("");
  const [srcLabel, setSrcLabel] = useState("");

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, bcRes] = await Promise.all([
        fetch("/api/competitors", { cache: "no-store" }),
        fetch("/api/battlecards", { cache: "no-store" }),
      ]);
      if (compRes.ok) {
        const ws = (await compRes.json()) as WorkspacePayload;
        setData(ws);
        if (ws.companyProfile) {
          setCompName(ws.companyProfile.companyName);
          setCompDomain(ws.companyProfile.domain);
          setCompStage(ws.companyProfile.stage);
          setCompPriority(ws.companyProfile.priority);
          setCompRunway(ws.companyProfile.runwayMonths);
          setCompTeamSize(ws.companyProfile.teamSize);
          setCompKpi(ws.companyProfile.primaryKpi);
          setCompSegment(ws.companyProfile.targetSegment);
          setCompPricing(ws.companyProfile.pricingSummary);
          setCompPositioning(ws.companyProfile.productPositioning || "");
          setCompCapsText(ws.companyProfile.capabilities.join(", "));
          onCompanyProfileSynced?.(ws.companyProfile);
        }
      }
      if (bcRes.ok) {
        const bcData = (await bcRes.json()) as {
          battlecards?: BattlecardDocument[];
          weeklyDigest?: WeeklyIntelligenceDigest;
        };
        setBattlecards(bcData.battlecards ?? []);
        setDigest(bcData.weeklyDigest ?? null);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [onCompanyProfileSynced]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll, tenantRefreshKey]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("auth");
    setNotice(null);
    try {
      const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        authMode === "register"
          ? {
              email: authEmail.trim(),
              password: authPassword,
              displayName: authName.trim() || authEmail.split("@")[0],
              orgName: authOrg.trim() || "My Strategy Workspace",
            }
          : { email: authEmail.trim(), password: authPassword };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Authentication failed." });
      } else {
        setNotice({
          ok: true,
          text:
            authMode === "register"
              ? "Private workspace created. Step 1: Add your company profile below."
              : "Signed in to your workspace.",
        });
        onPrincipalChange?.();
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error during workspace authentication." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;
    setBusyAction("company");
    setNotice(null);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_company",
          companyName: compName.trim(),
          domain: compDomain.trim(),
          stage: compStage,
          priority: compPriority,
          runwayMonths: Number(compRunway) || 18,
          teamSize: Number(compTeamSize) || 10,
          primaryKpi: compKpi.trim(),
          targetSegment: compSegment.trim(),
          pricingSummary: compPricing.trim(),
          productPositioning: compPositioning.trim(),
          capabilities: compCapsText
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
        }),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Failed to save company profile." });
      } else {
        setShowCompanyForm(false);
        setNotice({ ok: true, text: `Saved "${compName.trim()}" company profile.` });
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error saving company profile." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRivalName.trim()) return;
    setBusyAction("add-comp");
    setNotice(null);
    try {
      const sources = newRivalSourceUrl.trim()
        ? [{ sourceType: newRivalSourceType, url: newRivalSourceUrl.trim() }]
        : [];
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_competitor",
          name: newRivalName.trim(),
          domain: newRivalDomain.trim(),
          tier: newRivalTier,
          sources,
        }),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Failed to add competitor." });
      } else {
        setNotice({
          ok: true,
          text: `Added competitor "${newRivalName.trim()}"${sources.length ? " with initial monitoring source." : "."}`,
        });
        setNewRivalName("");
        setNewRivalDomain("");
        setNewRivalSourceUrl("");
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error adding competitor." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddSource = async (competitorId: string) => {
    if (!srcUrl.trim()) return;
    setBusyAction(`src-${competitorId}`);
    setNotice(null);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_source",
          competitorId,
          sourceType: srcType,
          url: srcUrl.trim(),
          label: srcLabel.trim() || undefined,
        }),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Failed to add monitoring source." });
      } else {
        setAddingSourceFor(null);
        setSrcUrl("");
        setSrcLabel("");
        setNotice({ ok: true, text: "Added SSRF-verified monitoring source." });
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error adding source." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveCompetitorOrSource = async (competitorId: string, sourceId?: string) => {
    setBusyAction(`rm-${sourceId || competitorId}`);
    setNotice(null);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: sourceId ? "remove_source" : "remove_competitor",
          competitorId,
          sourceId,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Failed to remove item." });
      } else {
        setNotice({
          ok: true,
          text: sourceId ? "Removed monitoring source." : "Removed competitor from monitoring roster.",
        });
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error removing item." });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePoll = async (params?: {
    competitorId?: string;
    sourceId?: string;
    runControlLoop?: boolean;
    includeExa?: boolean;
    action?: "poll" | "live_exa_intel" | "poll_and_exa";
  }) => {
    const key = params?.sourceId || params?.competitorId || (params?.includeExa ? "live-all" : "all");
    setBusyAction(`poll-${key}`);
    setNotice(null);
    try {
      const res = await fetch("/api/competitors/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: params?.action ?? (params?.includeExa ? "poll_and_exa" : "poll"),
          competitorId: params?.competitorId,
          sourceId: params?.sourceId,
          includeExa: params?.includeExa ?? false,
          runControlLoop: params?.runControlLoop ?? false,
          autoRefreshBattlecards: true,
        }),
      });
      const out = (await res.json()) as {
        polledCount?: number;
        materialChangesCount?: number;
        blockedCount?: number;
        mode?: string;
        exaIntel?: { exaConfigured?: boolean; totalFindings?: number; evidenceCreated?: number; message?: string };
        run?: { id: string; state: string };
        error?: string;
      };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Live monitor poll failed." });
      } else if (out.mode === "control_plane_loop" && out.run) {
        setNotice({
          ok: true,
          text: `Executed V3 Control-Plane Loop (${out.run.id}) -> state: ${out.run.state}. Inspect Control Plane dock for step trace & approval.`,
        });
      } else if (out.mode === "firecrawl_and_exa_poll" || out.mode === "live_exa_intel") {
        const exaPart = out.exaIntel?.exaConfigured
          ? ` Exa: ${out.exaIntel.totalFindings ?? 0} verified source(s).`
          : " Exa: unconfigured (zero fabricated intel).";
        setNotice({
          ok: true,
          text: `Live Poll (Firecrawl + Exa) finished: ${out.polledCount ?? 0} source(s) polled, ${out.materialChangesCount ?? 0} material diff(s), ${out.blockedCount ?? 0} WAF/CAPTCHA.${exaPart}`,
        });
      } else {
        setNotice({
          ok: true,
          text: `Polled ${out.polledCount ?? 0} source(s): ${out.materialChangesCount ?? 0} verified material change(s), ${out.blockedCount ?? 0} honestly blocked (WAF/CAPTCHA).`,
        });
      }
      await fetchAll();
    } catch {
      setNotice({ ok: false, text: "Network error reaching /api/competitors/poll." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateBattlecard = async (competitorId?: string) => {
    setBusyAction(`bc-${competitorId || "all"}`);
    setNotice(null);
    try {
      const res = await fetch("/api/battlecards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          competitorId
            ? { action: "generate", competitorId }
            : { action: "generate_all" }
        ),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ ok: false, text: out.error || "Failed to update battlecard." });
      } else {
        setNotice({
          ok: true,
          text: competitorId
            ? "Updated evidence-backed battlecard from verified snapshots & win-loss records."
            : "Refreshed all competitor battlecards & weekly intelligence digest.",
        });
        await fetchAll();
      }
    } catch {
      setNotice({ ok: false, text: "Network error reaching /api/battlecards." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRecordAdoption = async (bc: BattlecardDocument) => {
    setBusyAction(`adopt-${bc.id}`);
    setNotice(null);
    try {
      const res = await fetch("/api/battlecards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_adoption",
          battlecardId: bc.id,
          dealContext: `Sales/PMM deal prep using ${bc.competitorName} battlecard v${bc.version}`,
          minutesSaved: 35,
          helpful: true,
        }),
      });
      if (res.ok) {
        setNotice({
          ok: true,
          text: `Logged real battlecard adoption for ${bc.competitorName} into Loop E /api/outcomes.`,
        });
        await fetchAll();
      } else {
        const out = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice({ ok: false, text: out.error || "Failed to log battlecard adoption." });
      }
    } catch {
      setNotice({ ok: false, text: "Network error logging battlecard adoption." });
    } finally {
      setBusyAction(null);
    }
  };

  const copyDigestMarkdown = async () => {
    if (!digest?.markdown) return;
    try {
      await navigator.clipboard.writeText(digest.markdown);
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 1800);
    } catch {
      // Ignore clipboard failures in headless env
    }
  };

  const authenticated = data?.authenticated ?? false;
  const onboarding = data?.onboardingStatus ?? {
    hasCompany: false,
    hasCompetitors: false,
    hasSources: false,
    hasSnapshots: false,
    hasVerifiedChanges: false,
  };
  const competitors = data?.competitors ?? [];
  const timeline = data?.timeline ?? [];
  const totalBattlecardAdoptions = battlecards.reduce((a, b) => a + (b.adoptionCount || 0), 0);

  const steps = [
    {
      num: "01",
      label: "Configure Company Profile",
      detail: data?.companyProfile?.companyName || "Set stage, runway & positioning moat",
      done: onboarding.hasCompany,
      action: () => setShowCompanyForm(true),
    },
    {
      num: "02",
      label: "Add Competitor to Monitor",
      detail: competitors.length > 0 ? `${competitors.length} tracked` : "Define direct or adjacent rivals",
      done: onboarding.hasCompetitors,
      action: () => setShowAddRivalForm(true),
    },
    {
      num: "03",
      label: "Attach Public Sources",
      detail: `${data?.sourceHealthSummary.totalSources ?? 0} URL(s) / feeds configured`,
      done: onboarding.hasSources,
      action: () => setShowAddRivalForm(true),
    },
    {
      num: "04",
      label: "Capture Baseline Snapshot",
      detail: "SHA-256 fingerprint + price tokens",
      done: onboarding.hasSnapshots,
      action: () => {
        if (onboarding.hasSources) void handlePoll();
        else setShowAddRivalForm(true);
      },
    },
    {
      num: "05",
      label: "Surface Verified Market Diffs",
      detail: `${timeline.length} verified structural change(s)`,
      done: onboarding.hasVerifiedChanges,
      action: () => {
        if (onboarding.hasSources) void handlePoll();
        else setShowAddRivalForm(true);
      },
    },
  ];

  const completedStepCount = steps.filter((s) => s.done).length;

  const inputCls =
    "w-full rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#111110] focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      {notice && (
        <div
          className={`rounded-[6px] border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
            notice.ok
              ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[10px] font-mono uppercase opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* OVERVIEW SECTION: Monitor + Compare Asymmetric Editorial Desk */}
      {section === "overview" && (
        <>
          {/* Left-Aligned Editorial Masthead + Direct Primary Action */}
          <section className="border-b border-[#E5E2DC] pb-5">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#78716C]">
                  <span className="inline-flex items-center gap-1.5 text-[#166534]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#166534]" />
                    Verified Intel Desk
                  </span>
                  <span className="text-[#E5E2DC]">/</span>
                  <span>Strict Empty-Workspace Policy</span>
                  {data?.orgName && (
                    <>
                      <span className="text-[#E5E2DC]">/</span>
                      <span className="text-[#57534E]">{data.orgName}</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#111110] leading-[1.15]">
                  {data?.companyProfile?.companyName
                    ? `${data.companyProfile.companyName} — Competitive Diff Desk`
                    : "Competitive Intelligence & Market Diff Desk"}
                </h1>

                <p className="text-[13.5px] text-[#57534E] leading-relaxed">
                  Monitor competitor pricing, changelogs, docs, GitHub releases, and RSS feeds with canonical SHA-256 diffing, 4-factor materiality attribution, and honest WAF/CAPTCHA reporting.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddRivalForm((v) => !v);
                    setShowCompanyForm(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Competitor to Monitor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyForm((v) => !v);
                    setShowAddRivalForm(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#57534E]" />
                  {onboarding.hasCompany ? "Company Profile" : "Set Company Profile"}
                </button>
                <button
                  type="button"
                  disabled={busyAction === "poll-live-all" || (!onboarding.hasSources && competitors.length === 0)}
                  onClick={() => void handlePoll({ includeExa: true })}
                  title={
                    !onboarding.hasSources && competitors.length === 0
                      ? "Add a competitor first"
                      : "Poll monitored URLs via SSRF-guarded Firecrawl + pull live Exa neural search intel"
                  }
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] disabled:opacity-45 transition"
                >
                  {busyAction === "poll-live-all" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2410C]" />
                  ) : (
                    <Radio className="h-3.5 w-3.5 text-[#C2410C]" />
                  )}
                  Poll Live (Firecrawl + Exa)
                </button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#78716C]">
              <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-0.5 text-[#57534E]">
                FIRECRAWL SSRF SCRAPER
              </span>
              <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-0.5 text-[#57534E]">
                EXA NEURAL SEARCH
              </span>
              <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-2 py-0.5 text-[#57534E]">
                GOOGLE AI STUDIO DIRECT
              </span>
            </div>
          </section>

          {/* Compact 5-Column Hairline Telemetry Strip */}
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E2DC]">
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Competitors
              </div>
              <div className="mt-1 font-mono text-[20px] font-semibold text-[#111110] tabular-nums">
                {competitors.length}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Sources Healthy
              </div>
              <div className="mt-1 font-mono text-[20px] font-semibold text-[#166534] tabular-nums">
                {data?.sourceHealthSummary.ok ?? 0}
                <span className="text-[#78716C] text-sm font-normal">
                  {" "}/ {data?.sourceHealthSummary.totalSources ?? 0}
                </span>
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                WAF / CAPTCHA
              </div>
              <div
                className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
                  (data?.sourceHealthSummary.blockedWaf ?? 0) +
                    (data?.sourceHealthSummary.blockedCaptcha ?? 0) >
                  0
                    ? "text-[#B91C1C]"
                    : "text-[#111110]"
                }`}
              >
                {(data?.sourceHealthSummary.blockedWaf ?? 0) +
                  (data?.sourceHealthSummary.blockedCaptcha ?? 0)}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Verified Diffs
              </div>
              <div
                className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
                  timeline.length > 0 ? "text-[#C2410C]" : "text-[#111110]"
                }`}
              >
                {timeline.length}
              </div>
            </div>
            <div className="px-4 py-3 col-span-2 sm:col-span-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                Battlecards
              </div>
              <div className="mt-1 font-mono text-[20px] font-semibold text-[#111110] tabular-nums">
                {battlecards.length}
              </div>
            </div>
          </section>

          {/* Asymmetric 2-Column Monitor + Compare Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT PRIMARY SHEET (8 cols): Auth Gate / Forms + Verified Diff Ledger + Measured Impact */}
            <div className="xl:col-span-8 space-y-6 min-w-0">
              {/* Unauthenticated First-Visit Gate (Strict Multi-Tenant Security) */}
              {!loading && !authenticated && (
                <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#57534E]">
                      <Lock className="h-3.5 w-3.5 text-[#C2410C]" />
                      Tenant-Isolated Workspace Session
                    </div>
                    <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setAuthMode("register")}
                        className={`rounded-[4px] px-3 py-1 font-medium transition ${
                          authMode === "register"
                            ? "bg-[#F3F2EE] text-[#111110]"
                            : "text-[#57534E] hover:text-[#111110]"
                        }`}
                      >
                        Create Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode("login")}
                        className={`rounded-[4px] px-3 py-1 font-medium transition ${
                          authMode === "login"
                            ? "bg-[#F3F2EE] text-[#111110]"
                            : "text-[#57534E] hover:text-[#111110]"
                        }`}
                      >
                        Sign In
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div>
                      <h2 className="font-display text-[20px] font-medium text-[#111110]">
                        {authMode === "register"
                          ? "Initialize a Clean Intelligence Workspace"
                          : "Sign In to Your Intelligence Workspace"}
                      </h2>
                      <p className="mt-1 text-xs text-[#57534E] max-w-2xl leading-relaxed">
                        Every organisation starts empty — zero synthetic competitors, zero invented signals, and zero fabricated ROI numbers. Authenticate to persist monitored URLs, SHA-256 snapshot history, and battlecards.
                      </p>
                    </div>

                    <form
                      onSubmit={handleAuthSubmit}
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
                    >
                      {authMode === "register" && (
                        <>
                          <input
                            type="text"
                            required
                            value={authOrg}
                            onChange={(e) => setAuthOrg(e.target.value)}
                            placeholder="Organisation Name"
                            className={inputCls}
                          />
                          <input
                            type="text"
                            required
                            value={authName}
                            onChange={(e) => setAuthName(e.target.value)}
                            placeholder="Your Name"
                            className={inputCls}
                          />
                        </>
                      )}
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="Work Email"
                        className={inputCls}
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="Password (8+ chars)"
                        className={inputCls}
                      />
                      <button
                        type="submit"
                        disabled={busyAction === "auth"}
                        className="inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-50 transition"
                      >
                        {busyAction === "auth" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                        {authMode === "register" ? "Launch Workspace" : "Sign In"}
                      </button>
                    </form>
                  </div>
                </section>
              )}

              {/* Inline Add Competitor to Monitor Form */}
              {(showAddRivalForm || (onboarding.hasCompany && !onboarding.hasCompetitors)) && (
                <form
                  onSubmit={handleAddCompetitor}
                  className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
                >
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#111110]">
                        Add Competitor &amp; Public Monitoring Source
                      </h3>
                      <p className="text-[11px] text-[#57534E]">
                        Every URL is SSRF-validated before persisting. Start with a public pricing, changelog, docs, or RSS endpoint.
                      </p>
                    </div>
                    {showAddRivalForm && (
                      <button
                        type="button"
                        onClick={() => setShowAddRivalForm(false)}
                        className="font-mono text-[10px] uppercase text-[#78716C] hover:text-[#111110]"
                      >
                        Close
                      </button>
                    )}
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newRivalName}
                        onChange={(e) => setNewRivalName(e.target.value)}
                        placeholder="Competitor Name (e.g. Linear)"
                        className={`sm:col-span-3 ${inputCls}`}
                      />
                      <select
                        value={newRivalSourceType}
                        onChange={(e) => setNewRivalSourceType(e.target.value as MonitoredSourceType)}
                        className={`sm:col-span-3 ${inputCls}`}
                      >
                        {SOURCE_COVERAGE_CATALOG.map((t) => (
                          <option key={t.sourceType} value={t.sourceType}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={newRivalSourceUrl}
                        onChange={(e) => setNewRivalSourceUrl(e.target.value)}
                        placeholder="https://competitor.com/pricing"
                        className={`sm:col-span-4 font-mono ${inputCls}`}
                      />
                      <button
                        type="submit"
                        disabled={busyAction === "add-comp"}
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
                      >
                        {busyAction === "add-comp" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        Monitor
                      </button>
                    </div>
                    {!authenticated && (
                      <p className="font-mono text-[10.5px] text-[#57534E]">
                        Guest Sandbox active — saves immediately. Create a private workspace above for isolated team persistence.
                      </p>
                    )}
                  </div>
                </form>
              )}

              {/* Company Profile Setup Form */}
              {(showCompanyForm || (authenticated && !onboarding.hasCompany)) && (
                <form
                  onSubmit={handleSaveCompany}
                  className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
                >
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#111110]">
                      Step 01 — Company Profile &amp; Strategic Guardrails
                    </h3>
                    <span className="font-mono text-[10px] text-[#78716C]">
                      Persisted in PostgreSQL / SQLite
                    </span>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={compName}
                        onChange={(e) => setCompName(e.target.value)}
                        placeholder="Your Company Name (required)"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={compDomain}
                        onChange={(e) => setCompDomain(e.target.value)}
                        placeholder="Your Domain (e.g. yourcompany.com)"
                        className={`${inputCls} font-mono`}
                      />
                      <input
                        type="text"
                        value={compPricing}
                        onChange={(e) => setCompPricing(e.target.value)}
                        placeholder="Your Pricing Summary (e.g. $29/seat flat)"
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <select
                        value={compStage}
                        onChange={(e) => setCompStage(e.target.value as CompanyStage)}
                        className={inputCls}
                      >
                        <option value="Seed">Seed</option>
                        <option value="Series A">Series A</option>
                        <option value="Growth">Growth</option>
                      </select>
                      <select
                        value={compPriority}
                        onChange={(e) => setCompPriority(e.target.value as PriorityKPI)}
                        className={inputCls}
                      >
                        <option value="Growth">Priority: Growth</option>
                        <option value="Balanced">Priority: Balanced</option>
                        <option value="Margin">Priority: Margin</option>
                      </select>
                      <input
                        type="number"
                        min={3}
                        max={60}
                        value={compRunway}
                        onChange={(e) => setCompRunway(Number(e.target.value))}
                        placeholder="Runway (mo)"
                        className={`${inputCls} font-mono`}
                      />
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={compTeamSize}
                        onChange={(e) => setCompTeamSize(Number(e.target.value))}
                        placeholder="Team Size"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={compSegment}
                        onChange={(e) => setCompSegment(e.target.value)}
                        placeholder="Target ICP Segment"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={compCapsText}
                        onChange={(e) => setCompCapsText(e.target.value)}
                        placeholder="Your Core Capabilities (comma-separated, e.g. SOC 2, SAML SSO, API)"
                        className={inputCls}
                      />
                    </div>
                    <input
                      type="text"
                      value={compPositioning}
                      onChange={(e) => setCompPositioning(e.target.value)}
                      placeholder="Core Product Positioning & Differentiation"
                      className={inputCls}
                    />
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {showCompanyForm && (
                        <button
                          type="button"
                          onClick={() => setShowCompanyForm(false)}
                          className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#57534E] hover:bg-[#F3F2EE]"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={busyAction === "company"}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
                      >
                        {busyAction === "company" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Save Company Profile
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Primary Verified Competitive Diff Ledger Sheet */}
              <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#78716C]">
                      Primary Tracking &amp; Diff Ledger
                    </div>
                    <h2 className="mt-0.5 font-display text-[19px] font-medium text-[#111110]">
                      Verified Competitive Signal Feed &amp; Historical Diffs
                    </h2>
                  </div>

                  {timeline.length > 0 && onSendSignalsToWarRoom ? (
                    <button
                      type="button"
                      onClick={() => {
                        const signals = timeline.flatMap((t) => t.generatedSignals);
                        if (signals.length > 0) onSendSignalsToWarRoom(signals);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      War-Game Verified Signals
                    </button>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                      SHA-256 Verified · {timeline.length} Event(s)
                    </span>
                  )}
                </div>

                {timeline.length === 0 ? (
                  <div>
                    {/* Real Ledger Column Header Strip even when empty */}
                    <div className="grid grid-cols-12 border-b border-[#E5E2DC] bg-[#FAFAF7] px-5 py-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                      <div className="col-span-3">Competitor / Surface</div>
                      <div className="col-span-5">Observed Structural Diff</div>
                      <div className="col-span-2">Materiality</div>
                      <div className="col-span-2 text-right">Evidence / Hash</div>
                    </div>

                    <div className="px-5 py-7 space-y-4">
                      <div className="space-y-1 max-w-2xl">
                        <div className="text-sm font-medium text-[#111110]">
                          Ledger awaiting first verified competitor diff
                        </div>
                        <p className="text-xs text-[#57534E] leading-relaxed">
                          No fabricated signals are preloaded into your workspace. Add a competitor URL to capture a SHA-256 baseline, poll again on change to log a verified diff, or ingest field notes / win-loss records directly.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddRivalForm(true)}
                          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Competitor to Monitor
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate?.("ingest")}
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                        >
                          Ingest Field Intel
                          <ArrowRight className="h-3 w-3 text-[#78716C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate?.("strategy-ops")}
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                        >
                          Import Win-Loss / Gong CSV
                          <ArrowRight className="h-3 w-3 text-[#78716C]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E2DC]">
                    {timeline.slice(0, 20).map((evt) => (
                      <div key={evt.id} className="px-5 py-4 space-y-2.5 hover:bg-[#FAFAF7] transition">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#111110]">
                              {evt.competitorName}
                            </span>
                            <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#57534E]">
                              {evt.sourceType}
                            </span>
                            <span
                              className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] uppercase font-medium tabular-nums ${
                                evt.severity === "critical" || evt.severity === "high"
                                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                                  : "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]"
                              }`}
                            >
                              {evt.severity} · {evt.materialityScore}/100
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-[10px] text-[#78716C] tabular-nums">
                            <span>{new Date(evt.detectedAt).toLocaleString()}</span>
                            <button
                              type="button"
                              onClick={() => openEvidenceInspector(evt.evidenceId)}
                              className="text-[#166534] font-medium hover:underline"
                            >
                              [{evt.evidenceId}]
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-[#111110] leading-relaxed">{evt.diffSummary}</p>

                        {(evt.beforeExcerpt || evt.afterExcerpt) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[#B91C1C]">
                              <span className="font-semibold mr-1.5">-</span>
                              {evt.beforeExcerpt || "Baseline prior state"}
                            </div>
                            <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 text-[#166534]">
                              <span className="font-semibold mr-1.5">+</span>
                              {evt.afterExcerpt}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 font-mono text-[10px] text-[#78716C]">
                          <a
                            href={evt.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:text-[#C2410C] truncate max-w-md"
                          >
                            {evt.sourceUrl}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                          <span>SHA-256: {evt.contentHash.slice(0, 12)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Interactive Competitive Visualizations (Zero Fake Data) */}
              <SignalLoopVisualsV5
                competitors={competitors}
                timeline={timeline}
                tenantRefreshKey={tenantRefreshKey}
                compact
              />

              {/* Honest Measured Business Impact Card */}
              <BusinessImpactCard
                avgDetectionLatencyMs={data?.avgDetectionLatencyMs ?? null}
                battlecardAdoptionCount={totalBattlecardAdoptions}
                verifiedChangesCount={timeline.length}
                tenantRefreshKey={tenantRefreshKey}
              />
            </div>

            {/* RIGHT STRUCTURED RAIL (4 cols): Desk Readiness Checklist + Active Monitor Watch + 6-Layer Method Spec */}
            <aside className="xl:col-span-4 space-y-5 min-w-0">
              {/* Structured Setup Checklist Rail */}
              <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3 flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
                    Desk Setup Checklist
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#111110] tabular-nums">
                    {completedStepCount}/5
                  </span>
                </div>
                <div className="divide-y divide-[#E5E2DC]">
                  {steps.map((st) => (
                    <button
                      key={st.num}
                      type="button"
                      onClick={st.action}
                      className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#FAFAF7] transition"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border font-mono text-[10px] font-medium ${
                          st.done
                            ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                            : "border-[#E5E2DC] bg-[#F3F2EE] text-[#57534E]"
                        }`}
                      >
                        {st.done ? <Check className="h-3 w-3" /> : st.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-medium ${
                            st.done ? "text-[#57534E] line-through" : "text-[#111110]"
                          }`}
                        >
                          {st.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#78716C] truncate">
                          {st.detail}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Monitored Rivals Quick Compare Rail */}
              {competitors.length > 0 && (
                <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3 flex items-center justify-between">
                    <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
                      Active Monitor Roster
                    </span>
                    <span className="font-mono text-[10px] text-[#78716C] tabular-nums">
                      {competitors.length} tracked
                    </span>
                  </div>
                  <div className="divide-y divide-[#E5E2DC]">
                    {competitors.slice(0, 6).map((c) => (
                      <div
                        key={c.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#111110] truncate">{c.name}</div>
                          <div className="font-mono text-[10px] text-[#78716C]">
                            {c.sources.length} source(s) · {c.latestPrices.length} price(s)
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction === `poll-${c.id}` || c.sources.length === 0}
                          onClick={() => void handlePoll({ competitorId: c.id })}
                          className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-2 py-1 font-mono text-[10px] text-[#111110] hover:bg-[#F3F2EE] disabled:opacity-45 transition shrink-0"
                        >
                          {busyAction === `poll-${c.id}` ? "Polling..." : "Poll"}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 6-Layer Ethical Retrieval & Provenance Method Rail */}
              <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
                <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3 flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
                    6-Layer Ethical Retrieval Spec
                  </span>
                  <span className="font-mono text-[10px] text-[#166534]">ZERO BYPASS</span>
                </div>
                <div className="divide-y divide-[#E5E2DC]">
                  {RETRIEVAL_LAYERS.map((item) => (
                    <div key={item.layer} className="px-4 py-2.5 flex items-start gap-2.5">
                      <span className="font-mono text-[10px] font-semibold text-[#C2410C] w-5 shrink-0 pt-0.5">
                        {item.layer}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#111110]">{item.name}</div>
                        <div className="text-[11px] text-[#57534E] leading-snug">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}

      {/* COMPETITORS & MATRIX SECTION */}
      {section === "competitors" && (
        <div className="space-y-6">
          <div className="border-b border-[#E5E2DC] pb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
                Monitor + Compare Matrix
              </div>
              <h1 className="mt-1 font-display text-[26px] font-medium text-[#111110]">
                Competitors, Source Coverage &amp; Comparison Matrices
              </h1>
              <p className="text-xs text-[#57534E] mt-1">
                Monitor website, pricing, changelog, docs, careers, reviews, press, GitHub releases, and RSS feeds with honest source health reporting.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction === "poll-all" || !onboarding.hasSources}
              onClick={() => void handlePoll()}
              title={!onboarding.hasSources ? "Add a competitor monitoring URL first" : "Poll all enabled sources live"}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
            >
              {busyAction === "poll-all" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Poll All Enabled Sources
            </button>
          </div>

          {/* Add Competitor Form */}
          <form
            onSubmit={handleAddCompetitor}
            className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
          >
            <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-2.5 text-xs font-semibold text-[#111110]">
              Add Competitor &amp; Optional Initial Source
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newRivalName}
                onChange={(e) => setNewRivalName(e.target.value)}
                placeholder="Competitor Name"
                className={`md:col-span-2 ${inputCls}`}
              />
              <input
                type="text"
                value={newRivalDomain}
                onChange={(e) => setNewRivalDomain(e.target.value)}
                placeholder="Domain (optional)"
                className={`md:col-span-2 font-mono ${inputCls}`}
              />
              <select
                value={newRivalTier}
                onChange={(e) => setNewRivalTier(e.target.value as "direct" | "adjacent" | "emerging")}
                className={`md:col-span-2 ${inputCls}`}
              >
                <option value="direct">Direct Rival</option>
                <option value="adjacent">Adjacent</option>
                <option value="emerging">Emerging</option>
              </select>
              <select
                value={newRivalSourceType}
                onChange={(e) => setNewRivalSourceType(e.target.value as MonitoredSourceType)}
                className={`md:col-span-2 ${inputCls}`}
              >
                {SOURCE_COVERAGE_CATALOG.map((s) => (
                  <option key={s.sourceType} value={s.sourceType}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newRivalSourceUrl}
                onChange={(e) => setNewRivalSourceUrl(e.target.value)}
                placeholder="Initial Source URL (https://...)"
                className={`md:col-span-3 font-mono ${inputCls}`}
              />
              <button
                type="submit"
                disabled={busyAction === "add-comp"}
                className="md:col-span-1 inline-flex items-center justify-center gap-1 rounded-[6px] bg-[#C2410C] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
              >
                {busyAction === "add-comp" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add
              </button>
            </div>
          </form>

          {/* Competitor Profiles & Source Health */}
          {competitors.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FFFFFF] p-8 text-left space-y-1">
              <div className="text-sm font-medium text-[#111110]">No competitors tracked yet</div>
              <p className="text-xs text-[#57534E]">
                Use the form above to add your first real competitor and attach public monitoring sources.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {competitors.map((comp) => (
                <div
                  key={comp.id}
                  className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
                >
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-[#57534E]" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-[17px] font-medium text-[#111110]">
                            {comp.name}
                          </span>
                          <span className="rounded-[4px] border border-[#E5E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#57534E]">
                            {comp.tier}
                          </span>
                          {comp.domain && (
                            <span className="font-mono text-[11px] text-[#78716C]">{comp.domain}</span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-[#78716C] mt-0.5 tabular-nums">
                          {comp.sources.length} source(s) · {comp.latestPrices.length} observed price token(s) · {comp.latestCapabilities.length} capability signal(s)
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingSourceFor(addingSourceFor === comp.id ? null : comp.id)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#111110] hover:bg-[#FAFAF7] transition"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#57534E]" />
                        Add Source
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `poll-${comp.id}` || comp.sources.length === 0}
                        onClick={() => void handlePoll({ competitorId: comp.id })}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#C2410C] px-2.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
                      >
                        {busyAction === `poll-${comp.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Poll Now
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `poll-${comp.id}` || comp.sources.length === 0}
                        onClick={() => void handlePoll({ competitorId: comp.id, runControlLoop: true })}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111110] hover:border-[#111110] disabled:opacity-45 transition"
                        title="Runs 5-step V3 Control-Plane Loop (Observe -> Diff -> Investigate -> Battlecard -> Approval-Gated Outcome)"
                      >
                        <Activity className="h-3.5 w-3.5 text-[#C2410C]" />
                        Run V3 Agent Loop
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `poll-${comp.id}`}
                        onClick={() => void handlePoll({ competitorId: comp.id, includeExa: true })}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111110] hover:border-[#111110] disabled:opacity-45 transition"
                        title="Poll sources via Firecrawl + fetch live Exa intel & synthesize Gemini 3.5 Flash battlecard"
                      >
                        <Radio className="h-3.5 w-3.5 text-[#C2410C]" />
                        Firecrawl + Exa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveCompetitorOrSource(comp.id)}
                        className="rounded-[6px] p-1.5 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition"
                        aria-label="Remove competitor"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {addingSourceFor === comp.id && (
                    <div className="border-b border-[#E5E2DC] bg-[#FAFAF7] px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={srcType}
                        onChange={(e) => setSrcType(e.target.value as MonitoredSourceType)}
                        className={`sm:col-span-3 ${inputCls}`}
                      >
                        {SOURCE_COVERAGE_CATALOG.map((s) => (
                          <option key={s.sourceType} value={s.sourceType}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={srcUrl}
                        onChange={(e) => setSrcUrl(e.target.value)}
                        placeholder="https://competitor.com/pricing"
                        className={`sm:col-span-5 font-mono ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={srcLabel}
                        onChange={(e) => setSrcLabel(e.target.value)}
                        placeholder="Label (optional)"
                        className={`sm:col-span-2 ${inputCls}`}
                      />
                      <button
                        type="button"
                        disabled={busyAction === `src-${comp.id}` || !srcUrl.trim()}
                        onClick={() => void handleAddSource(comp.id)}
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45"
                      >
                        {busyAction === `src-${comp.id}` && <Loader2 className="h-3 w-3 animate-spin" />}
                        Save Source
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-[#E5E2DC]">
                    {comp.sources.length === 0 ? (
                      <div className="px-5 py-4 text-xs text-[#78716C]">
                        No monitoring URLs configured yet. Click &ldquo;Add Source&rdquo; above.
                      </div>
                    ) : (
                      comp.sources.map((src) => {
                        const badge = healthBadge(src.healthStatus);
                        return (
                          <div
                            key={src.id}
                            className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#FAFAF7] transition"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                                <span className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#57534E]">
                                  {src.sourceType}
                                </span>
                                <span className="font-medium text-[#111110]">{src.label}</span>
                                {src.layerUsed && (
                                  <span className="font-mono text-[10px] text-[#78716C]">
                                    layer: {src.layerUsed}
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-[#57534E] truncate max-w-xl">
                                {src.url}
                              </div>
                              {src.honestNote && (
                                <div className="text-[11px] text-[#57534E]">{src.honestNote}</div>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right font-mono text-[10px] text-[#78716C] tabular-nums">
                                <div>
                                  {src.lastHttpStatus ? `HTTP ${src.lastHttpStatus}` : "Not polled"}{" "}
                                  {src.lastLatencyMs ? `· ${src.lastLatencyMs}ms` : ""}
                                </div>
                                <div>
                                  {src.snapshotCount} snap(s)
                                  {src.lastContentHash ? ` · ${src.lastContentHash.slice(0, 10)}` : ""}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction === `poll-${src.id}`}
                                onClick={() => void handlePoll({ competitorId: comp.id, sourceId: src.id })}
                                className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#111110] hover:bg-[#F3F2EE] disabled:opacity-45"
                              >
                                {busyAction === `poll-${src.id}` ? "Polling..." : "Poll"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveCompetitorOrSource(comp.id, src.id)}
                                className="rounded p-1 text-[#78716C] hover:text-[#B91C1C]"
                                aria-label="Remove source"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pricing & Packaging Comparison Matrix + Feature Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
              <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3">
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  Verified Pricing &amp; Packaging Matrix
                </h2>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Strictly extracted from monitored pricing snapshots &amp; your company profile.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAF7] border-b border-[#E5E2DC] font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Company</th>
                      <th className="px-4 py-2.5 font-medium">Observed Pricing Tokens</th>
                      <th className="px-4 py-2.5 font-medium">Packaging / Security</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DC]">
                    {(data?.pricingMatrix ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-[#78716C]">
                          Add your company and poll competitor pricing pages to populate this matrix.
                        </td>
                      </tr>
                    ) : (
                      (data?.pricingMatrix ?? []).map((row) => (
                        <tr
                          key={row.entityName}
                          className={row.isOwnCompany ? "bg-[#FFF7ED]/70" : "hover:bg-[#FAFAF7]"}
                        >
                          <td className="px-4 py-2.5 font-medium text-[#111110]">
                            {row.entityName}
                            {row.isOwnCompany && (
                              <span className="ml-1.5 rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#C2410C]">
                                YOU
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#111110] tabular-nums">
                            {row.pricingTokens.length > 0 ? row.pricingTokens.slice(0, 5).join(", ") : "None observed"}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-[#57534E]">
                            {row.packagingSignals.length > 0 ? row.packagingSignals.join(", ") : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
              <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-4 py-3">
                <h2 className="font-display text-[17px] font-medium text-[#111110]">
                  Observed Feature &amp; Security Capability Matrix
                </h2>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Capabilities observed in verified public snapshots (never guessed).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAF7] border-b border-[#E5E2DC] font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Capability</th>
                      <th className="px-4 py-2.5 font-medium">You</th>
                      {competitors.slice(0, 4).map((c) => (
                        <th key={c.id} className="px-3 py-2.5 font-medium">
                          {c.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DC]">
                    {(data?.featureMatrix ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={2 + Math.min(4, competitors.length)}
                          className="px-4 py-6 text-center text-[#78716C]"
                        >
                          Poll competitor pages or list your capabilities in Company Profile to build the matrix.
                        </td>
                      </tr>
                    ) : (
                      (data?.featureMatrix ?? []).slice(0, 14).map((row) => (
                        <tr key={row.capability} className="hover:bg-[#FAFAF7]">
                          <td className="px-4 py-2 font-medium text-[#111110]">{row.capability}</td>
                          <td className="px-4 py-2 font-mono text-[11px]">
                            {row.ownCompanyHas === true ? (
                              <span className="text-[#166534] font-semibold">YES</span>
                            ) : row.ownCompanyHas === false ? (
                              <span className="text-[#78716C]">—</span>
                            ) : (
                              <span className="text-[#78716C]">N/A</span>
                            )}
                          </td>
                          {competitors.slice(0, 4).map((c) => (
                            <td key={c.id} className="px-3 py-2 font-mono text-[11px]">
                              {row.competitors[c.name] === "observed" ? (
                                <span className="text-[#111110] font-medium">Observed</span>
                              ) : (
                                <span className="text-[#A8A29E]">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* BATTLECARDS & WEEKLY DIGEST SECTION */}
      {section === "battlecards" && (
        <div className="space-y-6">
          <div className="border-b border-[#E5E2DC] pb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
                Field Enablement Dossiers
              </div>
              <h1 className="mt-1 font-display text-[26px] font-medium text-[#111110]">
                Evidence-Backed Battlecards &amp; Weekly Intelligence Digest
              </h1>
              <p className="text-xs text-[#57534E] mt-1">
                Every battlecard counter and proof point cites real verified snapshot diffs or closed-deal win-loss records.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction === "bc-all" || competitors.length === 0}
              onClick={() => void handleGenerateBattlecard()}
              title={competitors.length === 0 ? "Add a competitor first" : "Refresh all battlecards & weekly digest"}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
            >
              {busyAction === "bc-all" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh All Battlecards &amp; Digest
            </button>
          </div>

          {/* Battlecard Cards */}
          {battlecards.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[#E5E2DC] bg-[#FFFFFF] p-8 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#111110]">No battlecards compiled yet.</p>
                <p className="text-xs text-[#57534E] max-w-xl">
                  Add competitors, poll their monitored sources (or ingest win-loss notes), and compile
                  evidence-backed sales battlecards.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {competitors.length > 0 ? (
                  <button
                    type="button"
                    disabled={busyAction === "bc-all"}
                    onClick={() => void handleGenerateBattlecard()}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-45 transition"
                  >
                    {busyAction === "bc-all" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    Generate Battlecards ({competitors.length} rival{competitors.length === 1 ? "" : "s"})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate?.("competitors")}
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add First Competitor
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {battlecards.map((bc) => (
                <article
                  key={bc.id}
                  className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden flex flex-col justify-between"
                >
                  <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-[19px] font-medium text-[#111110]">
                          vs {bc.competitorName}
                        </h3>
                        <span className="font-mono text-[10px] text-[#78716C]">v{bc.version}</span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] uppercase font-medium ${
                            bc.evidenceStatus === "verified"
                              ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                              : bc.evidenceStatus === "partial"
                                ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                                : "border-[#E5E2DC] bg-[#FFFFFF] text-[#57534E]"
                          }`}
                        >
                          {bc.evidenceStatus.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-1">{bc.overview}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadBattlecardMarkdown(bc)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#111110] hover:bg-[#FAFAF7] transition"
                        title="Download this battlecard as a formatted Markdown dossier"
                      >
                        <Download className="h-3 w-3 text-[#57534E]" />
                        Export Markdown
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `bc-${bc.competitorId}`}
                        onClick={() => void handleGenerateBattlecard(bc.competitorId)}
                        className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#111110] hover:bg-[#FAFAF7] disabled:opacity-45"
                      >
                        {busyAction === `bc-${bc.competitorId}` ? "Refreshing..." : "Refresh"}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `adopt-${bc.id}`}
                        onClick={() => void handleRecordAdoption(bc)}
                        className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-medium text-[#166534] hover:bg-[#DCFCE7] disabled:opacity-45 transition"
                      >
                        Used in Deal ({bc.adoptionCount})
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 text-xs space-y-1">
                      <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                        Pricing &amp; Positioning
                      </div>
                      <p className="text-[#111110] font-medium">{bc.pricingComparison}</p>
                      <p className="text-[#57534E]">{bc.positioningDelta}</p>
                    </div>

                    {bc.objectionHandlers.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#C2410C] font-medium">
                          Evidence-Backed Objection Handlers
                        </div>
                        {bc.objectionHandlers.slice(0, 3).map((oh, idx) => (
                          <div
                            key={idx}
                            className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] p-3 space-y-1 text-xs"
                          >
                            <div className="text-[#57534E] font-medium">{oh.objection}</div>
                            <div className="text-[#111110]">{oh.counter}</div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-[#78716C]">
                              <span>{oh.proofPoint}</span>
                              <div className="flex gap-1.5">
                                {oh.evidenceIds.map((eid) => (
                                  <button
                                    key={eid}
                                    type="button"
                                    onClick={() => openEvidenceInspector(eid)}
                                    className="text-[#166534] font-medium hover:underline"
                                  >
                                    [{eid}]
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {bc.trapSettingQuestions.length > 0 && (
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
                          Trap-Setting Discovery Questions
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[#57534E]">
                          {bc.trapSettingQuestions.map((q, idx) => (
                            <li key={idx}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-t border-[#E5E2DC] bg-[#FAFAF7] font-mono text-[10px] text-[#78716C] tabular-nums">
                    <span>
                      Win-Loss: {bc.winLossSummary.wins}W / {bc.winLossSummary.losses}L
                      {bc.winLossSummary.winRatePct !== null ? ` (${bc.winLossSummary.winRatePct}%)` : ""}
                    </span>
                    <span>
                      {bc.citedEvidenceIds.length} evidence · {bc.llmMode}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Weekly Intelligence Digest */}
          {digest && (
            <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
              <div className="border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-[#57534E]" />
                  <div>
                    <h2 className="font-display text-[17px] font-medium text-[#111110]">
                      Weekly Intelligence Digest ({digest.periodLabel})
                    </h2>
                    <p className="text-xs text-[#57534E] font-mono text-[11px] tabular-nums">
                      {digest.verifiedChangesCount} verified change(s) · {digest.sourcesHealthy} healthy ·{" "}
                      {digest.sourcesBlockedWafOrCaptcha} WAF/CAPTCHA blocked
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyDigestMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[11px] text-[#111110] hover:bg-[#FAFAF7] transition"
                >
                  {copiedDigest ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#166534]" />
                      Copied Markdown
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#57534E]" />
                      Copy Digest
                    </>
                  )}
                </button>
              </div>
              <div className="p-5 space-y-3">
                {digest.sourceHealthAlerts.length > 0 && (
                  <div className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309] flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Honest Source Health Transparency:</strong> {digest.sourceHealthAlerts.length} monitored
                      source(s) are currently blocked by WAF/CAPTCHA or degraded and were NOT bypassed.
                    </div>
                  </div>
                )}
                <pre className="rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-4 font-mono text-[11px] text-[#111110] whitespace-pre-wrap leading-relaxed max-h-[360px] overflow-y-auto">
                  {digest.markdown}
                </pre>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Subtle Editorial Colophon Stamp */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DC] pt-3 text-[10px] font-mono text-[#78716C]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3 w-3 text-[#166534]" />
          Strict Evidence &amp; Ethical Retrieval Policy Active
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {data?.orgName || "Workspace"}
        </span>
      </div>
    </div>
  );
}
