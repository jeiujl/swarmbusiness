import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read } from "./engine-lines";

describe("how many they want", () => {
  it.each([
    ["behind a label", "Item: QO120\nQty: 12\n\nItem: QO230\nQty: 4", ["12 QO120", "4 QO230"]],
    ["on a row of its own", "QO120\nQty 2", ["2 QO120"]],
    ["in words", "a dozen QO120 and half a dozen QO230", ["12 QO120", "6 QO230"]],
    ["read back over the phone", "Queue oh one twenties, fifteen of them", ["15 QO120"]],
    ["taken back in brackets", "1 QO120 (sorry 2)", ["2 QO120"]],
    ["and not another number", "QO230, not 10, 12 of them", ["12 QO230"]],
    ["behind the item with an x", "QO120 x 12", ["12 QO120"]],
    ["with a letter l for a one", "l2 QO120", ["12 QO120"]],
    ["borrowed from the line above", "6 ea BR230, same count in the 40 amp, and half that in the 60 amp", ["6 BR230", "6 BR240", "3 BR260"]],
    ["in front of a belt number with a space in it", "2 B 75, 1 A 48", ["2 B75", "1 A48"]],
    ["and not the size of a filter", "24 filters, 20x20x1 merv 8", ["2 PL8-20201"]],
    ["when a need comes first and small talk after it", "I'm in the mechanical room and what I need is, let's see, two QO120s", ["2 QO120"]],
  ])("is found %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("is multiplied out when it is said per floor", () => {
    expect(linesOf("3 floors, each floor gets 12 QO120 and 2 QO230")).toEqual(["36 QO120", "6 QO230"]);
    expect(linesOf("3 panels, each of them needs 4 QO120")).toEqual(["12 QO120"]);
    expect(linesOf("4 QO120/floor, 3 floors. 6 A48 total")).toEqual(["12 QO120", "6 A48"]);
  });

  it("adds the spares they ask for on top", () => {
    expect(linesOf("4 QO120 plus 6 spares")).toEqual(["10 QO120"]);
    expect(checksOf("4 QO120 plus 6 spares")).toEqual([["qty-unclear"]]);
  });

  it("goes to the goods they just talked about", () => {
    expect(linesOf("We have 3 QO120 left, need 12 more, and 2 A48 belts")).toEqual(["12 QO120", "2 A48"]);
    expect(linesOf("We returned 3 QO120 last week. Need 12 HOM120.")).toEqual(["12 HOM120"]);
  });

  it.each([
    ["with numbered rows and no head", "10\tQO120\t4\n20\tQO230\t6"],
    ["with columns for what is on hand", "Item\tOn hand\tOrder\nQO120\t3\t4\nQO230\t5\t6"],
    ["set in columns with spaces", "Part  Min  Max  Order\nQO120  2  20  4\nQO230  5  40  6"],
  ])("is taken from the right column of a table %s", (_, text) => {
    expect(linesOf(text)).toEqual(["4 QO120", "6 QO230"]);
  });
});

describe("a count that is a guess", () => {
  it("is marked for a check when it is far more than we stock, and says so", () => {
    const [line] = read("5460 QO120").lines;
    expect(line.issues).toContainEqual(expect.objectContaining({ code: "qty-unclear", severity: "check", message: "5,460 is far more than we stock. Is the count right?" }));
  });

  it("leaves a normal big job alone", () => {
    expect(checksOf("200 QO120\n2500 ft 3/4 EMT")).toEqual([[], []]);
  });

  it("is marked when another number could be the count", () => {
    expect(checksOf("QO single pole 20")[0]).not.toEqual([]);
  });

  it.each([
    "QO120: 4 now, 6 next week",
    "QO120 - 4 for the shop / 6 for the van",
    "4 QO120 for Oak St and another 6 for Elm",
    "Quote 4 and 50 on the QO120",
    "Quote QO120 in 10, 50 and 100",
    "4 QO120. Need 2 of those at the shop.",
    "Need 4 QO120 and 6 more",
  ])("is marked when they give two: %s", (text) => {
    expect(checksOf(text)).toEqual([["qty-unclear"]]);
  });

  it("is not marked for the counts of two different items", () => {
    expect(checksOf("4 QO120 for unit 2 and 6 A48 for unit 3")).toEqual([[], []]);
  });
});
