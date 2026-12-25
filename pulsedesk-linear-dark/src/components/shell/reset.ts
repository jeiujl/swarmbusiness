"use client";

import { toast } from "@/components/ui";
import { VERTICALS } from "@/lib/data";
import { useSim } from "@/lib/sim";
import { usePulse } from "@/lib/store";
import type { VerticalId } from "@/lib/types";

function resetWithUndo(title: string, reset: () => void): void {
  const { workspaces, prospect } = usePulse.getState();
  reset();
  /* A finished run would still point at the lead it added. */
  useSim.getState().reset();
  toast({
    title,
    action: { label: "Undo", onClick: () => usePulse.setState({ workspaces, prospect }) },
  });
}

/** Puts one industry back to its sample data. */
export function resetIndustry(id: VerticalId): void {
  resetWithUndo(`Reset ${VERTICALS[id].label}`, () => usePulse.getState().resetVertical(id));
}

/** Puts every industry back and clears the prospect's name. */
export function resetEverything(): void {
  resetWithUndo("Reset everything", () => usePulse.getState().resetAll());
}
