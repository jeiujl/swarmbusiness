import { describe, expect, it } from "vitest";
import { mapDistance } from "@/lib/format";
import { scaleBar } from "./scale-bar";

describe("scaleBar", () => {
  it("picks a round distance that fits", () => {
    expect(scaleBar(0.48, 120)).toEqual({ meters: 5000, width: 96 });
    expect(scaleBar(3.33, 90).meters).toBe(500);
  });

  it.each([0.1, 0.4, 0.9, 2, 5, 11, 18])("fills at least 40%% of the room at scale %d", (scale) => {
    const { width } = scaleBar(scale, 100);
    expect(width).toBeLessThanOrEqual(100);
    expect(width).toBeGreaterThan(40);
  });
});

describe("mapDistance", () => {
  it("leaves out needless decimals", () => {
    expect(mapDistance(500)).toBe("500\u00a0m");
    expect(mapDistance(2000)).toBe("2\u00a0km");
  });
});
