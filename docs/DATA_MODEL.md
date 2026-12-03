# SignalLoop — Data Model & Normalized Relational Schema

**Date:** 2026-12-03  
**Active Schema Version:** `0002_ascension_v3_normalized`  
**Primary Migration:** `db/migrations/0002_ascension_v3_normalized.sql` (supersedes `0001_ascension_core.sql`)  
**Migration Runner:** `npm run db:migrate` (`scripts/migrate.mjs`)  
**Database Adapter:** `src/lib/platform/db.ts`

## 1. Normalized Relational Tables (19 Application Tables + Migration Ledger)
Project Ascension V3 removes the legacy single-row `ascension_app_state` JSONB blob table (verified absent in `test/ascension-v3-core.test.mjs`) and stores all tenant-scoped records in 19 independent, foreign-key-enforced tables plus `ascension_schema_migrations`:

| # | Table | Primary Purpose & Key Constraints |
|---|---|---|
| 0 | `ascension_schema_migrations` | Idempotent migration version tracking (`0002_ascension_v3_normalized`) |
| 1 | `organisations` | Tenant root (`id`, unique `slug`, `name`, `app_slug`, `retention_days`, `settings_json`) |
| 2 | `users` | Account identities (`id`, unique `email`, `display_name`, salted `scrypt` `password_hash`, `password_salt`) |
| 3 | `memberships` | Per-org RBAC (`org_id`, `user_id`, `role` in `admin/partner/analyst/viewer`, `restricted_room_ids_json`) |
| 4 | `sessions` | SHA-256 `token_hash` (unique), `csrf_token`, `expires_at`, cascade delete on user/org |
| 5 | `agent_runs` | Durable control-plane runs (`state` check constraint, unique `(org_id, idempotency_key)`, `lease_owner`, `lease_expires_at`, `checkpoint_step_index`, approval/budget/usage/validation JSON) |
| 6 | `agent_run_steps` | Per-step DAG checkpoints (`run_id`, `step_index`, unique `(run_id, step_id)`, `handler_key`, `depends_on_json`, `input_json`, `output_json`, `telemetry_json`, `error`) |
| 7 | `entities` | Canonicalized entity digital twins (unique `(org_id, canonical_key)`, `entity_type`, `aliases_json`, `restricted_room_id`, `attributes_json`, `snapshots_json`) |
| 8 | `entity_edges` | Temporal observed/inferred entity graph edges (`from_entity_id`, `to_entity_id`, `relation`, `epistemic_type`, `confidence`, `evidence_ids_json`) |
| 9 | `memory_items` | 4-layer immutable org memory (`layer` in `working/episodic/semantic/procedural`, `restricted_room_id`, `immutable_original`, `superseded_by`) |
| 10 | `evidence_ledger` | Epistemic provenance ledger (`classification`, `source_url`, `document_ref`, `excerpt`, `source_reliability`, `evidence_version`, `cited_evidence_ids_json`, `contradicts_evidence_ids_json`, `content_hash`) |
| 11 | `outcomes` | Loop E attribution ledger (`metric_basis` in `measured/user_reported/estimated/hypothetical`, `recommendation_accepted`, `rework_required`, `baseline_minutes`, `actual_minutes`) |
| 12 | `monitors` | External source schedules (`source_key`, `target_url`, `source_type`, `cadence_minutes`, `cron_expression`, `last_status`, `last_http_status`, `last_content_hash`, `seen_fingerprints_json`) |
| 13 | `monitor_snapshots` | Longitudinal external snapshot history (`monitor_id`, `url`, `content_hash`, `http_status`, `title`, `extracted_text`, `diff_summary`, `materiality_score`, `fetched_at`) |
| 14 | `notifications` | Org alerts (`severity` in `info/warning/critical`, `entity_id`, `run_id`, `read_at`) |
| 15 | `integrations` | Encrypted connector vault (unique `(org_id, provider)`, `status` in `unconnected/connected/degraded/auth_error`, `encrypted_config` AES-256-GCM, `key_version`, `webhook_secret_hash`, `sync_history_json`) |
| 16 | `webhook_deliveries` | Deduplicated inbound webhook log (unique `(org_id, provider, event_id)`, `payload_hash`, `verified`) |
| 17 | `audit_logs` | Immutable per-org audit trail (`actor_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `details_json`) |
| 18 | `domain_records` | Versioned SignalLoop domain documents (unique `(org_id, record_type, entity_key)` — stores `company_profile`, `competitor_profile`, `competitor_snapshot_latest`, `competitor_snapshot`, `competitor_timeline_event`, `battlecard`, plus win-loss/experiment domain records) |
| 19 | `gateway_metrics` | Per-route AI gateway telemetry (`route_key`, `calls`, `cache_hits`, `fallbacks`, `failures`, `total_latency_ms`) |

## 2. Persistence Modes & Honest Durability Reporting (`src/lib/platform/db.ts`)
- **PostgreSQL (`DATABASE_URL` set):** Uses `pg.Pool` (`max: 10`), applies `0002_ascension_v3_normalized.sql`, and reports `{ engine: "postgresql", databaseConfigured: true, durableProduction: true }`.
- **Fail-Closed Strict Mode (`ASCENSION_STRICT_DB=1` without `DATABASE_URL`):** Throws `DATABASE_NOT_CONFIGURED` immediately (verified in `test/ascension-v3-core.test.mjs`).
- **Local Normalized SQLite (`DATABASE_URL` unset, strict mode off):** Uses Node's built-in `node:sqlite` (`PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`) at `.ascension-data/signalloop.v3.sqlite` (or `$ASCENSION_DATA_DIR`, or `/tmp/ascension-v3/signalloop.v3.sqlite` on Vercel). Reports `durableProduction: false` (`sqlite-local-dev` locally, `unconfigured-ephemeral-preview` in production/Vercel).
- **Current Blocker:** No PostgreSQL `DATABASE_URL` is provisioned in this environment yet; live runtime currently operates on normalized local `node:sqlite`.
