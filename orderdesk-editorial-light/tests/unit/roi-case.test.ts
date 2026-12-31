import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { seedQuotes } from "@/lib/desk";
import { BusinessCasePdf } from "@/lib/export/business-case";
import { moneyWhole } from "@/lib/format";
import { calculate, payback, rounded, type RoiInputs } from "@/lib/roi";
import { breakEvens, businessCase } from "@/lib/roi-case";
import { businessCaseHtml } from "@/lib/roi-case-html";
import { roiCsv } from "@/lib/roi-csv";
import { measureDesk, type DeskMeasure } from "@/lib/roi-measure";
import { CITED, defaultsFor, STARTS, withEdits } from "@/lib/roi-sources";
import { readPdf } from "./export-reading";

const DATE = new Date(2027, 0, 12);

function caseFor(
  edits: Partial<RoiInputs> = {},
  company = "Dorsey Electric",
  start = STARTS[1].id,
  desk: DeskMeasure | null = null,
  link: string | null = "https://desk.example.com/roi?requests=40&lines=7",
) {
  const defaults = defaultsFor(start, desk, desk !== null);
  const inputs = withEdits(defaults, edits);
  const of = businessCase({
    inputs,
    sources: defaults.sources,
    isEdited: (id) => edits[id] !== undefined,
    company,
    date: DATE,
    link,
  });
  return { inputs, of };
}

const amount = (text: string) => Number(text.replace(/[^\d]/g, ""));

describe("businessCase", () => {
  it("adds up to the total it opens with", () => {
    for (const { id } of STARTS) {
      const { inputs, of } = caseFor({}, "", id);
      const total = rounded(calculate(inputs)).total;
      expect(of.parts.reduce((sum, part) => sum + amount(part.value), 0)).toBe(total);
      expect(of.opening).toContain(moneyWhole(total));
      expect(of.figures[0].value).toBe(moneyWhole(total));
      expect(of.foot.at(-1)?.value).toBe(moneyWhole(total));
    }
  });

  it("takes the price off once there is one", () => {
    const { of } = caseFor({ monthlyPrice: 1500 });
    const [total, price, left] = of.foot.map(({ value }) => amount(value));
    expect(price).toBe(18_000);
    expect(left).toBe(total - price);
    expect(of.figures.map(({ label }) => label)).toEqual(["Worth a year", "OrderDesk a year", "Left over"]);
  });

  it("says so when it does not pay", () => {
    const { inputs, of } = caseFor({ monthlyPrice: 50_000 });
    expect(of.foot.at(-1)?.label).toBe("Short by");
    expect(of.priceWords).toContain("does not pay for itself");
    expect(breakEvens(inputs)).toBeNull();
    expect(of.assumptions.every(({ breaks }) => breaks === null)).toBe(true);
  });

  it("prints every assumption, and marks the reader's own", () => {
    const { of } = caseFor({ averageOrder: 900 });
    expect(of.assumptions).toHaveLength(12);
    expect(of.assumptions.find(({ label }) => label === "Average order")).toMatchObject({
      value: "$900",
      from: "Yours",
    });
    expect(of.assumptions.filter(({ note }) => note.trim() === "")).toEqual([]);
  });

  it("counts what is still the sample desk's on the first page, down to nothing", async () => {
    const desk = measureDesk(seedQuotes());
    const { of } = caseFor({}, "", STARTS[1].id, desk);
    expect(of.stillSample).toBe("7 of the 12 numbers are still from the sample desk.");
    expect(of.assumptions.filter(({ from }) => from === "Sample desk")).toHaveLength(7);
    const { pages } = await readPdf(createElement(BusinessCasePdf, { of }));
    expect(pages[0]).toContain(of.stillSample);
    expect(businessCaseHtml(of)).toContain(of.stillSample);

    const own = { linesPerRequest: 5, minutesPerRequest: 3, averageOrder: 400, grossMargin: 30, winRate: 40, linesUnderFloor: 5 };
    expect(caseFor(own, "", STARTS[1].id, desk).of.stillSample).toBe("1 of the 12 numbers is still from the sample desk.");
    const all = caseFor({ ...own, pointsLost: 3 }, "", STARTS[1].id, desk).of;
    expect([all.stillSample, all.sample]).toEqual([null, null]);
  });

  it("has no link when nobody else could open it", async () => {
    const { of } = caseFor({}, "", STARTS[1].id, null, null);
    const { pages } = await readPdf(createElement(BusinessCasePdf, { of }));
    expect(pages[0]).not.toContain("Open the calculator");
    expect(businessCaseHtml(of)).not.toContain("Open the calculator");
    expect(businessCaseHtml(caseFor().of)).toContain("https://desk.example.com/roi");
  });

  it("speaks of one request as one, and says plainly when it is worth nothing", () => {
    const { of } = caseFor({ requestsPerDay: 1, linesPerRequest: 1, minutesPerRequest: 1, averageOrder: 20 });
    expect(of.opening).toContain("At 1 request a day,");
    expect(of.priceWords).toBe("On these numbers OrderDesk would not pay for itself at any price.");
    expect(JSON.stringify(of)).not.toMatch(/\$0 a month|under \$0|\b1 (requests|orders|hours|lines)\b/);
    expect(caseFor({ requestsPerDay: 0, monthlyPrice: 500 }).of.priceWords).toBe(of.priceWords);
    expect(caseFor({ requestsPerDay: 1 }).of.priceWords).toMatch(/under \$\d/);
  });

  it("cites a public figure only while it is in use", () => {
    expect(caseFor().of.sources).toHaveLength(2);
    expect(caseFor({ hourlyCost: 52 }).of.sources).toEqual([
      { label: CITED.margins.label, url: CITED.margins.url },
    ]);
    expect(caseFor({ hourlyCost: 52, grossMargin: 30 }).of.sources).toEqual([]);
  });
});

describe("the web page", () => {
  it("says what the calculator says", () => {
    const { of } = caseFor({ monthlyPrice: 1500 });
    const page = businessCaseHtml(of);
    for (const text of [...of.parts.map(({ value }) => value), of.figures[2].value, "Prepared for Dorsey Electric"]) {
      expect(page).toContain(text);
    }
  });

  it("never lets a company name become part of the page", () => {
    const page = businessCaseHtml(caseFor({}, `</title><script>alert("x")</script>`).of);
    expect(page).not.toContain("<script");
    expect(page).toContain("&lt;script&gt;");
  });

  it("loads nothing from anywhere", () => {
    const page = businessCaseHtml(caseFor().of);
    expect(page).not.toMatch(/<(img|link|script|iframe)\b|url\(\s*["']?http|@import/);
  });
});

describe("on paper", () => {
  /** As long as the field for it allows. */
  const NAME = "Northwestern Wisconsin Wholesale Machinery, Plumbing, Heating & Electrical Co-op";
  const desk = measureDesk(seedQuotes());

  it.each(STARTS)("takes two pages with everything in it: $label", async ({ id }) => {
    for (const from of [desk, null]) {
      const { of } = caseFor({ monthlyPrice: 2499, cautious: true }, NAME, id, from);
      const { pages } = await readPdf(createElement(BusinessCasePdf, { of }));
      expect(pages).toHaveLength(2);
      expect(pages[0]).toContain(of.priceWords);
      for (const words of ["What it assumes", "Which number matters most", "What was not counted"]) {
        expect(pages[1]).toContain(words);
      }
    }
  }, 30_000);
});

describe("the spreadsheet", () => {
  /** Works the file's own formulas out, the way a spreadsheet would. */
  function recalculate(rows: string[][]) {
    const value = (row: number): number => {
      const live = rows[row - 1][1];
      if (!live.startsWith("=")) return Number(live);
      const sums = live.slice(1).replace(/B(\d+)/g, (_, n: string) => `(${value(Number(n))})`);
      expect(sums).toMatch(/^[\d.()+\-*/, MAX]+$/);
      return Number(new Function("MAX", `return ${sums}`)(Math.max));
    };
    return (name: string) => value(rows.findIndex((row) => row[0] === name) + 1);
  }
  /** parseCsv drops the blank row, and row numbers matter here. */
  const rowsOf = (csv: string) => {
    const rows = parseCsv(csv);
    return [...rows.slice(0, 2), ["", "", "", "", ""], ...rows.slice(2)];
  };

  it("works the year out exactly as the calculator does", () => {
    const tries: Partial<RoiInputs>[] = [
      {},
      { monthlyPrice: 1500 },
      { cautious: true, monthlyPrice: 2750 },
      { minutesPerRequest: 90 },
      { linesPerRequest: 6.2, minutesPerLine: 1.7, winRate: 61, grossMargin: 24.5, pointsLost: 7.5 },
    ];
    for (const edits of tries) {
      const { inputs, of } = caseFor(edits);
      const get = recalculate(rowsOf(roiCsv(inputs, of)));
      const { total, hours, first, margin } = calculate(inputs);
      expect(get("Worth of the hours")).toBeCloseTo(hours.value, 6);
      expect(get("Margin on those orders")).toBeCloseTo(first.value, 6);
      expect(get("Margin kept")).toBeCloseTo(margin.value, 6);
      expect(get("Worth a year")).toBeCloseTo(total, 6);
      expect(get("Left over")).toBeCloseTo(payback(inputs)?.net ?? total, 6);
    }
  });

  it("keeps the figures as they were when it was saved, beside the formulas", () => {
    const { inputs, of } = caseFor({ monthlyPrice: 1500 });
    const rows = parseCsv(roiCsv(inputs, of));
    const saved = rows.find(([name]) => name === "Worth a year")![2];
    expect(Number(saved)).toBeCloseTo(calculate(inputs).total, 2);
  });

  it("does not run a formula somebody typed as a company name", () => {
    const { inputs, of } = caseFor({}, `=HYPERLINK("http://example.com")`);
    const first = parseCsv(roiCsv(inputs, of))[0][0];
    expect(first.startsWith("=")).toBe(false);
    const alone = parseCsv(roiCsv(inputs, { ...of, title: "=1+1", company: "" }))[0][0];
    expect(alone.startsWith("'")).toBe(true);
  });
});
