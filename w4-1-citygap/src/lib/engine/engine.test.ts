import { beforeAll, describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { CATEGORY_IDS, USE_IDS, type VacancySimulation } from "../types";
import {
  annualWorkerSpend,
  buildCityModel,
  buildLeaderboard,
  simulateAll,
  simulateAllNow,
  type CityModel,
} from ".";

let model: CityModel;
let simulations: Record<string, VacancySimulation>;

beforeAll(() => {
  const { dataset, geometry } = loadDemoFromDisk();
  model = buildCityModel(dataset, geometry);
  simulations = simulateAllNow(model);
});

describe("neighborhood model", () => {
  it("computes demand as households × spend × income adjustment, plus workers for food", () => {
    for (const area of model.dataset.neighborhoods) {
      for (const category of CATEGORY_IDS) {
        const row = model.neighborhoods[area.id].categories[category];
        const residents = area.households * row.spendPerHousehold * row.incomeAdjustment;
        const workers = category === "restaurants" ? area.daytimeWorkers * annualWorkerSpend() : 0;
        expect(row.demand).toBeCloseTo(residents + workers, 2);
      }
    }
  });

  it("keeps gap, capture and leakage consistent", () => {
    for (const result of Object.values(model.neighborhoods)) {
      for (const row of Object.values(result.categories)) {
        expect(row.captured).toBeLessThanOrEqual(row.capacity + 1e-6);
        expect(row.captured).toBeLessThanOrEqual(row.demand * row.localShare + 1e-6);
        expect(row.gap).toBeCloseTo(row.demand - row.captured, 4);
        expect(row.leakage).toBeCloseTo(row.gap / row.demand, 8);
        expect(row.recoverable).toBeLessThanOrEqual(row.gap + 1e-6);
      }
    }
  });

  it("lists missing business types by room for new shops, and none where shops are full", () => {
    for (const { missing, categories } of Object.values(model.neighborhoods)) {
      const rooms = missing.map(({ stores }) => stores);
      expect(rooms).toEqual([...rooms].sort((a, b) => b - a));
      for (const { category, recoverable } of missing) {
        expect(categories[category].status).not.toBe("saturated");
        expect(recoverable).toBeGreaterThan(0);
        expect(recoverable).toBeLessThanOrEqual(categories[category].recoverable);
      }
    }
  });

  it("builds every score from its listed parts", () => {
    for (const result of Object.values(model.neighborhoods)) {
      const scores = [result.score, ...Object.values(result.categories).map((row) => row.score)];
      for (const score of scores) {
        const points = score.components.reduce((sum, component) => sum + component.points, 0);
        expect(points).toBeCloseTo(score.total, 8);
        expect(score.total).toBeGreaterThanOrEqual(0);
        expect(score.total).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("storefront simulation", () => {
  it("tests every business type in every storefront", () => {
    expect(Object.keys(simulations)).toHaveLength(model.dataset.vacancies.length);
    for (const simulation of Object.values(simulations)) {
      expect(simulation.uses.map((result) => result.use).sort()).toEqual([...USE_IDS].sort());
      expect(simulation.uses.map((result) => result.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    }
  });

  it("agrees with itself: visits × ticket × days open is base revenue", () => {
    for (const simulation of Object.values(simulations)) {
      for (const result of simulation.uses) {
        const { ticket, daysOpen } = model.assumptions.uses[result.use];
        expect(result.footTraffic.total * ticket * daysOpen).toBeCloseTo(result.revenue.base, 2);
        const { fromResidents, fromWorkers, fromTransit, total } = result.footTraffic;
        expect(fromResidents + fromWorkers + fromTransit).toBeCloseTo(total, 6);
        const { unmetCaptured, fromCompetitors } = result.capture;
        expect(unmetCaptured + fromCompetitors + result.capture.fromTransit).toBeCloseTo(
          result.revenue.base,
          2,
        );
      }
    }
  });

  it("rules out a business type only for its size or the zoning", () => {
    for (const vacancy of model.dataset.vacancies) {
      const { winner, uses } = simulations[vacancy.id];
      if (winner) expect(vacancy.zoning.prohibited).not.toContain(winner);
      for (const result of uses) {
        const { uses: settings, space } = model.assumptions;
        const tooSmall = vacancy.sqft < settings[result.use].size.min;
        const tooLarge = result.leasedSqft / vacancy.sqft < space.minShare;
        const banned = vacancy.zoning.prohibited.includes(result.use);
        expect(result.viability === "blocked").toBe(tooSmall || tooLarge || banned);
      }
    }
  });

  it("tells the demo story at 2950 Dundas St W", () => {
    const { uses, winner } = simulations["2950-dundas-st-w"];
    const by = Object.fromEntries(uses.map((result) => [result.use, result]));
    expect(winner).toBe("grocery");
    expect(by.grocery.viability).toBe("strong");
    expect(by.grocery.capture.unmetCaptured).toBeGreaterThan(2_000_000);
    expect(by.gym.footTraffic.total).toBeGreaterThan(by.coffee.footTraffic.total * 2);
    expect(by.gym.fitScore).toBeGreaterThan(by.coffee.fitScore);
    expect(by.coffee.viability).toBe("weak");
  });
});

describe("citywide run", () => {
  it("gives the same answer in slices as in one go", async () => {
    const progress: number[] = [];
    const sliced = await simulateAll(model, { onProgress: (done) => progress.push(done) });
    expect(sliced).toEqual(simulations);
    expect(progress.at(-1)).toBe(model.dataset.vacancies.length);
  });

  it("ranks pairs by opportunity without gaps", () => {
    const rows = buildLeaderboard(model, simulations);
    rows.forEach((row, i) => {
      expect(row.rank).toBe(i + 1);
      if (i > 0) expect(row.opportunity).toBeLessThanOrEqual(rows[i - 1].opportunity);
    });
    const winners = Object.values(simulations).filter((simulation) => simulation.winner);
    expect(rows.filter((row) => row.isBestFit)).toHaveLength(winners.length);
  });
});
