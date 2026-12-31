import { describe, expect, it } from "vitest";
import { DEMO_BOOK } from "@/lib/book";
import { toSellingUnits } from "@/lib/engine/convert";
import { workingOrder } from "@/lib/order";
import { holds, volumeWords } from "@/lib/engine/volumes";
import { checksOf, linesOf, read } from "./engine-lines";
import { makeOrder } from "./make-orders";

/** Gallons, quarts and pints say how much, and a jug, a can or a pail says in what. */

const told = (text: string) => read(text).lines.flatMap(({ issues }) => issues.filter(({ severity }) => severity !== "info").map(({ message }) => message));

describe("a liquid", () => {
  it.each([
    ["a pint of the no. 5 pipe dope", "1 25431"],
    ["Oh and a pint of the number five pipe dope", "1 25431"],
    ["pint of rectorseal", "1 25431"],
    ["2 pints rectorseal no 5", "2 25431"],
    ["rectorseal #5 1 pt", "1 25431"],
    ["3 pint pipe dope", "3 25431"],
    ["quart of yellow 77", "1 31-358"],
    ["1 qt yellow 77", "1 31-358"],
    ["yellow 77 1 qt", "1 31-358"],
    ["yellow 77 qt 3", "3 31-358"],
    ["3 yellow 77 quarts", "3 31-358"],
    ["2 bottles yellow 77", "2 31-358"],
    ["2 gallons nu brite", "2 4291-08"],
    ["nu brite, a gallon", "1 4291-08"],
    ["2 one gallon jugs of nu-brite", "2 4291-08"],
    ["nu-brite $24 a gallon, need 2", "2 4291-08"],
    ["2 8oz cans pvc cement", "2 31013"],
    ["3 12oz wd40", "3 490057"],
    ["3 10 ml loctite 242", "3 24221"],
  ])("is counted without a question in what we sell it in: %s", (text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(told(text)).toEqual([]);
  });

  it.each([
    ["a gallon of yellow 77", "4 31-358", "1 gal is 4 pieces of 1 qt."],
    ["2 gallons of yellow 77", "8 31-358", "2 gal is 8 pieces of 1 qt."],
    ["2 1 gallon jugs of yellow 77", "8 31-358", "2 of 1 gal is 8 pieces of 1 qt."],
    ["1 pint pvc cement", "2 31013", "1 pt is 2 pieces of 8 oz."],
    ["5 gallon bucket of nu-brite", "5 4291-08", "5 gal is 5 pieces of 1 gal."],
    ["2 5 gallon buckets of nu-brite", "10 4291-08", "2 of 5 gal is 10 pieces of 1 gal."],
    ["half a gallon of nu brite", "1 4291-08", "2 qt is 0.5 pieces, so 1 piece of 1 gal."],
  ])("is worked out, and a person checks it: %s", (text, line, message) => {
    expect(linesOf(text)).toEqual([line]);
    expect(told(text)).toEqual([message]);
    expect(checksOf(text)).toEqual([["unit-converted"]]);
  });

  it.each([
    ["1 gallon wd-40", "They asked for 1 gal, and ours holds 12 oz. How many do they need?"],
    ["55 gallon drum of nu brite", "They asked for 55 gal, and ours holds 1 gal. How many do they need?"],
    ["1 bucket nu brite", "They asked for 1 bucket, and ours holds 1 gal. How many do they need?"],
    ["1 drum of WD40", "They asked for 1 drum, and ours holds 12 oz. How many do they need?"],
    ["2 50ml loctite 242", "They asked for 2 of 50 ml, and ours holds 10 ml. How many do they need?"],
    ["1 gallon jugs nu brite", "No quantity given. How many do they need?"],
    ["yellow 77", "No quantity given. How many do they need?"],
    ["rectorseal 5 pint", "No quantity given. How many do they need?"],
  ])("is asked about where nobody could know: %s", (text, message) => {
    expect(told(text)).toEqual([message]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
  });

  it("is told from a tank, which is sold by the piece whatever it holds", () => {
    expect(linesOf("1 expansion tank 4.4 gal")).toEqual(["1 EX-30"]);
    expect(linesOf("2 gallon expansion tank")).toEqual(["1 ?"]);
    expect(linesOf("2 drums of 22")).toEqual(["2 R22-30"]);
  });

  it("is told from a thread, a wire stripper and a breaker", () => {
    expect(linesOf("12 pt wire strippers")).toEqual(["12 11055"]);
    expect(linesOf("5 qt QO120")).toEqual(["5 QO120"]);
    expect(linesOf("3/4 pt elbow")).toEqual(["1 ?"]);
  });

  it("keeps its size in a table", () => {
    expect(linesOf("Qty  UOM  Item\n2  GAL  NU-BRITE COIL CLEANER\n4  QT  YELLOW 77\n1  PT  PVC CEMENT")).toEqual(["2 4291-08", "4 31-358", "2 31013"]);
    expect(linesOf("NU-BRITE COIL CLEANER  1GAL   2\nYELLOW 77 WIRE LUBE 1QT   6\nPIPE DOPE NO 5 1PT  4")).toEqual(["2 4291-08", "6 31-358", "4 25431"]);
  });

  it("is an item as before when it is said with an article and a figure", () => {
    expect(linesOf("I need a 40 VA transformer and a 60 amp pull-out non-fused")).toEqual(["1 PF42440", "1 DPU222R"]);
    expect(told("I need a 60 amp pull-out non-fused")).toEqual([]);
  });

  it("is counted again when a person picks another item for it", () => {
    const [line] = read("2 gallons of yellow 77").lines;
    const { ctx, result } = makeOrder("V-1", { lines: [{ mpn: "PLAIN1", qty: 1 }] });
    const book = { ...ctx, book: DEMO_BOOK };
    const nuBrite = DEMO_BOOK.skus.find(({ mpn }) => mpn === "4291-08")!;
    const order = workingOrder({ ...result, lines: [line] }, { [line.id]: { skuId: nuBrite.id } }, book);
    expect(order.lines[0]).toMatchObject({ qty: 2, issues: [] });
  });
});

describe("volumes", () => {
  it("are read from the description, the way a label prints them", () => {
    const sized = DEMO_BOOK.skus.filter((sku) => holds(sku) !== null).map((sku) => [sku.mpn, volumeWords(holds(sku)!)]);
    expect(Object.fromEntries(sized)).toMatchObject({ "31-358": "1 qt", "4291-08": "1 gal", "25431": "1 pt", "31013": "8 oz", "24221": "10 ml" });
  });

  it("are never priced or counted by the pint where our description names none", () => {
    const wipes = DEMO_BOOK.skus.find((sku) => holds(sku) === null && sku.uom === "EA")!;
    expect(toSellingUnits(wipes, 2, "GAL")).toMatchObject({ qty: 2, doubt: "They asked for 2 gal, and our description does not say how much is in ours. How many do they need?" });
  });
});
