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
  COMPANY_STARTER_TEMPLATES,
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
    name: "Local Quantitative Engine",
    defaultModel: "Local Quantitative Engine (V3)",
    placeholder: "No external API key required",
    desc: "Built-in deterministic 7-node scoring, correlation & 3-agent synthesis. Sub-5ms latency, zero token cost.",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    placeholder: "AIza...",
    desc: "Live structured JSON synthesis via Google Generative Language API with automatic local failover.",
  },
  {
    id: "openai",
    name: "OpenAI",
    defaultModel: "gpt-4o-mini",
    placeholder: "sk-...",
    desc: "Live JSON-mode war-gaming via OpenAI Chat Completions API (or OPENAI_BASE_URL).",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    defaultModel: "claude-3-5-haiku-latest",
    placeholder: "sk-ant-...",
    desc: "Live 3-agent adversarial synthesis via Anthropic Messages API.",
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

  const handleApplyTemplate = (templateId: string) => {
    const tmpl = COMPANY_STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tmpl) return;
    setProfile({ ...tmpl.profile });
    setAppliedTemplateId(templateId);
    onSaveCompanyProfile({ ...tmpl.profile });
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#f7f8f8]">
            Workspace Settings &amp; Models
          </h1>
          <p className="text-[13px] text-[#8a8f98] mt-0.5">
            Configure inference providers, persist your company strategy profile, and revisit saved War-Game reports.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-white/[0.07] bg-[#0f1011] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("models")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition ${
              tab === "models" ? "bg-[#222428] text-[#f7f8f8]" : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Models
          </button>
          <button
            type="button"
            onClick={() => setTab("workspace")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition ${
              tab === "workspace" ? "bg-[#222428] text-[#f7f8f8]" : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Company Profile
          </button>
          <button
            type="button"
            onClick={() => setTab("reports")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition ${
              tab === "reports" ? "bg-[#222428] text-[#f7f8f8]" : "text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Saved Reports ({savedReports.length})
          </button>
        </div>
      </div>

      {tab === "models" && (
        <form
          onSubmit={handleSaveModels}
          className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-5 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PROVIDERS.map((p) => {
              const active = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className={`text-left rounded-lg border p-3.5 transition ${
                    active
                      ? "border-[#0ea5e9]/60 bg-[#191a1b]"
                      : "border-white/[0.07] bg-[#08090a] hover:bg-[#191a1b]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f7f8f8]">{p.name}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active ? "bg-[#38bdf8]" : "bg-[#62666d]/40"
                      }`}
                    />
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-[#8a8f98] truncate">
                    {p.defaultModel}
                  </div>
                  <p className="mt-2 text-[11px] text-[#62666d] leading-relaxed">{p.desc}</p>
                </button>
              );
            })}
          </div>

          {provider !== "local" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  {currentProviderSpec.name} API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={currentProviderSpec.placeholder}
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={currentProviderSpec.defaultModel}
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 font-mono text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="rounded-md border border-white/[0.06] bg-[#08090a] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#8a8f98]">
            <ShieldCheck className="h-4 w-4 text-[#10b981] shrink-0 mt-0.5" />
            <span>
              API keys remain in memory for your active session and are never persisted to disk or logged server-side.
              If an upstream model times out or returns 401/429, SignalLoop seamlessly fails over to the Local Quantitative Engine.
            </span>
          </div>

          {testResult && (
            <div
              className={`rounded-md border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                testResult.ok
                  ? "border-[#10b981]/30 bg-[#10b981]/10 text-[#f7f8f8]"
                  : "border-[#ef4444]/30 bg-[#ef4444]/10 text-[#f7f8f8]"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {testResult.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-[#10b981]" />
                ) : (
                  <XCircle className="h-4 w-4 text-[#ef4444]" />
                )}
                {testResult.message}
              </span>
              <span className="font-mono text-[10px] text-[#8a8f98]">
                {testResult.latencyMs}ms
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTestConnectivity()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3.5 py-2 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] disabled:opacity-50 transition"
            >
              {testing && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38bdf8]" />}
              Test Connectivity
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-4 py-2 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
            >
              Save Model Configuration
            </button>
          </div>
        </form>
      )}

      {tab === "workspace" && (
        <div className="space-y-5">
          {/* Your Company & Strategy Profile: Starter Templates */}
          <section className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#38bdf8]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#f7f8f8]">
                    Your Company &amp; Strategy Profile
                  </h2>
                  <p className="text-xs text-[#8a8f98]">
                    Load a 1-click starter template or tailor every field below to customize War Room verdicts &amp; Board Memos for your business.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                3 Starter Templates
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {COMPANY_STARTER_TEMPLATES.map((tmpl) => {
                const isSelected = appliedTemplateId === tmpl.id;
                return (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tmpl.id)}
                    className={`text-left rounded-lg border p-3.5 transition ${
                      isSelected
                        ? "border-[#0ea5e9]/60 bg-[#191a1b]"
                        : "border-white/[0.07] bg-[#08090a] hover:border-white/[0.15] hover:bg-[#191a1b]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#f7f8f8]">
                        {tmpl.label}
                      </span>
                      <span className="rounded border border-white/[0.08] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[10px] text-[#38bdf8]">
                        {tmpl.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#8a8f98] leading-relaxed">
                      {tmpl.description}
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-[#62666d]">
                      {tmpl.profile.stage} · {tmpl.profile.runwayMonths}m runway · {tmpl.profile.priority}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                  placeholder="e.g., AcmeFlow AI"
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Funding Stage
                </label>
                <select
                  value={profile.stage}
                  onChange={(e) =>
                    setProfile({ ...profile, stage: e.target.value as CompanyStage })
                  }
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                >
                  <option value="Seed">Seed</option>
                  <option value="Series A">Series A</option>
                  <option value="Growth">Growth</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Strategic Priority
                </label>
                <select
                  value={profile.priority}
                  onChange={(e) =>
                    setProfile({ ...profile, priority: e.target.value as PriorityKPI })
                  }
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                >
                  <option value="Growth">Growth</option>
                  <option value="Balanced">Balanced</option>
                  <option value="Margin">Margin</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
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
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 font-mono text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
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
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 font-mono text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Primary North-Star KPI
                </label>
                <input
                  type="text"
                  value={profile.primaryKpi}
                  onChange={(e) => setProfile({ ...profile, primaryKpi: e.target.value })}
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                Target ICP Segment
              </label>
              <input
                type="text"
                value={profile.targetSegment}
                onChange={(e) => setProfile({ ...profile, targetSegment: e.target.value })}
                className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] focus:border-[#0ea5e9] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Product Positioning &amp; Core Moat
                </label>
                <textarea
                  rows={3}
                  value={profile.productPositioning ?? ""}
                  onChange={(e) =>
                    setProfile({ ...profile, productPositioning: e.target.value })
                  }
                  placeholder="What does your startup do better than rivals? (e.g., 5-minute self-serve setup, transparent flat pricing, zero enterprise SSO tax)"
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8a8f98] mb-1">
                  Founder Debate Focus Note{" "}
                  <span className="font-mono text-[10px] text-[#62666d]">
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
                  className="w-full rounded-md border border-white/[0.07] bg-[#191a1b] px-3 py-2 text-xs text-[#f7f8f8] placeholder-[#62666d] focus:border-[#0ea5e9] focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
              <span className="text-xs text-[#62666d]">
                Persists automatically in localStorage and immediately updates your War Room &amp; Board Memo.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0ea5e9] px-4 py-2 text-xs font-medium text-[#08090a] hover:bg-[#38bdf8] transition"
              >
                {profileSaved ? "Profile Saved & Applied" : "Save Company Profile"}
              </button>
            </div>
          </form>

          {/* Export / Import Workspace JSON & Reset Defaults */}
          <section className="rounded-lg border border-white/[0.08] bg-[#0f1011] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f8f8]">
                  Workspace Backup, Import &amp; Reset
                </h3>
                <p className="text-xs text-[#8a8f98] mt-0.5">
                  Export your full SignalLoop workspace (company profile, watchlist, weights &amp; reports) as JSON, import a teammate&apos;s config, or reset to defaults.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportWorkspace}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
                >
                  <Download className="h-3.5 w-3.5 text-[#38bdf8]" />
                  Export Workspace JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
                >
                  <Upload className="h-3.5 w-3.5 text-[#10b981]" />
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
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#ef4444]/30 bg-[#ef4444]/10 px-3 py-1.5 text-xs font-medium text-[#f87171] hover:bg-[#ef4444]/20 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>

            {dataNotice && (
              <div
                className={`rounded-md border px-3 py-2 text-xs flex items-center gap-2 ${
                  dataNotice.ok
                    ? "border-[#10b981]/30 bg-[#10b981]/10 text-[#f7f8f8]"
                    : "border-[#ef4444]/30 bg-[#ef4444]/10 text-[#f7f8f8]"
                }`}
              >
                {dataNotice.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10b981] shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-[#ef4444] shrink-0" />
                )}
                <span>{dataNotice.text}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "reports" && (
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] overflow-hidden">
          {savedReports.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#62666d]">
              No saved War-Game reports yet. Click &ldquo;Save Report&rdquo; in the War Room or press{" "}
              <kbd className="rounded border border-white/[0.08] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[10px]">
                ⌘K
              </kbd>{" "}
              to archive an executive run.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {savedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#191a1b]/70 transition"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#f7f8f8]">
                        {rep.companyName}
                      </span>
                      <span className="rounded border border-white/[0.08] bg-[#191a1b] px-2 py-0.5 font-mono text-[10px] text-[#38bdf8]">
                        {rep.stance}
                      </span>
                      <span className="font-mono text-[10px] text-[#8a8f98]">
                        Threat {rep.threatScore}/100 · Conf {rep.confidenceScore}%
                      </span>
                    </div>
                    <div className="text-xs text-[#d0d6e0] truncate max-w-2xl">
                      {rep.headline}
                    </div>
                    <div className="font-mono text-[10px] text-[#62666d]">
                      {rep.runId} · {new Date(rep.timestamp).toLocaleString()} · {rep.materialCount} material signals
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadReport(rep)}
                      className="rounded-md border border-white/[0.09] bg-[#191a1b] px-3 py-1.5 text-xs font-medium text-[#f7f8f8] hover:bg-[#222428] transition"
                    >
                      Open in War Room
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(rep.id)}
                      className="rounded-md p-1.5 text-[#62666d] hover:bg-[#222428] hover:text-[#ef4444] transition"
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
