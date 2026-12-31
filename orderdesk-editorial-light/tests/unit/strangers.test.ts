import { describe, expect, it } from "vitest";
import { linesOf, read } from "./engine-lines";

/**
 * Goods we do not carry have to end up as lines of their own. Otherwise somebody
 * waits for a condenser that nobody here ever read about.
 */

/** What each line without an item quotes from the message. */
const strangers = (text: string) => read(text).lines.filter(({ match }) => !match).map(({ source }) => source.text);

describe("goods nobody here has heard of", () => {
  it.each([
    ["10 QO120\n3 ton goodman condenser\n2 rolls 14/2 romex", ["3 ton goodman condenser"]],
    ["need a goodman condenser and 10 QO120", ["a goodman condenser"]],
    ["Can you get me a 4 ton heat pump and 6 HOM120", ["a 4 ton heat pump"]],
    ["Need 10 QO120, an EMT bender and 2 rolls of 12/2 romex", ["an EMT bender"]],
    ["10 QO120, 5 lbs duct seal, 2 gal blue paint", ["5 lbs duct seal", "2 gal blue paint"]],
    ["2 Eaton BR230\n6 Watts LF009M3-QT 3/4 backflow", ["6 Watts LF009M3-QT 3/4 backflow"]],
    ["2 Eaton BR230\n6 watts regulators", ["6 watts regulators"]],
    ["Hey Renee,\n10 QO120 and 2 rolls of 14/2 romex for the Wexler job.\n3 ton goodman condenser if you can get it.\nThanks", ["3 ton goodman condenser"]],
    ["Please send 40 QO120 and a pallet of ice melt.", ["a pallet of ice melt"]],
    ["Looking for a 100 gallon propane tank. Also 6 QO120.", ["a 100 gallon propane tank"]],
    ["- 4 shower curtains\n- 12 QO120\n- 1 roll tyvek", ["4 shower curtains", "1 roll tyvek"]],
    ["12 QO120\nplywood 4 sheets\n2x4 studs - 30", ["plywood 4 sheets", "2x4 studs - 30"]],
    ["6 QO120; 3 cases bottled water; 2 boxes donuts", ["3 cases bottled water", "2 boxes donuts"]],
    ["1 generac 22kw generator\n10 QO120", ["1 generac 22kw generator"]],
    ["need 10 QO120, 3 ton goodman condenser, 2 rolls 14/2 romex and 4 bags of mortar", ["3 ton goodman condenser", "4 bags of mortar"]],
    ["- 6 HOM120\n- 2 gallons of blue paint\n- 1 box of nitrile gloves\n- 12 tubes caulk", ["2 gallons of blue paint", "12 tubes caulk"]],
    ["need a ladder", ["a ladder"]],
    ["3 ton goodman condenser if you can get it", ["3 ton goodman condenser"]],
    ["7500 watt portable generator", ["7500 watt portable generator"]],
  ])("%j", (text, expected) => {
    expect(strangers(text)).toEqual(expected);
  });
});

describe("what stands beside them", () => {
  it("keeps its own count and its own item", () => {
    expect(linesOf("10 QO120\n3 ton goodman condenser\n2 rolls 14/2 romex")).toEqual(["10 QO120", "1 ?", "2 NMB-14-2-250"]);
    expect(linesOf("need a goodman condenser and 10 QO120")).toEqual(["1 ?", "10 QO120"]);
    expect(linesOf("a ladder and 10 QO120")).toEqual(["1 ?", "10 QO120"]);
    expect(linesOf("need 10 QO120, 3 ton goodman condenser, 2 rolls 14/2 romex and 4 bags of mortar")).toEqual(["10 QO120", "1 ?", "2 NMB-14-2-250", "4 ?"]);
  });

  it("still takes the words that belong to it", () => {
    expect(linesOf("1 contactor, 2 pole, 30 amp, 24v coil")).toHaveLength(1);
    expect(linesOf("10 QO120\n20 amp single pole\n6 QO130")).toEqual(["10 QO120", "6 QO130"]);
    expect(linesOf("45/5 round caps, 8 of them")).toHaveLength(1);
  });
});

describe("talk with a figure in it", () => {
  it.each([
    "10 QO120\n2 drops on this one",
    "10 QO120 for the 3 story building on Grove",
    "3 guys will be there at 7. 10 QO120",
    "We have 2 crews on site. Need 10 QO120",
    "need a quote on 10 QO120",
    "need a hand with this one: 10 QO120",
    "Need a callback today. 10 QO120",
    "10 QO120. Building has 3 phase service.",
    "10 QO120\nJob 4471 at 2118 Oak Grove",
    "10 QO120 and can you give me a lead time",
    "10 QO120. My boss needs a PO number on the packing slip.",
    "10 QO120. Give me a break on the price if you can.",
    "10 QO120. I need a better price than last time",
    "10 QO120. We need a truck with a lift gate.",
    "10 QO120. Send me a confirmation.",
    "Give Tommy a shout when it's ready. 10 QO120",
    "10 QO120. I need an answer by 2.",
    "Could I get a 10% discount? 10 QO120",
    "10 QO120. It is 3 weeks since the last one came in.",
    "10 QO120\n30 day terms like always",
  ])("%j", (text) => {
    expect(linesOf(text)).toEqual(["10 QO120"]);
  });
});
