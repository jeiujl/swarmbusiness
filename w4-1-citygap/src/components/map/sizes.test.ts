import { describe, expect, it } from "vitest";
import { businessMarkSize, markScale, typeScale } from "./sizes";

const SCALES = Array.from({ length: 120 }, (_, i) => 0.3 * 1.04 ** i);

describe.each([
  ["type", typeScale, 1, 1.3],
  ["storefront marks", markScale, 0.825, 1.35],
  ["business marks", businessMarkSize, 2.6, 9.5],
] as const)("the size of %s", (_, sizeAt, smallest, largest) => {
  const sizes = SCALES.map(sizeAt);

  it("never shrinks on the way in and stays inside its limits", () => {
    expect(sizes.every((size, i) => i === 0 || size >= sizes[i - 1])).toBe(true);
    expect(sizes[0]).toBeCloseTo(sizeAt(0.3));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(smallest);
    expect(sizes.at(-1)).toBeCloseTo(largest);
  });
});

it("changes the size of names in a few steps, not on every frame", () => {
  expect(new Set(SCALES.map(typeScale)).size).toBeLessThanOrEqual(13);
});
