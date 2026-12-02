import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060A18] px-6 text-[#F8FAFC]">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2B4D] bg-[#0C1226] p-8 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-[#F59E0B]">404 · SignalLoop</p>
        <h1 className="mt-2 text-2xl font-bold text-white">Terminal route not found</h1>
        <p className="mt-2 text-sm text-slate-400">
          Return to the SignalLoop Strategy Terminal to run competitive war-games.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#060A18] hover:bg-[#FBBF24]"
        >
          Back to SignalLoop
        </Link>
      </div>
    </div>
  );
}
