import { describe, expect, it } from "vitest";
import { differences } from "@/components/order/attributes";
import {
  asWritten,
  cannotAccept,
  itemWords,
  linesOf,
  notesOn,
  questionsOn,
  settledOn,
  whatIf,
  type LineView,
} from "@/components/order/line-view";
import { withAdded, type AddedLine } from "@/lib/added-lines";
import { workingOrder } from "@/lib/order";
import type { LineDecision, LineSource, OrderLine, PriceException } from "@/lib/types";
import { item, makeOrder, type LineSpec } from "./make-orders";

/** One line, as the workbench shows it after these choices. */
const view = (line: LineSpec, decision: LineDecision = {}, needInDays?: number): LineView =>
  linesOf(makeOrder("P-1", { lines: [line], needInDays, work: { decisions: { L1: decision } } }))[0];

const kinds = (line: LineView) => questionsOn(line).map(({ kind }) => kind);
const texts = (line: LineView) => settledOn(line).map(({ text }) => text);

const STAND_IN: LineSpec["substitute"] = {
  skuId: "TST-PLAIN1",
  grade: "direct",
  note: "Same frame.",
  reason: "SHORT1 is 8 short across all branches.",
  blocked: false,
};
const exception = (more: Partial<PriceException>): PriceException => ({
  price: 11,
  reason: "Matching a written quote",
  askedBy: "Renee Kowalczyk",
  askedAt: "2027-01-12T16:30:00.000Z",
  status: "waiting",
  ...more,
});

describe("the words of a line", () => {
  const read = (text: string, parts: [kind: LineSource["parts"][number]["kind"], words: string][]) => {
    const before = "Hi,\n";
    const start = before.length;
    const at = (words: string) => start + text.indexOf(words);
    return {
      source: {
        start,
        end: start + text.length,
        text,
        parts: parts.map(([kind, words]) => ({ kind, start: at(words), end: at(words) + words.length })),
      },
    } as OrderLine;
  };

  it("shows how many of what, without the price or the aside", () => {
    const line = read("pls quote 10   QO120 @ 6.84, same as last time", [
      ["qty", "10"],
      ["item", "QO120"],
      ["price", "6.84"],
      ["note", "same as last time"],
    ]);
    expect(asWritten(line)).toBe("10 QO120");
    expect(itemWords(line)).toBe("QO120");
  });

  it("joins an item named in two places, and copes when nothing was picked out", () => {
    const apart = read("20 amp QO breaker, 12 of them, plug-on neutral", [
      ["item", "20 amp QO breaker"],
      ["qty", "12"],
      ["item", "plug-on neutral"],
    ]);
    expect(itemWords(apart)).toBe("20 amp QO breaker plug-on neutral");
    expect(asWritten(read("the usual\n  stuff", []))).toBe("the usual stuff");
    expect(itemWords(read("the usual\n  stuff", []))).toBe("the usual stuff");
  });
});

describe("what a line still needs", () => {
  it("asks nothing of a line that is fine", () => {
    const line = view({ mpn: "PLAIN1", qty: 4 });
    expect(kinds(line)).toEqual([]);
    expect(cannotAccept(line)).toBeNull();
  });

  it("asks which item before it asks about stock and price", () => {
    const line = { mpn: "SHORT1", qty: 10, asked: 9, band: "low" as const };
    expect(kinds(view(line))).toEqual(["match"]);
    expect(kinds(view(line, { skuId: "TST-SHORT1" }))).toEqual(["stock", "price"]);
  });

  it("asks how many first of all when the item is known", () => {
    const unclear = [{ code: "qty-unclear" as const, severity: "stop" as const, message: "No quantity given." }];
    expect(kinds(view({ mpn: "SHORT1", qty: 10, issues: unclear }))).toEqual(["quantity", "stock"]);
  });

  it("says what stands in the way of accepting it", () => {
    expect(cannotAccept(view({ mpn: null }))).toBe("Pick an item first");
    expect(cannotAccept(view({ mpn: "PLAIN1" }, { removed: true }))).toBe("This line is left off");
    const waiting = view({ mpn: "PLAIN1", asked: 11 }, { price: 11, exception: exception({}) });
    expect(kinds(waiting)).toEqual(["waiting"]);
    expect(cannotAccept(waiting)).toBe("Waiting on a manager");
  });

  it("keeps remarks apart from questions", () => {
    const converted = [{ code: "unit-converted" as const, severity: "info" as const, message: "200 ft is 20 sticks." }];
    const line = view({ mpn: "PLAIN1", asked: 11, issues: converted });
    expect(notesOn(line)).toEqual(["200 ft is 20 sticks."]);
    expect(kinds(line)).toEqual(["price"]);
  });

  it("says of a line that nothing else will do, unless that goes for all of them", () => {
    const line = view({ mpn: "PLAIN1" });
    const exact = "They want exactly this one, and nothing in its place.";
    expect(notesOn(line)).toEqual([]);
    expect(notesOn({ ...line, exact: true })).toEqual([exact]);
    expect(notesOn({ ...line, exact: true, line: { ...line.line, removed: true } })).toEqual([]);

    const open = makeOrder("RFQ-1", { lines: [{ mpn: "PLAIN1" }, { mpn: "PLAIN2" }] });
    open.result.lines[1].noSubs = true;
    expect(linesOf(open).map((one) => notesOn(one))).toEqual([[], [exact]]);
    open.result.header.noSubs = true;
    expect(linesOf(open).map((one) => notesOn(one))).toEqual([[], []]);
  });

  it("asks nothing and says nothing about a line that is left off", () => {
    const line = view({ mpn: "SHORT1", qty: 10, asked: 5 }, { removed: true, qty: 3 });
    expect([questionsOn(line), notesOn(line), settledOn(line)]).toEqual([[], [], []]);
  });
});

describe("what was decided on a line", () => {
  it("says what the substitute stands in for, and takes it back", () => {
    const line = view({ mpn: "SHORT1", qty: 10, substitute: STAND_IN }, { skuId: "TST-PLAIN1" });
    expect(texts(line)).toEqual(["In place of SHORT1, which is 8 short."]);
    const undone = whatIf(line, settledOn(line)[0].undo!);
    expect(undone.sku?.mpn).toBe("SHORT1");
    expect(undone.substituted).toBeNull();
  });

  it("takes back a late delivery that was accepted", () => {
    // Two are on hand. The third comes from the vendor in 4 days, and they need it in 2.
    const line = view({ mpn: "SHORT1", qty: 3 }, { acceptShort: true }, 2);
    expect(kinds(line)).toEqual([]);
    expect(texts(line)[0]).toMatch(/^Late delivery accepted\./);
    expect(whatIf(line, settledOn(line)[0].undo!).ready).toBe(false);
  });

  it("tells a confirmed item from a changed one", () => {
    expect(texts(view({ mpn: "PLAIN1", band: "low" }, { skuId: "TST-PLAIN1" }))).toEqual(["You confirmed this item."]);
    expect(texts(view({ mpn: "PLAIN1" }, { skuId: "TST-PLAIN2" }))).toEqual(["Changed from PLAIN1."]);
    expect(texts(view({ mpn: null }, { skuId: "TST-PLAIN2" }))).toEqual(["Picked by hand."]);
  });

  it("counts what holding a price kept", () => {
    // Cost 10 and a 19% floor: the lowest price is 12.35.
    const line = view({ mpn: "PLAIN1", qty: 10, asked: 11 }, { price: 12.35 });
    expect(line.line.price?.floorPrice).toBe(12.35);
    expect(texts(line)).toEqual(["Held at $12.35, they asked for $11.00. Keeps $13.50."]);
    expect(kinds(line)).toEqual([]);
  });

  it("names the manager behind a price under the floor", () => {
    const approved = exception({ status: "approved", decidedBy: "Dale Brandt" });
    const line = view({ mpn: "PLAIN1", asked: 11 }, { price: 11, exception: approved });
    expect(texts(line)).toEqual(["Dale Brandt approved $11.00: Matching a written quote"]);
    expect(kinds(line)).toEqual([]);
  });

  it("names the manager who said no, with the note, also once a price is held", () => {
    const no = exception({ status: "declined", decidedBy: "Dale Brandt", note: "Not this quarter, stay at the floor" });
    const held = view({ mpn: "PLAIN1", qty: 10, asked: 11 }, { price: 12.35, exception: no });
    expect(texts(held)).toEqual(["Dale Brandt declined $11.00: Not this quarter, stay at the floor. Held at $12.35. Keeps $13.50."]);
    expect(kinds(held)).toEqual([]);
    const bare = view({ mpn: "PLAIN1", qty: 10, asked: 11 }, { price: 12.35, exception: { ...no, note: undefined } });
    expect(texts(bare)).toEqual(["Dale Brandt declined $11.00. Held at $12.35. Keeps $13.50."]);
    const closed = view({ mpn: "PLAIN1", qty: 10, asked: 11 }, { price: 12.35, exception: { ...no, note: "Never again!" } });
    expect(texts(closed)[0], "no full stop after a mark of their own").toMatch(/Never again! Held at/);
  });

  it("keeps a manager's no on file when the price that was held is taken back", () => {
    const no = exception({ status: "declined", decidedBy: "Dale Brandt", note: "Not this quarter" });
    const held = view({ mpn: "PLAIN1", qty: 10, asked: 11 }, { price: 12.35, exception: no });
    const { undo } = settledOn(held)[0];
    expect(undo).not.toHaveProperty("exception");
    const yes = exception({ status: "approved", decidedBy: "Dale Brandt" });
    const [approved] = settledOn(view({ mpn: "PLAIN1", asked: 11 }, { price: 11, exception: yes }));
    expect(approved.undo).toHaveProperty("exception", undefined);
  });

  it("undoes one choice and leaves the others", () => {
    const line = view({ mpn: "PLAIN1", qty: 4 }, { qty: 6, price: 20 });
    expect(settledOn(line).map(({ id }) => id)).toEqual(["quantity", "price"]);
    const [quantity] = settledOn(line);
    const undone = whatIf(line, quantity.undo!);
    expect([undone.qty, undone.unitPrice]).toEqual([4, 20]);
  });
});

describe("a line answered with an earlier order", () => {
  const open = makeOrder("P-1", { lines: [{ mpn: null, text: "same as last time" }, { qty: 4 }] });
  const { start, end } = open.result.lines[0].source;
  const again = { skuId: "TST-PLAIN2", span: { start, end }, from: "Q-7", by: "Renee Kowalczyk" };
  const added: AddedLine[] = [
    { ...again, id: "A1", qty: 2 },
    { ...again, id: "A2", qty: 6 },
    { id: "A3", skuId: "TST-PLAIN2", qty: 1, by: "Renee Kowalczyk" },
  ];
  const decisions = { L1: { removed: true } };
  const result = withAdded(open.result, added, open.doc.text, open.ctx);
  const order = workingOrder(result, decisions, open.ctx);
  const views = linesOf({ ...open, result, order, work: { ...open.work, added, decisions } });

  it("knows which quote it was, and which lines came of it", () => {
    expect(views.map(({ line }) => line.id)).toEqual(["L1", "A1", "A2", "L2", "A3"]);
    expect(views[0].repeats).toEqual({ quoteId: "Q-7", lineIds: ["A1", "A2"] });
  });

  it("tells those lines from one that was simply added, and from the ones that were read", () => {
    expect(views.map(({ added }) => added?.from ?? (added ? "by hand" : "read"))).toEqual([
      "read",
      "Q-7",
      "Q-7",
      "read",
      "by hand",
    ]);
    expect(views.slice(1).every(({ repeats }) => repeats === undefined)).toBe(true);
  });
});

describe("telling two items apart", () => {
  it("names only what differs, in the words of the counter", () => {
    const skus = [
      item("A", 1, { attrs: { amps: 20, poles: 1, family: "QO", size: "3/4" } }),
      item("B", 1, { attrs: { amps: 20, poles: 2, family: "HOM", size: "3/4" } }),
    ];
    expect(differences(skus)).toEqual([
      ["1-pole", "QO family"],
      ["2-pole", "HOM family"],
    ]);
  });

  it("leaves out what an item does not state, and has nothing to say about one item", () => {
    const skus = [item("A", 1, { attrs: { coil: "24" } }), item("B", 1)];
    expect(differences(skus)).toEqual([["24 V coil"], []]);
    expect(differences([skus[0]])).toEqual([[]]);
  });
});
