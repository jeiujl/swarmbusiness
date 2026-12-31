import { describe, expect, it } from "vitest";
import { acceptFixes, approveAll, buildQuote, canApprove, quotable, readiness, recommendedDecision, workingOrder, type Decisions } from "@/lib/order";
import type { LeftOff } from "@/lib/types";
import { makeOrder, NOW, type LineSpec } from "./make-orders";

/** A line their own words took off again: it stays in sight, sells nothing, and waits for a person. */

const scratched: LeftOff = { start: 40, end: 58, text: "scratch the PLAIN2", how: "taken-back" };
const ORDER: LineSpec[] = [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 2, leftOff: scratched }];

function stand(lines: LineSpec[], decisions: Decisions = {}) {
  const open = makeOrder("P-1", { lines, work: { decisions } });
  const order = workingOrder(open.result, decisions, open.ctx);
  return { ...open, order, state: readiness(order) };
}

const filed = (lines: LineSpec[], decisions: Decisions) => {
  const { result, ctx, doc } = stand(lines, decisions);
  return buildQuote(result, decisions, ctx, { id: "Q-1", revision: 1, doc, approvedAt: NOW, by: "Renee Kowalczyk", seconds: 10, touches: 1 });
};

describe("a line they took back", () => {
  it("is off the order, and holds it until somebody has answered", () => {
    const { order, state } = stand(ORDER);
    expect(order.lines.map(({ removed, leftOff }) => [removed, leftOff])).toEqual([[false, null], [true, scratched]]);
    expect(state).toEqual({ kind: "look", lineIds: ["L2"] });
    expect(canApprove(state)).toBe(false);
  });

  it("is sold to nobody and counted nowhere", () => {
    const { order } = stand(ORDER);
    expect(quotable(order.lines).map(({ id }) => id)).toEqual(["L1"]);
    expect(order.totals).toMatchObject({ lines: 1, subtotal: order.lines[0].extended });
  });

  it("holds the order also when nothing else is on it", () => {
    expect(stand([ORDER[1]]).state).toEqual({ kind: "look", lineIds: ["L1"] });
    expect(stand([ORDER[1]], { L1: { removed: true } }).state).toEqual({ kind: "empty" });
  });

  it("stands among the lines to look at in the order they were written", () => {
    const lines: LineSpec[] = [ORDER[1], { mpn: "PLAIN1", band: "check" }, { ...ORDER[1], text: "3 PLAIN2" }, { mpn: null, text: "2 of those", issues: [{ code: "no-match", severity: "stop", message: "They do not say which one. Several items fit." }] }];
    expect(stand(lines).state).toEqual({ kind: "look", lineIds: ["L1", "L2", "L3"] });
  });

  it("leaves with a person who agrees", () => {
    const { order, state } = stand(ORDER, { L2: { removed: true } });
    expect(order.lines[1]).toMatchObject({ removed: true, leftOff: null });
    expect(state).toEqual({ kind: "ready" });
  });

  it("comes back whole when a person puts it back", () => {
    const { order, state } = stand(ORDER, { L2: { removed: false } });
    expect(order.lines[1]).toMatchObject({ removed: false, leftOff: null, qty: 2, ready: true });
    expect(order.totals.lines).toBe(2);
    expect(state).toEqual({ kind: "ready" });
  });

  it("is signed by nobody who approves the rest", () => {
    const short: LineSpec[] = [{ mpn: "SHORT1", qty: 6 }, { mpn: "SHORT1", qty: 9, leftOff: scratched }];
    const { result, order, ctx } = stand(short);
    expect(order.lines[1].issues).not.toEqual([]);
    expect(acceptFixes(order, result, {}, ctx)).not.toHaveProperty("L2");
    expect(approveAll(result, {}, ctx).L2).toEqual({});
    expect(approveAll(result, { L2: { removed: false } }, ctx).L2).toMatchObject({ approved: true });
    // What we would do about it is nothing, as long as they do not want it.
    expect(recommendedDecision(result.lines[1], {}, ctx)).toEqual({});
  });
});

describe("what the filed quote says of it", () => {
  const OWN: LineSpec[] = [...ORDER, { mpn: "PLAIN1", qty: 7, text: "7 more PLAIN1" }];

  it("is that they took it off, and not that we did", () => {
    const { notQuoted, lines } = filed(OWN, { L2: { removed: true }, L3: { removed: true } });
    expect(lines).toHaveLength(1);
    expect(notQuoted).toEqual([
      { text: "2 PLAIN2", reason: "You took this off" },
      { text: "7 more PLAIN1", reason: "Left off at approval" },
    ]);
  });

  it("is nothing special once it is back", () => {
    const { notQuoted, lines } = filed(ORDER, { L2: { removed: false } });
    expect(lines).toHaveLength(2);
    expect(notQuoted).toEqual([]);
  });
});
