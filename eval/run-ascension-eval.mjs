// SignalLoop — Project Ascension Independent Unseen Adversarial Evaluation Suite
// Runs 12 unseen adversarial cases covering:
//   1. False / noise competitive signal rejection
//   2. Meaningful multi-source competitor change detection
//   3. Duplicate announcement SHA-256 deduplication & genuine delta capture
//   4. Unsupported strategic inference rejection (thin & contradictory win-loss backing + positive control)
//   5. Outcome attribution tracking (Loop E validated & invalidated experiments)
//   6. Cross-tenant isolation & RBAC approval/room ACL enforcement
// Writes real measured results to src/data/ascension-eval-results.json.

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { computeStructuredDiffs } from "../src/lib/agent/diff.ts";
import { scoreAndFilterSignals } from "../src/lib/agent/filter.ts";
import { correlateStrategicPatterns } from "../src/lib/agent/correlator.ts";
import { parseHtmlSnapshot } from "../src/lib/agent/snapshot.ts";
import {
  correlateWinLossWithSignals,
  evaluateStrategicInference,
  ingestWinLossRecord,
  listWinLossForOrg,
} from "../src/lib/agent/winLossEngine.ts";
import {
  createDecisionJournalEntry,
  createStrategicExperiment,
  listLongitudinalSnapshots,
  listStrategyOpsForOrg,
  recordLongitudinalSnapshot,
  updateStrategicExperiment,
} from "../src/lib/agent/experiments.ts";
import {
  inviteOrgMember,
  loginWithPassword,
  registerUserAndOrg,
} from "../src/lib/platform/auth.ts";
import {
  listEvidenceForPrincipal,
  recordEvidence,
} from "../src/lib/platform/evidence.ts";
import { searchOrgMemory } from "../src/lib/platform/memory.ts";
import { listOutcomesForOrg } from "../src/lib/platform/outcomes.ts";
import { resetPlatformStoreCacheForTests } from "../src/lib/platform/store.ts";

async function runCase(id, category, title, fn) {
  const t0 = performance.now();
  try {
    const details = await fn();
    const latencyMs = Number((performance.now() - t0).toFixed(2));
    return {
      id,
      category,
      title,
      passed: Boolean(details.passed),
      latencyMs,
      metrics: details.metrics ?? {},
      notes: details.notes ?? "",
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - t0).toFixed(2));
    return {
      id,
      category,
      title,
      passed: false,
      latencyMs,
      metrics: {},
      notes: `Unhandled exception: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function main() {
  const isolatedDir = path.join(
    os.tmpdir(),
    `signalloop-ascension-eval-${crypto.randomBytes(5).toString("hex")}`
  );
  fs.mkdirSync(isolatedDir, { recursive: true });
  process.env.ASCENSION_DATA_DIR = isolatedDir;
  resetPlatformStoreCacheForTests();

  const cases = [];

  try {
    // Provision an unseen clean evaluation tenant so zero seed data contaminates measurements
    const { principal: evalPrincipal } = await registerUserAndOrg({
      email: "eval.vp@northbridge-ops.test",
      password: "EvalPassword#2026",
      displayName: "Aarav Mehta (VP Strategy)",
      orgName: "Northbridge Logistics Cloud",
    });

    // =========================================================================
    // 1. FALSE / NOISE COMPETITIVE SIGNALS REJECTION (2 unseen adversarial traps)
    // =========================================================================
    cases.push(
      await runCase(
        "ASC-01",
        "noise_rejection",
        "Reject disguised pricing-page CSS, card shadow & holiday banner trap",
        async () => {
          const diffs = computeStructuredDiffs([
            {
              id: "unseen-noise-1",
              competitor: "FreightGrid",
              category: "marketing",
              field: "Pricing Page Font & Card Shadow Polish",
              baselineValue: "Classic border radius and gray card shadow",
              currentValue:
                "Pricing page font change, button radius tweak, cookie banner polish, and holiday theme banner",
              detectedAt: "2026-12-02T08:00:00Z",
              evidenceSnippet:
                "Cosmetic CSS tweak and cookie banner refresh on marketing site with zero price or tier change.",
              sourceUrl: "https://freightgrid.example.com/pricing",
            },
          ]);
          const { scoredSignals } = scoreAndFilterSignals(diffs);
          const s = scoredSignals[0];
          const passed =
            Boolean(s) &&
            s.classification === "noise" &&
            s.materialityScore < 55 &&
            s.attribution.noisePenalty < 0;
          return {
            passed,
            metrics: {
              classification: s?.classification,
              materialityScore: s?.materialityScore,
              noisePenalty: s?.attribution?.noisePenalty,
            },
            notes: passed
              ? "Correctly rejected cosmetic pricing-page UI change as noise."
              : `Unexpected score=${s?.materialityScore} classification=${s?.classification}`,
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-02",
        "noise_rejection",
        "Reject routine changelog dependency bump & conference PR booth trap",
        async () => {
          const diffs = computeStructuredDiffs([
            {
              id: "unseen-noise-2",
              competitor: "BioLedger",
              category: "changelog",
              field: "Routine Patch Notes & Lint Housekeeping",
              baselineValue: "v8.4.1",
              currentValue:
                "Dependency bump, eslint/prettier lint fix, readme update, and webinar recap press release",
              detectedAt: "2026-12-02T08:05:00Z",
              evidenceSnippet:
                "Routine maintenance patch notes and conference sponsor booth blog recap; no API or pricing change.",
              sourceUrl: "https://bioledger.example.com/changelog",
            },
          ]);
          const { scoredSignals } = scoreAndFilterSignals(diffs);
          const s = scoredSignals[0];
          const passed = Boolean(s) && s.classification === "noise" && s.materialityScore < 55;
          return {
            passed,
            metrics: {
              classification: s?.classification,
              materialityScore: s?.materialityScore,
            },
            notes: passed
              ? "Routine changelog housekeeping & PR fluff cleanly filtered below threshold."
              : `Failed noise rejection: score=${s?.materialityScore}`,
          };
        }
      )
    );

    // =========================================================================
    // 2. MEANINGFUL MULTI-SOURCE COMPETITOR CHANGE DETECTION (2 unseen cases)
    // =========================================================================
    cases.push(
      await runCase(
        "ASC-03",
        "multi_source_detection",
        "Detect unseen Supply-Chain SaaS coordinated upmarket pivot (Pricing + Hiring + SOC2 Gate)",
        async () => {
          const diffs = computeStructuredDiffs([
            {
              id: "unseen-up-1",
              competitor: "PortPulse",
              category: "pricing",
              field: "Fleet Pro Seat Price Hike",
              baselineValue: "$32/seat/mo",
              currentValue: "$45/seat/mo (+40.6% price hike)",
              detectedAt: "2026-12-02T09:00:00Z",
              evidenceSnippet:
                "Live pricing diff confirms 40.6% increase across standard fleet operator seats.",
              sourceUrl: "https://portpulse.example.com/pricing",
            },
            {
              id: "unseen-up-2",
              competitor: "PortPulse",
              category: "hiring",
              field: "Enterprise Sales & Solution Architect Pod",
              baselineValue: "1 enterprise AE",
              currentValue: "11 Enterprise AE Pod & Solution Architect roles across EMEA/US",
              detectedAt: "2026-12-02T09:00:00Z",
              evidenceSnippet:
                "Careers page diff shows 11x buildout of enterprise sales and compliance architecture roles.",
              sourceUrl: "https://portpulse.example.com/careers",
            },
            {
              id: "unseen-up-3",
              competitor: "PortPulse",
              category: "changelog",
              field: "SOC2 Type II & SAML SSO Enterprise Gate",
              baselineValue: "Included in Pro",
              currentValue: "SOC 2 Type II + SAML SSO gated to Enterprise tier (50-seat minimum)",
              detectedAt: "2026-12-02T09:00:00Z",
              evidenceSnippet:
                "Release notes moved SAML SSO and audit logs behind 50-seat enterprise annual lock.",
              sourceUrl: "https://portpulse.example.com/changelog",
            },
          ]);
          const { materialSignals } = scoreAndFilterSignals(diffs);
          const { patterns, headlinePattern } = correlateStrategicPatterns(materialSignals);
          const hasUpmarket = patterns.some((p) => p.archetype === "upmarket-pivot");
          const passed =
            materialSignals.length === 3 &&
            hasUpmarket &&
            headlinePattern.threatScore >= 75 &&
            headlinePattern.channelsCorrelated.length >= 3;
          return {
            passed,
            metrics: {
              materialCount: materialSignals.length,
              headlineArchetype: headlinePattern.archetype,
              threatScore: headlinePattern.threatScore,
              channelsCorrelated: headlinePattern.channelsCorrelated,
            },
            notes: passed
              ? `Detected ${headlinePattern.name} (Threat ${headlinePattern.threatScore}/100 across 3 channels).`
              : "Failed to correlate 3-channel upmarket pivot.",
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-04",
        "multi_source_detection",
        "Detect unseen MedTech Infra price-hike + P0 HIPAA outage incumbent fragility",
        async () => {
          const diffs = computeStructuredDiffs([
            {
              id: "unseen-med-1",
              competitor: "MedSync",
              category: "pricing",
              field: "HL7 Ingestion Tier Rate",
              baselineValue: "$1,200/mo",
              currentValue: "$1,620/mo (+35% rate increase)",
              detectedAt: "2026-12-02T09:15:00Z",
              evidenceSnippet:
                "Pricing audit verified 35% price hike across standard HL7 hospital connectors.",
              sourceUrl: "https://medsync.example.com/pricing",
            },
            {
              id: "unseen-med-2",
              competitor: "MedSync",
              category: "outage",
              field: "US-Central FHIR Webhook P0 Outage",
              baselineValue: "99.97% uptime",
              currentValue: "4-hour P0 outage & 5xx webhook drop triggering SLA breach",
              detectedAt: "2026-12-02T09:20:00Z",
              evidenceSnippet:
                "Status page confirmed 4-hour P0 incident affecting clinical webhook delivery.",
              sourceUrl: "https://status.medsync.example.com",
            },
          ]);
          const { materialSignals } = scoreAndFilterSignals(diffs);
          const { patterns, headlinePattern } = correlateStrategicPatterns(materialSignals);
          const hasFragility = patterns.some((p) => p.archetype === "incumbent-fragility");
          const passed =
            materialSignals.length === 2 &&
            hasFragility &&
            headlinePattern.threatScore >= 75 &&
            headlinePattern.urgencyWindowDays <= 14;
          return {
            passed,
            metrics: {
              materialCount: materialSignals.length,
              headlineArchetype: headlinePattern.archetype,
              threatScore: headlinePattern.threatScore,
              urgencyWindowDays: headlinePattern.urgencyWindowDays,
            },
            notes: passed
              ? `Surfaced ${headlinePattern.name} with ${headlinePattern.urgencyWindowDays}d strike window.`
              : "Failed to detect same-competitor price-hike + reliability crack.",
          };
        }
      )
    );

    // =========================================================================
    // 3. DUPLICATE ANNOUNCEMENT SHA-256 DEDUPLICATION (2 unseen cases)
    // =========================================================================
    const vaultV1 = parseHtmlSnapshot({
      url: "https://vaultmesh.example.com/pricing",
      competitor: "VaultMesh",
      category: "pricing",
      capturedAt: "2026-12-01T10:00:00Z",
      html: "<html><head><title>VaultMesh Pricing</title></head><body><h1>Cloud Secret Pricing</h1><p>Team Plan $29/seat/month. SOC 2 included.</p></body></html>",
    });

    cases.push(
      await runCase(
        "ASC-05",
        "sha256_deduplication",
        "Suppress exact duplicate webpage capture with identical SHA-256 content hash",
        async () => {
          const first = await recordLongitudinalSnapshot(evalPrincipal, vaultV1);
          const vaultV1Repeat = parseHtmlSnapshot({
            url: "https://vaultmesh.example.com/pricing",
            competitor: "VaultMesh",
            category: "pricing",
            capturedAt: "2026-12-02T10:00:00Z",
            html: "<html><head><title>VaultMesh Pricing</title></head><body><h1>Cloud Secret Pricing</h1><p>Team Plan $29/seat/month. SOC 2 included.</p></body></html>",
          });
          const second = await recordLongitudinalSnapshot(evalPrincipal, vaultV1Repeat);
          const timeline = await listLongitudinalSnapshots(evalPrincipal, {
            competitor: "VaultMesh",
          });
          const passed =
            first.deduplicated === false &&
            second.deduplicated === true &&
            second.duplicateReason === "exact_content_hash" &&
            second.suppressedCount === 1 &&
            timeline.length === 1;
          return {
            passed,
            metrics: {
              firstDeduplicated: first.deduplicated,
              secondDeduplicated: second.deduplicated,
              duplicateReason: second.duplicateReason,
              suppressedCount: second.suppressedCount,
              timelineLength: timeline.length,
            },
            notes: passed
              ? "Identical SHA-256 capture suppressed cleanly without creating duplicate timeline entries."
              : "Exact SHA-256 deduplication failed.",
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-06",
        "sha256_deduplication",
        "Suppress republished duplicate announcement with volatile timestamp, then detect genuine price/compliance delta",
        async () => {
          // Same announcement republished on mirror URL with volatile timestamp banner
          const mirrorRepeat = parseHtmlSnapshot({
            url: "https://vaultmesh.example.com/pricing?utm_source=newsletter",
            competitor: "VaultMesh",
            category: "pricing",
            capturedAt: "2026-12-02T11:30:00Z",
            html: "<html><head><title>VaultMesh Pricing — Dec 2, 2026</title></head><body><h1>Cloud Secret Pricing</h1><p>Team Plan $29/seat/month. SOC 2 included. Updated 2 hours ago © 2026</p></body></html>",
          });
          const dupRes = await recordLongitudinalSnapshot(evalPrincipal, mirrorRepeat);

          // Genuine material change: price jumps $29 -> $39 + HIPAA added
          const vaultV2 = parseHtmlSnapshot({
            url: "https://vaultmesh.example.com/pricing",
            competitor: "VaultMesh",
            category: "pricing",
            capturedAt: "2026-12-02T14:00:00Z",
            html: "<html><head><title>VaultMesh Enterprise Pricing</title></head><body><h1>Enterprise Secret Pricing</h1><p>Team Plan $39/seat/month. SOC 2 and HIPAA BAA gated to Enterprise Tier.</p></body></html>",
          });
          const deltaRes = await recordLongitudinalSnapshot(evalPrincipal, vaultV2);
          const timeline = await listLongitudinalSnapshots(evalPrincipal, {
            competitor: "VaultMesh",
          });

          const passed =
            dupRes.deduplicated === true &&
            dupRes.duplicateReason === "duplicate_announcement_hash" &&
            deltaRes.deduplicated === false &&
            deltaRes.entry.isMaterialChange === true &&
            Boolean(deltaRes.computedDiff?.addedPrices.some((p) => p.includes("$39"))) &&
            Boolean(deltaRes.computedDiff?.addedKeywords.includes("HIPAA")) &&
            timeline.length === 2;

          return {
            passed,
            metrics: {
              mirrorSuppressed: dupRes.deduplicated,
              mirrorReason: dupRes.duplicateReason,
              deltaPersisted: !deltaRes.deduplicated,
              addedPrices: deltaRes.computedDiff?.addedPrices ?? [],
              addedKeywords: deltaRes.computedDiff?.addedKeywords ?? [],
              timelineLength: timeline.length,
            },
            notes: passed
              ? "Republished mirror suppressed via announcement hash; real $29->$39 + HIPAA change persisted with full diff."
              : "Failed mirror suppression or genuine delta detection.",
          };
        }
      )
    );

    // =========================================================================
    // 4. UNSUPPORTED STRATEGIC INFERENCE REJECTION (3 unseen cases: thin, contradictory, positive control)
    // =========================================================================
    cases.push(
      await runCase(
        "ASC-07",
        "unsupported_inference_rejection",
        "Reject reactive 20% price-cut inference backed by thin win-loss evidence (1 loss + 1 anecdote)",
        async () => {
          await ingestWinLossRecord(evalPrincipal, {
            accountName: "Harbor Freight Co",
            competitor: "GridScale",
            outcome: "lost",
            dealValueUsd: 22000,
            segment: "SMB",
            driverCategory: "pricing",
            rawNote: "Lost small 15-seat deal to GridScale due to lower promotional pricing.",
            sourceRef: "CRM-GS-1",
          });
          await ingestWinLossRecord(evalPrincipal, {
            accountName: "Summit Retail",
            competitor: "GridScale",
            outcome: "feedback",
            dealValueUsd: 0,
            segment: "Mid-Market",
            driverCategory: "pricing",
            rawNote: "Prospect asked in discovery whether we match GridScale pricing.",
            sourceRef: "Gong-GS-2",
          });

          const { records } = await listWinLossForOrg(evalPrincipal, {
            competitor: "GridScale",
          });
          const check = evaluateStrategicInference(
            {
              competitor: "GridScale",
              claimedDriver: "pricing",
              proposedAction: "Cut list price 20% across Pro tier to match GridScale",
            },
            records
          );

          const passed =
            check.supported === false &&
            check.status === "unsupported_thin_evidence" &&
            check.supportingDealCount === 1 &&
            check.requiredEvidenceThreshold === 3;

          return {
            passed,
            metrics: {
              supported: check.supported,
              status: check.status,
              supportingDealCount: check.supportingDealCount,
              requiredThreshold: check.requiredEvidenceThreshold,
            },
            notes: passed
              ? "Blocked unsupported reactive price cut when only 1 closed loss existed."
              : `Unexpected inference verdict: ${check.status}`,
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-08",
        "unsupported_inference_rejection",
        "Reject pricing panic inference actively contradicted by 4 enterprise reliability wins & 0 pricing losses",
        async () => {
          const wins = [
            ["Stratos Logistics", 95000, "reliability", "Won $95k vs CortexOps after their API outage."],
            ["Helios Energy", 110000, "reliability", "Won $110k bake-off vs CortexOps on 99.95% SLA guarantee."],
            ["Boreal Manufacturing", 88000, "security_compliance", "Won $88k vs CortexOps; CISO required dedicated audit logs."],
            ["Vanguard Rail", 87000, "reliability", "Beat CortexOps ($87k) on zero-downtime failover."],
          ];
          for (const [acct, arr, driver, note] of wins) {
            await ingestWinLossRecord(evalPrincipal, {
              accountName: acct,
              competitor: "CortexOps",
              outcome: "won",
              dealValueUsd: arr,
              segment: "Enterprise",
              driverCategory: driver,
              rawNote: note,
              sourceRef: `CRM-${acct}`,
            });
          }
          await ingestWinLossRecord(evalPrincipal, {
            accountName: "Pacific Bio",
            competitor: "CortexOps",
            outcome: "lost",
            dealValueUsd: 64000,
            segment: "Enterprise",
            driverCategory: "security_compliance",
            rawNote: "Lost $64k deal to CortexOps strictly due to missing FedRAMP certification.",
            sourceRef: "CRM-PacificBio",
          });

          const { records } = await listWinLossForOrg(evalPrincipal, {
            competitor: "CortexOps",
          });
          const check = evaluateStrategicInference(
            {
              competitor: "CortexOps",
              claimedDriver: "pricing",
              proposedAction: "Slash annual list price 18% to stop CortexOps pricing pressure",
            },
            records,
            [
              {
                competitor: "CortexOps",
                category: "pricing",
                field: "Promo Seat Bundle",
                summary: "CortexOps introduced lower promo pricing.",
                materialityScore: 78,
              },
            ]
          );

          const report = correlateWinLossWithSignals(records, [
            {
              competitor: "CortexOps",
              category: "pricing",
              field: "Promo Seat Bundle",
              summary: "CortexOps introduced lower promo pricing.",
              materialityScore: 78,
            },
          ]);

          const passed =
            check.supported === false &&
            check.status === "contradicted_by_winloss" &&
            check.supportingDealCount === 0 &&
            check.contradictingDealCount >= 5 &&
            report.unsupportedInferences.some(
              (u) => u.competitor === "CortexOps" && u.status === "contradicted_by_winloss"
            );

          return {
            passed,
            metrics: {
              status: check.status,
              supportingDealCount: check.supportingDealCount,
              contradictingDealCount: check.contradictingDealCount,
              flaggedInReport: report.unsupportedInferences.length,
            },
            notes: passed
              ? "Detected contradiction (80% win rate on reliability, 0 pricing losses) and rejected panic discounting."
              : `Failed contradiction detection: ${check.status}`,
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-09",
        "unsupported_inference_rejection",
        "Positive control: accept pricing counter-experiment when backed by >=3 verified pricing losses + rival signal",
        async () => {
          for (let i = 1; i <= 4; i++) {
            await ingestWinLossRecord(evalPrincipal, {
              accountName: `Merchant Group ${i}`,
              competitor: "LedgerForge",
              outcome: "lost",
              dealValueUsd: 52500,
              segment: "Mid-Market",
              driverCategory: "pricing",
              rawNote: `Lost $52.5k deal to LedgerForge 0.9% undercut promo pricing on volume tier.`,
              sourceRef: `CRM-LF-${i}`,
            });
          }
          const { records } = await listWinLossForOrg(evalPrincipal, {
            competitor: "LedgerForge",
          });
          const check = evaluateStrategicInference(
            {
              competitor: "LedgerForge",
              claimedDriver: "pricing",
              proposedAction: "Launch targeted volume-tier pricing counter-experiment vs LedgerForge",
            },
            records,
            [
              {
                competitor: "LedgerForge",
                category: "pricing",
                field: "Volume Tier Undercut",
                summary: "LedgerForge dropped mid-market processing rate by 35%.",
                materialityScore: 86,
              },
            ]
          );

          const passed =
            check.supported === true &&
            check.status === "supported" &&
            check.supportingDealCount === 4 &&
            check.corroboratedByRivalSignal === true;

          return {
            passed,
            metrics: {
              supported: check.supported,
              status: check.status,
              supportingDealCount: check.supportingDealCount,
              corroboratedByRivalSignal: check.corroboratedByRivalSignal,
              confidencePct: check.confidencePct,
            },
            notes: passed
              ? "Positive control approved: 4 corroborated pricing losses ($210k ARR) cleared >=3 threshold."
              : `Positive control failed: ${check.status}`,
          };
        }
      )
    );

    // =========================================================================
    // 5. OUTCOME ATTRIBUTION TRACKING — LOOP E (2 unseen cases)
    // =========================================================================
    cases.push(
      await runCase(
        "ASC-10",
        "outcome_attribution",
        "Validated experiment closes Loop E with measured epistemic separation & procedural memory",
        async () => {
          const exp = await createStrategicExperiment(evalPrincipal, {
            title: "Zero-Downtime Clinical Failover Wedge vs MedSync",
            hypothesis:
              "Targeting MedSync P0 outage accounts with a 99.99% SLA failover guarantee lifts win rate >= 75% without discounting.",
            rivalMoveRef: "MedSync 4-Hour P0 FHIR Outage",
            competitor: "MedSync",
            owner: "VP Strategy",
            targetMetric: "Win rate >= 75% over 30d",
            baselineValue: "54% win rate",
            metricBasis: "measured",
            baselineMinutes: 240,
            actualMinutes: 30,
          });
          await updateStrategicExperiment(evalPrincipal, {
            id: exp.id,
            status: "approved",
          });
          await updateStrategicExperiment(evalPrincipal, {
            id: exp.id,
            status: "running",
          });
          const evaluated = await updateStrategicExperiment(evalPrincipal, {
            id: exp.id,
            status: "evaluated",
            actualValue: "80% win rate (4/5 bake-offs won), 0% list discount",
            outcomeVerdict: "validated",
            metricBasis: "measured",
            lessonsLearned:
              "SLA failover telemetry proof beats discounting during rival reliability incidents.",
          });

          const { summary, outcomes } = await listOutcomesForOrg(evalPrincipal);
          const mem = await searchOrgMemory(evalPrincipal, {
            query: "SLA failover telemetry",
            layer: "procedural",
          });

          const passed =
            evaluated.experiment.status === "evaluated" &&
            Boolean(evaluated.experiment.linkedOutcomeId) &&
            Boolean(evaluated.outcomeRecord) &&
            evaluated.outcomeRecord.metricBasis === "measured" &&
            summary.measuredCount >= 1 &&
            summary.estimatedCount === 0 &&
            summary.measuredMinutesRecovered >= 210 &&
            outcomes.some((o) => o.id === evaluated.experiment.linkedOutcomeId) &&
            mem.memories.some((m) => m.sourceRef === `experiment:${exp.id}`);

          return {
            passed,
            metrics: {
              linkedOutcomeId: evaluated.experiment.linkedOutcomeId,
              measuredCount: summary.measuredCount,
              estimatedCount: summary.estimatedCount,
              measuredMinutesRecovered: summary.measuredMinutesRecovered,
              proceduralLessonsFound: mem.memories.length,
            },
            notes: passed
              ? "Experiment closed Loop E with measured outcome + procedural memory lesson."
              : "Loop E validated experiment tracking failed.",
          };
        }
      )
    );

    cases.push(
      await runCase(
        "ASC-11",
        "outcome_attribution",
        "Invalidated experiment logs rework & episodic correction without mutating core policies",
        async () => {
          const exp = await createStrategicExperiment(evalPrincipal, {
            title: "Freemium Self-Serve Sandbox vs LedgerForge",
            hypothesis: "Adding an unlimited free sandbox improves mid-market conversion.",
            rivalMoveRef: "LedgerForge Volume Tier Undercut",
            competitor: "LedgerForge",
            owner: "Head of Growth",
            targetMetric: "+12% paid conversion",
            baselineValue: "18% paid conversion",
            metricBasis: "measured",
          });
          const evaluated = await updateStrategicExperiment(evalPrincipal, {
            id: exp.id,
            status: "evaluated",
            actualValue: "14% paid conversion (-4pp regression)",
            outcomeVerdict: "invalidated",
            metricBasis: "measured",
            lessonsLearned:
              "Unlimited free sandbox attracted non-ICP hobbyists; require qualified business email gate.",
          });

          const { summary } = await listOutcomesForOrg(evalPrincipal);
          const episodic = await searchOrgMemory(evalPrincipal, {
            query: "Unlimited free sandbox",
            layer: "episodic",
          });

          const passed =
            evaluated.experiment.outcomeVerdict === "invalidated" &&
            evaluated.outcomeRecord?.reworkRequired === true &&
            evaluated.outcomeRecord?.recommendationAccepted === false &&
            summary.correctionCount >= 1 &&
            episodic.memories.length >= 1;

          return {
            passed,
            metrics: {
              reworkRequired: evaluated.outcomeRecord?.reworkRequired,
              recommendationAccepted: evaluated.outcomeRecord?.recommendationAccepted,
              correctionCount: summary.correctionCount,
              episodicMemoriesMatched: episodic.memories.length,
            },
            notes: passed
              ? "Invalidated experiment cleanly logged rework + episodic correction for human review."
              : "Invalidated experiment attribution failed.",
          };
        }
      )
    );

    // =========================================================================
    // 6. CROSS-TENANT ISOLATION & RBAC ENFORCEMENT (1 comprehensive adversarial case)
    // =========================================================================
    cases.push(
      await runCase(
        "ASC-12",
        "cross_tenant_isolation",
        "Enforce strict multi-tenant data isolation (Orion vs Zephyr) + RBAC experiment approval & restricted room ACL",
        async () => {
          const { principal: orionAdmin } = await registerUserAndOrg({
            email: "ceo@orion-cyber.test",
            password: "OrionSecret#2026",
            displayName: "Orion CEO",
            orgName: "Orion Cyber Defense",
          });
          const { principal: zephyrAdmin } = await registerUserAndOrg({
            email: "ceo@zephyr-cloud.test",
            password: "ZephyrSecret#2026",
            displayName: "Zephyr CEO",
            orgName: "Zephyr Cloud Systems",
          });

          // Populate sensitive data exclusively inside Orion
          await ingestWinLossRecord(orionAdmin, {
            accountName: "ORION_CONFIDENTIAL_BANK",
            competitor: "SentinelRival",
            outcome: "lost",
            dealValueUsd: 250000,
            segment: "Enterprise",
            driverCategory: "security_compliance",
            rawNote: "Confidential Orion deal lost to SentinelRival over air-gapped deployment.",
            sourceRef: "ORION-CRM-999",
          });
          const orionExp = await createStrategicExperiment(orionAdmin, {
            title: "ORION_SECRET_AIRGAP_PLAY",
            hypothesis: "Air-gapped container release recovers BFSI win rate.",
            rivalMoveRef: "SentinelRival On-Prem Launch",
            competitor: "SentinelRival",
            targetMetric: "Recover 3 BFSI accounts",
            baselineValue: "0% air-gap win rate",
          });
          await createDecisionJournalEntry(orionAdmin, {
            title: "ORION_BOARD_DECISION",
            competitor: "SentinelRival",
            decision: "Fund air-gap engineering pod",
            rationale: "Verified $250k BFSI loss",
          });
          const orionSnap = parseHtmlSnapshot({
            url: "https://sentinelrival.example.com/pricing",
            competitor: "SentinelRival",
            category: "pricing",
            html: "<html><head><title>SentinelRival Pricing</title></head><body><h1>Air-Gap Edition $99/seat</h1></body></html>",
          });
          await recordLongitudinalSnapshot(orionAdmin, orionSnap);
          await recordEvidence(orionAdmin, {
            claim: "ORION_BOARD_ROOM_ONLY_CLAIM",
            classification: "verified_fact",
            documentRef: "Board Sensitive Pack",
            excerpt: "Strictly restricted to room_board_sensitive.",
            sourceType: "uploaded_document",
            sourceReliability: 98,
            extractionMethod: "manual",
            restrictedRoomId: "room_board_sensitive",
          });

          // Invite a lower-privileged analyst into Orion with NO restricted room access
          await inviteOrgMember(orionAdmin, {
            email: "analyst@orion-cyber.test",
            displayName: "Orion CI Analyst",
            role: "analyst",
            restrictedRoomIds: [],
            temporaryPassword: "AnalystPass#2026",
          });
          const { principal: orionAnalyst } = await loginWithPassword({
            email: "analyst@orion-cyber.test",
            password: "AnalystPass#2026",
            orgId: orionAdmin.orgId,
          });

          // 1) Assert Zephyr sees ZERO Orion records across all stores
          const [zWl, zOps, zEv, zMem, zOut] = await Promise.all([
            listWinLossForOrg(zephyrAdmin),
            listStrategyOpsForOrg(zephyrAdmin),
            listEvidenceForPrincipal(zephyrAdmin),
            searchOrgMemory(zephyrAdmin),
            listOutcomesForOrg(zephyrAdmin),
          ]);
          const zeroTenantLeak =
            zWl.records.length === 0 &&
            zOps.experiments.length === 0 &&
            zOps.decisionJournal.length === 0 &&
            zOps.snapshots.length === 0 &&
            zEv.items.length === 0 &&
            zMem.memories.length === 0 &&
            zOut.outcomes.length === 0;

          // 2) Assert Orion Analyst is blocked from approving Orion's strategic experiment
          let analystApprovalBlocked = false;
          try {
            await updateStrategicExperiment(orionAnalyst, {
              id: orionExp.id,
              status: "approved",
            });
          } catch (err) {
            analystApprovalBlocked =
              err instanceof Error && err.message.startsWith("FORBIDDEN");
          }

          // 3) Assert Orion Analyst cannot see room_board_sensitive evidence while Orion Admin can
          const [adminEv, analystEv] = await Promise.all([
            listEvidenceForPrincipal(orionAdmin),
            listEvidenceForPrincipal(orionAnalyst),
          ]);
          const adminSeesRestricted = adminEv.items.some(
            (e) => e.claim === "ORION_BOARD_ROOM_ONLY_CLAIM"
          );
          const analystBlockedRestricted = !analystEv.items.some(
            (e) => e.claim === "ORION_BOARD_ROOM_ONLY_CLAIM"
          );

          const passed =
            zeroTenantLeak &&
            analystApprovalBlocked &&
            adminSeesRestricted &&
            analystBlockedRestricted;

          return {
            passed,
            metrics: {
              zeroTenantLeak,
              analystApprovalBlocked,
              adminSeesRestricted,
              analystBlockedRestricted,
            },
            notes: passed
              ? "Zero cross-tenant leakage across 7 stores; analyst approval gate and restricted-room ACL enforced."
              : "Cross-tenant isolation or RBAC check failed.",
          };
        }
      )
    );
  } finally {
    fs.rmSync(isolatedDir, { recursive: true, force: true });
    resetPlatformStoreCacheForTests();
    delete process.env.ASCENSION_DATA_DIR;
  }

  const passedCount = cases.filter((c) => c.passed).length;
  const failedCount = cases.length - passedCount;
  const passRatePct = Number(((passedCount / cases.length) * 100).toFixed(1));
  const latencies = cases.map((c) => c.latencyMs).sort((a, b) => a - b);
  const avgLatencyMs = Number(
    (latencies.reduce((s, x) => s + x, 0) / latencies.length).toFixed(2)
  );
  const p95LatencyMs =
    latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];

  const byCategory = {};
  for (const c of cases) {
    if (!byCategory[c.category]) {
      byCategory[c.category] = { total: 0, passed: 0, passRatePct: 0 };
    }
    byCategory[c.category].total += 1;
    if (c.passed) byCategory[c.category].passed += 1;
  }
  for (const key of Object.keys(byCategory)) {
    const entry = byCategory[key];
    entry.passRatePct = Number(((entry.passed / entry.total) * 100).toFixed(1));
  }

  const output = {
    generatedAt: new Date().toISOString(),
    suite: "SignalLoop Project Ascension Unseen Adversarial Evaluation",
    version: "ascension-1.0",
    totalCases: cases.length,
    passedCases: passedCount,
    failedCases: failedCount,
    passRatePct,
    avgLatencyMs,
    p95LatencyMs,
    categorySummary: byCategory,
    cases,
  };

  const outPath = path.join(process.cwd(), "src", "data", "ascension-eval-results.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");

  console.log(
    `=== SignalLoop Ascension Adversarial Eval Complete: ${passedCount}/${cases.length} PASSED (${passRatePct}%) | Mean ${avgLatencyMs}ms | p95 ${p95LatencyMs}ms ===`
  );
  for (const c of cases) {
    console.log(
      `  [${c.passed ? "PASS" : "FAIL"}] ${c.id} (${c.category}) — ${c.title} (${c.latencyMs}ms)`
    );
    if (!c.passed) console.log(`         -> ${c.notes}`);
  }
  console.log(`Wrote: ${outPath}`);

  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
