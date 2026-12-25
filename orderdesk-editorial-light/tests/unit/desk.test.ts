import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBook } from "@/lib/book";
import type { OpenOrder } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { isReleased, quoteStatus } from "@/lib/quotes";
import { openOrder, useDesk } from "@/lib/store";
import type { Customer, LineDecision, Sku } from "@/lib/types";

/**
 * The rules of the desk itself, on a three-item catalog small enough to check
 * by hand. Matching is tested elsewhere: these lines are exact part numbers.
 */

const item = (mpn: string, cost: number, more: Partial<Sku> = {}): Sku => ({
  id: `TST-${mpn}`,
  mpn,
  brand: "Test",
  description: `BREAKER ${mpn}`,
  kind: "breaker",
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost,
  list: cost * 3,
  stock: { RFD: 100, MSN: 0, DBQ: 0 },
  leadDays: 4,
  aliases: [],
  subs: [],
  replaces: [],
  ...more,
});

const account: Customer = {
  id: "C-1",
  name: "Test Mechanical",
  trade: "HVAC contractor",
  tier: "contract", // breakers: 26% target, 19% floor
  contacts: [],
  domains: ["test.example"],
  branch: "RFD",
  terms: "Net 30",
  taxExempt: true,
  address: [],
  // Costs 10.00 today, so 11.00 is a 9.1% margin: well under the floor.
  lastPaid: { "TST-LOWPRICE": { price: 11, daysAgo: 200 } },
  flags: [{ kind: "po-required", note: "Invoices without a PO number are returned." }],
};

const BOOK = indexBook({
  version: "test",
  customers: [account],
  skus: [
    item("PLAIN1", 10),
    item("LOWPRICE", 10),
    item("SHORT1", 10, {
      stock: { RFD: 2, MSN: 0, DBQ: 0 },
      subs: [{ skuId: "TST-PLAIN1", grade: "direct", note: "Same frame." }],
    }),
  ],
});

const desk = () => useDesk.getState();
const order = (id: string): OpenOrder => openOrder(desk(), id)!;

let next = 0;
function put(text: string): string {
  const doc = { ...pastedDoc(text, new Date()), id: `doc-${next++}` };
  desk().open(doc);
  desk().setCustomer(doc.id, "C-1");
  desk().skip();
  return doc.id;
}

beforeEach(() => {
  desk().resetDemo();
  desk().setBook(BOOK);
  desk().setPerson("renee");
});

describe("prices under the floor", () => {
  it("offers the last price paid, stops on it, and recommends today's price", () => {
    const id = put("4 LOWPRICE");
    const { order: o, readiness } = order(id);
    expect(o.lines[0].unitPrice).toBe(11);
    expect(o.lines[0].issues).toMatchObject([{ code: "below-floor", severity: "stop" }]);
    expect(o.lines[0].price?.recommended).toBe(13.52); // 10 / (1 - 0.26), rounded up
    expect(readiness).toEqual({ kind: "fixes", count: 1 });
  });

  it("files at the recommended price in one click and counts what it recovered", () => {
    const id = put("4 LOWPRICE");
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({ unitPrice: 13.52, recoveredFrom: "last-paid" });
    expect(quote.totals.recovered).toBe(10.08); // (13.52 - 11) x 4
    expect(quote.totals.total).toBe(quote.totals.subtotal + quote.totals.freight);
  });

  it("waits for a manager, and only the manager's answer releases it", () => {
    const id = put("4 LOWPRICE");
    desk().askException(id, "L1", { price: 11.5, reason: "Matching a competitor" });
    expect(order(id).readiness).toEqual({ kind: "waiting", lineIds: ["L1"] });
    expect(desk().approveOrder(id)).toBeNull();

    desk().setPerson("dale");
    desk().answerException(id, "L1", { approved: true, granted: 12 });
    expect(order(id).order.lines[0]).toMatchObject({ unitPrice: 12, ready: true });

    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({
      unitPrice: 12,
      exception: { reason: "Matching a competitor", approvedBy: "Dale Brandt" },
    });
  });

  it("covers the approved price and above, never below it", () => {
    const id = put("4 LOWPRICE");
    desk().setPerson("dale");
    desk().askException(id, "L1", { price: 11.5, reason: "One time" });
    expect(order(id).readiness.kind).toBe("ready");
    desk().decide(id, "L1", { price: 11.25 });
    expect(order(id).order.lines[0].ready).toBe(false);
    desk().decide(id, "L1", { price: 11.75 });
    expect(order(id).order.lines[0].ready).toBe(true);
  });

  it("goes back to the recommended price after a no", () => {
    const id = put("4 LOWPRICE");
    desk().askException(id, "L1", { price: 11, reason: "He always pays 11" });
    desk().setPerson("dale");
    desk().answerException(id, "L1", { approved: false, note: "Copper is up 9%" });
    const [line] = order(id).order.lines;
    expect(line.issues[0].message).toContain("Declined by Dale Brandt: Copper is up 9%");
    expect(desk().approveOrder(id)!.lines[0].unitPrice).toBe(13.52);
  });

  it("does not carry an approved price over to a different item", () => {
    const id = put("4 LOWPRICE");
    desk().setPerson("dale");
    desk().askException(id, "L1", { price: 10.5, reason: "One time" });
    desk().decide(id, "L1", { skuId: "TST-PLAIN1" });
    const [line] = order(id).order.lines;
    expect(line.unitPrice).toBe(13.52);
    expect(desk().work[id].decisions.L1.exception).toBeUndefined();
  });
});

describe("stock and special orders", () => {
  it("quotes a short item at its lead time when there is no stand-in on offer", () => {
    const id = put("6 SHORT1");
    expect(order(id).order.lines[0].issues[0]).toMatchObject({ code: "short-stock", severity: "stop" });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0].availability).toBe("2 now, 4 in 4 days");
  });

  it("prices a sourced part by its category and never stops on stock", () => {
    const id = put("2 PLAIN1");
    const sourced: LineDecision["sourced"] = {
      mpn: "ODD-77",
      brand: "Oddments",
      description: "BREAKER ODD-77",
      category: "breakers",
      uom: "EA",
      vendor: "Midwest Breaker Exchange",
      cost: 40,
      leadDays: 9,
    };
    desk().decide(id, "L1", { sourced });
    expect(order(id).readiness).toEqual({ kind: "ready" });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({
      mpn: "ODD-77",
      unitPrice: 54.06, // 40 / (1 - 0.26), rounded up
      availability: "Special order, 9 days",
      vendor: "Midwest Breaker Exchange",
    });
  });
});

describe("filing and revising", () => {
  it("numbers quotes in order and keeps the number through a revision", () => {
    const first = put("2 PLAIN1");
    const second = put("3 PLAIN1");
    const a = desk().approveOrder(first)!;
    const b = desk().approveOrder(second)!;
    expect(Number(b.id.slice(2))).toBe(Number(a.id.slice(2)) + 1);

    desk().logQuote(a.id, "sent");
    expect(desk().approveOrder(first)).toBeNull(); // already filed
    desk().revise(first);
    desk().decide(first, "L1", { qty: 5 });
    const again = desk().approveOrder(first)!;

    expect(again).toMatchObject({ id: a.id, revision: 2 });
    expect(again.lines[0].qty).toBe(5);
    expect(again.events.map((e) => e.kind)).toEqual(["approved", "sent", "revised"]);
    expect(quoteStatus(again, new Date())).toBe("open"); // the new revision has not gone out
    expect(desk().quotes.filter((q) => q.id === a.id)).toHaveLength(1);
  });

  it("does not let later floor changes touch an approved order", () => {
    const id = put("2 PLAIN1");
    desk().approveOrder(id);
    desk().setFloor("breakers", "contract", 0.6);
    expect(order(id).order.lines[0].ready).toBe(true);
    expect(order(put("2 PLAIN1")).order.lines[0].price?.floorPct).toBe(0.6);
  });

  it("carries the account's flags to the quote until they are settled", () => {
    const quote = desk().approveOrder(put("2 PLAIN1"))!;
    expect(quote.notices).toMatchObject([{ kind: "po-required" }]);
    expect(isReleased(quote)).toBe(false);
  });

  it("files several orders at once and shares out the time", () => {
    const ids = [put("2 PLAIN1"), put("4 LOWPRICE"), put("nothing to see here")];
    const quotes = desk().approveMany(ids, 60);
    expect(quotes).toHaveLength(2);
    expect(quotes[0].approval.seconds).toBe(20);
  });
});

describe("handling time", () => {
  it("counts attention, not the hours the tab was left open", () => {
    vi.useFakeTimers({ now: new Date("2027-01-12T09:00:00") });
    try {
      const id = put("2 PLAIN1");
      vi.advanceTimersByTime(20_000);
      desk().decide(id, "L1", { qty: 3 });
      vi.advanceTimersByTime(3 * 3600_000); // lunch
      const quote = desk().approveOrder(id)!;
      expect(quote.approval.seconds).toBe(140); // 20, then the two-minute cap
      expect(quote.approval.touches).toBe(3); // account, quantity, approval
    } finally {
      vi.useRealTimers();
    }
  });
});
