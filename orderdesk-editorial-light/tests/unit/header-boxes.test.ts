import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { pagesText, type Glyphs } from "@/lib/intake/pdf-layout";

/** Purchase orders come as printed forms: a row of labels, and what they are for in the row below. */

let n = 0;
const GOODS = "\n\nQTY   PART NO   DESCRIPTION\n4     QO120     BREAKER 1P 20A\n2     QO230     BREAKER 2P 30A";
const read = (head: string) => {
  const { header, lines } = runEngine({ text: head + GOODS, subject: `boxes ${n++}`, receivedAt: "2027-01-06T10:30:00" });
  return { po: header.po?.value ?? null, job: header.job?.value ?? null, needBy: header.needBy?.value ?? null, lines: lines.map(({ qty, match }) => `${qty} ${match?.skuId}`) };
};
const LINES = ["4 SQD-QO120", "2 SQD-QO230"];

describe("The labelled boxes at the head of a form", () => {
  it("say which PO, which job and when", () => {
    expect(
      read(`P.O. NUMBER   JOB                  REQUIRED   SHIP VIA
44712         Harlem Road school   01/14/27   Best way`),
    ).toEqual({ po: "44712", job: "Harlem Road school", needBy: "2027-01-14", lines: LINES });
  });

  it("keep their places when one of them is empty", () => {
    expect(
      read(`P.O. NUMBER   JOB                  DATE       REQUIRED BY   TERMS
44712                              01/05/27   01/14/27      Net 30`),
    ).toEqual({ po: "44712", job: null, needBy: "2027-01-14", lines: LINES });
    expect(read("P.O. NO.\tJOB NAME\tDATE NEEDED\tBUYER\n44712\t\t01/14/27\tPat")).toEqual({ po: "44712", job: null, needBy: "2027-01-14", lines: LINES });
  });

  it("do not take the day of the order for the day it is needed", () => {
    expect(
      read(`PO NO    ORDER DATE   TERMS    SHIP VIA
44712    01/05/27     Net 30   Our truck`),
    ).toEqual({ po: "44712", job: null, needBy: null, lines: LINES });
  });

  it("leave a table of goods alone", () => {
    expect(read("").lines).toEqual(LINES);
    expect(runEngine({ text: "ITEM   DATE NEEDED   QTY\nQO120   01/14/27      4\nQO230   01/14/27      2", subject: "goods", receivedAt: "2027-01-06T10:30:00" }).lines.map(({ qty }) => qty)).toEqual([4, 2]);
  });
});

/** A row of a page: each piece with its left edge, five points to a character. */
const row = (y: number, ...cells: [x: number, str: string][]): Glyphs[] => cells.map(([x, str]) => ({ str, x, y, width: str.length * 5, fontSize: 10 }));
/** Set flush right, as amounts are. */
const right = (edge: number, str: string): [number, string] => [edge - str.length * 5, str];

describe("A PDF with a table under its boxes", () => {
  const page = (count: string, amount: string) => [
    [
      ...row(700, [40, "PO NUMBER"], [170, "JOB"], [300, "REQUIRED"], [420, "SHIP VIA"]),
      ...row(686, [40, "44712"], [170, "Harlem Road school"], [300, "01/14/27"], [420, "Best way"]),
      ...row(656, [40, "PART"], [130, "DESCRIPTION"], right(400, "QTY"), right(460, "PRICE"), right(530, "AMOUNT")),
      ...row(642, [40, "QO120"], [130, "BREAKER 1P 20A"], right(400, "4"), right(460, "8.57"), right(530, "34.28")),
      ...row(628, [40, "QO230"], [130, "BREAKER 2P 30A"], right(400, count), right(460, "20.09"), right(530, amount)),
      ...row(614, [40, "BR240"], [130, "BREAKER 2P 40A"], right(400, "2"), right(460, "12.28"), right(530, "24.56")),
    ],
  ];

  it.each([
    ["2", "40.18", 2],
    ["1,250", "25,112.50", 1250],
  ])("keeps every line, with a count of %s", (count, amount, qty) => {
    const { header, lines } = runEngine({ text: pagesText(page(count, amount)), subject: `pdf ${count}`, receivedAt: "2027-01-06T10:30:00" });
    expect(lines.map((line) => `${line.qty} ${line.match?.skuId}`)).toEqual(["4 SQD-QO120", `${qty} SQD-QO230`, "2 ETN-BR240"]);
    expect([header.po?.value, header.job?.value, header.needBy?.value]).toEqual(["44712", "Harlem Road school", "2027-01-14"]);
  });
});
