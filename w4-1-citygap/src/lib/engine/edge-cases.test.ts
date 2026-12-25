import { describe, expect, it } from "vitest";
import { resolveGeometry } from "../geo/geometry";
import { projectionFor } from "../geo/projection";
import { USE_IDS, type Dataset, type GeometryIndex, type Neighborhood, type VacancySimulation } from "../types";
import {
  buildCityModel,
  buildLeaderboard,
  explainCategory,
  explainScore,
  explainUse,
  simulateAllNow,
  type CityModel,
} from ".";
import { smallCity } from "./small-city.fixture";

const BROKEN = /NaN|undefined|Infinity|n\/a|null|\$-|−\$/;

function numbersIn(value: unknown, path = ""): [string, number][] {
  if (typeof value === "number") return [[path, value]];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, item]) => numbersIn(item, `${path}.${key}`));
}

/** Everything a screen or a report would show for this city, checked for broken figures. */
function expectSound({ dataset, geometry }: { dataset: Dataset; geometry: GeometryIndex }): {
  model: CityModel;
  simulations: Record<string, VacancySimulation>;
} {
  const model = buildCityModel(dataset, geometry);
  const simulations = simulateAllNow(model);
  for (const [path, value] of numbersIn(model.neighborhoods)) {
    expect(Number.isFinite(value), `${path} is ${value}`).toBe(true);
  }
  for (const area of dataset.neighborhoods) {
    for (const { reason } of model.neighborhoods[area.id].missing) expect(reason).not.toMatch(BROKEN);
    expect(JSON.stringify(explainScore(model, area.id))).not.toMatch(/NaN|undefined/);
    expect(JSON.stringify(explainCategory(model, area.id, "groceries"))).not.toMatch(/NaN|undefined/);
  }
  for (const vacancy of dataset.vacancies) {
    const { uses, verdict, winner } = simulations[vacancy.id];
    expect(uses).toHaveLength(USE_IDS.length);
    for (const result of uses) {
      const { ratio, ...rent } = result.rent;
      expect(ratio >= 0).toBe(true);
      expect(Number.isFinite(ratio)).toBe(result.revenue.base > 0);
      const { fitComponents, ...rest } = { ...result, rent };
      for (const [path, value] of numbersIn(rest)) {
        expect(Number.isFinite(value), `${result.use}${path} is ${value}`).toBe(true);
      }
      for (const { points } of fitComponents) expect(points >= 0 && points <= 100).toBe(true);
      for (const { message } of result.flags) expect(message).not.toMatch(BROKEN);
      for (const { worked } of explainUse(model, vacancy, result).flatMap(({ lines = [] }) => lines)) {
        expect(worked).not.toMatch(/NaN|undefined|Infinity|n\/a/);
      }
    }
    for (const text of [verdict.headline, verdict.body, ...verdict.perUse.map(({ line }) => line)]) {
      expect(text).not.toMatch(BROKEN);
      expect(text).toMatch(/^[A-Z0-9].*\.$/);
    }
    if (winner) expect(["strong", "workable"]).toContain(uses[0].viability);
  }
  buildLeaderboard(model, simulations);
  return { model, simulations };
}

const only = (simulations: Record<string, VacancySimulation>) => simulations["corner-unit"];

describe("unusual data", () => {
  it("handles a neighborhood where nobody lives or works", () => {
    const { model, simulations } = expectSound(
      smallCity({ neighborhood: { households: 0, population: 0, daytimeWorkers: 0 } }),
    );
    expect(model.neighborhoods.midtown.score.total).toBe(0);
    expect(model.neighborhoods.midtown.missing).toEqual([]);
    expect(only(simulations).winner).toBeNull();
    expect(only(simulations).verdict.headline).toBe("No business type we tested works here at any rent.");
  });

  it("treats a missing income as average rather than as poverty", () => {
    for (const medianHouseholdIncome of [0, Number.NaN]) {
      const { model } = expectSound(smallCity({ neighborhood: { medianHouseholdIncome } }));
      expect(model.neighborhoods.midtown.categories.groceries.incomeAdjustment).toBe(1);
    }
  });

  it("uses default spending when the spending table has no row", () => {
    const { model } = expectSound(smallCity({ spending: null }));
    const row = model.neighborhoods.midtown.categories.groceries;
    expect(row.spendPerHousehold).toBe(model.assumptions.categories.groceries.defaultSpend);
    const spending = explainCategory(model, "midtown", "groceries")[0].inputs.find(
      ({ label }) => label === "Spending per household",
    );
    expect(spending?.source).toBe("assumption");
  });

  it("finds a winner with no competitors and no transit", () => {
    const { simulations } = expectSound(smallCity());
    const { winner, uses, verdict } = only(simulations);
    expect(winner).not.toBeNull();
    expect(uses[0].competitors).toEqual([]);
    expect(uses[0].footTraffic.fromTransit).toBe(0);
    expect(verdict.body).toContain("nobody serves them yet");
  });

  it("divides a huge unit or rules a type out, and never sells more than the leased space", () => {
    const { model, simulations } = expectSound(smallCity({ vacancy: { sqft: 200_000 } }));
    for (const result of only(simulations).uses) {
      expect(result.viability).toBe("blocked");
      expect(result.leasedSqft).toBeLessThanOrEqual(model.assumptions.uses[result.use].size.max);
    }
    expect(only(simulations).verdict.headline).toBe("None of the business types we tested can open here.");
    expect(only(simulations).verdict.body).toMatch(/^At 200,000\ssq\sft the unit is too large for all of them\./);
  });

  it("rules everything out in a unit too small for any type", () => {
    const { simulations } = expectSound(smallCity({ vacancy: { sqft: 120 } }));
    expect(only(simulations).uses.every(({ viability }) => viability === "blocked")).toBe(true);
    expect(only(simulations).winner).toBeNull();
    expect(only(simulations).verdict.body).toMatch(/^The unit has 120\ssq\sft\. Even a coffee shop, the smallest of them, needs 450\ssq\sft\./);
  });

  it("suggests a zoning change only where one of the types would fit", () => {
    const verdictAt = (sqft: number) => {
      const zoning = { code: "E", note: "Workshops only", prohibited: [...USE_IDS], conditional: [] };
      return only(expectSound(smallCity({ vacancy: { sqft, zoning } })).simulations).verdict.body;
    };
    expect(verdictAt(5_000)).toMatch(/^The zoning does not allow any of them\. A zoning change could open it up\./);
    expect(verdictAt(1_250)).toMatch(/^The zoning does not allow 4 of them, and 1,250\ssq\sft is the wrong size for the others\. A zoning/);
    expect(verdictAt(240)).not.toContain("zoning");
  });

  it("handles free rent without dividing by it", () => {
    const { simulations } = expectSound(
      smallCity({ vacancy: { askingRentPsf: 0, additionalRentPsf: 0 } }),
    );
    for (const { rent, uplift } of only(simulations).uses) {
      expect(rent.annual).toBe(0);
      expect(uplift.rentUplift).toBe(0);
    }
    expect(only(simulations).winner).not.toBeNull();
  });

  it("says so when no rent is low enough", () => {
    const { simulations } = expectSound(
      smallCity({ neighborhood: { households: 40, daytimeWorkers: 0 }, vacancy: { additionalRentPsf: 0 } }),
    );
    expect(only(simulations).winner).toBeNull();
    expect(only(simulations).verdict.body).not.toContain("$0");
  });

  it("handles a storefront whose neighborhood is not in the data", () => {
    const city = smallCity({ vacancy: { neighborhoodId: "somewhere-else" } });
    const { simulations } = expectSound(city);
    expect(only(simulations).uses[0].catchment.households).toBeGreaterThan(0);
  });

  it("keeps a transit score that is out of range within reason", () => {
    const { model } = expectSound(smallCity({ neighborhood: { transitScore: 400 } }));
    expect(simulateAllNow(model)["corner-unit"].uses[0].catchment.halfDistanceM).toBeGreaterThan(0);
  });

  it("runs another city with three neighborhoods and no boundary file", () => {
    const template = smallCity().dataset;
    const area = template.neighborhoods[0];
    const places: Pick<Neighborhood, "id" | "name" | "centroid">[] = [
      { id: "astoria", name: "Astoria", centroid: [-73.9235, 40.7644] },
      { id: "jackson-heights", name: "Jackson Heights", centroid: [-73.8831, 40.7557] },
      { id: "sunnyside", name: "Sunnyside", centroid: [-73.9196, 40.7433] },
    ];
    const neighborhoods = places.map((place) => ({ ...area, ...place, areaSqKm: 3 }));
    const dataset: Dataset = {
      ...template,
      city: "Queens",
      neighborhoods,
      spending: neighborhoods.map(({ id }) => ({ ...template.spending[0], neighborhoodId: id })),
      businesses: [],
      vacancies: neighborhoods.map(({ id, centroid }) => ({
        ...template.vacancies[0],
        id: `unit-${id}`,
        neighborhoodId: id,
        lng: centroid[0],
        lat: centroid[1],
      })),
    };
    const geometry = resolveGeometry(neighborhoods, {}, projectionFor(places.map(({ centroid }) => centroid)));
    const { model, simulations } = expectSound({ dataset, geometry });
    expect(model.ranking).toHaveLength(3);
    expect(Object.values(simulations).every(({ winner }) => winner !== null)).toBe(true);
  });

  it("runs a dataset with no storefronts and no businesses", () => {
    const { dataset, geometry } = smallCity();
    const { model } = expectSound({ dataset: { ...dataset, vacancies: [], businesses: [] }, geometry });
    expect(model.neighborhoods.midtown.vacancyCount).toBe(0);
  });
});
