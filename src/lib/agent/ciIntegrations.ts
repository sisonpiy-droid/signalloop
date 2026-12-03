// SignalLoop V3 — Honest Competitive Intelligence Integrations Registry & Encrypted Vault
// Covers Slack, Microsoft Teams, Salesforce, HubSpot, Gong, Google Analytics 4 (GA4), Linear, and Jira
// alongside the shared Ascension provider catalog.
// Every connector starts strictly in `unconnected` status until live credential verification succeeds.

import crypto from "node:crypto";
import { encryptSecretJson } from "../platform/crypto";
import { getDb } from "../platform/db";
import {
  configureAndTestIntegration,
  listOrgIntegrations,
  PROVIDER_CATALOG,
} from "../platform/integrations";
import { safeFetchExternal } from "../platform/ssrf";
import type { IntegrationConnection, RequestPrincipal } from "../platform/types";

export interface DomainConnectorSpec {
  provider: string;
  displayName: string;
  category: IntegrationConnection["category"];
  authType: IntegrationConnection["authType"];
  testEndpoint?: string;
  docsNote: string;
  defaultFieldMapping: Record<string, string>;
}

/**
 * SignalLoop-specific connectors (extending shared PROVIDER_CATALOG without modifying src/lib/platform/integrations.ts).
 */
export const SIGNALLOOP_EXTRA_CONNECTORS: DomainConnectorSpec[] = [
  {
    provider: "microsoft_teams",
    displayName: "Microsoft Teams",
    category: "messaging",
    authType: "webhook",
    docsNote: "Requires a Microsoft Teams Incoming Webhook / Workflow URL for competitive change alerts.",
    defaultFieldMapping: { title: "title", summary: "text" },
  },
  {
    provider: "ga4",
    displayName: "Google Analytics 4 (GA4)",
    category: "analytics",
    authType: "oauth2",
    testEndpoint: "https://analyticsdata.googleapis.com/v1beta/properties",
    docsNote: "Requires GA4 Property ID + OAuth2 Bearer token to correlate web conversion shifts against competitive moves.",
    defaultFieldMapping: { propertyId: "property_id", conversions: "conversions", sessions: "sessions" },
  },
  {
    provider: "linear",
    displayName: "Linear Issues",
    category: "research",
    authType: "api_key",
    testEndpoint: "https://api.linear.app/graphql",
    docsNote: "Requires Linear Personal API Key to sync RICE competitive experiment tickets into engineering cycles.",
    defaultFieldMapping: { title: "title", priority: "priority", teamId: "teamId" },
  },
  {
    provider: "jira",
    displayName: "Jira Cloud",
    category: "research",
    authType: "api_key",
    docsNote: "Requires Jira Cloud baseUrl + email + API token (Basic auth) to push approved response tickets.",
    defaultFieldMapping: { projectKey: "fields.project.key", summary: "fields.summary", issueType: "fields.issuetype.name" },
  },
];

export const SIGNALLOOP_PRIMARY_PROVIDERS = [
  "slack",
  "microsoft_teams",
  "salesforce",
  "hubspot",
  "gong",
  "ga4",
  "linear",
  "jira",
] as const;

function parseJson<T>(v: unknown, fb: T): T {
  if (!v) return fb;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fb;
    }
  }
  return v as T;
}

export async function listSignalLoopIntegrations(
  principal: RequestPrincipal
): Promise<Array<IntegrationConnection & { docsNote: string; primaryForSignalLoop: boolean }>> {
  const [baseList, db] = await Promise.all([listOrgIntegrations(principal), getDb()]);
  const savedRes = await db.query("SELECT * FROM integrations WHERE org_id = $1", [principal.orgId]);
  const savedMap = new Map<string, Record<string, unknown>>();
  for (const row of savedRes.rows) {
    savedMap.set(String(row.provider), row);
  }

  const now = new Date().toISOString();
  const extras = SIGNALLOOP_EXTRA_CONNECTORS.map((spec) => {
    const row = savedMap.get(spec.provider);
    if (!row) {
      return {
        id: `int_unconfigured_${spec.provider}`,
        orgId: principal.orgId,
        provider: spec.provider,
        displayName: spec.displayName,
        category: spec.category,
        status: "unconnected" as const,
        authType: spec.authType,
        hasCredentials: false,
        keyVersion: "v1",
        fieldMapping: spec.defaultFieldMapping,
        syncHistory: [],
        updatedAt: now,
        docsNote: spec.docsNote,
        primaryForSignalLoop: true,
      };
    }
    return {
      id: String(row.id),
      orgId: String(row.org_id),
      provider: String(row.provider),
      displayName: String(row.display_name),
      category: String(row.category) as IntegrationConnection["category"],
      status: String(row.status) as IntegrationConnection["status"],
      authType: String(row.auth_type) as IntegrationConnection["authType"],
      hasCredentials: Boolean(row.encrypted_config),
      keyVersion: String(row.key_version ?? "v1"),
      fieldMapping: parseJson(row.field_mapping_json, spec.defaultFieldMapping),
      lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : undefined,
      lastSyncAt: row.last_sync_at ? String(row.last_sync_at) : undefined,
      lastError: row.last_error ? String(row.last_error) : undefined,
      syncHistory: parseJson(row.sync_history_json, []),
      updatedAt: String(row.updated_at),
      docsNote: spec.docsNote,
      primaryForSignalLoop: true,
    };
  });

  const primarySet = new Set<string>(SIGNALLOOP_PRIMARY_PROVIDERS);
  const combined = [
    ...baseList.map((item) => ({
      ...item,
      primaryForSignalLoop: primarySet.has(item.provider),
    })),
    ...extras,
  ];

  // Sort primary SignalLoop integrations first
  return combined.sort((a, b) => {
    if (a.primaryForSignalLoop !== b.primaryForSignalLoop) {
      return a.primaryForSignalLoop ? -1 : 1;
    }
    return a.displayName.localeCompare(b.displayName);
  });
}

export async function configureSignalLoopIntegration(
  principal: RequestPrincipal,
  input: {
    provider: string;
    credentials?: Record<string, string>;
    fieldMapping?: Record<string, string>;
    webhookSecret?: string;
    disconnect?: boolean;
  }
): Promise<IntegrationConnection> {
  if (PROVIDER_CATALOG.some((p) => p.provider === input.provider)) {
    return configureAndTestIntegration(principal, input);
  }

  const spec = SIGNALLOOP_EXTRA_CONNECTORS.find((p) => p.provider === input.provider);
  if (!spec) {
    throw new Error(`Unknown integration provider: ${input.provider}`);
  }

  const db = await getDb();
  const now = new Date().toISOString();

  if (input.disconnect) {
    await db.query("DELETE FROM integrations WHERE org_id = $1 AND provider = $2", [
      principal.orgId,
      spec.provider,
    ]);
    return {
      id: `int_unconfigured_${spec.provider}`,
      orgId: principal.orgId,
      provider: spec.provider,
      displayName: spec.displayName,
      category: spec.category,
      status: "unconnected",
      authType: spec.authType,
      hasCredentials: false,
      keyVersion: "v1",
      fieldMapping: spec.defaultFieldMapping,
      syncHistory: [],
      updatedAt: now,
    };
  }

  const creds = input.credentials ?? {};
  const hasAnyCred = Object.values(creds).some((v) => typeof v === "string" && v.trim().length > 0);
  const encrypted = hasAnyCred ? encryptSecretJson(creds, "v1") : null;
  const webhookSecretHash = input.webhookSecret?.trim()
    ? crypto.createHash("sha256").update(input.webhookSecret.trim()).digest("hex")
    : null;

  let status: IntegrationConnection["status"] = "unconnected";
  let lastVerifiedAt: string | undefined;
  let lastError: string | undefined;

  if (!hasAnyCred) {
    status = "unconnected";
    lastError = "Credentials not supplied.";
  } else {
    const targetUrl =
      spec.provider === "jira" && creds.baseUrl
        ? `${creds.baseUrl.replace(/\/+$/, "")}/rest/api/3/myself`
        : spec.testEndpoint || creds.webhookUrl || creds.baseUrl;

    if (!targetUrl) {
      status = "unconnected";
      lastError = "No verifiable endpoint URL supplied for this connector.";
    } else {
      const headers: Record<string, string> = {};
      if (spec.provider === "linear" && creds.apiKey) {
        headers.Authorization = creds.apiKey;
        headers["Content-Type"] = "application/json";
      } else if (spec.provider === "jira" && creds.email && creds.apiKey) {
        headers.Authorization = `Basic ${Buffer.from(`${creds.email}:${creds.apiKey}`).toString("base64")}`;
      } else if (creds.apiKey) {
        headers.Authorization = `Bearer ${creds.apiKey}`;
      }

      const probe = await safeFetchExternal(targetUrl, {
        method:
          spec.provider === "linear"
            ? "POST"
            : spec.authType === "webhook"
              ? "HEAD"
              : "GET",
        headers,
        body: spec.provider === "linear" ? JSON.stringify({ query: "{ viewer { id } }" }) : undefined,
        timeoutMs: 7000,
      });

      if (probe.ok) {
        status = "connected";
        lastVerifiedAt = now;
      } else if (probe.status === 401 || probe.status === 403) {
        status = "auth_error";
        lastError = `Provider rejected credentials (HTTP ${probe.status}).`;
      } else {
        status = "degraded";
        lastError = probe.error || `Verification probe returned HTTP ${probe.status}.`;
      }
    }
  }

  const id = `int_${crypto.randomBytes(5).toString("hex")}`;
  const mapping = { ...spec.defaultFieldMapping, ...(input.fieldMapping ?? {}) };
  const history = [
    {
      timestamp: now,
      status: status === "connected" ? ("ok" as const) : ("error" as const),
      recordsSynced: 0,
      message: status === "connected" ? "Live credential verification passed." : lastError || "Unverified.",
    },
  ];

  await db.query(
    `INSERT INTO integrations (
      id, org_id, provider, display_name, category, status, auth_type, encrypted_config, key_version,
      field_mapping_json, webhook_secret_hash, last_verified_at, last_sync_at, last_error, sync_history_json, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'v1',$9::jsonb,$10,$11,$12,$13,$14::jsonb,$15)
    ON CONFLICT (org_id, provider) DO UPDATE SET
      status=EXCLUDED.status, encrypted_config=COALESCE(EXCLUDED.encrypted_config, integrations.encrypted_config),
      field_mapping_json=EXCLUDED.field_mapping_json, webhook_secret_hash=COALESCE(EXCLUDED.webhook_secret_hash, integrations.webhook_secret_hash),
      last_verified_at=EXCLUDED.last_verified_at, last_error=EXCLUDED.last_error,
      sync_history_json=EXCLUDED.sync_history_json, updated_at=EXCLUDED.updated_at`,
    [
      id,
      principal.orgId,
      spec.provider,
      spec.displayName,
      spec.category,
      status,
      spec.authType,
      encrypted,
      JSON.stringify(mapping),
      webhookSecretHash,
      lastVerifiedAt ?? null,
      null,
      lastError ?? null,
      JSON.stringify(history),
      now,
    ]
  );

  return {
    id,
    orgId: principal.orgId,
    provider: spec.provider,
    displayName: spec.displayName,
    category: spec.category,
    status,
    authType: spec.authType,
    hasCredentials: hasAnyCred,
    keyVersion: "v1",
    fieldMapping: mapping,
    lastVerifiedAt,
    lastError,
    syncHistory: history,
    updatedAt: now,
  };
}
