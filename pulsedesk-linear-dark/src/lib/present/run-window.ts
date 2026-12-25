"use client";

import { useSim } from "@/lib/sim";
import type { RunWindow } from "./pacing";
import { currentTrack, usePresentation } from "./store";
import { beatStart } from "./track-time";

/** The simulated call, timed from the start of the beat that shows it. Null before it has run. */
export function currentRun(): RunWindow | null {
  const { ranAtMs, beatIndex } = usePresentation.getState();
  if (ranAtMs === null) return null;
  const { status, totalMs } = useSim.getState();
  const startsAtMs = ranAtMs - beatStart(currentTrack().beats, beatIndex);
  return { running: status === "running", endsAtMs: startsAtMs + totalMs };
}
