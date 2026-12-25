"use client";

import { useEffect, useState } from "react";
import type { PitchClock } from "./clock";

const REFRESH_MS = 100;

/** Position on the track in ms, refreshed often enough to read a clock by. */
export function usePosition({
  positionMs,
  runningSince,
}: Pick<PitchClock, "positionMs" | "runningSince">): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (runningSince === null) return;
    const timer = setInterval(() => setNow(performance.now()), REFRESH_MS);
    return () => clearInterval(timer);
  }, [runningSince]);
  return runningSince === null ? positionMs : positionMs + Math.max(0, now - runningSince);
}
