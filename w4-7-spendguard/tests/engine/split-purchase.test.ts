import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import type { HistoryEntry, PurchaseRequest } from "@/lib/types";
import { check, context, evidence, hoursAgo, past, request, type World } from "./support";

const tablet = {
  agentId: "fleet-ops",
  vendorId: "dell",
  category: "hardware",
  item: "Rugged tablets, 6 units",
  itemKey: "rugged-tablet",
  amountCents: 4_890_00,
} as const;
const placed = (hours: number, overrides: Partial<PurchaseRequest> = {}, state: HistoryEntry["state"] = "purchased") =>
  past(hoursAgo(hours), { ...tablet, ...overrides }, state);
const run = (history: HistoryEntry[], overrides: Partial<PurchaseRequest> = {}, world: World = {}) =>
  evaluate(request({ ...tablet, ...overrides }), context({ history, ...world }));
const status = (...args: Parameters<typeof run>) => check(run(...args), "splitPurchase").status;

describe("split purchases", () => {
  it("adds up pieces that each stay under the limit", () => {
    const two = run([placed(3)]);
    expect(check(two, "splitPurchase")).toMatchObject({ status: "review", risk: 45 });
    const three = run([placed(5), placed(3, {}, "waiting")]);
    expect(check(three, "splitPurchase")).toMatchObject({ status: "review", risk: 55 });
    expect(evidence(three, "splitPurchase", "split")).toMatchObject({
      totalCents: 14_670_00,
      limitCents: 5_000_00,
      hoursSpan: 5,
    });
    expect(evidence(three, "splitPurchase", "split").pieces.map((piece) => piece.at)).toEqual([
      hoursAgo(5),
      hoursAgo(3),
      hoursAgo(0),
    ]);
  });

  it("triggers past the limit, not at it", () => {
    expect(status([placed(3, { amountCents: 2_500_00 })], { amountCents: 2_500_00 })).toBe("pass");
    expect(status([placed(3, { amountCents: 2_500_00 })], { amountCents: 2_500_01 })).toBe("review");
  });

  it("looks back as many hours as the policy says", () => {
    expect(status([placed(48)])).toBe("review");
    expect(status([placed(48.1)])).toBe("pass");
    expect(status([placed(48.1)], {}, { rules: { splitPurchase: { windowHours: 72 } } })).toBe("review");
  });

  it("follows one item across vendors, and one vendor across items", () => {
    expect(status([placed(3, { vendorId: "tokenquay" })])).toBe("review");
    expect(status([placed(3, { itemKey: "tablet-mounts" })])).toBe("review");
    expect(status([placed(3, { vendorId: "tokenquay", itemKey: "tablet-mounts" })])).toBe("pass");
  });

  it("ignores other agents, denied requests and small change", () => {
    expect(status([placed(3, { agentId: "procurement" })])).toBe("pass");
    expect(status([placed(3, {}, "denied")])).toBe("pass");
    expect(status([placed(3, { amountCents: 499_99 })])).toBe("pass");
    expect(status([placed(3, { amountCents: 500_00 })])).toBe("review");
  });

  it("leaves out earlier orders that were over the limit themselves", () => {
    expect(status([placed(3, { amountCents: 5_000_00 })])).toBe("review");
    expect(status([placed(3, { amountCents: 5_000_01 })])).toBe("pass");
  });

  it("does not apply when this order is over the limit on its own, or when there is no limit", () => {
    expect(status([placed(3)], { amountCents: 5_000_00 })).toBe("review");
    expect(status([placed(3)], { amountCents: 5_000_01 })).toBe("na");
    expect(status([placed(3)], {}, { rules: { transactionLimit: { enabled: false } } })).toBe("na");
  });

  it("uses the owner's limit when it is lower", () => {
    const stay = {
      agentId: "travel",
      vendorId: "github",
      category: "travel",
      itemKey: "hotel-nights",
      amountCents: 1_300_00,
    } as const;
    const result = run([placed(3, stay)], stay);
    expect(check(result, "splitPurchase").status).toBe("review");
    expect(evidence(result, "splitPurchase", "split").limitCents).toBe(2_500_00);
  });

  it("can deny and can be off", () => {
    expect(status([placed(3)], {}, { rules: { splitPurchase: { action: "DENY" } } })).toBe("deny");
    expect(status([placed(3)], {}, { rules: { splitPurchase: { enabled: false } } })).toBe("off");
  });
});
