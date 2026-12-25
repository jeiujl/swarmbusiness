import { describe, expect, it } from "vitest";
import type { LeaderboardRow } from "../types";
import {
  activeFilters,
  clearFilter,
  DEFAULT_SORT,
  filterRows,
  NO_FILTERS,
  rankRows,
  sortRows,
  summarizeRows,
  waysToLoosen,
  type LeaderboardFilters,
  type RankedRow,
  type SortKey,
} from "./leaderboard-view";

const NOBODY = new Set<string>();

function row(overrides: Partial<LeaderboardRow>): LeaderboardRow {
  return {
    rank: 1,
    vacancyId: "a",
    use: "coffee",
    isBestFit: false,
    address: "10 King St W",
    neighborhoodId: "old-town",
    neighborhoodName: "Old Town",
    district: "Downtown",
    sqft: 2000,
    leasedSqft: 1800,
    askingRentPsf: 40,
    daysVacant: 100,
    frontageType: "main-street",
    viability: "strong",
    fitScore: 70,
    neighborhoodScore: 60,
    opportunity: 66,
    unmetSpend: 4_000_000,
    unmetCaptured: 1_000_000,
    dailyVisits: 300,
    revenueLow: 900_000,
    revenueBase: 1_000_000,
    revenueHigh: 1_200_000,
    rentRatio: 0.08,
    fitOutCost: 200_000,
    paybackMonths: 40,
    rentUplift: 0.05,
    valueUplift: 300_000,
    ...overrides,
  };
}

/** Three storefronts, best pair first. The third has no recommended type. */
const ROWS: LeaderboardRow[] = [
  row({ rank: 1, vacancyId: "a", use: "grocery", isBestFit: true, unmetCaptured: 5_000_000 }),
  row({
    rank: 2,
    vacancyId: "b",
    use: "gym",
    isBestFit: true,
    viability: "workable",
    address: "2950 Dundas St W",
    neighborhoodId: "the-junction",
    neighborhoodName: "The Junction",
    district: "West end",
    sqft: 9600,
    askingRentPsf: 29,
    daysVacant: 287,
    paybackMonths: 65,
    rentRatio: 0.2,
  }),
  row({ rank: 3, vacancyId: "a", use: "coffee", unmetCaptured: 800_000 }),
  row({
    rank: 4,
    vacancyId: "c",
    use: "clinic",
    viability: "weak",
    address: "9 Café Blvd",
    neighborhoodId: "elm",
    neighborhoodName: "Élm Park",
    district: "West end",
    sqft: 900,
    paybackMonths: null,
    rentRatio: Infinity,
  }),
  row({ rank: 5, vacancyId: "c", use: "coffee", viability: "weak", address: "9 Café Blvd" }),
];

const pairs = rankRows(ROWS, "pairs");
const best = rankRows(ROWS, "best");
const ids = (rows: RankedRow[]) => rows.map((entry) => `${entry.vacancyId}:${entry.use}`);
const filtered = (filters: Partial<LeaderboardFilters>, rows = pairs, shortlist = NOBODY) =>
  ids(filterRows(rows, { ...NO_FILTERS, ...filters }, shortlist));

describe("rankRows", () => {
  it("lists every storefront once, numbered without gaps", () => {
    expect(ids(best)).toEqual(["a:grocery", "b:gym", "c:clinic"]);
    expect(best.map((entry) => entry.place)).toEqual([1, 2, 3]);
  });

  it("prefers the recommended type even when another pair ranks higher", () => {
    const rows = [
      row({ rank: 1, vacancyId: "x", use: "coffee" }),
      row({ rank: 2, vacancyId: "y", use: "gym", isBestFit: true }),
      row({ rank: 3, vacancyId: "x", use: "clinic", isBestFit: true }),
    ];
    expect(ids(rankRows(rows, "best"))).toEqual(["y:gym", "x:clinic"]);
  });

  it("keeps the engine's rank for every pair", () => {
    expect(pairs.map((entry) => entry.place)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("filterRows", () => {
  it("shows everything with no filters", () => {
    expect(filterRows(pairs, NO_FILTERS, NOBODY)).toEqual(pairs);
  });

  it("filters by each field", () => {
    expect(filtered({ use: "coffee" })).toEqual(["a:coffee", "c:coffee"]);
    expect(filtered({ place: "district:West end" })).toEqual(["b:gym", "c:clinic"]);
    expect(filtered({ place: "area:the-junction" })).toEqual(["b:gym"]);
    expect(filtered({ fit: "strong" })).toEqual(["a:grocery", "a:coffee"]);
    expect(filtered({ fit: "workable" })).toEqual(["a:grocery", "b:gym", "a:coffee"]);
    expect(filtered({ minSqft: 2000, maxSqft: 5000 }, best)).toEqual(["a:grocery"]);
    expect(filtered({ maxRentPsf: 30 }, best)).toEqual(["b:gym"]);
    expect(filtered({ minDaysVacant: 180 }, best)).toEqual(["b:gym"]);
    expect(filtered({ shortlistOnly: true }, best, new Set(["c"]))).toEqual(["c:clinic"]);
  });

  it("treats a payback that is never reached as longer than any limit", () => {
    expect(filtered({ maxPaybackMonths: 60 }, best)).toEqual(["a:grocery"]);
    expect(filtered({ maxPaybackMonths: 1000 }, best)).toEqual(["a:grocery", "b:gym"]);
  });

  it("combines filters", () => {
    expect(filtered({ place: "district:West end", fit: "workable" })).toEqual(["b:gym"]);
  });

  it("finds storefronts by address, neighborhood or type, whatever the spelling", () => {
    for (const query of [
      "2950",
      "dundas st",
      "Dundas Street West",
      "junction",
      "  the   JUNCTION gym ",
    ]) {
      expect(filtered({ query }, best), query).toEqual(["b:gym"]);
    }
    expect(filtered({ query: "cafe elm" }, best)).toEqual(["c:clinic"]);
    expect(filtered({ query: "dundas grocery" }, best)).toEqual([]);
  });

  it("does not match the middle of a word", () => {
    expect(filtered({ query: "undas" }, best)).toEqual([]);
  });
});

describe("activeFilters and clearFilter", () => {
  it("names only what is on, and ignores a search of spaces", () => {
    expect(activeFilters(NO_FILTERS)).toEqual([]);
    expect(activeFilters({ ...NO_FILTERS, query: "  " })).toEqual([]);
    expect(activeFilters({ ...NO_FILTERS, minSqft: 1000, fit: "strong" })).toEqual(["fit", "size"]);
  });

  it("clears both ends of the size band together", () => {
    const filters = { ...NO_FILTERS, minSqft: 1000, maxSqft: 2500, use: "gym" as const };
    expect(clearFilter(filters, "size")).toEqual({ ...NO_FILTERS, use: "gym" });
  });
});

describe("waysToLoosen", () => {
  it("offers the filter that brings back the most rows first", () => {
    const filters: LeaderboardFilters = {
      ...NO_FILTERS,
      place: "area:the-junction",
      use: "coffee",
      fit: "workable",
    };
    expect(filterRows(pairs, filters, NOBODY)).toEqual([]);
    expect(waysToLoosen(pairs, filters, NOBODY)).toEqual([
      { filter: "use", count: 1 },
      { filter: "place", count: 1 },
    ]);
  });

  it("offers nothing when no single filter is to blame", () => {
    const filters = { ...NO_FILTERS, query: "nowhere", minSqft: 50_000 };
    expect(waysToLoosen(pairs, filters, NOBODY)).toEqual([]);
  });
});

describe("sortRows", () => {
  const sorted = (key: SortKey, descending: boolean) =>
    ids(sortRows(best, { key, descending })).map((id) => id[0]);

  it("starts in rank order", () => {
    expect(ids(sortRows([...best].reverse(), DEFAULT_SORT))).toEqual(ids(best));
  });

  it("keeps rows without a payback or a rent share last in both directions", () => {
    expect(sorted("payback", false)).toEqual(["a", "b", "c"]);
    expect(sorted("payback", true)).toEqual(["b", "a", "c"]);
    expect(sorted("rentShare", true)).toEqual(["b", "a", "c"]);
  });

  it("sorts storefronts by street, then number", () => {
    const rows = rankRows(
      ["22 Queen St W", "9 Queen St W", "100 Bay St"].map((address, i) =>
        row({ rank: i + 1, vacancyId: String(i), address }),
      ),
      "best",
    );
    expect(
      sortRows(rows, { key: "storefront", descending: false }).map((entry) => entry.address),
    ).toEqual(["100 Bay St", "9 Queen St W", "22 Queen St W"]);
  });

  it("breaks ties by rank and does not reorder the list it was given", () => {
    const before = ids(pairs);
    expect(ids(sortRows(pairs, { key: "sales", descending: true }))).toEqual(before);
    sortRows(pairs, { key: "use", descending: true });
    expect(ids(pairs)).toEqual(before);
  });
});

describe("summarizeRows", () => {
  /** One row per storefront, each with its best type, unless told otherwise. */
  const list = (...rows: Partial<LeaderboardRow>[]) =>
    rankRows(
      rows.map((overrides, i) =>
        row({ rank: i + 1, vacancyId: `storefront-${i}`, isBestFit: true, ...overrides }),
      ),
      "pairs",
    );
  const textFor = (...rows: Partial<LeaderboardRow>[]) => summarizeRows(list(...rows)).text;

  it("counts a storefront once, with its best type", () => {
    const summary = summarizeRows(pairs);
    expect(summary).toMatchObject({
      storefronts: 3,
      strong: 1,
      workable: 1,
      leader: { use: "grocery", count: 1 },
      unmetWon: 5_000_000,
    });
    expect(summary.text).toBe(
      "One of 3 storefronts has a strong fit. As a small-format grocery it would win about $5.0M a year in unmet spending.",
    );
  });

  it("names the type that wins most often, and warns that shared households count twice", () => {
    const summary = summarizeRows(
      list(
        { use: "gym", unmetCaptured: 2_000_000 },
        { use: "gym", unmetCaptured: 1_500_000 },
        { use: "coffee", unmetCaptured: 500_000 },
        { use: "coffee", viability: "weak" },
      ),
    );
    expect(summary.text).toBe(
      "3 of 4 storefronts have a strong fit. Among them, a gym wins most often, in 2. Together they would win about $4.0M a year in unmet spending.",
    );
    expect(summary.caveat).toMatch(/counted more than once/);
  });

  it("names no leading type when two win equally often", () => {
    expect(summarizeRows(list({ use: "gym" }, { use: "coffee" }))).toMatchObject({
      leader: null,
      text: "Both storefronts have a strong fit. Together they would win about $2.0M a year in unmet spending.",
    });
    expect(
      textFor({ use: "gym", viability: "workable" }, { use: "coffee", viability: "workable" }),
    ).toBe("Neither storefront has a strong fit. Both are workable.");
  });

  it("does not call a type the best where a filter hides a better one", () => {
    const summary = summarizeRows(
      list({ use: "gym", isBestFit: false }, { use: "gym", isBestFit: false }, { use: "coffee" }),
    );
    expect(summary.leader).toEqual({ use: "coffee", count: 1 });
  });

  it("speaks about the type itself when only one is listed", () => {
    expect(textFor({ use: "gym" }, { use: "gym", viability: "weak" }, { use: "gym" })).toBe(
      "2 of 3 storefronts are a strong fit for a gym. Together they would win about $2.0M a year in unmet spending.",
    );
    expect(textFor({ use: "gym" })).toBe(
      "This storefront is a strong fit for a gym. It would win about $1.0M a year in unmet spending.",
    );
    expect(textFor({ use: "gym", viability: "workable" })).toBe(
      "This storefront is not a strong fit for a gym. It is workable.",
    );
  });

  it("does not claim a total when nothing is strong", () => {
    const [, workable, weak] = best;
    expect(summarizeRows([workable, weak])).toMatchObject({
      text: "Neither storefront has a strong fit. One is workable as a gym.",
      caveat: null,
    });
    expect(summarizeRows([]).text).toBe("No storefront matches these filters.");
  });
});
