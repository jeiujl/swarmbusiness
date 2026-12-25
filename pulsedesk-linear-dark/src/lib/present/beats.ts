import { ROUTES } from "@/lib/routes";
import type { BeatKey } from "@/lib/types";
import { beatStart, trackLength } from "./track-time";

export interface BeatTiming {
  key: BeatKey;
  /** Page on show while this beat is read out. */
  route: string;
  /** That page's name in the menu. */
  screen: string;
  seconds: number;
}

/** The 60-second pitch. The words live in each industry's scripts.pitch. */
export const BEATS: readonly BeatTiming[] = [
  { key: "hook", route: ROUTES.overview, screen: "Overview", seconds: 10 },
  { key: "proof", route: ROUTES.simulator, screen: "Simulator", seconds: 18 },
  { key: "board", route: ROUTES.pipeline, screen: "Pipeline", seconds: 10 },
  { key: "money", route: ROUTES.roi, screen: "ROI", seconds: 12 },
  { key: "ask", route: ROUTES.pricing, screen: "Pricing", seconds: 10 },
];

export const PITCH_MS = trackLength(BEATS);

/** When a beat starts, in ms from the top of the pitch. */
export function beatStartMs(index: number): number {
  return beatStart(BEATS, index);
}
