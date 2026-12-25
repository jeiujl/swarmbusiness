import { ROUTES } from "@/lib/routes";
import type { BeatKey } from "@/lib/types";

export interface BeatTiming {
  key: BeatKey;
  /** Screen on show while this beat is read out. */
  route: string;
  seconds: number;
}

/** The 60-second pitch. The words live in each industry's scripts.pitch. */
export const BEATS: readonly BeatTiming[] = [
  { key: "hook", route: ROUTES.overview, seconds: 10 },
  { key: "proof", route: ROUTES.simulator, seconds: 18 },
  { key: "board", route: ROUTES.pipeline, seconds: 10 },
  { key: "money", route: ROUTES.roi, seconds: 12 },
  { key: "ask", route: ROUTES.pricing, seconds: 10 },
];

export const PITCH_MS = BEATS.reduce((total, beat) => total + beat.seconds * 1000, 0);

/** When a beat starts, in ms from the top of the pitch. */
export function beatStartMs(index: number): number {
  return BEATS.slice(0, index).reduce((total, beat) => total + beat.seconds * 1000, 0);
}
