import { describe, expect, it } from "vitest";
import { desks, RETAINER } from "@/config/rate-card";
import { summarizeJobs } from "@/lib/ledger/query";
import { latestMonth, ledgerJobs, ledgerMonths } from ".";

const every = ledgerMonths.flatMap((month) => ledgerJobs(month.id));

describe("the sample ledger", () => {
  it("gives every job its own number", () => {
    expect(new Set(every.map((job) => job.id)).size).toBe(every.length);
  });

  it("keeps each job inside its month and closes it after it arrived", () => {
    for (const month of ledgerMonths) {
      for (const job of ledgerJobs(month.id)) {
        expect(job.receivedAt.startsWith(month.id)).toBe(true);
        expect(job.closedAt).not.toBeNull();
        expect(Date.parse(job.closedAt!)).toBeGreaterThan(Date.parse(job.receivedAt));
      }
    }
  });

  it("prices every job from the rate card", () => {
    for (const job of every) expect(job.price).toBe(desks[job.desk].pricePerJob);
  });

  it("names a reviewer exactly when something was doubtful", () => {
    for (const job of every) expect(job.reviewer !== null).toBe(job.flags.length > 0);
  });

  it("bills a month that fits the retainer range", () => {
    const { billed } = summarizeJobs(ledgerJobs(latestMonth));
    expect(billed).toBeGreaterThan(RETAINER.min);
    expect(billed).toBeLessThan(RETAINER.max);
  });

  it("is empty for a month it does not have", () => {
    expect(ledgerJobs("2020-01")).toEqual([]);
  });
});
