"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CornerDownLeft,
  Download,
  FileInput,
  FlaskConical,
  Globe,
  Home,
  Network,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Webhook,
  Bookmark,
} from "lucide-react";

export type AppViewId =
  | "home"
  | "command-centre"
  | "competitors"
  | "battlecards"
  | "guide"
  | "war-room"
  | "strategy-ops"
  | "watchlist"
  | "ingest"
  | "calibration"
  | "integrations"
  | "evals"
  | "architecture"
  | "settings";

interface CommandItem {
  id: string;
  group: "Navigation" | "Market Workspaces" | "Quick Actions";
  label: string;
  hint: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppViewId) => void;
  onSelectPreset: (presetId: string) => void;
  onExportBoardDeck: () => void;
  onSaveReport: () => void;
  onOpenModels: () => void;
  onOpenCompanyProfile: () => void;
  onCaptureFirstWatchlist: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onSelectPreset,
  onExportBoardDeck,
  onSaveReport,
  onOpenModels,
  onOpenCompanyProfile,
  onCaptureFirstWatchlist,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: "nav-home",
        group: "Navigation",
        label: "Home",
        hint: "Overview, live diff walkthrough & quick start",
        keywords: "home overview start walkthrough landing studio",
        icon: Home,
        onSelect: () => onNavigate("home"),
      },
      {
        id: "nav-command-centre",
        group: "Navigation",
        label: "Desk",
        hint: "Company onboarding, live monitoring, verified signal timeline & measured impact",
        keywords: "desk command centre onboarding monitor timeline signals impact",
        icon: Radar,
        onSelect: () => onNavigate("command-centre"),
      },
      {
        id: "nav-competitors",
        group: "Navigation",
        label: "Competitors",
        hint: "Monitored sources, honest source health, pricing & feature matrices",
        keywords: "competitors sources matrix pricing feature health waf captcha",
        icon: Globe,
        onSelect: () => onNavigate("competitors"),
      },
      {
        id: "nav-battlecards",
        group: "Navigation",
        label: "Battlecards",
        hint: "Evidence-backed sales battlecards & weekly intelligence digest",
        keywords: "battlecards sales objection weekly digest markdown evidence",
        icon: ShieldCheck,
        onSelect: () => onNavigate("battlecards"),
      },
      {
        id: "nav-war-room",
        group: "Navigation",
        label: "War Room",
        hint: "Executive verdict, 90d simulation & debate",
        keywords: "war room executive verdict scenarios debate",
        icon: Activity,
        onSelect: () => onNavigate("war-room"),
      },
      {
        id: "nav-guide",
        group: "Navigation",
        label: "Guide",
        hint: "Step-by-step quick start guide, capabilities & reference",
        keywords: "how to use guide tutorial onboarding help walkthrough docs",
        icon: BookOpen,
        onSelect: () => onNavigate("guide"),
      },
      {
        id: "nav-strategy-ops",
        group: "Navigation",
        label: "Win-Loss & Experiments",
        hint: "Win-loss attribution, tracked experiments, decision journal & SHA-256 timeline",
        keywords: "win loss experiments decision journal longitudinal snapshot outcomes loop e",
        icon: FlaskConical,
        onSelect: () => onNavigate("strategy-ops"),
      },
      {
        id: "nav-watchlist",
        group: "Navigation",
        label: "Live Watchlist",
        hint: "Capture live competitor HTML snapshots & diffs",
        keywords: "watchlist url monitor snapshot html diff",
        icon: Globe,
        onSelect: () => onNavigate("watchlist"),
      },
      {
        id: "nav-ingest",
        group: "Navigation",
        label: "Ingest Intel",
        hint: "Paste pricing text, release notes, G2 or Slack notes",
        keywords: "ingest paste raw intel release notes g2 slack",
        icon: FileInput,
        onSelect: () => onNavigate("ingest"),
      },
      {
        id: "nav-calibration",
        group: "Navigation",
        label: "Calibration & Prompts",
        hint: "Tune 4-factor weights & inspect agent prompts",
        keywords: "calibration weights scoring prompts offense defense",
        icon: Sliders,
        onSelect: () => onNavigate("calibration"),
      },
      {
        id: "nav-integrations",
        group: "Navigation",
        label: "Integrations",
        hint: "Connected systems vault, Board Deck HTML export & Slack webhook dispatch",
        keywords: "integrations slack teams salesforce hubspot gong ga4 linear jira webhook",
        icon: Webhook,
        onSelect: () => onNavigate("integrations"),
      },
      {
        id: "nav-evals",
        group: "Navigation",
        label: "Research & Evals",
        hint: "3-variant ablation study & 24-signal benchmark",
        keywords: "research evals benchmark ablation f1 metrics",
        icon: BarChart3,
        onSelect: () => onNavigate("evals"),
      },
      {
        id: "nav-architecture",
        group: "Navigation",
        label: "Architecture",
        hint: "7-node pipeline & security topology",
        keywords: "architecture dag diagram pipeline ssrf",
        icon: Network,
        onSelect: () => onNavigate("architecture"),
      },
      {
        id: "nav-settings",
        group: "Navigation",
        label: "Settings & Models",
        hint: "Google OpenRouter model settings & company profile",
        keywords: "settings models google openrouter gemini local profile",
        icon: Settings,
        onSelect: () => onOpenModels(),
      },
      {
        id: "act-customize-company",
        group: "Quick Actions",
        label: "Customize My Company & Strategy Profile",
        hint: "Set company name, positioning moat, runway & debate focus",
        keywords: "customize company business profile moat positioning template",
        icon: Building2,
        onSelect: onOpenCompanyProfile,
      },
      {
        id: "act-export-deck",
        group: "Quick Actions",
        label: "Export Board Strategy Brief (.html)",
        hint: "Download print-to-PDF executive deck",
        keywords: "export download board deck html pdf report",
        icon: Download,
        onSelect: onExportBoardDeck,
      },
      {
        id: "act-capture-snap",
        group: "Quick Actions",
        label: "Capture Live Watchlist Snapshot",
        hint: "Run live HTTP capture on primary watched URL",
        keywords: "capture snapshot live scan fetch url",
        icon: Globe,
        onSelect: onCaptureFirstWatchlist,
      },
      {
        id: "act-save-report",
        group: "Quick Actions",
        label: "Save Current War-Game Report",
        hint: "Persist snapshot in workspace report history",
        keywords: "save bookmark archive report history",
        icon: Bookmark,
        onSelect: onSaveReport,
      },
    ],
    [
      onNavigate,
      onOpenModels,
      onOpenCompanyProfile,
      onSelectPreset,
      onExportBoardDeck,
      onCaptureFirstWatchlist,
      onSaveReport,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.hint.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  const groups: Array<CommandItem["group"]> = [
    "Quick Actions",
    "Navigation",
    "Market Workspaces",
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111110]/30 pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[580px] rounded-[8px] border border-[#E5E2DC] bg-[#FFFFFF] shadow-[0_8px_28px_rgba(17,17,16,0.12)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E5E2DC] px-4 py-3">
          <Search className="h-4 w-4 text-[#C2410C] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, action, or desk command..."
            className="w-full bg-transparent text-[14px] text-[#111110] placeholder-[#78716C] focus:outline-none"
          />
          <kbd className="rounded-[4px] border border-[#E5E2DC] bg-[#F3F2EE] px-1.5 py-0.5 font-mono text-[10px] text-[#57534E]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#78716C]">
              No matching commands for &ldquo;{query}&rdquo;
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = filtered.filter((i) => i.group === groupName);
              if (groupItems.length === 0) return null;
              return (
                <div key={groupName} className="mb-1.5">
                  <div className="px-4 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#78716C]">
                    {groupName}
                  </div>
                  {groupItems.map((item) => {
                    const globalIdx = filtered.indexOf(item);
                    const isSelected = globalIdx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => {
                          item.onSelect();
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left transition ${
                          isSelected
                            ? "bg-[#F3F2EE] text-[#111110]"
                            : "text-[#111110] hover:bg-[#FAFAF7]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? "text-[#C2410C]" : "text-[#78716C]"
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium truncate">{item.label}</div>
                            <div className="text-[11px] text-[#57534E] truncate">{item.hint}</div>
                          </div>
                        </div>
                        {isSelected && (
                          <CornerDownLeft className="h-3.5 w-3.5 text-[#C2410C] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E2DC] bg-[#F3F2EE] px-4 py-2 text-[11px] text-[#57534E]">
          <div className="flex items-center gap-3 font-mono text-[10px]">
            <span>↑↓ Navigate</span>
            <span>↵ Execute</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
            SignalLoop Desk
          </span>
        </div>
      </div>
    </div>
  );
}
