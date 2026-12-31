import { describe, expect, it } from "vitest";
import { asksOn, askedBefore, askedLabel, byNeed, type Ask } from "@/lib/asks";
import type { LineDecision } from "@/lib/types";
import { makeOrder } from "./make-orders";

const ask = (id: string, at: string, answered?: string) =>
  asksOn(
    makeOrder(id, {
      lines: [{ asked: 11 }],
      work: {
        decisions: {
          L1: {
            price: 11,
            exception: {
              price: 11,
              reason: "Match a quote",
              askedBy: "Renee",
              askedAt: `2026-01-12T${at}:00-06:00`,
              ...(answered
                ? { status: "declined", decidedBy: "Dale", decidedAt: `2026-01-12T${answered}:00-06:00` }
                : { status: "waiting" }),
            },
          },
        },
      },
    }),
  );

describe("asks for a price", () => {
  it("start with the one that was sent last, and with the last answer among those that are answered", () => {
    const asks = [ask("RFQ-1", "08:05"), ask("RFQ-2", "07:00", "09:30"), ask("RFQ-3", "10:32"), ask("RFQ-4", "07:10", "10:00")].flat();
    expect(asks.sort(byNeed).map(({ docId }) => docId)).toEqual(["RFQ-3", "RFQ-1", "RFQ-4", "RFQ-2"]);
  });
});

describe("how often an account has asked before", () => {
  const decision = (at: string, status: "waiting" | "approved" | "declined"): LineDecision => ({
    price: 11,
    exception: { price: 11, reason: "Match a quote", askedBy: "Renee", askedAt: `2026-01-12T${at}:00-06:00`, status },
  });
  const order = (id: string, decisions: Record<string, LineDecision>, customerId = "C-1") =>
    asksOn(makeOrder(id, { customerId, lines: [{ asked: 11 }, { asked: 11 }, { asked: 11 }], work: { decisions } }));

  const now = order("RFQ-9", { L1: decision("10:00", "waiting"), L2: decision("10:01", "waiting"), L3: decision("10:02", "waiting") });

  it("leaves out the other lines of the same request", () => {
    expect(now).toHaveLength(3);
    for (const ask of now) expect(askedBefore(now, ask)).toEqual([]);
  });

  it("counts a request once, whatever it asked for, and only what came before", () => {
    const asks = [
      ...now,
      ...order("RFQ-1", { L1: decision("08:00", "approved"), L2: decision("08:01", "declined") }),
      ...order("RFQ-2", { L1: decision("09:00", "declined") }),
      ...order("RFQ-3", { L1: decision("11:00", "approved") }),
      ...order("RFQ-4", { L1: decision("07:00", "approved") }, "C-2"),
    ];
    const before = askedBefore(asks, now[2]);
    expect(before.map((request) => request.map(({ id }) => id))).toEqual([["RFQ-2:L1"], ["RFQ-1:L1", "RFQ-1:L2"]]);
  });

  it("says how often, and what came of it", () => {
    const said = (...earlier: Ask[][]) => askedLabel(askedBefore([...now, ...earlier.flat()], now[0]));
    const yes = order("RFQ-1", { L1: decision("08:00", "approved") });
    const no = order("RFQ-2", { L1: decision("09:00", "declined") });
    expect(said(yes)).toBe("Once, approved");
    expect(said(no)).toBe("Once, declined");
    expect(said(order("RFQ-1", { L1: decision("08:00", "approved"), L2: decision("08:01", "declined") }))).toBe("Once, approved in part");
    expect(said(order("RFQ-1", { L1: decision("08:00", "waiting") }))).toBe("Once, still waiting");
    expect(said(yes, no)).toBe("2 times, 1 approved");
    expect(said(no, order("RFQ-3", { L1: decision("08:00", "declined") }))).toBe("2 times, none approved");
  });

  it("does not take everybody without an account for one of them", () => {
    const nobody = order("RFQ-5", { L1: decision("08:00", "approved") }, null as unknown as string);
    const again = order("RFQ-6", { L1: decision("09:00", "waiting") }, null as unknown as string);
    expect(askedBefore([...nobody, ...again], again[0])).toEqual([]);
  });
});
