import type { SeriesInput, SeriesReport } from "../types";

// STUB: replaced by the Voice & Writing Engine.
export function findSeries({ voice }: SeriesInput): SeriesReport {
  return { niche: voice.niche.label, ideas: [] };
}
