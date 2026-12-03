import { runSignalLoop } from "@/lib/agent/engine";
import { DEFAULT_EMPTY_CONSTRAINTS } from "@/lib/agent/presets";
import "@/lib/agent/v3Handlers";
import { SignalLoopApp } from "@/components/SignalLoopApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Strict Empty-Workspace Policy: zero invented competitor developments, zero fake companies, zero fake signals.
  const initialConstraints = {
    ...DEFAULT_EMPTY_CONSTRAINTS,
    companyName: "Your Workspace",
    primaryKpi: "Competitive Win Rate & Net Revenue Retention",
    targetSegment: "Define your target ICP in Company Profile",
  };

  const initialResult = await runSignalLoop({
    constraints: initialConstraints,
    snapshots: [],
  });

  return (
    <SignalLoopApp
      initialResult={initialResult}
      initialPresetId="custom"
    />
  );
}
