'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF7] px-6 text-[#111110]">
      <div className="w-full max-w-md rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="h-[2px] w-full bg-[#C2410C]" />
        <div className="p-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C2410C] font-medium">
            SignalLoop Desk · State Recovery
          </p>
          <h1 className="mt-2 font-display text-[24px] font-medium tracking-[-0.02em] text-[#111110]">
            Desk view encountered a fault
          </h1>
          <p className="mt-2 text-xs text-[#57534E] leading-relaxed">
            {error.message || 'A transient rendering error was isolated. Your watchlist snapshots and company profile are safe.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
            >
              Reload Desk View
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.href = '/';
              }}
              className="rounded-[6px] border border-[#E5E2DC] bg-[#FAFAF7] px-4 py-2 text-xs font-medium text-[#111110] hover:bg-[#F3F2EE] transition"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
