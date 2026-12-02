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

export const COMPANY_STARTER_TEMPLATES: CompanyStarterTemplate[] = [
  {
    id: "seed-b2b-saas",
    label: "Seed B2B SaaS",
    badge: "PLG / DevTools",
    description: "Lean product-led SaaS targeting mid-market teams with transparent pricing.",
    profile: {
      companyName: "AcmeFlow AI",
      stage: "Seed",
      priority: "Growth",
      runwayMonths: 15,
      teamSize: 12,
      primaryKpi: "Self-Serve to Paid Team Conversions",
      targetSegment: "Mid-market Engineering & Ops Teams (25–250 seats)",
      productPositioning:
        "5-minute self-serve setup with transparent per-seat pricing and zero enterprise SSO tax.",
      debateFocusNote:
        "Prioritize low-engineering-cost GTM wedges and shadow migration pilots over permanent list-price discounts.",
    },
  },
  {
    id: "series-a-fintech",
    label: "Series-A Fintech",
    badge: "B2B Payments",
    description: "Compliance-ready treasury/payments platform competing on reliability and take-rate.",
    profile: {
      companyName: "LedgerPulse",
      stage: "Series A",
      priority: "Balanced",
      runwayMonths: 20,
      teamSize: 34,
      primaryKpi: "Net Payment Volume (TPV) & Gross Take-Rate Margin",
      targetSegment: "High-Growth SaaS & Marketplace CFOs ($5M–$100M GMV)",
      productPositioning:
        "Real-time multi-rail settlement with 99.99% uptime SLA, SOC 2 Type II, and flat transparent fees.",
      debateFocusNote:
        "Protect net take-rate margin and emphasize instant failover + procurement compliance over promotional fee waivers.",
    },
  },
  {
    id: "d2c-consumer-brand",
    label: "D2C Consumer Brand",
    badge: "Consumer / Q-Comm",
    description: "Margin-conscious consumer brand defending repeat retention and LTV:CAC.",
    profile: {
      companyName: "Verdant Goods",
      stage: "Growth",
      priority: "Margin",
      runwayMonths: 14,
      teamSize: 48,
      primaryKpi: "90-Day Repeat Retention & Contribution Margin",
      targetSegment: "Urban Subscription & Quick-Commerce Households",
      productPositioning:
        "Direct-from-source formulation with subscription bundles, 24-hour fulfillment, and zero hidden checkout fees.",
      debateFocusNote:
        "Avoid blanket coupon wars; focus on subscription lock-in, bundle AOV lift, and transparent checkout pricing.",
    },
  },
];

export const DEFAULT_WATCHLIST: WatchlistItem[] = [
  {
    id: "wl-linear-pricing",
    competitor: "Linear",
    url: "https://linear.app/pricing",
    category: "pricing",
    label: "Pricing & Seat Tiers",
    createdAt: "2026-11-28T09:00:00Z",
    history: [],
  },
  {
    id: "wl-linear-changelog",
    competitor: "Linear",
    url: "https://linear.app/changelog",
    category: "changelog",
    label: "Product Changelog",
    createdAt: "2026-11-28T09:05:00Z",
    history: [],
  },
  {
    id: "wl-stripe-pricing",
    competitor: "Stripe",
    url: "https://stripe.com/pricing",
    category: "pricing",
    label: "Take-Rate & Enterprise Fees",
    createdAt: "2026-11-29T10:30:00Z",
    history: [],
  },
  {
    id: "wl-vercel-pricing",
    competitor: "Vercel",
    url: "https://vercel.com/pricing",
    category: "packaging",
    label: "Usage Tiers & Enterprise Security",
    createdAt: "2026-11-30T11:15:00Z",
    history: [],
  },
];

export const DEFAULT_WORKSPACE: WorkspaceState = {
  companyProfile: null,
  watchlist: DEFAULT_WATCHLIST,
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
  if (!parsed || typeof parsed !== "object") return { ...DEFAULT_WORKSPACE };
  return {
    companyProfile: parsed.companyProfile ?? null,
    watchlist:
      Array.isArray(parsed.watchlist) && parsed.watchlist.length > 0
        ? parsed.watchlist
        : DEFAULT_WATCHLIST,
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
    modelPreference: parsed.modelPreference?.provider
      ? parsed.modelPreference
      : DEFAULT_WORKSPACE.modelPreference,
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
