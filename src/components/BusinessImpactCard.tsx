'use client';

import { useState } from 'react';
import { Calculator, Clock, ShieldCheck, TrendingUp } from 'lucide-react';

export function BusinessImpactCard() {
  const [contestedDealsQtr, setContestedDealsQtr] = useState(45);
  const [avgAcvK, setAvgAcvK] = useState(60);

  const protectedArrK = Math.round(contestedDealsQtr * 4 * 0.065 * avgAcvK);
  const analystHoursSavedQtr = Math.round(contestedDealsQtr * 1.8 + 42);

  return (
    <section
      data-gsap-card
      className="rounded-2xl border border-[#1E2B4D] bg-[#0C1226]/90 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2B4D]/80 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FBBF24]">
            <Calculator className="h-3 w-3" />
            Competitive Win-Rate &amp; Strategy ROI
          </span>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Model Revenue Protected by Real-Time Counter-Positioning
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Estimate ARR defended when Sales &amp; Product act on verified competitor diffs + 3-agent war-gamed battlecards within hours instead of quarters.
          </p>
        </div>
        <div className="rounded-lg border border-[#1E2B4D] bg-[#060A18] px-3 py-1.5 text-right font-mono">
          <div className="text-[10px] uppercase text-slate-400">Signal-vs-Noise F1</div>
          <div className="text-sm font-semibold text-[#38BDF8] tabular-nums">
            100% F1 · 0% PR Noise
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Competitively Contested Deals / Quarter</span>
              <span className="font-mono font-semibold text-[#38BDF8] tabular-nums">
                {contestedDealsQtr} deals/qtr
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={200}
              step={5}
              value={contestedDealsQtr}
              onChange={(e) => setContestedDealsQtr(Number(e.target.value))}
              className="mt-2 w-full accent-[#38BDF8]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Average Deal ACV</span>
              <span className="font-mono font-semibold text-[#FBBF24] tabular-nums">
                ${avgAcvK}K
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={250}
              step={5}
              value={avgAcvK}
              onChange={(e) => setAvgAcvK(Number(e.target.value))}
              className="mt-2 w-full accent-[#F59E0B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
          <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
              <TrendingUp className="h-3.5 w-3.5 text-[#FBBF24]" />
              ARR Defended / Year
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#FBBF24] tabular-nums">
              ${(protectedArrK / 1000).toFixed(2)}M
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              At +6.5% competitive win-rate lift from trap-setting battlecards.
            </p>
          </div>

          <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
              <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
              Strategy Hours Saved
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#38BDF8] tabular-nums">
              {analystHoursSavedQtr} hrs/qtr
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Replaces manual pricing checks, Slack chatter synthesis &amp; board slide prep.
            </p>
          </div>

          <div className="rounded-xl border border-[#1E2B4D] bg-[#060A18]/90 p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Runway Discipline
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              3-Agent Vet
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Prevents knee-jerk price wars when runway or margin constraints tighten.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
