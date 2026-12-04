import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF7] px-6 text-[#111110]">
      <div className="w-full max-w-md rounded-[6px] border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
        <div className="h-[2px] w-full bg-[#C2410C]" />
        <div className="p-8 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C2410C] font-medium">
            404 · SignalLoop Desk
          </p>
          <h1 className="mt-2 font-display text-[24px] font-medium tracking-[-0.02em] text-[#111110]">
            Desk route not found
          </h1>
          <p className="mt-2 text-xs text-[#57534E] leading-relaxed">
            Return to the SignalLoop Competitive Intelligence Desk to monitor competitors and inspect market diffs.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#9A3412] transition"
          >
            Back to SignalLoop
          </Link>
        </div>
      </div>
    </div>
  );
}
