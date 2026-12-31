import { describe, expect, it } from "vitest";
import { questionsOn, settledOn, linesOf } from "@/components/order/line-view";
import { withAdded } from "@/lib/added-lines";
import { wantsIn } from "@/lib/export/report-not-carried";
import { nextStepLabel, readinessLabel } from "@/lib/labels";
import { buildQuote, decided, workingLine, workingOrder } from "@/lib/order";
import type { LineDecision, OrderLine } from "@/lib/types";
import { BOOK, makeOrder, NOW, type LineSpec } from "./make-orders";

/** "We don't carry it" can be said of any line, whatever it was read as. The quote then says the same of all such goods. */

const GUESS: LineSpec = { mpn: "PLAIN1", text: "100 ft blue machine tool wire", qty: 100, band: "low" };
const NOTHING: LineSpec = { mpn: null, text: "100 ft red machine tool wire", qty: 100 };
const SURE: LineSpec = { mpn: "PLAIN2", qty: 3 };

const orderOf = (lines: LineSpec[], decisions: Record<string, LineDecision> = {}) => makeOrder("RFQ-1", { lines, work: { decisions } });
const filed = ({ result, work, ctx, doc }: ReturnType<typeof orderOf>) =>
  buildQuote(result, work.decisions, ctx, { id: "Q-1", revision: 1, doc, approvedAt: NOW, by: "Renee", seconds: 1, touches: 1 });

describe("a line that is only a guess", () => {
  it("has no item any more, and nothing to answer, once somebody says that we do not carry it", () => {
    const open = orderOf([GUESS, SURE], { L1: { notCarried: true } });
    const [first] = linesOf(open);
    expect(first.line).toMatchObject({ sku: null, price: null, stock: null, extended: 0, band: "none" });
    expect(questionsOn(first)).toEqual([]);
    expect(settledOn(first)).toEqual([
      { id: "item", text: "We do not carry this. The quote says so.", undo: { notCarried: undefined, approved: undefined } },
    ]);
    expect(open.order.totals.lines).toBe(1);
  });

  it("is as many as they wrote, because there is no unit of ours left to count in", () => {
    const { result, ctx } = orderOf([GUESS]);
    const inPieces: OrderLine = { ...result.lines[0], qty: 1, written: { qty: 100, unit: "ft" } };
    expect(workingLine(inPieces, {}, ctx).qty).toBe(1);
    expect(workingLine(inPieces, { notCarried: true }, ctx).qty).toBe(100);
  });

  it("reads on the quote like the same goods the catalog had nothing for", () => {
    const { notQuoted, lines } = filed(orderOf([GUESS, NOTHING, SURE], { L1: { notCarried: true } }));
    expect(lines.map(({ mpn }) => mpn)).toEqual(["PLAIN2"]);
    expect(notQuoted.map(({ text }) => text)).toEqual([GUESS.text, NOTHING.text]);
    expect(new Set(notQuoted.map(({ reason }) => reason)).size).toBe(1);
  });

  it("counts in the report on what people ask for and we do not carry", () => {
    const quote = filed(orderOf([GUESS, NOTHING, SURE], { L1: { notCarried: true } }));
    expect(wantsIn([quote]).map(({ text }) => text)).toEqual(["blue machine tool wire", "red machine tool wire"]);
  });

  it("holds nothing up, and the button names it", () => {
    const { order, readiness } = orderOf([GUESS, SURE], { L1: { notCarried: true } });
    expect(readiness).toEqual({ kind: "ready" });
    expect(readinessLabel(readiness)).toBe("Ready");
    expect(nextStepLabel(readiness, order)).toBe("Approve without line 1");
    const two = orderOf([GUESS, NOTHING, SURE], { L1: { notCarried: true } });
    expect(two.readiness).toEqual({ kind: "partial", lineIds: ["L2"], toAsk: 0 });
    expect(nextStepLabel(two.readiness, two.order)).toBe("Approve without 2 lines");
  });

  it("is ours again as soon as somebody picks an item or orders one in, and keeps no price from before", () => {
    const { result } = orderOf([GUESS]);
    const priced: LineDecision = { price: 14, approved: true };
    const said = decided(result.lines[0], priced, { notCarried: true }, BOOK);
    expect(said).toMatchObject({ notCarried: true, price: undefined, approved: undefined, skuId: undefined });
    expect(decided(result.lines[0], said, { skuId: "TST-PLAIN2" }, BOOK)).toMatchObject({ skuId: "TST-PLAIN2", notCarried: undefined });
    const back = decided(result.lines[0], said, { notCarried: undefined }, BOOK);
    expect(orderOf([GUESS], { L1: back }).order.lines[0].sku?.mpn).toBe("PLAIN1");
  });

  it("needs no second look, because it is said of the line as it reads now", () => {
    const again = { ...GUESS, issues: [{ code: "look-again" as const, severity: "check" as const, message: "This reads as something else now." }] };
    expect(orderOf([again, SURE]).readiness.kind).toBe("look");
    expect(orderOf([again, SURE], { L1: { notCarried: true } }).readiness.kind).toBe("ready");
  });
});

describe("goods added by hand that we do not carry", () => {
  const withWords = (words: string, qty: number, decisions: Record<string, LineDecision> = {}) => {
    const open = orderOf([SURE]);
    const result = withAdded(open.result, [{ id: "A1", words, qty, by: "Renee" }], open.doc.text, open.ctx);
    return { ...open, result, work: { ...open.work, decisions }, order: workingOrder(result, decisions, open.ctx) };
  };

  it("stand on the order in the words somebody typed, and on the quote", () => {
    const open = withWords("wall clock", 2, { A1: { notCarried: true } });
    expect(open.order.lines[1]).toMatchObject({ id: "A1", sku: null, source: { text: "2 wall clock" } });
    expect(filed(open).notQuoted).toEqual([{ text: "2 wall clock", reason: "Not in our catalog, sourcing" }]);
    expect(withWords("100 ft machine tool wire", 1).order.lines[1].source.text, "one of it is not worth saying").toBe("100 ft machine tool wire");
  });

  it("are open until somebody finds a source or says so", () => {
    const [, wall] = linesOf(withWords("wall clock", 1));
    expect(questionsOn(wall).map(({ kind }) => kind)).toEqual(["no-match"]);
  });

  it("are not told to the customer when they are taken off again, because they never wrote them", () => {
    expect(filed(withWords("wall clock", 1, { A1: { removed: true } })).notQuoted).toEqual([]);
  });
});

describe("the button that accepts fixes and approves in one press", () => {
  const SHORT: LineSpec = { mpn: "SHORT1", qty: 9 };
  const labelOf = ({ readiness, order }: ReturnType<typeof orderOf>) => nextStepLabel(readiness, order);

  it("names what the quote goes out without", () => {
    const one = orderOf([NOTHING, SHORT]);
    expect(one.readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: ["L1"] });
    expect(labelOf(one)).toBe("Accept 1 fix and approve without line 1");
    expect(labelOf(orderOf([NOTHING, SHORT, NOTHING, SHORT]))).toBe("Accept 2 fixes and approve without 2 lines");
    expect(labelOf(orderOf([GUESS, SHORT], { L1: { notCarried: true } }))).toBe("Accept 1 fix and approve without line 1");
    expect(labelOf(orderOf([SURE, SHORT]))).toBe("Accept 1 fix and approve");
  });

  it("does not speak of approving while a manager has to answer first", () => {
    const asked: LineDecision = {
      price: 1,
      exception: { price: 1, reason: "Large job", askedBy: "Renee", askedAt: NOW.toISOString(), status: "waiting" },
    };
    const open = orderOf([NOTHING, SHORT, SURE], { L3: asked });
    expect(open.readiness).toMatchObject({ kind: "fixes", waiting: ["L3"], without: ["L1"] });
    expect(labelOf(open)).toBe("Accept 1 fix");
  });
});
