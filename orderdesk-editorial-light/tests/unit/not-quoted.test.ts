import { describe, expect, it } from "vitest";
import { wholeWords } from "@/lib/not-quoted";
import { buildQuote } from "@/lib/order";
import type { LineDecision } from "@/lib/types";
import { makeOrder, NOW, type LineSpec } from "./make-orders";

/** "Not on this quote" is read by the customer: goods they asked for and get nowhere on it, in their own whole words. */

function told(lines: LineSpec[], decisions: Record<string, LineDecision> = {}, text?: string) {
  const { result, work, ctx, doc } = makeOrder("RFQ-1", { lines, text, work: { decisions } });
  const quote = buildQuote(result, work.decisions, ctx, { id: "Q-1", revision: 1, doc, approvedAt: NOW, by: "Renee", seconds: 1, touches: 1 });
  return quote.notQuoted;
}
const words = (...of: Parameters<typeof told>) => told(...of).map(({ text }) => text);

const SURE: LineSpec = { mpn: "PLAIN1", qty: 4 };
const nothing = (text: string, qty?: number): LineSpec => ({ mpn: null, text, qty });

describe("what is no goods", () => {
  it("is not told to them as something we do not stock", () => {
    for (const text of [
      "6 units at a time, first release",
      "one of us will drive over to Rockford",
      "2 deliveries, one per floor",
      "1 drop only",
      "one of my guys can pick it up at noon",
      "ship complete",
    ]) {
      expect(words([SURE, nothing(text)]), text).toEqual([]);
    }
  });

  it("is still told when goods only sound like it", () => {
    for (const text of ["2 rolls shipping tape", "1 pickup tube 3/8", "3 drop cords 25 ft", "2 dock bumpers", "1 delivery valve", "4 truck strobes", "1 release valve 2 in"]) {
      expect(words([SURE, nothing(text)]), text).toEqual([text]);
    }
  });

  it("never hides a file that nobody could read, whatever its name is", () => {
    const file: LineSpec = { mpn: null, text: "ship to list, 2 drops.xls", issues: [{ code: "no-match", severity: "stop", message: "We could not read ship to list, 2 drops.xls, the old Excel format. The order may be in it." }] };
    expect(told([SURE, file])).toEqual([{ text: "ship to list, 2 drops.xls", reason: "Could not be read" }]);
  });
});

describe("what is on the quote", () => {
  it("is not also told to be missing when a second line was read from it", () => {
    const cap: LineSpec = { mpn: "PLAIN1", qty: 1, text: "a cap" };
    const again: LineSpec = { mpn: "PLAIN1", text: "35/5 440 round" };
    expect(words([cap, again], { L2: { removed: true } })).toEqual([]);
  });

  it("is not told when they wrote the same row twice, in the message and in the file", () => {
    expect(words([SURE, { ...SURE, text: "PLAIN1  qty 4" }], { L2: { removed: true } })).toEqual([]);
  });

  it("is not told when its count went onto the other line", () => {
    const more: LineSpec = { mpn: "PLAIN1", qty: 7, text: "7 more PLAIN1" };
    expect(words([SURE, more], { L1: { qty: 11 }, L2: { removed: true } })).toEqual([]);
    expect(words([SURE, more], { L2: { removed: true } }), "seven are missing").toEqual(["7 more PLAIN1"]);
  });

  it("is not told as taken off when they asked for another count of it after that", () => {
    const scratched: LineSpec = { mpn: "PLAIN1", qty: 9, leftOff: { start: 0, end: 7, text: "scratch the 9", how: "taken-back" } };
    expect(words([scratched, { ...SURE, text: "make that 4 PLAIN1" }], { L1: { removed: true } })).toEqual([]);
  });
});

describe("the list itself", () => {
  it("names nothing twice", () => {
    expect(words([SURE, nothing("2 wall clocks", 2), nothing("wall clocks, qty 2", 2)])).toEqual(["2 wall clocks"]);
    expect(words([SURE, nothing("2 wall clocks", 2), nothing("5 wall clocks", 5)]), "they asked for both").toEqual(["2 wall clocks", "5 wall clocks"]);
  });

  it("says the same of the same goods in another color", () => {
    const red = nothing("100 ft #14 MTW red", 100);
    const blue: LineSpec = { mpn: "PLAIN2", text: "100 ft #14 MTW blue", qty: 100, band: "low" };
    const reasons = (of: LineSpec) => told([SURE, red, of], { L3: { removed: true } }).map(({ reason }) => reason);
    expect(reasons(blue)).toEqual(["Not in our catalog, sourcing", "Not in our catalog, sourcing"]);
    // We do carry this one, and left it off for a reason of our own.
    expect(reasons({ ...blue, band: "high" })).toEqual(["Not in our catalog, sourcing", "Left off at approval"]);
  });
});

describe("their words", () => {
  const cut = (text: string, part: string) => wholeWords(text, { start: text.indexOf(part), end: text.indexOf(part) + part.length, text: part });

  it("are not cut in the middle", () => {
    expect(cut("10 tees\n1 lb solder lead free\n1 flux", "1 lb solder lead")).toBe("1 lb solder lead free");
    expect(cut("need 100 ft of 12-3 SO cord and 2 L5-20 plugs", "100 ft of 12-3")).toBe("100 ft of 12-3 SO cord");
    expect(cut("- three B68 belts (matched)\n- grease", "three B68 belts (matched")).toBe("three B68 belts (matched)");
    expect(cut("2 jugs 404A (24#)\n1 flux", "2 jugs 404A (24")).toBe("2 jugs 404A (24#)");
    expect(cut("2 flowmeters", "2 flow")).toBe("2 flowmeters");
  });

  it("end where the thing ends", () => {
    for (const [text, part] of [
      ["a 50 gal gas water heater if you have one", "50 gal gas water heater"],
      ["need a cap for a trane, 35/5", "a cap"],
      ["2 sprockets today. The rest Thursday", "2 sprockets"],
      ["2 sprockets, 4 hubs", "2 sprockets"],
      ["2 sprockets 4 hubs", "2 sprockets"],
      ["2 sprockets Dustin picks up Friday", "2 sprockets"],
      ["2 sprockets good grief somebody ordered wrong ones", "2 sprockets"],
      ["2 sprockets HOM115 also", "2 sprockets"],
      ["2 sprockets\nfree delivery", "2 sprockets"],
    ]) {
      expect(cut(text, part), text).toBe(part);
    }
  });

  it("stand as they are where the text was put right since, and in ours", () => {
    expect(wholeWords("another text", { start: 2, end: 9, text: "2 wall clock" })).toBe("2 wall clock");
  });

  it("reach the quote whole", () => {
    expect(words([SURE, nothing("1 lb solder lead", 1)], {}, "4 PLAIN1\n1 lb solder lead free\n")).toEqual(["1 lb solder lead free"]);
  });
});
