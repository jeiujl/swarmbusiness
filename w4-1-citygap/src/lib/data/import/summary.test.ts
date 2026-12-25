import { describe, expect, it } from "vitest";
import type { TableId } from "../../types";
import type { ImportReview, ReviewedTable } from "./review";
import { changeInShort, groupDefaults, importWords, rowsInShort } from "./summary";

const table = (id: TableId, found: number, usable = found): ReviewedTable => ({
  table: id,
  found,
  usable,
  columns: [],
  ignored: [],
  preview: [],
  problems: [],
  defaults: [],
});

const review = (...tables: ReviewedTable[]): ImportReview => ({
  files: [],
  tables,
  changes: [],
  city: "Toronto",
  result: null,
});

describe("rows in short", () => {
  it.each([
    [[437, 437], "All 437 rows can be used."],
    [[1, 1], "The row can be used."],
    [[1, 0], "The row cannot be used."],
    [[3377, 0], "None of the 3,377 rows can be used."],
    [[437, 436], "436 of 437 rows can be used. The other one has an error and will be left out."],
    [[437, 430], "430 of 437 rows can be used. The other 7 have errors and will be left out."],
  ])("%j", ([found, usable], text) => {
    expect(rowsInShort([table("businesses", found, usable)])).toBe(text);
  });

  it("adds up several tables", () => {
    expect(rowsInShort([table("businesses", 10), table("vacancies", 5, 4)])).toMatch(/^14 of 15 rows/);
  });
});

describe("the words of an import", () => {
  it("names what is in the file, and keeps the words once it is done", () => {
    expect(importWords(review(table("businesses", 437)))).toEqual({
      action: "Import 437 businesses",
      done: "Imported 437 businesses",
    });
    expect(importWords(review(table("vacancies", 1))).action).toBe("Import 1 vacant storefront");
    expect(importWords(review(table("businesses", 9), table("vacancies", 2))).action).toBe("Import 2 tables");
  });

  it("offers the good rows when some have errors", () => {
    expect(importWords(review(table("businesses", 437, 430)))).toEqual({
      action: "Import the 430 good rows",
      done: "Imported the 430 good rows",
    });
    expect(importWords(review(table("businesses", 2, 1))).action).toBe("Import the good row");
  });

  it("says what happens to a table", () => {
    const change = { table: "businesses", before: 10, after: 4, notes: [] } as const;
    expect(changeInShort({ ...change, notes: [], kind: "new" })).toBe("From your file.");
    expect(changeInShort({ ...change, notes: [], kind: "kept" })).toBe("Stays as it is.");
    expect(changeInShort({ ...change, notes: [], kind: "refitted" })).toMatch(/^Matched/);
    expect(changeInShort({ ...change, notes: [], kind: "refitted", after: 0 })).toMatch(/^Nothing/);
    expect(changeInShort({ ...change, notes: [], kind: "kept", before: 0, after: 0 })).toBe("Still empty.");
  });
});

describe("defaults", () => {
  it("joins columns that were filled in the same way", () => {
    const text = "A typical city's age mix, for all five";
    expect(
      groupDefaults([
        { column: "age_under_15", text, count: 12 },
        { column: "household_size", text: "Population divided by households", count: 12 },
        { column: "age_65_plus", text, count: 12 },
        { column: "transit_score", text: "50, the middle of the scale", count: 3 },
      ]),
    ).toEqual([
      { columns: ["age_under_15", "age_65_plus"], text, count: 12 },
      { columns: ["household_size"], text: "Population divided by households", count: 12 },
      { columns: ["transit_score"], text: "50, the middle of the scale", count: 3 },
    ]);
  });
});
