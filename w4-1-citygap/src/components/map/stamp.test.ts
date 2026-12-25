import { describe, expect, it } from "vitest";
import { CATEGORY_MARKS } from "@/components/ui";
import { relativePath, stampPath } from "./stamp";

/** Follows relative commands and lists the corners they reach. */
function corners(d: string): [number, number][] {
  let [x, y] = [0, 0];
  return Array.from(d.matchAll(/([mlhva])([^mlhvaZ]*)/g), ([, command, rest]) => {
    const values = rest.trim().split(" ").map(Number);
    if (command === "h") x += values[0];
    else if (command === "v") y += values[0];
    else [x, y] = [x + values.at(-2)!, y + values.at(-1)!];
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  });
}

describe("relativePath", () => {
  it("draws the same square, step by step", () => {
    expect(relativePath("M-4 -4H4V4H-4Z", 1)).toBe("m-4 -4h8v8h-8Z");
    expect(corners(relativePath("M-4 -4H4V4H-4Z", 0.5))).toEqual([
      [-2, -2],
      [2, -2],
      [2, 2],
      [-2, 2],
    ]);
  });

  it("scales the radii of an arc and keeps its flags", () => {
    expect(relativePath(CATEGORY_MARKS.restaurants, 2)).toBe(
      "m9 0a9 9 0 1 1 -18 0a9 9 0 1 1 18 0Z",
    );
  });

  it.each(Object.entries(CATEGORY_MARKS))("keeps every corner of the %s mark", (_, mark) => {
    const absolute = relativePath(mark, 1);
    const largest = Math.max(...corners(absolute).flat().map(Math.abs));
    expect(absolute).not.toMatch(/NaN|[MLHVA]/);
    expect(largest).toBeGreaterThan(3.8);
    expect(largest).toBeLessThanOrEqual(5.2);
  });
});

describe("stampPath", () => {
  it("puts the mark at every place", () => {
    expect(stampPath("M-1 -1H1V1Z", ["M10 20", "M30 40"], 1)).toBe(
      "M10 20m-1 -1h2v2ZM30 40m-1 -1h2v2Z",
    );
  });

  it("draws nothing without places", () => {
    expect(stampPath("M-1 -1H1V1Z", [], 1)).toBe("");
  });
});
