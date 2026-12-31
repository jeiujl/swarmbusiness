import { describe, expect, it } from "vitest";
import { linesOf } from "@/components/order/line-view";
import { asksOn, askAt, unasked } from "@/lib/asks";
import { askedException } from "@/lib/decisions";
import { priceBefore, termsOf } from "@/lib/order";
import type { LineDecision, PriceException } from "@/lib/types";
import { DALE, makeOrder, NOW, RENEE, type LineSpec } from "./make-orders";

/** Contract pricing on something that costs $10.00: $13.52 usually, $12.35 at the floor. */
const LINES: LineSpec[] = [
  { mpn: "PLAIN1", qty: 4, asked: 11 },
  { mpn: "PLAIN1", qty: 6, asked: 11.5, text: "6 PLAIN1 for the van" },
];
const orderOf = (decisions: Record<string, LineDecision> = {}, lines = LINES) => makeOrder("RFQ-1", { lines, work: { decisions } });

/** Dale says yes to the price a line has now. */
function granted(price: number): LineDecision {
  const { order, ctx } = orderOf();
  return { price, exception: askedException(DALE, { price, reason: "One time" }, NOW.toISOString(), termsOf(order.lines[0], ctx)) };
}

describe("a price a manager granted", () => {
  it("is not offered again when somebody asks for another line", () => {
    expect(unasked(orderOf()).map(({ id }) => id)).toEqual(["L1", "L2"]);
    expect(unasked(orderOf({ L1: granted(11) })).map(({ id }) => id)).toEqual(["L2"]);
  });

  it("is asked for again once the yes no longer covers the line", () => {
    const more = { ...granted(11), qty: 400 };
    const open = orderOf({ L1: more });
    expect(open.order.lines[0].issues.some(({ code, severity }) => code === "below-floor" && severity === "stop")).toBe(true);
    expect(unasked(open).map(({ id }) => id)).toEqual(["L1", "L2"]);
  });

  it("is settled when it was declined, too", () => {
    const no: PriceException = { ...granted(11).exception!, status: "declined" };
    expect(unasked(orderOf({ L1: { price: 11, exception: no } })).map(({ id }) => id)).toEqual(["L2"]);
  });
});

describe("the price a line had before", () => {
  const lineOf = (decision: LineDecision, line: LineSpec = { mpn: "PLAIN1", qty: 4 }) => linesOf(orderOf({ L1: decision }, [line]))[0].line;

  it("is the one it stands at, while that clears the floor", () => {
    expect(priceBefore(lineOf({}))).toBe(13.52);
    expect(priceBefore(lineOf({ price: 12.9 }))).toBe(12.9);
  });

  it("is the one it would have gone out at, when somebody typed one under the floor", () => {
    expect(priceBefore(lineOf({ price: 11 }))).toBe(13.52);
  });

  it("is on file with the ask, whatever the line has been priced at since", () => {
    const ask = askedException(RENEE, { price: 11, reason: "One time" }, NOW.toISOString(), undefined, 12.9);
    expect(ask).toMatchObject({ price: 11, was: 12.9, status: "waiting" });
    expect(priceBefore(lineOf({ price: 11, exception: ask }), ask)).toBe(12.9);
  });

  it("is none where the customer named the price, because the line never stood at another", () => {
    expect(priceBefore(lineOf({}, LINES[0]))).toBeUndefined();
  });

  it("gives a manager the margin of the order as it was, not of the order at the floor", () => {
    const exception = askedException(RENEE, { price: 11, reason: "One time" }, NOW.toISOString(), undefined, 13.52);
    const untouched = orderOf({}, [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 1 }]);
    const open = orderOf({ L1: { price: 11, exception } }, [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 1 }]);
    const [ask] = asksOn(open);
    const was = askAt(ask, priceBefore(ask.line, ask.exception)!);
    expect(was.orderMarginPct).toBeCloseTo(untouched.order.totals.marginPct, 10);
    expect(askAt(ask, 11).orderMarginPct).toBeCloseTo(open.order.totals.marginPct, 10);
  });
});
