import { describe, expect, it } from "vitest";
import { desks } from "./rate-card";
import { jobEconomics } from "./unit-economics";

const document = desks.documents.pricePerJob;

describe("jobEconomics", () => {
  it.each([
    [8 * 60, 2.05, 22],
    [4 * 60, 5.05, 53],
    [90, 6.925, 73],
  ])("prices %i seconds of review on a document", (seconds, margin, share) => {
    const job = jobEconomics(document, seconds);
    expect(job.margin).toBeCloseTo(margin, 3);
    expect(Math.round(job.marginShare * 100)).toBe(share);
  });

  it("accounts for every cent of the price", () => {
    const job = jobEconomics(document, 200);
    expect(job.tooling + job.exceptions + job.review + job.margin).toBeCloseTo(document, 10);
  });

  it("shows a loss when review runs long", () => {
    expect(jobEconomics(document, 15 * 60).margin).toBeLessThan(0);
  });
});
