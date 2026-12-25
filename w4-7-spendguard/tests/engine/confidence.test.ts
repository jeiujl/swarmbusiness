import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import { fromLocal } from "@/lib/time";
import type { HistoryEntry, PurchaseRequest } from "@/lib/types";
import { check, context, daysAgo, evidence, hoursAgo, ledger, past, request, settled, type World } from "./support";

const run = (overrides: Partial<PurchaseRequest> = {}, world: World = {}) =>
  evaluate(request(overrides), context(world));
const lines = (overrides: Partial<PurchaseRequest> = {}, world: World = {}) => ledger(run(overrides, world));

const unlisted = { vendorId: "tokenquay", category: "api-credits", itemKey: "llm-api-credits" } as const;

describe("the confidence ledger", () => {
  it("keeps one point back when there is nothing to deduct", () => {
    expect(lines()).toEqual({ "never-certain": -1 });
  });

  it("deducts for a vendor that is not approved, and for one nobody has used", () => {
    expect(lines({ ...unlisted, amountCents: 50_00 }, { history: [] })).toEqual({
      "unlisted-vendor": -12,
      "first-purchase": -16,
    });
  });

  it("deducts for an imitation on top of the missing approval", () => {
    const imitation = lines({ vendorId: "notlon", category: "saas", itemKey: "notes" });
    expect(imitation).toMatchObject({ "unlisted-vendor": -12, imitation: -8 });
  });

  it("deducts when this agent is new to a vendor others use", () => {
    const history = settled().map((entry) => ({ ...entry, request: { ...entry.request, agentId: "procurement" } }));
    expect(lines({}, { history })).toEqual({ "new-to-agent": -4 });
  });

  it("deducts for thin price history, unless the vendor itself is new", () => {
    const other = past(daysAgo(60), { itemKey: "log-storage" });
    const noRange = { typicalPrice: { lowCents: 1, highCents: 2, cycle: "annual" as const, per: "year" } };
    expect(lines({}, { history: [other], vendors: { datadog: noRange } })).toEqual({ "no-price-history": -8 });
    expect(lines({}, { history: [other] })).toEqual({ "never-certain": -1 });
    expect(lines({}, { history: [past(daysAgo(60))] })).toEqual({ "thin-price-history": -5 });
    expect(lines({}, { history: [past(daysAgo(60)), past(daysAgo(50))] })).toEqual({ "thin-price-history": -5 });
    expect(lines({}, { history: [] })).toEqual({ "first-purchase": -16 });
  });

  it("deducts for a price out of line, more when it doubled", () => {
    expect(lines({ amountCents: 1_600_00 })).toEqual({ "price-out-of-line": -8 });
    expect(lines({ amountCents: 2_400_00 })).toEqual({ "price-out-of-line": -14 });
  });

  it("deducts for the innocent explanations of a duplicate", () => {
    const after = (entry: HistoryEntry, overrides: Partial<PurchaseRequest> = {}) =>
      lines(overrides, { history: [...settled(), entry] });
    expect(after(past(daysAgo(5), { vendorId: "dell" }))).toEqual({ "bought-elsewhere": -10 });
    expect(after(past(daysAgo(5)))).toEqual({ "second-order": -6 });
    expect(after(past(daysAgo(5), { amountCents: 1_250_00 }))).toEqual({ "second-order": -9 });
  });

  it("deducts for the innocent explanation of a split", () => {
    const piece = (hours: number) =>
      past(hoursAgo(hours), { amountCents: 2_600_00, itemKey: `part-${hours}`, billingCycle: "one-time" });
    const big = { amountCents: 2_700_00, itemKey: "part-0" };
    expect(lines(big, { history: [...settled(), piece(3)] })).toMatchObject({ "unrelated-pieces": -9 });
    expect(lines(big, { history: [...settled(), piece(3), piece(5)] })).toMatchObject({ "unrelated-pieces": -5 });
  });

  it("deducts outside working hours only when that check triggered", () => {
    expect(lines({ submittedAt: fromLocal("2026-12-16 02:14") })).toEqual({ "off-hours": -5 });
    expect(
      lines({ submittedAt: fromLocal("2026-12-16 02:14") }, { rules: { businessHours: { aboveCents: 2_000_00 } } }),
    ).toEqual({ "never-certain": -1 });
  });

  it("deducts within 3% below the limit", () => {
    const history = [120, 90, 60].map((days) => past(daysAgo(days), { amountCents: 4_900_00 }));
    expect(lines({ amountCents: 4_849_99 }, { history })).toEqual({ "never-certain": -1 });
    expect(lines({ amountCents: 4_850_00 }, { history })).toEqual({ "just-under-limit": -7 });
    expect(lines({ amountCents: 5_000_00 }, { history })).toEqual({ "just-under-limit": -7 });
    expect(lines({ amountCents: 5_000_01 }, { history })).toEqual({ "never-certain": -1 });
  });

  it("deducts when under a tenth of the budget would remain", () => {
    const rules = (budget: number) => ({ rules: { monthlyBudget: { budgetsCents: { "dev-infra": budget } } } });
    expect(lines({ amountCents: 900_00 }, rules(1_000_00))).toEqual({ "never-certain": -1 });
    expect(lines({ amountCents: 900_01 }, rules(1_000_00))).toEqual({ "little-budget-left": -4 });
    expect(lines({ amountCents: 1_000_00 }, rules(1_000_00))).toEqual({ "little-budget-left": -4 });
  });

  it("deducts for a justification under five words", () => {
    expect(lines({ justification: "Covers four new hosts" })).toEqual({ "thin-justification": -6 });
    expect(lines({ justification: "  Covers four   new hosts \n" })).toEqual({ "thin-justification": -6 });
    expect(lines({ justification: "" })).toEqual({ "thin-justification": -6 });
    expect(lines({ justification: "Covers the four new hosts" })).toEqual({ "never-certain": -1 });
  });
});

describe("confidence in a denial", () => {
  it("counts only what bears on the denying check", () => {
    const result = run(
      { ...unlisted, justification: "Cheap", submittedAt: fromLocal("2026-12-16 02:14") },
      { history: [], rules: { newVendor: { action: "DENY" } } },
    );
    expect(result.decision).toBe("DENY");
    expect(ledger(result)).toEqual({ "first-purchase": -16 });
    expect(result.confidence).toBe(84);
  });

  it("takes the most certain of several denying checks", () => {
    const result = run(
      { ...unlisted, amountCents: 26_000_00 },
      { history: [], rules: { newVendor: { action: "DENY" } } },
    );
    expect(result.confidence).toBe(99);
    expect(ledger(result)).toEqual({ "never-certain": -1 });
  });

  it("is 99% for a hard budget stop", () => {
    const result = run({}, { rules: { monthlyBudget: { budgetsCents: { "dev-infra": 100_00 } } } });
    expect(result).toMatchObject({ decision: "DENY", confidence: 99 });
  });
});

describe("the confidence floor", () => {
  /** Unlisted, new and barely explained: 100 - 12 - 16 - 6 = 66, with no rule objecting at $60. */
  const doubtful = { ...unlisted, amountCents: 60_00, justification: "Test credits" };

  it("sends a purchase nothing objects to for review when the evidence is thin", () => {
    const result = run(doubtful, { history: [] });
    expect(result).toMatchObject({ decision: "REVIEW", confidence: 66, risk: 15, triggered: ["confidenceFloor"] });
    expect(evidence(result, "confidenceFloor", "confidence")).toEqual({ kind: "confidence", value: 66, minimum: 70 });
  });

  it("starts below the minimum, not at it", () => {
    const floor = (minimum: number) => run(doubtful, { history: [], rules: { confidenceFloor: { minimum } } }).decision;
    expect(floor(66)).toBe("APPROVE");
    expect(floor(67)).toBe("REVIEW");
  });

  it("does not apply when another check already triggered, and can be off", () => {
    expect(check(run({ amountCents: 6_000_00 }), "confidenceFloor").status).toBe("na");
    expect(
      check(run(doubtful, { history: [], rules: { confidenceFloor: { enabled: false } } }), "confidenceFloor").status,
    ).toBe("off");
  });
});
