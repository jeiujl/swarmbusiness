import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { linear, roundTicks } from "@/lib/plot";

describe("linear", () => {
  it("maps both ends and what lies between, in either direction", () => {
    const up = linear([0, 200], [100, 0]);
    expect([up(0), up(50), up(200)]).toEqual([100, 75, 0]);
  });

  it("puts a range without width at its start instead of dividing by zero", () => {
    expect(linear([5, 5], [10, 90])(5)).toBe(10);
  });
});

describe("roundTicks", () => {
  it("counts in round amounts", () => {
    expect(roundTicks(26_000_00)).toEqual([0, 10_000_00, 20_000_00, 30_000_00]);
    expect(roundTicks(4_800_00)).toEqual([0, 2_000_00, 4_000_00, 6_000_00]);
    expect(roundTicks(0)).toEqual([0]);
  });

  it("always starts at zero, covers the largest value and stays within the number of steps", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5_000_000_00 }), fc.integer({ min: 1, max: 8 }), (max, steps) => {
        const ticks = roundTicks(max, steps);
        expect(ticks[0]).toBe(0);
        expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
        expect(ticks.at(-2)).toBeLessThan(max);
        expect(ticks.length - 1).toBeLessThanOrEqual(steps);
        expect(ticks.every(Number.isInteger)).toBe(true);
      }),
    );
  });
});
