import { describe, expect, it } from "vitest";
import { withoutMarks, isMarked } from "@/lib/engine/markup";
import { personIn } from "@/lib/intake/mail";
import { readText } from "@/lib/intake/pasted";
import { linesOf } from "./engine-lines";

const NOW = new Date("2027-01-12T10:30");

describe("text with the marks of a web page left in it", () => {
  const page = "<div>Hi,<br>please quote:</div><ul><li>12 QO120</li><li>4&nbsp;QO230</li></ul><p>Thanks &amp; regards</p>";

  it("is read as the page would show it", () => {
    const { text } = readText(page, NOW);
    expect(text).not.toMatch(/<|&nbsp;/);
    expect(linesOf(text)).toEqual(["12 QO120", "4 QO230"]);
  });

  it("is read by the engine as well, with every word left where it stands", () => {
    expect(isMarked(page)).toBe(true);
    expect(withoutMarks(page)).toHaveLength(page.length);
    expect(linesOf(page)).toEqual(["12 QO120", "4 QO230"]);
  });

  it("is told from a part of an ordinary sentence", () => {
    expect(isMarked("need wire < 600V & 4 QO120")).toBe(false);
  });
});

describe("the tables and lists of a web page", () => {
  const read = (html: string) => readText(html, NOW).text;

  it("keep a term and what it stands for on one row", () => {
    expect(read("<dl><dt>Your PO</dt><dd>4471</dd><dt>Job:</dt><dd>Harlem Road school</dd></dl><p>4 QO120</p>").split("\n").filter(Boolean)).toEqual(["Your PO: 4471", "Job: Harlem Road school", "4 QO120"]);
  });

  it("keep a row together, however much is said about the goods", () => {
    const goods = (words: string[], count: string, amount: string) => `<tr><td>${words.map((one) => `<div>${one}</div>`).join("")}</td><td>${count}</td><td>${amount}</td></tr>`;
    const text = read(
      `<table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${goods(["QO120 Square D", "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO", "In stock, Rockford.", "In place of Eaton BR120.", "Same trip curve."], "12 EA", "$102.84")}${goods(["QO230 Square D"], "4 EA", "$80.36")}</table>`,
    );
    expect(linesOf(text)).toEqual(["12 QO120", "4 QO230"]);
  });

  it("read a table that only sets the page as the text it holds", () => {
    const text = read("<table><tr><td><p>Hi Renee,</p><p>4 QO120</p><p>2 QO230</p><p>Thanks</p></td><td><p>Dorsey Mechanical</p></td></tr></table>");
    expect(linesOf(text)).toEqual(["4 QO120", "2 QO230"]);
  });
});

describe("who sent it", () => {
  it("is the address in the brackets, and not one in the name", () => {
    expect(personIn('"mike@dorseymech.example" <someone@elsewhere.example>')?.email).toBe("someone@elsewhere.example");
  });
});
