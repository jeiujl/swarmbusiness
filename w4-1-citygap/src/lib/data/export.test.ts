import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { TABLE_IDS, type Dataset } from "../types";
import { datasetToJson, tableToCsv, templateCsv } from "./export";
import { reviewImport, type ImportSource } from "./import";

const { dataset: demo, geometry: builtIn } = loadDemoFromDisk();
const read = (current: Dataset, ...sources: ImportSource[]) =>
  reviewImport(sources, { current, builtIn, stations: [] });

/** Text that spreadsheets, CSV and this importer each treat in a special way. */
const AWKWARD = [
  "=SUM(A1:A9)", "+1 416 Coffee", "-tis the Season", "@home", "'Round the Corner", "'=quoted", "''=twice", "'-5",
  'The "Good" Room', "Cedar, Pine", "Two; Three", "50% Off", "007", "1e5", "Café Ré", "O'Neil's",
];

describe("exports", () => {
  it.each(TABLE_IDS)("import again without loss: %s as CSV", (table) => {
    const review = read(demo, { name: `${table}.csv`, text: tableToCsv(table, demo) });
    expect(review.tables[0].problems).toEqual([]);
    expect(review.tables[0].defaults).toEqual([]);
    expect(review.result?.[table]).toEqual(demo[table]);
  });

  it("import again without loss: the whole dataset as JSON", () => {
    const review = read(demo, { name: "toronto.json", text: datasetToJson(demo) });
    expect(review.files[0].notice).toBe("Modeled demo data — not official statistics.");
    expect(review.city).toBe("Toronto");
    for (const table of TABLE_IDS) expect(review.result?.[table]).toEqual(demo[table]);
  });

  it("carry awkward names there and back, and leave no formula for a spreadsheet to run", () => {
    const businesses = AWKWARD.map((name, i) => ({ ...demo.businesses[i], name }));
    const vacancies = [{ ...demo.vacancies[0], features: AWKWARD.map((text) => text.replace(";", ",")).slice(0, 6) }];
    const dataset = { ...demo, businesses, vacancies };
    const text = tableToCsv("businesses", dataset);
    expect(text).not.toMatch(/(^|,)"?[=@]/m);
    expect(read(demo, { name: "a.csv", text }).result?.businesses).toEqual(businesses);
    expect(read(demo, { name: "a.csv", text: tableToCsv("vacancies", dataset) }).result?.vacancies).toEqual(vacancies);
    const json = read(demo, { name: "a.json", text: datasetToJson(dataset) });
    expect(json.result?.businesses).toEqual(businesses);
  });

  it("keep negative numbers as numbers", () => {
    expect(tableToCsv("vacancies", demo)).toMatch(/,-79\.46787,/);
    expect(tableToCsv("neighborhoods", demo)).toMatch(/,-0\.0\d,/);
  });
});

describe("templates", () => {
  it.each(TABLE_IDS)("are complete examples: %s", (table) => {
    const review = read(demo, { name: "template.csv", text: templateCsv(table) });
    expect(review.files[0].tables).toEqual([{ table, rows: 1 }]);
    expect(review.tables[0].problems).toEqual([]);
    expect(review.tables[0].ignored).toEqual([]);
    expect(review.result?.[table]).toHaveLength(1);
  });
});
