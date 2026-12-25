"use client";

import { Dialog, DialogContent } from "@/components/ui";
import { useUi } from "@/lib/store";

/** STUB: agent 1 builds the real palette on cmdk. */
export function CommandPalette() {
  const open = useUi((state) => state.paletteOpen);
  const setOpen = useUi((state) => state.setPaletteOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Search and commands">Stub palette</DialogContent>
    </Dialog>
  );
}
