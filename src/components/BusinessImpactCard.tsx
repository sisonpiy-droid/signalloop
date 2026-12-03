'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { ImpactSummary } from '@/lib/platform/outcomes';
import type { MetricBasis, OutcomeRecord } from '@/lib/platform/types';

interface BusinessImpactCardProps {
  avgDetectionLatencyMs?: number | null;
  battlecardAdoptionCount?: number;
  verifiedChangesCount?: number;
  tenantRefreshKey?: number;
}

export function BusinessImpactCard({
  avgDetectionLatencyMs = null,
  battlecardAdoptionCount = 0,
  verifiedChangesCount = 0,
  tenantRefreshKey = 0,
}: BusinessImpactCardProps) {
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [outcomes, setOutcomes] = useState<OutcomeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline honest outcome logging fields
  const [category, setCategory] = useState('battlecard-adoption');
  const [metricBasis, setMetricBasis] = useState<MetricBasis>('measured');
  const [baselineMinutes, setBaselineMinutes] = useState('45');
  const [actualMinutes, setActualMinutes] = useState('10');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [actualOutcome, setActualOutcome] = useState('');
  const [accepted, setAccepted] = useState(true);

  const loadOutcomes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/outcomes', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          outcomes?: OutcomeRecord[];
          summary?: ImpactSummary;
        };
        setOutcomes(data.outcomes ?? []);
        setSummary(data.summary ?? null);
      }
    } catch {
      // Non-fatal UI fetch error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOutcomes();
  }, [loadOutcomes, tenantRefreshKey]);

  const handleLogOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expectedOutcome.trim() || !actualOutcome.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/outcomes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          metricBasis,
          recommendationAccepted: accepted,
          reworkRequired: !accepted,
          baselineMinutes: Number(baselineMinutes) || undefined,
          actualMinutes: Number(actualMinutes) || undefined,
          expectedOutcome: expectedOutcome.trim(),
          actualOutcome: actualOutcome.trim(),
        }),
      });
      const data = (await res.json()) as {
        summary?: ImpactSummary;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Failed to record outcome.');
      } else {
        setExpectedOutcome('');
        setActualOutcome('');
        setShowForm(false);
        await loadOutcomes();
      }
    } catch {
      setError('Network error reaching /api/outcomes.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalOutcomes = summary?.totalOutcomesLogged ?? 0;
  const measuredMinutes = summary?.measuredMinutesRecovered ?? 0;
  const estimatedMinutes = summary?.estimatedMinutesRecovered ?? 0;
  const acceptanceRate = summary?.acceptanceRatePct ?? null;

  return (
    <section
      data-gsap-card
      className="rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2B4D]/80 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/35 bg-[#34D399]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
            <ShieldCheck className="h-3 w-3" />
            Measured Impact &amp; Outcome Ledger (/api/outcomes)
          </span>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Verified Competitive Intelligence Operational Impact
          </h2>
          <p className="mt-0.5 text-xs text-slate-400 max-w-2xl">
            Driven strictly by measured poll latency, verified signals, battlecard adoptions, and logged outcomes.
            Zero fabricated ARR savings or synthetic ROI sliders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOutcomes()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E2B4D] bg-[#060A18] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-[#38BDF8]/50 transition"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-[#38BDF8]' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#060A18] hover:bg-[#7DD3FC] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Real Outcome
          </button>
        </div>
      </div>

      {/* 4 Honest KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
            <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
            Avg Detection Latency
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#38BDF8] tabular-nums">
            {avgDetectionLatencyMs !== null ? `${avgDetectionLatencyMs} ms` : 'No polls yet'}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {verifiedChangesCount} verified change event(s) captured across active monitors.
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
            <Clock className="h-3.5 w-3.5 text-[#34D399]" />
            Research Time Recovered
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#34D399] tabular-nums">
            {measuredMinutes > 0
              ? `${measuredMinutes} min`
              : totalOutcomes > 0 && estimatedMinutes > 0
                ? `${estimatedMinutes} min*`
                : '0 min'}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Measured: {measuredMinutes}m ({summary?.measuredCount ?? 0} log) · User-reported/est: {estimatedMinutes}m.
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#FBBF24]" />
            Useful Signal Rate
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#FBBF24] tabular-nums">
            {acceptanceRate !== null ? `${acceptanceRate}%` : 'Awaiting data'}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {summary?.acceptedRecommendations ?? 0} accepted / {summary?.rejectedRecommendations ?? 0} rejected across {totalOutcomes} outcome(s).
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
            <FileCheck2 className="h-3.5 w-3.5 text-[#A78BFA]" />
            Battlecard Adoption
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#A78BFA] tabular-nums">
            {battlecardAdoptionCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Recorded live deal adoptions &amp; Loop E outcome verifications.
          </p>
        </div>
      </div>

      {/* Inline Log Real Outcome Form */}
      {showForm && (
        <form
          onSubmit={handleLogOutcome}
          className="rounded-xl border border-[#2A3B66] bg-[#080E20] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">
              Record Verified Outcome (Loop E Attribution)
            </h3>
            <span className="font-mono text-[10px] text-slate-400">POST /api/outcomes</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="battlecard-adoption">Battlecard Adoption</option>
                <option value="signal-verification">Signal Verification</option>
                <option value="competitive-experiment">Competitive Experiment</option>
                <option value="research-automation">Research Time Saved</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Metric Basis
              </label>
              <select
                value={metricBasis}
                onChange={(e) => setMetricBasis(e.target.value as MetricBasis)}
                className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="measured">Measured (stopwatch / CRM)</option>
                <option value="user_reported">User Reported</option>
                <option value="estimated">Estimated</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Baseline Manual Mins
              </label>
              <input
                type="number"
                min={0}
                value={baselineMinutes}
                onChange={(e) => setBaselineMinutes(e.target.value)}
                className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Actual Mins w/ SignalLoop
              </label>
              <input
                type="number"
                min={0}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                className="w-full rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-2.5 py-1.5 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={expectedOutcome}
              onChange={(e) => setExpectedOutcome(e.target.value)}
              placeholder="Expected outcome (e.g., Catch competitor pricing hike before Q4 renewal)"
              className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
            />
            <input
              type="text"
              required
              value={actualOutcome}
              onChange={(e) => setActualOutcome(e.target.value)}
              placeholder="Actual observed outcome (e.g., Detected change in 1 poll, updated battlecard)"
              className="rounded-lg border border-[#1E2B4D] bg-[#0C1226] px-3 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="accent-[#34D399]"
              />
              Signal / recommendation was useful and accepted without rework
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-[#1E2B4D] px-3 py-1.5 text-xs text-slate-300 hover:bg-[#111A36]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#34D399] px-3.5 py-1.5 text-xs font-semibold text-[#060A18] hover:brightness-110 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Outcome
              </button>
            </div>
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
        </form>
      )}

      {/* Methodology Disclosure & Recent Outcomes */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2B4D]/70 pt-3 text-[11px] text-slate-400">
        <span>
          {summary?.policyDisclosure ||
            'Capacity recovered (minutes) is reported separately from cash savings. Measured logs are never blended with estimates or hypothetical projections.'}
        </span>
        {outcomes.length > 0 && (
          <span className="font-mono text-[10px] text-[#38BDF8]">
            Latest: {outcomes[0].category} ({outcomes[0].metricBasis}) · {outcomes[0].createdAt.slice(0, 10)}
          </span>
        )}
      </div>
    </section>
  );
}
