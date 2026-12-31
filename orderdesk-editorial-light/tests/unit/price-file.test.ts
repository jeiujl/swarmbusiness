import { describe, expect, it } from "vitest";
import { indexBook, type BookIndex } from "@/lib/book";
import { toCsv } from "@/lib/csv";
import {
  applyPriceFile,
  checkPriceFile,
  guessCategory,
  guessColumns,
  movesCosts,
  priceFileTemplate,
  PRICE_FILE_COLUMNS,
  readAmount,
  readPriceTable,
  samplePriceFile,
  usualBrand,
} from "@/lib/price-file";
import type { Sku } from "@/lib/types";

const item = (change: Partial<Sku> & Pick<Sku, "id" | "mpn" | "brand">): Sku => ({
  description: "BREAKER 1P 20A 120/240V 10KAIC QO",
  kind: "breaker",
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost: 10,
  list: 20,
  stock: { RFD: 5, MSN: 0, DBQ: 0 },
  leadDays: 3,
  aliases: [],
  subs: [],
  replaces: [],
  ...change,
});

const book: BookIndex = indexBook({
  version: "test",
  customers: [],
  skus: [
    item({ id: "SQD-QO120", mpn: "QO120", brand: "Square D" }),
    item({ id: "SQD-QO230", mpn: "QO230", brand: "Square D", cost: 24 }),
    item({ id: "SKF-6205-2RS", mpn: "6205-2RS", brand: "SKF", kind: "bearing", category: "bearings", description: "BEARING BALL 6205 25MM SEALED", cost: 8 }),
    item({ id: "NTN-6205-2RS", mpn: "6205-2RS", brand: "NTN", kind: "bearing", category: "bearings", description: "BEARING BALL 6205 25MM CONTACT SEAL", cost: 7 }),
    item({ id: "SWR-THHN12BK500", mpn: "THHN12BK500", brand: "Southwire", kind: "wire", category: "wire", description: "WIRE THHN 12 STRANDED BLACK 500FT REEL", uom: "RL", pack: { qty: 500, unit: "FT", label: "500 ft reel" }, cost: 90 }),
    item({ id: "BUS-0342", mpn: "0342", brand: "Bussmann", kind: "fuse", category: "fuses", description: "FUSE BLOCK 1P 30A 600V", cost: 4 }),
  ],
});

const check = (text: string, brand?: string) => {
  const table = readPriceTable(text);
  return checkPriceFile(table, guessColumns(table, book), book, { brand });
};

describe("finding the table and its columns", () => {
  it("reads a vendor's own headings, below a title and split by tabs", () => {
    const table = readPriceTable("Spring update\t\t\nCatalog No.\tYour Net\tU/M\nQO120\t10.80\tE\n");
    expect(table).toMatchObject({ delimiter: "\t", hasHeader: true, skipped: 1 });
    expect(guessColumns(table, book)).toEqual({ part: 0, cost: 1, unit: 2 });
  });

  it("works without headings, from the values", () => {
    const table = readPriceTable("BREAKER,QO120,21.00,10.80\nBREAKER,QO230,49.00,25.10\n");
    expect(table.hasHeader).toBe(false);
    expect(guessColumns(table, book)).toEqual({ part: 1, cost: 3 });
  });

  it("does not take a list price for a cost, or a maker's name for its number", () => {
    const table = readPriceTable("Mfr,Mfr Part Number,List Price,Net Cost\nSquare D,QO120,20,10\n");
    expect(guessColumns(table, book)).toEqual({ brand: 0, part: 1, list: 2, cost: 3 });
  });

  it("names the maker most rows come from", () => {
    const table = readPriceTable("Part,Cost\nQO120,10\nQO230,24\nX1,3\n");
    expect(usualBrand(table, guessColumns(table, book), book)).toBe("Square D");
  });
});

describe("reading amounts", () => {
  it.each([
    ["$1,234.50", 1234.5, ""],
    ["1.234,50", 1234.5, ""],
    ["12,5", 12.5, ""],
    ["1,234", 1234, ""],
    ["0.1234", 0.1234, ""],
    ["18.40/C", 18.4, "C"],
    ["(4.10)", -4.1, ""],
  ])("%s", (text, amount, unit) => expect(readAmount(text)).toEqual({ amount, unit }));

  it.each(["CALL", "N/A", "", "1.2.3", "$"])("%s is not one", (text) => expect(readAmount(text)).toBeNull());
});

describe("checking rows", () => {
  it("finds our item however the number is written, and says how far the cost moved", () => {
    const [ours, theirs, same] = check("Part,Cost\nsqd qo-120,10.80\nQO 230,24.00\n0342,4\n");
    expect(ours).toMatchObject({ kind: "changed", changes: ["cost"], hold: false, row: 2 });
    expect(ours.move).toBeCloseTo(0.08);
    expect([theirs.kind, same.kind]).toEqual(["same", "same"]);
  });

  it("puts back the leading zeros a spreadsheet dropped", () => {
    expect(check("Part,Cost\n342,4.20\n")[0].after?.id).toBe("BUS-0342");
  });

  it("asks for a maker when two share a number", () => {
    expect(check("Part,Cost\n6205-2RS,8.10\n")[0].notes[0]).toContain("SKF and NTN");
    expect(check("Maker,Part,Cost\nNTN,6205-2RS,7.10\n")[0].after?.id).toBe("NTN-6205-2RS");
  });

  it("turns trade pricing into the cost of what we sell", () => {
    const [reel, foot, box] = check("Part,Cost,UOM\nTHHN12BK500,188.00,M\nTHHN12BK500,0.19,FT\nQO120,10.4,BX\n");
    expect(reel.after?.cost).toBe(94);
    expect(foot.notes).toEqual(["Row 2 already has this item."]);
    expect(box.notes).toEqual(["Priced by the box, and we sell it one at a time."]);
    expect(check("Part,Cost,UOM\nQO120,1080,C\n")[0].after?.cost).toBe(10.8);
    expect(check("Part,Cost,UOM\nTHHN12BK500,0.19,FT\n")[0].after?.cost).toBe(95);
  });

  it("points out big moves and holds back the wild ones", () => {
    const [up, wild, hundred] = check("Part,Cost\nQO120,13\nQO230,240\nTHHN12BK500,9400\n");
    expect(up).toMatchObject({ hold: false, notes: ["Cost up 30%."] });
    expect(wild).toMatchObject({ hold: true, notes: ["10.0 times today's cost."] });
    expect(hundred.hold).toBe(true);
    expect(hundred.notes[0]).toContain("per hundred");
  });

  it("gives a plain reason for every row it turns away", () => {
    const reasons = check(
      ["Part,Cost,Description", "QO120,CALL,", "QO230,0,", ",4,", "1.10E+05,4,", "12-Mar,4,", "NEW1,,Thing", "NEW2,4,"].join("\n"),
      "Square D",
    ).map((row) => [row.kind, row.notes[0]]);
    expect(reasons.every(([kind]) => kind === "rejected")).toBe(true);
    expect(reasons.map(([, reason]) => reason)).toEqual([
      'The cost says "CALL".',
      "The cost is zero.",
      "No part number in this row.",
      expect.stringContaining("rounded this part number off"),
      expect.stringContaining("a date"),
      "New to us, and the row has no cost.",
      "New to us, and the row has no description.",
    ]);
  });

  it("adds a new item under the maker's code, in the category its description points to", () => {
    const [added] = check("Mfr,Part,Description,Cost,List\nSQUARE D,QO3100,BREAKER 3P 100A 240V QO,118.40,214\n");
    expect(added.kind).toBe("new");
    expect(added.after).toMatchObject({ id: "SQD-QO3100", brand: "Square D", category: "breakers", cost: 118.4, uom: "EA" });
    expect(guessCategory("BEARING FLANGED SEALED", book)).toBe("bearings");
    expect(guessCategory("SOMETHING ELSE ENTIRELY", book)).toBeNull();
  });

  it("reads stock and lead times, and leaves alone what it cannot read", () => {
    const [row] = check('Part,Cost,Lead Time,Rockford\nQO120,10,2-3 weeks,"1,250"\n');
    expect(row).toMatchObject({ kind: "changed", changes: ["lead", "stock"], move: null });
    expect(row.after).toMatchObject({ leadDays: 21, stock: { RFD: 1250, MSN: 0, DBQ: 0 } });
    const [odd] = check("Part,Cost,Lead Time,Rockford\nQO120,11,TBD,some\n");
    expect(odd.notes).toHaveLength(2);
    expect(odd.after).toMatchObject({ cost: 11, leadDays: 3, stock: { RFD: 5 } });
  });

  it("asks which category a new item belongs to when it had to guess, and takes the answer", () => {
    const text = "Mfr,Part,Description,Cost\nSquare D,EE45T3H,45KVA BREAKER TRANSFORMER 3P 240V,1240\nAcme,ZZ1,SOMETHING ELSE ENTIRELY,10\n";
    const table = readPriceTable(text);
    const told = (categories?: ReadonlyMap<number, "motor-control">) => checkPriceFile(table, guessColumns(table, book), book, { categories });
    expect(told().map((row) => [row.kind, row.category])).toEqual([["new", "guessed"], ["rejected", "unknown"]]);
    const answered = told(new Map([[2, "motor-control"], [3, "motor-control"]] as const));
    expect(answered.map((row) => [row.kind, row.category, row.after?.category])).toEqual([
      ["new", "chosen", "motor-control"],
      ["new", "chosen", "motor-control"],
    ]);
    expect(answered.flatMap(({ notes }) => notes)).toEqual([]);
    expect(check("Mfr,Part,Description,Cost,Category\nSquare D,QO3100,BREAKER,118,Circuit breakers\n")[0].category).toBe("given");
  });

  it("knows a file that moves costs from one that only adds items or changes stock and list prices", () => {
    expect(movesCosts(check("Part,Cost\nQO120,11\n"))).toBe(true);
    expect(movesCosts(check("Part,Cost,List,Rockford\nQO120,10,25,7\n"))).toBe(false);
    expect(movesCosts(check("Mfr,Part,Description,Cost\nSquare D,QO3100,BREAKER 3P,118\n"))).toBe(false);
  });

  it("passes over headings repeated on every page", () => {
    expect(check("Part,Cost\nQO120,11\nPart,Cost\nQO230,25\n").map((row) => row.kind)).toEqual(["changed", "changed"]);
  });
});

describe("applying a file", () => {
  it("changes and adds, and never touches the catalog it came from", () => {
    const rows = check("Mfr,Part,Description,Cost\nSquare D,QO120,NEW WORDS,11\nSquare D,QO3100,BREAKER 3P 100A QO,118\n");
    const next = applyPriceFile(book, rows, "import-1");
    expect(next.version).toBe("import-1");
    expect(next.skus).toHaveLength(book.skus.length + 1);
    expect(next.sku("SQD-QO120")).toMatchObject({ cost: 11, description: "BREAKER 1P 20A 120/240V 10KAIC QO" });
    expect(book.sku("SQD-QO120")?.cost).toBe(10);
  });

  it("reads its own export back without a single change", () => {
    const rows = check(toCsv(book.skus, PRICE_FILE_COLUMNS));
    expect(rows.map((row) => row.kind)).toEqual(book.skus.map(() => "same"));
    expect(check(priceFileTemplate(book)).every((row) => row.kind === "same")).toBe(true);
  });

  it("makes a sample with something of everything in it", () => {
    const rows = check(samplePriceFile(book, ["SQD-QO120", "SWR-THHN12BK500"]));
    const kinds = new Set(rows.map((row) => row.kind));
    expect(kinds).toEqual(new Set(["changed", "same", "rejected", "new"]));
    expect(rows.find((row) => row.part === "THHN12BK500")?.move).toBeLessThan(0.13);
    expect(rows.some((row) => row.hold)).toBe(true);
  });
});
