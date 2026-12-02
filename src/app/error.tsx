'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060A18] px-6 text-[#F8FAFC]">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2B4D] bg-[#0C1226] p-7">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
          SignalLoop Terminal · State Recovery
        </p>
        <h1 className="mt-2 text-2xl font-bold text-white">
          War-Room view encountered a fault
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {error.message || 'A transient rendering error was isolated. Your watchlist snapshots and company profile are safe.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#060A18] hover:bg-[#FBBF24]"
          >
            Reload Terminal View
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.href = '/';
            }}
            className="rounded-lg border border-[#1E2B4D] bg-[#060A18] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#131D3B]"
          >
            Return Home
          </button>
        </div>
      </div>
    </div>
  );
}
