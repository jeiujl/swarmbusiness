import type { Neighborhood } from "../types";
import { median } from "./math";

const MEASURES = [
  "population",
  "households",
  "householdSize",
  "medianHouseholdIncome",
  "renterShare",
  "onePersonShare",
  "daytimeWorkers",
  "transitScore",
  "growthRate",
] as const satisfies readonly (keyof Neighborhood)[];

export type ProfileMeasure = (typeof MEASURES)[number];

/**
 * The middle neighborhood on each measure, to hold one neighborhood against. null where the dataset
 * does not carry the measure.
 */
export function typicalNeighborhood(
  neighborhoods: Neighborhood[],
): Record<ProfileMeasure, number | null> {
  const middle = (measure: ProfileMeasure) =>
    median(neighborhoods.flatMap((area) => area[measure] ?? []));
  return Object.fromEntries(MEASURES.map((measure) => [measure, middle(measure)])) as Record<
    ProfileMeasure,
    number | null
  >;
}
