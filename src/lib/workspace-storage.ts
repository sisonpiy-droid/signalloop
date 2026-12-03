import type {
  AttributionWeights,
  CompanyConstraints,
  CustomPromptDirectives,
  LLMProvider,
  SavedReport,
  WatchlistItem,
  WebhookDeliveryLog,
} from "./agent/types";
import { DEFAULT_ATTRIBUTION_WEIGHTS } from "./agent/filter";

export const WORKSPACE_STORAGE_KEY = "signalloop.v3.workspace";
export const HAS_WORKED_STORAGE_KEY = "signalloop_v3_has_worked";

export function getHasWorked(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(HAS_WORKED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function markWorkspaceActivated(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HAS_WORKED_STORAGE_KEY, "true");
  } catch {
    // Ignore storage errors gracefully
  }
}

export function resetOnboarding(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(HAS_WORKED_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}

export interface ModelSettingsState {
  provider: LLMProvider;
  model: string;
  apiKey: string;
}

export interface WorkspaceState {
  companyProfile: CompanyConstraints | null;
  watchlist: WatchlistItem[];
  savedReports: SavedReport[];
  attributionWeights: AttributionWeights;
  customPromptDirectives: CustomPromptDirectives;
  webhookUrl: string;
  webhookLogs: WebhookDeliveryLog[];
  modelPreference: {
    provider: LLMProvider;
    model: string;
  };
}

export interface CompanyStarterTemplate {
  id: string;
  label: string;
  badge: string;
  description: string;
  profile: CompanyConstraints;
}

/**
 * Strict Data Policy: Zero fabricated starter companies in default workspaces.
 */
export const COMPANY_STARTER_TEMPLATES: CompanyStarterTemplate[] = [];

/**
 * Strict Data Policy: Zero pre-seeded competitor watchlist targets in default workspaces.
 */
export const DEFAULT_WATCHLIST: WatchlistItem[] = [];

export const DEFAULT_WORKSPACE: WorkspaceState = {
  companyProfile: null,
  watchlist: [],
  savedReports: [],
  attributionWeights: { ...DEFAULT_ATTRIBUTION_WEIGHTS },
  customPromptDirectives: {},
  webhookUrl: "",
  webhookLogs: [],
  modelPreference: {
    provider: "local",
    model: "Local Quantitative Engine (V3)",
  },
};

export function normalizeWorkspaceState(
  parsed: Partial<WorkspaceState> | null | undefined
): WorkspaceState {
  if (!parsed || typeof parsed !== "object") {
    return {
      ...DEFAULT_WORKSPACE,
      watchlist: [],
      savedReports: [],
      attributionWeights: { ...DEFAULT_ATTRIBUTION_WEIGHTS },
      customPromptDirectives: {},
      webhookLogs: [],
    };
  }
  const safeProvider: LLMProvider =
    parsed.modelPreference?.provider === "gemini" ? "gemini" : "local";
  return {
    companyProfile: parsed.companyProfile ?? null,
    watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
    savedReports: Array.isArray(parsed.savedReports)
      ? parsed.savedReports.slice(0, 15)
      : [],
    attributionWeights: parsed.attributionWeights
      ? { ...DEFAULT_ATTRIBUTION_WEIGHTS, ...parsed.attributionWeights }
      : { ...DEFAULT_ATTRIBUTION_WEIGHTS },
    customPromptDirectives: parsed.customPromptDirectives ?? {},
    webhookUrl: typeof parsed.webhookUrl === "string" ? parsed.webhookUrl : "",
    webhookLogs: Array.isArray(parsed.webhookLogs)
      ? parsed.webhookLogs.slice(0, 25)
      : [],
    modelPreference: {
      provider: safeProvider,
      model:
        safeProvider === "gemini"
          ? parsed.modelPreference?.model || "google/gemini-3.7-flash"
          : "Local Quantitative Engine (V3)",
    },
  };
}

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return normalizeWorkspaceState(parsed);
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === "undefined") return;
  try {
    // Cap saved reports to 12 to stay comfortably within localStorage quota
    const trimmed: WorkspaceState = {
      ...state,
      savedReports: state.savedReports.slice(0, 12),
      watchlist: state.watchlist.map((item) => ({
        ...item,
        history: item.history.slice(0, 8),
      })),
      webhookLogs: state.webhookLogs.slice(0, 25),
    };
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportWorkspaceJson(state: WorkspaceState): string {
  return JSON.stringify(
    {
      schema: "signalloop-workspace-v3",
      exportedAt: new Date().toISOString(),
      workspace: state,
    },
    null,
    2
  );
}

export function parseWorkspaceJson(raw: string):
  | { ok: true; state: WorkspaceState }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as
      | { workspace?: Partial<WorkspaceState> }
      | Partial<WorkspaceState>;
    const candidate =
      parsed && typeof parsed === "object" && "workspace" in parsed && parsed.workspace
        ? parsed.workspace
        : (parsed as Partial<WorkspaceState>);
    if (!candidate || typeof candidate !== "object") {
      return {
        ok: false,
        error: "JSON file does not contain a valid SignalLoop workspace object.",
      };
    }
    return { ok: true, state: normalizeWorkspaceState(candidate) };
  } catch {
    return {
      ok: false,
      error: "Invalid JSON syntax. Please select a valid SignalLoop export file.",
    };
  }
}

export function resetWorkspaceState(): WorkspaceState {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return {
    ...DEFAULT_WORKSPACE,
    watchlist: DEFAULT_WATCHLIST.map((item) => ({ ...item, history: [] })),
    attributionWeights: { ...DEFAULT_ATTRIBUTION_WEIGHTS },
    customPromptDirectives: {},
    savedReports: [],
    webhookLogs: [],
  };
}
