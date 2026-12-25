import { describe, expect, it } from "vitest";
import { parseCsv, UTF8_BOM } from "@/lib/csv";
import {
  LEDGER_DEFAULTS,
  ledgerCounts,
  ledgerCsv,
  ledgerRows,
  ledgerTotals,
  NO_ACCOUNT,
  sumMoney,
  type LedgerFilters,
} from "@/lib/export/ledger";
import { inSpan, spanOf, spanWords } from "@/lib/export/period";
import type { Quote, QuoteEvent } from "@/lib/types";
import { line, quoteOf } from "./export-fixtures";

/** A Thursday, at noon. */
const NOW = new Date(2027, 0, 14, 12);
const at = (month: number, day: number, hour = 9) => new Date(2027, month - 1, day, hour).toISOString();
const event = (kind: QuoteEvent["kind"], when: string, note?: string): QuoteEvent => ({ kind, at: when, by: "Renee Kowalczyk", note });

/** A quote approved on a day, good for thirty more, with what happened to it since. */
function filed(id: string, approved: string, more: Partial<Quote> = {}, ...after: QuoteEvent[]): Quote {
  const validUntil = new Date(Date.parse(approved) + 30 * 86_400_000).toISOString();
  return quoteOf([line(1)], {
    id,
    receivedAt: approved,
    createdAt: approved,
    validUntil,
    events: [event("approved", approved), ...after],
    ...more,
  });
}

const DORSEY = quoteOf([]).customer;
const KETTLE = { ...DORSEY, id: "C-1088", name: "Kettle Valley Refrigeration", tier: "key" as const };
const COUNTER = { ...DORSEY, id: null, name: "Counter sale", tier: "counter" as const };

const OPEN = filed("Q-5", at(1, 14, 8), { rush: true });
const SENT = filed("Q-4", at(1, 11), { customer: KETTLE, branch: "MSN" }, event("sent", at(1, 11, 10)));
const WON = filed("Q-3", at(1, 6), { customer: COUNTER, po: null, job: null }, event("sent", at(1, 6)), event("won", at(1, 8), "PO DM-7781"));
const LOST = filed("Q-2", at(1, 4), { approval: { by: "Tomas Reyes", seconds: 40, touches: 1 } }, event("sent", at(1, 4)), event("lost", at(1, 7), "Price: 4% over, they said"));
const EXPIRED = filed("Q-1", new Date(2026, 11, 2, 9).toISOString(), { customer: KETTLE }, event("sent", new Date(2026, 11, 2, 9).toISOString()));
const ALL = [WON, OPEN, EXPIRED, SENT, LOST];

const shown = (filters: Partial<LedgerFilters>, quotes = ALL) =>
  ledgerRows(quotes, { ...LEDGER_DEFAULTS, ...filters }, NOW).map((quote) => quote.id);

describe("the ledger", () => {
  it("shows the newest first until told otherwise", () => {
    expect(shown({})).toEqual(["Q-5", "Q-4", "Q-3", "Q-2", "Q-1"]);
    expect(shown({ sort: "approved" })).toEqual(["Q-1", "Q-2", "Q-3", "Q-4", "Q-5"]);
    expect(shown({ sort: "something else" })).toEqual(shown({}));
  });

  it("gives every quote exactly one status, and the counts add up to all of them", () => {
    const statuses = ["open", "sent", "won", "lost", "expired"];
    const counts = ledgerCounts(ALL, LEDGER_DEFAULTS, "status", ["", ...statuses], NOW);
    expect(counts).toEqual({ "": 5, open: 1, sent: 1, won: 1, lost: 1, expired: 1 });
    expect(shown({ status: "expired" })).toEqual(["Q-1"]);
  });

  it("counts the values of one filter with the others left on", () => {
    const filters = { ...LEDGER_DEFAULTS, account: "C-1088" };
    expect(ledgerCounts(ALL, filters, "status", ["", "sent", "won"], NOW)).toEqual({ "": 2, sent: 1, won: 0 });
    expect(ledgerCounts(ALL, filters, "account", ["C-1088", "C-1042", NO_ACCOUNT], NOW)).toEqual({
      "C-1088": 2,
      "C-1042": 2,
      [NO_ACCOUNT]: 1,
    });
  });

  it("finds a quote by account, job, part number or the PO it was accepted under", () => {
    expect(shown({ q: "kettle" })).toEqual(["Q-4", "Q-1"]);
    expect(shown({ q: "harlem road" })).toEqual(["Q-5", "Q-4", "Q-2", "Q-1"]);
    expect(shown({ q: "dm-7781" })).toEqual(["Q-3"]);
    expect(shown({ q: "qo-120 kettle" })).toEqual(["Q-4", "Q-1"]);
    expect(shown({ q: "QO 120" })).toHaveLength(5);
    expect(shown({ q: "zzz" })).toEqual([]);
  });

  it("filters by rep, branch, tier, rush and orders without an ERP file", () => {
    expect(shown({ rep: "tomas" })).toEqual(["Q-2"]);
    expect(shown({ branch: "MSN" })).toEqual(["Q-4"]);
    expect(shown({ tier: "counter" })).toEqual(["Q-3"]);
    expect(shown({ rush: "yes" })).toEqual(["Q-5"]);
    expect(shown({ erp: "none" })).toEqual(["Q-3"]);
    const released = { ...WON, events: [...WON.events, event("released", at(1, 8, 11))] };
    expect(shown({ erp: "none" }, [released])).toEqual([]);
  });

  it("puts what runs out soonest first, and quotes that are settled last", () => {
    expect(shown({ sort: "until" }).slice(0, 2)).toEqual(["Q-4", "Q-5"]);
  });

  it("knows margin kept and exceptions from the lines", () => {
    const kept = filed("Q-7", at(1, 13));
    kept.totals.recovered = 4.2;
    const let_ = filed("Q-8", at(1, 13));
    let_.lines[0].exception = { reason: "Matched a competitor", approvedBy: "Dale Brandt" };
    expect(shown({ kept: "yes" }, [kept, let_])).toEqual(["Q-7"]);
    expect(shown({ exceptions: "yes" }, [kept, let_])).toEqual(["Q-8"]);
  });
});

describe("what is shown, added up", () => {
  it("comes out to the cent over many quotes", () => {
    // 0.1 + 0.2 is not 0.3 in binary, and a thousand of them would be visibly wrong.
    expect(sumMoney(Array.from({ length: 1000 }, () => 0.1))).toBe(100);
    const quotes = Array.from({ length: 300 }, (_, i) => filed(`Q-${i}`, at(1, 13)));
    const totals = ledgerTotals(quotes);
    expect(totals.total).toBe(Math.round(quotes[0].totals.total * 100) * 300 / 100);
    expect(totals.margin).toBe(Math.round((totals.subtotal - totals.cost) * 100) / 100);
    expect(totals.marginPct).toBeCloseTo(1 - totals.cost / totals.subtotal, 10);
  });

  it("is nothing, and not an error, when nothing is shown", () => {
    expect(ledgerTotals([])).toMatchObject({ quotes: 0, total: 0, marginPct: 0 });
  });
});

describe("a CSV of the view", () => {
  const { filename, text } = ledgerCsv([LOST, WON], NOW);
  const [head, ...rows] = parseCsv(text);
  const cell = (row: string[], name: string) => row[head.indexOf(name)];

  it("has the rows that were shown, in that order", () => {
    expect(filename).toBe("Quotes 2027-01-14.csv");
    expect(text.startsWith(UTF8_BOM)).toBe(true);
    expect(rows.map((row) => row[0])).toEqual(["Q-2", "Q-3"]);
  });

  it("carries the PO an order was accepted under, and why one was lost", () => {
    expect(cell(rows[1], "PO")).toBe("DM-7781");
    expect(cell(rows[0], "Why lost")).toBe("Price: 4% over, they said");
    expect(cell(rows[1], "Why lost")).toBe("");
  });

  it("does not let an account name run as a formula", () => {
    const hostile = filed("Q-9", at(1, 13), { customer: { ...DORSEY, name: '=HYPERLINK("http://x.example","a")' } });
    expect(ledgerCsv([hostile], NOW).text).toContain(`"'=HYPERLINK(""http://x.example"",""a"")"`);
  });
});

describe("periods", () => {
  it("starts a week on Monday", () => {
    expect(spanOf("week", NOW)).toEqual({
      from: "2027-01-11",
      to: "2027-01-14",
      before: { from: "2027-01-07", to: "2027-01-10" },
    });
    expect(spanOf("last-week", NOW)).toMatchObject({ from: "2027-01-04", to: "2027-01-10" });
    // On a Sunday the week that began last Monday is not over.
    expect(spanOf("week", new Date(2027, 0, 17, 9))).toMatchObject({ from: "2027-01-11", to: "2027-01-17" });
  });

  it("crosses a new year and a short month", () => {
    expect(spanOf("last-month", NOW)).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(spanOf("last-month", new Date(2027, 2, 31, 9))).toMatchObject({ from: "2027-02-01", to: "2027-02-28" });
    expect(spanOf("30", NOW)).toMatchObject({ from: "2026-12-16", to: "2027-01-14" });
  });

  it("takes in the whole of the first and the last day", () => {
    const span = spanOf("week", NOW);
    expect(inSpan(new Date(2027, 0, 11, 0, 0, 1).toISOString(), span)).toBe(true);
    expect(inSpan(new Date(2027, 0, 14, 23, 59).toISOString(), span)).toBe(true);
    expect(inSpan(new Date(2027, 0, 10, 23, 59).toISOString(), span)).toBe(false);
  });

  it("is written the way a person would", () => {
    expect(spanWords(spanOf("last-week", NOW))).toBe("January 4 to 10, 2027");
    expect(spanWords(spanOf("30", NOW))).toBe("December 16, 2026 to January 14, 2027");
    expect(spanWords(spanOf("today", NOW))).toBe("January 14, 2027");
    expect(spanWords(spanOf("", NOW))).toBe("Everything up to January 14, 2027");
  });
});
