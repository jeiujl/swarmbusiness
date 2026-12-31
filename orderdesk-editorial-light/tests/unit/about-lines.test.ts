import { describe, expect, it } from "vitest";
import { DEMO_BOOK } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import { linesOf } from "./engine-lines";

/** What people write back about lines that stand on the list already. */

const LIST = "4 QO120\n2 QO230\n6 HOM250\n3 BR120";
const read = (text: string) => runEngine({ text, receivedAt: "2027-01-12T16:30:00.000Z" }, DEMO_BOOK);

/**
 * One word for each line: x for one they took back, or its count. Then a ? where
 * a person has to look, $ and the price they want, and ! where nothing else will do.
 */
const after = (said: string, list = LIST) =>
  read(`${list}\n\n${said}`)
    .lines.map(({ qty, leftOff, issues, requestedPrice, noSubs }) => {
      const asks = issues.some(({ code, severity }) => code === "qty-unclear" && severity !== "info");
      return leftOff ? "x" : `${qty}${asks ? "?" : ""}${requestedPrice ? `$${requestedPrice}` : ""}${noSubs ? "!" : ""}`;
    })
    .join(" ");

describe("lines called by their place", () => {
  it.each([
    ["cancel line 2", "4 x 6 3"],
    ["Pls cancel items 2 & 4 and send the rest", "4 x 6 x"],
    ["cancel lines 2-4", "4 x x x"],
    ["we don't need the last one", "4 2 6 x"],
    ["#2 and #4 can come off", "4 x 6 x"],
    ["the third line is not needed", "4 2 x 3"],
    ["Dave says we don't need line 3 anymore, he found some", "4 2 x 3"],
    ["line 1: ok\nline 2: cancel\nline 3: 10 each\nline 4: ok", "4 x 10 3"],
    ["cancel line 2 (QO230)", "4 x 6 3"],
    ["item 2 - QO230 - cancel", "4 x 6 3"],
  ])("go when they say so: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    ["line 2 should be 10", "4 10 6 3"],
    ["change lines 2 and 3 to 10", "4 10 10 3"],
    ["make the second one 10", "4 10 6 3"],
    ["10 each of lines 2 and 3", "4 10 10 3"],
    ["line 3 needs 2 more", "4 2 8 3"],
    ["double line 2 please", "4 4 6 3"],
    ["line 1 10, line 2 20, line 3 5", "10 20 5 3"],
    ["change line 2 to 0", "4 x 6 3"],
    ["Line 2 should be 10, and can you do $14.50 on line 3?", "4 10 6$14.5 3"],
    ["make line 2 10, and can you hold line 3 at 14.50?", "4 10 6$14.5 3"],
    ["line 2 is 10 not 2, what is the price on line 3?", "4 10 6 3"],
    ["line 2 should be 10, do you have line 3 in stock?", "4 10 6 3"],
  ])("get the count they name: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    ["go ahead with lines 1 and 3", "4 x 6 x"],
    ["go ahead with line 1, change line 2 to 10", "4 10 x x"],
    ["keep line 1, drop the others", "4 x x x"],
    ["approved, minus item 4", "4 2 6 x"],
    ["we have everything except lines 2 and 3", "x 2 6 x"],
    ["also send line 3", "4 2 6 3"],
    ["go ahead with lines 1 and 3, and line 3 should be 10", "4 x 10 x"],
    ["cancel lines 1 and 2, line 4 should be 10", "x x 6 10"],
    ["cancel line 1 and line 2 should be 10", "x 10 6 3"],
    ["go ahead with line 1 and line 3, line 2 is not needed", "4 x 6 x"],
    ["go ahead with line 1, line 2 and line 3 are not needed", "4 x x x"],
    ["lines 1 and 2 are fine, line 3 and line 4 are not needed", "4 2 x x"],
    ["cancel line 1 and line 3", "x 2 x 3"],
  ])("are all they want, or all but: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    ["can you do $38.50 on line 2?", "4 2$38.5 6 3"],
    ["line 2 at 38.50 and line 3 at 12.00", "4 2$38.5 6$12 3"],
    ["no substitutes on line 3", "4 2 6! 3"],
    ["lines 2 and 3 exact match only", "4 2! 6! 3"],
  ])("get the price or the promise they ask for: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    ["cancel 2 of line 3", "4 2 4? 3"],
    ["half of line 3 is not needed", "4 2 6? 3"],
    ["lines 2 and 3 should be 10 and 20", "4 2? 6? 3"],
    ["make line 2 a QO240", "4 2? 6 3"],
    ["cancel line 3 (QO230)", "4 2? 6 3"],
    ["is line 3 needed?", "4 2 6? 3"],
    ["double check line 2", "4 2? 6 3"],
    ["line 2 should be 10, right?", "4 2? 6 3"],
    ["line 2 should be 10, is that right?", "4 2? 6 3"],
    ["line 2 is not needed, do you think?", "4 2? 6 3"],
  ])("are looked at by a person when it is not plain: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    "don't skip line 3",
    "please do not cancel lines 2 and 3",
    "line 3 is fine",
    "leave line 3 as is",
    "line 4 is for the Miller job",
    "need line 2 by friday",
    "line 3 needs a cert",
    "ship lines 1 and 2 to the shop",
    "call me on line 2",
    "the last one you sent was wrong",
  ])("stay as they are: %s", (said) => expect(after(said)).toBe("4 2 6 3"));

  it("are counted by the numbers the customer gave them", () => {
    expect(linesOf("1) 4 QO120\n2) 2 QO230\n4) 6 HOM250\n\nline 4 should be 10")).toEqual(["4 QO120", "2 QO230", "10 HOM250"]);
    expect(after("cancel line 20", "10 4 QO120\n20 2 QO230\n30 6 HOM250")).toBe("4 x 6");
    expect(after("line 3 is not needed", "Breakers:\n4 QO120\n2 QO230\nMore breakers:\n1 QO130")).toBe("4 2 x");
  });

  it("are counted on the list they answer when they have none of their own", () => {
    const said = "go ahead with lines 1 and 3 only";
    const { lines } = read(`${said}\n\nOn Tue, Jan 5, 2027 at 9:14 AM Jim Dorsey wrote:\n> 4 QO120\n> 2 QO230\n> 6 HOM250`);
    expect(lines.map(({ qty, leftOff }) => (leftOff ? "x" : qty))).toEqual([4, "x", 6]);
    expect(lines[1].leftOff?.text).toBe(said);
  });
});

describe("two things in one sentence that cannot be told apart", () => {
  it("are asked about, and what is sure is struck", () => {
    expect(after("go ahead with line 1, line 2, and line 3 are not needed")).toBe("4? x x 3");
  });
});

describe("a list that numbers its own rows", () => {
  it.each([
    ["Item 1: 4 QO120\nItem 2: 2 QO230\nItem 3: 6 HOM250", ["4 QO120", "2 QO230", "6 HOM250"]],
    ["Line 1 - QO120 - 4 ea\nLine 2 - QO230 - 2 ea", ["4 QO120", "2 QO230"]],
    ["Item 2 - QO230 - 2 ea", ["2 QO230"]],
    ["Item 1: HU361RB, 2 ea\nItem 2: H361, 1 ea\nItem 3: D221NRB, 1 ea", ["2 HU361RB", "1 H361", "1 D221NRB"]],
    ["#1 4 QO120\n#2 2 QO230\n#3 6 HOM250", ["4 QO120", "2 QO230", "6 HOM250"]],
    ["10 4 QO120\n20 2 QO230\n30 6 HOM250", ["4 QO120", "2 QO230", "6 HOM250"]],
    ["#8 x 1/2 tek screws, 500 pcs\n#10 x 3/4 teks, 1000", ["5 SDS-8-12", "10 SDS-10-34"]],
  ])("says nothing about other lines: %j", (text, lines) => expect(linesOf(text)).toEqual(lines));
});

describe("goods named in front of the verb", () => {
  it.each([
    ["the QO230 is not needed", "4 x 6 3"],
    ["the QO230 can come off, and line 4 as well", "4 x 6 x"],
    ["go ahead except for the 230s", "4 x 6 3"],
    ["we only need the QO120", "4 x x x"],
    ["the 2 QO230 are not needed", "4 x 6 3"],
    ["one of the QO230s is not needed", "4 1? 6 3"],
  ])("go when they say so: %s", (said, want) => expect(after(said)).toBe(want));

  it.each([
    "the QO230 is not needed until friday",
    "delivery is not needed",
    "the breakers can go out today",
    "we don't need the QO230 delivered",
    "take the 230s off the truck first",
    "the 230s can be dropped at the shop",
    "the QO230 is off",
    "a lift gate is not needed",
    "the old panel can go in the dumpster",
  ])("stay as they are: %s", (said) => expect(after(said)).toBe("4 2 6 3"));

  it("leaves a thermostat on that somebody wants without the extra wire", () => {
    const [line] = read("2 T6 thermostats, c wire not needed").lines;
    expect([line.qty, line.leftOff]).toEqual([2, undefined]);
  });
});

describe("a long text of such sentences", () => {
  const SIZE = 60_000;
  const LONGEST_MS = 4000;

  it.each(["cancel line 2, ", "line 2 should be 10\n", "no subs on line 2, ", "line 1,2,3,", "2 QO120 not needed\n", "except the 230s, "])(
    "is read as fast as any other: %j",
    (bit) => {
      const start = performance.now();
      read(bit.repeat(SIZE / bit.length));
      expect(performance.now() - start).toBeLessThan(LONGEST_MS);
    },
    LONGEST_MS * 10,
  );
});
