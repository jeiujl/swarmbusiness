import { assembleDemoDataset, indexGeometry, type BuiltInArea } from "../../src/lib/data/builtin";
import {
  buildCityModel,
  buildLeaderboard,
  simulateAllNow,
  simulateVacancy,
  type CityModel,
} from "../../src/lib/engine";
import { projectionFor, resolveGeometry } from "../../src/lib/geo";
import type {
  Business,
  LeaderboardRow,
  Neighborhood,
  SpendingProfile,
  UseId,
  UseSimulation,
  Vacancy,
} from "../../src/lib/types";
import businesses from "../../src/data/demo/businesses.json";
import neighborhoods from "../../src/data/demo/neighborhoods.json";
import spending from "../../src/data/demo/spending.json";
import vacancies from "../../src/data/demo/vacancies.json";
import areas from "../../src/data/geo/areas.json";

/*
 * The city the app shows, computed here as well. Tests take expected figures from it, so they
 * check that the screen agrees with the model and do not break when an assumption changes.
 */

const dataset = assembleDemoDataset({
  neighborhoods: neighborhoods as unknown as Neighborhood[],
  spending: spending as unknown as SpendingProfile[],
  businesses: businesses as unknown as Business[],
  vacancies: vacancies as unknown as Vacancy[],
});

export const city: CityModel = buildCityModel(
  dataset,
  resolveGeometry(
    dataset.neighborhoods,
    indexGeometry(areas as unknown as BuiltInArea[]),
    projectionFor(dataset.neighborhoods.map((area) => area.centroid)),
  ),
);

/** The storefront in the client's one-minute demo. */
export const DEMO_STOREFRONT = city.vacancyById.get("2950-dundas-st-w") as Vacancy;
export const DEMO_NEIGHBORHOOD = city.neighborhoodById.get("the-junction") as Neighborhood;

export function simulatedUse(vacancyId: string, use: UseId): UseSimulation {
  const result = simulateVacancy(city, vacancyId).uses.find((candidate) => candidate.use === use);
  if (!result) throw new Error(`${use} is not simulated at ${vacancyId}`);
  return result;
}

let everyPair: LeaderboardRow[] | undefined;

/** Every storefront with every business type allowed in it, best first. */
export function leaderboard(): LeaderboardRow[] {
  return (everyPair ??= buildLeaderboard(city, simulateAllNow(city)));
}
