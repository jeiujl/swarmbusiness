import { describe, expect, it } from "vitest";
import { DEFAULT_MARGIN_RULES as DEFAULTS } from "@/data/margin-rules";
import { floorKey, rulesWith, type FloorChange } from "@/lib/floors";
import {
  floorsAtWork,
  impactOfCosts,
  impactOnOrders,
  impactOnSold,
  moneyIn,
  snapshotOf,
  soldSince,
} from "@/lib/impact";
import type { PriceException, Quote, QuoteLine } from "@/lib/types";
import { BOOK, makeOrder, NOW } from "./make-orders";

/** Breakers for contract accounts: 26% target, 19% floor. PLAIN1 costs $10, so the floor is $12.35. */
const floorTo = (to: number): FloorChange => ({
  key: floorKey("breakers", "contract"),
  category: "breakers",
  tier: "contract",
  from: DEFAULTS.breakers.floor.contract,
  to,
});
const drafted = (to: number) => rulesWith(DEFAULTS, [floorTo(to)]);

const waiting: PriceException = {
  price: 11.5,
  reason: "He has it in writing",
  askedBy: "Renee Kowalczyk",
  askedAt: NOW.toISOString(),
  status: "waiting",
};

describe("new floors and the orders on the desk", () => {
  // 12.50 is a 20% margin.
  const thin = makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1", qty: 10, asked: 12.5 }, { mpn: "PLAIN2" }] });

  it("stops a named price that is under the new floor", () => {
    const { stopped, passed } = impactOnOrders([thin], drafted(0.22));
    expect(passed).toEqual([]);
    expect(stopped).toEqual([
      expect.objectContaining({
        key: expect.stringMatching(/^RFQ-1:/),
        href: "/rfq/RFQ-1",
        customer: "Test Mechanical",
        item: "PLAIN1",
        qty: 10,
        price: 12.5,
        marginPct: 0.2,
        floorPct: 0.22,
        money: 3.3, // (12.83 - 12.50) x 10
      }),
    ]);
  });

  it("does not stop our own price, which moves with the floor", () => {
    expect(impactOnOrders([makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1" }] })], drafted(0.26)).stopped).toEqual([]);
  });

  it("lets a price through that is stopped today, or waits for a manager", () => {
    const stopped = makeOrder("RFQ-2", { lines: [{ mpn: "PLAIN1", qty: 2, asked: 11.5 }] });
    const asked = makeOrder("RFQ-3", {
      lines: [{ mpn: "PLAIN1", qty: 2, asked: 11.5 }],
      work: { decisions: { L1: { price: 11.5, exception: waiting } } },
    });
    const { passed } = impactOnOrders([stopped, asked], drafted(0.13));
    expect(passed.map(({ key, money }) => [key, money])).toEqual([
      [expect.stringMatching(/^RFQ-2:/), 1.7], // (12.35 - 11.50) x 2
      [expect.stringMatching(/^RFQ-3:/), 1.7],
    ]);
  });

  it("leaves alone what is filed, set aside, taken off or already approved by a manager", () => {
    const line = { mpn: "PLAIN1", asked: 12.5 };
    const allowed: PriceException = { ...waiting, price: 12.5, status: "approved", decidedBy: "Dale Brandt" };
    const orders = [
      makeOrder("RFQ-1", { lines: [line], work: { approved: true } }),
      makeOrder("RFQ-2", { lines: [line], work: { setAside: true } }),
      makeOrder("RFQ-3", { lines: [line], work: { decisions: { L1: { removed: true } } } }),
      makeOrder("RFQ-4", { lines: [line], work: { decisions: { L1: { price: 12.5, exception: allowed } } } }),
      null,
    ];
    expect(impactOnOrders(orders, drafted(0.25))).toEqual({ stopped: [], passed: [] });
  });

  it("puts the most money first", () => {
    const few = makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1", qty: 1, asked: 12.5 }] });
    const many = makeOrder("RFQ-2", { lines: [{ mpn: "PLAIN1", qty: 50, asked: 12.5 }] });
    const { stopped } = impactOnOrders([few, many], drafted(0.22));
    expect(stopped.map(({ docId }) => docId)).toEqual(["RFQ-2", "RFQ-1"]);
    expect(moneyIn(stopped)).toBe(16.83);
  });
});

describe("new floors and the quotes that went out", () => {
  const line = (more: Partial<QuoteLine>): QuoteLine => ({
    position: 1,
    skuId: "TST-PLAIN1",
    mpn: "PLAIN1",
    brand: "Test",
    description: "BREAKER PLAIN1",
    asWritten: "plain one",
    qty: 10,
    uom: "EA",
    unitPrice: 12.5,
    extended: 125,
    cost: 10,
    marginPct: 0.2,
    recovered: 0,
    availability: "In stock, Rockford",
    floorPct: 0.19,
    category: "breakers",
    ...more,
  });
  const quote = (id: string, lines: QuoteLine[], daysAgo = 1): Quote => {
    const at = new Date(NOW);
    at.setDate(at.getDate() - daysAgo);
    return {
      id,
      createdAt: at.toISOString(),
      customer: { id: "C-1", name: "Test Mechanical", address: [], terms: "Net 30", tier: "contract" },
      lines,
    } as unknown as Quote;
  };
  const since = new Date(2026, 10, 28);
  const sold = (...lines: Partial<QuoteLine>[]) =>
    soldSince([quote("Q-1", lines.map((more, i) => line({ position: i + 1, ...more })))], since, DEFAULTS, BOOK);

  it("reads the quotes of those days only, with the account's tier at the time", () => {
    const quotes = [quote("Q-2", [line({})], 45), quote("Q-1", [line({})], 46)];
    expect(soldSince(quotes, since, DEFAULTS, BOOK)).toMatchObject([
      { key: "Q-2:1", tier: "contract", category: "breakers", price: 12.5, marginPct: 0.2, asked: null, allowed: false },
    ]);
  });

  it("finds the category and the floor of a line filed before those were written down", () => {
    expect(sold({ category: undefined, floorPct: undefined })).toMatchObject([{ category: "breakers", floorPct: 0.19 }]);
  });

  it("counts prices between the old floor and the new one", () => {
    const { stopped, passed } = impactOnSold(sold({}, { unitPrice: 13.6 }), [floorTo(0.22)]);
    expect(stopped).toMatchObject([{ key: "Q-1:1", href: "/quotes/Q-1", price: 12.5, money: 3.3 }]);
    expect(passed).toEqual([]);
  });

  it("counts what would have gone out as asked, and what it would have cost us", () => {
    // They asked for 11.50 and we held it at the floor, 12.35.
    const { stopped, passed } = impactOnSold(sold({ unitPrice: 12.35, recovered: 8.5 }), [floorTo(0.13)]);
    expect(stopped).toEqual([]);
    expect(passed).toMatchObject([{ price: 11.5, money: 8.5, floorPct: 0.13 }]);
  });

  it("counts a price a manager approved, which would not have needed one", () => {
    const allowed = { unitPrice: 11.5, exception: { reason: "One time", approvedBy: "Dale Brandt" } };
    expect(impactOnSold(sold(allowed), [floorTo(0.13)]).passed).toMatchObject([{ price: 11.5, money: 0 }]);
    // It was under the old floor already, so a higher one changes nothing.
    expect(impactOnSold(sold(allowed), [floorTo(0.22)]).stopped).toEqual([]);
  });

  it("looks only at the floors that change", () => {
    const wire: FloorChange = { ...floorTo(0.5), key: floorKey("wire", "contract"), category: "wire" };
    // Filed under a lower floor than today's, which is no doing of this draft.
    expect(impactOnSold(sold({ floorPct: 0.1 }), [wire])).toEqual({ stopped: [], passed: [] });
  });

  it("adds up what the floors were worth", () => {
    const lines = sold(
      { unitPrice: 12.35, recovered: 8.5 },
      { unitPrice: 11.5, exception: { reason: "One time", approvedBy: "Dale Brandt" } },
      {},
    );
    expect(floorsAtWork(lines)).toEqual({ held: 1, kept: 8.5, allowed: 1, givenUp: 8.5 });
  });
});

describe("new costs and the orders on the desk", () => {
  const before = makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1", qty: 10, asked: 12.5 }, { mpn: null }] });
  const dearer = (cost: number) => {
    const { sku } = before.order.lines[0];
    const line = { ...before.order.lines[0], sku: { ...sku!, cost } };
    return { ...before, order: { ...before.order, lines: [line, before.order.lines[1]] } };
  };

  it("sees nothing where nothing moved", () => {
    expect(impactOfCosts(snapshotOf([before]), [before])).toEqual({ stopped: [], freed: 0, found: [], orders: 0, cost: 0 });
  });

  it("counts the orders whose costs moved, and by how much", () => {
    const { orders, cost } = impactOfCosts(snapshotOf([before]), [dearer(10.4), null]);
    expect([orders, cost]).toEqual([1, 4]);
  });
});
