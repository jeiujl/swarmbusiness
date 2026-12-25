import { describe, expect, it } from "vitest";
import { canBeLine, readPicked, withNewLine } from "@/components/order/new-line";
import { DEMO_BOOK } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import type { OpenOrder } from "@/lib/store";
import type { OrderLine } from "@/lib/types";

const receivedAt = "2027-01-12T15:00:00.000Z";
const orderOf = (text: string) =>
  ({ doc: { text, receivedAt }, ctx: { book: DEMO_BOOK } }) as unknown as Pick<OpenOrder, "doc" | "ctx">;
const spanOf = (text: string, words: string) => {
  const start = text.indexOf(words);
  return { start, end: start + words.length };
};

describe("words picked out of a request by hand", () => {
  it("are read like a request of their own, and stay where they stand in the document", () => {
    const text = "Morning. On the side we also want 6 homeland 20s single pole for the shop.";
    const picked = readPicked(orderOf(text), spanOf(text, "6 homeland 20s single pole"));
    expect(picked.qty).toBe(6);
    expect(picked.likely[0]).toBe("SQD-HOM120");
    expect(text.slice(picked.span.start, picked.span.end)).toBe("6 homeland 20s single pole");
  });

  it("keep the one number in them when nothing we know is named", () => {
    const text = "see pic attached, need 2 of these";
    const picked = readPicked(orderOf(text), spanOf(text, "need 2 of these"));
    expect(picked.qty).toBe(2);
    expect(picked.words).toBe("");
    expect(picked.likely).toEqual([]);
  });

  it("ask for one when they give no number, or more than one", () => {
    for (const words of ["the thing we spoke about", "between 3 and 5 of the things"]) {
      expect(readPicked(orderOf(words), spanOf(words, words)).qty).toBe(1);
    }
  });

  it("are marked in the document while the line is being added", () => {
    const text = "need 4 hom120\nand the blue ones";
    const result = runEngine({ text, receivedAt });
    const picked = { span: spanOf(text, "the blue ones"), qty: 1, words: "", likely: [] };
    const { lines } = withNewLine(result, text, picked);
    expect(lines).toHaveLength(result.lines.length + 1);
    expect(lines.at(-1)!.source).toMatchObject({ ...picked.span, text: "the blue ones" });
  });
});

describe("whether words can be a line of their own", () => {
  const text = "need 4 hom120 for the shop\nand the blue ones";
  const lines = [
    {
      source: {
        ...spanOf(text, "4 hom120 for the shop"),
        parts: [
          { kind: "qty", ...spanOf(text, "4") },
          { kind: "item", ...spanOf(text, "hom120") },
          { kind: "note", ...spanOf(text, "for the shop") },
        ],
      },
    },
  ] as unknown as OrderLine[];
  const can = (words: string) => canBeLine(text, spanOf(text, words), lines);

  it("takes words no line has yet, a note beside an item included", () => {
    expect(can("the blue ones")).toBe(true);
    expect(can("the shop")).toBe(true);
  });

  it("leaves alone what a line was read from, spaces, single signs and long stretches", () => {
    expect(can("hom120")).toBe(false);
    expect(can("4 hom120 for")).toBe(false);
    expect(can(" ")).toBe(false);
    expect(canBeLine("a, b", { start: 0, end: 2 }, [])).toBe(false);
    const long = "words ".repeat(60);
    expect(canBeLine(long, { start: 0, end: long.length }, [])).toBe(false);
  });
});
