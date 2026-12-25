import { describe, expect, it } from "vitest";
import type { MapPoint } from "@/lib/types";
import { indexPoints } from "./point-index";

describe("indexPoints", () => {
  const points = Array.from({ length: 4000 }, (_, i): MapPoint => [
    ((i * 7919) % 1700) - 780,
    ((i * 104_729) % 820) - 420,
  ]);
  const index = indexPoints(points);

  it("agrees with a full search", () => {
    for (let i = 0; i < 300; i++) {
      const at: MapPoint = [((i * 337) % 1700) - 780, ((i * 911) % 820) - 420];
      const best = Math.min(...points.map(([u, v]) => Math.hypot(u - at[0], v - at[1])));
      const found = points[index.nearest(at, Infinity)];
      expect(Math.hypot(found[0] - at[0], found[1] - at[1])).toBeCloseTo(best);
    }
  });

  it("ignores points out of reach", () => {
    expect(index.nearest([90_000, 0], 10)).toBe(-1);
  });

  it.each([
    [[]],
    [[[5, 5]]],
    [
      [
        [5, 5],
        [9, 5],
      ],
    ],
    [
      [
        [5, 5],
        [5, 5],
        [5, 5],
      ],
    ],
  ] as MapPoint[][][])("copes with very few points", (few) => {
    const found = indexPoints(few).nearest([5, 5], 2);
    expect(found >= 0).toBe(few.length > 0);
  });
});
