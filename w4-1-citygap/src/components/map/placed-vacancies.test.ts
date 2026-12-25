import { describe, expect, it } from "vitest";
import type { MapPoint } from "@/lib/types";
import { spreadShared } from "./placed-vacancies";

describe("spreadShared", () => {
  it("leaves storefronts with their own spot alone", () => {
    const points: MapPoint[] = [
      [0, 0],
      [3, 0],
      [0, 5],
    ];
    expect(spreadShared(points)).toEqual(points);
  });

  it("gives every unit in one building its own place, close to the building", () => {
    const spread = spreadShared(Array.from({ length: 7 }, (): MapPoint => [40, 40]));
    for (const [i, [u, v]] of spread.entries()) {
      expect(Math.hypot(u - 40, v - 40)).toBeLessThan(2);
      for (const [x, y] of spread.slice(i + 1)) {
        expect(Math.hypot(u - x, v - y)).toBeGreaterThan(1);
      }
    }
  });
});
