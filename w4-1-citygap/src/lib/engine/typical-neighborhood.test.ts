import { describe, expect, it } from "vitest";
import type { Neighborhood } from "../types";
import { typicalNeighborhood } from ".";
import { smallCity } from "./small-city.fixture";

const [area] = smallCity().dataset.neighborhoods;
const withIncome = (medianHouseholdIncome: number, renterShare?: number): Neighborhood => ({
  ...area,
  medianHouseholdIncome,
  renterShare,
});

describe("typical neighborhood", () => {
  it("takes the middle value, so one very rich area does not move it", () => {
    const typical = typicalNeighborhood([withIncome(60_000), withIncome(400_000), withIncome(80_000)]);
    expect(typical.medianHouseholdIncome).toBe(80_000);
  });

  it("averages the two middle values of an even number", () => {
    const typical = typicalNeighborhood([60_000, 70_000, 80_000, 90_000].map((income) => withIncome(income)));
    expect(typical.medianHouseholdIncome).toBe(75_000);
  });

  it("skips areas without a value and gives up when there is none", () => {
    expect(typicalNeighborhood([withIncome(1, 0.4), withIncome(1), withIncome(1, 0.6)]).renterShare).toBe(0.5);
    expect(typicalNeighborhood([withIncome(1), withIncome(1)]).renterShare).toBeNull();
    expect(typicalNeighborhood([]).population).toBeNull();
  });
});
