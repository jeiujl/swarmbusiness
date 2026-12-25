import { describe, expect, it } from "vitest";
import { answeredDecision, applyChange, askedException } from "@/lib/decisions";
import type { LineDecision, PriceException } from "@/lib/types";

/** The rules that the screens and the API share for what a person decides about a line. */

const REP = { name: "Renee Aguilar", role: "rep" } as const;
const MANAGER = { name: "Dale Brandt", role: "manager" } as const;
const AT = "2026-12-25T15:00:00.000Z";
const waiting = (change: Partial<PriceException> = {}): PriceException => ({
  ...askedException(REP, { price: 9.5, reason: "Matching a local bid" }, AT),
  ...change,
});

describe("a choice about a line", () => {
  it("adds to what was decided before", () => {
    expect(applyChange(undefined, { qty: 4 })).toEqual({ qty: 4 });
    expect(applyChange({ qty: 4, acceptShort: true }, { price: 9 })).toEqual({ qty: 4, acceptShort: true, price: 9 });
  });

  it("can be taken back", () => {
    expect(applyChange({ qty: 4, removed: true }, { removed: undefined })).toEqual({ qty: 4 });
  });

  it("drops what was agreed for the old item when another one takes its place", () => {
    const before: LineDecision = { qty: 4, price: 9, approved: true, acceptShort: true, exception: waiting() };
    expect(applyChange(before, { skuId: "SPO-C-163-S" })).toEqual({ qty: 4, skuId: "SPO-C-163-S" });
    // Back to the item the engine picked is another item too.
    expect(applyChange({ ...before, skuId: "X" }, { skuId: undefined })).toEqual({ qty: 4 });
    // What comes along with the new item counts for it.
    expect(applyChange(before, { skuId: "SPO-C-163-S", approved: true, price: 12 })).toEqual({
      qty: 4,
      skuId: "SPO-C-163-S",
      approved: true,
      price: 12,
    });
  });

  it("leaves the old decision as it was", () => {
    const before: LineDecision = { qty: 4, price: 9 };
    applyChange(before, { skuId: "X" });
    expect(before).toEqual({ qty: 4, price: 9 });
  });
});

describe("a price under the floor", () => {
  it("waits for a manager, unless a manager asks", () => {
    expect(waiting()).toEqual({
      price: 9.5,
      reason: "Matching a local bid",
      askedBy: "Renee Aguilar",
      askedAt: AT,
      status: "waiting",
    });
    expect(askedException(MANAGER, { price: 9.5, reason: "Year end" }, AT)).toMatchObject({
      status: "approved",
      decidedBy: "Dale Brandt",
      decidedAt: AT,
    });
  });

  it("is on the line once a manager says yes, at what was asked or at what was granted", () => {
    const decision = { qty: 40, price: 11, exception: waiting() };
    const yes = answeredDecision(decision, { approved: true }, MANAGER.name, AT);
    expect(yes).toMatchObject({ qty: 40, price: 9.5, exception: { status: "approved", decidedBy: "Dale Brandt" } });
    const less = answeredDecision(decision, { approved: true, granted: 10, note: "Not lower than 10" }, MANAGER.name, AT);
    expect(less).toMatchObject({ price: 10, exception: { price: 9.5, granted: 10, note: "Not lower than 10" } });
  });

  it("stays off the line when the answer is no", () => {
    const no = answeredDecision({ price: 11, exception: waiting() }, { approved: false, note: "Too low" }, MANAGER.name, AT);
    expect(no).toMatchObject({ price: 11, exception: { status: "declined", note: "Too low" } });
    expect(answeredDecision({ exception: waiting() }, { approved: false }, MANAGER.name, AT).price).toBeUndefined();
  });
});
