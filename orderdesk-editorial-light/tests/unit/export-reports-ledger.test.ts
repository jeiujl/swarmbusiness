import { describe, expect, it } from "vitest";
import { CUSTOMERS } from "@/data/customers";
import { seedQuotes } from "@/lib/desk";
import { LEDGER_DEFAULTS, ledgerRows, ledgerTotals, sumMoney, type LedgerFilters } from "@/lib/export/ledger";
import { PERIODS } from "@/lib/export/period";
import { waited } from "@/lib/export/report-model";
import { grouped, REPORT_DEFAULTS, type ReportFilters } from "@/lib/export/report-records";
import { buildReport, REPORTS } from "@/lib/export/reports";
import { count, money, percent } from "@/lib/format";
import { measureDesk } from "@/lib/roi-measure";
import { cents, figure, recordsOf, RENEE, request, tableIn } from "./export-report-fixtures";

/** The reports against the ledger, over every period and with every kind of filter. */

describe("the reports, on every quote on file", () => {
  const quotes = seedQuotes();
  const now = new Date(Math.max(...quotes.map(({ createdAt }) => Date.parse(createdAt))) + 3_600_000);
  const requests = [
    ...quotes.map(({ id, rfqId, receivedAt, approval, branch, customer }) => request(rfqId ?? id, receivedAt, { rep: approval.by, branch, account: customer })),
    ...quotes.slice(0, 9).map(({ receivedAt, approval, branch, customer }, i) =>
      request(`RFQ-${i}`, receivedAt, { rep: approval.by, branch, account: customer, standing: i % 4 === 3 ? "aside" : "todo" }),
    ),
  ];
  const records = recordsOf({ quotes, requests, accounts: CUSTOMERS });
  const [[busiest]] = grouped(quotes.filter(({ customer }) => customer.id), ({ customer }) => customer.id!).sort(
    ([, a], [, b]) => b.length - a.length,
  );

  const choices = PERIODS.flatMap(({ value }) =>
    [{}, { branch: "MSN" }, { rep: "renee" }, { account: busiest }].map((more) => ({ ...REPORT_DEFAULTS, period: value || "all", ...more })),
  );
  const ledgerOf = ({ period, branch, rep, account }: ReportFilters) =>
    ledgerRows(quotes, { ...LEDGER_DEFAULTS, period: period === "all" ? "" : period, branch, rep, account }, now);
  const build = (report: string, filters: ReportFilters) => buildReport(records, { ...filters, report }, now, RENEE);

  it("has enough to work with", () => {
    expect(quotes.length).toBeGreaterThan(20);
    expect(choices.some((filters) => ledgerOf(filters).length === 0)).toBe(true);
  });

  it("says the same as the ledger for the same filters, to the cent", () => {
    for (const filters of choices) {
      const rows = ledgerOf(filters);
      const totals = ledgerTotals(rows);
      const measured = measureDesk(rows);
      const where = JSON.stringify(filters);

      const desk = build("desk", filters);
      expect(figure(desk, "Quoted")?.value, where).toBe(money(totals.subtotal));
      expect(figure(desk, "Won so far")?.value, where).toBe(money(sumMoney([measured?.wonSales ?? 0])));
      if (measured?.turnaround != null) expect(figure(desk, "Time to answer")?.value, where).toBe(waited(measured.turnaround));
      if (rows.length > 0) {
        const stand = tableIn(desk, "Where the quotes stand");
        const shelf = ledgerRows(rows, { ...LEDGER_DEFAULTS, status: "open" }, now);
        const [first] = stand.rows;
        expect(first[0].text === "Approved, not sent" ? [first[1].raw, first[3].text] : [0, money(0)], where).toEqual([shelf.length, money(ledgerTotals(shelf).total)]);
        const counted = stand.csv.header.indexOf("Quotes");
        expect(stand.csv.rows.reduce((sum, row) => sum + Number(row[counted]), 0), where).toBe(rows.length);
      }

      const margin = build("margin", filters);
      expect(figure(margin, "Margin kept")?.value, where).toBe(money(totals.kept));
      expect(figure(margin, "Margin kept")?.value, where).toBe(money(sumMoney([measured?.held.value ?? 0])));
      const allowed = tableIn(margin, "Let through under the floor");
      expect(allowed.csv.rows.length, where).toBe(totals.exceptions);
      // Floors are prices, rounded up to a cent.
      const givenUp = allowed.csv.rows.reduce((sum, row) => sum + Number(row[allowed.csv.header.indexOf("Given up")]), 0);
      const units = rows.flatMap(({ lines }) => lines.filter((l) => l.exception)).reduce((sum, { qty }) => sum + qty, 0);
      expect(Math.abs(givenUp - (measured?.exceptions.value ?? 0)), where).toBeLessThanOrEqual(units / 100);

      const short = build("short", filters);
      const special = rows.flatMap(({ lines }) => lines).filter(({ vendor }) => vendor).length;
      const stocked = totals.lines - special;
      expect(figure(short, "In stock as asked")?.note ?? "", where).toContain(`of ${count(stocked)} line`);
      expect(figure(short, "Kept with a substitute")?.value, where).toBe(money(sumMoney([measured?.standIns.value ?? 0])));
    }
  });

  it("adds up in every table, column by column", () => {
    // A middle time or a rate is not the sum of the ones above it.
    const notSums = ["Margin", "Answered in", "Work on each", "In stock as asked"];
    let columns = 0;
    for (const filters of choices) {
      for (const { id } of REPORTS) {
        for (const { table: one } of build(id, filters).sections) {
          one.total?.forEach((total, i) => {
            const { header, right } = one.head[i];
            if (!right || total.raw == null || notSums.includes(header)) return;
            const from = one.csv.header.indexOf(header);
            const sum = one.csv.rows.reduce((all, row) => all + cents(row[from]), 0);
            expect(sum, `${id}, ${one.name}, ${header}, ${JSON.stringify(filters)}`).toBe(cents(total.raw));
            columns++;
          });
        }
      }
    }
    expect(columns).toBeGreaterThan(200);
  });

  it("puts the same value on paper and in the spreadsheet", () => {
    for (const { id } of REPORTS) {
      for (const { table: one } of build(id, choices[4]).sections) {
        expect(one.csv.rows).toHaveLength(one.rows.length + one.more);
        one.rows.forEach((row, at) =>
          row.forEach(({ text, raw }) => {
            if (/^-?\$/.test(text)) expect(cents(text.replace(/[$,]/g, ""))).toBe(cents(raw));
            else if (/%$/.test(text)) expect(text).toBe(percent(Number(raw) / 100));
            if (raw != null) expect(one.csv.rows[at], `${one.name}: ${text}`).toContain(raw);
          }),
        );
      }
    }
  });

  it("leads from a number to exactly the quotes behind it", () => {
    let links = 0;
    for (const filters of choices) {
      const { sections } = build("desk", filters);
      for (const { table: one } of sections) {
        for (const row of one.rows) {
          const quotesIn = one.head.findIndex(({ header }) => header === "Quotes");
          for (const cell of row) {
            if (!cell.href?.startsWith("/quotes?")) continue;
            const asked = Object.fromEntries(new URLSearchParams(cell.href.slice(8)));
            const found = ledgerRows(quotes, { ...LEDGER_DEFAULTS, ...asked } as LedgerFilters, now);
            expect(found.length, cell.href).toBe(cell === row[0] ? row[quotesIn].raw : cell.raw);
            links++;
          }
        }
      }
    }
    expect(links).toBeGreaterThan(50);
  });

  it("has an audit entry for every approval, and for everything that happened since", () => {
    const { sections, figures } = build("audit", { ...REPORT_DEFAULTS, period: "all" });
    const events = quotes.reduce((sum, quote) => sum + quote.events.length, 0);
    const allowed = quotes.reduce((sum, { lines }) => sum + lines.filter((l) => l.exception).length, 0);
    expect(sections[0].table.csv.rows).toHaveLength(events + allowed);
    expect(figures[0].value).toBe(count(quotes.reduce((sum, quote) => sum + quote.events.filter(({ kind }) => kind === "approved" || kind === "revised").length, 0)));
  });

  it("gives the same report twice", () => {
    for (const { id } of REPORTS) expect(build(id, choices[8])).toEqual(build(id, choices[8]));
  });
});
