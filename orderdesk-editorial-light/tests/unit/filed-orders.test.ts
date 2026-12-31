import { beforeEach, describe, expect, it } from "vitest";
import { asksOn, tally } from "@/lib/asks";
import { DEMO_BOOK, indexBook } from "@/lib/book";
import { pastedDoc } from "@/lib/documents";
import { seedFor } from "@/lib/desk";
import { askRecord } from "@/lib/export/report-gather";
import { openOrder, useDesk } from "@/lib/store";
import type { Sku } from "@/lib/types";
import { account, item } from "./make-orders";

/** Orders that somebody has already decided on: what was filed, and what a manager allowed. */

const PLAIN = item("PLAIN1", 10);
const book = (version: string, skus: Sku[]) =>
  indexBook({ version, customers: [account("C-1", "Test Mechanical")], skus });

const desk = () => useDesk.getState();
let last = 0;
const paste = (text: string): string => {
  const doc = { ...pastedDoc(text, new Date()), id: `filed-${(last += 1)}` };
  desk().open(doc);
  desk().setCustomer(doc.id, "C-1");
  desk().skip();
  return doc.id;
};
const lineOn = (docId: string) => openOrder(desk(), docId)!.order.lines[0];

beforeEach(() => {
  desk().resetDemo();
  desk().setBook(book("filed", [PLAIN]));
});

describe("an approved order", () => {
  it("shows what was filed, whatever the item costs today", () => {
    const docId = paste("10 PLAIN1");
    const quote = desk().approveOrder(docId)!;
    // The catalog it was filed from is gone, as it is after a reload.
    const { work } = desk();
    useDesk.setState({ work: { ...work, [docId]: { ...work[docId], bookVersion: "gone" } } });
    desk().setBook(book("dearer", [{ ...PLAIN, cost: 25, description: "RENAMED" }]));

    const { order } = openOrder(desk(), docId)!;
    const [filed] = quote.lines;
    expect(order.lines[0]).toMatchObject({ qty: 10, unitPrice: filed.unitPrice, extended: filed.extended, marginPct: filed.marginPct });
    expect(order.lines[0].sku).toMatchObject({ mpn: "PLAIN1", description: filed.description, cost: 10 });
    expect(order.totals).toEqual(quote.totals);
  });

  it("shows the item even when it has left the catalog", () => {
    const docId = paste("10 PLAIN1");
    const quote = desk().approveOrder(docId)!;
    const { work } = desk();
    useDesk.setState({ work: { ...work, [docId]: { ...work[docId], bookVersion: "gone" } } });
    desk().setBook(book("empty", [item("OTHER9", 3)]));
    const open = openOrder(desk(), docId)!;
    expect(open.order.lines[0]).toMatchObject({ unitPrice: quote.lines[0].unitPrice, approved: true });
    expect(open.order.totals.total).toBe(quote.totals.total);
    expect(open.filedNote).toBeUndefined();
  });

  it("says so when the lines cannot be shown as filed", () => {
    const docId = paste("10 PLAIN1");
    const quote = desk().approveOrder(docId)!;
    useDesk.setState({ quotes: [{ ...quote, lines: [...quote.lines, { ...quote.lines[0], position: 2 }] }] });
    const open = openOrder(desk(), docId)!;
    expect(open.filedNote).toBe(`These lines may not be as filed. Quote ${quote.id} has them as they went out.`);
    expect(open.order.totals).toEqual(quote.totals);
  });

  it("goes by today's prices again once it is being revised", () => {
    const docId = paste("10 PLAIN1");
    desk().approveOrder(docId);
    desk().setBook(book("dearer", [{ ...PLAIN, cost: 25 }]));
    desk().revise(docId);
    expect(lineOn(docId).price!.cost).toBe(25);
  });
});

describe("a manager's answer", () => {
  const ask = (docId: string) => {
    const [{ id }] = openOrder(desk(), docId)!.order.lines;
    desk().setPerson("renee");
    desk().askException(docId, id, { price: 11, reason: "Year end order" });
    desk().setPerson("dale");
    desk().answerException(docId, id, { approved: true });
    return id;
  };

  it("keeps the line it was given on, and stops the order when there is more of it", () => {
    const docId = paste("10 PLAIN1");
    const lineId = ask(docId);
    const { exception } = desk().work[docId].decisions[lineId];
    expect(exception!.terms).toEqual({ skuId: PLAIN.id, uom: "EA", qty: 10, cost: 10, floorPrice: 12.35, customerId: "C-1" });
    expect(lineOn(docId).ready).toBe(true);

    desk().decide(docId, lineId, { qty: 1000 });
    expect(lineOn(docId).ready).toBe(false);
    expect(lineOn(docId).issues.at(-1)!.message).toContain("Dale Brandt allowed $11.00 for 10. This is 1,000.");
    expect(openOrder(desk(), docId)!.readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: [] });
  });

  it("stops the order when an imported price list makes the item dearer", () => {
    const docId = paste("10 PLAIN1");
    ask(docId);
    desk().setBook(book("dearer", [{ ...PLAIN, cost: 10.8 }]));
    expect(lineOn(docId).ready).toBe(false);
  });

  it("is reported with the figures the manager saw, whatever the line has become", () => {
    const docId = paste("10 PLAIN1");
    const lineId = ask(docId);
    desk().decide(docId, lineId, { qty: 1000 });
    desk().setBook(book("dearer", [{ ...PLAIN, cost: 25 }]));
    const [answered] = asksOn(openOrder(desk(), docId)!);
    expect(answered.line).toMatchObject({ qty: 1000 });
    expect(askRecord(answered)).toMatchObject({ mpn: "PLAIN1", qty: 10, floorPrice: 12.35, account: { id: "C-1" } });
    expect(tally([answered]).givenUp).toBe(13.5);
  });

  it("is written on the seeds too", () => {
    desk().setBook(null);
    const { work } = seedFor("RFQ-2029")!;
    const { exception } = Object.values(work.decisions).find((decision) => decision.exception)!;
    expect(exception!.terms).toMatchObject({ qty: 12, cost: 247, floorPrice: 274.45, customerId: "C-1088" });
    expect(DEMO_BOOK.sku(exception!.terms!.skuId)?.mpn).toBe("LS-38-78-50");
  });
});
