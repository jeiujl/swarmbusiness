import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

describe("the unit beside a count", () => {
  it.each([
    ["two headings with one space between them", "QTY UM  DESCRIPTION\n24  BX  9V BATTERY\n12  CS  FILTER 20X20X1 MERV 8\n200 BX  76B WIRE NUT RED", ["24 EN22", "12 PL8-20201", "200 30-076"]],
    ["three of them, behind a line number", "LN QTY UM  DESCRIPTION\n01  24  BX  9V BATTERY\n02   6  EA  QO120\n03   2  CS  FILTER 20X20X1 MERV 8", ["24 EN22", "6 QO120", "2 PL8-20201"]],
    ["the unit in front of the count", "DESCRIPTION  UM QTY\n9V BATTERY  BX  24\nFILTER 20X20X1 MERV 8  CS  12", ["24 EN22", "12 PL8-20201"]],
    ["the count and its unit at the end", "PART NO  DESCRIPTION  QTY UOM\nEN22  9V BATTERY  24  BX\nQO120  1P 20A BREAKER  6  EA", ["24 EN22", "6 QO120"]],
    ["a price in the same heading", "QTY UNIT PRICE  PART NO\n24  11.50  QO120\n6   21.00  QO230", ["24 QO120", "6 QO230"]],
    ["the unit in the column of the goods", "QTY\tDESCRIPTION\n24\tBX 9V BATTERY\n12\tCS FILTER 20X20X1 MERV 8", ["24 EN22", "12 PL8-20201"]],
    ["the unit at the end of the goods", "DESCRIPTION\tQTY\n9V BATTERY BX\t24\nFILTER 20X20X1 MERV 8 CS\t12", ["24 EN22", "12 PL8-20201"]],
    ["the unit stuck to the count", "QTY  DESCRIPTION\n24BX  9V BATTERY\n12CS  FILTER 20X20X1 MERV 8", ["24 EN22", "12 PL8-20201"]],
    ["a unit without a heading of its own", "QTY\t\tDESCRIPTION\n24\tBX\t9V BATTERY\n12\tCS\tFILTER 20X20X1 MERV 8", ["24 EN22", "12 PL8-20201"]],
    ["no headings at all", "3\tCTN\t9V BATTERY\n2\tcs\tfilter 20x20x1 merv 8", ["3 EN22", "2 PL8-20201"]],
    ["columns that ran together", "LN QTY UM DESCRIPTION\n1 24 BX 9V BATTERY\n2 12 CS FILTER 20X20X1 MERV 8\n3 200 BX 76B WIRE NUT RED", ["24 EN22", "12 PL8-20201", "200 30-076"]],
    ["columns that ran together, in lower case", "qty um description\n24 bx 9v battery\n12 cs filter 20x20x1 merv 8", ["24 EN22", "12 PL8-20201"]],
    ["dozens, hundreds and thousands", "QTY\tUM\tDESCRIPTION\n2\tDZ\tQO120\n5\tC\t1/2 EMT CONNECTOR SET SCREW\n2\tM\t12 THHN STRANDED BLACK\n300\tLF\t3/4 EMT", ["24 QO120", "500 2122", "4 THHN-12-STR-BLK-500", "30 EMT-075"]],
    ["hundreds and thousands in a list", "5 C 1/2 EMT CONNECTOR SET SCREW\n2 M 12 THHN STRANDED BLACK", ["500 2122", "4 THHN-12-STR-BLK-500"]],
    ["a pack size behind the unit", "QTY  UM  DESCRIPTION\n24  BX/12  9V BATTERY\n2  CS/12  FILTER 20X20X1 MERV 8", ["24 EN22", "2 PL8-20201"]],
    ["one space everywhere and prices behind", "LINE PART NO DESCRIPTION QTY UOM UNIT PRICE EXT PRICE\n1 EN22 9V BATTERY 24 BX 21.00 504.00\n2 QO120 1P 20A BREAKER 6 EA 11.50 69.00", ["24 EN22", "6 QO120"]],
    ["blank lines and a description that ran over", "LN QTY UM DESCRIPTION\n\n1 24 BX 9V BATTERY\nALKALINE INDUSTRIAL\n\n2 12 CS FILTER 20X20X1 MERV 8\n\n3 6 EA QO120\nThanks, Mike\nalso need 5 QO230", ["24 EN22", "12 PL8-20201", "6 QO120", "5 QO230"]],
    ["the unit left out", "QTY UM  DESCRIPTION\n24  9V BATTERY\n6  QO120", ["2 EN22", "6 QO120"]],
    ["the unit in front of the count at the end of a row", "12 THHN BLACK STRANDED RL 4\nQO120 EA 6\n76B WIRE NUTS BX 2", ["4 THHN-12-STR-BLK-500", "6 QO120", "2 30-076"]],
  ])("counts for it in a table with %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it.each([
    ["a heading of two words", "Qty to order  Item\n24  QO120\n6  QO230", ["24 QO120", "6 QO230"]],
    ["a price beside it", "Item\tQty\tUnit price\nQO120\t24\t11.50\nQO230\t6\t21.00", ["24 QO120", "6 QO230"]],
    ["what is on the shelf", "Item  Qty on hand  Order qty\nQO120  3  24\nQO230  5  6", ["24 QO120", "6 QO230"]],
    ["pieces out of a box", "QTY  UM  DESCRIPTION\n24  EA  9V BATTERY\n12  EA  FILTER 20X20X1 MERV 8", ["2 EN22", "1 PL8-20201"]],
    ["goods called a box", "QTY\tDESCRIPTION\n25\tBOX 4SQ 2-1/8 DEEP\n10\tBOX OCTAGON 4IN", ["25 232", "10 125"]],
    ["a part number that starts with the letter", "4 C230A\n2 QO120", ["4 C230A", "2 QO120"]],
    ["tape by 3M", "3 M 33+ TAPE\n2 QO120", ["3 33+SUPER-3/4X66FT", "2 QO120"]],
    ["how many are in one", "Qty per box   Boxes   Item\n12            3       EN22\n100           2       30-076", ["3 EN22", "2 30-076"]],
  ])("takes nothing else for one: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(expect.arrayContaining(lines));
  });

  it("is not asked about", () => {
    expect(checksOf("QTY UM  DESCRIPTION\n24  BX  9V BATTERY\n12  CS  FILTER 20X20X1 MERV 8")).toEqual([[], []]);
  });

  it.each([
    ["a hundred or a price by the hundred", "QTY  UM  DESCRIPTION  PRICE\n200  C  1/2 EMT CONNECTOR SET SCREW  62.00\n3  C  1/2 EMT COUPLING SET SCREW  58.00", ["200 2122", "300 2022"], [["qty-unclear"], []]],
    ["boxes, or one box", "AA BATTERY BX 24", ["24 EN91"], [["qty-unclear"]]],
    ["so many on each floor", "Qty per floor  Floors  Item\n12  3  QO120", ["12 QO120"], [["qty-unclear"]]],
  ])("is asked about when it could be %s", (_, text, lines, checks) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)).toEqual(checks);
  });

  it.each([
    ["1 pallet of BR20-W", ["1 BR20-W"], "1 pallet"],
    ["2 skids QO120", ["2 QO120"], "2 skids"],
    ["QO120 1 pallet", ["1 QO120"], "1 pallet"],
    ["3 crates of QO230", ["3 QO230"], "3 crates"],
    ["2 bundles of QO120", ["2 QO120"], "2 bundles"],
  ])("asks how many are on a pallet and the like: %s", (text, lines, said) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
    expect(read(text).lines[0].issues.map(({ message }) => message).join(" ")).toContain(said);
  });

  it.each(["4 QO120 on a pallet", "2 QO120, bring the pallet jack", "3 QO120 and drop them by the skid steer"])("leaves a pallet alone that counts nothing: %s", (text) => {
    expect(checksOf(text)[0]).toEqual([]);
  });

  it.each([
    ["1 pallet 12-2 romex", "1 pallet"],
    ["a pallet of 12-2 romex", "a pallet"],
    ["need a skid of 12-2 romex", "a skid"],
    ["1 pallet 16x20x1 merv 8 filters", "1 pallet"],
    ["2 bundles 1/2 emt", "2 bundles"],
    ["a bundle of 3/4 emt", "a bundle"],
    ["1 lift of 3/4 emt", "1 lift"],
  ])("asks how many are on it, with or without a number and in front of anything: %s", (text, said) => {
    const { match, issues } = read(text).lines[0];
    expect(match!.confidence).toBeGreaterThanOrEqual(90);
    expect(issues.filter(({ severity }) => severity !== "info").map(({ message }) => message)).toEqual([`They asked for ${said}. How many is that?`]);
  });

  it("takes a thing with such a word in its name for no load", () => {
    expect(read("1 pallet jack").lines[0].issues.map(({ code }) => code)).toEqual(["no-match"]);
  });

  it.each([
    ["2 cases of red wire nuts", 2, "They asked for 2 cases, and ours is a box of 100. How many do they need?"],
    ["2 cs red wire nuts", 2, "They asked for 2 cases, and ours is a box of 100. How many do they need?"],
    ["2 cases nitrile gloves large", 2, "They asked for 2 cases, and ours is a box of 100. How many do they need?"],
    ["1 case AA batteries", 1, "They asked for 1 case, and ours is a box of 24. How many do they need?"],
    ["3 cases 3/4 emt straps", 3, "They asked for 3 cases, and ours is a box of 100. How many do they need?"],
    ["QTY\tUM\tDESCRIPTION\n2\tCS\t9V BATTERY", 2, "They asked for 2 cases, and ours is a box of 12. How many do they need?"],
    ["1 case 12-2 romex", 1, "They asked for 1 case, and ours is a 250 ft coil. How many do they need?"],
    ["6 packs of 16x20x1 merv 8 filters", 6, "They asked for 6 packs, and ours is a case of 12. How many do they need?"],
    ["2 cases of black tape", 2, "They asked for 2 cases, and we sell these one at a time. How many are in their case?"],
  ])("asks what a case holds when ours is something else: %s", (text, qty, question) => {
    const [line] = read(text).lines;
    expect(line.qty).toBe(qty);
    expect(line.issues.filter(({ severity }) => severity === "stop").map(({ message }) => message)).toEqual([question]);
  });

  it.each([
    ["2 cases of 16x20x1 merv 8 filters", 2],
    ["2 cases of 100 red wire nuts", 2],
    ["2 boxes of red wire nuts", 2],
    ["1 case of 24 AA batteries", 1],
    ["2 bags of 11 inch black cable ties", 2],
  ])("asks nothing when they are the same: %s", (text, qty) => {
    const [line] = read(text).lines;
    expect([line.qty, line.issues.filter(({ severity }) => severity !== "info")]).toEqual([qty, []]);
  });

  it.each([
    ["5 cord reels 12/3", 5],
    ["3 12/3 cord reels", 3],
    ["2 ser rolls 4/0", 2],
  ])("asks how long a reel is wherever the word stands: %s", (text, qty) => {
    const [line] = read(text).lines;
    expect(line.issues.filter(({ severity }) => severity === "stop").map(({ message }) => message)).toEqual([`They asked for ${qty} rolls, and we sell this by the foot. How long is each?`]);
  });

  it("prices by the hundred and the thousand", () => {
    expect(read("QTY  UM  DESCRIPTION  PRICE\n3  C  1/2 EMT CONNECTOR SET SCREW  62.00\n2  M  12 THHN STRANDED BLACK  178.00").lines.map(({ requestedPrice }) => requestedPrice)).toEqual([0.62, 89]);
  });

  it("keeps the price that shares a heading with the count", () => {
    expect(read("QTY UNIT PRICE  PART NO\n24  11.50  QO120\n6   21.00  QO230").lines.map(({ requestedPrice }) => requestedPrice)).toEqual([11.5, 21]);
  });
});
