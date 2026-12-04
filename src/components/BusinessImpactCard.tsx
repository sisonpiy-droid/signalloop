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

  const inputCls =
    "w-full rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#111110] placeholder-[#78716C] focus:border-[#111110] focus:outline-none";

  return (
    <section
      data-gsap-card
      className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E2DC] bg-[#F3F2EE] px-5 py-3.5">
        <div>
          <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#78716C]">
            Measured Impact &amp; Outcome Ledger · /api/outcomes
          </div>
          <h2 className="mt-1 font-display text-[19px] font-medium text-[#111110]">
            Verified Competitive Intelligence Operational Impact
          </h2>
          <p className="mt-0.5 text-xs text-[#57534E] max-w-2xl">
            Driven strictly by measured poll latency, verified signals, battlecard adoptions, and logged outcomes.
            Zero fabricated ARR savings or synthetic ROI sliders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOutcomes()}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11px] text-[#57534E] hover:bg-[#FAFAF7] hover:text-[#111110] transition"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-[#C2410C]' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Real Outcome
          </button>
        </div>
      </div>

      {/* 4 Honest KPI Columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E2DC]">
        <div className="p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
            <Activity className="h-3.5 w-3.5 text-[#57534E]" />
            Avg Detection Latency
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111110] tabular-nums">
            {avgDetectionLatencyMs !== null ? `${avgDetectionLatencyMs} ms` : 'No polls yet'}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">
            {verifiedChangesCount} verified change event(s) captured across active monitors.
          </p>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
            <Clock className="h-3.5 w-3.5 text-[#166534]" />
            Research Time Recovered
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#166534] tabular-nums">
            {measuredMinutes > 0
              ? `${measuredMinutes} min`
              : totalOutcomes > 0 && estimatedMinutes > 0
                ? `${estimatedMinutes} min*`
                : '0 min'}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">
            Measured: {measuredMinutes}m ({summary?.measuredCount ?? 0} log) · User-reported/est: {estimatedMinutes}m.
          </p>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#57534E]" />
            Useful Signal Rate
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111110] tabular-nums">
            {acceptanceRate !== null ? `${acceptanceRate}%` : 'Awaiting data'}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">
            {summary?.acceptedRecommendations ?? 0} accepted / {summary?.rejectedRecommendations ?? 0} rejected across {totalOutcomes} outcome(s).
          </p>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#78716C]">
            <FileCheck2 className="h-3.5 w-3.5 text-[#C2410C]" />
            Battlecard Adoption
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#C2410C] tabular-nums">
            {battlecardAdoptionCount}
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">
            Recorded live deal adoptions &amp; Loop E outcome verifications.
          </p>
        </div>
      </div>

      {/* Inline Log Real Outcome Form */}
      {showForm && (
        <form
          onSubmit={handleLogOutcome}
          className="border-t border-[#E5E2DC] bg-[#FAFAF7] p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#111110]">
              Record Verified Outcome (Loop E Attribution)
            </h3>
            <span className="font-mono text-[10px] text-[#78716C]">POST /api/outcomes</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#57534E] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                <option value="battlecard-adoption">Battlecard Adoption</option>
                <option value="signal-verification">Signal Verification</option>
                <option value="competitive-experiment">Competitive Experiment</option>
                <option value="research-automation">Research Time Saved</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#57534E] mb-1">
                Metric Basis
              </label>
              <select
                value={metricBasis}
                onChange={(e) => setMetricBasis(e.target.value as MetricBasis)}
                className={inputCls}
              >
                <option value="measured">Measured (stopwatch / CRM)</option>
                <option value="user_reported">User Reported</option>
                <option value="estimated">Estimated</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#57534E] mb-1">
                Baseline Manual Mins
              </label>
              <input
                type="number"
                min={0}
                value={baselineMinutes}
                onChange={(e) => setBaselineMinutes(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#57534E] mb-1">
                Actual Mins w/ SignalLoop
              </label>
              <input
                type="number"
                min={0}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                className={`${inputCls} font-mono`}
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
              className={inputCls}
            />
            <input
              type="text"
              required
              value={actualOutcome}
              onChange={(e) => setActualOutcome(e.target.value)}
              placeholder="Actual observed outcome (e.g., Detected change in 1 poll, updated battlecard)"
              className={inputCls}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#57534E]">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="accent-[#166534]"
              />
              Signal / recommendation was useful and accepted without rework
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#57534E] hover:bg-[#F3F2EE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Outcome
              </button>
            </div>
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
        </form>
      )}

      {/* Methodology Disclosure & Recent Outcomes */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DC] bg-[#FAFAF7] px-5 py-2.5 text-[11px] text-[#78716C]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#166534] shrink-0" />
          {summary?.policyDisclosure ||
            'Capacity recovered (minutes) is reported separately from cash savings. Measured logs are never blended with estimates or hypothetical projections.'}
        </span>
        {outcomes.length > 0 && (
          <span className="font-mono text-[10px] text-[#57534E]">
            Latest: {outcomes[0].category} ({outcomes[0].metricBasis}) · {outcomes[0].createdAt.slice(0, 10)}
          </span>
        )}
      </div>
    </section>
  );
}
