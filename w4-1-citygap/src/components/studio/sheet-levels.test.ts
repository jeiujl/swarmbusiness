import { describe, expect, it } from "vitest";
import { nearestLevel, sheetHeights } from "./sheet-levels";

describe("sheetHeights", () => {
  it("leaves map in view at every height of an ordinary phone", () => {
    const { peek, half, full } = sheetHeights(768);
    expect(peek).toBeLessThan(half);
    expect(half).toBeLessThan(full);
    expect(full).toBeLessThan(768);
  });

  it("never gives a sheet taller than a very low screen", () => {
    expect(sheetHeights(80).peek).toBe(80);
  });
});

describe("nearestLevel", () => {
  const heights = { peek: 100, half: 400, full: 700 };

  it("snaps to the closest height", () => {
    expect(nearestLevel(heights, 180)).toBe("peek");
    expect(nearestLevel(heights, 330)).toBe("half");
    expect(nearestLevel(heights, 690)).toBe("full");
  });

  it("stays in range when a flick aims past the ends", () => {
    expect(nearestLevel(heights, -500)).toBe("peek");
    expect(nearestLevel(heights, 2000)).toBe("full");
  });
});
