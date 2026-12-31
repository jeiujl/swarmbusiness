import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

const saysOf = (text: string): string => read(text).lines.flatMap(({ issues }) => issues.map(({ message }) => message)).join(" ");

describe("one thing in portions", () => {
  it.each([
    ["for two trucks", "6205 2RS bearings, 1 for truck 2, 25 for truck 5", "26 6205-2RSH"],
    ["behind the number", "QO120: 10 for the shop, 6 for the Miller job", "16 QO120"],
    ["with a dash", "QO120 - 4 for van 1 and 6 for van 2", "10 QO120"],
    ["without a comma", "need QO230, 2 for the kitchen 3 for the garage", "5 QO230"],
    ["for two rooftops", "A48 belts 2 for RTU-1 and 2 for RTU-3", "4 A48"],
    ["three of them", "HOM120: 4 to the shop, 2 to the van, 6 to the yard", "12 HOM120"],
    ["with units", "B68 belts, 3 ea for the north unit, 3 ea for the south unit", "6 B68"],
  ])("is added up, and said: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
    expect(saysOf(text)).toContain("makes");
  });

  it.each([
    ["each van gets some", "van 1 gets 4 and van 2 gets 6 QO120", "10 QO120"],
    ["each truck needs some", "truck 3 needs 4 and truck 5 needs 2 of the QO120", "6 QO120"],
    ["behind the number", "QO120: van 1 gets 4 and van 2 gets 6", "10 QO120"],
    ["in front of the number", "2 for the shop and 4 for the van QO120", "6 QO120"],
    ["with a verb", "we need 3 for truck 4 and 5 for truck 7 of the QO120", "8 QO120"],
    ["with a comma", "4 for the shop, 6 for the yard, all QO230", "10 QO230"],
  ])("is added up when the goods come last or somebody gets them: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
    expect(saysOf(text)).toContain("makes");
  });

  it("says the pieces, and not the cases they come to", () => {
    expect(linesOf("20x25x2 merv 8 filters - 12 for building A, 12 for building B")).toEqual(["2 PL8-20252"]);
    expect(saysOf("20x25x2 merv 8 filters - 12 for building A, 12 for building B")).toContain("12 and 12 makes 24.");
  });

  it.each([
    ["in brackets", "12 QO120 (4 for truck 1, 8 for truck 2)"],
    ["behind a comma", "12 QO120, 4 for the shop and 8 for the yard"],
    ["the goods first", "QO120 12 total, 4 for truck 1 and 8 for truck 2"],
  ])("is not asked about when the total stands there and is right: %s", (_, text) => {
    expect(linesOf(text)).toEqual(["12 QO120"]);
    expect(checksOf(text)).toEqual([[]]);
  });

  it("is asked about when the total does not add up", () => {
    expect(linesOf("12 QO120, 4 for truck 1 and 6 for truck 2")).toEqual(["12 QO120"]);
    expect(checksOf("12 QO120, 4 for truck 1 and 6 for truck 2")).toEqual([["qty-unclear"]]);
  });

  it.each([
    ["van 1 gets 4 QO120 and van 2 gets 6 QO230", ["4 QO120", "6 QO230"]],
    ["unit 4 needs 2 A48", ["2 A48"]],
    ["4 for the shop. Also 2 QO230", ["2 QO230"]],
  ])("does not mix up two things: %s", (text, lines) => {
    expect(linesOf(text).filter((line) => !line.endsWith("?"))).toEqual(lines);
  });

  it.each([
    ["where all of them go", "4 QO120 for truck 2", ["4 QO120"]],
    ["the total stands in front", "12 QO120: 4 for the shop, 8 for the Miller job", ["12 QO120"]],
    ["two things", "2 QO120 for the kitchen, 3 QO230 for the garage", ["2 QO120", "3 QO230"]],
    ["a price", "12 QO120 at 4.10, 6 QO230 at 14.50", ["12 QO120", "6 QO230"]],
    ["now and later", "QO120: 4 now", ["4 QO120"]],
  ])("is left alone when there is nothing to add: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});

describe("a price at several counts", () => {
  it.each([
    ["in front of the number", "Please quote qty 100, 250 and 500 of RAC-2123", "100 2123", "250 and 500"],
    ["behind the number", "Price on QO120 at 10, 50, 100", "10 QO120", "50 and 100"],
    ["in", "quote RAC-192 in 100, 500 and 1000", "100 192", "500 and 1000"],
    ["with slashes", "QO230 price breaks at 25/50/100", "25 QO230", "50 and 100"],
    ["two of them", "Quote 10 and 50 of HOM120", "10 HOM120", "50"],
    ["with pieces", "Pricing on B68 belts, 5 pcs / 10 pcs / 25 pcs", "5 B68", "10 and 25"],
  ])("is one line at the first, and asks: %s", (_, text, line, rest) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
    expect(saysOf(text)).toContain(rest);
  });

  it.each([
    ["sizes of a breaker", "quote 15, 20 and 30 amp homeline breakers", /30/],
    ["wire sizes", "price on 10, 12 and 14 thhn black", /THHN|\?/],
  ])("is not what sizes in a row are: %s", (_, text, some) => {
    expect(saysOf(text)).not.toContain("prices at");
    expect(linesOf(text).join(" ")).toMatch(some);
  });

  it("does not touch counts that each have their goods", () => {
    expect(linesOf("Quote 10 QO120, 50 QO230 and 100 HOM120")).toEqual(["10 QO120", "50 QO230", "100 HOM120"]);
    expect(checksOf("Quote 10 QO120, 50 QO230 and 100 HOM120")).toEqual([[], [], []]);
  });
});

describe("a minus in front of the count", () => {
  it.each([
    ["alone", "-4 QO230", ["4 QO230"], 0],
    ["under a count without one", "4 QO120\n-4 QO230", ["4 QO120", "4 QO230"], 1],
    ["in a sentence", "Please add -4 QO230", ["4 QO230"], 0],
    ["with a unit", "2 QO120\n-3 boxes 30-073", ["2 QO120", "3 30-073"], 1],
  ])("is asked about: %s", (_, text, lines, at) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)[at]).toEqual(["qty-unclear"]);
    expect(saysOf(text)).toMatch(/return/);
  });

  it.each([
    ["a list with dashes", "-4 QO230\n-2 QO120\n-1 HOM120", ["4 QO230", "2 QO120", "1 HOM120"]],
    ["a dash and a space", "- 4 QO230", ["4 QO230"]],
    ["a dash behind the number", "QO230 -4", ["4 QO230"]],
    ["dashes and words", "-QO230 x4\n-2 QO120", ["4 QO230", "2 QO120"]],
  ])("is a bullet or a dash: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text).flat()).toEqual([]);
  });
});

describe("so many packs of so many", () => {
  it.each([
    ["in brackets", "Leviton BR20-W Commercial Grade, White (10-Pack) Qty: 2", "20 BR20-W"],
    ["behind the number", "QO120 (3-pack) x 4", "12 QO120"],
    ["a slash", "BR20-W 10/pk qty 2", "20 BR20-W"],
    ["the count in front", "2 x 10-pack BR20-W", "20 BR20-W"],
    ["packs of", "BR20-W, pack of 10, qty 3", "30 BR20-W"],
  ])("comes to all of the pieces, and says so: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(saysOf(text)).toMatch(/\d packs? of \d+ is \d+/);
  });

  it.each([
    ["with the price between", "Leviton BR20-W 20 Amp White (10-Pack)\n$38.97\nQty: 2"],
    ["with the seller below", "Amazon.com order #113-5555555-0000000\nLeviton BR20-W 20 Amp, White (10-Pack)\nQty: 2\n$38.97\nSold by: Amazon.com"],
  ])("takes the count from its own row in a pasted cart: %s", (_, text) => {
    expect(linesOf(text)).toEqual(["20 BR20-W"]);
    expect(checksOf(text)).toEqual([[]]);
  });

  it.each([
    ["in brackets behind the goods", "3 boxes of BR20-W (10 per box)", "30 BR20-W"],
    ["behind a slash", "3 boxes BR20-W, 10/box", "30 BR20-W"],
    ["the size first", "BR20-W 10 per box, need 3 boxes", "30 BR20-W"],
    ["behind a comma", "2 cases of WD40, 12 per case", "24 490057"],
    ["in the middle", "WD-40 12/case 2 cases", "24 490057"],
    ["in brackets behind the case", "1 case (12) of WD40", "12 490057"],
    ["right behind the count", "AA batteries, 4 24-packs", "4 EN91"],
    ["in front of the goods", "4 24 packs of AA batteries", "4 EN91"],
  ])("is not asked again when they said how many are in one: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([[]]);
  });

  it("is one pack when nothing else is said", () => {
    expect(linesOf("Square D QO120 (6-Pack)")).toEqual(["6 QO120"]);
    expect(linesOf("Square D QO120 (6-Pack)\nSquare D QO230 (4-Pack)")).toEqual(["6 QO120", "4 QO230"]);
  });

  it("is asked about when the count may be packs or pieces", () => {
    expect(checksOf("BR20-W (10-pack) qty: 20")).toEqual([["qty-unclear"]]);
    expect(linesOf("BR20-W 10 per box, need 30")).toEqual(["30 BR20-W"]);
    expect(checksOf("BR20-W 10 per box, need 30")).toEqual([[]]);
  });

  it.each([
    ["our own box", "30-076 box of 100 qty 3", "3 30-076"],
    ["our own box, with a slash", "30-076 wire nuts 100/box, 3", "3 30-076"],
    ["no pack at all", "BR20-W white qty 2", "2 BR20-W"],
    ["boxes counted", "3 boxes 30-076", "3 30-076"],
  ])("stays the count when we sell it that way: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([[]]);
  });
});

describe("a count written into the number", () => {
  it.each([
    ["behind another count", "2 12A48", "2 A48"],
    ["alone", "12A48", "12 A48"],
  ])("finds the belt and asks: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)[0]).toContain("qty-unclear");
  });

  it.each([
    ["with a space", "12 A48", "12 A48"],
    ["amps and volts", "3 HOM120 20A 120V", "3 HOM120"],
    ["a number of theirs", "2 3VX500", "2 3VX500"],
  ])("does not split what is one: %s", (_, text, line) => {
    expect(linesOf(text)[0]).toBe(line);
  });
});

describe("a second thought behind three dots", () => {
  it.each([
    ["a roll instead", "30 tstat wire 18/5 ... just send a roll", "30 TSTAT-18-5-250", "They wrote 1 as well. Is 30 the count?"],
    ["two dots", "30 tstat wire 18/5 .. just send a roll", "30 TSTAT-18-5-250", "They wrote 1 as well. Is 30 the count?"],
    ["no space in front", "30 tstat wire 18/5... just send a roll", "30 TSTAT-18-5-250", "They wrote 1 as well. Is 30 the count?"],
    ["another number", "12 QO120 ... i think we need 10", "12 QO120", "They wrote 10 as well. Is 12 the count?"],
  ])("is not passed over: %s", (_, text, line, says) => {
    expect(linesOf(text)).toEqual([line]);
    expect(saysOf(text)).toContain(says);
  });

  it.each([
    ["dots that lead to the count", "QO120 ... 4", ["4 QO120"]],
    ["a whole row of dots", "QO120 ........ 4 ea", ["4 QO120"]],
    ["the count comes with a verb", "QO120 ... need 4", ["4 QO120"]],
    ["they want it soon", "4 QO120 ... need em by friday", ["4 QO120"]],
    ["they want it at all", "4 QO120 ... please send today", ["4 QO120"]],
    ["the next thing", "4 QO120 ... and 2 QO230", ["4 QO120", "2 QO230"]],
    ["more about the same thing", "12 contactor ... 2 pole 40 amp 24v", ["12 C240A"]],
  ])("leaves a plain one alone: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text).flat()).toEqual([]);
  });
});

describe("what they got before and what they want now", () => {
  it.each([
    ["this time", "Last time we got 50 QO120, this time 12", "12 QO120"],
    ["now", "last month we ordered 50 QO120, now 12", "12 QO120"],
    ["without a comma", "We usually get 50 QO120 but this time 12 will do", "12 QO120"],
    ["with a verb", "Last time we got 50 QO120, this time we need 12", "12 QO120"],
    ["with a period", "Last time we got 50 QO120. This time 12", "12 QO120"],
  ])("takes the count of now, and says so: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
  });

  it.each([
    ["two things", "4 QO120 now, 2 QO230 next week", ["4 QO120", "2 QO230"]],
    ["a second thing now", "need 4 QO120, now 2 QO230 as well", ["4 QO120", "2 QO230"]],
    ["now is only when", "need 12 QO120 now", ["12 QO120"]],
    ["how old it is", "4 QO120 for a panel that is now 12 years old", ["4 QO120"]],
    ["they want more of it", "this time we need 6 QO120", ["6 QO120"]],
  ])("reads a plain one as before: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text).flat()).toEqual([]);
  });
});
