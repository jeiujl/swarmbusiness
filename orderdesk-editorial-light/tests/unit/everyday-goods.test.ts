import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

/** Goods with names that anybody uses, which easily pass for talk. They make a line, or stand under "Also in the message". */

const GOODS = [
  "door bell", "time clock", "time switch", "wall clock", "key switch", "door closer", "door stop", "work light", "head lamp", "hand cleaner", "extension cord", "power strip", "garden hose", "hard hat",
  "first aid kit", "light bulb", "night light", "ceiling fan", "window unit", "space heater", "shop light", "flash light", "door sweep", "house wrap", "roof boot", "roof jack", "floor register",
  "wall plate", "blank plate", "end cap", "ground rod", "service head", "weather head", "meter socket", "mast kit", "cold weld", "super glue", "white board", "step ladder", "tool bag", "mop", "broom",
  "shovel", "rake", "hammer", "drill bit", "hole saw", "saw blade", "utility knife", "marker", "pen", "tape measure", "chalk line", "pull string", "fish tape", "voltage tester", "meter", "battery",
  "charger", "lock", "chain", "rope", "tarp", "tie wire", "hanger", "strap", "gasket", "filter", "belt", "motor", "fan", "cap", "board", "valve", "pipe", "wire", "cover", "plug", "switch",
];

/** What is neither on a line nor among the remarks. */
const lost = (form: (thing: string) => string): string[] =>
  GOODS.filter((thing) => {
    const { lines, remarks } = read(form(thing));
    return !lines.some(({ source }) => !/QO120/.test(source.text)) && !remarks.some(({ topic }) => topic === "goods");
  });

describe("goods with everyday names", () => {
  it.each<[string, (thing: string) => string]>([
    ["asked for in a sentence of its own", (thing) => `Need 4 QO120 for Friday. Also need a ${thing}.`],
    ["asked for on a row", (thing) => `4 QO120\nand a ${thing}`],
    ["with only an article", (thing) => `4 QO120\na ${thing}`],
    ["with a figure", (thing) => `4 QO120\n1 ${thing}`],
    ["with the count behind", (thing) => `4 QO120\n${thing} - 2`],
    ["with nothing else on the row", (thing) => `4 QO120\n${thing}`],
    ["alone", (thing) => `need a ${thing}`],
  ])("are never lost: %s", (_, form) => {
    expect(lost(form)).toEqual([]);
  });

  it("are counted by the figure in front of them", () => {
    // Neither one-hole straps nor one-time fuses.
    expect(linesOf("4 QO120\n1 hole saw")).toEqual(["4 QO120", "1 ?"]);
    expect(linesOf("2 time clocks 120v")).toEqual(["2 T101"]);
    expect(linesOf("10 one time fuses 60a")).toEqual(["10 NON-60"]);
  });

  it("may be what they come in", () => {
    for (const thing of ["bucket", "coil", "box"]) expect(read(`4 QO120\na ${thing}`).remarks.map(({ topic }) => topic), thing).toEqual(["goods"]);
  });
});

describe("the end of a sentence", () => {
  it.each([
    ["a day", "Need 4 QO120 for Friday. Also need a motor.", ["4 QO120", "1 ?"]],
    ["a day and a count", "Need 4 QO120 by Fri. 2 QO230.", ["4 QO120", "2 QO230"]],
    ["a question", "Can you get me 4 QO120 by Friday? And 2 QO230", ["4 QO120", "2 QO230"]],
  ])("counts when the header has read what stands before it: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});

describe("talk with an a or a figure in it", () => {
  const TALK = [
    "need a quote", "can I get a price", "need a hand with this one", "need a call back", "give me a holler", "need a delivery Friday", "for a big job", "need a better price", "need a receipt",
    "add a PO number", "a rush please", "need an answer today", "need a truck by 8", "a big thank you", "have a good one", "have a great weekend", "this is a remodel", "kitchen remodel", "need an account",
    "need a COI", "need a W9", "need a forklift to unload", "need a lead time", "need a rep to call me", "a lot of these", "one last thing", "one more thing", "I have another question",
    "I will send another guy over", "sending another truck Friday", "we have another job next week", "one way or another", "two days ago", "a week from Monday", "got a minute?", "thanks a million",
  ];

  it.each<[string, (talk: string) => string]>([
    ["on a row", (talk) => `4 QO120\n${talk}`],
    ["in a sentence", (talk) => `Need 4 QO120 for Friday. ${talk[0].toUpperCase()}${talk.slice(1)}.`],
  ])("makes no line and puts no count in doubt: %s", (_, form) => {
    const wrong = TALK.filter((talk) => linesOf(form(talk)).join() !== "4 QO120" || checksOf(form(talk))[0].length > 0);
    expect(wrong).toEqual([]);
  });
});
