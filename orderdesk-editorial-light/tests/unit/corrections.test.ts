import { describe, expect, it } from "vitest";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK } from "@/lib/book";
import { correctionsFor } from "@/lib/corrections";
import { assemble, rfqDoc, seedFor, seedQuotes } from "@/lib/desk";
import { isWeekend } from "@/lib/documents";
import { quotable } from "@/lib/order";
import type { ExpectedLine, OrderLine } from "@/lib/types";
import { makeOrder, type LineSpec } from "./make-orders";

/** A request made of these lines, as we read it. */
function read(lines: LineSpec[]) {
  const { doc, result } = makeOrder("RFQ-1", { lines });
  return { text: doc.text, lines: result.lines };
}

const correct = (request: { text: string; lines: OrderLine[] }, key: ExpectedLine[]) =>
  correctionsFor(request.text, key, request.lines, "Renee Kowalczyk");

describe("what the rep put right on a past request", () => {
  it("is nothing where we read it right", () => {
    const request = read([{ mpn: "PLAIN1", qty: 4, text: "4 plain one" }]);
    const { decisions, added, named } = correct(request, [
      { text: "4 plain one", skuId: "TST-PLAIN1", qty: 4 },
    ]);
    expect(decisions).toEqual({});
    expect(added).toEqual([]);
    expect(named.size).toBe(0);
  });

  it("is the item and the count they really wanted", () => {
    const request = read([{ mpn: "PLAIN1", qty: 4, text: "6 plain two" }]);
    const { decisions } = correct(request, [{ text: "6 plain two", skuId: "TST-PLAIN2", qty: 6 }]);
    expect(decisions).toEqual({ L1: { skuId: "TST-PLAIN2", qty: 6 } });
  });

  it("leaves an item alone that would do as well, with its own count", () => {
    const request = read([{ mpn: "PLAIN1", qty: 4, text: "1 box plain" }]);
    const { decisions } = correct(request, [
      { text: "1 box plain", skuId: "TST-PLAIN2", alsoAcceptable: ["TST-PLAIN1"], qty: 1 },
    ]);
    expect(decisions).toEqual({});
  });

  it("takes off what nobody ordered, and what we do not carry", () => {
    const request = read([
      { mpn: "PLAIN1", qty: 4, text: "4 plain one" },
      { mpn: "PLAIN2", qty: 815, text: "call 815 before noon" },
      { mpn: "PLAIN2", qty: 1, text: "1 odd thing" },
    ]);
    const { decisions } = correct(request, [
      { text: "4 plain one", skuId: "TST-PLAIN1", qty: 4 },
      { text: "1 odd thing", skuId: null, qty: 1 },
    ]);
    expect(decisions).toEqual({ L2: { removed: true }, L3: { removed: true } });
  });

  it("puts on what they bought in for a line we do not carry", () => {
    const request = read([{ mpn: null, qty: 4, text: "6 fire dampers 12x12" }]);
    const sourced = {
      mpn: "FD-150", brand: "Greenheck", description: "FIRE DAMPER", category: "hvac-parts" as const,
      uom: "EA" as const, vendor: "Tamblin Air Products", cost: 52.4, leadDays: 6,
    };
    const { decisions, added } = correct(request, [{ text: "6 fire dampers 12x12", skuId: null, qty: 6, sourced }]);
    expect(decisions).toEqual({ L1: { sourced, qty: 6 } });
    expect(added).toEqual([]);
  });

  it("gives each line of the key to one of ours only", () => {
    const request = read([
      { mpn: "PLAIN1", qty: 2, text: "2 plain one" },
      { mpn: "PLAIN1", qty: 3, text: "3 plain one" },
    ]);
    const { decisions } = correct(request, [
      { text: "2 plain one", skuId: "TST-PLAIN1", qty: 2 },
      { text: "3 plain one", skuId: "TST-PLAIN1", qty: 3 },
    ]);
    expect(decisions).toEqual({});
  });

  it("uses the price they named", () => {
    const request = read([
      { mpn: "PLAIN1", qty: 4, asked: 4, text: "4 plain one at 14.50" },
      { mpn: "PLAIN2", qty: 1, asked: 120, text: "1 plain two" },
    ]);
    const { named } = correct(request, [
      { text: "4 plain one at 14.50", skuId: "TST-PLAIN1", qty: 4, requestedPrice: 14.5 },
      { text: "1 plain two", skuId: "TST-PLAIN2", qty: 1 },
    ]);
    expect([...named]).toEqual([
      ["L1", 14.5],
      ["L2", null],
    ]);
  });

  it("is a line of its own for words we passed over", () => {
    const { text } = read([{ mpn: "PLAIN1", qty: 4, text: "4 plain one\n2 of the big ones at 95" }]);
    const [line] = read([{ mpn: "PLAIN1", qty: 4, text: "4 plain one" }]).lines;
    const { decisions, added } = correct({ text, lines: [line] }, [
      { text: "4 plain one", skuId: "TST-PLAIN1", qty: 4 },
      { text: "2 of the big ones at 95", skuId: "TST-PLAIN2", qty: 2, requestedPrice: 95 },
    ]);
    expect(decisions).toEqual({});
    expect(added).toEqual([
      { id: "A1", skuId: "TST-PLAIN2", qty: 2, span: { start: 12, end: 35 }, requestedPrice: 95, by: "Renee Kowalczyk" },
    ]);
  });
});

describe("the ledger the demo opens with", () => {
  const filed = RFQS.filter((rfq) => rfq.quoted).map((rfq) => ({ rfq, ...seedFor(rfq.id)! }));

  it("sells everything that was ordered, or a stand-in for it, and nothing else", () => {
    for (const { rfq, quote } of filed) {
      const wanted = rfq.expected.lines.filter(({ skuId, sourced }) => skuId !== null || sourced);
      expect(quote!.lines.length, rfq.id).toBe(wanted.length);
      const ordered = wanted.flatMap(({ skuId, alsoAcceptable = [] }) => [skuId, ...alsoAcceptable]);
      const odd = quote!.lines.filter(
        ({ skuId, vendor, substitution }) =>
          !vendor && !ordered.includes(skuId) && substitution?.kind !== "stand-in",
      );
      expect(odd.map(({ asWritten }) => asWritten), rfq.id).toEqual([]);
    }
  });

  it("shows the same prices on the order as on its quote", () => {
    for (const { rfq, work, quote } of filed) {
      const { order } = assemble(rfqDoc(rfq.id)!, work, {}, DEMO_BOOK);
      const sold = (lines: { unitPrice: number; qty: number }[]) =>
        lines.map(({ qty, unitPrice }) => [qty, unitPrice]);
      expect(sold(quotable(order.lines)), rfq.id).toEqual(sold(quote!.lines));
    }
  });

  it("has every quote sent, answered and released in that order, on working days", () => {
    for (const { id, events } of seedQuotes()) {
      const times = events.map(({ at }) => Date.parse(at));
      expect(times, id).toEqual([...times].sort((a, b) => a - b));
      expect(new Set(times).size, id).toBe(times.length);
      const later = events.filter(({ kind }) => kind !== "approved");
      expect(later.filter(({ at }) => isWeekend(new Date(at))), id).toEqual([]);
    }
  });
});
