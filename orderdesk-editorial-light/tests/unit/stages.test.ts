import { describe, expect, it } from "vitest";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK, indexBook } from "@/lib/book";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { findRfq, rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import { orderContext, workingOrder } from "@/lib/order";
import { stagesNow } from "@/lib/stages";
import type { LineDecision, StageId } from "@/lib/types";
import { account, item, makeOrder, NOW, type OrderSpec } from "./make-orders";

/** The strip over the lines says what each step found. Once people have decided things, it says what stands now. */

const FOUND = (["stock", "substitute", "margin"] as const).map((id) => ({ id, ms: 0, summary: "as it was read" }));

const said = (spec: OrderSpec, decisions: Record<string, LineDecision> = {}): Partial<Record<StageId, string>> => {
  const { order } = makeOrder("RFQ-1", { ...spec, work: { decisions } });
  return Object.fromEntries(stagesNow({ stages: FOUND }, order).map(({ id, summary }) => [id, summary]));
};

const asked = (status: "waiting" | "approved" | "declined"): LineDecision => ({
  price: 11,
  exception: {
    price: 11,
    reason: "Large job, more to follow",
    status,
    askedBy: "Renee",
    askedAt: NOW.toISOString(),
    ...(status !== "waiting" && { decidedBy: "Dale Brandt", decidedAt: NOW.toISOString() }),
  },
});

describe("what the steps say of the order as it stands", () => {
  it("is what the reading found, as long as nobody has decided anything", () => {
    for (const { id } of RFQS) {
      const doc = rfqToDoc(findRfq(id)!, NOW);
      const result = runEngine({ text: doc.text, from: doc.from, receivedAt: doc.receivedAt }, DEMO_BOOK);
      // Lines that share an item share one shelf, which the reading does not know.
      const items = result.lines.flatMap(({ match }) => match?.skuId ?? []);
      if (new Set(items).size < items.length) continue;
      const order = workingOrder(result, {}, orderContext(result, doc.receivedAt, DEFAULT_MARGIN_RULES, result.header.customerId, DEMO_BOOK));
      expect(stagesNow(result, order).map(({ summary }) => summary), id).toEqual(result.stages.map(({ summary }) => summary));
    }
  });

  it("counts a price under the floor that waits for a manager, and says when it was approved", () => {
    const two: OrderSpec = { lines: [{ qty: 5 }, { mpn: "PLAIN2", qty: 5 }] };
    expect(said(two).margin).toBe("Both clear the floor");
    expect(said(two, { L1: asked("waiting") }).margin).toBe("1 under the floor");
    expect(said(two, { L1: asked("declined") }).margin).toBe("1 under the floor");
    expect(said(two, { L1: asked("approved") }).margin).toBe("1 under the floor, approved");
    expect(said(two, { L1: asked("approved"), L2: { price: 9 } }).margin).toBe("2 under the floor, 1 approved");
  });

  it("leaves out what was left off, and says when that is all", () => {
    const two: OrderSpec = { lines: [{ qty: 5 }, { mpn: "SHORT1", qty: 10 }] };
    expect(said(two)).toMatchObject({ stock: "1 short", substitute: "1 offered", margin: "Both clear the floor" });
    expect(said(two, { L2: { removed: true } })).toMatchObject({ stock: "It is in stock at the branch", substitute: "None needed", margin: "It clears the floor" });
    expect(said(two, { L1: { removed: true }, L2: { removed: true } })).toMatchObject({ stock: "Nothing to check", margin: "Nothing to check" });
  });

  it("counts a substitute that was taken, and a part that is bought in", () => {
    const short: OrderSpec = { lines: [{ mpn: "SHORT1", qty: 10 }, { qty: 5 }] };
    expect(said(short, { L1: { skuId: "TST-PLAIN1", inPlaceOf: "TST-SHORT1" } })).toMatchObject({ stock: "Both in stock at the branch", substitute: "1 used" });
    expect(said(short, { L1: { acceptShort: true } })).toMatchObject({ stock: "1 short", substitute: "1 offered" });
    const sourced = { vendor: "Test Vendor", description: "Relay", mpn: "RLY-9", brand: "Acme", category: "motor-control" as const, uom: "EA" as const, cost: 40, leadDays: 6 };
    expect(said(short, { L1: { sourced } }).stock).toBe("1 special order");
  });

  it("knows that one shelf serves the whole order", () => {
    const book = indexBook({ version: "x", customers: [account("C-1", "Test Mechanical")], skus: [item("BRK200", 10, { stock: { RFD: 263, MSN: 0, DBQ: 0 } })] });
    const result = runEngine({ text: "Panel A\n200 BRK200\n\nPanel B\n200 BRK200", receivedAt: NOW.toISOString(), customerId: "C-1" }, book);
    const order = workingOrder(result, {}, orderContext(result, NOW.toISOString(), DEFAULT_MARGIN_RULES, "C-1", book));
    expect(stagesNow(result, order).find(({ id }) => id === "stock")!.summary).toBe("1 short");
  });
});
