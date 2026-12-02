# SignalLoop — System Architecture

**Date:** 2026-12-02

## High-Level Architecture Diagram
```mermaid
graph TB
  subgraph Client["Next.js 15 App Router Frontend"]
    CoreUI["SignalLoop Primary Workspace"]
    StudioUI["Ascension Domain Studio"]
    Dock["AscensionPlatformDock (Exec/Ops/Adv + Assistant + Evidence + Control Plane + Auth)"]
  end

  subgraph API["Server API Layer (19 Routes)"]
    AuthAPI["/api/auth/* & /api/org"]
    CPAPI["/api/control-plane/runs*"]
    MemAPI["/api/memory & /api/evidence"]
    OutAPI["/api/outcomes & /api/monitor/tick & /api/assistant"]
    DomainAPI["SignalLoop Domain API Routes"]
  end

  subgraph Core["Platform & Domain Engines (src/lib/)"]
    AuthMod["auth.ts (HMAC Cookie + scrypt + RBAC)"]
    CPMod["controlPlane.ts (Bounded Loops A-G + DLQ)"]
    MemMod["memory.ts (4-Layer + TF-IDF Cosine + Entity Graph)"]
    EvMod["evidence.ts (9 Classes + Cycle/Stale Audit)"]
    GWMod["modelGateway.ts (Task Router + Cache + Fallback)"]
    DomMod["SignalLoop Domain Modules"]
  end

  subgraph Storage["Dual-Mode Durable Persistence"]
    PG["PostgreSQL 15+ (pg.Pool via DATABASE_URL)"]
    FS["Atomic JSON-WAL (.ascension-data / /tmp)"]
  end

  Client --> API
  API --> AuthMod
  API --> CPMod
  API --> MemMod
  API --> EvMod
  API --> DomMod
  DomMod --> GWMod
  AuthMod --> Storage
  CPMod --> Storage
  MemMod --> Storage
  EvMod --> Storage
```

## Implemented Domain Modules
- `src/lib/agent/winLossEngine.ts` — Internal Customer Feedback & Win-Loss Correlation Engine computing competitor win-rate pressure, verified loss drivers, and rejecting unsupported strategic inferences
- `src/lib/agent/experiments.ts` — Strategic Experiment Tracker, Decision Journal, and Longitudinal Website Snapshot SHA-256 Timeline with duplicate-announcement suppression
- `src/lib/agent/engine.ts` — Core 7-node competitive strategy engine (Watcher/Diff, 4-factor Signal Filter, Cross-Signal Correlator, 3-Agent Offense/Defense/Field Reality Debate, Judge)
- `src/lib/agent/snapshot.ts` — SSRF-hardened live competitor HTML snapshot & pricing/compliance extractor

## Deployment & Isolation Guarantees
- Each of the 5 Ascension products is an independently deployable Next.js 15 application with zero shared runtime memory or cross-product database leakage.
- Cross-product data flow (specifically ThesisRadar ↔ MeridianVC) occurs exclusively via explicit, schema-validated `ascension-handoff-1.0` packets with user authorization.
