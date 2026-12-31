import { describe, expect, it } from "vitest";
import { linesOf, read } from "./engine-lines";

/** Numbers of a letterhead or a drawing, which are no goods. */

describe("addresses and drawings", () => {
  it.each([
    "PO Box 120, Belvidere IL",
    "P.O. Box 230",
    "Post Office Box 120, Rockford, IL 61101",
    "mail to PO Box 120",
    "SCALE 1:4",
    "SCALE: 1:4 SHEET 2 OF 5",
    'SCALE: 1/4" = 1\'-0"',
    "REV C",
    "REV: 2",
    "DWG E-201",
    "DWG E-201 REV C SHEET 2 OF 5",
    "DRAWING NO. E-201",
    "Suite 120",
    "1420 Elm St, Unit 4",
  ])("are never lines: %s", (words) => {
    for (const text of [`${words}\nneed 4 QO230`, `4 QO230\n${words}`]) {
      expect(linesOf(text), text).toEqual(["4 QO230"]);
      expect(read(text).remarks, text).toEqual([]);
    }
  });

  it("and what only looks like one stays an order", () => {
    expect(linesOf("2 QO120 box of 10")).toHaveLength(1);
    expect(linesOf("PO 120\n4 QO230")).toEqual(["4 QO230"]);
    expect(read("PO 120\n4 QO230").header.po?.value).toBe("120");
  });
});

describe("an address below the list", () => {
  it.each([
    ["Ship to:\nFox Valley Electric\n2200 Harlem Rd Ste 12\nLoves Park, IL 61111", "Fox Valley Electric, 2200 Harlem Rd Ste 12, Loves Park, IL 61111"],
    ["Ship to:\nFox Valley Electric\n2200 Harlem Rd Ste 12\nPO Box 881\nLoves Park, IL 61111", "Fox Valley Electric, 2200 Harlem Rd Ste 12, PO Box 881, Loves Park, IL 61111"],
    ["Deliver to: 410 Kishwaukee St\nRockford, IL 61104", "410 Kishwaukee St, Rockford, IL 61104"],
  ])("keeps its town: %s", (words, shipTo) => {
    const { header } = read(`4 QO120\n\n${words}`);
    expect(header.shipTo?.value).toBe(shipTo);
    expect(linesOf(`4 QO120\n\n${words}`)).toEqual(["4 QO120"]);
  });

  it("is a signature when nobody ships there", () => {
    expect(read("4 QO120\n\nNell Harlan\nHarlan Mechanical\n2200 Harlem Rd\nLoves Park, IL 61111").header.shipTo).toBeNull();
  });
});

describe("the number of a PO", () => {
  it.each([
    ["please cancel PO 88121 and use PO 88140 for these\n4 QO230", "88140"],
    ["4 QO230\nPO 88140, this replaces PO 88121", "88140"],
    ["PO 88140 (not 88121)\n4 QO230", "88140"],
    ["4 QO230\nThis replaces PO 88121, please cancel that one", null],
    ["PO: 88140\n4 QO230", "88140"],
  ])("is not one they cancel or replace: %s", (text, po) => {
    expect(read(text).header.po?.value ?? null).toBe(po);
    expect(linesOf(text)).toEqual(["4 QO230"]);
  });
});
