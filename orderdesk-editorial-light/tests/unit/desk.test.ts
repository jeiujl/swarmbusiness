import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBook } from "@/lib/book";
import { draftOf, headerAsRead, type OpenOrder } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { nextStepLabel, readinessLabel } from "@/lib/labels";
import { contactOf } from "@/lib/order-details";
import { isReleased, quoteStatus } from "@/lib/quotes";
import { openOrder, undoable, useDesk } from "@/lib/store";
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
    item("ALONE1", 10, { stock: { RFD: 2, MSN: 0, DBQ: 0 } }),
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
    expect(readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: [] });
  });

  it("files at the recommended price in one click and counts what it recovered", () => {
    const id = put("4 LOWPRICE");
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({ unitPrice: 13.52, recoveredFrom: "last-paid" });
    expect(quote.totals.recovered).toBe(10.08); // (13.52 - 11) x 4
    expect(quote.totals.total).toBe(quote.totals.subtotal + quote.totals.freight);
  });

  it("knows that a price somebody raised is above the one they named, though the floor allowed theirs", () => {
    const id = put("4 PLAIN1 @ 14.00");
    desk().decide(id, "L1", { price: 15 });
    expect(desk().approveOrder(id)!.lines[0]).toMatchObject({ unitPrice: 15, recovered: 0, recoveredFrom: "requested" });
    const met = put("4 PLAIN1 @ 14.00");
    expect(desk().approveOrder(met)!.lines[0].recoveredFrom).toBeUndefined();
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
  it("takes the stand-in on offer when an item is short", () => {
    const id = put("6 SHORT1");
    expect(order(id).order.lines[0].issues[0]).toMatchObject({ code: "short-stock", severity: "stop" });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({
      mpn: "PLAIN1",
      availability: "In stock, Rockford",
      substitution: { kind: "stand-in", note: "In place of Test SHORT1. Same frame." },
    });
  });

  it("quotes a short item at its lead time when nothing can stand in", () => {
    const id = put("6 ALONE1");
    expect(order(id).order.lines[0].issues[0]).toMatchObject({ code: "short-stock", severity: "stop" });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({ mpn: "ALONE1", availability: "2 now, 4 in 4 days" });
  });

  it("quotes the item they asked for when the rep says to ship it late", () => {
    const id = put("6 SHORT1");
    desk().decide(id, "L1", { acceptShort: true });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines[0]).toMatchObject({ mpn: "SHORT1", availability: "2 now, 4 in 4 days" });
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

describe("lines added by hand", () => {
  it("become a line like any other, where their words stand", () => {
    const text = "2 PLAIN1\nand the usual twelve\n4 SHORT1";
    const id = put(text);
    const start = text.indexOf("the usual");
    const line = desk().addLine(id, { skuId: "TST-LOWPRICE", qty: 12, span: { start, end: start + 16 } })!;
    const { order: o, work } = order(id);
    expect(o.lines.map((l) => l.id)).toEqual(["L1", line, "L2"]);
    expect(o.lines[1]).toMatchObject({ qty: 12, source: { text: "the usual twelve" }, unitPrice: 11 });
    expect(o.lines[1].issues).toMatchObject([{ code: "below-floor" }]);
    expect(work.touches).toBe(2); // the account, then this

    const quote = desk().approveOrder(id)!;
    expect(quote.lines[1]).toMatchObject({ mpn: "LOWPRICE", unitPrice: 13.52, asWritten: "the usual twelve" });
  });

  it("go to the end when they were asked for on the phone, and get a stand-in when short", () => {
    const id = put("2 PLAIN1");
    const line = desk().addLine(id, { skuId: "TST-SHORT1", qty: 6 })!;
    const last = order(id).result.lines.at(-1)!;
    expect(last).toMatchObject({ id: line, source: { text: "" }, substitute: { skuId: "TST-PLAIN1" } });
    expect(last.match?.evidence).toEqual(["Added by Renee Kowalczyk"]);
  });

  it("keep numbers of their own, and leave no trace on the quote when taken off again", () => {
    const id = put("2 PLAIN1");
    const first = desk().addLine(id, { skuId: "TST-ALONE1", qty: 1 })!;
    const second = desk().addLine(id, { skuId: "TST-PLAIN1", qty: 3 })!;
    expect([first, second]).toEqual(["A1", "A2"]);
    desk().decide(id, first, { removed: true });
    const quote = desk().approveOrder(id)!;
    expect(quote.lines.map(({ qty }) => qty)).toEqual([2, 3]);
    expect(quote.notQuoted).toEqual([]);
  });

  it("cannot be put on an order that is filed", () => {
    const id = put("2 PLAIN1");
    desk().approveOrder(id);
    expect(desk().addLine(id, { skuId: "TST-PLAIN1", qty: 1 })).toBeNull();
  });

  it("say so when an imported catalog no longer has the item", () => {
    const id = put("2 PLAIN1");
    const line = desk().addLine(id, { skuId: "TST-ALONE1", qty: 1 })!;
    desk().setBook(indexBook({ version: "smaller", customers: [account], skus: [item("PLAIN1", 10)] }));
    const { order: o, readiness } = order(id);
    expect(o.lines.find((l) => l.id === line)?.issues).toMatchObject([{ code: "no-match", severity: "stop" }]);
    expect(readiness).toEqual({ kind: "partial", lineIds: [line], toAsk: 0 }); // the rest can go out and says so
    expect(desk().approveOrder(id)?.notQuoted).toHaveLength(0); // it was never in their words
  });
});

describe("lines without an item", () => {
  it("are never called ready: the list and the button both name them", () => {
    const id = put("2 PLAIN1\nsame as last time");
    const open = order(id);
    expect(open.readiness).toEqual({ kind: "partial", lineIds: ["L2"], toAsk: 1 });
    expect(readinessLabel(open.readiness)).toBe("1 to ask about");
    expect(nextStepLabel(open.readiness, open.order)).toBe("Approve without line 2");
  });

  it("do not hold up the rest, and the quote says where they stand", () => {
    const quote = desk().approveOrder(put("2 PLAIN1\nsame as last time"))!;
    expect(quote.lines.map(({ mpn }) => mpn)).toEqual(["PLAIN1"]);
    expect(quote.notQuoted).toEqual([{ text: "same as last time", reason: "Not clear which item" }]);
  });

  it("are done with once somebody leaves them off", () => {
    const id = put("2 PLAIN1\nsame as last time");
    desk().decide(id, "L2", { removed: true });
    expect(order(id).readiness).toEqual({ kind: "ready" });
  });

  it("are something to look at when there is nothing else, unless we do not carry it", () => {
    expect(order(put("need 2 of these")).readiness).toEqual({ kind: "look", lineIds: ["L1"] });
    expect(order(put("2 PLAIN1 and nothing else")).readiness.kind).toBe("ready");
    expect(order(put("5 unicorn saddles, size 14")).readiness).toEqual({ kind: "empty" });
  });
});

describe("details of the order set by hand", () => {
  const ASAP = "4 PLAIN1\nneed these ASAP, PO 88341";

  it("change the freight, the total and the quote, and one step takes them back", () => {
    const id = put(ASAP);
    const sent = order(id).order.totals;
    expect(sent).toMatchObject({ freight: 65, freightLabel: "Rush courier" });
    const undo = undoable([id], () => desk().setDetails(id, { delivery: "will-call", po: "88999", contact: "Sam Pike" }));
    const picked = order(id);
    expect(picked.order.totals).toMatchObject({ freight: 0, freightLabel: "Will call", total: sent.subtotal });
    expect(picked.result.header).toMatchObject({ byHand: ["delivery", "po", "contact"], po: { value: "88999", span: null } });
    expect(picked.work).toMatchObject({ detailsBy: "Renee Kowalczyk", touches: 2 }); // the account, then this
    expect(headerAsRead(picked).po).toMatchObject({ value: "88341" });

    undo();
    expect(order(id).order.totals).toEqual(sent);
    desk().setDetails(id, { delivery: "will-call", po: "88999" });
    expect(desk().approveOrder(id)).toMatchObject({ delivery: "will-call", po: "88999", totals: { freight: 0 } });
  });

  it("add up, and go when they are back to what was written or the order is started over", () => {
    const id = put(ASAP);
    desk().setDetails(id, { po: null });
    desk().setDetails(id, { job: "Unit 4" });
    expect(order(id).work.details).toEqual({ po: null, job: "Unit 4" });
    desk().setDetails(id, { po: "88341", job: null });
    expect(order(id).work.details).toBeUndefined();
    expect(order(id).work.detailsBy).toBeUndefined();
    desk().setDetails(id, { po: null });
    desk().restart(id);
    expect(order(id).result.header.po).toMatchObject({ value: "88341" });
  });

  it("take the sender off as the contact, and give him back when his name is typed again", () => {
    const from = { name: "Wes Hagemann", email: "wes@kpgrain.example" };
    const doc = { ...pastedDoc(ASAP, new Date()), id: `paste-from-${desk().docs.length}`, from };
    desk().open(doc);
    const read = headerAsRead(order(doc.id));
    desk().setDetails(doc.id, { contact: null });
    expect(contactOf(order(doc.id).result.header, doc)).toBeNull();
    desk().setDetails(doc.id, { contact: "Wes Hagemann" });
    expect(order(doc.id).work.details).toBeUndefined();
    expect(contactOf(order(doc.id).result.header, doc)).toBe("Wes Hagemann");
    expect(contactOf(read, doc)).toBe("Wes Hagemann");
  });

  it("can be tried out first, with every choice on the lines, and nothing is kept of it", () => {
    const id = put(ASAP);
    desk().decide(id, "L1", { qty: 7 });
    const before = order(id);
    const draft = draftOf(before, { delivery: "will-call" });
    expect(draft.order.totals).toMatchObject({ freight: 0, subtotal: before.order.totals.subtotal });
    expect(draft.order.lines[0].qty).toBe(7);
    expect(order(id)).toBe(before);
    expect(draftOf(before, before.work.details).order.totals).toEqual(before.order.totals);
  });

  it("stay what a person set when the account is changed, and cannot be touched once it is filed", () => {
    const id = put(ASAP);
    desk().setDetails(id, { delivery: "will-call", company: "Pike & Sons" });
    desk().setCustomer(id, null);
    expect(desk().approveOrder(id)).toMatchObject({ delivery: "will-call", customer: { id: null, name: "Pike & Sons" } });
    desk().setDetails(id, { delivery: "delivery" });
    expect(order(id).result.header.delivery).toBe("will-call");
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
