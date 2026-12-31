import { beforeEach, describe, expect, it } from "vitest";
import { linesOf, questionsOn } from "@/components/order/line-view";
import { choicesFor, openQuestions, wordingOf } from "@/components/inbox/run/questions";
import { indexBook } from "@/lib/book";
import { pastedDoc } from "@/lib/documents";
import { nextStepLabel, readinessLabel } from "@/lib/labels";
import { acceptFixes, canApprove, confirmation, decided, readiness, workingOrder } from "@/lib/order";
import { openOrder, useDesk } from "@/lib/store";
import type { Issue, LineDecision } from "@/lib/types";
import { BOOK, DALE, makeOrder, RENEE, type OrderSpec } from "./make-orders";

/**
 * "When it is not sure, it says so and asks." What was read and is not certain
 * holds an order until a person has said yes to it or changed it.
 */

const doubt = (code: Issue["code"], message = "Is it?"): Issue => ({ code, severity: "check", message });
const DOUBTS: Issue["code"][] = ["low-confidence", "qty-unclear", "unit-converted", "duplicate"];

const after = (spec: OrderSpec, decisions: Record<string, LineDecision>) => makeOrder("P-1", { ...spec, work: { decisions } });

describe("a line that is not certain", () => {
  it.each(DOUBTS)("holds the order until somebody says yes: %s", (code) => {
    const spec: OrderSpec = { lines: [{ qty: 3 }, { mpn: "PLAIN2", qty: 5, issues: [doubt(code)] }] };
    const { order, readiness: state } = makeOrder("P-1", spec);
    expect(state).toEqual({ kind: "look", lineIds: ["L2"] });
    expect(canApprove(state)).toBe(false);
    expect([readinessLabel(state), nextStepLabel(state, order)]).toEqual(["1 line to check", "Check line 2"]);

    expect(after(spec, { L2: { approved: true } }).readiness).toEqual({ kind: "ready" });
  });

  it("is settled by another quantity when it was about how many", () => {
    for (const code of DOUBTS.slice(1)) {
      expect(after({ lines: [{ qty: 3, issues: [doubt(code)] }] }, { L1: { qty: 4 } }).readiness.kind).toBe("ready");
    }
    const item = after({ lines: [{ qty: 3, issues: [doubt("low-confidence")] }] }, { L1: { qty: 4 } });
    expect(item.readiness.kind).toBe("look");
  });

  it("keeps a rounded count as something to know", () => {
    const { order } = after({ lines: [{ issues: [doubt("unit-converted", "250 is 2.5 boxes, so 3 boxes.")] }] }, { L1: { approved: true } });
    expect(order.lines[0].issues).toEqual([{ code: "unit-converted", severity: "info", message: "250 is 2.5 boxes, so 3 boxes." }]);
    expect(order.lines[0].approved).toBe(true);
  });

  it("is one question, and stock and price wait for its answer", () => {
    const open = makeOrder("P-1", { lines: [{ mpn: "SHORT1", qty: 6, issues: [doubt("low-confidence", "Is it this?"), doubt("qty-unclear", "This many?")] }] });
    const [view] = linesOf(open);
    expect(questionsOn(view)).toMatchObject([{ kind: "check", issue: { message: "Is it this? This many?" } }]);
  });

  it("is asked about in the morning run, the item before the count", () => {
    const spec: OrderSpec = { lines: [{ mpn: "PLAIN2", qty: 6, issues: [doubt("low-confidence", "Is it this?"), doubt("qty-unclear", "This many?")] }] };
    const [item] = openQuestions(makeOrder("P-1", spec), RENEE);
    expect(item.kind).toBe("match");
    expect(wordingOf(item).title).toBe("Is it this one?");
    const [yes] = choicesFor(item, RENEE);
    expect(yes.act).toEqual({ do: "decide", change: { skuId: "TST-PLAIN2", sourced: undefined } });

    const [count] = openQuestions(after(spec, { L1: { skuId: "TST-PLAIN2" } }), RENEE);
    expect([count.kind, wordingOf(count).detail]).toEqual(["quantity", "This many?"]);
    expect(openQuestions(after(spec, { L1: { skuId: "TST-PLAIN2", qty: 6 } }), RENEE)).toEqual([]);
  });
});

describe("saying yes on the workbench", () => {
  const desk = useDesk.getState;
  const openOf = (id: string) => openOrder(desk(), id)!;
  let next = 1;
  const put = (text: string) => {
    const doc = { ...pastedDoc(text, new Date()), id: `check-${next++}` };
    desk().open(doc);
    desk().setCustomer(doc.id, "C-1");
    return doc.id;
  };

  const sayYes = (id: string) => desk().decide(id, "L1", confirmation(openOf(id).order.lines[0]));

  beforeEach(() => {
    desk().resetDemo();
    desk().setBook(indexBook(BOOK));
  });

  it("settles the doubt, and leaves the fix to be asked about", () => {
    const id = put("600 SHORT1");
    expect(openOf(id).readiness.kind).toBe("look");
    expect(desk().approveOrder(id)).toBeNull();

    sayYes(id);
    expect(openOf(id).readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: [] });
    expect(questionsOn(linesOf(openOf(id))[0]).map(({ kind }) => kind)).toEqual(["stock"]);
    expect(openOf(id).order.lines[0]).toMatchObject({ qty: 600, approved: false });
  });

  it("does not come back when the stand-in is taken", () => {
    const id = put("600 SHORT1");
    sayYes(id);
    desk().decide(id, "L1", { skuId: "TST-PLAIN1" });
    const [line] = openOf(id).order.lines;
    expect(line).toMatchObject({ qty: 600, sku: { mpn: "PLAIN1" } });
    expect(line.issues.filter(({ severity }) => severity === "check")).toEqual([]);
  });

  it("files nothing that nobody looked at, one by one or many at once", () => {
    const [sure, unsure] = [put("2 PLAIN1"), put("1200 PLAIN1")];
    expect(desk().approveMany([sure, unsure], 10).map(({ lines }) => lines[0].qty)).toEqual([2]);
    expect(openOf(unsure).work.approved).toBe(false);
  });
});

describe("picking the item a line has already", () => {
  it("takes back nothing that was agreed for it", () => {
    const { result } = makeOrder("P-1", { lines: [{ mpn: "PLAIN1", qty: 2, band: "check" }] });
    const before: LineDecision = { price: 11, exception: { price: 11, reason: "x", askedBy: "R", askedAt: "", status: "waiting" } };
    expect(decided(result.lines[0], before, { skuId: "TST-PLAIN1", sourced: undefined }, BOOK)).toEqual({ ...before, skuId: "TST-PLAIN1", sourced: undefined });
    expect(decided(result.lines[0], before, { skuId: "TST-PLAIN2" }, BOOK).price).toBeUndefined();
  });
});

describe("fixes beside a line that waits for a manager", () => {
  const waiting: LineDecision = { price: 11, exception: { price: 11, reason: "x", askedBy: RENEE.name, askedAt: "", status: "waiting" } };
  const spec: OrderSpec = { lines: [{ mpn: "PLAIN1", qty: 2 }, { mpn: "SHORT1", qty: 6 }] };

  it("can be accepted meanwhile, and the order is filed after the answer", () => {
    const { result, ctx, work, order, readiness: state } = after(spec, { L1: waiting });
    expect(state).toEqual({ kind: "fixes", count: 1, waiting: ["L1"], without: [] });
    expect(canApprove(state)).toBe(false);
    expect(nextStepLabel(state, order)).toBe("Accept 1 fix");

    const decisions = acceptFixes(result, work.decisions, ctx);
    expect(decisions.L1).toEqual(waiting);
    const now = workingOrder(result, decisions, ctx);
    expect(now.lines[1]).toMatchObject({ approved: true, ready: true });
    expect(readiness(now)).toEqual({ kind: "waiting", lineIds: ["L1"] });
  });

  it("leaves the order with the rep, and shows a manager the price", () => {
    const open = after(spec, { L1: waiting });
    expect(openQuestions(open, RENEE).map(({ kind }) => kind)).toEqual(["stock"]);
    expect(openQuestions(open, DALE).map(({ kind }) => kind)).toEqual(["allow", "stock"]);
  });
});
