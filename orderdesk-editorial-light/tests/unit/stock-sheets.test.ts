import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

const saysOf = (text: string): string[] => read(text).lines.map(({ issues }) => issues.map(({ message }) => message).join(" "));

describe("a stock sheet without a column to order by", () => {
  it.each([
    ["tabs", "Part\tOn Hand\tMin\tMax\nQO120\t4\t10\t20\nQO230\t2\t4\t8", "on hand 4, min 10, max 20"],
    ["columns", "Item     On Hand   Min   Max\nQO120    4         10    20\nQO230    2         4     8", "on hand 4, min 10, max 20"],
    ["par", "Item\tPar\tOn hand\nQO120\t20\t4\nQO230\t8\t2", "par 20, on hand 4"],
    ["only what is there", "Part\tOn hand\nQO120\t4\nQO230\t2", "on hand 4"],
    ["with commas", "Part,Description,QOH,Min\nQO120,20A breaker,4,10\nQO230,30A 2 pole breaker,2,4", "qoh 4, min 10"],
  ])("asks, and names what stands there: %s", (_, text, says) => {
    expect(linesOf(text).map((line) => line.split(" ")[1])).toEqual(["QO120", "QO230"]);
    expect(checksOf(text)).toEqual([["qty-unclear"], ["qty-unclear"]]);
    expect(saysOf(text)[0]).toContain(says);
    expect(read(text).lines.every(({ issues }) => issues.some(({ severity }) => severity === "stop"))).toBe(true);
  });

  it.each([
    ["need", "Part\tOn Hand\tMin\tMax\tNeed\nQO120\t4\t10\t20\t16\nQO230\t2\t4\t8\t6"],
    ["order", "Part\tOn Hand\tMin\tMax\tOrder\nQO120\t4\t10\t20\t16\nQO230\t2\t4\t8\t6"],
    ["quantity to order", "Part\tOn Hand\tMax\tQty to order\nQO120\t4\t20\t16\nQO230\t2\t8\t6"],
    ["short", "Part\tOn Hand\tShort\nQO120\t4\t16\nQO230\t2\t6"],
    ["the stock counted first", "Stock #  Stock qty  Order\nQO120    4          16\nQO230    0          6"],
  ])("takes the column that says so: %s", (_, text) => {
    expect(linesOf(text)).toEqual(["16 QO120", "6 QO230"]);
    expect(checksOf(text)).toEqual([[], []]);
  });

  it("leaves a plain table alone", () => {
    expect(linesOf("Qty\tPart\n4\tQO120\n2\tQO230")).toEqual(["4 QO120", "2 QO230"]);
    expect(checksOf("Qty\tPart\n4\tQO120\n2\tQO230")).toEqual([[], []]);
  });
});

describe("what they have and what they need, in a row", () => {
  it.each([
    ["with wide gaps", "QO120  on hand 4  need 16\nQO230  on hand 2  need 6", ["16 QO120", "6 QO230"]],
    ["in one breath", "QO120 on hand 4 need 16", ["16 QO120"]],
    ["in brackets", "QO120 (4 on hand) need 10", ["10 QO120"]],
    ["the need first", "need 6 QO120, 2 on hand", ["6 QO120"]],
  ])("orders what they need: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it.each(["QO120 on hand 4", "the 4 QO120 on hand are fine", "returning 2 QO120, need 3 days for the credit"])("orders nothing of what is only there: %s", (text) => {
    expect(linesOf(text)).toEqual([]);
  });
});
