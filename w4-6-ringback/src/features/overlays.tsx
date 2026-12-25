import { CommandPalette } from "./command/command-palette";
import { Shortcuts } from "./command/shortcuts";
import { GuestDialog } from "./guest/guest-dialog";
import { PitchMode } from "./pitch/pitch-mode";

/** Features that belong to no single screen. The layout mounts them once, beside the page. */
export function FeatureOverlays() {
  return (
    <>
      <Shortcuts />
      <CommandPalette />
      <GuestDialog />
      <PitchMode />
    </>
  );
}
