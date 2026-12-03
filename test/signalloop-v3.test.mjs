import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { MARKET_PRESETS } from "../src/lib/agent/presets.ts";
import { COMPANY_STARTER_TEMPLATES, DEFAULT_WATCHLIST } from "../src/lib/workspace-storage.ts";
import {
  layeredRetrieve,
  diffLayeredSnapshots,
} from "../src/lib/agent/layeredFetch.ts";
import {
  addCompetitor,
  generateOrUpdateBattlecard,
  generateWeeklyIntelligenceDigest,
  listBattlecards,
  listCompetitorsWorkspace,
  pollCompetitorSources,
  recordBattlecardAdoption,
  saveCompanyProfile,
} from "../src/lib/agent/competitiveIntel.ts";
import {
  listSignalLoopIntegrations,
  SIGNALLOOP_PRIMARY_PROVIDERS,
} from "../src/lib/agent/ciIntegrations.ts";
import {
  registerSignalLoopV3Handlers,
  runCompetitiveIntelligenceControlLoop,
  SIGNALLOOP_V3_HANDLER_KEYS,
} from "../src/lib/agent/v3Handlers.ts";
import { ingestWinLossCsv, listWinLossForOrg } from "../src/lib/agent/winLossEngine.ts";
import { createStrategicExperiment, listStrategyOpsForOrg } from "../src/lib/agent/experiments.ts";
import { registerUserAndOrg } from "../src/lib/platform/auth.ts";
import {
  controlRunLifecycle,
  executeControlPlaneRun,
  listRegisteredStepHandlers,
} from "../src/lib/platform/controlPlane.ts";
import { closeDatabase } from "../src/lib/platform/db.ts";
import { listEvidenceForPrincipal } from "../src/lib/platform/evidence.ts";
import {
  GOOGLE_PROVIDER_ROUTING,
  normalizeGoogleModelId,
  VERIFIED_GOOGLE_MODELS,
} from "../src/lib/platform/openrouter.ts";
import { listOutcomesForOrg } from "../src/lib/platform/outcomes.ts";
import { resetPlatformStoreCacheForTests } from "../src/lib/platform/store.ts";

async function withIsolatedWorkspace(fn) {
  const dir = path.join(
    os.tmpdir(),
    `signalloop-v3-${crypto.randomBytes(5).toString("hex")}`
  );
  fs.mkdirSync(dir, { recursive: true });
  const prevDir = process.env.ASCENSION_DATA_DIR;
  const prevLoopback = process.env.ASCENSION_TEST_LOOPBACK;
  process.env.ASCENSION_DATA_DIR = dir;
  process.env.ASCENSION_TEST_LOOPBACK = "1";
  resetPlatformStoreCacheForTests();
  try {
    return await fn();
  } finally {
    resetPlatformStoreCacheForTests();
    await closeDatabase().catch(() => {});
    if (prevDir === undefined) delete process.env.ASCENSION_DATA_DIR;
    else process.env.ASCENSION_DATA_DIR = prevDir;
    if (prevLoopback === undefined) delete process.env.ASCENSION_TEST_LOOPBACK;
    else process.env.ASCENSION_TEST_LOOPBACK = prevLoopback;
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // Ignore Windows temp WAL lock jitter
    }
  }
}

async function startFixtureServer() {
  let pricingVersion = "v1";
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");

    if (reqUrl.pathname === "/pricing") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      if (pricingVersion === "v1") {
        res.end(`<!doctype html>
          <html>
            <head>
              <title>RivalOps Pricing</title>
              <meta property="og:title" content="RivalOps Transparent Pricing" />
              <script type="application/ld+json">
                {"@context":"https://schema.org","@type":"SoftwareApplication","name":"RivalOps","offers":{"@type":"Offer","price":"19","priceCurrency":"USD"}}
              </script>
              <script nonce="abc12345">window.__BUILD_ID__="build-1001";</script>
            </head>
            <body>
              <h1>Simple Pricing for Engineering Teams</h1>
              <p>Pro Plan: $19/seat/month with unlimited workflows and OAuth login.</p>
              <p>Team Plan: $39/seat/month with priority support.</p>
              <footer>Updated 2026-12-01T10:00:00Z</footer>
            </body>
          </html>`);
        return;
      }

      if (pricingVersion === "v1-noise") {
        // Only nonce, build hash, and footer ISO timestamp changed — semantically identical!
        res.end(`<!doctype html>
          <html>
            <head>
              <title>RivalOps Pricing</title>
              <meta property="og:title" content="RivalOps Transparent Pricing" />
              <script type="application/ld+json">
                {"@context":"https://schema.org","@type":"SoftwareApplication","name":"RivalOps","offers":{"@type":"Offer","price":"19","priceCurrency":"USD"}}
              </script>
              <script nonce="zzz99999">window.__BUILD_ID__="build-9999";</script>
            </head>
            <body>
              <h1>Simple Pricing for Engineering Teams</h1>
              <p>Pro Plan: $19/seat/month with unlimited workflows and OAuth login.</p>
              <p>Team Plan: $39/seat/month with priority support.</p>
              <footer>Updated 2026-12-02T14:55:22Z</footer>
            </body>
          </html>`);
        return;
      }

      // v2: real pricing hike + Enterprise SAML SSO & SOC 2 Type II tier gate
      res.end(`<!doctype html>
        <html>
          <head>
            <title>RivalOps Enterprise Pricing</title>
            <meta property="og:title" content="RivalOps Enterprise Pricing" />
            <script type="application/ld+json">
              {"@context":"https://schema.org","@type":"SoftwareApplication","name":"RivalOps","offers":{"@type":"Offer","price":"29","priceCurrency":"USD"}}
            </script>
          </head>
          <body>
            <h1>Enterprise Ready Pricing</h1>
            <p>Pro Plan: $29/seat/month (+52% increase).</p>
            <p>Enterprise Plan: $65/seat/month (50-seat minimum) required for SAML SSO, SCIM provisioning, Audit Logs, and SOC 2 Type II.</p>
            <p>AI Copilot add-on: $15/seat/month.</p>
          </body>
        </html>`);
      return;
    }

    if (reqUrl.pathname === "/rss.xml") {
      res.writeHead(200, { "Content-Type": "application/rss+xml; charset=utf-8" });
      res.end(`<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <title>RivalOps Changelog</title>
            <item>
              <title>Launched Enterprise SAML SSO and SOC 2 Type II Audit Controls</title>
              <link>http://127.0.0.1/changelog/enterprise-sso</link>
              <pubDate>Tue, 02 Dec 2026 09:00:00 GMT</pubDate>
              <description>SAML SSO and SCIM are now gated to the new 50-seat Enterprise tier.</description>
            </item>
          </channel>
        </rss>`);
      return;
    }

    if (reqUrl.pathname === "/cloudflare-waf") {
      res.writeHead(403, {
        "Content-Type": "text/html; charset=utf-8",
        Server: "cloudflare",
        "cf-mitigated": "challenge",
        "cf-ray": "8f2a1c90e123-SJC",
      });
      res.end(`<!doctype html><html><head><title>Attention Required! | Cloudflare</title></head><body><h1>Sorry, you have been blocked</h1><p>Cloudflare Ray ID: 8f2a1c90e123</p></body></html>`);
      return;
    }

    if (reqUrl.pathname === "/captcha-wall") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>Verify you are human</title></head><body><div class="g-recaptcha" data-sitekey="abc">Please complete the CAPTCHA challenge to continue.</div></body></html>`);
      return;
    }

    if (reqUrl.pathname === "/js-shell") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>App</title></head><body><div id="__next"></div><noscript>Please enable JavaScript to view this page.</noscript><script src="/app.js"></script></body></html>`);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    setPricingVersion(v) {
      pricingVersion = v;
    },
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test("V3 Strict Empty-Workspace Policy & Honest Integrations Vault: zero fake presets, companies, signals, or green connectors", async () => {
  assert.equal(MARKET_PRESETS.length, 0);
  assert.equal(COMPANY_STARTER_TEMPLATES.length, 0);
  assert.equal(DEFAULT_WATCHLIST.length, 0);

  await withIsolatedWorkspace(async () => {
    const reg = await registerUserAndOrg({
      email: "founder@cleanworkspace.test",
      password: "CleanWorkspace#2026",
      displayName: "Clean Founder",
      orgName: "Clean Workspace Labs",
    });

    const ws = await listCompetitorsWorkspace(reg.principal);
    assert.equal(ws.companyProfile, null);
    assert.equal(ws.competitors.length, 0);
    assert.equal(ws.timeline.length, 0);
    assert.equal(ws.pricingMatrix.length, 0);
    assert.equal(ws.featureMatrix.length, 0);
    assert.equal(ws.avgDetectionLatencyMs, null);
    assert.equal(ws.onboardingStatus.hasCompany, false);
    assert.equal(ws.onboardingStatus.hasCompetitors, false);

    const battlecards = await listBattlecards(reg.principal);
    assert.equal(battlecards.length, 0);

    const integrations = await listSignalLoopIntegrations(reg.principal);
    for (const provider of SIGNALLOOP_PRIMARY_PROVIDERS) {
      const conn = integrations.find((i) => i.provider === provider);
      assert.ok(conn, `Expected SignalLoop integration ${provider} to exist in catalog`);
      assert.equal(
        conn.status,
        "unconnected",
        `Integration ${provider} must start honestly unconnected, got ${conn.status}`
      );
    }
  });
});

test("V3 Google-Only OpenRouter Policy: enforces google/* models & Google provider pinning", () => {
  assert.equal(normalizeGoogleModelId("google/gemini-3.7-flash"), "google/gemini-3.7-flash");
  assert.equal(normalizeGoogleModelId(undefined, "default"), VERIFIED_GOOGLE_MODELS.default);
  assert.throws(() => normalizeGoogleModelId("openai/gpt-4o"), /POLICY_BLOCKED|Only Google models/i);
  assert.throws(() => normalizeGoogleModelId("anthropic/claude-3.5-sonnet"), /POLICY_BLOCKED|Only Google models/i);
  assert.deepEqual(GOOGLE_PROVIDER_ROUTING, {
    only: ["google-vertex", "google-ai-studio"],
    allow_fallbacks: false,
  });
});

test("V3 6-Layer Ethical Retrieval: real v1->noise->v2 diffing, RSS feed parsing, SSRF block, honest WAF/CAPTCHA & JS-shell reporting", async () => {
  const srv = await startFixtureServer();
  try {
    // 1. SSRF enforcement: without explicit loopback test opt-in, localhost and metadata IPs are blocked!
    const ssrfLocal = await layeredRetrieve(`${srv.baseUrl}/pricing`, {
      competitor: "RivalOps",
      sourceType: "pricing",
      allowLoopbackForLocalTest: false,
    });
    assert.equal(ssrfLocal.ok, false);
    assert.equal(ssrfLocal.healthStatus, "ssrf_blocked");

    const ssrfMeta = await layeredRetrieve("http://169.254.169.254/latest/meta-data", {
      competitor: "RivalOps",
      sourceType: "pricing",
    });
    assert.equal(ssrfMeta.ok, false);
    assert.equal(ssrfMeta.healthStatus, "ssrf_blocked");

    // 2. Real permitted webpage fetch v1 -> noise -> v2
    const prevLoopback = process.env.ASCENSION_TEST_LOOPBACK;
    process.env.ASCENSION_TEST_LOOPBACK = "1";
    try {
      srv.setPricingVersion("v1");
      const v1 = await layeredRetrieve(`${srv.baseUrl}/pricing`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(v1.ok, true);
      assert.equal(v1.healthStatus, "ok");
      assert.equal(v1.ethicalCompliance.captchaBypassed, false);
      assert.equal(v1.ethicalCompliance.paywallBypassed, false);
      assert.equal(v1.ethicalCompliance.authBypassed, false);
      assert.ok(v1.metadata.jsonLdTypes.includes("SoftwareApplication"));
      assert.ok(v1.snapshot?.extractedPrices.some((p) => p.includes("$19")));

      // Noise-only fetch (changed nonce + build hash + footer timestamp) -> identical hash & zero false alert!
      srv.setPricingVersion("v1-noise");
      const v1Noise = await layeredRetrieve(`${srv.baseUrl}/pricing`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(v1Noise.ok, true);
      assert.equal(
        v1Noise.contentHash,
        v1.contentHash,
        "Noise-stripped canonical hash must ignore nonces, build IDs & timestamps"
      );
      const noiseDiff = diffLayeredSnapshots(v1, v1Noise, "RivalOps", "pricing");
      assert.equal(noiseDiff.changed, false);

      // Material v2 change ($19 -> $29 + SAML SSO & SOC 2 Type II Enterprise gate)
      srv.setPricingVersion("v2");
      const v2 = await layeredRetrieve(`${srv.baseUrl}/pricing`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(v2.ok, true);
      assert.notEqual(v2.contentHash, v1.contentHash);
      const matDiff = diffLayeredSnapshots(v1, v2, "RivalOps", "pricing");
      assert.equal(matDiff.changed, true);
      assert.ok(matDiff.materialityScore >= 55, `Expected high materiality, got ${matDiff.materialityScore}`);
      assert.ok(matDiff.addedPrices.some((p) => p.includes("$29")));
      assert.ok(matDiff.addedCapabilities.includes("SAML SSO"));
      assert.ok(matDiff.addedCapabilities.includes("SOC 2"));
      assert.ok(matDiff.generatedSignals.length >= 1);

      // 3. Layer 4 RSS feed extraction
      const rss = await layeredRetrieve(`${srv.baseUrl}/rss.xml`, {
        competitor: "RivalOps",
        sourceType: "rss_feed",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(rss.ok, true);
      assert.equal(rss.layerUsed, "4_api_adapter");
      assert.equal(rss.metadata.feedItems.length, 1);
      assert.ok(rss.metadata.feedItems[0].title.includes("SAML SSO"));

      // 4. Honest Cloudflare 403 WAF reporting (never bypassed!)
      const waf = await layeredRetrieve(`${srv.baseUrl}/cloudflare-waf`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(waf.ok, false);
      assert.equal(waf.httpStatus, 403);
      assert.equal(waf.healthStatus, "blocked_waf");
      assert.equal(waf.layerUsed, "6_honest_health");
      assert.equal(waf.ethicalCompliance.captchaBypassed, false);
      assert.match(waf.honestNote, /WAF|Cloudflare|never attempts/i);

      // 5. Honest CAPTCHA wall reporting (never bypassed!)
      const cap = await layeredRetrieve(`${srv.baseUrl}/captcha-wall`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(cap.ok, false);
      assert.equal(cap.healthStatus, "blocked_captcha");
      assert.equal(cap.ethicalCompliance.captchaBypassed, false);

      // 6. JS-shell detection + Layer 3 custom Playwright/Browserless adapter hook
      const jsDegraded = await layeredRetrieve(`${srv.baseUrl}/js-shell`, {
        competitor: "RivalOps",
        sourceType: "website",
        allowLoopbackForLocalTest: true,
      });
      assert.equal(jsDegraded.jsShellDetected, true);
      assert.equal(jsDegraded.healthStatus, "degraded_js_shell");

      const jsRendered = await layeredRetrieve(`${srv.baseUrl}/js-shell`, {
        competitor: "RivalOps",
        sourceType: "pricing",
        allowLoopbackForLocalTest: true,
        customBrowserRenderer: async (target) => ({
          ok: true,
          adapter: "custom",
          finalUrl: target,
          status: 200,
          html: "<html><head><title>Rendered Pricing</title></head><body><h1>Rendered Tier</h1><p>Scale Plan $49/seat/month with Audit Logs and SOC 2.</p></body></html>",
        }),
      });
      assert.equal(jsRendered.ok, true);
      assert.equal(jsRendered.layerUsed, "3_browser_render");
      assert.equal(jsRendered.healthStatus, "ok");
      assert.ok(jsRendered.snapshot?.extractedPrices.some((p) => p.includes("$49")));
    } finally {
      if (prevLoopback === undefined) delete process.env.ASCENSION_TEST_LOOPBACK;
      else process.env.ASCENSION_TEST_LOOPBACK = prevLoopback;
    }
  } finally {
    await srv.close();
  }
});

test("V3 End-to-End Competitive Intelligence Lifecycle: onboarding -> live poll v1/v2 -> timeline -> matrix -> battlecards -> digest -> CSV win-loss -> V3 control-plane loop with approval gate", async () => {
  const srv = await startFixtureServer();
  try {
    await withIsolatedWorkspace(async () => {
      registerSignalLoopV3Handlers();
      const registered = listRegisteredStepHandlers();
      for (const key of SIGNALLOOP_V3_HANDLER_KEYS) {
        assert.ok(registered.includes(key), `V3 handler ${key} must be registered`);
      }

      const reg = await registerUserAndOrg({
        email: "vp@northstar.test",
        password: "Northstar#2026",
        displayName: "VP Strategy",
        orgName: "Northstar Ops",
      });

      // Step 1: Onboard Own Company
      await saveCompanyProfile(reg.principal, {
        companyName: "Northstar Ops",
        domain: "northstar.example.com",
        stage: "Series A",
        priority: "Balanced",
        runwayMonths: 20,
        teamSize: 32,
        primaryKpi: "Mid-Market Competitive Win Rate",
        targetSegment: "Mid-Market DevOps Teams",
        pricingSummary: "$22/seat flat with SAML SSO included",
        capabilities: ["SAML SSO", "SOC 2", "Audit Logs", "API"],
      });

      // Step 2 & 3: Add Competitor with live pricing + Cloudflare WAF source
      const comp = await addCompetitor(reg.principal, {
        name: "RivalOps",
        domain: "rivalops.example.com",
        tier: "direct",
        allowLoopbackForLocalTest: true,
        sources: [
          {
            sourceType: "pricing",
            url: `${srv.baseUrl}/pricing`,
            label: "RivalOps Pricing",
          },
          {
            sourceType: "reviews",
            url: `${srv.baseUrl}/cloudflare-waf`,
            label: "RivalOps G2 Reviews (WAF)",
          },
        ],
      });

      // Step 4a: First poll captures v1 baseline + honest WAF block
      srv.setPricingVersion("v1");
      const poll1 = await pollCompetitorSources(reg.principal, {
        competitorId: comp.id,
        allowLoopbackForLocalTest: true,
        autoRefreshBattlecards: false,
      });
      assert.equal(poll1.polledCount, 2);
      assert.equal(poll1.materialChangesCount, 0);
      assert.equal(poll1.blockedCount, 1);

      // Step 4b: Second poll against v2 detects material pricing hike + Enterprise SSO gate!
      srv.setPricingVersion("v2");
      const poll2 = await pollCompetitorSources(reg.principal, {
        competitorId: comp.id,
        allowLoopbackForLocalTest: true,
        autoRefreshBattlecards: true,
      });
      assert.equal(poll2.materialChangesCount, 1);
      assert.equal(poll2.blockedCount, 1);

      const ws = await listCompetitorsWorkspace(reg.principal);
      assert.equal(ws.onboardingStatus.hasVerifiedChanges, true);
      assert.equal(ws.timeline.length, 1);
      assert.ok(ws.timeline[0].evidenceId.startsWith("EV-"));
      assert.equal(ws.sourceHealthSummary.ok, 1);
      assert.equal(ws.sourceHealthSummary.blockedWaf, 1);
      assert.ok(ws.avgDetectionLatencyMs !== null && ws.avgDetectionLatencyMs >= 0);

      // Pricing & Feature matrices reflect real observed snapshots
      const rivalPricingRow = ws.pricingMatrix.find((r) => r.entityName === "RivalOps");
      assert.ok(rivalPricingRow);
      assert.ok(rivalPricingRow.pricingTokens.some((t) => t.includes("$29")));

      const ssoFeatureRow = ws.featureMatrix.find((r) => r.capability === "SAML SSO");
      assert.ok(ssoFeatureRow);
      assert.equal(ssoFeatureRow.ownCompanyHas, true);
      assert.equal(ssoFeatureRow.competitors.RivalOps, "observed");

      // Step 5: CSV/Gong Win-Loss Import + Evidence-Backed Battlecard + Adoption Loop E
      const csvImport = await ingestWinLossCsv(
        reg.principal,
        [
          "account_name,competitor,outcome,deal_value,loss_reason,notes",
          "Acme Corp,RivalOps,won,85000,pricing,Buyer switched after RivalOps raised Pro to $29 and gated SSO",
          "Beta Systems,RivalOps,lost,60000,missing_feature,Buyer asked for AI Copilot add-on",
        ].join("\n"),
        "gong_export"
      );
      assert.equal(csvImport.ingested.length, 2);

      const wlData = await listWinLossForOrg(reg.principal);
      assert.equal(wlData.records.length, 2);

      const bc = await generateOrUpdateBattlecard(reg.principal, comp.id, {
        disableLiveLlm: true,
      });
      assert.equal(bc.evidenceStatus, "verified");
      assert.ok(bc.citedEvidenceIds.length >= 1);
      assert.ok(bc.pricingComparison.includes("$29"));
      assert.equal(bc.winLossSummary.wins, 1);
      assert.equal(bc.winLossSummary.losses, 1);
      assert.equal(bc.winLossSummary.winRatePct, 50);

      // Record real battlecard adoption into Loop E
      const adopted = await recordBattlecardAdoption(reg.principal, bc.id, {
        dealContext: "Mid-market Q4 bake-off vs RivalOps",
        minutesSaved: 40,
        helpful: true,
      });
      assert.equal(adopted.battlecard.adoptionCount, 1);
      assert.ok(adopted.outcomeId);

      // Generate Weekly Intelligence Digest (real verified changes + honest WAF alert)
      const digest = await generateWeeklyIntelligenceDigest(reg.principal);
      assert.equal(digest.verifiedChangesCount, 1);
      assert.equal(digest.sourcesHealthy, 1);
      assert.equal(digest.sourcesBlockedWafOrCaptcha, 1);
      assert.ok(digest.markdown.includes("RivalOps"));
      assert.ok(digest.markdown.includes("blocked_waf"));

      // Strategic Experiment explicitly distinguishes causalDesign & confounders
      const exp = await createStrategicExperiment(reg.principal, {
        title: "Mid-Market SSO Migration Fast-Track Split Test",
        hypothesis: "Offering free SSO migration to RivalOps prospects lifts bake-off win rate by +12%",
        competitor: "RivalOps",
        rivalMoveRef: ws.timeline[0].diffSummary,
        owner: "VP Strategy",
        targetMetric: "Bake-off win rate >= 65%",
        baselineValue: "50% win rate",
        causalDesign: "controlled_split",
        confounders: ["Q4 budget flush"],
      });
      assert.equal(exp.causalDesign, "controlled_split");
      assert.deepEqual(exp.confounders, ["Q4 budget flush"]);

      // Step 6: Execute Full 5-Step V3 Control-Plane Loop with Real Handlers + Approval Gate!
      const created = await runCompetitiveIntelligenceControlLoop(reg.principal, {
        objective: "Monitor RivalOps pricing, war-game counterplay, update battlecard, and queue experiment",
        competitorId: comp.id,
        competitorName: comp.name,
        sourceId: comp.sources[0].id,
        targetUrl: comp.sources[0].url,
        sourceType: "pricing",
        approvalRequired: true,
        includeOutcomeStep: true,
        disableLiveLlm: true,
        allowLoopbackForLocalTest: true,
        baselineMinutes: 45,
        actualMinutes: 8,
        metricBasis: "measured",
      });

      const firstExec = await executeControlPlaneRun(created.run.id, "test-worker-1");
      assert.equal(
        firstExec.state,
        "awaiting_approval",
        `Expected 5-step V3 loop to pause at approval gate before step 5, got ${firstExec.state}`
      );
      assert.equal(firstExec.steps[0].status, "completed"); // sl.observe_source
      assert.equal(firstExec.steps[1].status, "completed"); // sl.diff_and_classify
      assert.equal(firstExec.steps[2].status, "completed"); // sl.investigate_implications
      assert.equal(firstExec.steps[3].status, "completed"); // sl.update_battlecard
      assert.equal(firstExec.steps[4].status, "awaiting_approval"); // sl.record_experiment_outcome

      // Approve step 5 and resume execution
      await controlRunLifecycle(reg.principal, created.run.id, "approve", "Approved by VP Strategy");
      const finalExec = await executeControlPlaneRun(created.run.id, "test-worker-1");
      assert.equal(finalExec.state, "completed");
      assert.equal(finalExec.steps[4].status, "completed");

      const ops = await listStrategyOpsForOrg(reg.principal);
      assert.ok(ops.experiments.length >= 2, "Control-plane step 5 should create real StrategicExperiment");

      const outcomesRes = await listOutcomesForOrg(reg.principal);
      assert.ok(outcomesRes.outcomes.length >= 2, "Expected battlecard adoption + control-plane outcome logged");

      const evidenceRes = await listEvidenceForPrincipal(reg.principal);
      assert.ok(evidenceRes.items.length >= 3, "Expected real evidence ledger entries persisted");
    });
  } finally {
    await srv.close();
  }
});
