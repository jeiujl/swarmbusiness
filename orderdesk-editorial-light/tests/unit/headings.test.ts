import { describe, expect, it } from "vitest";
import { withAdded, type AddedLine } from "@/lib/added-lines";
import { headingsOver } from "@/lib/headings";
import { buildQuote } from "@/lib/order";
import { makeOrder, NOW } from "./make-orders";

/** "Panel A" and "Panel B", as the customer wrote them over their lists. */

const over = (...under: (string | undefined)[]) => headingsOver(under.map((heading) => ({ under: heading })));

describe("the customer's own headings", () => {
  it("stand once, over the first of their lines", () => {
    expect(over("Panel A", "Panel A", "Panel B", "Panel B")).toEqual(["Panel A", null, "Panel B", null]);
  });

  it("are left out where they tell nothing apart", () => {
    expect(over(undefined, undefined)).toEqual([null, null]);
    expect(over("Materials", "Materials")).toEqual([null, null]);
    expect(over()).toEqual([]);
  });

  it("count as well when only the last lines have one", () => {
    expect(over(undefined, undefined, "Second building")).toEqual([null, null, "Second building"]);
  });

  it("end where the next lines have none", () => {
    expect(over("Release 1", "Release 2", undefined, undefined)).toEqual(["Release 1", "Release 2", "Other items", null]);
  });

  it("are said again when their list goes on after another one", () => {
    expect(over("Panel A", "Panel B", "Panel A")).toEqual(["Panel A", "Panel B", "Panel A"]);
  });
});

describe("on an order", () => {
  const TEXT = "Panel A\n4 PLAIN1\nand some tape\nPanel B\nalso a wall plate\n4 PLAIN2";
  const open = makeOrder("RFQ-1", { text: TEXT, lines: [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 4 }] });
  const at = (words: string) => ({ start: TEXT.indexOf(words), end: TEXT.indexOf(words) + words.length });
  const lines = open.result.lines.map((line, i) => ({
    ...line,
    source: { ...line.source, ...at(["4 PLAIN1", "4 PLAIN2"][i]) },
    under: ["Panel A", "Panel B"][i],
  }));
  const result = { ...open.result, lines };

  it("words made a line by hand stand under the heading above them, and what they said on the phone under none", () => {
    const added: AddedLine[] = [
      { id: "A1", qty: 1, words: "tape", span: at("some tape"), by: "Renee" },
      { id: "A2", qty: 1, words: "wall plate", span: at("wall plate"), by: "Renee" },
      { id: "A3", qty: 2, skuId: "TST-PLAIN1", by: "Renee" },
    ];
    const all = withAdded(result, added, TEXT, open.ctx).lines;
    expect(all.map(({ id, under }) => [id, under])).toEqual([
      ["L1", "Panel A"],
      ["A1", "Panel A"],
      ["A2", "Panel B"],
      ["L2", "Panel B"],
      ["A3", undefined],
    ]);
    expect(headingsOver(all)).toEqual(["Panel A", null, "Panel B", null, "Other items"]);
  });

  it("go on the quote with their lines", () => {
    const quote = buildQuote(result, {}, open.ctx, { id: "Q-1", revision: 1, doc: open.doc, approvedAt: NOW, by: "Renee", seconds: 1, touches: 1 });
    expect(quote.lines.map(({ under }) => under)).toEqual(["Panel A", "Panel B"]);
  });
});
