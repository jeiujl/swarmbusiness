import { describe, expect, it } from "vitest";
import { briefOf, choicesFor, needsALook, openQuestions, wordingOf } from "@/components/inbox/run/questions";
import { linesOf, questionsOn, settledOn } from "@/components/order/line-view";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { nextStepLabel } from "@/lib/labels";
import { confirmation, recommendedFor } from "@/lib/order";
import { checkPrice, isFarAbove } from "@/lib/pricing";
import type { LineDecision } from "@/lib/types";
import { item, makeOrder, RENEE, type LineSpec } from "./make-orders";

/**
 * A price they wrote that is far above ours is a slip more often than an offer:
 * a point that moved, or what the whole row comes to. It is asked about before
 * it goes out, the way one under the floor is.
 */

/** Contract pricing on something that costs $10.00. */
const OURS = 13.52;
const wrote = (asked: number, more: Partial<LineSpec> = {}): LineSpec => ({ mpn: "PLAIN1", qty: 4, asked, ...more });
const orderOf = (lines: LineSpec[], decisions: Record<string, LineDecision> = {}, more = {}) => makeOrder("RFQ-1", { lines, work: { decisions }, ...more });
const above = (asked: number, more: Partial<Parameters<typeof checkPrice>[0]> = {}) =>
  isFarAbove(checkPrice({ sku: item("PLAIN1", 10), qty: 4, tier: "contract", rules: DEFAULT_MARGIN_RULES, requested: asked, ...more }));

describe("a price far above ours", () => {
  it("starts at one and a half times what this account pays", () => {
    expect(above(OURS * 1.5)).toBe(true);
    expect(above(OURS * 1.5 - 0.01)).toBe(false);
    expect(above(OURS)).toBe(false);
    expect(above(9)).toBe(false);
  });

  it("goes by what they paid last, unless that no longer clears the floor", () => {
    expect(above(20, { lastPaid: 13 })).toBe(true);
    expect(above(20, { lastPaid: 14 })).toBe(false);
    expect(above(20, { lastPaid: 8 }), "today's price is ours then").toBe(false);
  });

  it("is nobody's slip when they named none", () => {
    expect(above(0, { requested: null, lastPaid: 60 })).toBe(false);
  });
});

describe("on an order", () => {
  const SLIP = wrote(135.2);

  it("is asked about, and holds the order until somebody says which price it is", () => {
    const open = orderOf([SLIP]);
    const [view] = linesOf(open);
    expect(view.line.unitPrice, "nothing is changed behind their back").toBe(135.2);
    expect(questionsOn(view)).toEqual([
      { kind: "price", issue: { code: "above-price", severity: "check", message: "They wrote $135.20, our price is $13.52." } },
    ]);
    expect(open.readiness).toEqual({ kind: "look", lineIds: ["L1"] });
    expect(nextStepLabel(open.readiness, open.order)).toBe("Check line 1");
  });

  it("says so when it is what the row comes to", () => {
    const [view] = linesOf(orderOf([wrote(54.08)]));
    expect(questionsOn(view)[0].issue.message).toBe("They wrote $54.08, our price is $13.52. That is what 4 come to.");
  });

  it("is settled by our price, by theirs, or by another, and says which", () => {
    const after = (decision: LineDecision) => {
      const open = orderOf([SLIP], { L1: decision });
      const [view] = linesOf(open);
      return { readiness: open.readiness.kind, unitPrice: view.line.unitPrice, questions: questionsOn(view), settled: settledOn(view).map(({ text }) => text) };
    };
    expect(after({ price: OURS })).toEqual({ readiness: "ready", unitPrice: OURS, questions: [], settled: ["At our price. They wrote $135.20."] });
    expect(after({ price: 135.2 })).toEqual({ readiness: "ready", unitPrice: 135.2, questions: [], settled: ["Kept at $135.20, as they wrote. Our price is $13.52."] });
    expect(after({ price: 15 })).toEqual({ readiness: "ready", unitPrice: 15, questions: [], settled: ["Price set to $15.00. It was $135.20."] });
    expect(after({ approved: true }), "somebody said yes to the line as it stands").toMatchObject({ readiness: "ready", unitPrice: 135.2, questions: [] });
  });

  it("takes our price when somebody accepts the line in one press", () => {
    const { result, ctx } = orderOf([SLIP]);
    expect(recommendedFor(result, {}, "L1", ctx)).toEqual({ price: OURS });
  });

  it("is asked in the morning run as well, and never settled for a whole group at once", () => {
    const [question] = openQuestions(orderOf([SLIP]), RENEE);
    expect(question).toMatchObject({ kind: "above", group: "items" });
    expect(wordingOf(question)).toEqual({ title: "Which price is it?", detail: "They wrote $135.20, our price is $13.52." });
    expect(briefOf(question)).toBe("$135.20, ours $13.52");
    expect(choicesFor(question, RENEE).map(({ label, act }) => [label, "change" in act ? act.change.price : act.do])).toEqual([
      ["Use our price, $13.52", 13.52],
      ["Keep $135.20", 135.2],
      ["Another price", "type"],
    ]);
    expect(needsALook(question)).toBe("They may mean the price they wrote");
  });

  it("waits for the item, and a yes to that is no yes to the price", () => {
    const open = orderOf([wrote(135.2, { band: "check" })]);
    const [view] = linesOf(open);
    expect(questionsOn(view).map(({ kind }) => kind)).toEqual(["check"]);
    const yes = confirmation(view.line);
    const [after] = linesOf(orderOf([wrote(135.2, { band: "check" })], { L1: yes }));
    expect(questionsOn(after).map(({ kind }) => kind)).toEqual(["price"]);
  });

  it("is no matter once the item is another one, or the price is for something else", () => {
    const [view] = linesOf(orderOf([SLIP], { L1: { skuId: "TST-PLAIN2" } }));
    expect(view.line.price).toMatchObject({ offered: 135.2 });
    expect(questionsOn(view), "that is what this one costs").toEqual([]);
  });
});
