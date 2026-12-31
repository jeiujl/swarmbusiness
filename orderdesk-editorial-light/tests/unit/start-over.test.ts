import { beforeEach, describe, expect, it } from "vitest";
import { indexBook } from "@/lib/book";
import { pastedDoc } from "@/lib/documents";
import { buildReport } from "@/lib/export/reports";
import { REPORT_DEFAULTS } from "@/lib/export/report-records";
import { allQuotes, openOrder, useDesk } from "@/lib/store";
import { account, item } from "./make-orders";

/** A quote that went out stays on file, whatever becomes of the order it was made from. */

const desk = () => useDesk.getState();
let last = 0;
const paste = (text: string, customerId = "C-1"): string => {
  const doc = { ...pastedDoc(text, new Date()), id: `again-${(last += 1)}` };
  desk().open(doc);
  desk().setCustomer(doc.id, customerId);
  desk().skip();
  return doc.id;
};
const filed = () => desk().quotes.map(({ id, revision, customer }) => `${id} rev ${revision} ${customer.name}`);

beforeEach(() => {
  desk().resetDemo();
  desk().setBook(indexBook({ version: "start-over", customers: [account("C-1", "Test Mechanical"), account("C-2", "Other Electric")], skus: [item("PLAIN1", 10)] }));
});

describe("starting an order over", () => {
  it("keeps the quote that went out, and its number", () => {
    const first = paste("10 PLAIN1");
    const quote = desk().approveOrder(first)!;
    desk().logQuote(quote.id, "sent");
    desk().revise(first);
    desk().restart(first);
    expect(filed()).toEqual([`${quote.id} rev 1 Test Mechanical`]);

    const next = desk().approveOrder(paste("2 PLAIN1", "C-2"))!;
    expect(next.id).not.toBe(quote.id);
  });

  it("drops every choice, and files the next revision of the same quote", () => {
    const docId = paste("10 PLAIN1");
    const quote = desk().approveOrder(docId)!;
    desk().revise(docId);
    desk().decide(docId, "L1", { qty: 4 });
    desk().restart(docId);
    expect(openOrder(desk(), docId)!.order.lines[0].qty).toBe(10);

    desk().setCustomer(docId, "C-1");
    desk().approveOrder(docId);
    expect(filed()).toEqual([`${quote.id} rev 2 Test Mechanical`]);
  });

  it("leaves nothing behind of an order that was never filed", () => {
    const docId = paste("10 PLAIN1");
    desk().decide(docId, "L1", { qty: 4 });
    desk().restart(docId);
    expect(desk().work[docId]).toMatchObject({ decisions: {}, quoteId: null, approved: false });
  });
});

describe("the customer's copy of the account review", () => {
  const review = () => {
    const state = desk();
    const records = { quotes: allQuotes(state), earlier: state.earlier, requests: [], asks: [], accounts: [account("C-1", "Test Mechanical")] };
    const report = buildReport(records, { ...REPORT_DEFAULTS, report: "account", account: "C-1", copy: "customer" }, new Date(), "Test");
    return JSON.stringify(report);
  };

  it("shows the revision they have while the newer one has not gone out", () => {
    const docId = paste("10 PLAIN1");
    const quote = desk().approveOrder(docId)!;
    desk().logQuote(quote.id, "sent");
    desk().revise(docId);
    desk().decide(docId, "L1", { qty: 37 });
    const newer = desk().approveOrder(docId)!;
    const { total } = quote.totals;
    expect(newer.revision).toBe(2);
    expect(review()).toContain(total.toFixed(2));
    expect(review()).not.toContain(newer.totals.total.toFixed(2));

    desk().logQuote(quote.id, "sent");
    expect(review()).toContain(newer.totals.total.toFixed(2));
    expect(review()).not.toContain(total.toFixed(2));
  });
});
