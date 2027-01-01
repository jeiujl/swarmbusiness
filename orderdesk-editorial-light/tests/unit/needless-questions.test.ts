import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

/** The lines, each with the codes of what a person is asked about it: "2 30-073", "1 C240A ?low-confidence". */
const asked = (text: string): string[] =>
  linesOf(text).map((line, i) => [line, ...checksOf(text)[i].map((code) => `?${code}`)].join(" "));
const notesOf = (text: string): string[] => read(text).lines.flatMap(({ issues }) => issues.filter(({ severity }) => severity === "info").map(({ message }) => message));

describe("a complete catalog number", () => {
  it.each([
    ["what the row says it comes in", "2 30-073 ORANGE WIRE NUTS BOX 9.80", ["2 30-073"]],
    ["the words of a report around it", "Our PO 4500098812 covers 100 ea RAC-192, 100 ea RAC-752.", ["100 192", "100 752"]],
    ["what it is made for", "motor starter overloads LRD32 (3)", ["3 LRD32"]],
    ["how it goes on", "4 HOM120 1P 20A BREAKER PLUG-ON", ["4 HOM120"]],
    ["the price columns behind it", "6 HOM230 2P 30A BREAKER PLUG-ON 12.10 72.60", ["6 HOM230"]],
    ["a word of praise", "12 QO120 the good ones", ["12 QO120"]],
    ["the maker and its line", "3 Square D QO QO230 circuit breaker module", ["3 QO230"]],
  ])("is sure beside %s", (_, text, lines) => {
    expect(asked(text)).toEqual(lines);
  });

  it.each([
    ["other poles", "2 HOM120 2 pole"],
    ["other amps", "4 QO120 30 amp"],
    ["arc fault", "6 HOM120 arc fault"],
    ["another maker", "3 Eaton QO120"],
  ])("is asked about when a word says otherwise: %s", (_, text) => {
    expect(checksOf(text)[0]).not.toEqual([]);
  });

  it("is asked about when they want something for it", () => {
    for (const text of ["2 coils for a C240A", "1 cover for QO142M200PC"]) expect(checksOf(text)[0], text).not.toEqual([]);
  });
});

describe("words that fit one item and no other", () => {
  it.each([
    ["poles, amps and coil", "(1) 2 pole 40 amp contactor, 24V coil", ["1 C240A"]],
    ["the short way", "3 contactors 2p 30a 24v", ["3 C230A"]],
    ["two describing words", "(6) single pole decora", ["6 5601-2W"]],
    ["a size with all its sides", "3 cases 12x24x2", ["3 PL8-12242"]],
    ["wire by the roll", "1 roll 6 green", ["1 THHN-6-STR-GRN-500"]],
    ["wire by the foot", "50 ft 3/0", ["50 THHN-3/0-STR-BLK"]],
    ["a box of screws", "1 box of tapcons 1/4 x 1 3/4 and 1 box 3/16 x 1 1/4", ["1 HWH-14-134", "1 HWH-316-114"]],
    ["the code printed on it", "5 boxes 76B", ["5 30-076"]],
    ["fuses that are exactly it", "6 60 amp RK5 250 volt fuses", ["6 FRN-R-60"]],
    ["the family at the end", "2 30 amp double pole for a homeline panel", ["2 HOM230"]],
    ["a cable by its other name", "65 ft SER cable 4/0-4/0-4/0-2/0 aluminum", ["65 SER-4/0-4/0-4/0-2/0-AL"]],
    ["what it sits in", "1 ea NEMA size 1 starter 120v coil in enclosure", ["1 8536SCG3V02S"]],
    ["a box of them", "box of 3/8 x 3 wedge anchors (2 boxes)", ["2 WS-3830"]],
  ])("are that item: %s", (_, text, lines) => {
    expect(asked(text)).toEqual(lines);
  });

  it.each([
    ["the family", "10 breakers 20 amp single pole"],
    ["the voltage of a fuse", "6 60 amp RK5 fuses"],
    ["what is in it", "4 filters 20x20x1"],
    ["sealed or shielded", "2 6205 bearings"],
    ["one figure", "4 30s"],
  ])("are not when something they did not say decides: %s", (_, text) => {
    expect(checksOf(text)[0]).not.toEqual([]);
  });
});

describe("what we choose when they do not say", () => {
  it.each([
    ["the maker of a drier", "2 liquid line driers 3/8 sweat 8 cu in", "2 C-083-S", /Sporlan.*Emerson|Emerson.*Sporlan/],
    ["the shape of a capacitor", "2 45/5 440v caps", "2 TRCFD455", /oval/],
    ["the higher voltage", "2 45/5 round cap", "2 TRCFD455", /370/],
    ["the straps with one hole", "1 box 3/4 emt straps", "1 STR1H-075", /./],
    ["the usual thermocouple", '6 thermocouples 36"', "6 Q340A1090", /Robertshaw|snap/i],
  ])("is said on the line and not asked: %s", (_, text, line, words) => {
    expect(asked(text)).toEqual([line]);
    expect(notesOf(text).join(" ")).toMatch(words);
  });

  it("goes by what they say", () => {
    expect(asked("2 45/5 440v oval cap")).toEqual(["2 TOCFD455"]);
    expect(asked("2 Emerson liquid line driers 3/8 sweat 8 cu in")).toEqual(["2 EK-083S"]);
    expect(notesOf("2 Emerson liquid line driers 3/8 sweat 8 cu in")).toEqual([]);
  });

  it("asks for what does matter, and not for the maker", () => {
    const [{ issues }] = read("2 3/8 driers").lines;
    expect(issues.filter(({ severity }) => severity !== "info").map(({ message }) => message)).toEqual(["Three items fit. They differ by size: 8 CU IN or 16 CU IN."]);
  });
});

describe("a count in other words", () => {
  it.each([
    ["the size of the only jug we have", "25 lb 448a", "1 R448A-25"],
    ["two jugs' worth", "50 lbs 448a", "2 R448A-25"],
    ["one in front of a fraction", "one half inch emt connector", "1 2122"],
    ["the length that it comes in", "50' 3/8 x 7/8 lineset", "1 LS-38-78-50"],
    ["the jug they ask for right after", "got any r22 left? need a 30 lb jug", "1 R22-30"],
    ["units of what they just named", "Replace smoke alarms, 6 units, 120V w/ battery backup", "6 9120B"],
    ["the first figure in brackets", "GFCI receptacles (4, 20 amp, white)", "4 GFNT2-W"],
    ["a word that belongs to what stands before it", "do you have exit signs w battery backup? need 3", "3 LQM S W 3 R 120/277 EL N M6"],
    ["a label with a number in front", "Order 1: 5 boxes 74B", "5 30-074"],
    ["a new one of what broke", "My contactor is burnt up. It's a 2 pole 30 amp 24v. Can you get me a new one today?", "1 C230A"],
    ["one like the one that is shot", "The QO120 in the kitchen is shot. Send me a new one.", "1 QO120"],
    ["a fifty footer", "2 3/8 x 3/4 linesets (50 footer)", "2 LS-38-34-50"],
  ])("is taken: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text)).toEqual([[]]);
  });

  it("is worked out for each of several, and shown", () => {
    const text = "14 units at the complex, each one needs a 35/5 cap 440";
    expect(linesOf(text)).toEqual(["14 TRCFD355"]);
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
  });

  it.each([
    ["not a whole jug", "20 lb 448a"],
    ["a longer run than one set", "100 ft 3/8 x 7/8 lineset"],
    ["a shorter one", "30 ft 3/8 x 7/8 lineset"],
    ["ratings in brackets", "Contactors (2 pole, 40 amp, 24V)"],
    ["units on a roof", "4 QO120, 6 units on the roof"],
    ["a bare number behind a part", "QO120 120"],
    ["goods named bare", "ranco etc temp control"],
    ["two of what they usually get", "My QO120 tripped. Need 2 of the usual."],
  ])("is asked about: %s", (_, text) => {
    expect(checksOf(text)[0]).toContain("qty-unclear");
  });
});

describe("the same goods twice", () => {
  it.each([
    ["a note in brackets", "QO120 - 100\nQO120 - 50 (second building)"],
    ["two vans", "Van 1:\n4 QO120\nVan 2:\n6 QO120"],
    ["two jobs on their rows", "Job 14: 4 QO120\nJob 15: 6 QO120"],
  ])("are two lines without a question when they say what for: %s", (_, text) => {
    expect(linesOf(text)).toHaveLength(2);
    expect(checksOf(text)).toEqual([[], []]);
    expect(read(text).lines[1].issues.map(({ code }) => code)).toEqual(["duplicate"]);
  });

  it("asks once which PO it is when there are two, and not about the goods", () => {
    const { lines } = read("PO 3301\n10 QO120\nPO 3302\n5 QO120");
    expect(lines.map(({ issues }) => issues.map(({ code, severity }) => `${code} ${severity}`))).toEqual([[], ["duplicate info", "other-order check"]]);
  });

  it.each([
    ["nothing said", "4 QO120\n2 QO230\n6 QO120"],
    ["both on one van", "Van 1:\n4 QO120\n6 QO120"],
    ["a number in brackets", "QO120 - 100\nQO120 (4)"],
  ])("are asked about: %s", (_, text) => {
    expect(checksOf(text).at(-1)).toContain("duplicate");
  });
});

describe("a count they change themselves", () => {
  it.each([
    ["right behind it", "1 QO330 - yes make it 2", "2 QO330"],
    ["in the next sentence", "4 QO120 for the shop. Actually make it 6", "6 QO120"],
    ["by its number", "4 QO120\n2 QO230\nActually make the QO120 x3", "3 QO120"],
  ])("is taken and said: %s", (_, text, line) => {
    expect(linesOf(text)[0]).toBe(line);
    expect(checksOf(text)[0]).toEqual([]);
    expect(notesOf(text).join(" ")).toContain("Changed from");
  });

  it.each(["Total should be under $200", "Total should be under 200", "The whole order should be less than 500", "Invoice should be 200 or less"])("is not set by what it may cost: %s", (money) => {
    expect(linesOf(`4 QO120\n${money}`)).toEqual(["4 QO120"]);
  });
});
