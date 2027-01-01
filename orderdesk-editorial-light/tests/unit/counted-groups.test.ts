import { describe, expect, it } from "vitest";
import { checksOf, linesOf } from "./engine-lines";

describe("goods for each of several", () => {
  it.each([
    ["each gets", "5 units each gets 2 QO120 and 1 QO230", ["10 QO120", "5 QO230"]],
    ["each needs, the smaller count first", "8 units, each needs 1 QO230 and 4 QO120", ["8 QO230", "32 QO120"]],
    ["each needs, with the same number", "3 panels, each needs 1 QO230 and 4 QO120", ["3 QO230", "12 QO120"]],
    ["on each", "4 floors with 12 QO120 on each", ["48 QO120"]],
    ["each with", "6 rooftops, each with 2 A48 belts and 1 contactor 40a 3 pole 24v coil", ["12 A48", "6 C340A"]],
    ["every one of them", "12 apartments, every one of them gets 6 QO120 and 2 QO230", ["72 QO120", "24 QO230"]],
    ["the group at the end", "2 QO120 each for 5 units", ["10 QO120"]],
    ["the group behind it", "each unit gets 2 QO120, 6 units", ["12 QO120"]],
    ["in Spanish", "Hay 5 unidades, cada una lleva 2 QO120", ["10 QO120"]],
    ["a word for the goods, and no number", "4 units, each gets 2 contactors 40a 3 pole 24v coil", ["8 C340A"]],
    ["goods between the count and the each", "7 classrooms get 2 QO120 each", ["14 QO120"]],
    ["a list for each", "3 rooftops: 2 A48 and 1 B68 each", ["6 A48", "3 B68"]],
    ["both goods, with one each at the end", "10 rooms w/ 2 QO120 and 3 BR20-W each", ["20 QO120", "30 BR20-W"]],
    ["one group in another", "3 buildings, 4 floors each, 2 QO120 per floor", ["24 QO120"]],
    ["they need, with one each at the end", "14 units need 2 QO120 and 1 QO230 each", ["28 QO120", "14 QO230"]],
    ["they need one thing", "14 units need 2 QO120 each", ["28 QO120"]],
    ["they need, behind a comma", "6 apartments, they need 2 QO120 and 1 QO230 each", ["12 QO120", "6 QO230"]],
    ["one of each thing", "14 units, each needs a QO120 and a QO230", ["14 QO120", "14 QO230"]],
    ["one thing, and no word for one", "14 units each need a QO120", ["14 QO120"]],
    ["per unit, and how many units behind it", "4 QO120 and 2 QO230 per unit, 6 units", ["24 QO120", "12 QO230"]],
    ["that need", "we have 6 apartments that need 2 QO120 and 1 QO230 each", ["12 QO120", "6 QO230"]],
  ])("are worked out: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it.each([
    ["so ... total", "We have 10 units. 2 QO120 per unit, so 20 total.", ["20 QO120"]],
    ["all together", "10 units, 2 QO120 each, 20 all together", ["20 QO120"]],
    ["in all", "6 units with 4 QO120 each, 24 in all", ["24 QO120"]],
    ["the sum", "4 bldgs x 6 QO120 each = 24", ["24 QO120"]],
    ["total of", "6 units with 4 QO120 each, total of 24", ["24 QO120"]],
  ])("take the total they worked out: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)).toEqual([[]]);
  });

  it.each([
    ["so many of each", "14 units need QO120 and QO230, so 14 of each", ["14 QO120", "14 QO230"]],
    ["as many of each as there are units", "6 trucks need QO120, HOM120 and QO230, 6 of each", ["6 QO120", "6 HOM120", "6 QO230"]],
  ])("take their total for every one of the goods: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text).flat()).toEqual([]);
  });

  it.each([
    ["a figure in front of the goods", "10 QO120 = 20", ["10 QO120"]],
    ["what a mail program left behind", "10 QO120=20\n4 QO230=20", ["10 QO120", "4 QO230"]],
  ])("ask when no sum leads up to it: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)).toEqual(lines.map(() => ["qty-unclear"]));
  });

  it.each([
    ["times", "2 x 10 QO120 = 20", "20 QO120"],
    ["plus", "10 + 10 QO120 = 20", "20 QO120"],
    ["per floor", "2 per floor, 4 floors = 8 QO120", "8 QO120"],
    ["nothing else", "QO120 = 20", "20 QO120"],
  ])("take what stands behind the sign when it can be the sum: %s", (_, text, line) => {
    expect(linesOf(text)).toEqual([line]);
    expect(checksOf(text).flat()).toEqual([]);
  });

  it("ask when their total is not what it comes to", () => {
    expect(linesOf("10 units, 2 QO120 each, 25 total")).toEqual(["25 QO120"]);
    expect(checksOf("10 units, 2 QO120 each, 25 total")).toEqual([["qty-unclear"]]);
  });

  it("give the total and the spares to everything in the sentence", () => {
    const text = "I got 14 units on this job, each one needs a contactor 30 amp 2 pole 24v and a 45/5 cap 440, so 14 of each plus 2 spares of each";
    expect(linesOf(text).map((line) => line.split(" ")[0])).toEqual(["16", "16"]);
    expect(linesOf(text)[0]).toBe("16 C230A");
  });

  it.each([
    ["on top of so many of each", "14 units need QO120 and QO230, so 14 of each plus 2 spares of each", ["16 QO120", "16 QO230"]],
    ["some of each", "4 QO120 and 2 QO230 per unit, 6 units, plus 2 spares of each", ["26 QO120", "14 QO230"]],
    ["one of each", "8 units, need 4 QO120 for each one and 1 spare of each", ["33 QO120"]],
    ["a whole set", "8 units, each unit gets 4 QO120. Plus one spare set.", ["36 QO120"]],
  ])("come with spares: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it.each([
    ["units nobody multiplies by", "There are 8 units at the job. Need 4 QO120", ["4 QO120"]],
    ["which unit it is", "20 units total on site. 1 QO230 for unit 4", ["1 QO230"]],
    ["what all of them get together", "Send 6 QO120 for the 6 units", ["6 QO120"]],
    ["each as a unit", "2 QO120 ea, 5 ea HOM120", ["2 QO120", "5 HOM120"]],
    ["each of several items", "3 each of QO120 and QO230", ["3 QO120", "3 QO230"]],
    ["a pack", "10 boxes 30-076, 100 each", ["10 30-076"]],
    ["a count that says units itself", "5 units QO120", ["5 QO120"]],
    ["why they ask", "Rtu is down need 2 hom230", ["2 HOM230"]],
    ["how many are down", "2 units are down, need 4 QO120", ["4 QO120"]],
    ["how many there are, and what they need", "8 units at the job, need 4 QO120 and 2 QO230", ["4 QO120", "2 QO230"]],
  ])("are left alone: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});
