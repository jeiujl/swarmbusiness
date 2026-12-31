import { describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import { runEngine } from "@/lib/engine";
import type { EngineResult, Sku } from "@/lib/types";

/**
 * Orders in our own words: number and description off one of our quotes, our order
 * form with a few counts filled in, a price list. Those are the easiest messages
 * there are, and every wrong or needless question on them is one of our making.
 */

let n = 0;
const read = (text: string): EngineResult => runEngine({ text, subject: `own words ${n++}`, receivedAt: "2027-01-12T10:30:00" });
const UNSURE = new Set(["no-match", "low-confidence", "qty-unclear", "unit-converted", "duplicate"]);
const said = ({ lines }: EngineResult) => lines.map(({ qty, match, issues }) => `${qty} ${match?.skuId ?? "none"}${issues.some(({ code }) => UNSURE.has(code)) ? "?" : ""}`);
const skuOf = (mpn: string): Sku => CATALOG.find((sku) => sku.mpn === mpn)!;

/** Under what counts as "far more than we stock" for everything we carry. */
const COUNT = 3;
const PER_MESSAGE = 25;
const FORMS: Record<string, (sku: Sku) => string> = {
  "count, unit, number, description": (s) => `${COUNT} ${s.uom} ${s.mpn} ${s.description}`,
  "number | description | unit | count": (s) => `${s.mpn}\t${s.description}\t${s.uom}\t${COUNT}`,
  "count | unit | maker | number | description": (s) => `${COUNT}\t${s.uom}\t${s.brand}\t${s.mpn}\t${s.description}`,
  "our item number | description | count and unit": (s) => `${s.id}\t${s.description}\t${COUNT} ${s.uom}`,
  "count, unit, maker, number": (s) => `${COUNT} ${s.uom} ${s.brand} ${s.mpn}`,
  "maker and number, count, unit": (s) => `${s.brand} ${s.mpn}, ${COUNT} ${s.uom}`,
  "number over its description": (s) => `${COUNT} ${s.uom} ${s.mpn}\n   ${s.description}\n`,
};

/** What two makers call by the same words can only be asked for by number. */
const shared = new Set(CATALOG.map(({ description }) => description).filter((words, i, all) => all.indexOf(words) !== i));

describe("Every item of the catalog, asked for in our own words", () => {
  for (const [form, write] of Object.entries(FORMS)) {
    it(`is found, with its count and without a question: ${form}`, () => {
      const wrong: string[] = [];
      for (let from = 0; from < CATALOG.length; from += PER_MESSAGE) {
        const some = CATALOG.slice(from, from + PER_MESSAGE);
        const got = said(read(some.map(write).join("\n")));
        some.forEach((sku, i) => {
          if (got[i] !== `${COUNT} ${sku.id}`) wrong.push(`${got[i]} for ${write(sku)}`);
        });
        if (got.length !== some.length) wrong.push(`${got.length} lines for ${some.length} items from ${some[0].id} on`);
      }
      expect(wrong).toEqual([]);
    }, 60_000);
  }

  it("is found by its description alone, unless two makers have the same", () => {
    const wrong: string[] = [];
    for (let from = 0; from < CATALOG.length; from += PER_MESSAGE) {
      const some = CATALOG.slice(from, from + PER_MESSAGE);
      const got = said(read(some.map((s) => `${COUNT} ${s.uom} ${s.description}`).join("\n")));
      some.forEach((sku, i) => {
        if (shared.has(sku.description) ? !got[i]?.endsWith("?") : got[i] !== `${COUNT} ${sku.id}`) wrong.push(`${got[i]} for ${sku.description}`);
      });
    }
    expect(shared.size).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  }, 60_000);
});

describe("A description of ours", () => {
  const qo = skuOf("QO130");

  it("next to the number of another item leaves the choice to a person", () => {
    const [line] = read(`4 QO120 ${qo.description}`).lines;
    expect(line.issues.some(({ code }) => UNSURE.has(code))).toBe(true);
  });

  it("counts once when it stands under its number", () => {
    expect(said(read(`4 QO130\n${qo.description}\n2 QO120`))).toEqual(["4 SQD-QO130", "2 SQD-QO120"]);
  });

  it("is a line of its own when both rows have a count", () => {
    expect(read(`4 QO120\n6 ${qo.description}`).lines.map(({ qty, match }) => `${qty} ${match?.skuId}`)).toEqual(["4 SQD-QO120", "6 SQD-QO130"]);
  });

  it("may be cut off where a column was too narrow, beside its number", () => {
    const { description } = skuOf("QO230");
    expect(said(read(`QO230\t${description.slice(0, 27)}\t4\nQO120\t${skuOf("QO120").description.slice(0, 27)}\t6`))).toEqual(["4 SQD-QO230", "6 SQD-QO120"]);
  });

  it("says which of two makers' SS1 they mean", () => {
    expect(said(read("2 SS1"))).toEqual(["2 REC-SS1?"]);
    expect(said(read(`2 SS1 ${skuOf("SS1").description}`))).toEqual(["2 REC-SS1"]);
  });
});

describe("A number of a few figures", () => {
  it.each([
    ["6 RACO 192", "6 RAC-192"],
    ["RACO 192, 25 ea", "25 RAC-192"],
    ["12 ea Raco 2122", "12 RAC-2122"],
    ["10 of the raco 187", "10 RAC-187"],
  ])("is an item behind the name of its maker: %s", (text, wanted) => {
    expect(said(read(text))).toEqual([wanted]);
  });

  it("is still a count in front of goods", () => {
    expect(said(read("192 QO120"))[0]).toMatch(/^192 SQD-QO120/);
  });
});

/** One of our order forms: every item we sell them, and room for a count. */
const form = (separator: string, count: (at: number) => string, size = 30) =>
  [
    ["Part", "Description", "Unit", "Qty"],
    ...CATALOG.slice(0, size).map((s, i) => [s.mpn, separator === "," ? `"${s.description.replaceAll('"', '""')}"` : s.description, s.uom, count(i)]),
  ]
    .map((cells) => cells.join(separator))
    .join("\n");

describe("An order form with a few counts filled in", () => {
  const filled = (blank: string) => (at: number) => (at === 3 ? "12" : at === 17 ? "4" : blank);
  const wanted = [`12 ${CATALOG[3].id}`, `4 ${CATALOG[17].id}`];

  it.each([
    ["tabs", form("\t", filled(""))],
    ["commas", form(",", filled(""))],
    ["noughts", form("\t", filled("0"))],
  ])("asks for those and for nothing else: %s", (_, text) => {
    const result = read(text);
    expect(said(result)).toEqual(wanted);
    expect(result.ignored).toHaveLength(28);
  });

  it("says why the others are no lines", () => {
    expect(new Set(read(form("\t", filled(""))).ignored.map(({ reason }) => reason))).toEqual(new Set(["Left blank on the form"]));
    expect(new Set(read(form("\t", filled("0"))).ignored.map(({ reason }) => reason))).toEqual(new Set(["Quantity is zero"]));
  });

  it("still asks about a count somebody forgot", () => {
    expect(said(read(form("\t", (at) => (at === 2 ? "" : "3"), 8)))).toEqual(CATALOG.slice(0, 8).map(({ id }, i) => (i === 2 ? `1 ${id}?` : `3 ${id}`)));
  });
});

describe("The number of a quote of ours", () => {
  it.each(["Please go ahead with Q-10432.\n4 QO120", "Re: Quote Q-10432\n\n4 QO120", "4 QO120 as on Q-10432"])("is no item: %s", (text) => {
    expect(said(read(text))).toEqual(["4 SQD-QO120"]);
  });
});

describe("What an item stands in for", () => {
  it.each([
    "4 QO120 in place of BR120",
    "4 QO120 instead of the Eaton BR120",
    "4 QO120 rather than BR120",
    "4 QO120 in lieu of Eaton BR120",
    "4 QO120 to replace BR120",
    "4 QO120 (replaces Eaton BR120)",
    "4 QO120, subs for BR120",
    "4 QO120\nIn place of Eaton BR120. Same trip curve.",
    "Instead of the BR120 send 4 QO120",
  ])("is no line of its own: %s", (text) => {
    const { lines, remarks } = read(text);
    expect(lines.map(({ qty, match }) => `${qty} ${match?.skuId}`)).toEqual(["4 SQD-QO120"]);
    expect(remarks.filter(({ topic }) => topic === "goods")).toEqual([]);
  });

  it("goes when it was asked for further up", () => {
    const { lines } = read("4 QO120\n2 BR120\n6 QO230 instead of the BR120");
    expect(lines.map(({ qty, match, leftOff }) => `${qty} ${match?.skuId}${leftOff ? " off" : ""}`)).toEqual(["4 SQD-QO120", "2 ETN-BR120 off", "6 SQD-QO230"]);
  });

  it("is what they want when nothing else says which one", () => {
    expect(read("need a motor to replace 5KCP39EGS070S").lines[0].source.text).toContain("5KCP39EGS070S");
  });
});
