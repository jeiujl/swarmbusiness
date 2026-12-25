"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { ROUTES } from "@/lib/routes";
import { type SimKind, useSim } from "@/lib/sim";

export const SIMULATE_LABELS: Record<SimKind, string> = {
  missed_call: "Simulate missed call",
  web_lead: "Simulate web lead",
};

/** Opens the simulator and starts a run there: the same from a key, a button or Cmd+K. */
export function useSimulate(): (kind: SimKind) => void {
  const router = useRouter();
  return useCallback(
    (kind) => {
      router.push(ROUTES.simulator);
      useSim.getState().start({ kind });
    },
    [router],
  );
}
