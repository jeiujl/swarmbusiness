import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import {
  CATEGORY_IDS,
  type Business,
  type Dataset,
  type UseId,
  type UseSimulation,
  type Vacancy,
  type Viability,
} from "../types";
import { ASSUMPTIONS, buildCityModel, highestNetRent, simulateVacancy, type CityModel } from ".";

/* What must hold whatever the numbers are. Checked on storefronts spread across the whole city. */

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);
const sample = dataset.vacancies.filter((_, i) => i % 9 === 0);
const EASE: Record<Viability, number> = { strong: 3, workable: 2, weak: 1, blocked: 0 };

function byUse(city: CityModel, vacancyId: string): Record<UseId, UseSimulation> {
  return Object.fromEntries(
    simulateVacancy(city, vacancyId).uses.map((result) => [result.use, result]),
  ) as Record<UseId, UseSimulation>;
}

function withVacancy(vacancy: Vacancy, change: Partial<Vacancy>): CityModel {
  const changed: Dataset = { ...dataset, vacancies: [{ ...vacancy, ...change }] };
  return { ...model, dataset: changed, vacancyById: new Map([[vacancy.id, changed.vacancies[0]]]) };
}

/** Compares every business type before and after one change. */
function compare(
  change: (vacancy: Vacancy) => CityModel,
  check: (before: UseSimulation, after: UseSimulation, vacancy: Vacancy) => void,
) {
  for (const vacancy of sample) {
    const before = byUse(model, vacancy.id);
    const after = byUse(change(vacancy), vacancy.id);
    for (const use of Object.keys(before) as UseId[]) check(before[use], after[use], vacancy);
  }
}

const months = (result: UseSimulation) => result.economics.paybackMonths ?? Number.POSITIVE_INFINITY;

describe("neighborhood model", () => {
  it("never lowers demand or winnable spending when households are added", () => {
    const grown = buildCityModel(
      {
        ...dataset,
        neighborhoods: dataset.neighborhoods.map((area) => ({ ...area, households: area.households * 1.1 })),
      },
      geometry,
    );
    for (const area of dataset.neighborhoods) {
      for (const category of CATEGORY_IDS) {
        const before = model.neighborhoods[area.id].categories[category];
        const after = grown.neighborhoods[area.id].categories[category];
        expect(after.demand).toBeGreaterThan(before.demand);
        expect(after.recoverable).toBeGreaterThanOrEqual(before.recoverable);
        expect(after.captured).toBeGreaterThanOrEqual(before.captured);
      }
    }
  });

  it("never raises leakage or the score when a shop opens", () => {
    for (const area of dataset.neighborhoods.filter((_, i) => i % 6 === 0)) {
      const opened: Business = {
        id: "new-grocer",
        name: "New grocer",
        category: "groceries",
        segment: "small-grocer",
        sizeTier: "medium",
        neighborhoodId: area.id,
        lng: area.centroid[0],
        lat: area.centroid[1],
      };
      const after = buildCityModel({ ...dataset, businesses: [...dataset.businesses, opened] }, geometry)
        .neighborhoods[area.id].categories.groceries;
      const before = model.neighborhoods[area.id].categories.groceries;
      expect(after.leakage).toBeLessThanOrEqual(before.leakage);
      expect(after.recoverable).toBeLessThanOrEqual(before.recoverable);
      expect(after.score.total).toBeLessThanOrEqual(before.score.total);
    }
  });
});

describe("storefront simulation", () => {
  it("never shortens payback or makes a type look better when the rent goes up", () => {
    compare(
      (vacancy) => withVacancy(vacancy, { askingRentPsf: vacancy.askingRentPsf * 1.2 + 1 }),
      (before, after) => {
        expect(months(after)).toBeGreaterThanOrEqual(months(before));
        expect(EASE[after.viability]).toBeLessThanOrEqual(EASE[before.viability]);
        expect(after.revenue).toEqual(before.revenue);
        /* What a business can pay does not depend on what the landlord asks. */
        expect(after.uplift.supportableRentPsf).toBeCloseTo(before.uplift.supportableRentPsf, 8);
      },
    );
  });

  it("never raises unmet spending or sales when a competitor opens next door", () => {
    compare(
      (vacancy) =>
        buildCityModel(
          {
            ...dataset,
            businesses: [
              ...dataset.businesses,
              ...CATEGORY_IDS.map((category): Business => ({
                id: `rival-${category}`,
                name: "New rival",
                category,
                sizeTier: "medium",
                neighborhoodId: vacancy.neighborhoodId,
                lat: vacancy.lat,
                lng: vacancy.lng,
              })),
            ],
          },
          geometry,
        ),
      (before, after) => {
        expect(after.catchment.unmetSpend).toBeLessThanOrEqual(before.catchment.unmetSpend);
        expect(after.revenue.demandCeiling).toBeLessThanOrEqual(before.revenue.demandCeiling);
        expect(after.fitScore).toBeLessThanOrEqual(before.fitScore + 1e-9);
      },
    );
  });

  it("never lowers visits when transit is busier or closer", () => {
    compare(
      (vacancy) =>
        withVacancy(vacancy, {
          nearestTransit: {
            ...vacancy.nearestTransit,
            mode: "rail",
            dailyRiders: vacancy.nearestTransit.dailyRiders + 5_000,
            distanceM: vacancy.nearestTransit.distanceM / 2,
          },
        }),
      (before, after) => {
        expect(after.footTraffic.total).toBeGreaterThanOrEqual(before.footTraffic.total - 1e-9);
        expect(after.footTraffic.fromTransit).toBeGreaterThanOrEqual(before.footTraffic.fromTransit - 1e-9);
      },
    );
  });

  it("sells at least as much on a corner as on a side street", () => {
    for (const vacancy of sample) {
      const corner = byUse(withVacancy(vacancy, { frontageType: "corner" }), vacancy.id);
      const side = byUse(withVacancy(vacancy, { frontageType: "side-street" }), vacancy.id);
      for (const use of Object.keys(corner) as UseId[]) {
        expect(corner[use].revenue.base).toBeGreaterThanOrEqual(side[use].revenue.base);
      }
    }
  });

  it("sells at least as much in a larger unit", () => {
    compare(
      (vacancy) => withVacancy(vacancy, { sqft: vacancy.sqft * 1.5 }),
      (before, after) => {
        /* Only what is leased counts, so compare types that took more space. */
        if (after.leasedSqft >= before.leasedSqft) {
          expect(after.revenue.base).toBeGreaterThanOrEqual(before.revenue.base - 1e-6);
        }
      },
    );
  });

  it("labels each type by the rent it could pay", () => {
    const tolerance = 0.02;
    for (const vacancy of dataset.vacancies) {
      for (const result of simulateVacancy(model, vacancy.id).uses) {
        const { viability } = result;
        if (viability === "blocked" || result.revenue.base === 0) continue;
        const asking = vacancy.askingRentPsf;
        const highest = highestNetRent(ASSUMPTIONS, vacancy, result, "workable");
        const comfortable = highestNetRent(ASSUMPTIONS, vacancy, result, "strong");
        /* Limits are judged at the precision people see, so allow for rounding at the edge. */
        const slack = tolerance * (asking + vacancy.additionalRentPsf);
        expect(comfortable).toBeLessThanOrEqual(highest);
        if (viability === "weak") expect(asking).toBeGreaterThan(highest - slack);
        else expect(asking).toBeLessThanOrEqual(highest + slack);
        if (viability === "strong") expect(asking).toBeLessThanOrEqual(comfortable + slack);
        /* A rent of cents is no rent, so nobody is told that a shop could pay $0.08. */
        expect(result.uplift.supportableRentPsf).toBe(highest < 1 ? 0 : highest);
      }
    }
  });

  it("never tells a landlord that a recommended tenant lowers the rent or the value", () => {
    for (const vacancy of dataset.vacancies) {
      const { winner, uses } = simulateVacancy(model, vacancy.id);
      if (!winner) continue;
      expect(uses[0].uplift.rentUplift).toBeGreaterThan(-0.02);
      expect(uses[0].uplift.valueUplift).toBeGreaterThan(0);
    }
  });

  it("does not depend on the order of the tables", () => {
    const shuffled = buildCityModel(
      {
        ...dataset,
        neighborhoods: [...dataset.neighborhoods].reverse(),
        businesses: [...dataset.businesses].reverse(),
        vacancies: [...dataset.vacancies].reverse(),
        spending: [...dataset.spending].reverse(),
      },
      geometry,
    );
    expect(shuffled.ranking).toEqual(model.ranking);
    for (const vacancy of sample) {
      const before = simulateVacancy(model, vacancy.id);
      const after = simulateVacancy(shuffled, vacancy.id);
      expect(after.verdict).toEqual(before.verdict);
      expect(after.uses.map(({ use }) => use)).toEqual(before.uses.map(({ use }) => use));
    }
  });
});
