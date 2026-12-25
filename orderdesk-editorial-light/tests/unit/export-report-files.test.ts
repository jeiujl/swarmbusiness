import { createElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { CUSTOMERS } from "@/data/customers";
import { parseCsv, UTF8_BOM } from "@/lib/csv";
import { seedQuotes } from "@/lib/desk";
import { breakable, LONGEST_WORD, piecesOf } from "@/lib/export/html";
import { columnWidths } from "@/lib/export/report-columns";
import { tableCsv, tableFileName, tablesOf } from "@/lib/export/report-csv";
import { fitsOnePage, paperHeight } from "@/lib/export/report-fit";
import { reportHtml, reportSheetHtml } from "@/lib/export/report-html";
import { dollars, number, table, words, type Report } from "@/lib/export/report-model";
import { ReportPdf } from "@/lib/export/report-pdf";
import { REPORT_DEFAULTS, SAMPLE_NOTE, type Records, type ReportFilters } from "@/lib/export/report-records";
import { buildReport, REPORTS, reportFileName } from "@/lib/export/reports";
import type { Quote } from "@/lib/types";
import { at, BRAND, DORSEY, event, filed, KETTLE, line, LONG_BRAND, SECRETS, TYPICAL } from "./export-fixtures";
import { collisions, packed, readPdf, visible } from "./export-reading";
import { ask, recordsOf, RENEE, reportOf, request, tableIn } from "./export-report-fixtures";

/** The reports as files: that a sheet, a PDF and a spreadsheet say the same, and to whom. */

const readReport = (report: Report, brand = BRAND) => readPdf(createElement(ReportPdf, { report, brand }));

const seeds = seedQuotes();
const now = new Date(Math.max(...seeds.map(({ createdAt }) => Date.parse(createdAt))) + 3_600_000);
const desk: Records = recordsOf({
  quotes: seeds,
  requests: [
    ...seeds.map(({ id, receivedAt, approval, branch, customer }) => request(id, receivedAt, { rep: approval.by, branch, account: customer })),
    request("RFQ-1", new Date(now.getTime() - 7_200_000).toISOString(), { standing: "open", title: "Harlem Rd rooftops" }),
  ],
  asks: [ask("RFQ-1:L1", { exception: { askedAt: now.toISOString(), status: "declined", decidedBy: "Dale Brandt", decidedAt: now.toISOString(), note: "Not on breakers." } })],
  accounts: CUSTOMERS,
});
const onFile = (filters: Partial<ReportFilters>) => buildReport(desk, { ...REPORT_DEFAULTS, period: "all", ...filters }, now, RENEE);

/** Everything a report says on paper, piece by piece. */
function piecesIn({ lead, facts = [], figures, points, sections, notes }: Report): string[] {
  const cells = sections.flatMap(({ title, note, chart, table: { head, rows, total } }) => [
    title,
    note,
    // A chart that wears its values stands in for its table.
    ...(chart?.labelled
      ? chart.points.filter(({ value }) => value > 0).map(({ value }) => chart.format(value))
      : [...head.map(({ header }) => (rows.length > 0 ? header : "")), ...[...rows, total ?? []].flat().flatMap(({ text, under }) => [...text.split("\n"), under])]),
  ]);
  return [lead, ...[...facts, ...figures].flatMap(({ label, value }) => [label, value]), ...figures.map(({ note }) => note), points?.title, ...(points?.items ?? []), ...cells, ...notes].filter(
    (piece): piece is string => Boolean(piece),
  );
}

describe("a report on every kind of paper", () => {
  const reports = new Map(REPORTS.map(({ id }) => [id, onFile({ report: id })]));
  const files = new Map<string, Awaited<ReturnType<typeof readReport>>>();
  beforeAll(async () => {
    for (const [id, report] of reports) files.set(id, await readReport(report));
  }, 60_000);

  it.each(REPORTS.map(({ id }) => id))("says all of it in the PDF and in the HTML: %s", (id) => {
    const report = reports.get(id)!;
    expect(report.empty).toBeNull();
    const { pages } = files.get(id)!;
    const pdf = packed(pages.join(" "));
    const html = packed(visible(reportHtml(report, BRAND)));
    const pieces = piecesIn(report);
    expect(pieces.length).toBeGreaterThan(20);
    for (const piece of pieces) {
      expect(pdf, `PDF: ${piece}`).toContain(packed(piece));
      expect(html, `HTML: ${piece}`).toContain(packed(piece));
    }
    pages.forEach((page, i) => expect(page).toContain(`page ${i + 1} of ${pages.length}`));
  });

  it("never breaks an amount or a part number over two lines", async () => {
    for (const [id, report] of reports) {
      const { pdf } = files.get(id)!;
      const lines = new Set<string>();
      for (let n = 1; n <= pdf.numPages; n++) {
        const { items } = await (await pdf.getPage(n)).getTextContent();
        for (const item of items) if ("str" in item) for (const word of item.str.split(/\s+/)) lines.add(word);
      }
      const all = [...lines].join("\n");
      const cells = report.sections.flatMap(({ chart, table: one }) => (chart?.labelled ? [] : [...one.rows, one.total ?? []].flat()));
      for (const { text, quotes } of cells) {
        const whole = text.split(/\s+/).filter((word) => quotes || /^-?\$|\d-|-\d/.test(word));
        for (const word of whole.filter((one) => one.length <= LONGEST_WORD)) expect(all, `${id}: ${word}`).toContain(word);
      }
    }
  });

  it("runs nothing together, also for a company with a very long name", async () => {
    for (const [id, report] of reports) {
      expect(await collisions(files.get(id)!.pdf), id).toEqual([]);
      const { pdf, pages } = await readReport(report, LONG_BRAND);
      expect(await collisions(pdf), `${id}, long name`).toEqual([]);
      expect(packed(pages[0]), id).toContain(packed(LONG_BRAND.name));
    }
    const { pdf, pages } = await readReport(onFile({ report: "account", copy: "customer" }), LONG_BRAND);
    expect(await collisions(pdf)).toEqual([]);
    expect(pages).toHaveLength(1);
    for (const text of [LONG_BRAND.name, LONG_BRAND.phone, LONG_BRAND.email]) expect(packed(pages[0])).toContain(packed(text));
  }, 30_000);

  it("explains an empty period on one page, with nothing half drawn", async () => {
    for (const { id } of REPORTS) {
      const report = reportOf({ quotes: [filed("Q-10504", at(0, 1))], accounts: [CUSTOMERS[0]] }, { report: id, period: "today", account: CUSTOMERS[0].id });
      expect(report.empty, id).not.toBeNull();
      const { pages } = await readReport(report);
      expect(pages, id).toHaveLength(1);
      for (const text of [pages[0], visible(reportHtml(report, BRAND))]) {
        expect(packed(text), id).toContain(packed(report.empty!.title));
        expect(packed(text), id).toContain(packed(report.empty!.body));
        expect(text, id).not.toContain("NaN");
      }
    }
  });

  it("carries its days in its file name", () => {
    expect(reportFileName(reportOf({}, { report: "margin" }))).toBe("Margin protection 2026-12-16 to 2027-01-14");
    expect(reportFileName(reportOf({ quotes: [filed("Q-1", at(1, 12))] }, { report: "account", copy: "customer", period: "all" }))).toBe(
      "Dorsey Mechanical account review up to 2027-01-14 customer copy",
    );
  });

  it("says that sample data is made up, until every quote is the company's own", () => {
    const sample = filed("Q-10431", at(1, 12));
    const own = filed("Q-10432", at(1, 13));
    expect(reportOf({ quotes: [own, sample] }).notes).toContain(SAMPLE_NOTE);
    expect(reportOf({ quotes: [own] }).notes).not.toContain(SAMPLE_NOTE);
  });
});

/* ------------------------------------------------------------------ */

describe("who may read it", () => {
  it("marks the desk's own copy as internal on every page", async () => {
    const report = onFile({ report: "audit" });
    const { pages } = await readReport(report);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) expect(page).toMatch(/internal/i);
    expect(visible(reportHtml(report, BRAND))).toContain("Internal, not for customers");
  });

  it("leaves nothing internal in the copy for the customer, on paper, in the file or in its data", async () => {
    const quote: Quote = { ...TYPICAL, id: "Q-10440", events: [...TYPICAL.events, event("sent", at(1, 12, 10))] };
    const lost = filed("Q-10441", at(1, 11), {}, event("sent", at(1, 11)), event("lost", at(1, 12), "Price: they went to a cheaper shop"));
    const unsent = filed("Q-10442", at(1, 13), { job: "Secret rooftops" });
    const file = { ...CUSTOMERS[0], id: DORSEY.id!, name: DORSEY.name, flags: [{ kind: "credit-hold" as const, note: SECRETS.notice }] };
    const report = reportOf({ quotes: [quote, lost, unsent], accounts: [file] }, { report: "account", account: DORSEY.id!, copy: "customer" });
    const { pages, info } = await readReport(report);
    const forms = {
      pdf: pages.join(" "),
      "pdf metadata": info,
      "html file": reportHtml(report, BRAND),
      "sheet on screen": reportSheetHtml(report, BRAND),
      csv: tablesOf(report).map(tableCsv).join("\n"),
    };
    const { vendor, reason, approvedBy, notice } = SECRETS;
    for (const [form, text] of Object.entries(forms)) {
      for (const secret of [vendor, reason, approvedBy, notice, "31.31", "41.9", "7.78", "7.777", "cheaper shop", "Secret rooftops", "Q-10442"]) {
        expect(text, `${secret} in ${form}`).not.toContain(secret);
      }
      const read = form.startsWith("html") || form.startsWith("sheet") ? visible(text) : text;
      expect(read, form).not.toMatch(/\b(floor|margin|vendor|exception|recovered|internal|credit hold|cost)\b/i);
      expect(text, form).not.toContain("<!--");
    }
    // It is still a report: what they were sent is in it.
    expect(forms.pdf).toContain("Q-10440");
    expect(forms.pdf).toContain("Account review");
  });

  it("keeps links for the app out of a file, and loads nothing from anywhere", () => {
    for (const { id } of REPORTS) {
      const report = onFile({ report: id });
      const file = reportHtml(report, BRAND);
      expect(file, id).not.toMatch(/href="\/|src="|url\(|https?:|<script/i);
      if (id !== "account") expect(reportSheetHtml(report, BRAND), id).toMatch(/href="\/(quotes|rfq)/);
    }
  });

  it("keeps a hostile request as text", async () => {
    const nasty = `<script>alert("x")</script><img src=x onerror=alert(1)>`;
    const quote = filed(
      "Q-10440",
      at(1, 12),
      {
        customer: { ...KETTLE, name: nasty },
        job: nasty,
        lines: [line(1, { asWritten: nasty, mpn: "<b>QO120</b>", vendor: nasty }), line(2, { exception: { reason: nasty, approvedBy: nasty } })],
        notQuoted: [{ text: `2 ${nasty}`, reason: "Not in our catalog, sourcing" }],
      },
      event("lost", at(1, 13), nasty),
    );
    const records = { quotes: [quote], requests: [request("RFQ-1", at(1, 14), { standing: "open", title: nasty })] };
    for (const { id } of REPORTS) {
      const report = reportOf(records, { report: id });
      for (const html of [reportHtml(report, BRAND), reportSheetHtml(report, BRAND)]) {
        expect(html, id).not.toMatch(/<script|<img|<b>QO120/i);
      }
      expect((await readReport(report)).pages.length, id).toBeGreaterThan(0);
    }
  });
});

/* ------------------------------------------------------------------ */

describe("the account review", () => {
  it("keeps its promise of one page for the busiest account anyone could have", async () => {
    const wordy = "Replacement of rooftop units three and four at the Harlem Road elementary school, second phase";
    const quotes = Array.from({ length: 30 }, (_, i) =>
      filed(
        `Q-${10440 + i}`,
        at(1, 1 + (i % 13), 8, i),
        {
          job: `${wordy} ${i}`,
          lines: [
            line(1, { mpn: `ECB142G-HD-208/230-6${i}`, brand: "Cutler-Hammer", availability: "2 now, 40 in 12 days", recovered: 20, recoveredFrom: "requested" }),
            line(2, { mpn: `PRCFD455A-${i}`, substitution: { kind: "stand-in", note: `In place of Weir-Davis W${i}-45/5-440-ROUND. Same rating.` } }),
          ],
          notQuoted: [{ text: `${i} ea of a very particular bracket that nobody has made since the seventies, type ${i}`, reason: "Not in our catalog, sourcing" }],
        },
        ...(i % 3 === 0 ? [event("sent", at(1, 1 + (i % 13), 9))] : []),
        ...(i % 7 === 1 ? [event("lost", at(1, 14), `Price: ${wordy}`)] : []),
        ...(i % 7 === 2 ? [event("won", at(1, 14), "PO DM-7781-REV-B")] : []),
      ),
    );
    const file = { ...CUSTOMERS[0], id: DORSEY.id!, name: DORSEY.name, flags: [{ kind: "credit-hold" as const, note: wordy }, { kind: "tax-exempt" as const, note: wordy }] } as Records["accounts"][number];
    for (const copy of ["", "customer"]) {
      const report = reportOf({ quotes, accounts: [file] }, { report: "account", copy });
      const { pages } = await readReport(report);
      expect(pages, copy || "desk").toHaveLength(1);
      expect(fitsOnePage(report), copy || "desk").toBe(true);
      // What did not fit is counted on the page and complete in the CSV.
      const open = tableIn(report, "Open quotes");
      expect(open.more).toBeGreaterThan(0);
      expect(pages[0]).toContain(`And ${open.more} more.`);
    }
  });

  it("knows how tall it will be before it is drawn", async () => {
    for (const { id } of CUSTOMERS.slice(0, 8)) {
      const report = onFile({ report: "account", account: id });
      if (report.empty) continue;
      const { pdf } = await readReport(report);
      const { items } = await (await pdf.getPage(1)).getTextContent();
      const lowest = Math.min(...items.flatMap((item) => ("str" in item && item.str.trim() && item.transform[5] > 50 ? [item.transform[5]] : [])));
      const drawn = 792 - 36 - lowest;
      expect(paperHeight(report), id).toBeGreaterThanOrEqual(drawn - 4);
      expect(paperHeight(report), id).toBeLessThan(drawn + 60);
    }
  });
});

/* ------------------------------------------------------------------ */

describe("tables that fit", () => {
  const wide = (value: number, item = "QO120") =>
    table({
      name: "Things",
      rows: [value],
      empty: "",
      columns: [
        { header: "Item", share: 3, cell: () => words(item) },
        { header: "Times", share: 0.3, right: true, cell: () => number(value) },
        { header: "Quoted at", share: 0.3, right: true, cell: () => dollars(value) },
      ],
    });

  it("share out the whole width, and give a number what it needs", () => {
    for (const value of [1, 1234.5, 98_765_432.1]) {
      const widths = columnWidths(wide(value));
      expect(widths.reduce((sum, width) => sum + width, 0)).toBeCloseTo(1, 10);
    }
    expect(columnWidths(wide(98_765_432.1))[2]).toBeGreaterThan(columnWidths(wide(1))[2]);
  });

  it("break a run of letters nobody could read anyway, and no part number", () => {
    expect(piecesOf("ECB142G-HD-208/230-60")).toEqual(["ECB142G-HD-208/230-60"]);
    expect(breakable("a THHN-12-BLK reel").text).toBe('a <span class="whole">THHN-12-BLK</span> reel');
    const run = "x".repeat(LONGEST_WORD * 3);
    expect(piecesOf(run)).toHaveLength(3);
    expect(breakable(run).text.split("<wbr>")).toHaveLength(3);
    // Letters outside the usual range are not cut in half.
    expect(piecesOf("\u{1F527}".repeat(30)).join("")).toBe("\u{1F527}".repeat(30));
  });
});

describe("a report's tables as spreadsheets", () => {
  it("have every row, with names of their own", () => {
    const report = onFile({ report: "margin" });
    const tables = tablesOf(report);
    expect(new Set(tables.map((one) => tableFileName(report, one))).size).toBe(tables.length);
    for (const one of tables) {
      const text = tableCsv(one);
      expect(text.startsWith(UTF8_BOM)).toBe(true);
      const [head, ...rows] = parseCsv(text);
      expect(head).toEqual(one.csv.header);
      expect(rows).toHaveLength(one.csv.rows.length);
      expect(new Set(head).size).toBe(head.length);
    }
    expect(tableFileName(reportOf({ quotes: [filed("Q-1", at(1, 12))] }, { report: "margin" }), tableIn(report, "Margin by account"))).toBe(
      "Margin by account 2026-12-16 to 2027-01-14.csv",
    );
  });

  it("do not let what a customer wrote run as a formula", () => {
    const quote = filed("Q-10440", at(1, 12), { notQuoted: [{ text: `=HYPERLINK("http://x.example","a")`, reason: "Not in our catalog, sourcing" }] });
    const text = tableCsv(tableIn(reportOf({ quotes: [quote] }, { report: "not-carried" }), "Asked for, not carried"));
    expect(text).toContain(`"'=HYPERLINK(""http://x.example"",""a"")"`);
  });
});
