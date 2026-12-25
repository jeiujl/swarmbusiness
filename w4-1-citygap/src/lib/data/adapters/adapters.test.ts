import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../../scripts/load-demo";
import { reviewImport } from "../import";
import { SCHEMAS } from "../schema";
import { censusProfile, FEEDS, FeedError, feedSource, openStreetMap, torontoLicences, type FeedRows } from "./index";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const { dataset, geometry } = loadDemoFromDisk();
const context = { current: dataset, builtIn: geometry, stations: [] };

/** Turns what a feed gives into tables, exactly as a file with the same rows would be. */
function importRows(feed: (typeof FEEDS)[number], rows: FeedRows) {
  const review = reviewImport([feedSource<never>(feed as never, rows)], context);
  const [table] = review.tables;
  return { rows: review.result?.[feed.table] ?? [], problems: table.problems, usable: table.usable };
}

describe("every feed", () => {
  it.each(FEEDS)("$id asks over HTTPS, without a key", (feed) => {
    const { url, headers, body } = feed.buildRequest(feed.example as never);
    expect(new URL(url).protocol).toBe("https:");
    expect(`${url}${body ?? ""}${JSON.stringify(headers)}`).not.toMatch(/key=|token|authorization/i);
  });

  it.each(FEEDS)("$id refuses an answer it does not know", (feed) => {
    for (const answer of [null, "<html>Bad gateway</html>", {}, [], { success: false }]) {
      expect(() => feed.map(answer, feed.example as never)).toThrow(FeedError);
    }
  });

  it("gives only columns the schemas have", () => {
    const given: [(typeof FEEDS)[number], FeedRows][] = [
      [censusProfile, censusProfile.map(fixture("census-profile.csv"), censusProfile.example)],
      [openStreetMap, openStreetMap.map(JSON.parse(fixture("openstreetmap.json")), openStreetMap.example)],
    ];
    for (const [feed, { rows }] of given) {
      const known = new Set(SCHEMAS[feed.table].columns.map(({ key }) => key));
      expect(rows.flatMap((row) => Object.keys(row)).filter((key) => !known.has(key))).toEqual([]);
    }
  });
});

describe("the census profile", () => {
  it("asks for postal areas by their geographic id", () => {
    const { url } = censusProfile.buildRequest({ areas: [{ fsa: " m6p", name: "", lat: 0, lng: 0 }] });
    expect(url).toMatch(/DF_FSA\/A5\.2021A0011M6P\.1\.1\+5\+.*\.1\?format=csv/);
  });

  it("turns the recorded answer into neighborhoods", () => {
    const answer = censusProfile.map(fixture("census-profile.csv"), censusProfile.example);
    expect(answer.skipped).toEqual([]);
    const { rows, problems } = importRows(censusProfile, answer);
    expect(problems).toEqual([]);
    expect(rows[0]).toMatchObject({
      id: "m6p",
      population: 39_870,
      households: 19_019,
      medianHouseholdIncome: 86_000,
      householdSize: 2.1,
      onePersonShare: 0.399,
      renterShare: 0.576,
      ageMix: { under15: 0.1355, youth15to24: 0.0775, adult25to44: 0.3871, adult45to64: 0.256, senior65plus: 0.1439 },
    });
  });

  it("leaves out areas whose figures were withheld", () => {
    const query = { areas: [...censusProfile.example.areas, { fsa: "M5X", name: "First tower", lat: 43.65, lng: -79.38 }] };
    const { rows, skipped } = censusProfile.map(fixture("census-profile.csv"), query);
    expect(rows).toHaveLength(2);
    expect(skipped).toEqual([{ reason: "The census has no population or income for the postal area", count: 1 }]);
  });
});

describe("OpenStreetMap", () => {
  it("asks for the shops inside a box", () => {
    const { body } = openStreetMap.buildRequest(openStreetMap.example);
    const query = new URLSearchParams(body).get("data") ?? "";
    expect(query).toMatch(/^\[out:json]/);
    expect(query).toContain('nwr["shop"~"^(supermarket|');
    expect(query).toContain("(43.6625,-79.4775,43.6685,-79.4595)");
    expect(query).toMatch(/out center tags;$/);
  });

  it("maps places to segments, and says what it left out", () => {
    const answer = openStreetMap.map(JSON.parse(fixture("openstreetmap.json")), openStreetMap.example);
    expect(answer.rows.map(({ name, segment }) => [name, segment])).toEqual([
      ["Lantern Yard Coffee", "cafe"],
      ["Quayle & Daughters Market", "supermarket"],
      ["Slow Tide Yoga", "studio"],
      ["Ironbark Strength", "gym"],
      ["Southpaw Boxing Hall", "martial-arts"],
      ["Pacific Avenue Dental", "dental"],
      ["Nico's Chair", "barber"],
      ["Keele & Annette Pharmacy", "pharmacy"],
      ["Second Spin Laundry", "laundromat"],
    ]);
    expect(answer.skipped).toEqual([
      { reason: "Has no name", count: 1 },
      { reason: "Serves none of the seven categories", count: 1 },
      { reason: "Has no position", count: 1 },
    ]);
    const { rows, problems } = importRows(openStreetMap, answer);
    expect(problems).toEqual([]);
    expect(rows[0]).toMatchObject({
      id: "osm-node-1001",
      category: "restaurants",
      neighborhoodId: "the-junction",
      address: "2966 Dundas Street West",
    });
    expect(rows[1]).toMatchObject({ category: "groceries", sizeTier: "large", lat: 43.66498 });
  });

  it("is not misled by tag values such as constructor", () => {
    const element = { type: "node", id: 1, lat: 43.66, lon: -79.46, tags: { shop: "constructor", name: "Odd" } };
    expect(openStreetMap.map({ elements: [element] }, openStreetMap.example).rows).toEqual([]);
  });
});

describe("Toronto business licenses", () => {
  const places: Record<string, [number, number]> = {
    "2978 DUNDAS ST W": [-79.46843, 43.66556],
    "486 KEELE ST, #2": [-79.4664, 43.6694],
    "2790 DUNDAS ST W": [-79.4636, 43.6648],
    "300 PACIFIC AVE": [-79.4669, 43.6626],
    "390 PACIFIC AVE": [-79.4683, 43.6657],
    "3012 DUNDAS ST W": [-79.4702, 43.6656],
    "2888 DUNDAS ST W, 2ND FL": [-79.4661, 43.6652],
  };
  const query = { ...torontoLicences.example, locate: (address: string) => places[address] };

  it("never asks for the license holder or a phone number", () => {
    const { url } = torontoLicences.buildRequest(query);
    const fields = new URL(url).searchParams.get("fields") ?? "";
    expect(fields).toContain("Operating Name");
    expect(fields).not.toMatch(/client|phone/i);
  });

  it("reads the kind of shop from the license, its extras and the name", () => {
    const answer = torontoLicences.map(JSON.parse(fixture("toronto-licences.json")), query);
    expect(answer.rows.map(({ name, category, segment }) => [name, category, segment])).toEqual([
      ["Café Linden", "restaurants", "cafe"],
      ["McAlpine & Sons II", "restaurants", "restaurant"],
      ["Salih Shawarma", "restaurants", "takeout"],
      ["Pacific Variety", "groceries", "convenience"],
      ["Haldane", "groceries", "convenience"],
      ["Greenvale Fruit & Produce", "groceries", "greengrocer"],
      ["Quiet Hour Wellness", "clinics", "spa"],
    ]);
    expect(answer.skipped).toEqual([
      { reason: "The license has ended", count: 1 },
      { reason: "Serves none of the seven categories", count: 1 },
      { reason: "The address could not be placed on the map", count: 1 },
    ]);
    const { rows, problems } = importRows(torontoLicences, answer);
    expect(problems).toEqual([]);
    expect(rows[1]).toMatchObject({ id: "licence-b71-0000002", address: "486 Keele St, #2" });
  });
});
