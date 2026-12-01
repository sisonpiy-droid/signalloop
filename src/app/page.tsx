import { runSignalLoop } from "@/lib/agent/engine";
import { MARKET_PRESETS } from "@/lib/agent/presets";
import { SignalLoopApp } from "@/components/SignalLoopApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const defaultPreset = MARKET_PRESETS[0];
  const initialResult = await runSignalLoop({
    presetId: defaultPreset.id,
    constraints: defaultPreset.constraints,
    snapshots: defaultPreset.snapshots,
  });

  return (
    <SignalLoopApp
      initialResult={initialResult}
      initialPresetId={defaultPreset.id}
    />
  );
}
