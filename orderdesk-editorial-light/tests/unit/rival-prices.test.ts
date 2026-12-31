import { describe, expect, it } from "vitest";
import { linesOf, read, remarksOf } from "./engine-lines";

/** Money in a message that is not what they ask us for: what others want, what it cost before, what all of it may come to. */

const pricesOf = (text: string) => read(text).lines.map(({ requestedPrice }) => requestedPrice);
const topicsOf = (text: string) => read(text).remarks.map(({ topic }) => topic);

describe("what somebody else asks, or what they paid before", () => {
  it.each([
    "12 QO120, Menards has them for $6.99",
    "12 QO120\nGraybar quoted 7.20",
    "12 QO120 - last time I paid $8.10",
    "12 QO120, was 8.10",
    "12 QO120. Home Depot has it at $7.48.",
    "12 QO120\nThe guy across town sells them at 6.99 each",
    "12 QO120, they were $7.10 last year",
    "12 QO120 (we paid 7.85 on the last job)",
    "12 QO120 - $6.99 at Lowe's",
    "12 QO120\nAmazon lists them for $6.49 btw",
    "12 QO120 / my guy at Rexel does 6.90",
    "12 QO120, 8.10 last time",
    "12 QO120 en Menards los tienen a 6.99",
    "12 QO120, price was 8.10 on the web",
  ])("is no price on the line, and somebody reads it: %s", (text) => {
    expect(linesOf(text)).toEqual(["12 QO120"]);
    expect(pricesOf(text)).toEqual([null]);
    expect(topicsOf(text)).toEqual(["price"]);
  });

  it("does not tie one price to two items either", () => {
    const text = "1 roll of 12-2 MC and 1 roll 12-3 MC? Home Depot has it at $148.";
    expect(pricesOf(text)).toEqual([null, null]);
    expect(remarksOf(text)).toEqual(["price: Home Depot has it at $148."]);
  });
});

describe("a price they want from us", () => {
  it.each([
    ["12 QO120 @ 6.99", 6.99],
    ["12 QO120, can you do 6.99", 6.99],
    ["12 QO120, match 6.99", 6.99],
    ["12 QO120, need to be at 6.99", 6.99],
    ["12 QO120, Menards has them for 6.99, can you match it", 6.99],
    ["12 QO120. Menards has them for 6.99. Can you beat that?", 6.99],
    ["12 QO120 - last time I paid $8.10, need to stay there", 8.1],
    ["12 QO120, you had them at 8.10 last time, same price please", 8.1],
    ["12 QO120, target price $7.50", 7.5],
    ["12 QO120 boss says 7.50 max", 7.5],
    ["12 QO120, can't go over 7.50", 7.5],
    ["12 QO120, you quoted me 7.50", 7.5],
    ["12 QO120, Graybar is at 7.20 so I need to be under that", 7.2],
  ])("stays on the line: %s", (text, price) => {
    expect(linesOf(text)).toEqual(["12 QO120"]);
    expect(pricesOf(text)).toEqual([price]);
  });
});

describe("the words around their price", () => {
  it("are shown whole", () => {
    expect(remarksOf("4 QO120, 2 QO230\nPlatt had the 120s for 7.95")).toEqual(["price: Platt had the 120s for 7.95"]);
  });
});

describe("money for all of it", () => {
  it.each([
    "3 QO230\nTotal should be under $200",
    "3 QO230\nkeep it under $200 total please",
    "3 QO230\nbudget is $200 for everything",
    "3 QO230\nwhole order can't go over $200",
    "3 QO230\nPO is only good for $200",
    "3 QO230\nCall me if it's more than $200",
    "3 QO230 - cancel if over $50",
    "3 QO230\nkeep it under 150 bucks if you can",
    "3 QO230\ncant go over 200 on this",
  ])("is no count and no price of a line: %s", (text) => {
    expect(linesOf(text)).toEqual(["3 QO230"]);
    expect(pricesOf(text)).toEqual([null]);
    expect(topicsOf(text)).toHaveLength(1);
  });

  it("leaves the prices above a total alone", () => {
    const text = "QO120 12 7.10\nQO230 6 18.50\nTOTAL 196.20";
    expect(linesOf(text)).toEqual(["12 QO120", "6 QO230"]);
    expect(pricesOf(text)).toEqual([7.1, 18.5]);
    expect(topicsOf(text)).toEqual([]);
  });

  it("leaves counts next to money alone", () => {
    expect(linesOf("Total of 6 QO120, under $10 each")).toEqual(["6 QO120"]);
    expect(linesOf("3 QO230\nmake that 6 total")).toEqual(["6 QO230"]);
  });
});
