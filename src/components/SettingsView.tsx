"use client";

import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  History,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import type {
  CompanyConstraints,
  CompanyStage,
  LLMProvider,
  PriorityKPI,
  SavedReport,
} from "@/lib/agent/types";
import {
  exportWorkspaceJson,
  parseWorkspaceJson,
  type ModelSettingsState,
  type WorkspaceState,
} from "@/lib/workspace-storage";

interface SettingsViewProps {
  initialTab?: "models" | "workspace" | "reports";
  modelSettings: ModelSettingsState;
  onSaveModelSettings: (next: ModelSettingsState) => void;
  constraints: CompanyConstraints;
  onSaveCompanyProfile: (next: CompanyConstraints) => void;
  workspace: WorkspaceState;
  onImportWorkspace: (next: WorkspaceState) => void;
  onResetWorkspace: () => void;
  onResetOnboarding: () => void;
  savedReports: SavedReport[];
  onLoadReport: (report: SavedReport) => void;
  onDeleteReport: (id: string) => void;
}

const PROVIDERS: Array<{
  id: LLMProvider;
  name: string;
  defaultModel: string;
  placeholder: string;
  desc: string;
}> = [
  {
    id: "local",
    name: "Local Quantitative Engine (Default)",
    defaultModel: "Local Quantitative Engine (V3)",
    placeholder: "No external API key required",
    desc: "Built-in deterministic 7-node scoring, correlation & 3-agent synthesis. Sub-5ms latency, zero token cost.",
  },
  {
    id: "gemini",
    name: "Google via OpenRouter (google/*)",
    defaultModel: "google/gemini-3.7-flash",
    placeholder: "sk-or-v1-... (or configure OPENROUTER_API_KEY in server env)",
    desc: "Google-only OpenRouter routing pinned strictly to google-vertex / google-ai-studio (allow_fallbacks: false) with automatic deterministic fallback on 401/unavailable.",
  },
];

export function SettingsView({
  initialTab = "models",
  modelSettings,
  onSaveModelSettings,
  constraints,
  onSaveCompanyProfile,
  workspace,
  onImportWorkspace,
  onResetWorkspace,
  onResetOnboarding,
  savedReports,
  onLoadReport,
  onDeleteReport,
}: SettingsViewProps) {
  const [tab, setTab] = useState<"models" | "workspace" | "reports">(initialTab);
  const [provider, setProvider] = useState<LLMProvider>(modelSettings.provider);
  const [model, setModel] = useState<string>(modelSettings.model);
  const [apiKey, setApiKey] = useState<string>(modelSettings.apiKey);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs: number;
  } | null>(null);

  const [profile, setProfile] = useState<CompanyConstraints>(constraints);
  const [profileSaved, setProfileSaved] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [dataNotice, setDataNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setProfile(constraints);
  }, [constraints]);

  const handleSelectProvider = (nextId: LLMProvider) => {
    setProvider(nextId);
    const spec = PROVIDERS.find((p) => p.id === nextId);
    if (spec) setModel(spec.defaultModel);
    setTestResult(null);
  };

  const handleSaveModels = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveModelSettings({
      provider,
      model: model.trim() || PROVIDERS.find((p) => p.id === provider)?.defaultModel || "",
      apiKey: provider === "local" ? "" : apiKey.trim(),
    });
    setTestResult({
      ok: true,
      message: `Active inference engine set to ${
        provider === "local" ? "Local Quantitative Engine (V3)" : `${provider} (${model})`
      }.`,
      latencyMs: 1,
    });
  };

  const handleTestConnectivity = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-model", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model: model.trim(),
          apiKey: apiKey.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        message: string;
        latencyMs: number;
      };
      setTestResult(data);
    } catch {
      setTestResult({
        ok: false,
        message: "Unable to reach /api/test-model.",
        latencyMs: 0,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCompanyProfile({
      ...profile,
      companyName: profile.companyName.trim() || "My Company",
      productPositioning: profile.productPositioning?.trim() || undefined,
      debateFocusNote: profile.debateFocusNote?.trim() || undefined,
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 1800);
  };

  const handleExportWorkspace = () => {
    const json = exportWorkspaceJson({
      ...workspace,
      companyProfile: profile,
    });
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `signalloop-workspace-${(profile.companyName || "custom")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDataNotice({
      ok: true,
      text: "Exported workspace JSON backup (profile, watchlist, weights & saved reports).",
    });
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseWorkspaceJson(String(reader.result ?? ""));
      if (!parsed.ok) {
        setDataNotice({ ok: false, text: parsed.error });
      } else {
        onImportWorkspace(parsed.state);
        if (parsed.state.companyProfile) {
          setProfile(parsed.state.companyProfile);
        }
        setDataNotice({
          ok: true,
          text: `Imported workspace (${parsed.state.watchlist.length} watchlist URLs, ${parsed.state.savedReports.length} saved reports).`,
        });
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    onResetWorkspace();
    setAppliedTemplateId(null);
    setDataNotice({
      ok: true,
      text: "Workspace reset to default settings and starter watchlist.",
    });
  };

  const currentProviderSpec = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E2DC] pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#78716C]">
            CONFIGURATION &amp; ARCHIVE
          </span>
          <h1 className="font-display text-[24px] font-medium tracking-[-0.02em] text-[#111110] mt-0.5">
            Workspace Settings &amp; Models
          </h1>
          <p className="text-[13px] text-[#57534E] mt-0.5">
            Configure inference providers, persist your company strategy profile, revisit saved War-Game reports, or reset onboarding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetOnboarding}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#FAFAF7] transition"
            title="Clear onboarding activation flag and return to Home Guide"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#C2410C]" />
            Reset Onboarding
          </button>

          <div className="inline-flex rounded-[6px] border border-[#E5E2DC] bg-[#F3F2EE] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("models")}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-medium transition ${
                tab === "models"
                  ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                  : "text-[#57534E] hover:text-[#111110]"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Models
            </button>
            <button
              type="button"
              onClick={() => setTab("workspace")}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-medium transition ${
                tab === "workspace"
                  ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                  : "text-[#57534E] hover:text-[#111110]"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Company Profile
            </button>
            <button
              type="button"
              onClick={() => setTab("reports")}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-medium transition ${
                tab === "reports"
                  ? "bg-[#FFFFFF] text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                  : "text-[#57534E] hover:text-[#111110]"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Saved Reports ({savedReports.length})
            </button>
          </div>
        </div>
      </div>

      {tab === "models" && (
        <form
          onSubmit={handleSaveModels}
          className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PROVIDERS.map((p) => {
              const active = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className={`text-left rounded-[6px] border p-3.5 transition ${
                    active
                      ? "border-[#C2410C] bg-[#FFF7ED]"
                      : "border-[#E5E2DC] bg-[#FAFAF7] hover:border-[#111110]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111110]">{p.name}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active ? "bg-[#C2410C]" : "bg-[#D6D3CD]"
                      }`}
                    />
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-[#C2410C] truncate">
                    {p.defaultModel}
                  </div>
                  <p className="mt-2 text-[11px] text-[#57534E] leading-relaxed">{p.desc}</p>
                </button>
              );
            })}
          </div>

          {provider !== "local" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  {currentProviderSpec.name} API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={currentProviderSpec.placeholder}
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 font-mono text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={currentProviderSpec.defaultModel}
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 font-mono text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#57534E]">
            <ShieldCheck className="h-4 w-4 text-[#166534] shrink-0 mt-0.5" />
            <span>
              API keys remain in memory for your active session and are never persisted to disk or logged server-side.
              If an upstream model times out or returns 401/429, SignalLoop seamlessly fails over to the Local Quantitative Engine.
            </span>
          </div>

          {testResult && (
            <div
              className={`rounded-[6px] border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                testResult.ok
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {testResult.ok ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {testResult.message}
              </span>
              <span className="font-mono text-[10px] tabular-nums">
                {testResult.latencyMs}ms
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#E5E2DC]">
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTestConnectivity()}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3.5 py-2 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] disabled:opacity-50 transition"
            >
              {testing && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2410C]" />}
              Test Connectivity
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
            >
              Save Model Configuration
            </button>
          </div>
        </form>
      )}

      {tab === "workspace" && (
        <div className="space-y-5">
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#C2410C]" />
                <div>
                  <h2 className="font-display text-[17px] font-medium text-[#111110]">
                    Your Company &amp; Strategy Profile
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Enter your real company constraints, positioning moat, and Founder Debate Focus Note to calibrate every battlecard, matrix, and War Room verdict.
                  </p>
                </div>
              </div>
              <span className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#166534]">
                Zero Fabricated Templates
              </span>
            </div>
          </section>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                  placeholder="e.g., AcmeFlow AI"
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Funding Stage
                </label>
                <select
                  value={profile.stage}
                  onChange={(e) =>
                    setProfile({ ...profile, stage: e.target.value as CompanyStage })
                  }
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  <option value="Seed">Seed</option>
                  <option value="Series A">Series A</option>
                  <option value="Growth">Growth</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Strategic Priority
                </label>
                <select
                  value={profile.priority}
                  onChange={(e) =>
                    setProfile({ ...profile, priority: e.target.value as PriorityKPI })
                  }
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  <option value="Growth">Growth</option>
                  <option value="Balanced">Balanced</option>
                  <option value="Margin">Margin</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Runway (Months)
                </label>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={profile.runwayMonths}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      runwayMonths: Math.max(3, Math.min(60, Number(e.target.value) || 12)),
                    })
                  }
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 font-mono text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Team Size (FTE)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={profile.teamSize}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      teamSize: Math.max(1, Number(e.target.value) || 10),
                    })
                  }
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 font-mono text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Primary North-Star KPI
                </label>
                <input
                  type="text"
                  value={profile.primaryKpi}
                  onChange={(e) => setProfile({ ...profile, primaryKpi: e.target.value })}
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                Target ICP Segment
              </label>
              <input
                type="text"
                value={profile.targetSegment}
                onChange={(e) => setProfile({ ...profile, targetSegment: e.target.value })}
                className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Product Positioning &amp; Core Moat
                </label>
                <textarea
                  rows={3}
                  value={profile.productPositioning ?? ""}
                  onChange={(e) =>
                    setProfile({ ...profile, productPositioning: e.target.value })
                  }
                  placeholder="What does your startup do better than rivals? (e.g., 5-minute self-serve setup, transparent flat pricing, zero enterprise SSO tax)"
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#57534E] mb-1">
                  Founder Debate Focus Note{" "}
                  <span className="text-[#78716C] normal-case">
                    (Injected into Judge &amp; Board Memo)
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={profile.debateFocusNote ?? ""}
                  onChange={(e) =>
                    setProfile({ ...profile, debateFocusNote: e.target.value })
                  }
                  placeholder="Optional founder guidance for the Judge (e.g., Protect Q4 renewals and cap engineering scope ahead of SOC2 audit)"
                  className="w-full rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-2 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#C2410C] focus:bg-[#FFFFFF] focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E2DC]">
              <span className="text-xs text-[#57534E]">
                Persists automatically in localStorage and immediately updates your War Room &amp; Board Memo.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
              >
                {profileSaved ? "Profile Saved & Applied" : "Save Company Profile"}
              </button>
            </div>
          </form>

          {/* Export / Import Workspace JSON & Reset Defaults */}
          <section className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-medium text-[#111110]">
                  Workspace Backup, Import &amp; Reset
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Export your full SignalLoop workspace (company profile, watchlist, weights &amp; reports) as JSON, import a teammate&apos;s config, or reset onboarding/defaults.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportWorkspace}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                >
                  <Download className="h-3.5 w-3.5 text-[#57534E]" />
                  Export Workspace JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
                >
                  <Upload className="h-3.5 w-3.5 text-[#166534]" />
                  Import JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={onResetOnboarding}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#B45309] hover:bg-[#FEF3C7] transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Onboarding
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>

            {dataNotice && (
              <div
                className={`rounded-[6px] border px-3 py-2 text-xs flex items-center gap-2 ${
                  dataNotice.ok
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                    : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                }`}
              >
                {dataNotice.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{dataNotice.text}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "reports" && (
        <div className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
          {savedReports.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#57534E]">
              No saved War-Game reports yet. Click &ldquo;Save Run&rdquo; in the top Desk Bar or press{" "}
              <kbd className="rounded-[4px] border border-[#E5E2DC] bg-[#FAFAF7] px-1.5 py-0.5 font-mono text-[10px] text-[#111110]">
                ⌘K
              </kbd>{" "}
              to archive an executive run.
            </div>
          ) : (
            <div className="divide-y divide-[#EDEAE4]">
              {savedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAFAF7] transition"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#111110]">
                        {rep.companyName}
                      </span>
                      <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] text-[#C2410C]">
                        {rep.stance}
                      </span>
                      <span className="font-mono text-[10px] text-[#57534E] tabular-nums">
                        Threat {rep.threatScore}/100 · Conf {rep.confidenceScore}%
                      </span>
                    </div>
                    <div className="text-xs text-[#111110] truncate max-w-2xl">
                      {rep.headline}
                    </div>
                    <div className="font-mono text-[10px] text-[#78716C] tabular-nums">
                      {rep.runId} · {new Date(rep.timestamp).toLocaleString()} · {rep.materialCount} material signals
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadReport(rep)}
                      className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-3 py-1.5 text-xs font-medium text-[#111110] hover:border-[#111110] hover:bg-[#FFFFFF] transition"
                    >
                      Open in War Room
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(rep.id)}
                      className="rounded-[6px] p-1.5 text-[#78716C] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition"
                      aria-label="Delete report"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
