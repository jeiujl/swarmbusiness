import { describe, expect, it } from "vitest";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { indexBook } from "@/lib/book";
import { answeredDecision, applyChange, askedException } from "@/lib/decisions";
import { runEngine } from "@/lib/engine";
import { pricePerSellingUnit, toSellingUnits } from "@/lib/engine/convert";
import { quantity, unitMoney } from "@/lib/format";
import { orderContext, orderTotals, termsOf, workingLine, workingOrder, type OrderContext } from "@/lib/order";
import { checkPrice } from "@/lib/pricing";
import type { BranchId, EngineResult, LineDecision, OrderLine, Sku, SourcedItem } from "@/lib/types";
import { account, DALE, item, RENEE } from "./make-orders";

/** What a price is, what a yes covers and what is taxed, on numbers that can be checked by hand. */

const AT = "2027-01-12T16:30:00.000Z";

const REEL = item("ROMEX-250", 80, { uom: "RL", category: "wire", pack: { qty: 250, unit: "FT", label: "250 ft coil" } });
const FOOT = item("NMB-63", 2, { uom: "FT", category: "wire" });
const BOX = item("NUTS-100", 6, { uom: "BX", pack: { qty: 100, unit: "EA", label: "box of 100" } });
const PLAIN = item("PLAIN1", 10);
const OTHER = item("PLAIN2", 10);
const BOOK = indexBook({
  version: "money",
  customers: [
    account("C-1", "Test Mechanical"),
    account("C-RFD", "Rockford Taxed", { taxExempt: false }),
    account("C-MSN", "Madison Taxed", { taxExempt: false, branch: "MSN" }),
    account("C-DBQ", "Dubuque Taxed", { taxExempt: false, branch: "DBQ" }),
    account("C-MSNX", "Madison Exempt", { branch: "MSN" }),
  ],
  skus: [REEL, FOOT, BOX, PLAIN, OTHER],
});

const read = (text: string, customerId = "C-1") => {
  const result = runEngine(
    { text, from: null, subject: "", receivedAt: AT, customerId, rules: DEFAULT_MARGIN_RULES },
    BOOK,
  );
  return { result, ctx: orderContext(result, AT, DEFAULT_MARGIN_RULES, customerId, BOOK) };
};

/** One line, as the engine would leave it. */
const lineFor = (sku: Sku | null, more: Partial<OrderLine> = {}): OrderLine => ({
  id: "L1",
  source: { start: 0, end: 0, text: "", parts: [] },
  qty: 1,
  written: { qty: 1, unit: null },
  conversion: null,
  requestedPrice: null,
  match: sku ? { skuId: sku.id, confidence: 97, method: "part-number", evidence: [] } : null,
  crossedFrom: null,
  alternatives: [],
  band: sku ? "high" : "none",
  noSubs: false,
  substitute: null,
  issues: [],
  ...more,
});

const ctxFor = (customerId = "C-1", more: Partial<OrderContext> = {}): OrderContext => ({ ...read("", customerId).ctx, ...more });

describe("a yes covers what the manager saw", () => {
  // Breakers for a contract account: a 19% floor, so 10.00 of cost puts it at 12.35.
  const line = lineFor(PLAIN, { qty: 10 });
  const ask = { price: 11, reason: "Year end order" };
  const ctx = ctxFor();
  const allowed = (granted?: number): LineDecision => {
    const asked = applyChange({}, { price: ask.price, exception: askedException(RENEE, ask, AT) });
    const seen = termsOf(workingLine(line, asked, ctx), ctx);
    return answeredDecision({ ...asked, exception: asked.exception! }, { approved: true, granted }, DALE.name, AT, seen);
  };
  const stopOn = (decision: LineDecision, over = ctx) =>
    workingLine(line, decision, over).issues.find(({ severity, code }) => severity === "stop" && code.startsWith("below"))?.message ?? null;
  const dearer = (cost: number) => ({ ...ctx, book: indexBook({ version: "dearer", customers: BOOK.customers, skus: [{ ...PLAIN, cost }] }) });

  it("writes down the item, count, cost, floor and account it was given on", () => {
    expect(allowed().exception!.terms).toEqual({ skuId: PLAIN.id, uom: "EA", qty: 10, cost: 10, floorPrice: 12.35, customerId: "C-1" });
  });

  it("covers the line as it was, and anything better for us", () => {
    expect(stopOn(allowed())).toBeNull();
    expect(stopOn({ ...allowed(), qty: 4 })).toBeNull();
    expect(stopOn({ ...allowed(), price: 11.5 })).toBeNull();
    expect(stopOn(allowed(), dearer(9.8))).toBeNull();
  });

  it("stops again on more of it, and says why", () => {
    expect(stopOn({ ...allowed(), qty: 1000 })).toContain("Dale Brandt allowed $11.00 for 10. This is 1,000.");
  });

  it("stops again when it costs us more, when the floor went up and for another account", () => {
    expect(stopOn(allowed(), dearer(10.4))).toContain("Dale Brandt allowed $11.00 when it cost us $10.00. It now costs $10.40.");
    const rules = { ...ctx.rules, breakers: { ...ctx.rules.breakers, floor: { ...ctx.rules.breakers.floor, contract: 0.25 } } };
    expect(stopOn(allowed(), { ...ctx, rules })).toContain("Dale Brandt allowed $11.00 when our floor was $12.35. It is now $13.34.");
    expect(stopOn(allowed(), ctxFor("C-MSNX"))).toContain("Dale Brandt allowed $11.00 for another account.");
  });

  it("stops under the price that was granted, to a tenth of a cent", () => {
    expect(stopOn({ ...allowed(11.255), price: 11.25 })).toContain("Dale Brandt allowed $11.255. This is $11.25.");
  });

  it("holds a manager's own exception to the same terms", () => {
    const own = applyChange({}, { price: 11, exception: askedException(DALE, ask, AT, termsOf(workingLine(line, {}, ctx), ctx)) });
    expect(stopOn(own)).toBeNull();
    expect(stopOn({ ...own, qty: 1000 })).toContain("This is 1,000.");
  });
});

describe("another item than the one we matched", () => {
  const { result, ctx } = read("2 rolls ROMEX-250 @ 118.00");
  const [line] = result.lines;

  it("reads two rolls at 118 a roll to begin with", () => {
    expect(line).toMatchObject({ qty: 2, requestedPrice: 118, written: { qty: 2, unit: "rolls" } });
  });

  it("never puts a price per roll on something sold by the foot, nor 2 ft for 2 rolls", () => {
    const picked = workingLine(line, { skuId: FOOT.id }, ctx);
    expect(picked.unitPrice).toBe(picked.price!.tierPrice);
    expect(picked.issues.find(({ code }) => code === "qty-unclear")).toMatchObject({
      severity: "stop",
      message: "They asked for 2 rolls, and we sell this by the foot. How long is each?",
    });
    // Once somebody says how much, the question is answered.
    const told = workingLine(line, { skuId: FOOT.id, qty: 500 }, ctx);
    expect(told.qty).toBe(500);
    expect(told.issues.some(({ code }) => code === "qty-unclear")).toBe(false);
  });

  it("keeps the price and the count for an item sold the same way", () => {
    const picked = workingLine(lineFor(PLAIN, { qty: 12, written: { qty: 12, unit: null }, requestedPrice: 14 }), { skuId: OTHER.id }, ctx);
    expect(picked).toMatchObject({ qty: 12, unitPrice: 14 });
  });

  it("counts again from what they wrote", () => {
    const loose = lineFor(PLAIN, { qty: 200, written: { qty: 200, unit: null }, requestedPrice: 0.09 });
    const picked = workingLine(loose, { skuId: BOX.id }, ctx);
    expect(picked.qty).toBe(2);
    expect(picked.unitPrice).toBe(picked.price!.tierPrice);
    expect(picked.issues.find(({ code }) => code === "unit-converted")?.message).toBe("200 pieces is 2 boxes of 100.");
  });

  it("does the same for a part that is bought in", () => {
    const sourced: SourcedItem = { mpn: "X-1", brand: "Elsewhere", description: "CABLE", category: "wire", uom: "FT", cost: 2, vendor: "V", leadDays: 3 };
    const bought = workingLine(line, { sourced }, ctx);
    expect(bought.unitPrice).toBe(bought.price!.tierPrice);
    expect(bought.issues.some(({ code, severity }) => code === "qty-unclear" && severity === "stop")).toBe(true);
  });
});

describe("what a price is", () => {
  it("prints two to four decimals, as many as it needs", () => {
    expect([12, 1.565, 2.345, 0.0745, 16.4449, 1234.5].map(unitMoney)).toEqual(["$12.00", "$1.565", "$2.345", "$0.0745", "$16.4449", "$1,234.50"]);
  });

  it("keeps a price per hundred, per thousand and per foot to four decimals", () => {
    expect(pricePerSellingUnit(FOOT, { value: 2345, per: "THOUSAND", used: [0, 0] })).toBe(2.345);
    expect(pricePerSellingUnit(item("ATC-3", 0.4), { value: 74.5, per: "HUNDRED", used: [0, 0] })).toBe(0.745);
    expect(pricePerSellingUnit(FOOT, { value: 1.565, per: "FT", used: [0, 0] })).toBe(1.565);
  });

  it("offers a named price as it was named, and makes our own prices in whole cents", () => {
    const check = checkPrice({ sku: { ...FOOT, cost: 0.31271 }, qty: 1000, tier: "contract", rules: DEFAULT_MARGIN_RULES, requested: 1.565 });
    expect(check.offered).toBe(1.565);
    for (const price of [check.floorPrice, check.tierPrice]) expect(price).toBeCloseTo(Math.round(price * 100) / 100, 10);
  });

  it("rounds the line total and nothing else", () => {
    const at = (qty: number, price: number) => workingLine(lineFor(FOOT, { qty, written: { qty, unit: "ft" }, requestedPrice: price }), {}, ctxFor()).extended;
    expect([at(2000, 2.345), at(1000, 1.565), at(3, 2.335), at(12.5, 2.35)]).toEqual([4690, 1565, 7.01, 29.38]);
  });
});

describe("how many", () => {
  const sold = (sku: Sku, qty: number) => workingLine(lineFor(sku), { qty }, ctxFor()).qty;

  it("cuts wire, and nothing that comes in one piece", () => {
    expect([sold(PLAIN, 2.5), sold(BOX, 1.2), sold(REEL, 0.4), sold(FOOT, 12.5), sold(FOOT, 12.345)]).toEqual([3, 1, 1, 12.5, 12.35]);
    expect(toSellingUnits(FOOT, 12.5, "FT").qty).toBe(12.5);
    expect(toSellingUnits(PLAIN, 2.5, "EA").qty).toBe(3);
  });

  it("prints it as it is", () => {
    expect([12, 12.5, 12.35, 2500].map(quantity)).toEqual(["12", "12.5", "12.35", "2,500"]);
  });
});

describe("sales tax on delivery", () => {
  const totals = (customerId: string, delivery: "delivery" | "will-call" = "delivery") => {
    const { result, ctx } = read("10 PLAIN1", customerId);
    const asked: EngineResult = { ...result, header: { ...result.header, delivery } };
    return orderTotals(workingOrder(asked, {}, ctx).lines, asked, ctx.customer);
  };
  const cents = (value: number) => Math.round((value + 1e-9) * 100) / 100;
  const RATES: [string, BranchId, number, boolean][] = [
    ["C-RFD", "RFD", 0.0875, false],
    ["C-MSN", "MSN", 0.055, true],
    ["C-DBQ", "DBQ", 0.07, false],
  ];

  it.each(RATES)("%s, from %s", (customerId, _branch, rate, onDelivery) => {
    const { subtotal, freight, tax, total } = totals(customerId);
    expect(freight).toBe(35);
    expect(tax).toBe(cents((subtotal + (onDelivery ? freight : 0)) * rate));
    expect(total).toBe(cents(subtotal + freight + tax));
  });

  it("leaves an exempt account exempt, and has nothing to add at the counter", () => {
    expect(totals("C-MSNX").tax).toBe(0);
    const pickup = totals("C-MSN", "will-call");
    expect(pickup.tax).toBe(cents(pickup.subtotal * 0.055));
  });
});

describe("a part bought in that we stock ourselves", () => {
  const typed = (more: Partial<SourcedItem>): SourcedItem => ({
    mpn: "plain 1",
    brand: "TEST",
    description: "BREAKER",
    category: "wire",
    uom: "EA",
    cost: 4,
    vendor: "Elsewhere",
    leadDays: 3,
    ...more,
  });
  const costOf = (sourced: SourcedItem) => workingLine(lineFor(null, { written: { qty: 1, unit: null } }), { sourced }, ctxFor()).price!.cost;

  it("rests the floor on the higher of the two costs", () => {
    expect(costOf(typed({}))).toBe(10);
    expect(costOf(typed({ mpn: "PLAIN-1", cost: 12 }))).toBe(12);
    // A maker's name is one person's word. Our number is enough.
    expect(costOf(typed({ brand: "Somebody else" }))).toBe(10);
    expect(costOf(typed({ mpn: "PLAIN-10" }))).toBe(4);
  });

  it("goes by our own category for it", () => {
    expect(workingLine(lineFor(null), { sourced: typed({}) }, ctxFor()).sku!.category).toBe("breakers");
  });
});
