import { describe, expect, it } from "vitest";
import { buildQuote, decided, picked, recommendedFor, workingLine } from "@/lib/order";
import type { LineDecision } from "@/lib/types";
import { BOOK, makeOrder, NOW, type LineSpec } from "./make-orders";

/**
 * "In place of" is a promise to the customer: you asked for that, and get this.
 * It is only true where nobody doubted what they asked for. Where we asked
 * "which one?", the answer is what they meant, and replaces nothing.
 */

const lineOf = (spec: LineSpec, decision: LineDecision = {}) => makeOrder("RFQ-1", { lines: [spec], work: { decisions: { L1: decision } } });
const SHORT: LineSpec = { mpn: "SHORT1", qty: 10 };
const GUESS: LineSpec = { ...SHORT, qty: 1, band: "check" };

const filed = ({ result, work, ctx, doc }: ReturnType<typeof lineOf>) =>
  buildQuote(result, work.decisions, ctx, { id: "Q-1", revision: 1, doc, approvedAt: NOW, by: "Renee", seconds: 1, touches: 1 });

describe("a substitute", () => {
  it("is one when the item was certain and somebody took what is on file for it", () => {
    const open = lineOf(SHORT, { skuId: "TST-PLAIN1" });
    expect(open.order.lines[0].substituted).toMatchObject({ skuId: "TST-PLAIN1", inPlaceOf: "TST-SHORT1", grade: "direct" });
    expect(filed(open).lines[0].substitution).toEqual({ kind: "stand-in", note: "In place of Test SHORT1. Same frame." });
  });

  it("is none when the item was a question, whatever is on file", () => {
    for (const band of ["check", "low"] as const) {
      const open = lineOf({ ...GUESS, band }, { skuId: "TST-PLAIN1" });
      expect(open.order.lines[0].substituted).toBeNull();
      expect(filed(open).lines[0].substitution).toBeUndefined();
    }
  });

  it("is one for an item that was confirmed first, or picked, and then replaced because it is short", () => {
    const { result, ctx } = lineOf({ ...GUESS, qty: 10 });
    const fix = recommendedFor(result, { L1: { approved: true } }, "L1", ctx);
    expect(fix).toMatchObject({ skuId: "TST-PLAIN1", inPlaceOf: "TST-SHORT1" });
    expect(workingLine(result.lines[0], fix, ctx).substituted).toMatchObject({ inPlaceOf: "TST-SHORT1" });

    const picked = lineOf({ mpn: "PLAIN2", qty: 10, band: "low", alternatives: ["SHORT1"] }, { skuId: "TST-SHORT1" });
    const [now] = picked.order.lines;
    expect(now.offer, "the offer is for the item that was picked").toMatchObject({ skuId: "TST-PLAIN1" });
    const after = recommendedFor(picked.result, picked.work.decisions, "L1", picked.ctx);
    expect(workingLine(picked.result.lines[0], after, picked.ctx).substituted).toMatchObject({ inPlaceOf: "TST-SHORT1" });
  });

  it("offers nothing further once it stands in", () => {
    expect(lineOf(SHORT, { skuId: "TST-PLAIN1" }).order.lines[0].offer).toBeNull();
  });

  it("is what picking the one on offer means, once nobody doubts the item", () => {
    expect(picked(lineOf(SHORT).order.lines[0], "TST-PLAIN1")).toEqual({ skuId: "TST-PLAIN1", inPlaceOf: "TST-SHORT1" });
    expect(picked(lineOf({ ...GUESS, qty: 10 }).order.lines[0], "TST-PLAIN1")).toEqual({ skuId: "TST-PLAIN1", sourced: undefined });
    expect(picked(lineOf(SHORT).order.lines[0], "TST-PLAIN2")).toEqual({ skuId: "TST-PLAIN2", sourced: undefined });
  });

  it("is over when another item is picked", () => {
    const { result } = lineOf(GUESS);
    const taken: LineDecision = { skuId: "TST-PLAIN1", inPlaceOf: "TST-SHORT1" };
    expect(decided(result.lines[0], taken, { skuId: "TST-PLAIN2" }, BOOK).inPlaceOf).toBeUndefined();
    expect(decided(result.lines[0], taken, { qty: 3 }, BOOK).inPlaceOf).toBe("TST-SHORT1");
  });
});
