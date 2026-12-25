import { describe, expect, it } from "vitest";
import { wholeParts } from "./format";

describe("whole parts", () => {
  it("gives the last unit to the largest remainder", () => {
    expect(wholeParts([742.3, 14.2, 0.5])).toEqual([742, 14, 1]);
    expect(wholeParts([33.4, 33.3, 33.3])).toEqual([34, 33, 33]);
  });

  it("leaves whole numbers and zeros alone", () => {
    expect(wholeParts([3, 0, 7])).toEqual([3, 0, 7]);
    expect(wholeParts([0, 0])).toEqual([0, 0]);
    expect(wholeParts([])).toEqual([]);
  });

  it("always adds up to the rounded total and moves no part by one or more", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const parts = Array.from({ length: (seed % 6) + 1 }, (_, i) => ((seed * 7919 + i * 104729) % 9973) / 37);
      const rounded = wholeParts(parts);
      const add = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
      expect(add(rounded)).toBe(Math.round(add(parts)));
      rounded.forEach((value, i) => expect(Math.abs(value - parts[i])).toBeLessThan(1));
    }
  });
});
