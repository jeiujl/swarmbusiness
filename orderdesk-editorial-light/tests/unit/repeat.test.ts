import { describe, expect, it } from "vitest";
import { isAnswered } from "@/lib/added-lines";
import { buildQuote } from "@/lib/order";
import { newWork, type OpenOrder } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { againRows, alsoWrote, pastOrders } from "@/lib/repeat";
import { allQuotes, openOrder, useDesk } from "@/lib/store";
import type { Quote, QuoteEventKind } from "@/lib/types";
import { makeOrder, NOW, type OrderSpec } from "./make-orders";

const DAY = 24;

/** A quote filed daysAgo, and what has happened to it since. */
function filed(id: string, daysAgo: number, spec: OrderSpec, ...since: QuoteEventKind[]): Quote {
  const { result, work, ctx, doc } = makeOrder(`RFQ-${id}`, { ...spec, hoursAgo: daysAgo * DAY + 1 });
  const approvedAt = new Date(NOW.getTime() - daysAgo * DAY * 3_600_000);
  const quote = buildQuote(result, work.decisions, ctx, { id, revision: 1, doc, approvedAt, by: "Renee", seconds: 20, touches: 1 });
  const events = since.map((kind, i) => ({ kind, at: new Date(approvedAt.getTime() + (i + 1) * 60_000).toISOString(), by: "Renee" }));
  return { ...quote, events: [...quote.events, ...events] };
}

const twoItems = { lines: [{ qty: 4 }, { mpn: "PLAIN2", qty: 2 }] };

describe("what an account had before", () => {
  const now = makeOrder("RFQ-9", { lines: [{ mpn: null, text: "same as last time" }] });

  it("is the last quotes of that account, latest first, with the items and how many", () => {
    const quotes = [filed("Q-1", 9, { lines: [{ qty: 1 }] }, "sent"), filed("Q-2", 3, twoItems, "sent", "won")];
    const past = pastOrders(quotes, now);
    expect(past.map(({ quoteId, won }) => [quoteId, won])).toEqual([["Q-2", true], ["Q-1", false]]);
    expect(past[0].items.map(({ sku, qty }) => [sku.mpn, qty])).toEqual([["PLAIN1", 4], ["PLAIN2", 2]]);
    expect(past[0].total).toBe(quotes[1].totals.total);
  });

  it("leaves out other accounts, quotes they turned down, and what came later", () => {
    const quotes = [
      filed("Q-1", 3, { ...twoItems, customerId: "C-2" }, "won"),
      filed("Q-2", 3, twoItems, "sent", "lost"),
      filed("Q-3", 0, twoItems, "won"),
    ];
    expect(pastOrders(quotes, now)).toEqual([]);
  });

  it("does not take a quote of this very request for an earlier order", () => {
    const own = { ...filed("Q-1", 3, twoItems, "won"), rfqId: now.doc.id };
    expect(pastOrders([own], now)).toEqual([]);
  });

  it("offers three at most, and nothing when nobody knows who wrote", () => {
    const quotes = [1, 2, 3, 4, 5].map((n) => filed(`Q-${n}`, n, twoItems, "won"));
    expect(pastOrders(quotes, now).map(({ quoteId }) => quoteId)).toEqual(["Q-1", "Q-2", "Q-3"]);
    expect(pastOrders(quotes, makeOrder("RFQ-9", { ...twoItems, customerId: null }))).toEqual([]);
  });

  it("names what cannot be put on again", () => {
    const quote = filed("Q-1", 3, twoItems, "won");
    quote.lines[1] = { ...quote.lines[1], skuId: "special", mpn: "HH84AA021" };
    const [past] = pastOrders([quote], now);
    expect(past.items.map(({ sku }) => sku.mpn)).toEqual(["PLAIN1"]);
    expect(past.gone).toEqual(["HH84AA021"]);
  });
});

describe("how many of each this time", () => {
  const desk = () => useDesk.getState();
  const DEMO = openOrder(desk(), "RFQ-2034")!;
  const [past] = pastOrders(allQuotes(desk()), DEMO);
  let written = 0;
  /** The same account writes something else about the same order. */
  function wrote(text: string, change: (open: OpenOrder) => object = () => ({})): OpenOrder {
    const doc = { ...pastedDoc(text, new Date(DEMO.doc.receivedAt)), id: `RFQ-again-${written++}` };
    const state = (more: object = {}) =>
      openOrder({ ...desk(), docs: [doc], work: { [doc.id]: { ...newWork(DEMO.ctx.book, 0), customerId: DEMO.ctx.customer!.id, ...more } } }, doc.id)!;
    return state(change(state()));
  }
  const line = (open: OpenOrder) => open.result.lines.find(({ source }) => /last time/.test(source.text))!;
  const changed = (open: OpenOrder) =>
    againRows(past, open, line(open).id).flatMap(({ sku, had, qty, why, on }) =>
      why === "same" && !on ? [] : [[sku.mpn, had, qty, why, on?.n ?? null]],
    );

  it("starts from what they wrote beside it", () => {
    expect(alsoWrote(DEMO, line(DEMO), againRows(past, DEMO, line(DEMO).id))).toBe("but double the wire");
    // The two more round caps have a line of their own, so they are not counted here again.
    expect(changed(DEMO)).toEqual([
      ["TRCFD405", 2, 2, "same", 2],
      ["TSTAT-18-5-250", 2, 4, "said", null],
    ]);
  });

  it("leaves an item to the line they gave it", () => {
    const open = wrote("same as last time but 9 C240A");
    expect(changed(open)).toEqual([["C240A", 4, 0, "own-line", 2]]);
    // With that line off the order, nobody knows how many they want.
    const without = wrote("same as last time but 9 C240A", ({ result }) => ({ decisions: { [result.lines[1].id]: { removed: true } } }));
    expect(changed(without)).toEqual([["C240A", 4, 4, "unclear", null]]);
  });

  it("asks about words that fit two items", () => {
    const open = wrote("same as last time but 5 of the capacitors");
    expect(changed(open).map(([, , , why]) => why)).toEqual(["unclear", "unclear"]);
  });

  it("finds what they wrote before it, in the row and further down", () => {
    const words = (text: string) => { const open = wrote(text); return alsoWrote(open, line(open), againRows(past, open, line(open).id)); };
    expect(words("same as last time")).toBeNull();
    expect(words("same as last time.")).toBeNull();
    expect(words("Same as last time, no filters\nThanks")).toBe("no filters");
    expect(words("Same as last time.\nNo filters this time please\nMike")).toBe("No filters this time please");
    expect(words("Same as last time.\nThanks, Mike")).toBeNull();
    expect(words("double the wire, otherwise same as last time")).toBe("double the wire");
  });
});

describe("words that lines added by hand answer", () => {
  const source = { start: 4, end: 21, text: "same as last time", parts: [] };

  it("are done with, but only those very words", () => {
    const added = { id: "A1", source };
    expect(isAnswered({ source }, [added])).toBe(true);
    expect(isAnswered({ source: { ...source, end: 30 } }, [added])).toBe(false);
    // Two items read from one row stand on their own.
    expect(isAnswered({ source }, [{ id: "L2", source }])).toBe(false);
  });
});
