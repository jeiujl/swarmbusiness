import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../../scripts/load-demo";
import { buildCityModel, simulateAllNow } from "../../engine";
import type { Station } from "../../geo/basemap";
import { resolveGeometry } from "../../geo/geometry";
import { projectionFor } from "../../geo/projection";
import { datasetNotice } from "../../report/notice";
import type { Dataset } from "../../types";
import { applyImport, reviewImport, type ImportReview, type ImportSource } from "./index";
import type { ReviewedTable } from "./review";

const { dataset: demo, geometry: builtIn } = loadDemoFromDisk();
const stations = JSON.parse(
  readFileSync(new URL("../../../data/geo/stations.json", import.meta.url), "utf8"),
) as Station[];
const context = { current: demo, builtIn, stations };

const csv = (name: string, ...lines: string[]): ImportSource => ({ name, text: lines.join("\n") });
const review = (...sources: ImportSource[]) => reviewImport(sources, context);
const problems = ({ tables }: ImportReview) =>
  tables.flatMap((table: ReviewedTable) =>
    table.problems.map(({ severity, column, message, places }) => ({
      severity,
      column,
      message,
      rows: places.map(({ row }) => row),
    })),
  );
const messages = (result: ImportReview) => problems(result).map(({ message }) => message);
const notes = (result: ImportReview, table: string) =>
  result.changes.find((change) => change.table === table)?.notes.join(" ") ?? "";
const refusal = (source: ImportSource) => {
  const result = review(source);
  expect(result.result).toBeNull();
  return result.files[0].refused?.message ?? "";
};
const simulate = (dataset: Dataset) => {
  const projection = projectionFor(dataset.neighborhoods.map(({ centroid }) => centroid));
  const model = buildCityModel(dataset, resolveGeometry(dataset.neighborhoods, builtIn, projection));
  return { model, simulations: simulateAllNow(model) };
};

const UNITS = "address,lat,lng,sqft,asking rent";
const SHOPS = "name,category,lat,lng";
const AREAS = "name,lat,lng,population,median income";

describe("recognizing files", () => {
  it("finds the table by its headers, whatever the file is called", () => {
    const result = review(
      csv("a.csv", UNITS, "2950 Dundas St W,43.6656,-79.46787,9600,29"),
      csv("b.csv", SHOPS, "Cedar Cafe,coffee shop,43.6656,-79.4678"),
      csv("c.csv", "neighbourhood,groceries,dining", "The Junction,9000,4000"),
      csv("d.csv", AREAS, "The Junction,43.6655,-79.4705,14600,98000"),
    );
    expect(result.files.map(({ tables }) => tables.map(({ table }) => table))).toEqual([
      ["vacancies"],
      ["businesses"],
      ["spending"],
      ["neighborhoods"],
    ]);
  });

  it("tolerates case, spaces, units, synonyms, a title above the header and semicolons", () => {
    const { result, tables } = review(
      csv(
        "Listings.csv",
        "\ufeffRetail space available;;;;;;",
        "March;;;;;;",
        "",
        "Street Address;Latitude;LONGITUDE;Sq. Ft.;Asking Rent ($/sq ft);T.M.I.;Broker",
        "2950 Dundas St W;43,6656;-79,46787;9 600;29,50 $;13,25;North Office",
      ),
    );
    expect(result?.vacancies).toHaveLength(1);
    expect(result?.vacancies[0]).toMatchObject({
      address: "2950 Dundas St W",
      lat: 43.6656,
      lng: -79.46787,
      sqft: 9600,
      askingRentPsf: 29.5,
      additionalRentPsf: 13.25,
      neighborhoodId: "the-junction",
    });
    expect(tables[0].ignored).toEqual(["Broker"]);
    expect(tables[0].preview[0].row).toBe(5);
  });

  it("sees from the positions whether a semicolon file writes decimals with a point", () => {
    const { result } = review(
      csv("a.csv", UNITS.replaceAll(",", ";"), "1 Main St;43.6656;-79.4678;1,250;$1,029.50"),
    );
    expect(result?.vacancies[0]).toMatchObject({ lat: 43.6656, sqft: 1250, askingRentPsf: 1029.5 });
  });

  it("reads quoted commas, quoted line breaks and tabs", () => {
    const quoted = review(csv("a.csv", SHOPS, '"Cedar, Pine & ""Oak""",cafe,43.6656,-79.4678'));
    expect(quoted.result?.businesses[0].name).toBe('Cedar, Pine & "Oak"');
    const broken = review(csv("a.csv", SHOPS, '"Cedar\nCafe",cafe,43.6656,-79.4678'));
    expect(broken.result?.businesses[0].name).toBe("Cedar Cafe");
    const tabs = review(csv("pasted", "name\tcategory\tlat\tlng", "Cedar Cafe\tcafe\t43.6656\t-79.4678"));
    expect(tabs.result?.businesses).toHaveLength(1);
  });

  it("reads JSON as a list, as a bundle, and as GeoJSON points", () => {
    const shop = { name: "Cedar Cafe", category: "cafe", lat: 43.6656, lng: -79.4678 };
    const list = review({ name: "shops.json", text: JSON.stringify([shop]) });
    const bundle = review({ name: "all.json", text: JSON.stringify({ city: "Toronto", businesses: [shop] }) });
    const points = review({
      name: "points.geojson",
      text: JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "Cedar Cafe", category: "cafe" },
            geometry: { type: "Point", coordinates: [-79.4678, 43.6656] },
          },
        ],
      }),
    });
    for (const { result } of [list, bundle, points]) {
      expect(result?.businesses).toEqual([
        {
          id: "cedar-cafe",
          name: "Cedar Cafe",
          category: "restaurants",
          segment: "cafe",
          sizeTier: "medium",
          neighborhoodId: "the-junction",
          lat: 43.6656,
          lng: -79.4678,
        },
      ]);
    }
  });

  it("says what to do with GeoJSON shapes", () => {
    const shape = { type: "Feature", properties: { name: "Glebe" }, geometry: { type: "Polygon", coordinates: [] } };
    const text = JSON.stringify({ type: "FeatureCollection", features: [shape] });
    expect(refusal({ name: "areas.geojson", text })).toMatch(/holds lines or shapes/);
  });

  it("joins files of the same table", () => {
    const { tables, result } = review(
      csv("east.csv", SHOPS, "Cedar Cafe,cafe,43.6656,-79.4678"),
      csv("west.csv", SHOPS, "Pine Gym,gym,43.6656,-79.4678", "Oak Dental,dentist,43.6656,-79.4678"),
    );
    expect(tables[0].found).toBe(3);
    expect(result?.businesses.map(({ segment }) => segment)).toEqual(["cafe", "gym", "dental"]);
  });
});

describe("files that cannot be used", () => {
  const bytes = (...values: number[]) => ({ name: "file", bytes: new Uint8Array(values) });

  it.each<[string, ImportSource, RegExp]>([
    ["a folder, or a file that is gone", { name: "listings", bytes: null }, /could not open/],
    ["empty", csv("a.csv", ""), /is empty/],
    ["blank", csv("a.csv", "  ", "", " "), /is empty/],
    ["an Excel workbook", bytes(0x50, 0x4b, 0x03, 0x04, 1, 2), /Excel workbook/],
    ["a PDF", bytes(0x25, 0x50, 0x44, 0x46, 0x2d), /PDF/],
    ["a picture", bytes(0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13, 0, 0, 1, 0), /not a text file/],
    ["only a header", csv("a.csv", UNITS), /no rows below/],
    ["unknown columns", csv("a.csv", "colour,shape", "red,round"), /“colour” and “shape”/],
    ["a missing column", csv("a.csv", "address,lat,lng,sqft", "1 King St,43.6,-79.4,900"), /asking_rent_psf/],
    ["an open quotation mark", csv("a.csv", SHOPS, '"Cedar Cafe,cafe,43.6656,-79.4678', "Pine,gym,1,1"), /never closed/],
    ["broken JSON", { name: "a.json", text: '[\n{"name": "a"\n{}]' }, /mistake/],
    ["JSON without records", { name: "a.json", text: "[1, 2, 3]" }, /no records/],
    ["JSON without tables", { name: "a.json", text: '{"rows": 3}' }, /none of the four tables/],
    ["prose", csv("a.txt", "Dear all, please find attached the list."), /no table with columns|no rows below/],
  ])("says why: %s", (_, source, reason) => {
    expect(refusal(source)).toMatch(reason);
  });

  it("refuses more rows than the app can model, and says how many there are", () => {
    const rows = Array.from({ length: 601 }, (_, i) => `Area ${i},43.7,-79.4,1000,80000`);
    expect(refusal(csv("a.csv", AREAS, ...rows))).toMatch(/601 rows.*600/);
  });

  it("refuses a rent that is given by the month", () => {
    const source = csv("a.csv", "address,lat,lng,sqft,rent per month", "1 King St W,43.65,-79.38,900,4200");
    expect(refusal(source)).toMatch(/asking_rent_psf/);
  });
});

describe("checking rows", () => {
  it("names the row, the column and the way out, and keeps the good rows", () => {
    const result = review(
      csv(
        "units.csv",
        UNITS,
        "2950 Dundas St W,43.6656,-79.46787,9600,29",
        "2960 Dundas St W,43.6656,-79.46787,,29",
        "2970 Dundas St W,43.6656,-79.46787,900,call broker",
        "2980 Dundas St W,43.6656,-79.46787,900,30-35",
        "2990 Dundas St W,43.6656,-79.46787,900,-29",
      ),
    );
    expect(result.result?.vacancies).toHaveLength(1);
    expect(problems(result)).toEqual([
      { severity: "error", column: "sqft", message: "This is empty, and every vacant storefront needs it.", rows: [3] },
      { severity: "error", column: "asking_rent_psf", message: "This is not a number.", rows: [4] },
      { severity: "error", column: "asking_rent_psf", message: "This is a range.", rows: [5] },
      {
        severity: "error",
        column: "asking_rent_psf",
        message: "This is below $1, the lowest value allowed.",
        rows: [6],
      },
    ]);
    for (const { fix } of result.tables[0].problems) expect(fix).toBeTruthy();
  });

  it("refuses impossible values and points out unusual ones", () => {
    const result = review(csv("a.csv", UNITS, "1 King St W,43.6489,-79.3778,900,2400"));
    expect(messages(result)).toEqual(["This is above $1,500, the highest value allowed."]);
    expect(result.result).toBeNull();
    const high = review(csv("a.csv", UNITS, "1 King St W,43.6489,-79.3778,900,400"));
    expect(problems(high)[0]).toMatchObject({ severity: "warning", message: "This is unusually high." });
    expect(high.result?.vacancies[0].askingRentPsf).toBe(400);
  });

  it("treats an unreadable optional cell as missing", () => {
    const result = review(
      csv("a.csv", `${UNITS},days vacant,frontage_ft`, "1 King St W,43.6489,-79.3778,900,40,since May,wide"),
    );
    expect(result.result?.vacancies[0]).toMatchObject({ daysVacant: 90 });
    expect(result.result?.vacancies[0]).not.toHaveProperty("frontageFt");
    expect(problems(result).map(({ severity }) => severity)).toEqual(["warning", "warning"]);
  });

  it("reports what stood in for missing columns", () => {
    const { tables } = review(csv("a.csv", UNITS, "1 King St W,43.6489,-79.3778,900,40"));
    const byColumn = Object.fromEntries(tables[0].defaults.map(({ column, text }) => [column, text]));
    expect(byColumn).toMatchObject({
      days_vacant: "90 days",
      neighborhood: "Found from the location",
      transit_mode: "The nearest rail station within 800 m, or none",
    });
  });

  it("counts defaults only for rows that are used", () => {
    const { tables } = review(
      csv(
        "a.csv",
        `id,${UNITS}`,
        "a,1 Main St,43.6656,-79.4678,900,30",
        "a,2 Main St,43.6656,-79.4678,900,30",
        "b,3 Main St,43.0,-81.2,900,30",
      ),
    );
    expect(tables[0]).toMatchObject({ found: 3, usable: 1 });
    expect(new Set(tables[0].defaults.map(({ count }) => count))).toEqual(new Set([1]));
  });

  it("catches rows with an unquoted comma", () => {
    const result = review(csv("a.csv", SHOPS, "Cedar, Pine and Oak,cafe,43.6656,-79.4678", "Pine Gym,gym,43.6656,-79.4678"));
    expect(problems(result)[0]).toMatchObject({ severity: "error", rows: [2] });
    expect(result.result?.businesses).toHaveLength(1);
  });

  it("reads percentages as 36%, 0.36 and 36", () => {
    const share = (value: string) =>
      review(csv("a.csv", `${AREAS},renter share`, `The Junction,43.6655,-79.4705,14600,98000,${value}`)).result
        ?.neighborhoods[0].renterShare;
    expect([share("36%"), share("0.36"), share("36")]).toEqual([0.36, 0.36, 0.36]);
  });

  it("fits five ages to 100%, whether they are shares, percentages or counts", () => {
    const ages = (values: string) => {
      const result = review(
        csv("a.csv", `${AREAS},0-14,15-24,25-44,45-64,65+`, `The Junction,43.6655,-79.4705,14600,98000,${values}`),
      );
      return { mix: Object.values(result.result?.neighborhoods[0].ageMix ?? {}), said: messages(result) };
    };
    const expected = { mix: [0.1, 0.1, 0.4, 0.25, 0.15], said: [] };
    expect(ages("0.1,0.1,0.4,0.25,0.15")).toEqual(expected);
    expect(ages("10%,10%,40%,25%,15%")).toEqual(expected);
    expect(ages("1460,1460,5840,3650,2190")).toEqual(expected);
    expect(ages("20,20,80,50,30").said).toEqual([
      "The five age shares do not add up to 100%, so they were scaled.",
    ]);
    expect(ages("0.1,,0.4,0.25,0.15").said[0]).toMatch(/are missing/);
  });
});

describe("hostile input", () => {
  it("keeps formulas and HTML as plain text", () => {
    const result = review(
      csv(
        "a.csv",
        SHOPS,
        "=HYPERLINK(1),cafe,43.6656,-79.4678",
        "'=cmd|calc,cafe,43.6656,-79.4678",
        "<img src=x onerror=alert(1)>,cafe,43.6656,-79.4678",
      ),
    );
    expect(result.result?.businesses.map(({ name }) => name)).toEqual([
      "=HYPERLINK(1)",
      "=cmd|calc",
      "<img src=x onerror=alert(1)>",
    ]);
    expect(messages(result)).toEqual(["This contains HTML. It is shown as plain text."]);
  });

  it("does not let names or ids reach into objects", () => {
    const names = ["__proto__", "constructor", "toString", "hasOwnProperty"];
    const result = review(
      csv("areas.csv", `id,${AREAS}`, ...names.map((name, i) => `${name},${name},43.${66 + i},-79.4${i},9000,90000`)),
      csv("shops.csv", `id,${SHOPS},neighborhood`, ...names.map((name, i) => `${name},${name},cafe,43.${66 + i},-79.4${i},${name}`)),
    );
    const ids = result.result?.neighborhoods.map(({ id }) => id) ?? [];
    expect(ids).toHaveLength(4);
    expect(ids.filter((id) => id in {})).toEqual([]);
    expect(result.result?.businesses.map(({ neighborhoodId }) => neighborhoodId)).toEqual(ids);
    const json = review({ name: "a.json", text: `[{"__proto__": {"name": "x"}, "name": "Cedar", "category": "cafe", "lat": 43.66, "lng": -79.46}]` });
    expect(json.result?.businesses[0].name).toBe("Cedar");
  });

  it("strips hidden characters, cuts long text and copes with other scripts", () => {
    const result = review(
      csv(
        "a.csv",
        SHOPS,
        "Ce\u202edar\u200b Cafe,cafe,43.6656,-79.4678",
        `${"x".repeat(5_000)},cafe,43.6656,-79.4678`,
        "北京小吃,restaurant,43.6656,-79.4678",
        "上海饭店,restaurant,43.6656,-79.4678",
      ),
    );
    const [first, second, ...rest] = result.result?.businesses ?? [];
    expect(first).toMatchObject({ name: "Cedar Cafe", id: "cedar-cafe" });
    expect(second.name).toHaveLength(80);
    expect(rest.map(({ name }) => name)).toEqual(["北京小吃", "上海饭店"]);
    expect(rest.map(({ id }) => id)).toEqual(["business-2", "business-3"]);
  });

  it("puts swapped and unsigned coordinates right, and refuses places on another continent", () => {
    const result = review(
      csv(
        "a.csv",
        SHOPS,
        "Swapped,cafe,-79.4678,43.6656",
        "Unsigned,cafe,43.6656,79.4678",
        "Both,cafe,79.4678,43.6656",
        "Lettered,cafe,43.6656° N,79.4678° W",
        "Paris,cafe,48.8566,2.3522",
        "Null Island,cafe,0,0",
        "Minutes,cafe,43°39'56\"\",79°28'04\"\"",
        "Nowhere,cafe,NaN,Infinity",
        "Ottawa,cafe,45.4215,-75.6972",
      ),
    );
    const shops = result.result?.businesses ?? [];
    expect(shops.map(({ name }) => name)).toEqual(["Swapped", "Unsigned", "Both", "Lettered"]);
    for (const { lat, lng } of shops) expect([lat, lng]).toEqual([43.6656, -79.4678]);
    expect(messages(result)).toEqual(
      expect.arrayContaining([
        "This position is not in Canada or the United States.",
        "The position is 0, 0, which is how many programs write a missing one.",
        "This is not a position in degrees.",
        "This position is outside every neighborhood.",
      ]),
    );
  });

  it("keeps the first of two rows with the same id, and numbers names that repeat", () => {
    const given = review(
      csv("a.csv", `id,${SHOPS}`, "7,Cedar,cafe,43.6656,-79.4678", "7,Pine,cafe,43.6656,-79.4678"),
    );
    expect(given.result?.businesses.map(({ name }) => name)).toEqual(["Cedar"]);
    expect(problems(given)[0]).toMatchObject({ severity: "error", column: "id", rows: [3] });
    const made = review(csv("a.csv", SHOPS, "Cedar,cafe,43.6656,-79.4678", "Cedar,cafe,43.6656,-79.4678"));
    expect(made.result?.businesses.map(({ id }) => id)).toEqual(["cedar", "cedar-2"]);
  });

  it("models a neighborhood with no households, and one with no people", () => {
    const result = review(
      csv(
        "a.csv",
        `${AREAS},households`,
        "Quarry,43.66,-79.46,40,60000,0",
        "Airport,43.68,-79.46,0,60000,0",
        "The Junction,43.6655,-79.4705,14600,98000,6300",
      ),
    );
    if (!result.result) throw new Error("Nothing to import");
    const dataset = applyImport(result, demo, { city: "Toronto", importedAt: "2026-01-01T00:00:00Z" });
    const { simulations } = simulate(dataset);
    const figures = Object.values(simulations).flatMap(({ uses }) => uses.map(({ fitScore }) => fitScore));
    expect(figures.length).toBeGreaterThan(0);
    expect(figures.every(Number.isFinite)).toBe(true);
  });

  it("survives a file of a thousand columns and random bytes that look like text", () => {
    const wide = Array.from({ length: 1_000 }, (_, i) => `c${i}`).join(",");
    expect(review(csv("wide.csv", wide, wide)).result).toBeNull();
    let seed = 7;
    const noise = Array.from({ length: 20_000 }, () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return String.fromCharCode(32 + (seed % 95));
    }).join("");
    expect(review(csv("noise.csv", noise)).result).toBeNull();
    expect(review({ name: "noise.json", text: `[${noise}` }).result).toBeNull();
  });
});

describe("fitting an import to what is there", () => {
  it("leaves the other tables alone when neighborhoods stay", () => {
    const { result, changes } = review(csv("a.csv", SHOPS, "Cedar,cafe,43.6656,-79.4678"));
    expect(result?.vacancies).toBe(demo.vacancies);
    expect(result?.neighborhoods).toBe(demo.neighborhoods);
    expect(changes.map(({ kind }) => kind)).toEqual(["kept", "kept", "new", "kept"]);
    expect(changes[2].notes.join(" ")).toMatch(/111 neighborhoods have no business/);
  });

  it("matches a neighborhood by id, by name and by position", () => {
    const result = review(
      csv(
        "a.csv",
        `${SHOPS},neighborhood`,
        "One,cafe,43.6656,-79.4678,the-junction",
        "Two,cafe,43.6656,-79.4678,THE JUNCTION",
        "Three,cafe,43.6656,-79.4678,",
        "Four,cafe,43.6656,-79.4678,West Toronto",
      ),
    );
    expect(new Set(result.result?.businesses.map(({ neighborhoodId }) => neighborhoodId))).toEqual(
      new Set(["the-junction"]),
    );
    expect(messages(result)).toEqual(["No neighborhood has this name, so the position decided."]);
  });

  it("keeps a shop across the street from a drawn border, and leaves out one further away", () => {
    const [outline] = builtIn["the-junction"].boundary[0];
    const [lng, lat] = outline.reduce((north, point) => (point[1] > north[1] ? point : north));
    const shop = (name: string, meters: number) => `${name},cafe,${lat + meters / 111_132},${lng}`;
    const { result } = review(
      csv("areas.csv", AREAS, "The Junction,43.6655,-79.4705,14600,98000"),
      csv("shops.csv", SHOPS, shop("Across the street", 100), shop("Four blocks up", 500)),
    );
    expect(result?.businesses.map(({ name }) => name)).toEqual(["Across the street"]);
  });

  it("refits or drops demo rows when neighborhoods are replaced, and says so", () => {
    const result = review(
      csv("areas.csv", AREAS, "The Junction,43.6655,-79.4705,14600,98000", "Bloor West,43.6480,-79.4850,20000,110000"),
    );
    const junction = (dataset: Pick<Dataset, "businesses">) =>
      dataset.businesses.filter(({ neighborhoodId }) => neighborhoodId === "the-junction").length;
    expect(result.result?.neighborhoods.map(({ id }) => id)).toEqual(["the-junction", "bloor-west"]);
    expect(junction(result.result as Dataset)).toBeGreaterThanOrEqual(junction(demo));
    expect(notes(result, "businesses")).toMatch(/of the current data are outside the new neighborhoods/);
    expect(notes(result, "neighborhoods")).toMatch(/^1 neighborhood will be drawn/);
    expect(notes(result, "spending")).toMatch(/1 neighborhood has no spending row/);
    expect(result.city).toBe("Toronto");
  });

  it("takes another city without a boundary, a spending table or businesses", () => {
    const result = review(
      csv("areas.csv", AREAS, "Downtown,45.4215,-75.6972,21000,72000", "Glebe,45.4000,-75.6900,14000,118000"),
      csv("units.csv", UNITS, "100 Bank St,45.4190,-75.6990,1800,34"),
    );
    expect(result.city).toBeNull();
    expect(result.result?.businesses).toEqual([]);
    expect(notes(result, "businesses")).toMatch(/No neighborhood has a business/);
    expect(result.result?.vacancies[0].nearestTransit.mode).toBe("none");
    const dataset = applyImport(result, demo, { city: "Ottawa", importedAt: "2026-01-01T00:00:00Z" });
    expect(dataset.neighborhoods.map(({ district }) => district)).toEqual(["Ottawa", "Ottawa"]);
    const { simulations } = simulate(dataset);
    expect(simulations["100-bank-st"].uses).toHaveLength(7);
  });

  it("takes a city in the United States", () => {
    const result = review(
      csv("areas.csv", AREAS, "Astoria,40.7644,-73.9235,78000,79000", "Long Island City,73.9485,40.7447,41000,121000"),
    );
    expect(result.result?.neighborhoods.map(({ centroid }) => centroid)).toEqual([
      [-73.9235, 40.7644],
      [-73.9485, 40.7447],
    ]);
  });

  it("counts a table that was left empty as neither imported nor modeled", () => {
    const result = review(csv("areas.csv", AREAS, "Downtown,45.4215,-75.6972,21000,72000"));
    const { source } = applyImport(result, demo, { city: "Ottawa", importedAt: "2026-01-01T00:00:00Z" });
    expect(source.tableFiles).toEqual({ neighborhoods: ["areas.csv"] });
    expect(datasetNotice(source)).toBe("Imported dataset: areas.csv");
  });

  it("warns about two neighborhoods at one position", () => {
    const result = review(
      csv("areas.csv", AREAS, "Downtown,45.4215,-75.6972,21000,72000", "Centretown,45.4215,-75.6972,24000,68000"),
    );
    expect(result.result?.neighborhoods).toHaveLength(2);
    expect(problems(result)).toMatchObject([{ severity: "warning", column: "lat", rows: [3] }]);
  });

  it("accepts a neighborhood nobody lives in, with or without an income", () => {
    const result = review(
      csv(
        "areas.csv",
        AREAS,
        "Downtown,45.4215,-75.6972,21000,72000",
        "Airport,45.3225,-75.6692,0,0",
        "Rail yard,45.4100,-75.6500,0,",
        "Glebe,45.4000,-75.6900,14000,0",
      ),
    );
    expect(result.result?.neighborhoods.map(({ name }) => name)).toEqual(["Downtown", "Airport", "Rail yard"]);
    expect(problems(result).filter(({ severity }) => severity === "error")).toMatchObject([
      { column: "median_household_income", rows: [5] },
    ]);
    const { model } = simulate(applyImport(result, demo, { city: "Ottawa", importedAt: "2026-01-01T00:00:00Z" }));
    for (const { score } of Object.values(model.neighborhoods)) expect(score.total).not.toBeNaN();
  });

  it("refuses a neighborhood on the other side of the country", () => {
    const result = review(
      csv(
        "areas.csv",
        AREAS,
        "Downtown,45.4215,-75.6972,21000,72000",
        "Glebe,45.4000,-75.6900,14000,118000",
        "Gastown,49.2834,-123.1064,9000,60000",
      ),
    );
    expect(result.result?.neighborhoods).toHaveLength(2);
    expect(problems(result)[0]).toMatchObject({ severity: "error", column: "lat", rows: [4] });
  });

  it("gives a storefront without transit the nearest rail station", () => {
    const { result } = review(csv("a.csv", UNITS, "1 King St W,43.6489,-79.3778,900,40", "1 Far Rd,43.8100,-79.1700,900,40"));
    expect(result?.vacancies[0].nearestTransit).toMatchObject({ mode: "rail", name: "King station" });
    expect(result?.vacancies[1].nearestTransit).toMatchObject({ mode: "none", dailyRiders: 0 });
  });
});

describe("applying a review", () => {
  const apply = (result: ImportReview, current: Dataset) =>
    applyImport(result, current, { city: result.city ?? "City", importedAt: "2026-01-01T00:00:00Z" });

  it("names the file and says how much is still modeled", () => {
    const dataset = apply(review(csv("units.csv", UNITS, "1 King St W,43.6489,-79.3778,900,40")), demo);
    expect(datasetNotice(dataset.source)).toBe(
      "Imported dataset: units.csv, with modeled demo data in 3 tables",
    );
    expect(dataset.source.tableFiles).toEqual({ vacancies: ["units.csv"] });
  });

  it("adds to an earlier import", () => {
    const first = apply(review(csv("units.csv", UNITS, "1 King St W,43.6489,-79.3778,900,40")), demo);
    const second = apply(
      reviewImport([csv("shops.csv", SHOPS, "Cedar,cafe,43.6656,-79.4678")], { ...context, current: first }),
      first,
    );
    expect(second.vacancies).toHaveLength(1);
    expect(second.businesses).toHaveLength(1);
    expect(datasetNotice(second.source)).toBe(
      "Imported dataset: shops.csv and 1 more file, with modeled demo data in 2 tables",
    );
  });
});
