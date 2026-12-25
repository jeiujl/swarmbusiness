import { describe, expect, it } from "vitest";
import { deskList, RETAINER } from "./rate-card";

describe("rate card", () => {
  it("starts every desk inside the retainer range", () => {
    for (const desk of deskList) {
      const monthly = desk.startingPoint.jobsPerMonth * desk.pricePerJob;
      expect(monthly, desk.name).toBeGreaterThanOrEqual(RETAINER.min);
      expect(monthly, desk.name).toBeLessThanOrEqual(RETAINER.max);
    }
  });
});
