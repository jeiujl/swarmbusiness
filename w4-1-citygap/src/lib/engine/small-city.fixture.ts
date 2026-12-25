import type {
  Business,
  CategoryId,
  Dataset,
  GeometryIndex,
  Neighborhood,
  Vacancy,
} from "../types";
import { TORONTO_ORIGIN, TORONTO_PROJECTION, METERS_PER_UNIT } from "../geo/projection";
import { ASSUMPTIONS, type Assumptions } from "./assumptions";

/**
 * A one-neighborhood city with round numbers, so tests can write the arithmetic out by hand.
 * Everyone lives at one point, and everything else is placed a known distance from it.
 */

type Overrides = {
  neighborhood?: Partial<Neighborhood>;
  spending?: Partial<Record<CategoryId, number>> | null;
  businesses?: (Pick<Business, "category" | "segment" | "sizeTier"> & { distanceM?: number })[];
  vacancy?: Partial<Vacancy>;
};

const SPENDING: Record<CategoryId, number> = {
  groceries: 8_000,
  restaurants: 4_000,
  fitness: 800,
  clinics: 1_600,
  laundry: 600,
  pharmacy: 1_200,
  childcare: 1_200,
};

function placedAt(distanceM: number): { lng: number; lat: number } {
  const [lng, lat] = TORONTO_PROJECTION.toLngLat([distanceM / METERS_PER_UNIT, 0]);
  return { lng, lat };
}

export function smallCity({ neighborhood, spending, businesses = [], vacancy }: Overrides = {}): {
  dataset: Dataset;
  geometry: GeometryIndex;
} {
  const area: Neighborhood = {
    id: "midtown",
    name: "Midtown",
    district: "Centre",
    centroid: TORONTO_ORIGIN,
    areaSqKm: 1,
    population: 22_000,
    households: 10_000,
    medianHouseholdIncome: ASSUMPTIONS.referenceIncome,
    ageMix: { under15: 0.15, youth15to24: 0.12, adult25to44: 0.33, adult45to64: 0.25, senior65plus: 0.15 },
    householdSize: 2.2,
    daytimeWorkers: 1_000,
    transitScore: 100,
    growthRate: 0.09,
    ...neighborhood,
  };
  return {
    dataset: {
      id: "small-city",
      city: "Small city",
      source: { kind: "import", filename: "small-city.json" },
      neighborhoods: [area],
      spending:
        spending === null
          ? []
          : [{ neighborhoodId: area.id, perHousehold: { ...SPENDING, ...spending } }],
      businesses: businesses.map(({ distanceM = 0, ...business }, i) => ({
        id: `shop-${i}`,
        name: `Shop ${i + 1}`,
        neighborhoodId: area.id,
        ...placedAt(distanceM),
        ...business,
      })),
      vacancies: [
        {
          id: "corner-unit",
          address: "1 Main St",
          neighborhoodId: area.id,
          ...placedAt(0),
          sqft: 1_250,
          askingRentPsf: 40,
          additionalRentPsf: 15,
          frontageType: "main-street",
          condition: "vanilla-box",
          zoning: { code: "CR", note: "Retail allowed", prohibited: [], conditional: [] },
          daysVacant: 365,
          nearestTransit: { name: "None nearby", mode: "none", lines: [], distanceM: 0, dailyRiders: 0 },
          ...vacancy,
        },
      ],
    },
    geometry: {
      [area.id]: { id: area.id, boundary: [], label: [0, 0, 20], residents: [[0, 0]], origin: "derived" },
    },
  };
}

/** Settings with round numbers, so tuning the real ones never breaks a hand-worked example. */
export function roundAssumptions(): Assumptions {
  const settings = structuredClone(ASSUMPTIONS);
  Object.assign(settings.worker, { dailySpend: 10, workdays: 200, attendance: 0.5 });
  Object.assign(settings.categories.groceries, {
    localShare: 0.8,
    capacity: { small: 3_000_000, medium: 16_000_000, large: 40_000_000 },
  });
  Object.assign(settings.categories.restaurants, {
    localShare: 0.5,
    capacity: { small: 1_000_000, medium: 3_000_000, large: 7_000_000 },
  });
  Object.assign(settings.segmentCapacity, { cafe: 0.5, "small-grocer": 1 });
  Object.assign(settings.uses.coffee, {
    shareOfCategory: 0.2,
    halfDistanceM: 250,
    maxDistanceM: 1_000,
    workerSpend: 400,
    transitStopRate: 0.01,
    ticket: 10,
    daysOpen: 360,
    unmetCapture: 0.2,
    competitorCapture: 0.1,
    streetReliance: 1,
    size: { min: 500, ideal: 1_250, max: 2_500 },
    salesPsf: { smallest: 1_000, largest: 1_000 },
    marginBeforeRent: 0.25,
    fitOutPsf: 200,
    rentRatio: { low: 0.05, high: 0.1 },
    capRate: 0.06,
    revenueBand: { low: 0.8, high: 1.2 },
    competesWith: { cafe: 1 },
  });
  Object.assign(settings.transit, { halfDistanceM: 100, maxDistanceM: 500 });
  Object.assign(settings.uplift, {
    negotiatedShare: 0.25,
    baseCapRate: 0.07,
    vacantYieldPremium: 0.01,
    vacancyDiscountPerYear: 0.1,
    maxVacancyDiscount: 0.2,
    nonRecoverable: 0.04,
    leaseUpMonths: 6,
  });
  Object.assign(settings.viability, { strongPayback: 48, workablePayback: 84, rentStretch: 1.25 });
  return settings;
}
