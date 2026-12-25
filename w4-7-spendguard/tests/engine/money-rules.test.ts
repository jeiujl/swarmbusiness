import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import { fromLocal } from "@/lib/time";
import type { PurchaseRequest } from "@/lib/types";
import { check, context, daysAgo, evidence, past, request, settled, type World } from "./support";

describe("the transaction limit", () => {
  const at = (amountCents: number, world: World = {}, overrides: Partial<PurchaseRequest> = {}) =>
    check(evaluate(request({ amountCents, ...overrides }), context(world)), "transactionLimit");
  const supplies = { agentId: "office-ops", category: "office", itemKey: "paper" } as const;

  it("reviews above the limit and denies above the hard limit", () => {
    expect(at(5_000_00)).toMatchObject({ status: "pass", risk: 0 });
    expect(at(5_000_01)).toMatchObject({ status: "review", risk: 25 });
    expect(at(25_000_00)).toMatchObject({ status: "review", risk: 25 });
    expect(at(25_000_01)).toMatchObject({ status: "deny", risk: 90 });
  });

  it("uses the owner's limit when it is lower", () => {
    expect(at(1_500_00, {}, supplies).status).toBe("pass");
    expect(at(1_500_01, {}, supplies)).toMatchObject({
      status: "review",
      evidence: { reviewAboveCents: 1_500_00, setBy: "owner" },
    });
  });

  it("uses the company's limit when that is lower", () => {
    const world = { rules: { transactionLimit: { reviewAboveCents: 1_000_00 } } };
    expect(at(1_000_01, world, supplies)).toMatchObject({
      status: "review",
      evidence: { reviewAboveCents: 1_000_00, setBy: "company" },
    });
  });

  it("compares in dollars, not in the invoice's currency", () => {
    expect(at(4_629_62, {}, { currency: "EUR" }).status).toBe("pass");
    expect(at(4_629_64, {}, { currency: "EUR" }).status).toBe("review");
  });

  it("can be off", () => {
    expect(at(90_000_00, { rules: { transactionLimit: { enabled: false } } }).status).toBe("off");
  });
});

describe("monthly budgets", () => {
  const BUDGET = { monthlyBudget: { budgetsCents: { "dev-infra": 10_000_00 }, denyOverPct: 25 } };
  const spent = (amountCents: number, at = daysAgo(5), state: "purchased" | "waiting" | "denied" = "purchased") =>
    past(at, { amountCents, itemKey: "cloud-bill", vendorId: "github" }, state);
  const buy = (amountCents: number, history = [spent(9_000_00)], rules: World["rules"] = BUDGET) =>
    evaluate(request({ amountCents, itemKey: "new-thing" }), context({ history: [...settled(), ...history], rules }));

  it("reviews past the budget and denies past the hard stop", () => {
    expect(check(buy(1_000_00), "monthlyBudget")).toMatchObject({ status: "pass", risk: 0 });
    expect(check(buy(1_000_01), "monthlyBudget")).toMatchObject({ status: "review", risk: 30 });
    expect(check(buy(3_500_00), "monthlyBudget")).toMatchObject({ status: "review", risk: 30 });
    expect(check(buy(3_500_01), "monthlyBudget")).toMatchObject({ status: "deny", risk: 80 });
  });

  it("counts approved spend only, and reports what is waiting", () => {
    const result = buy(1_000_00, [
      spent(9_000_00),
      spent(700_00, daysAgo(4), "waiting"),
      spent(800_00, daysAgo(3), "denied"),
    ]);
    expect(evidence(result, "monthlyBudget", "budget")).toEqual({
      kind: "budget",
      monthKey: "2026-12",
      budgetCents: 10_000_00,
      committedCents: 9_000_00,
      waitingCents: 700_00,
      projectedCents: 10_000_00,
    });
  });

  it("counts only this agent", () => {
    const other = past(daysAgo(5), { amountCents: 9_000_00, agentId: "procurement", itemKey: "laptops" });
    expect(evidence(buy(1_000_00, [other]), "monthlyBudget", "budget").committedCents).toBe(0);
  });

  it("turns the month over at midnight in New York, in winter and in summer time", () => {
    const committed = (now: string, earlier: string) => {
      const history = [past(earlier, { amountCents: 2_000_00, itemKey: "cloud-bill" })];
      const result = evaluate(request({ submittedAt: now, itemKey: "new-thing" }), context({ history, rules: BUDGET }));
      return evidence(result, "monthlyBudget", "budget").committedCents;
    };
    // Midnight on December 1 is 05:00 UTC. Midnight on November 1 is still daylight time, 04:00 UTC.
    expect(committed("2026-12-02T15:00:00.000Z", "2026-12-01T04:59:59.000Z")).toBe(0);
    expect(committed("2026-12-02T15:00:00.000Z", "2026-12-01T05:00:00.000Z")).toBe(2_000_00);
    expect(committed("2026-11-02T15:00:00.000Z", "2026-11-01T03:59:59.000Z")).toBe(0);
    expect(committed("2026-11-02T15:00:00.000Z", "2026-11-01T04:00:00.000Z")).toBe(2_000_00);
    // The last evening of November belongs to November, although it is already December in UTC.
    expect(committed("2026-12-01T04:30:00.000Z", "2026-11-03T15:00:00.000Z")).toBe(2_000_00);
  });

  it("does not apply without a budget, and can be off", () => {
    const none = { monthlyBudget: { budgetsCents: {} } };
    expect(check(buy(1_000_00, [], none), "monthlyBudget")).toMatchObject({ status: "na", evidence: null });
    expect(check(buy(90_000_00, [], { monthlyBudget: { enabled: false } }), "monthlyBudget").status).toBe("off");
  });

  it("treats a zero budget as a full stop", () => {
    const nothingAllowed = { monthlyBudget: { budgetsCents: { "dev-infra": 0 } } };
    expect(check(buy(1, [], nothingAllowed), "monthlyBudget").status).toBe("deny");
  });
});

describe("price changes", () => {
  const paid = (days: number, amountCents: number, overrides: Partial<PurchaseRequest> = {}) =>
    past(daysAgo(days), { amountCents, billingCycle: "monthly", ...overrides });
  const price = (
    amountCents: number,
    history = [paid(120, 1_000_00), paid(90, 1_000_00), paid(60, 1_000_00)],
    world: World = {},
  ) => evaluate(request({ amountCents, billingCycle: "monthly" }), context({ history, ...world }));

  it("reviews an increase above the allowance, and weighs a doubling more", () => {
    expect(check(price(1_250_00), "priceDeviation")).toMatchObject({ status: "pass", risk: 0 });
    expect(check(price(1_250_01), "priceDeviation")).toMatchObject({ status: "review", risk: 25 });
    expect(check(price(1_999_99), "priceDeviation").risk).toBe(25);
    expect(check(price(2_000_00), "priceDeviation").risk).toBe(40);
  });

  it("never objects to a lower price", () => {
    const result = price(100_00);
    expect(check(result, "priceDeviation").status).toBe("pass");
    expect(evidence(result, "priceDeviation", "price")).toMatchObject({
      basis: "history",
      baselineCents: 1_000_00,
      deviationPct: -90,
    });
  });

  it("calls a difference too small to show no difference at all", () => {
    // Rounding a tiny decrease gives -0, which reads "-0%" and turns into 0 once the workspace is saved as JSON.
    expect(evidence(price(999_99), "priceDeviation", "price").deviationPct).toBe(0);
    expect(evidence(price(1_000_01), "priceDeviation", "price").deviationPct).toBe(0);
    expect(evidence(price(999_00), "priceDeviation", "price").deviationPct).toBe(-0.1);
  });

  it("compares with the median of the last six purchases", () => {
    const lastSix = [500_00, 80_00, 2_000_00, 300_00, 1_200_00, 100_00];
    const history = [9_000_00, ...lastSix].map((cents, index) => paid(200 - index * 20, cents));
    const facts = evidence(price(400_00, history), "priceDeviation", "price");
    expect(facts.samples.map((sample) => sample.usdCents)).toEqual(lastSix);
    expect(facts.baselineCents).toBe(400_00);
  });

  it("counts the same item from any vendor, but only real purchases on the same cycle", () => {
    const history = [
      paid(120, 1_000_00, { vendorId: "dell" }),
      paid(110, 1_000_00),
      paid(100, 1_000_00),
      paid(90, 9_000_00, { billingCycle: "annual" }),
      past(daysAgo(80), { amountCents: 9_000_00, billingCycle: "monthly" }, "waiting"),
      past(daysAgo(70), { amountCents: 9_000_00, billingCycle: "monthly" }, "denied"),
      paid(60, 9_000_00, { itemKey: "something-else" }),
    ];
    expect(evidence(price(1_000_00, history), "priceDeviation", "price").samples).toHaveLength(3);
  });

  it("falls back to the vendor's usual range below three purchases", () => {
    const world = {
      vendors: {
        datadog: { typicalPrice: { lowCents: 800_00, highCents: 1_000_00, cycle: "monthly" as const, per: "month" } },
      },
    };
    const two = [paid(90, 100_00), paid(60, 100_00)];
    const facts = (amountCents: number) => evidence(price(amountCents, two, world), "priceDeviation", "price");
    expect(facts(900_00)).toMatchObject({ basis: "vendor-range", deviationPct: 0 });
    expect(facts(1_250_00)).toMatchObject({ basis: "vendor-range", baselineCents: 1_000_00, deviationPct: 25 });
    expect(facts(400_00)).toMatchObject({ basis: "vendor-range", baselineCents: 800_00, deviationPct: -50 });
    expect(check(price(1_250_00, two, world), "priceDeviation").status).toBe("pass");
    expect(check(price(1_250_01, two, world), "priceDeviation").status).toBe("review");
  });

  it("does not apply with nothing to compare, and can be off", () => {
    expect(check(price(1_000_00, [paid(60, 1_000_00)]), "priceDeviation")).toMatchObject({
      status: "na",
      evidence: null,
    });
    const off = price(9_000_00, undefined, { rules: { priceDeviation: { enabled: false } } });
    expect(check(off, "priceDeviation").status).toBe("off");
  });

  it("denies when told to", () => {
    const result = price(1_300_00, undefined, { rules: { priceDeviation: { action: "DENY" } } });
    expect(check(result, "priceDeviation").status).toBe("deny");
  });
});

describe("business hours", () => {
  const at = (wallClock: string, amountCents = 1_200_00, rules: World["rules"] = {}) =>
    check(evaluate(request({ submittedAt: fromLocal(wallClock), amountCents }), context({ rules })), "businessHours");

  it("opens on the hour and closes on the hour, company time", () => {
    expect(at("2026-12-17 06:59")).toMatchObject({ status: "review", risk: 10 });
    expect(at("2026-12-17 07:00").status).toBe("pass");
    expect(at("2026-12-17 18:59").status).toBe("pass");
    expect(at("2026-12-17 19:00").status).toBe("review");
  });

  it("reads the clock in New York across the daylight saving change", () => {
    // 11:30 UTC is 7:30 AM on Friday, October 30 and 6:30 AM on Monday, November 2.
    const on = (submittedAt: string) => check(evaluate(request({ submittedAt }), context()), "businessHours").status;
    expect(on("2026-10-30T11:30:00.000Z")).toBe("pass");
    expect(on("2026-11-02T11:30:00.000Z")).toBe("review");
  });

  it("covers weekends unless told otherwise", () => {
    expect(at("2026-12-19 11:00").status).toBe("review");
    expect(at("2026-12-20 11:00").status).toBe("review");
    expect(at("2026-12-19 11:00", 1_200_00, { businessHours: { weekdaysOnly: false } }).status).toBe("pass");
  });

  it("leaves small purchases alone", () => {
    expect(at("2026-12-16 02:14", 250_00).status).toBe("pass");
    expect(at("2026-12-16 02:14", 250_01).status).toBe("review");
  });

  it("can deny and can be off", () => {
    expect(at("2026-12-16 02:14", 1_200_00, { businessHours: { action: "DENY" } }).status).toBe("deny");
    expect(at("2026-12-16 02:14", 1_200_00, { businessHours: { enabled: false } }).status).toBe("off");
  });
});
