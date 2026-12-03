# SignalLoop — Security, Privacy & Tenant Isolation Controls

**Date:** 2026-12-03  
**Version:** Project Ascension V3 (`signalloop@3.0.0`)

## 1. Verified Security Controls (Code & Automated Tests)
- **Authentication & Password Storage (`src/lib/platform/auth.ts`, `store.ts`):**
  - Salted `crypto.scryptSync` password hashing with constant-time `crypto.timingSafeEqual` verification; minimum 8-character password policy.
  - Session tokens stored exclusively as SHA-256 hashes in the `sessions` table; browser cookies signed via HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 7-day TTL).
  - Unauthenticated requests resolve strictly to `anonymous-guest` (`authenticated: false`, `role: "viewer"`, `restrictedRoomIds: []`) — zero automatic admin/partner escalation (verified in `test/ascension-v3-core.test.mjs`).
  - Scheduler requests (`GET/POST /api/monitor/tick`, `/api/worker/tick`, `/api/competitors/poll`) verify `Authorization: Bearer <CRON_SECRET>` using `crypto.timingSafeEqual`.
- **Multi-Tenant Isolation & Restricted Rooms:**
  - Server resolves `principal.orgId` from verified session/scheduler credentials; all queries across `domain_records`, `entities`, `memory_items`, `evidence_ledger`, `agent_runs`, `monitors`, `monitor_snapshots`, `outcomes`, `integrations`, and `audit_logs` filter strictly by `org_id`.
  - Role hierarchy: `admin > partner > analyst > viewer`. Confidential records tagged with `restrictedRoomId` are hidden from members without explicit room ACL grants (verified across two independent orgs in `test/ascension-v3-core.test.mjs` and `test/signalloop.test.mjs`).
- **Encrypted Integration Credentials & Webhook Integrity (`src/lib/platform/crypto.ts`):**
  - Connector credentials encrypted at rest using `AES-256-GCM` with versioned envelopes (`v1:<iv>:<tag>:<ciphertext>`) supporting `CREDENTIAL_ENCRYPTION_KEY` and `CREDENTIAL_ENCRYPTION_KEY_V2` rotation.
  - Webhook payloads signed/verified via `HMAC-SHA256` (`sha256=<hex>`) with `timingSafeEqual`; inbound deliveries deduplicated via `webhook_deliveries(org_id, provider, event_id)`.
- **Same-Origin CSRF Guard (`verifySameOriginRequest`):**
  - Enforced on mutating V3 routes (`/api/competitors`, `/api/competitors/poll`, `/api/battlecards`, `/api/control-plane/runs*`, `/api/integrations`, `/api/monitor/tick`, `/api/org`, etc.) to block cross-origin browser mutations.
- **SSRF Hardening (`src/lib/platform/ssrf.ts`, `src/lib/agent/security.ts`):**
  - Permits only `http:` / `https:`; blocks `localhost`, `.local`, `.internal`, cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`, `100.100.100.200`), RFC1918, loopback, CGNAT, multicast, IPv6 ULA/link-local, and DNS-rebinding targets via `dns.lookup(..., { all: true })` plus post-redirect URL re-validation.
  - Loopback fetches are permitted **only** in non-production automated tests when both `ASCENSION_TEST_LOOPBACK=1` and `allowLoopbackForLocalTest: true` are explicitly set.
- **Ethical Retrieval & Anti-Bypass Policy (`src/lib/agent/layeredFetch.ts`):**
  - WAF (`403`/`429`/Cloudflare/Akamai/Imperva/DataDome), CAPTCHA (`g-recaptcha`, `hcaptcha`, `cf-turnstile`), and auth/paywall (`401`/`402`) barriers halt immediately and report `blocked_waf`, `blocked_captcha`, or `blocked_auth_or_paywall` (`ethicalCompliance: { captchaBypassed: false, paywallBypassed: false, authBypassed: false }`).
- **Google-Only LLM Policy (`src/lib/platform/openrouter.ts`):**
  - Rejects non-`google/*` model identifiers with `POLICY_BLOCKED` and pins OpenRouter traffic to `google-vertex` and `google-ai-studio` (`allow_fallbacks: false`). Secrets are read strictly from environment/runtime input and never logged.
- **HTTP Security Headers (`next.config.ts`):**
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Audit Trails & Tenant Data Export/Purge:**
  - Immutable per-org `audit_logs`, partner-gated JSON export (`GET /api/org?export=1`), retention settings, and admin-confirmed org purge.

## 2. Known Security Gaps & Production Prerequisites (Honest Disclosure)
- **Production Secrets Required:** Without `AUTH_SECRET` and `CREDENTIAL_ENCRYPTION_KEY` (>=16 chars; >=32 random chars recommended), `auth.ts` and `crypto.ts` fall back to ephemeral process-memory keys that invalidate sessions and encrypted credentials across restarts. `GET /api/health` surfaces `authSecretConfigured` and `encryptionKeyConfigured` transparently.
- **Route-Level Auth Consistency:** Legacy mutation endpoints `POST /api/winloss`, `POST /api/experiments`, `POST /api/analyze`, and `POST /api/webhook` do not yet enforce `verifySameOriginRequest` + `assertRole(principal, "analyst")` uniformly at the HTTP boundary (though experiment approval enforces `partner`/`admin` in `experiments.ts` and `/api/webhook` enforces SSRF validation). Tightening those routes to require authenticated `analyst` sessions is recommended before multi-tenant public launch.
- **Enterprise Auth Features Not Yet Implemented:** SSO/SAML/OIDC, MFA, rate-limiting middleware (e.g., Redis/edge WAF), and automated key-rotation jobs are not yet implemented.

