import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { ERP_LAYOUTS, erpFile } from "@/lib/export/erp";
import { quoteTable, quoteText } from "@/lib/export/quote-email";
import { quoteHtml } from "@/lib/export/quote-html";
import { quoteSheet } from "@/lib/export/quote-sheet";
import { unitMoney } from "@/lib/format";
import { erpFileReplaced, isLiveRelease, orderWrittenBefore, seenByCustomer } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import { BRAND, event, line, ONE_LINE, quoteOf, SECRETS } from "./export-fixtures";

/** What leaves the building about money, on paper and in files. */

const FINE = quoteOf([
  line(1, { qty: 1000, unitPrice: 1.565, uom: "FT" }),
  line(2, { qty: 12.5, unitPrice: 2.345, uom: "FT", extended: 29.31 }),
  line(3, { qty: 1000, unitPrice: 0.0745, extended: 74.5 }),
  line(4),
]);
const bare = (text: string) => Number(text.replace(/[$,]/g, ""));

describe("a price for one, on every paper", () => {
  it("is printed with two to four decimals, so quantity times price is the total beside it", () => {
    const { lines } = quoteSheet(FINE, BRAND);
    expect(lines.map(({ price }) => price)).toEqual(["1.565", "2.345", "0.0745", "8.28"]);
    expect(lines.map(({ qty }) => qty)).toEqual(["1,000", "12.5", "1,000", "12"]);
    for (const { qty, price, extended } of lines) {
      expect(Math.round(bare(qty) * bare(price) * 100 + 1e-6) / 100).toBe(bare(extended));
    }
  });

  it("is the same figure in the text, the email and the file", () => {
    for (const text of [quoteText(FINE, BRAND), quoteTable(FINE, BRAND).text, quoteHtml(FINE, BRAND)]) {
      for (const price of ["1.565", "2.345", "0.0745", "8.28"]) expect(text).toContain(price);
    }
    expect(unitMoney(1.565)).toBe("$1.565");
  });

  it("comes without a cost, a margin, a floor, a vendor or a manager", () => {
    const allowed = quoteOf(
      [line(1, { unitPrice: 9.8765, vendor: SECRETS.vendor, exception: { reason: SECRETS.reason, approvedBy: SECRETS.approvedBy }, recovered: SECRETS.recovered })],
      { notices: [{ kind: "credit-hold", note: SECRETS.notice }] },
    );
    const papers = [quoteText(allowed, BRAND), quoteTable(allowed, BRAND).text, quoteHtml(allowed, BRAND), JSON.stringify(quoteSheet(allowed, BRAND))];
    const never = [SECRETS.vendor, SECRETS.reason, SECRETS.approvedBy, SECRETS.notice, "31.31", "7.777", "41.9", "9.6"];
    for (const paper of papers) for (const secret of never) expect(paper).not.toContain(secret);
  });

  it("reaches the ERP as it was quoted, in every layout", () => {
    for (const layout of ERP_LAYOUTS) {
      const [header, ...rows] = parseCsv(erpFile([FINE], layout).text);
      const at = (field: string) => layout.columns.findIndex((column) => column.field === field);
      expect(header[at("unitPrice")]).toBeTruthy();
      expect(rows.slice(0, 4).map((row) => Number(row[at("unitPrice")])), layout.id).toEqual([1.565, 2.345, 0.0745, 8.28]);
      expect(rows.slice(0, 4).map((row) => Number(row[at("quantity")])), layout.id).toEqual([1000, 12.5, 1000, 12]);
    }
  });
});

describe("a file that replaces another", () => {
  const again = { ...ONE_LINE, revision: 2 };

  it("says which revision it is, in every layout and in its name", () => {
    for (const layout of ERP_LAYOUTS) {
      const at = layout.columns.findIndex(({ field }) => field === "revision");
      expect(at, layout.id).toBeGreaterThan(-1);
      expect(parseCsv(erpFile([again], layout).text)[1][at], layout.id).toBe("2");
      expect(erpFile([again], layout).filename, layout.id).toContain("Q-10432 rev 2 for");
      expect(erpFile([ONE_LINE], layout).filename, layout.id).not.toContain("rev");
    }
  });

  it("charges the delivery once", () => {
    const quote = quoteOf([line(1), line(2), line(3)]);
    for (const layout of ERP_LAYOUTS) {
      const at = layout.columns.findIndex(({ field }) => field === "freight");
      const cells = parseCsv(erpFile([quote, quote], layout).text).slice(1);
      if (at >= 0) expect(cells.map((row) => row[at]), layout.id).toEqual(["35.00", "", "", "35.00", "", ""]);
      else expect(cells.filter((row) => row.includes("FREIGHT")), layout.id).toHaveLength(2);
    }
  });

  it("is announced when the order was written before", () => {
    const written = { ...ONE_LINE, events: [...ONE_LINE.events, event("released", new Date(2026, 11, 31, 13, 30).toISOString())] };
    const soon = new Date(2027, 0, 12);
    expect(orderWrittenBefore([ONE_LINE], soon)).toBeNull();
    expect(orderWrittenBefore([written], soon)).toBe("Already written on Dec 31, 1:30 PM. This one replaces it.");
    expect(orderWrittenBefore([written], new Date(2028, 0, 12))).toBe("Already written on Dec 31, 2026, 1:30 PM. This one replaces it.");
    expect(orderWrittenBefore([written, ONE_LINE, written], soon)).toBe("2 of these orders were already written. This file replaces them.");
  });
});

describe("the file of an earlier revision", () => {
  const at = (hour: number) => new Date(2026, 11, 31, hour, 30).toISOString();
  const with_ = (...events: Quote["events"]): Quote => ({ ...ONE_LINE, events });
  const start = [event("approved", at(9)), event("released", at(13))];
  const soon = new Date(2027, 0, 12);

  it("is named until it is replaced, and what replaced it afterwards", () => {
    expect(erpFileReplaced(with_(...start), soon)).toBeNull();
    const revised = [...start, event("revised", at(14))];
    expect(erpFileReplaced(with_(...revised), soon)).toBe(
      "An ERP file of an earlier revision was saved on Dec 31, 1:30 PM. A new one replaces it.",
    );
    expect(erpFileReplaced(with_(...revised, event("released", at(15))), soon)).toBe(
      "ERP file saved on Dec 31, 3:30 PM. It replaces the one from Dec 31, 1:30 PM.",
    );
  });

  it("is not called a file when the live connection took the order", () => {
    const live = { ...event("released", at(13)), note: "Sent to the ERP" };
    expect(erpFileReplaced(with_(event("approved", at(9)), live, event("revised", at(14))), soon)).toBe(
      "An earlier revision went to the ERP on Dec 31, 1:30 PM. This one has to replace it there.",
    );
  });

  it("tells a saved file from an order the ERP has", () => {
    expect(["Sent to the ERP", "ERP reference SO-1042"].map((note) => isLiveRelease({ note }))).toEqual([true, true]);
    expect([undefined, "Epicor Eclipse file"].map((note) => isLiveRelease({ note }))).toEqual([false, false]);
  });
});

describe("what the customer has seen", () => {
  const with_ = (...events: Quote["events"]): Quote => ({ ...ONE_LINE, events });
  const [filed, sent] = [event("approved", "2027-01-12T10:00:00.000Z"), event("sent", "2027-01-12T11:00:00.000Z")];

  it("is the revision that was sent, and not one made after it", () => {
    expect(seenByCustomer(with_(filed))).toBe(false);
    expect(seenByCustomer(with_(filed, sent))).toBe(true);
    const revised = event("revised", "2027-01-13T10:00:00.000Z");
    expect(seenByCustomer(with_(filed, sent, revised))).toBe(false);
    expect(seenByCustomer(with_(filed, sent, revised, event("sent", "2027-01-13T12:00:00.000Z")))).toBe(true);
    expect(seenByCustomer(with_(filed, sent, event("won", "2027-01-13T09:00:00.000Z"), revised))).toBe(false);
  });
});

describe("the sales tax row", () => {
  const row = (quote: Quote) => quoteSheet(quote, BRAND).totals.at(-1)!;

  it("says that delivery is taxed where it is", () => {
    const madison = quoteOf([line(1)], { branch: "MSN" });
    const taxed = { ...madison, totals: { ...madison.totals, tax: 7.39 } };
    expect(row(taxed)).toEqual({ label: "Sales tax, 5.5% on parts and delivery", value: "$7.39" });
    const pickedUp = { ...madison, totals: { ...madison.totals, freight: 0, tax: 5.46 } };
    expect(row(pickedUp).label).toBe("Sales tax, 5.5%");
    expect(row(ONE_LINE).label).toMatch(/^Sales tax, [\d.]+%$/);
  });

  it("says exempt only for an account that is", () => {
    const exempt = { ...ONE_LINE, totals: { ...ONE_LINE.totals, tax: 0 } };
    expect(row(exempt).value).toBe("Exempt");
    const tiny = quoteOf([line(1, { qty: 1, unitPrice: 0.05, extended: 0.05 })]);
    expect(row({ ...tiny, totals: { ...tiny.totals, tax: 0 } }).value).toBe("$0.00");
  });
});
