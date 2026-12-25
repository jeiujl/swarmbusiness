import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import { fromLocal } from "@/lib/time";
import type { HistoryEntry, PurchaseRequest } from "@/lib/types";
import {
  check,
  context,
  daysAgo,
  deniedByPerson,
  evidence,
  hoursAgo,
  past,
  request,
  settled,
  type World,
} from "./support";

const run = (history: HistoryEntry[], overrides: Partial<PurchaseRequest> = {}, rules: World["rules"] = {}) =>
  evaluate(request(overrides), context({ history: [...settled(), ...history], rules }));
const status = (...args: Parameters<typeof run>) => check(run(...args), "duplicateWindow").status;
const matches = (...args: Parameters<typeof run>) => evidence(run(...args), "duplicateWindow", "duplicate").matches;

describe("what counts as a duplicate", () => {
  it("matches the same item from the same vendor", () => {
    const result = run([past(daysAgo(7))]);
    expect(check(result, "duplicateWindow")).toMatchObject({ status: "review", risk: 45 });
    expect(evidence(result, "duplicateWindow", "duplicate").matches[0]).toMatchObject({
      sameVendor: true,
      daysApart: 7,
      state: "purchased",
    });
  });

  it("matches the same item from another vendor, with less weight", () => {
    const result = run([past(daysAgo(7), { vendorId: "dell" })]);
    expect(check(result, "duplicateWindow")).toMatchObject({ status: "review", risk: 35 });
  });

  it("matches the same vendor and amount under another name", () => {
    const renamed = { itemKey: "host-metrics", item: "Host metrics add-on" };
    expect(status([past(daysAgo(7), renamed)])).toBe("review");
    expect(status([past(daysAgo(7), { ...renamed, amountCents: 1_200_01 })])).toBe("pass");
    expect(status([past(daysAgo(7), { ...renamed, category: "dev-tools" })])).toBe("pass");
    expect(status([past(daysAgo(7), { ...renamed, vendorId: "dell" })])).toBe("pass");
  });

  it("needs the same category as well as the same item", () => {
    expect(status([past(daysAgo(7), { category: "dev-tools" })])).toBe("pass");
  });

  it("counts a request still waiting, but not one the rules denied", () => {
    expect(status([past(daysAgo(7), {}, "waiting")])).toBe("review");
    expect(status([past(daysAgo(7), {}, "denied")])).toBe("pass");
  });

  it("looks back exactly as many days as the policy says", () => {
    expect(status([past(daysAgo(14))])).toBe("review");
    expect(status([past(daysAgo(15))])).toBe("pass");
    expect(status([past(daysAgo(15))], {}, { duplicateWindow: { days: 15 } })).toBe("review");
  });

  it("counts days on the company's calendar: 8 PM in New York is the next day in London", () => {
    const [match] = matches([past(fromLocal("2026-12-14 20:00"))]);
    expect(match.daysApart).toBe(3);
  });

  it("lists every match, most recent first, with the difference in amount", () => {
    const found = matches([
      past(daysAgo(9), { amountCents: 1_000_00 }),
      past(daysAgo(2), { vendorId: "dell", amountCents: 1_500_00 }),
      past(daysAgo(5), { itemKey: "host-metrics" }),
    ]);
    expect(found.map((match) => [match.daysApart, match.sameVendor, match.amountDeltaPct])).toEqual([
      [2, false, -20],
      [5, true, 0],
      [9, true, 20],
    ]);
  });

  it("calls a difference of a cent no difference", () => {
    expect(matches([past(daysAgo(7), { amountCents: 1_200_01 })])[0].amountDeltaPct).toBe(0);
  });

  it("can deny and can be off", () => {
    expect(status([past(daysAgo(7))], {}, { duplicateWindow: { action: "DENY" } })).toBe("deny");
    expect(status([past(daysAgo(7))], {}, { duplicateWindow: { enabled: false } })).toBe("off");
  });
});

describe("renewals", () => {
  const monthly = { billingCycle: "monthly" } as const;
  const annual = { billingCycle: "annual" } as const;
  const wide = { duplicateWindow: { days: 365 } };

  it("lets a monthly charge through once 24 days have passed, even in a stretched window", () => {
    const window = { duplicateWindow: { days: 45 } };
    expect(status([past(daysAgo(30), monthly)], monthly, window)).toBe("pass");
    expect(status([past(daysAgo(24), monthly)], monthly, window)).toBe("pass");
    expect(status([past(daysAgo(23), monthly)], monthly, window)).toBe("review");
  });

  it("lets an annual charge through once 292 days have passed", () => {
    const only = (days: number) =>
      check(
        evaluate(request(annual), context({ history: [past(daysAgo(days), annual)], rules: wide })),
        "duplicateWindow",
      ).status;
    expect(only(292)).toBe("pass");
    expect(only(291)).toBe("review");
  });

  it("does not excuse a one-time purchase, or a monthly plan bought during a paid year", () => {
    const window = { duplicateWindow: { days: 45 } };
    expect(status([past(daysAgo(30))], {}, window)).toBe("review");
    expect(status([past(daysAgo(30), monthly)], {}, window)).toBe("review");
    expect(status([past(daysAgo(30), annual)], monthly, window)).toBe("review");
  });

  it("does not excuse another vendor", () => {
    expect(
      status([past(daysAgo(30), { ...monthly, vendorId: "dell" })], monthly, { duplicateWindow: { days: 45 } }),
    ).toBe("review");
  });

  it("does not take the agent's word for it", () => {
    const paid = past(daysAgo(9), monthly);
    const result = run([paid], { ...monthly, renewalOf: paid.request.id });
    expect(check(result, "duplicateWindow").status).toBe("review");
    expect(check(result, "duplicateWindow").finding).toMatch(/calls this a renewal/);
    expect(check(run([paid], monthly), "duplicateWindow").finding).not.toMatch(/renewal/);
  });
});

describe("metered purchases", () => {
  const usage = { billingCycle: "usage" } as const;

  it("match only within 48 hours", () => {
    expect(status([past(hoursAgo(48), usage)], usage)).toBe("review");
    expect(status([past(hoursAgo(49), usage)], usage)).toBe("pass");
  });

  it("do not make a prepaid plan look like a duplicate", () => {
    expect(status([past(daysAgo(5), usage)], { billingCycle: "annual" })).toBe("pass");
  });

  it("still respect a window shorter than that", () => {
    expect(status([past(hoursAgo(47), usage)], usage, { duplicateWindow: { days: 1 } })).toBe("pass");
  });
});

describe("trying again after a denial", () => {
  it("catches the same item, from any vendor, at any amount", () => {
    const denied = deniedByPerson(daysAgo(3), daysAgo(2));
    const again = run([denied]);
    expect(check(again, "duplicateWindow")).toMatchObject({ status: "review", risk: 40 });
    expect(evidence(again, "duplicateWindow", "duplicate").matches[0].state).toBe("denied");
    expect(status([denied], { vendorId: "github", amountCents: 990_00 })).toBe("review");
  });

  it("measures the window from the denial", () => {
    expect(status([deniedByPerson(daysAgo(20), daysAgo(14))])).toBe("review");
    expect(status([deniedByPerson(daysAgo(20), daysAgo(15))])).toBe("pass");
  });

  it("is not excused by a metered or monthly cycle", () => {
    expect(status([deniedByPerson(daysAgo(6), daysAgo(5), { billingCycle: "usage" })], { billingCycle: "usage" })).toBe(
      "review",
    );
  });

  it("is not what happens to a repeat of something a person approved", () => {
    const denied = deniedByPerson(daysAgo(6), daysAgo(5));
    const approved: HistoryEntry = {
      ...denied,
      state: "purchased",
      review: denied.review && { ...denied.review, verdict: "APPROVED" },
    };
    const result = run([approved]);
    expect(check(result, "duplicateWindow")).toMatchObject({ status: "review", risk: 45 });
    expect(result.headline).toBe("Same item bought 6 days ago");
  });

  it("does not treat another item at the same price as a retry", () => {
    expect(status([deniedByPerson(daysAgo(3), daysAgo(2), { itemKey: "host-metrics" })])).toBe("pass");
  });

  it("names the person and the day", () => {
    const denied = deniedByPerson(fromLocal("2026-12-15 09:00"), fromLocal("2026-12-15 14:30"));
    expect(check(run([denied]), "duplicateWindow").finding).toMatch(/Ifeoma Okafor denied .* on Dec 15/);
  });
});
