import type { Projection } from "../geo/projection";
import { projectionFor } from "../geo/projection";
import {
  CATEGORY_IDS,
  type Business,
  type CategoryId,
  type Dataset,
  type GeometryIndex,
  type Neighborhood,
  type NeighborhoodModel,
  type SpendingProfile,
  type Vacancy,
} from "../types";
import { ASSUMPTIONS, type Assumptions } from "./assumptions";
import { ratio, sum } from "./math";
import { buildNeighborhoodModels } from "./neighborhood-model";
import { businessCapacity } from "./supply";

/** One sample point standing in for a slice of a neighborhood's people and jobs. */
export interface ResidentPoint {
  u: number;
  v: number;
  neighborhoodId: string;
  population: number;
  households: number;
  workers: number;
  /** Annual resident spending per category at this point, after the income adjustment. */
  spend: Record<CategoryId, number>;
}

export interface PlacedBusiness {
  u: number;
  v: number;
  business: Business;
  capacity: number;
}

export interface CitySummary {
  population: number;
  households: number;
  demand: number;
  captured: number;
  gap: number;
  recoverable: number;
  leakage: number;
  byCategory: Record<
    CategoryId,
    { demand: number; captured: number; recoverable: number; capacity: number; leakage: number }
  >;
}

/** Everything the screens, reports and API read. Build it once per dataset. */
export interface CityModel {
  dataset: Dataset;
  geometry: GeometryIndex;
  projection: Projection;
  assumptions: Assumptions;
  neighborhoods: Record<string, NeighborhoodModel>;
  /** Neighborhood ids, strongest opportunity first. */
  ranking: string[];
  summary: CitySummary;
  neighborhoodById: Map<string, Neighborhood>;
  spendingById: Map<string, SpendingProfile>;
  businessById: Map<string, Business>;
  vacancyById: Map<string, Vacancy>;
  points: ResidentPoint[];
  placed: PlacedBusiness[];
}

export function buildCityModel(
  dataset: Dataset,
  geometry: GeometryIndex,
  assumptions: Assumptions = ASSUMPTIONS,
): CityModel {
  const projection = projectionFor(dataset.neighborhoods.map((area) => area.centroid));
  const { models, ranking } = buildNeighborhoodModels(dataset, assumptions);

  const points: ResidentPoint[] = [];
  for (const area of dataset.neighborhoods) {
    const samples = geometry[area.id]?.residents ?? [projection.toMap(area.centroid)];
    const share = 1 / samples.length;
    const spend = Object.fromEntries(
      CATEGORY_IDS.map((category) => [
        category,
        models[area.id].categories[category].residentDemand * share,
      ]),
    ) as Record<CategoryId, number>;
    for (const [u, v] of samples) {
      points.push({
        u,
        v,
        neighborhoodId: area.id,
        population: area.population * share,
        households: area.households * share,
        workers: area.daytimeWorkers * share,
        spend,
      });
    }
  }

  const placed = dataset.businesses.map((business): PlacedBusiness => {
    const [u, v] = projection.toMap([business.lng, business.lat]);
    return { u, v, business, capacity: businessCapacity(business, assumptions) };
  });

  const all = Object.values(models);
  const byCategory = Object.fromEntries(
    CATEGORY_IDS.map((category) => {
      const rows = all.map((model) => model.categories[category]);
      const demand = sum(rows.map((row) => row.demand));
      const captured = sum(rows.map((row) => row.captured));
      return [
        category,
        {
          demand,
          captured,
          recoverable: sum(rows.map((row) => row.recoverable)),
          capacity: sum(rows.map((row) => row.capacity)),
          leakage: ratio(demand - captured, demand),
        },
      ];
    }),
  ) as CitySummary["byCategory"];
  const demand = sum(all.map((model) => model.totals.demand));
  const captured = sum(all.map((model) => model.totals.captured));

  return {
    dataset,
    geometry,
    projection,
    assumptions,
    neighborhoods: models,
    ranking,
    summary: {
      population: sum(dataset.neighborhoods.map((area) => area.population)),
      households: sum(dataset.neighborhoods.map((area) => area.households)),
      demand,
      captured,
      gap: demand - captured,
      recoverable: sum(all.map((model) => model.totals.recoverable)),
      leakage: ratio(demand - captured, demand),
      byCategory,
    },
    neighborhoodById: new Map(dataset.neighborhoods.map((area) => [area.id, area])),
    spendingById: new Map(dataset.spending.map((row) => [row.neighborhoodId, row])),
    businessById: new Map(dataset.businesses.map((business) => [business.id, business])),
    vacancyById: new Map(dataset.vacancies.map((vacancy) => [vacancy.id, vacancy])),
    points,
    placed,
  };
}
