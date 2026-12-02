# SignalLoop — Known Limitations & Honest Gaps

**Date:** 2026-12-02

## Current Technical & Operational Limitations
- Competitor pricing pages protected by Cloudflare/Akamai bot walls return honest fetch failure notices rather than fabricated prices.
- Serverless preview without `DATABASE_URL` uses ephemeral `/tmp/ascension-data/`.

## External Credentials / Dependencies Still Required for Full Enterprise Integration
- `DATABASE_URL` and `AUTH_SECRET` for durable PostgreSQL & persistent sessions.
- Optional BYOK LLM keys (`GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`).
- CRM/Call-recording connectors (Salesforce, HubSpot, Gong, Slack): webhook contract implemented; OAuth ingestion blocked pending credentials.
