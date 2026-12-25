import { describe, expect, it } from "vitest";
import type { UseId } from "../types";
import { buildCityModel, simulateVacancy } from ".";
import { roundAssumptions, smallCity } from "./small-city.fixture";

/* Every expected figure is worked out by hand in the comment above it. */

describe("a neighborhood worked by hand", () => {
  const { dataset, geometry } = smallCity({
    neighborhood: { households: 1_000 },
    businesses: [{ category: "groceries", segment: "small-grocer", sizeTier: "small" }],
  });
  const model = buildCityModel(dataset, geometry, roundAssumptions());
  const { groceries, restaurants } = model.neighborhoods.midtown.categories;

  it("works out demand, capture, leakage and winnable spending", () => {
    /* 1,000 households × $8,000 × 1 = $8,000,000. Income is at the reference, so it changes nothing. */
    expect(groceries.demand).toBeCloseTo(8_000_000, 6);
    /* One small grocer can sell $3,000,000. People would spend $8,000,000 × 80% = $6,400,000 close to home. */
    expect(groceries.capacity).toBe(3_000_000);
    /* min($3,000,000, $6,400,000) = $3,000,000 */
    expect(groceries.captured).toBe(3_000_000);
    /* $8,000,000 − $3,000,000 = $5,000,000, and 5 ÷ 8 = 62.5% */
    expect(groceries.gap).toBeCloseTo(5_000_000, 6);
    expect(groceries.leakage).toBeCloseTo(0.625, 10);
    /* $6,400,000 − $3,000,000 = $3,400,000 */
    expect(groceries.recoverable).toBeCloseTo(3_400_000, 6);
    /* 3 ÷ 6.4 = 0.46875 */
    expect(groceries.saturation).toBeCloseTo(0.46875, 10);
    expect(groceries.status).toBe("underserved");
  });

  it("adds what people who work here spend on coffee and lunch", () => {
    /* 1,000 × $4,000 = $4,000,000. A worker spends $10 × 200 days × 50% = $1,000, so 1,000 workers add $1,000,000. */
    expect(restaurants.residentDemand).toBeCloseTo(4_000_000, 6);
    expect(restaurants.workerDemand).toBeCloseTo(1_000_000, 6);
    expect(restaurants.demand).toBeCloseTo(5_000_000, 6);
    expect(groceries.workerDemand).toBe(0);
  });

  it("scores the category out of 100", () => {
    const points = Object.fromEntries(groceries.score.components.map(({ id, points }) => [id, points]));
    /* $3,400,000 ÷ $16,000,000 for a medium shop = 0.2125 shops, ÷ 3 × 30 = 2.125 */
    expect(points.gap).toBeCloseTo(2.125, 8);
    /* 3.4 ÷ 6.4 = 53.125%, ÷ 80% × 25 = 16.6016 */
    expect(points.leakage).toBeCloseTo(16.6016, 4);
    /* 9% ÷ 18% × 15 = 7.5 */
    expect(points.growth).toBeCloseTo(7.5, 8);
    /* 1 vacant storefront ÷ 4 × 10 = 2.5 */
    expect(points.vacancy).toBeCloseTo(2.5, 8);
    /* (1.3 − 0.46875) ÷ (1.3 − 0.3) × 20 = 16.625 */
    expect(points.competition).toBeCloseTo(16.625, 8);
    expect(groceries.score.total).toBeCloseTo(45.3516, 4);
  });

  it("counts how many new shops the spending left over is enough for", () => {
    const withCafe = smallCity({
      businesses: [{ category: "restaurants", segment: "cafe", sizeTier: "small" }],
    });
    const { missing } = buildCityModel(withCafe.dataset, withCafe.geometry, roundAssumptions())
      .neighborhoods.midtown;
    const coffee = missing.find(({ use }) => use === "coffee")!;
    /*
     * 10,000 households × $4,000 + 1,000 workers × $1,000 = $41,000,000, × 50% close to home
     * × 20% for coffee = $4,100,000, less the $500,000 one café can sell = $3,600,000
     */
    expect(coffee.recoverable).toBeCloseTo(3_600_000, 4);
    /* ÷ $1,250,000 for a full shop of 1,250 sq ft at $1,000 = 2.88, so two shops */
    expect(coffee.stores).toBe(2);
    expect(coffee.reason).toContain("the one café here can serve 12% of it");
    expect(coffee.reason).toContain("The other $3.6M is enough for 2 coffee shops");
  });

  it("raises spending with income by the category's elasticity", () => {
    const richer = smallCity({ neighborhood: { households: 1_000, medianHouseholdIncome: 168_000 } });
    const row = buildCityModel(richer.dataset, richer.geometry, roundAssumptions()).neighborhoods.midtown
      .categories.groceries;
    /* ($168,000 ÷ $84,000) ^ 0.32 = 2 ^ 0.32 = 1.2483 */
    expect(row.incomeAdjustment).toBeCloseTo(1.2483, 4);
    expect(row.demand).toBeCloseTo(9_986_644, -2);
  });
});

describe("a storefront worked by hand", () => {
  /* One café 250 m away, which is the distance over which interest halves. */
  const { dataset, geometry } = smallCity({
    businesses: [{ category: "restaurants", segment: "cafe", sizeTier: "small", distanceM: 250 }],
  });
  const model = buildCityModel(dataset, geometry, roundAssumptions());
  const pick = (use: UseId) =>
    simulateVacancy(model, "corner-unit").uses.find((result) => result.use === use)!;
  const coffee = pick("coffee");

  it("finds who can reach the door and what they spend", () => {
    /* 10,000 × $4,000 × 20% × 50% = $4,000,000, plus 1,000 workers × $400 = $400,000 */
    expect(coffee.catchment.reachableDemand).toBeCloseTo(4_400_000, 4);
    /* $1,000,000 × 0.5 for a café = $500,000, and half its pull reaches 250 m = $250,000 */
    expect(coffee.catchment.reachableSupply).toBeCloseTo(250_000, 0);
    expect(coffee.catchment.unmetSpend).toBeCloseTo(4_150_000, 0);
  });

  it("projects sales and visits", () => {
    /* $4,150,000 × 20% = $830,000, plus $250,000 × 10% = $25,000 */
    expect(coffee.capture.unmetCaptured).toBeCloseTo(830_000, 0);
    expect(coffee.capture.fromCompetitors).toBeCloseTo(25_000, 0);
    expect(coffee.revenue.base).toBeCloseTo(855_000, 0);
    /* 1,250 sq ft × $1,000 = $1,250,000, so demand is the limit */
    expect(coffee.revenue.spaceCeiling).toBeCloseTo(1_250_000, 4);
    expect(coffee.revenue.limitedBy).toBe("demand");
    /* × 80% and × 120% */
    expect(coffee.revenue.low).toBeCloseTo(684_000, 0);
    expect(coffee.revenue.high).toBeCloseTo(1_026_000, 0);
    /* $855,000 ÷ $10 ÷ 360 = 237.5 visits. Workers make 0.4 ÷ 4.4 of them = 21.59 */
    expect(coffee.footTraffic.total).toBeCloseTo(237.5, 2);
    expect(coffee.footTraffic.fromWorkers).toBeCloseTo(21.59, 2);
    expect(coffee.footTraffic.fromTransit).toBe(0);
  });

  it("works out rent, fit-out and payback", () => {
    /* ($40 + $15) × 1,250 = $68,750, and ÷ $855,000 = 8.04% */
    expect(coffee.rent.annual).toBe(68_750);
    expect(coffee.rent.ratio).toBeCloseTo(0.0804, 4);
    /* $200 × 1,250 = $250,000 */
    expect(coffee.fitOut.total).toBe(250_000);
    /* $855,000 × 25% − $68,750 = $145,000 */
    expect(coffee.economics.annualCashFlow).toBeCloseTo(145_000, 0);
    /* $250,000 ÷ $145,000 × 12 = 20.69 months */
    expect(coffee.economics.paybackMonths).toBeCloseTo(20.69, 2);
    expect(coffee.viability).toBe("strong");
    expect(coffee.flags).toEqual([]);
  });

  it("works out what the landlord gains", () => {
    const { uplift } = coffee;
    /*
     * The most it could pay: min($855,000 × 10% × 1.25, $213,750 − $250,000 ÷ 7) ÷ 1,250 − $15
     * = min($106,875, $178,036) ÷ 1,250 − $15 = $70.50
     */
    expect(uplift.supportableRentPsf).toBeCloseTo(70.5, 2);
    /*
     * Comfortable: min($85,500, $213,750 − $250,000 ÷ 4) ÷ 1,250 − $15 = $53.40
     * Agreed: $40 × (1 + 25% × (1 − $40 ÷ $53.40)) = $42.51
     */
    expect(uplift.achievableRentPsf).toBeCloseTo(42.51, 2);
    expect(uplift.rentUplift).toBeCloseTo(0.0627, 4);
    /* One year empty costs 10%: $40 × 96% × 90% ÷ 8% = $432 a square foot, × 1,250 = $540,000 */
    expect(uplift.valueVacant).toBeCloseTo(540_000, 4);
    /* $42.5094 × 96% ÷ 6% − $42.5094 × 6 ÷ 12 = $658.90 a square foot, × 1,250 = $823,619 */
    expect(uplift.valueLeased).toBeCloseTo(823_619, -1);
    expect(uplift.valueUplift).toBeCloseTo(283_619, -1);
  });

  it("counts transit riders who pass the door", () => {
    const withStop = smallCity({
      vacancy: {
        nearestTransit: { name: "Main", mode: "rail", lines: ["1"], distanceM: 100, dailyRiders: 20_000 },
      },
    });
    const result = simulateVacancy(
      buildCityModel(withStop.dataset, withStop.geometry, roundAssumptions()),
      "corner-unit",
    ).uses.find(({ use }) => use === "coffee")!;
    /* 20,000 riders halved at 100 m = 10,000, × 1% × $10 × 360 = $360,000 */
    const uncapped = result.capture.fromTransit * (result.revenue.demandCeiling / result.revenue.base);
    expect(uncapped).toBeCloseTo(360_000, 4);
    /* Demand is $4,400,000 × 20% + $360,000 = $1,240,000 */
    expect(result.revenue.demandCeiling).toBeCloseTo(1_240_000, 4);
  });

  it("wins less in a store below its ideal size", () => {
    const small = smallCity({ vacancy: { sqft: 800 } });
    const result = simulateVacancy(
      buildCityModel(small.dataset, small.geometry, roundAssumptions()),
      "corner-unit",
    ).uses.find(({ use }) => use === "coffee")!;
    /* (800 ÷ 1,250) ^ 0.5 = 0.8, so it wins $4,400,000 × 20% × 0.8 = $704,000 */
    expect(result.revenue.demandCeiling).toBeCloseTo(704_000, 4);
  });
});
