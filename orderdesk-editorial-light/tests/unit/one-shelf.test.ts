import { describe, expect, it } from "vitest";
import { indexBook } from "@/lib/book";
import { acceptFixes, approveAll, buildQuote, orderContext, readiness, recommendedFor, workingOrder } from "@/lib/order";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { runEngine } from "@/lib/engine";
import type { EngineResult, LineDecision } from "@/lib/types";
import { account, item, NOW } from "./make-orders";

/**
 * A big job comes as a list for each panel or floor, with the same breaker on
 * every part of it. There is one shelf for all of them: what a line takes is
 * gone for the lines after it, and nothing is promised twice.
 */

const BOOK = indexBook({
  version: "one-shelf",
  customers: [account("C-1", "Test Mechanical")],
  skus: [
    item("BRK200", 10, { stock: { RFD: 263, MSN: 40, DBQ: 0 }, subs: [{ skuId: "TST-BRK201", grade: "equivalent", note: "Same frame." }] }),
    item("BRK201", 11, { stock: { RFD: 150, MSN: 0, DBQ: 0 } }),
    item("LONE7", 10, { stock: { RFD: 50, MSN: 0, DBQ: 0 } }),
  ],
});

const AT = NOW.toISOString();

function read(text: string): EngineResult {
  return runEngine({ text, receivedAt: AT, customerId: "C-1" }, BOOK);
}

function orderOf(text: string, decisions: Record<string, LineDecision> = {}) {
  const result = read(text);
  const ctx = orderContext(result, AT, DEFAULT_MARGIN_RULES, "C-1", BOOK);
  return { result, ctx, order: workingOrder(result, decisions, ctx) };
}

const messages = (order: ReturnType<typeof orderOf>["order"], n: number) => order.lines[n - 1].issues.map(({ message }) => message);

describe("the same item on two lines", () => {
  it("is taken from one shelf, line by line", () => {
    const { order } = orderOf("Panel A\n200 BRK200\n\nPanel B\n70 BRK200");
    expect(order.lines.map(({ qty, stock }) => [qty, stock!.status, stock!.onHand, stock!.network, stock!.short])).toEqual([
      [200, "in-stock", 263, 303, 0],
      [70, "transfer", 63, 103, 0],
    ]);
    expect(order.lines[1].stock!.taken).toEqual({ qty: 200, lines: [1] });
    expect(order.lines[0].stock!.taken).toBeUndefined();
  });

  it("is short when all of them together are, and the line says where it went", () => {
    const { order } = orderOf("Panel A\n200 BRK200\n\nPanel B\n200 BRK200");
    expect(order.lines[0].ready).toBe(true);
    expect(order.lines[1].stock).toMatchObject({ status: "partial", onHand: 63, network: 103, short: 97 });
    expect(messages(order, 2)).toContain("63 in Rockford, 40 in Madison after line 1, 97 short. Vendor lead time is 4 days.");
    expect(readiness(order).kind).not.toBe("ready");
  });

  it("names every line that comes first when nothing is left", () => {
    const { order } = orderOf("30 LONE7\n\nPanel B\n20 LONE7\n\nPanel C\n10 LONE7");
    expect(messages(order, 3)).toContain("None left after lines 1 and 2, 10 short. Vendor lead time is 4 days.");
  });

  it("counts what stands on the lines now, not what was read", () => {
    const text = "Panel A\n200 BRK200\n\nPanel B\n200 BRK200";
    expect(orderOf(text, { L1: { qty: 50 } }).order.lines[1].stock).toMatchObject({ status: "in-stock", onHand: 213 });
    expect(orderOf(text, { L1: { removed: true } }).order.lines[1].stock).toMatchObject({ status: "in-stock", onHand: 263 });
    expect(orderOf(text, { L1: { skuId: "TST-BRK201" } }).order.lines[1].stock).toMatchObject({ onHand: 263 });
  });
});

describe("a substitute for what is short in sum", () => {
  it("is looked for on the line that comes too late, and quoted", () => {
    const { order, result, ctx } = orderOf("Panel A\n200 BRK200\n\nPanel B\n140 BRK200");
    expect(order.lines[0].offer).toBeNull();
    expect(order.lines[1].offer).toMatchObject({ skuId: "TST-BRK201" });
    expect(recommendedFor(result, {}, "L2", ctx)).toMatchObject({ skuId: "TST-BRK201", inPlaceOf: "TST-BRK200" });
  });

  it("does not take what another line asks for by itself", () => {
    const { order } = orderOf("Panel A\n200 BRK200\n\nPanel B\n140 BRK200\n\nPanel C\n100 BRK201");
    expect(order.lines[1].offer).toBeNull();
    expect(order.lines[2].stock).toMatchObject({ status: "in-stock", onHand: 150 });
  });

  it("is given once: the next line that is short gets what is left", () => {
    const { order, result, ctx } = orderOf("300 BRK200\n\nPanel B\n100 BRK200\n\nPanel C\n100 BRK200");
    const fixed = acceptFixes(result, {}, ctx);
    expect(fixed.L2).toMatchObject({ skuId: "TST-BRK201", approved: true });
    expect(fixed.L3, "50 are left of the substitute, which is no better than the wait").toMatchObject({ acceptShort: true, approved: true });
    expect(fixed.L3.skuId).toBeUndefined();
    const after = workingOrder(result, fixed, ctx);
    expect(readiness(after)).toEqual({ kind: "ready" });
    expect(approveAll(result, {}, ctx)).toMatchObject({ L2: { skuId: "TST-BRK201" }, L3: { acceptShort: true } });
  });

  it("promises on paper what the shelf can keep", () => {
    const { result, ctx } = orderOf("Panel A\n200 LONE7\n\nPanel B\n30 LONE7");
    const quote = buildQuote(result, approveAll(result, {}, ctx), ctx, {
      ...{ id: "Q-1", revision: 1, approvedAt: NOW, by: "Renee", seconds: 1, touches: 1 },
      doc: { id: "paste-1", origin: "paste", channel: "email", title: "x", from: null, receivedAt: AT, text: "" },
    });
    expect(quote.lines.map(({ availability }) => availability)).toEqual(["50 now, 150 in 4 days", "Ships in 4 days"]);
  });
});
