import { METERS_PER_UNIT } from "../geo/projection";
import type { Business, UseId, Vacancy } from "../types";
import type { CityModel } from "./city-model";
import { clamp, distanceWeight, sum } from "./math";

/** Distances from one storefront to everything around it, measured once for every business type. */
export interface Surroundings {
  pointDistances: Float64Array;
  businessDistances: Float64Array;
  /** 1 where transit is excellent, higher where most trips are by car. */
  reach: number;
}

export function surroundings(model: CityModel, vacancy: Vacancy): Surroundings {
  const [u, v] = model.projection.toMap([vacancy.lng, vacancy.lat]);
  const measure = (items: { u: number; v: number }[]) =>
    Float64Array.from(items, (item) => Math.hypot(item.u - u, item.v - v) * METERS_PER_UNIT);
  return {
    pointDistances: measure(model.points),
    businessDistances: measure(model.placed),
    reach: reachFactor(model, vacancy),
  };
}

export function reachFactor(model: CityModel, vacancy: Vacancy): number {
  const { carBonus, unknownTransitScore } = model.assumptions.reach;
  const area = model.neighborhoodById.get(vacancy.neighborhoodId);
  const transitScore = clamp(area?.transitScore ?? unknownTransitScore, 0, 100);
  return 1 + carBonus * (1 - transitScore / 100);
}

/** What one neighborhood adds to a storefront's catchment. */
export interface CatchmentArea {
  neighborhoodId: string;
  /** Everyone inside the distance limit. */
  population: number;
  households: number;
  workers: number;
  /** The same households and workers, each counted for less the farther away they are. */
  weightedHouseholds: number;
  weightedWorkers: number;
  /** Yearly spending with this business type, close to home. */
  residentDemand: number;
  workerDemand: number;
}

/** An existing business that takes some of the same spending. */
export interface CatchmentRival {
  business: Business;
  distanceM: number;
  /** Yearly sales it can handle. */
  capacity: number;
  /** 1 competes head to head. */
  directness: number;
  /** Share of its pull that reaches this address. */
  proximity: number;
  /** capacity × directness × proximity. */
  competing: number;
}

export interface CatchmentDetail {
  halfDistanceM: number;
  maxDistanceM: number;
  areas: CatchmentArea[];
  rivals: CatchmentRival[];
  residentDemand: number;
  workerDemand: number;
  demand: number;
  supply: number;
}

/** Who can reach the door, what they spend, and who already serves them. */
export function measureCatchment(
  model: CityModel,
  use: UseId,
  around: Surroundings,
): CatchmentDetail {
  const { assumptions } = model;
  const settings = assumptions.uses[use];
  const { localShare } = assumptions.categories[settings.category];
  const halfDistanceM = settings.halfDistanceM * around.reach;
  const maxDistanceM = settings.maxDistanceM * around.reach;

  const areas = new Map<string, CatchmentArea>();
  let area: CatchmentArea | undefined;
  model.points.forEach((point, i) => {
    const distance = around.pointDistances[i];
    if (distance > maxDistanceM) return;
    if (area?.neighborhoodId !== point.neighborhoodId) {
      area = areas.get(point.neighborhoodId) ?? emptyArea(point.neighborhoodId);
      areas.set(point.neighborhoodId, area);
    }
    const weight = distanceWeight(distance, halfDistanceM, maxDistanceM);
    area.population += point.population;
    area.households += point.households;
    area.workers += point.workers;
    area.weightedHouseholds += weight * point.households;
    area.weightedWorkers += weight * point.workers;
    area.residentDemand +=
      weight * point.spend[settings.category] * settings.shareOfCategory * localShare;
    area.workerDemand += weight * point.workers * settings.workerSpend;
  });

  const rivals: CatchmentRival[] = [];
  model.placed.forEach(({ business, capacity }, i) => {
    if (business.category !== settings.category) return;
    const distanceM = around.businessDistances[i];
    if (distanceM > maxDistanceM) return;
    const directness = competitionWith(model, use, business);
    if (directness === 0) return;
    const proximity = distanceWeight(distanceM, halfDistanceM, maxDistanceM);
    rivals.push({
      business,
      distanceM,
      capacity,
      directness,
      proximity,
      competing: capacity * directness * proximity,
    });
  });

  const reached = [...areas.values()];
  const residentDemand = sum(reached.map((item) => item.residentDemand));
  const workerDemand = sum(reached.map((item) => item.workerDemand));
  return {
    halfDistanceM,
    maxDistanceM,
    areas: reached,
    rivals: rivals.sort((a, b) => a.distanceM - b.distanceM),
    residentDemand,
    workerDemand,
    demand: residentDemand + workerDemand,
    supply: sum(rivals.map((rival) => rival.competing)),
  };
}

function emptyArea(neighborhoodId: string): CatchmentArea {
  return {
    neighborhoodId,
    population: 0,
    households: 0,
    workers: 0,
    weightedHouseholds: 0,
    weightedWorkers: 0,
    residentDemand: 0,
    workerDemand: 0,
  };
}

/** How directly an existing business competes with a business type. 1 is head to head, 0 not at all. */
export function competitionWith(
  { assumptions }: Pick<CityModel, "assumptions">,
  use: UseId,
  business: Business,
): number {
  const { competesWith, defaultCompetition } = assumptions.uses[use];
  return business.segment ? (competesWith[business.segment] ?? 0) : defaultCompetition;
}

/** Riders who pass the door each day. Falls off quickly with distance from the stop. */
export function passingRiders(
  { assumptions }: Pick<CityModel, "assumptions">,
  vacancy: Vacancy,
): number {
  const { mode, dailyRiders, distanceM } = vacancy.nearestTransit;
  if (mode === "none") return 0;
  const { halfDistanceM, maxDistanceM } = assumptions.transit;
  return dailyRiders * distanceWeight(distanceM, halfDistanceM, maxDistanceM);
}
