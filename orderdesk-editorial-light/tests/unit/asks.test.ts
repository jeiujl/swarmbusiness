import { describe, expect, it } from "vitest";
import { asksOn, byNeed } from "@/lib/asks";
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
