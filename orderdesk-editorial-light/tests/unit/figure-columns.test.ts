import { describe, expect, it } from "vitest";
import { figureColumns } from "@/components/order/figure-columns";
import { makeOrder, type LineSpec } from "./make-orders";

const columnsOf = (...lines: LineSpec[]) => {
  const style = figureColumns(makeOrder("P-1", { lines }).order.lines) as Record<string, string>;
  return Object.fromEntries(Object.entries(style).map(([name, value]) => [name, parseFloat(value)]));
};

describe("room for the figures of an order", () => {
  it("grows with the widest figure of any line", () => {
    const few = columnsOf({ qty: 4 });
    const many = columnsOf({ qty: 4 }, { qty: 12_500 });
    expect(many["--qty"]).toBeGreaterThan(few["--qty"]);
    expect(many["--amount"]).toBeGreaterThan(few["--amount"]);
    expect(many["--price"]).toBe(few["--price"]);
  });

  it("has nothing to say about an order without lines", () => {
    expect(columnsOf()).toEqual({ "--qty": 0, "--stock": 0, "--price": 0, "--amount": 0 });
  });
});
