import { CommandPalette } from "./palette";
import { ShortcutSheet } from "./shortcut-sheet";

/** Everything the keyboard opens over any screen. Mounted once, by the shell. */
export function CommandCenter() {
  return (
    <>
      <CommandPalette />
      <ShortcutSheet />
    </>
  );
}
