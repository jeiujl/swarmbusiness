import { describe, expect, it } from "vitest";
import { DEMO_BOOK, indexBook, type BookIndex } from "@/lib/book";
import { toCsv } from "@/lib/csv";
import {
  applyPriceFile,
  checkPriceFile,
  costColumns,
  costsHoldFrom,
  guessCategory,
  guessColumns,
  movesCosts,
  priceFileTemplate,
  PRICE_FILE_COLUMNS,
  readAmount,
  readPriceTable,
  samplePriceFile,
  usualBrand,
  usualMove,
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

  it("knows a list price that only a few rows have", () => {
    const table = readPriceTable("Part,List,Net\nQO120,20,10\nQO230,,24\n0342,,4\n6205-2RS,,8\nTHHN12BK500,,90\n");
    expect(guessColumns(table, book)).toEqual({ part: 0, list: 1, cost: 2 });
  });

  it("names the maker most rows come from", () => {
    const table = readPriceTable("Part,Cost\nQO120,10\nQO230,24\nX1,3\n");
    expect(usualBrand(table, guessColumns(table, book), book)).toBe("Square D");
  });
});

describe("a file with an old and a new price", () => {
  /** What vendors write over the two columns, the one that is replaced first. */
  const PAIRS = [
    ["Current Into Stock", "New Into Stock 02/01/27"],
    ["Current Price", "New Price"],
    ["Old Price", "New Price"],
    ["Old Net", "New Net"],
    ["Present Net", "Proposed Net"],
    ["Net 1/1/26", "Net 2/1/27"],
    ["Current Net", "Net eff 2/1/27"],
    ["Current Cost", "New Cost"],
    ["Cost", "New Cost"],
    ["Price", "New Price"],
    ["Net Price", "Net Price 2/1/27"],
    ["Your Current Price", "Your New Price"],
    ["Existing", "New"],
    ["2026 Price", "2027 Price"],
    ["Old Cost", "New Cost Eff 02/01/2027"],
    ["Current Dealer Net", "New Dealer Net"],
    ["Prior Net", "Net"],
    ["Previous Net", "Net"],
    ["Old", "New"],
    ["Current Trade", "New Trade"],
    // The same story in other words.
    ["Current Cost", "New Price"],
    ["Last Cost", "Revised Net"],
    ["Current Cost", "Eff 2/1/27"],
    ["Price now", "Future price"],
    ["Net 12/26", "Net 2/27"],
    ["Net Dec 1, 2026", "Net Feb 1, 2027"],
    ["Q4 2026 Net", "Q1 2027 Net"],
    ["OldCost", "NewCost"],
    ["Cost thru 1/31/27", "Cost 2/1/27"],
  ];
  const ROWS = [["QO120", 6.12, 6.61], ["QO220", 14.19, 15.33], ["HOM120", 4.22, 4.56], ["HOM220", 8.83, 9.54]] as const;
  const file = (first: string, second: string, turned: boolean) =>
    readPriceTable(
      [`Cat #,Desc,${JSON.stringify(first)},${JSON.stringify(second)}`, ...ROWS.map(([part, was, is]) => `${part},BKR,${turned ? `${is},${was}` : `${was},${is}`}`)].join("\n"),
    );

  it.each(PAIRS)("%s and %s: the new one counts, whichever stands first", (was, is) => {
    const [oldFirst, newFirst] = [file(was, is, false), file(is, was, true)];
    expect(guessColumns(oldFirst, DEMO_BOOK)).toEqual({ part: 0, description: 1, cost: 3 });
    expect(guessColumns(newFirst, DEMO_BOOK)).toEqual({ part: 0, description: 1, cost: 2 });
    // Both are put before a person, in the order of the file.
    expect(costColumns(oldFirst, DEMO_BOOK)).toEqual([2, 3]);
    expect(costColumns(newFirst, DEMO_BOOK)).toEqual([2, 3]);
  });

  it("does the same for list prices, and takes none of them for a cost", () => {
    const table = readPriceTable("Part,Current List,Current Net,New List,New Net\nQO120,20,10,22,10.80\nQO230,49,24,52,25.10\n");
    expect(guessColumns(table, book)).toEqual({ part: 0, list: 3, cost: 4 });
    expect(costColumns(table, book)).toEqual([2, 4]);
    const lists = readPriceTable("Part,Current List Price,New List Price\nQO120,20,22\nQO230,49,52\n");
    expect(guessColumns(lists, book)).toEqual({ part: 0, list: 2 });
  });

  it("keeps the only cost there is, also when it is called the current one", () => {
    expect(guessColumns(readPriceTable("Part,Current Cost,List\nQO120,10.80,20\n"), book)).toEqual({ part: 0, cost: 1, list: 2 });
    expect(guessColumns(readPriceTable("Part,Current Cost,Price\nQO120,10.80,20\n"), book)).toMatchObject({ cost: 1 });
  });

  it("asks nothing when one column can be the cost, and does not offer one that is far from what we pay", () => {
    expect(costColumns(readPriceTable("Part,Net,List\nQO120,10.80,20\nQO230,25,49\n"), book)).toEqual([1]);
    expect(costColumns(readPriceTable("Part,Net,Price Code\nQO120,10.80,3\nQO230,25.10,4\n"), book)).toEqual([1]);
  });

  it("says how each choice stands to what we pay now, price unit included", () => {
    const table = readPriceTable("Part,Old Net,New Net,Per\nQO120,1000,1080,C\nQO230,2400,2592,C\nNEW1,5,6,E\n");
    const columns = guessColumns(table, book);
    expect(costColumns(table, book)).toEqual([1, 2]);
    expect(usualMove(table, { ...columns, cost: 1 }, book)).toBe(0);
    expect(usualMove(table, { ...columns, cost: 2 }, book)).toBeCloseTo(0.08);
    expect(usualMove(readPriceTable("Part,Net\nNEW1,5\n"), { part: 0, cost: 1 }, book)).toBeNull();
  });

  it("does not take amounts for a unit or a maker", () => {
    expect(guessColumns(readPriceTable("Part,Price/Unit\nQO120,10.80\nQO230,25.10\n"), book)).toEqual({ part: 0, cost: 1 });
    expect(guessColumns(readPriceTable("Part,Vendor Price\nQO120,10.80\nQO230,25.10\n"), book)).toEqual({ part: 0, cost: 1 });
  });
});

describe("the day a file's costs start to hold", () => {
  const day = (text: string) => {
    const table = readPriceTable(text);
    return costsHoldFrom(table, guessColumns(table, book));
  };

  it("reads it from the heading of the cost, a column of its own or the title above", () => {
    const feb = (column: number | null) => ({ first: "2027-02-01", last: "2027-02-01", column });
    expect(day("Part,Current Net,New Net 02/01/27\nQO120,10,10.80\nQO230,24,25\n")).toEqual(feb(null));
    expect(day("Part,Net,Eff\nQO120,10.80,2/1/27\nQO230,25,2/1/2027\n")).toEqual(feb(2));
    expect(day("Part,Net,Effective Date\nQO120,10.80,2027-02-01\nQO230,25,\n")).toEqual(feb(2));
    expect(day("Part,Net,Eff 2/1/27\nQO120,10.80,x\nQO230,25,x\n")).toEqual(feb(2));
    expect(day("Part,Net,Eff 2/1/27\nQO120,10.80,\nQO230,25,\n")).toEqual(feb(2));
    expect(day('"Price adjustment effective February 1, 2027",,\nPart,Net,List\nQO120,10.80,20\n')).toEqual(feb(null));
  });

  it("gives the first and the last day when the rows differ", () => {
    expect(day("Part,Net,Eff\nQO120,10.80,3/1/27\nQO230,25,2/1/27\n")).toEqual({ first: "2027-02-01", last: "2027-03-01", column: 2 });
  });

  it("says nothing about a file that says nothing, or only names a year", () => {
    expect(day("Part,Net\nQO120,10.80\n")).toBeNull();
    expect(day("Part,2026 Net,2027 Net\nQO120,10,10.80\n")).toBeNull();
    // Sent on a day is not in force from it.
    expect(day('"Sheet of 12/20/2026",\nPart,Net\nQO120,10.80\n')).toBeNull();
  });

  it("does not put the day of the new cost on the old one, once somebody chose that", () => {
    const table = readPriceTable("Part,Current Net,Net eff 2/1/27\nQO120,10,10.80\nQO230,24,25\n");
    expect(costsHoldFrom(table, { ...guessColumns(table, book), cost: 1 })).toBeNull();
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
