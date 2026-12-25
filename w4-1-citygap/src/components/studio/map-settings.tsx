"use client";

import { useRunPhase } from "@/components/map/run-store";
import { SheetSource } from "@/components/map/title-block";
import { Dialog } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { ColorControls, LayerControls } from "./map-controls";
import { RunActions, RunResults } from "./run-controls";

/** Everything that changes the map, in the rail and in the settings sheet of small screens. */
export function MapSettings({ model }: { model: CityModel }) {
  const phase = useRunPhase();
  const results = phase === "sweeping" || phase === "shown";
  return (
    <div className="flex flex-col gap-6">
      {results ? <RunResults model={model} /> : <ColorControls model={model} />}
      <LayerControls model={model} />
    </div>
  );
}

/** The rail as a sheet, for screens without room for it. Closes when the run starts, to show it. */
export function MapSettingsDialog({
  model,
  open,
  onClose,
}: {
  model: CityModel;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Map settings"
      className="max-md:mb-0 max-md:w-full max-md:max-w-none max-md:rounded-b-none"
    >
      <div className="px-5 pt-4 pb-6">
        <MapSettings model={model} />
        <div className="mt-6 border-t pt-5">
          <RunActions model={model} onStart={onClose} />
        </div>
        <div className="mt-5 text-micro text-ink-2 md:not-low:hidden">
          <SheetSource model={model} />
        </div>
      </div>
    </Dialog>
  );
}
