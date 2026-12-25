import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { USES } from "../catalog";
import { buildCityModel, buildLeaderboard, simulateAllNow } from "../engine";
import { rankRows, sortRows, type RankedRow } from "../report/leaderboard-view";
import { MODELED_DATA_NOTICE } from "../report/notice";
import { BYTE_ORDER_MARK } from "./csv";
import { leaderboardCsv } from "./leaderboard-csv";

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);
const ranked = rankRows(buildLeaderboard(model, simulateAllNow(model)), "pairs");

/** Reads the file back the way another program would. */
function parse(rows: RankedRow[], source = MODELED_DATA_NOTICE) {
  const text = leaderboardCsv(rows, source).slice(BYTE_ORDER_MARK.length);
  const { data, errors, meta } = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  expect(errors).toEqual([]);
  return { records: data, headers: meta.fields ?? [] };
}

describe("leaderboardCsv", () => {
  it("writes the rows it is given, in their order, with the model's figures", () => {
    const rows = sortRows(ranked, { key: "payback", descending: false });
    const { records } = parse(rows);
    expect(records).toHaveLength(ranked.length);
    records.forEach((record, i) => {
      const row = rows[i];
      expect(record).toMatchObject({
        Rank: String(row.place),
        Storefront: row.address,
        "Business type": USES[row.use].label,
        "Best fit for this storefront": row.isBestFit ? "Yes" : "No",
        "Storefront id": row.vacancyId,
        "Data source": MODELED_DATA_NOTICE,
      });
      expect(Number(record["Modeled sales, base (CAD per year)"])).toBe(
        Math.round(row.revenueBase),
      );
      expect(Number(record["Rent share of sales (%)"])).toBeCloseTo(row.rentRatio * 100, 0);
    });
  });

  it("leaves cells blank where there is no figure", () => {
    const [row] = ranked;
    const [record] = parse([{ ...row, paybackMonths: null, rentRatio: Infinity }]).records;
    expect(record["Payback (months, blank if never)"]).toBe("");
    expect(record["Rent share of sales (%)"]).toBe("");
  });

  it("keeps formulas and commas in imported text from doing harm", () => {
    const [row] = ranked;
    const address = '=HYPERLINK("http://example.com","Main St"), Unit 2';
    const [record] = parse([{ ...row, address }], "My storefronts, spring.csv").records;
    expect(record.Storefront).toBe(`'${address}`);
    expect(record["Data source"]).toBe("My storefronts, spring.csv");
  });

  it("names the unit of every figure in the header, and puts none in the cells", () => {
    const { records, headers } = parse(ranked.slice(0, 50));
    const counts = ["Rank", "Days vacant"];
    const figures = headers.filter(
      (header) => !counts.includes(header) && records.every((record) => +record[header] >= -1e12),
    );
    expect(figures.length).toBeGreaterThan(15);
    for (const header of figures) expect(header).toMatch(/\(.+\)$/);
    expect(new Set(headers).size).toBe(headers.length);
  });

  it("writes only the header when no row is left", () => {
    expect(parse([]).records).toEqual([]);
  });
});
