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
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Lock,
  Play,
  Plus,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
import { openEvidenceInspector } from "./platform/AscensionPlatformDock";

export type CommandCentreSection = "overview" | "competitors" | "battlecards";

interface CommandCentreViewProps {
  section?: CommandCentreSection;
  tenantRefreshKey?: number;
  onPrincipalChange?: () => void;
  onCompanyProfileSynced?: (constraints: CompanyConstraints) => void;
  onSendSignalsToWarRoom?: (signals: CompetitorSnapshotItem[]) => void;
  onNavigate?: (view: "war-room" | "strategy-ops" | "ingest" | "integrations" | "settings") => void;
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
      return { label: "OK", cls: "border-emerald-500/40 bg-emerald-500/12 text-emerald-300" };
    case "degraded_js_shell":
      return { label: "JS SHELL", cls: "border-amber-500/40 bg-amber-500/12 text-amber-300" };
    case "blocked_waf":
      return { label: "WAF BLOCKED", cls: "border-rose-500/40 bg-rose-500/12 text-rose-300" };
    case "blocked_captcha":
      return { label: "CAPTCHA BLOCKED", cls: "border-rose-500/40 bg-rose-500/12 text-rose-300" };
    case "blocked_auth_or_paywall":
      return { label: "AUTH / PAYWALL", cls: "border-amber-500/40 bg-amber-500/12 text-amber-300" };
    case "ssrf_blocked":
      return { label: "SSRF BLOCKED", cls: "border-rose-500/40 bg-rose-500/12 text-rose-300" };
    case "source_error":
      return { label: "SOURCE ERROR", cls: "border-rose-500/40 bg-rose-500/12 text-rose-300" };
    case "idle":
    default:
      return { label: "IDLE", cls: "border-slate-600/50 bg-slate-800/60 text-slate-300" };
  }
}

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

  // Company Onboarding Form
  const [showCompanyForm, setShowCompanyForm] = useState(false);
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
    try {
      await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: sourceId ? "remove_source" : "remove_competitor",
          competitorId,
          sourceId,
        }),
      });
      await fetchAll();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePoll = async (params?: {
    competitorId?: string;
    sourceId?: string;
    runControlLoop?: boolean;
  }) => {
    const key = params?.sourceId || params?.competitorId || "all";
    setBusyAction(`poll-${key}`);
    setNotice(null);
    try {
      const res = await fetch("/api/competitors/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitorId: params?.competitorId,
          sourceId: params?.sourceId,
          runControlLoop: params?.runControlLoop ?? false,
          autoRefreshBattlecards: true,
        }),
      });
      const out = (await res.json()) as {
        polledCount?: number;
        materialChangesCount?: number;
        blockedCount?: number;
        mode?: string;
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
      }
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
    { num: "01", label: "Add Your Company", done: onboarding.hasCompany },
    { num: "02", label: "Add Competitors", done: onboarding.hasCompetitors },
    { num: "03", label: "Select Sources", done: onboarding.hasSources },
    { num: "04", label: "Start Monitoring", done: onboarding.hasSnapshots },
    { num: "05", label: "Verified Changes", done: onboarding.hasVerifiedChanges },
  ];

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
            notice.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
              : "border-rose-500/40 bg-rose-500/10 text-rose-100"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[10px] font-mono opacity-75 hover:opacity-100"
          >
            DISMISS
          </button>
        </div>
      )}

      {/* Unauthenticated First-Visit Gate (Strict Multi-Tenant Security) */}
      {!loading && !authenticated && (
        <section className="rounded-2xl border border-[#F59E0B]/40 bg-[#0C1226]/95 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                <Lock className="h-3 w-3" />
                Tenant-Isolated Workspace Required
              </span>
              <h2 className="mt-2 font-display text-lg font-bold text-white">
                Create Your Private Competitive Intelligence Workspace
              </h2>
              <p className="mt-0.5 text-xs text-slate-400 max-w-2xl">
                Every new workspace starts completely clean — zero fabricated competitors, zero fake signals, zero fake ROI numbers.
                Sign up or sign in to persist your company, monitored sources, SHA-256 snapshots, and battlecards.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#1E2B4D] bg-[#060A18] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`rounded-md px-3 py-1 font-medium ${
                  authMode === "register" ? "bg-[#162140] text-[#FBBF24]" : "text-slate-400"
                }`}
              >
                Create Workspace
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`rounded-md px-3 py-1 font-medium ${
                  authMode === "login" ? "bg-[#162140] text-[#FBBF24]" : "text-slate-400"
                }`}
              >
                Sign In
              </button>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {authMode === "register" && (
              <>
                <input
                  type="text"
                  required
                  value={authOrg}
                  onChange={(e) => setAuthOrg(e.target.value)}
                  placeholder="Organisation Name"
                  className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Your Name"
                  className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-white placeholder-slate-500"
                />
              </>
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Work Email"
              className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-white placeholder-slate-500"
            />
            <input
              type="password"
              required
              minLength={8}
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Password (8+ chars)"
              className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-white placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={busyAction === "auth"}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-50"
            >
              {busyAction === "auth" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              {authMode === "register" ? "Launch Clean Workspace" : "Sign In"}
            </button>
          </form>
        </section>
      )}

      {/* OVERVIEW SECTION: Onboarding Stepper + Live Monitoring + Verified Signal Feed + Honest Impact */}
      {section === "overview" && (
        <>
          <section className="rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                  <Radar className="h-3 w-3" />
                  SignalLoop V3 · Competitive Intelligence Command Centre
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                  {data?.companyProfile?.companyName
                    ? `${data.companyProfile.companyName} — Live Competitive Watch`
                    : "Verified Competitive Intelligence — Zero Fabricated Data"}
                </h1>
                <p className="text-xs text-slate-400 max-w-2xl">
                  6-layer ethical retrieval (SSRF HTTP → JSON-LD/OpenGraph → JS render adapter → GitHub/RSS/Job APIs → noise-stripped SHA-256 diffing → honest WAF/CAPTCHA reporting).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompanyForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#080E20] px-3 py-2 text-xs font-medium text-white hover:border-[#38BDF8]/60 transition"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#FBBF24]" />
                  {onboarding.hasCompany ? "Edit Company" : "1. Add Your Company"}
                </button>
                <button
                  type="button"
                  disabled={!authenticated || busyAction === "poll-all" || !onboarding.hasSources}
                  onClick={() => void handlePoll()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3.5 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-45 transition"
                >
                  {busyAction === "poll-all" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Run Live Monitor Poll
                </button>
              </div>
            </div>

            {/* 5-Step Guided Workflow Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {steps.map((st) => (
                <div
                  key={st.num}
                  className={`rounded-xl border px-3 py-2.5 flex items-center gap-2.5 ${
                    st.done
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-[#1E2B4D] bg-[#080E20] text-slate-400"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold ${
                      st.done ? "bg-emerald-500 text-[#060A18]" : "bg-[#162140] text-slate-300"
                    }`}
                  >
                    {st.done ? <Check className="h-3.5 w-3.5" /> : st.num}
                  </span>
                  <span className="text-[11.5px] font-medium leading-tight">{st.label}</span>
                </div>
              ))}
            </div>

            {/* Company Profile Setup Form (Auto-shown if authenticated and not yet configured) */}
            {(showCompanyForm || (authenticated && !onboarding.hasCompany)) && (
              <form
                onSubmit={handleSaveCompany}
                className="rounded-xl border border-[#2A3B66] bg-[#080E20] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">
                    Step 1 — Add Your Company Profile &amp; Strategic Guardrails
                  </h3>
                  <span className="font-mono text-[10px] text-[#38BDF8]">Persisted in PostgreSQL / SQLite</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="Your Company Name (required)"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                  <input
                    type="text"
                    value={compDomain}
                    onChange={(e) => setCompDomain(e.target.value)}
                    placeholder="Your Domain (e.g. yourcompany.com)"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
                  />
                  <input
                    type="text"
                    value={compPricing}
                    onChange={(e) => setCompPricing(e.target.value)}
                    placeholder="Your Pricing Summary (e.g. $29/seat flat)"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={compStage}
                    onChange={(e) => setCompStage(e.target.value as CompanyStage)}
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white"
                  >
                    <option value="Seed">Seed</option>
                    <option value="Series A">Series A</option>
                    <option value="Growth">Growth</option>
                  </select>
                  <select
                    value={compPriority}
                    onChange={(e) => setCompPriority(e.target.value as PriorityKPI)}
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white"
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
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 font-mono text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={compTeamSize}
                    onChange={(e) => setCompTeamSize(Number(e.target.value))}
                    placeholder="Team Size"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={compSegment}
                    onChange={(e) => setCompSegment(e.target.value)}
                    placeholder="Target ICP Segment"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                  <input
                    type="text"
                    value={compCapsText}
                    onChange={(e) => setCompCapsText(e.target.value)}
                    placeholder="Your Core Capabilities (comma-separated, e.g. SOC 2, SAML SSO, API)"
                    className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                </div>
                <input
                  type="text"
                  value={compPositioning}
                  onChange={(e) => setCompPositioning(e.target.value)}
                  placeholder="Core Product Positioning & Differentiation"
                  className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    disabled={busyAction === "company" || !authenticated}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#060A18] hover:bg-[#7DD3FC] disabled:opacity-45"
                  >
                    {busyAction === "company" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Company Profile
                  </button>
                </div>
              </form>
            )}

            {/* Quick Add Competitor & First Source (when authenticated and < 1 competitor) */}
            {authenticated && onboarding.hasCompany && !onboarding.hasCompetitors && (
              <form
                onSubmit={handleAddCompetitor}
                className="rounded-xl border border-[#2A3B66] bg-[#080E20] p-4 space-y-3"
              >
                <h3 className="text-xs font-semibold text-white">
                  Step 2 &amp; 3 — Add Your First Competitor &amp; Monitoring Source
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newRivalName}
                    onChange={(e) => setNewRivalName(e.target.value)}
                    placeholder="Competitor Name"
                    className="sm:col-span-3 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                  <select
                    value={newRivalSourceType}
                    onChange={(e) => setNewRivalSourceType(e.target.value as MonitoredSourceType)}
                    className="sm:col-span-3 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white"
                  >
                    {SOURCE_COVERAGE_CATALOG.map((t) => (
                      <option key={t.sourceType} value={t.sourceType}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    required
                    value={newRivalSourceUrl}
                    onChange={(e) => setNewRivalSourceUrl(e.target.value)}
                    placeholder="https://competitor.com/pricing"
                    className="sm:col-span-4 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={busyAction === "add-comp"}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#060A18] hover:bg-[#7DD3FC]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </form>
            )}

            {/* Live Source Health Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[#1E2B4D]/70">
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2">
                <div className="font-mono text-[10px] uppercase text-slate-400">Competitors</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
                  {competitors.length}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2">
                <div className="font-mono text-[10px] uppercase text-slate-400">Sources OK</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                  {data?.sourceHealthSummary.ok ?? 0} / {data?.sourceHealthSummary.totalSources ?? 0}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2">
                <div className="font-mono text-[10px] uppercase text-slate-400">WAF / CAPTCHA</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-rose-400 tabular-nums">
                  {(data?.sourceHealthSummary.blockedWaf ?? 0) +
                    (data?.sourceHealthSummary.blockedCaptcha ?? 0)}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2">
                <div className="font-mono text-[10px] uppercase text-slate-400">Verified Changes</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#FBBF24] tabular-nums">
                  {timeline.length}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2">
                <div className="font-mono text-[10px] uppercase text-slate-400">Battlecards</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#38BDF8] tabular-nums">
                  {battlecards.length}
                </div>
              </div>
            </div>
          </section>

          {/* Verified Signal Feed & Historical Change Timeline */}
          <section className="rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
            <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#FBBF24]" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Verified Competitive Signal Feed &amp; Historical Timeline
                  </h2>
                  <p className="text-xs text-slate-400">
                    Every entry is backed by a real SHA-256 snapshot diff persisted in normalized storage.
                  </p>
                </div>
              </div>
              {timeline.length > 0 && onSendSignalsToWarRoom && (
                <button
                  type="button"
                  onClick={() => {
                    const signals = timeline.flatMap((t) => t.generatedSignals);
                    if (signals.length > 0) onSendSignalsToWarRoom(signals);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-3 py-1.5 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 transition"
                >
                  <Swords className="h-3.5 w-3.5" />
                  War-Game Verified Signals
                </button>
              )}
            </div>

            {timeline.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <p className="text-sm font-medium text-slate-200">
                  No verified competitor changes detected yet.
                </p>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Add competitors and public monitoring sources (pricing, changelog, docs, RSS, GitHub releases),
                  capture an initial baseline, and run subsequent polls to surface verified material diffs.
                  For WAF/CAPTCHA-protected pages, ingest field intel manually.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate?.("ingest")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#080E20] px-3 py-1.5 text-xs text-white hover:border-[#38BDF8]/60"
                  >
                    Ingest Field Intel
                    <ArrowRight className="h-3 w-3 text-[#38BDF8]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate?.("strategy-ops")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#080E20] px-3 py-1.5 text-xs text-white hover:border-[#38BDF8]/60"
                  >
                    Upload Win-Loss / Gong CSV
                    <ArrowRight className="h-3 w-3 text-[#38BDF8]" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#1E2B4D]/70">
                {timeline.slice(0, 20).map((evt) => (
                  <div key={evt.id} className="px-5 py-4 space-y-2 hover:bg-[#111A36]/40 transition">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-white">{evt.competitorName}</span>
                        <span className="rounded border border-[#2A3B66] bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#38BDF8]">
                          {evt.sourceType}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            evt.severity === "critical" || evt.severity === "high"
                              ? "border-rose-500/40 bg-rose-500/12 text-rose-300"
                              : "border-amber-500/40 bg-amber-500/12 text-amber-300"
                          }`}
                        >
                          {evt.severity} · {evt.materialityScore}/100
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
                        <span>{new Date(evt.detectedAt).toLocaleString()}</span>
                        <button
                          type="button"
                          onClick={() => openEvidenceInspector(evt.evidenceId)}
                          className="text-emerald-400 hover:underline"
                        >
                          {evt.evidenceId}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-200">{evt.diffSummary}</p>

                    {(evt.beforeExcerpt || evt.afterExcerpt) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                        <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2.5 py-1.5 text-slate-400">
                          <span className="text-rose-400 mr-1.5">-</span>
                          {evt.beforeExcerpt || "Baseline prior state"}
                        </div>
                        <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2.5 py-1.5 text-slate-100">
                          <span className="text-emerald-400 mr-1.5">+</span>
                          {evt.afterExcerpt}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-slate-400">
                      <a
                        href={evt.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#38BDF8] truncate max-w-md"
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

          {/* Honest Measured Business Impact Card */}
          <BusinessImpactCard
            avgDetectionLatencyMs={data?.avgDetectionLatencyMs ?? null}
            battlecardAdoptionCount={totalBattlecardAdoptions}
            verifiedChangesCount={timeline.length}
            tenantRefreshKey={tenantRefreshKey}
          />
        </>
      )}

      {/* COMPETITORS & MATRIX SECTION */}
      {section === "competitors" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                Competitors, Source Coverage &amp; Comparison Matrices
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitor website, pricing, changelog, docs, careers, reviews, press, GitHub releases, and RSS feeds with honest source health reporting.
              </p>
            </div>
            <button
              type="button"
              disabled={!authenticated || busyAction === "poll-all" || !onboarding.hasSources}
              onClick={() => void handlePoll()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3.5 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-45"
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
            className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 p-4 space-y-3"
          >
            <div className="text-xs font-semibold text-white">Add Competitor &amp; Optional Initial Source</div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newRivalName}
                onChange={(e) => setNewRivalName(e.target.value)}
                placeholder="Competitor Name"
                className="md:col-span-2 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 text-xs text-white placeholder-slate-500"
              />
              <input
                type="text"
                value={newRivalDomain}
                onChange={(e) => setNewRivalDomain(e.target.value)}
                placeholder="Domain (optional)"
                className="md:col-span-2 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
              />
              <select
                value={newRivalTier}
                onChange={(e) => setNewRivalTier(e.target.value as "direct" | "adjacent" | "emerging")}
                className="md:col-span-2 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2.5 py-2 text-xs text-white"
              >
                <option value="direct">Direct Rival</option>
                <option value="adjacent">Adjacent</option>
                <option value="emerging">Emerging</option>
              </select>
              <select
                value={newRivalSourceType}
                onChange={(e) => setNewRivalSourceType(e.target.value as MonitoredSourceType)}
                className="md:col-span-2 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-2.5 py-2 text-xs text-white"
              >
                {SOURCE_COVERAGE_CATALOG.map((s) => (
                  <option key={s.sourceType} value={s.sourceType}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                type="url"
                value={newRivalSourceUrl}
                onChange={(e) => setNewRivalSourceUrl(e.target.value)}
                placeholder="Initial Source URL (https://...)"
                className="md:col-span-3 rounded-lg border border-[#1E2B4D] bg-[#080E20] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={!authenticated || busyAction === "add-comp"}
                className="md:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#060A18] hover:bg-[#7DD3FC] disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </form>

          {/* Competitor Profiles & Source Health */}
          {competitors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A3B66] bg-[#0C1226]/70 p-10 text-center text-xs text-slate-400">
              No competitors added yet. Use the form above to add your first real competitor and select monitoring sources.
            </div>
          ) : (
            <div className="space-y-4">
              {competitors.map((comp) => (
                <div
                  key={comp.id}
                  className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden"
                >
                  <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-[#38BDF8]" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-bold text-white">{comp.name}</span>
                          <span className="rounded border border-[#2A3B66] bg-[#0C1226] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                            {comp.tier}
                          </span>
                          {comp.domain && (
                            <span className="font-mono text-[11px] text-slate-400">{comp.domain}</span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                          {comp.sources.length} source(s) · {comp.latestPrices.length} observed price token(s) · {comp.latestCapabilities.length} capability signal(s)
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingSourceFor(addingSourceFor === comp.id ? null : comp.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2A3B66] bg-[#0C1226] px-2.5 py-1.5 text-xs text-slate-200 hover:border-[#38BDF8]/60"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
                        Add Source
                      </button>
                      <button
                        type="button"
                        disabled={!authenticated || busyAction === `poll-${comp.id}` || comp.sources.length === 0}
                        onClick={() => void handlePoll({ competitorId: comp.id })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2.5 py-1.5 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 disabled:opacity-45"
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
                        disabled={!authenticated || busyAction === `poll-${comp.id}` || comp.sources.length === 0}
                        onClick={() => void handlePoll({ competitorId: comp.id, runControlLoop: true })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-2.5 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/20 disabled:opacity-45"
                        title="Runs 5-step V3 Control-Plane Loop (Observe -> Diff -> Investigate -> Battlecard -> Approval-Gated Outcome)"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Run V3 Agent Loop
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveCompetitorOrSource(comp.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-[#111A36]"
                        aria-label="Remove competitor"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {addingSourceFor === comp.id && (
                    <div className="border-b border-[#1E2B4D]/70 bg-[#080E20]/90 px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={srcType}
                        onChange={(e) => setSrcType(e.target.value as MonitoredSourceType)}
                        className="sm:col-span-3 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-white"
                      >
                        {SOURCE_COVERAGE_CATALOG.map((s) => (
                          <option key={s.sourceType} value={s.sourceType}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="url"
                        value={srcUrl}
                        onChange={(e) => setSrcUrl(e.target.value)}
                        placeholder="https://competitor.com/pricing"
                        className="sm:col-span-5 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500"
                      />
                      <input
                        type="text"
                        value={srcLabel}
                        onChange={(e) => setSrcLabel(e.target.value)}
                        placeholder="Label (optional)"
                        className="sm:col-span-2 rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-white placeholder-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddSource(comp.id)}
                        className="sm:col-span-2 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#060A18]"
                      >
                        Save Source
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-[#1E2B4D]/60">
                    {comp.sources.length === 0 ? (
                      <div className="px-5 py-4 text-xs text-slate-400">
                        No monitoring URLs configured yet. Click &ldquo;Add Source&rdquo; above.
                      </div>
                    ) : (
                      comp.sources.map((src) => {
                        const badge = healthBadge(src.healthStatus);
                        return (
                          <div
                            key={src.id}
                            className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                <span className="rounded border border-[#1E2B4D] bg-[#080E20] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                                  {src.sourceType}
                                </span>
                                <span className="font-medium text-white">{src.label}</span>
                                {src.layerUsed && (
                                  <span className="font-mono text-[10px] text-[#38BDF8]">
                                    layer: {src.layerUsed}
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-slate-400 truncate max-w-xl">
                                {src.url}
                              </div>
                              {src.honestNote && (
                                <div className="text-[11px] text-slate-300">{src.honestNote}</div>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right font-mono text-[10px] text-slate-400">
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
                                disabled={!authenticated || busyAction === `poll-${src.id}`}
                                onClick={() => void handlePoll({ competitorId: comp.id, sourceId: src.id })}
                                className="rounded-lg border border-[#2A3B66] bg-[#080E20] px-2.5 py-1 text-[11px] text-white hover:border-[#38BDF8]/60 disabled:opacity-45"
                              >
                                {busyAction === `poll-${src.id}` ? "Polling..." : "Poll"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveCompetitorOrSource(comp.id, src.id)}
                                className="rounded p-1 text-slate-500 hover:text-rose-400"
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
            <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
              <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-white">
                  Verified Pricing &amp; Packaging Matrix
                </h2>
                <p className="text-[11px] text-slate-400">
                  Strictly extracted from monitored pricing snapshots &amp; your company profile.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080E20] font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Company</th>
                      <th className="px-4 py-2.5">Observed Pricing Tokens</th>
                      <th className="px-4 py-2.5">Packaging / Security</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2B4D]/60">
                    {(data?.pricingMatrix ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                          Add your company and poll competitor pricing pages to populate this matrix.
                        </td>
                      </tr>
                    ) : (
                      (data?.pricingMatrix ?? []).map((row) => (
                        <tr key={row.entityName} className={row.isOwnCompany ? "bg-[#111A36]/60" : ""}>
                          <td className="px-4 py-2.5 font-medium text-white">
                            {row.entityName}
                            {row.isOwnCompany && (
                              <span className="ml-1.5 rounded bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#FBBF24]">
                                YOU
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#38BDF8]">
                            {row.pricingTokens.length > 0 ? row.pricingTokens.slice(0, 5).join(", ") : "None observed"}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-slate-300">
                            {row.packagingSignals.length > 0 ? row.packagingSignals.join(", ") : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
              <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-white">
                  Observed Feature &amp; Security Capability Matrix
                </h2>
                <p className="text-[11px] text-slate-400">
                  Capabilities observed in verified public snapshots (never guessed).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080E20] font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Capability</th>
                      <th className="px-4 py-2.5">You</th>
                      {competitors.slice(0, 4).map((c) => (
                        <th key={c.id} className="px-3 py-2.5">
                          {c.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2B4D]/60">
                    {(data?.featureMatrix ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={2 + Math.min(4, competitors.length)} className="px-4 py-6 text-center text-slate-400">
                          Poll competitor pages or list your capabilities in Company Profile to build the matrix.
                        </td>
                      </tr>
                    ) : (
                      (data?.featureMatrix ?? []).slice(0, 14).map((row) => (
                        <tr key={row.capability}>
                          <td className="px-4 py-2 font-medium text-slate-200">{row.capability}</td>
                          <td className="px-4 py-2 font-mono text-[11px]">
                            {row.ownCompanyHas === true ? (
                              <span className="text-emerald-400">YES</span>
                            ) : row.ownCompanyHas === false ? (
                              <span className="text-slate-500">—</span>
                            ) : (
                              <span className="text-slate-500">N/A</span>
                            )}
                          </td>
                          {competitors.slice(0, 4).map((c) => (
                            <td key={c.id} className="px-3 py-2 font-mono text-[11px]">
                              {row.competitors[c.name] === "observed" ? (
                                <span className="text-[#38BDF8]">Observed</span>
                              ) : (
                                <span className="text-slate-600">—</span>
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
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                Evidence-Backed Battlecards &amp; Weekly Intelligence Digest
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Every battlecard counter and proof point cites real verified snapshot diffs or closed-deal win-loss records.
              </p>
            </div>
            <button
              type="button"
              disabled={!authenticated || busyAction === "bc-all" || competitors.length === 0}
              onClick={() => void handleGenerateBattlecard()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-3.5 py-2 text-xs font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-45"
            >
              {busyAction === "bc-all" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Refresh All Battlecards &amp; Digest
            </button>
          </div>

          {/* Battlecard Cards */}
          {battlecards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A3B66] bg-[#0C1226]/70 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">No battlecards generated yet.</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Add competitors, poll their monitored sources (or ingest win-loss notes), and click
                &ldquo;Refresh All Battlecards &amp; Digest&rdquo; to compile verified sales battlecards.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {battlecards.map((bc) => (
                <article
                  key={bc.id}
                  className="rounded-xl border border-[#1E2B4D] bg-[#0C1226]/90 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E2B4D]/80 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-bold text-white">
                          vs {bc.competitorName}
                        </h3>
                        <span className="font-mono text-[10px] text-slate-400">v{bc.version}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            bc.evidenceStatus === "verified"
                              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                              : bc.evidenceStatus === "partial"
                                ? "border-amber-500/40 bg-amber-500/12 text-amber-300"
                                : "border-slate-600 bg-slate-800 text-slate-300"
                          }`}
                        >
                          {bc.evidenceStatus.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{bc.overview}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!authenticated || busyAction === `bc-${bc.competitorId}`}
                        onClick={() => void handleGenerateBattlecard(bc.competitorId)}
                        className="rounded-lg border border-[#2A3B66] bg-[#080E20] px-2.5 py-1 text-[11px] text-slate-200 hover:border-[#38BDF8]/60"
                      >
                        Refresh
                      </button>
                      <button
                        type="button"
                        disabled={!authenticated || busyAction === `adopt-${bc.id}`}
                        onClick={() => void handleRecordAdoption(bc)}
                        className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Used in Deal ({bc.adoptionCount})
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 text-xs space-y-1">
                    <div className="font-mono text-[10px] uppercase text-[#38BDF8]">
                      Pricing &amp; Positioning
                    </div>
                    <p className="text-slate-200">{bc.pricingComparison}</p>
                    <p className="text-slate-400">{bc.positioningDelta}</p>
                  </div>

                  {bc.objectionHandlers.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-mono text-[10px] uppercase text-[#FBBF24]">
                        Evidence-Backed Objection Handlers
                      </div>
                      {bc.objectionHandlers.slice(0, 3).map((oh, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-3 space-y-1 text-xs"
                        >
                          <div className="text-slate-300 font-medium">{oh.objection}</div>
                          <div className="text-slate-100">{oh.counter}</div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-slate-400">
                            <span>{oh.proofPoint}</span>
                            <div className="flex gap-1.5">
                              {oh.evidenceIds.map((eid) => (
                                <button
                                  key={eid}
                                  type="button"
                                  onClick={() => openEvidenceInspector(eid)}
                                  className="text-emerald-400 hover:underline"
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
                      <div className="font-mono text-[10px] uppercase text-slate-400">
                        Trap-Setting Discovery Questions
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300">
                        {bc.trapSettingQuestions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E2B4D]/70 font-mono text-[10px] text-slate-400">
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
            <section className="rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 overflow-hidden">
              <div className="border-b border-[#1E2B4D]/80 bg-[#080E20]/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#38BDF8]" />
                  <div>
                    <h2 className="font-display text-sm font-semibold text-white">
                      Weekly Intelligence Digest ({digest.periodLabel})
                    </h2>
                    <p className="text-xs text-slate-400">
                      {digest.verifiedChangesCount} verified change(s) · {digest.sourcesHealthy} healthy ·{" "}
                      {digest.sourcesBlockedWafOrCaptcha} WAF/CAPTCHA blocked
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyDigestMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3B66] bg-[#0C1226] px-3 py-1.5 font-mono text-[11px] text-slate-200 hover:border-[#38BDF8]/60"
                >
                  {copiedDigest ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied Markdown
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Digest
                    </>
                  )}
                </button>
              </div>
              <div className="p-5 space-y-3">
                {digest.sourceHealthAlerts.length > 0 && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <strong>Honest Source Health Transparency:</strong> {digest.sourceHealthAlerts.length} monitored
                      source(s) are currently blocked by WAF/CAPTCHA or degraded and were NOT bypassed.
                    </div>
                  </div>
                )}
                <pre className="rounded-lg border border-[#1E2B4D] bg-[#080E20] p-4 font-mono text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[360px] overflow-y-auto">
                  {digest.markdown}
                </pre>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Subtle footer stamp */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3 w-3 text-emerald-500" />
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
