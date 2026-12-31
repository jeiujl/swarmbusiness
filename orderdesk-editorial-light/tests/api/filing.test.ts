import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Quote, QuoteEvent, QuoteLine } from "@/lib/types";
import { organizations } from "@/server/db/schema";
import { BREAKER, CAPACITOR, HARLAN, MANAGER, OXBOW, REFRIGERANT, REP, SCARCE_CAPACITOR } from "./support/book";
import { addUp, at, draftQuote, nextMinute, type Draft } from "./support/quote";
import {
  expectProblem,
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Answer,
  type Client,
  type OrderBody,
  type PageBody,
  type QuoteBody,
  type Shop,
  type TestServer,
} from "./support/server";

/** Quotes that were approved in a browser: what the server takes over, and what it works out for itself. */

let server: TestServer;
let shop: Shop;
/** Keys of their own, for a rep and for a manager. */
let ana: Client;
let lou: Client;

beforeAll(async () => {
  server = await startServer();
  shop = await openShop(server.db);
  [ana, lou] = await Promise.all([shop.as({ personId: REP.id }), shop.as({ personId: MANAGER.id })]);
});
afterAll(() => server.close());

/** Bought in: the server has never heard of it. */
const BOUGHT_IN: Partial<QuoteLine> = {
  skuId: "SPECIAL-L1",
  mpn: "E-2210",
  brand: "Elsewhere",
  description: "SPECIAL ENCLOSURE",
  vendor: "Elsewhere Supply",
  category: "disconnects",
};

const store = (client: Client, quote: object) => client.post<QuoteBody>("/quotes", quote);
const ALLOWED = { reason: "He said yes on the phone.", approvedBy: MANAGER.name };
const auditOf = async (targetId: string) =>
  (await shop.api.get<PageBody<{ action: string; by: string; detail: Record<string, unknown> }>>(`/audit-log?targetId=${targetId}`)).body.data;

describe("a price under the floor", () => {
  const CHEAP = { unitPrice: 7, exception: ALLOWED };

  it("is not filed for a rep, whatever names and figures come along", async () => {
    const plain = expectProblem(await store(ana, draftQuote("Q-6001", { line: { unitPrice: 7 } })), 403, "manager-required");
    expect(plain.detail).toBe("Line 1, QO120, is at $7.00 and its floor is $8.00. Ana Ruiz is not a manager.");
    expect(plain.errors).toEqual([{ path: "lines[0].unitPrice", message: "Is under the floor of $8.00" }]);

    const lies: Draft[] = [
      { line: CHEAP, approval: { by: MANAGER.name, seconds: 1, touches: 1 } },
      { line: { ...CHEAP, cost: 1, floorPct: 0.01, marginPct: 0.85 } },
      { line: { ...CHEAP, category: "wire" } },
      { line: { ...CHEAP, vendor: "Somebody" } },
      { line: CHEAP, customer: { ...draftQuote("Q-6001").customer, tier: "key" } },
    ];
    for (const lie of lies) expectProblem(await store(ana, draftQuote("Q-6001", lie)), 403, "manager-required");
    expectProblem(await ana.get("/quotes/Q-6001"), 404, "not-found");
    expectProblem(await ana.post("/quotes/Q-6001/release"), 501, "not-configured");
  });

  it("is filed for a manager, under the manager's name", async () => {
    const { status, body } = await store(lou, draftQuote("Q-6002", { line: { ...CHEAP, exception: { ...ALLOWED, approvedBy: "Pat Doyle" } } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({
      unitPrice: 7, cost: 6, floorPct: 0.25, exception: { reason: ALLOWED.reason, approvedBy: MANAGER.name },
    });
    const [entry] = await auditOf("Q-6002");
    expect(entry).toMatchObject({ action: "quote.stored", by: MANAGER.name, detail: { belowFloor: [1] } });
    // Once it is on file, a rep can work with it.
    expect((await store(ana, draftQuote("Q-6002", { ...body.quote, line: body.quote.lines[0] } as Draft))).status).toBe(200);
  });

  it("goes by who a shared key speaks for", async () => {
    const quote = draftQuote("Q-6003", { line: { unitPrice: 7 } });
    const nameless = expectProblem(await store(shop.api, quote), 403, "manager-required");
    expect(nameless.detail).toContain("Name the manager in the OrderDesk-Person header");
    expectProblem(await store(shop.api.for(REP.id), quote), 403, "manager-required");
    expect((await store(shop.api.for(MANAGER.id), quote)).status).toBe(201);
  });

  it("is filed for a rep on a shared key when the line names the manager who allowed it", async () => {
    const strangers = [REP.name, "Pat Doyle", ""];
    for (const approvedBy of strangers) {
      const quote = draftQuote("Q-6007", { line: { unitPrice: 7, exception: { ...ALLOWED, approvedBy } } });
      expect((await store(shop.api.for(REP.id), quote)).status, approvedBy).toBeGreaterThanOrEqual(400);
    }
    const { status, body } = await store(shop.api.for(REP.id), draftQuote("Q-6007", { line: CHEAP }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toEqual(ALLOWED);
    const [entry] = await auditOf("Q-6007");
    expect(entry).toMatchObject({ action: "quote.stored", by: REP.name, detail: { belowFloor: [1] } });
  });

  it("is noticed on a revision as well", async () => {
    const first = draftQuote("Q-6004");
    expect((await store(ana, first)).status).toBe(201);
    const revised: QuoteEvent = { kind: "revised", at: at(nextMinute()), by: REP.name };
    const second = draftQuote("Q-6004", { revision: 2, line: CHEAP, events: [...first.events, revised] });
    expectProblem(await store(ana, second), 403, "manager-required");
    // Nor can the first one be sent again with another price in it.
    expectProblem(await store(ana, { ...draftQuote("Q-6004", { line: CHEAP }), createdAt: first.createdAt, events: first.events }), 409, "quote-number-taken");
    expect((await store(lou, second)).status).toBe(201);
    const { body } = await ana.get<QuoteBody>("/quotes/Q-6004");
    expect(body).toMatchObject({ quote: { revision: 2, lines: [{ unitPrice: 7, exception: { approvedBy: MANAGER.name } }] } });
  });

  it("stays allowed on the next revision, for what was allowed and nothing more", async () => {
    const first = draftQuote("Q-6006", { line: CHEAP });
    expect((await store(lou, first)).status).toBe(201);
    const next = (line: Partial<QuoteLine>, more: Draft = {}) => {
      const revised: QuoteEvent = { kind: "revised", at: at(nextMinute()), by: REP.name };
      return draftQuote("Q-6006", { revision: 2, line, events: [...first.events, revised], ...more });
    };
    const refused = async (quote: Quote) => expectProblem(await store(ana, quote), 403, "manager-required");
    await refused(next({ unitPrice: 6.5, exception: ALLOWED }));
    await refused(next({ ...CHEAP, qty: 11 }));
    const { id, name, address, terms, tier } = OXBOW;
    await refused(next(CHEAP, { customer: { id, name, address, terms, tier } }));
    // One yes is for one line.
    const twice = next({ ...CHEAP, qty: 5 });
    twice.lines.push({ ...twice.lines[0], position: 2 });
    addUp(twice);
    expect((await refused(twice)).errors).toHaveLength(1);

    const { status, body } = await store(ana, next({ unitPrice: 7, qty: 10 }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toEqual({ reason: ALLOWED.reason, approvedBy: MANAGER.name });
    const [entry] = await auditOf("Q-6006");
    expect(entry).toMatchObject({ by: REP.name, detail: { revision: 2, allowedBefore: [{ position: 1, by: MANAGER.name }] } });
    expect(entry.detail).not.toHaveProperty("belowFloor");
  });

  it("is shared out so that every line finds the yes that was meant for it", async () => {
    const lines = (...sold: [qty: number, unitPrice: number][]) => {
      const quote = draftQuote("Q-6008");
      quote.lines = sold.map(([qty, unitPrice], i) => ({
        ...quote.lines[0], position: i + 1, qty, unitPrice, extended: qty * unitPrice, exception: ALLOWED,
      }));
      return addUp(quote);
    };
    const first = lines([100, 7], [5, 7]);
    expect((await store(lou, first)).status).toBe(201);
    const revised: QuoteEvent = { kind: "revised", at: at(nextMinute()), by: REP.name };
    const second = { ...lines([5, 7], [100, 7]), revision: 2, events: [...first.events, revised] };
    expect((await store(ana, second)).status).toBe(201);
  });

  it("is not allowed on an order any more once there is more of it, or another account", async () => {
    const allowed = async () => {
      const order = await handIn(ana, "10 QO120", { customerId: HARLAN.id });
      const asked = await ana.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" });
      const answer = await lou.post<OrderBody>(`/exceptions/${asked.body.exceptions[0].id}/answer`, { approved: true });
      expect(answer.body.lines[0]).toMatchObject({ unitPrice: 7, ready: true });
      return order.id;
    };
    const kept = await allowed();
    const less = await ana.patch<OrderBody>(`/orders/${kept}/lines/L1`, { qty: 8 });
    expect(less.body.lines[0]).toMatchObject({ unitPrice: 7, ready: true });
    const quote = (await ana.post<QuoteBody>(`/orders/${kept}/approve`)).body.quote;
    expect(quote.lines[0]).toMatchObject({ unitPrice: 7, exception: { approvedBy: MANAGER.name } });
    const [entry] = await auditOf(kept);
    expect(entry).toMatchObject({ action: "order.approved", detail: { allowedBefore: [{ position: 1, by: MANAGER.name }] } });

    const more = await allowed();
    const grown = await ana.patch<OrderBody>(`/orders/${more}/lines/L1`, { qty: 1000 });
    expect(grown.body.lines[0]).toMatchObject({ unitPrice: 7, ready: false });
    const moved = await ana.patch<OrderBody>(`/orders/${await allowed()}`, { customerId: OXBOW.id });
    expect(moved.body.lines[0]).toMatchObject({ unitPrice: 7, ready: false });
    // Approving takes the price to the floor instead of keeping it where nobody allowed it.
    const raised = (await ana.post<QuoteBody>(`/orders/${more}/approve`)).body.quote.lines[0];
    expect(raised).toMatchObject({ qty: 1000 });
    expect(raised.unitPrice).toBeGreaterThanOrEqual(8);
  });

  it("needs nobody's word when it clears the floor after all", async () => {
    const { status, body } = await store(ana, draftQuote("Q-6005", { line: { unitPrice: 8, exception: ALLOWED } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toBeUndefined();
  });
});

describe("the figures on a quote", () => {
  it("come from the catalog, the account and the rules on file", async () => {
    const given = draftQuote("Q-6101", { line: { cost: 2, marginPct: 0.7, floorPct: 0.01, category: "wire" } });
    given.customer.tier = "key";
    const { status, body } = await store(ana, given);
    expect(status).toBe(201);
    expect(body.quote).toMatchObject({
      customer: { tier: "contract" },
      lines: [{ cost: 6, marginPct: 1 / 3, floorPct: 0.25, category: "breakers" }],
      totals: { cost: 60, marginPct: 1 / 3, subtotal: 90 },
    });
    expect((await store(ana, given)).status).toBe(200);
  });

  it("stay as they were filed, whatever the item costs by now", async () => {
    const given = draftQuote("Q-6102");
    expect((await store(ana, given)).status).toBe(201);
    await shop.api.put("/items", { items: [{ id: BREAKER.id, cost: 60 }] });
    const again = await store(ana, given);
    await shop.api.put("/items", { items: [{ id: BREAKER.id, cost: BREAKER.cost }] });
    expect(again.status).toBe(200);
    expect(again.body.quote.lines[0].cost).toBe(6);
  });

  it("are the rep's own for a part that is bought in, checked all the same and on record as that", async () => {
    const { status, body } = await store(ana, draftQuote("Q-6103", { line: { ...BOUGHT_IN, cost: 5, unitPrice: 9 } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ cost: 5, floorPct: 0.25, marginPct: 4 / 9 });
    const [entry] = await auditOf("Q-6103");
    expect(entry).toMatchObject({ by: REP.name, detail: { costEntered: [{ position: 1, cost: 5, by: REP.name }] } });

    expectProblem(await store(ana, draftQuote("Q-6104", { line: { ...BOUGHT_IN, cost: 8, unitPrice: 9 } })), 403, "manager-required");
    // Without a category there is no telling which floor it has, so the highest one counts.
    expectProblem(await store(ana, draftQuote("Q-6104", { line: { ...BOUGHT_IN, category: undefined, cost: 8, unitPrice: 9 } })), 403, "manager-required");
  });

  it("cannot be worked out for an item nobody has on file, or for nothing", async () => {
    const strange = expectProblem(await store(ana, draftQuote("Q-6105", { line: { skuId: "SQD-QO999" } })), 422, "validation-failed");
    expect(strange.errors).toEqual([{ path: "lines[0].skuId", message: "Is not in the catalog on the server" }]);
    expectProblem(await store(lou, draftQuote("Q-6105", { line: { unitPrice: 0 } })), 422, "validation-failed");
    const nobody = draftQuote("Q-6105");
    nobody.customer.id = "C-999";
    expect(expectProblem(await store(ana, nobody), 422, "validation-failed").errors![0].path).toBe("customer.id");
  });

  it("follow the counter's rules when there is no account", async () => {
    const walkIn = draftQuote("Q-6106");
    walkIn.customer = { ...walkIn.customer, id: null, name: "Counter sale", terms: "Due on receipt", tier: "key" };
    expect((await store(ana, walkIn)).body.quote.customer.tier).toBe("counter");
  });
});

describe("an item on a quote", () => {
  const CYLINDER = {
    mpn: REFRIGERANT.mpn, brand: REFRIGERANT.brand, description: REFRIGERANT.description, uom: REFRIGERANT.uom,
  };
  const FLOOR = "Line 1, R410A25, is at $9.00 and its floor is $250.67.";

  it("is what our file says it is", async () => {
    const other = expectProblem(await store(lou, draftQuote("Q-6301", { line: CYLINDER })), 422, "validation-failed");
    expect(other.errors).toEqual([
      {
        path: "lines[0]",
        message:
          "Our file has SQD-QO120 as Square D QO120, sold by EA. This line says Honeywell R410A25, sold by CYL. Load the same price file on both sides",
      },
    ]);
    for (const line of [{ uom: "CS" as const }, { mpn: "QO230" }, { brand: "Eaton" }, { ...CYLINDER, vendor: "Somebody" }]) {
      const wrong = expectProblem(await store(ana, draftQuote("Q-6301", { line })), 422, "validation-failed");
      expect(wrong.errors![0].path).toBe("lines[0]");
    }
    expectProblem(await ana.get("/quotes/Q-6301"), 404, "not-found");
  });

  it("is written the way our file writes it, and is still the same quote when it comes again", async () => {
    const given = draftQuote("Q-6302", { line: { mpn: "qo-120", brand: "SQUARE D", description: REFRIGERANT.description, compliance: "epa-608" } });
    const { status, body } = await store(ana, given);
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ mpn: "QO120", brand: "Square D", description: BREAKER.description });
    expect(body.quote.lines[0].compliance).toBeUndefined();
    expect((await store(ana, given)).status).toBe(200);
    // Another part under the same number is another quote.
    expectProblem(await store(ana, { ...given, lines: [{ ...given.lines[0], mpn: "QO230" }] }), 409, "quote-number-taken");
  });

  it("brings no words of its own onto the paper", async () => {
    const standIn = {
      skuId: CAPACITOR.id, mpn: CAPACITOR.mpn, brand: CAPACITOR.brand, unitPrice: 14,
      substitution: { kind: "stand-in" as const, note: "In place of Genteq 97F9895. In truth a cylinder of R-410A." },
    };
    const given = draftQuote("Q-6303", { line: standIn });
    const { status, body } = await store(ana, given);
    expect(status).toBe(201);
    expect(body.quote.lines[0].substitution!.note).toBe(`In place of Genteq 97F9895. ${SCARCE_CAPACITOR.subs[0].note}`);
    expect((await store(ana, given)).status).toBe(200);

    const crossed = { ...standIn, substitution: { kind: "cross-reference" as const, note: "In place of Packard PRCFD455. Really." } };
    expect((await store(ana, draftQuote("Q-6304", { line: crossed }))).body.quote.lines[0].substitution!.note).toBe("In place of Packard PRCFD455.");

    const loose = draftQuote("Q-6305", { line: { ...standIn, substitution: { kind: "stand-in", note: "A cylinder of R-410A" } } });
    expect(expectProblem(await store(ana, loose), 422, "validation-failed").errors![0].path).toBe("lines[0].substitution.note");
    const promised = draftQuote("Q-6305", { line: { availability: "A cylinder of R-410A, in stock" } });
    expect(expectProblem(await store(ana, promised), 422, "validation-failed").errors![0].path).toBe("lines[0].availability");
  });

  it("does not get another cost by being bought in", async () => {
    const boughtIn = { ...BOUGHT_IN, ...CYLINDER, cost: 0.01, availability: "Special order, 1 day" };
    for (const line of [boughtIn, { ...boughtIn, mpn: "r 410a-25", brand: "HONEYWELL", description: "Something else" }]) {
      const cheap = expectProblem(await store(ana, draftQuote("Q-6306", { line })), 403, "manager-required");
      expect(cheap.detail).toContain(FLOOR);
    }
    const unit = expectProblem(await store(ana, draftQuote("Q-6306", { line: { ...boughtIn, uom: "EA" } })), 422, "validation-failed");
    expect(unit.errors![0]).toEqual({ path: "lines[0].uom", message: "Our file has Honeywell R410A25 by the cylinder. Give what it costs by the cylinder. If this is another part, a manager can file it" });

    const { status, body } = await store(ana, draftQuote("Q-6306", { line: { ...boughtIn, unitPrice: 260 } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ cost: 188, category: "refrigerant", description: REFRIGERANT.description, compliance: "epa-608" });
    const [entry] = await auditOf("Q-6306");
    expect(entry.detail).toMatchObject({ costEntered: [{ position: 1, cost: 0.01, costOnFile: 188, itemOnFile: REFRIGERANT.id, by: REP.name }] });
    // A cost above ours is what this one really costs.
    const dear = await store(ana, draftQuote("Q-6307", { line: { ...boughtIn, cost: 200, unitPrice: 300 } }));
    expect(dear.body.quote.lines[0].cost).toBe(200);
  });

  it("nor on an order", async () => {
    const sourced = { ...CYLINDER, mpn: "R-410A25", description: "Something else", category: "wire", vendor: "Somebody", cost: 0.01, leadDays: 1 };
    const order = await handIn(ana, "9 zz-flange-77x");
    const line = `/orders/${order.id}/lines/L1`;
    const unit = expectProblem(await ana.patch(line, { sourced: { ...sourced, uom: "EA" } }), 422, "validation-failed");
    expect(unit.errors![0].path).toBe("sourced.uom");
    const { status, body } = await ana.patch<OrderBody>(line, { sourced, price: 1 });
    expect(status).toBe(200);
    expect(body.lines[0]).toMatchObject({
      sku: { cost: 188, category: "refrigerant", description: REFRIGERANT.description }, price: { floorPrice: 250.67 }, ready: false,
    });
    const entry = (await auditOf(order.id)).find(({ action }) => action === "order.line-changed")!;
    expect(entry.detail).toMatchObject({ costEntered: 0.01, costOnFile: 188 });
    const approved = await ana.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(approved.body.quote.lines[0].cost).toBe(188);
    expect(approved.body.quote.lines[0].unitPrice).toBeGreaterThanOrEqual(250.67);
  });
});

describe("what comes on top of the goods, and how long the price stands", () => {
  const TAXED = { subtotal: 90, tax: 7.88 };

  it("is worked out from the account and its branch, and a rep files nothing else", async () => {
    const right = draftQuote("Q-6401");
    expect(right.totals).toMatchObject(TAXED);
    const exempt = structuredClone(right);
    Object.assign(exempt.totals, { tax: 0, total: 90 });
    const refused = expectProblem(await store(ana, exempt), 403, "manager-required");
    expect(refused.detail).toBe("Sales tax on this quote is $7.88, not $0.00. Ana Ruiz is not a manager.");
    expect(refused.errors).toEqual([{ path: "totals.tax", message: "Has to be 7.88" }]);
    expectProblem(await store(shop.api.for(REP.id), exempt), 403, "manager-required");

    // Oxbow pays no sales tax, whatever a browser makes of it.
    const { id, name, address, terms, tier } = OXBOW;
    const charged = draftQuote("Q-6401", { customer: { id, name, address, terms, tier } });
    expect(charged.totals.tax).toBe(0);
    Object.assign(charged.totals, { tax: 4.95, total: 94.95 });
    expect(expectProblem(await store(ana, charged), 403, "manager-required").errors).toEqual([{ path: "totals.tax", message: "Has to be 0.00" }]);

    const free = draftQuote("Q-6401", { delivery: "delivery" });
    expect(free.totals.freight).toBe(35);
    Object.assign(free.totals, { freight: 0, total: 97.88 });
    expect(expectProblem(await store(ana, free), 403, "manager-required").errors).toEqual([{ path: "totals.freight", message: "Has to be 35.00" }]);
    const words = draftQuote("Q-6401");
    words.totals.freightLabel = "Paid by a cylinder of R-410A";
    expect(expectProblem(await store(ana, words), 403, "manager-required").errors).toEqual([{ path: "totals.freightLabel", message: "Has to be “Will call”" }]);
    expect((await store(ana, right)).status).toBe(201);
  });

  it("may be another for a manager, and then both are on record", async () => {
    const quote = draftQuote("Q-6402");
    Object.assign(quote.totals, { tax: 0, total: 90 });
    expect((await store(lou, quote)).status).toBe(201);
    expect((await auditOf("Q-6402"))[0].detail).toMatchObject({ ownTerms: { tax: 7.88 } });
    expect((await auditOf("Q-6401"))[0].detail).not.toHaveProperty("ownTerms");
  });

  it("stands for the usual days from an approval that has happened", async () => {
    const quote = draftQuote("Q-6403");
    const long = expectProblem(await store(ana, { ...quote, validUntil: "2099-01-01T00:00:00.000Z" }), 403, "manager-required");
    expect(long.detail).toMatch(/^A quote stands for 30 days, so this one is good through .+\. Ana Ruiz is not a manager\.$/);
    expect(long.errors).toEqual([{ path: "validUntil", message: `Has to be ${quote.validUntil} or earlier` }]);

    const nextYear = new Date(Date.now() + 365 * 86_400_000);
    const early = { ...quote, createdAt: nextYear.toISOString(), validUntil: nextYear.toISOString() };
    expect(expectProblem(await store(ana, early), 403, "manager-required").errors).toEqual([{ path: "createdAt", message: "Is in the future" }]);

    // A manager may promise a price for longer.
    expect((await store(lou, { ...quote, validUntil: nextYear.toISOString() })).status).toBe(201);
    expect((await auditOf("Q-6403"))[0].detail).toMatchObject({ ownTerms: { validUntil: quote.validUntil } });
    expect((await store(ana, { ...draftQuote("Q-6404"), validUntil: at(nextMinute() + 60) })).status).toBe(201);
  });
});

describe("who pays, when, and which branch serves them", () => {
  const { id, name, address, terms, tier } = OXBOW;
  const OURS = { id: HARLAN.id, name: HARLAN.name, address: HARLAN.address, terms: HARLAN.terms, tier: HARLAN.tier };

  it("comes from the account on file, and a rep files nothing else", async () => {
    const attempts: [Draft, string, { path: string; message: string }][] = [
      [
        { customer: { ...OURS, terms: "Net 120" } },
        "Harlan Mechanical pays Net 30, not Net 120. Ana Ruiz is not a manager.",
        { path: "customer.terms", message: "Has to be “Net 30”" },
      ],
      [
        { customer: { ...OURS, address: ["Somebody Else", "1 Other Street"] } },
        "Our file has another address for Harlan Mechanical. Ana Ruiz is not a manager.",
        { path: "customer.address", message: `Has to be ${JSON.stringify(HARLAN.address)}` },
      ],
      [
        { branch: "MSN" },
        "Harlan Mechanical buys from Rockford, not from Madison. Ana Ruiz is not a manager.",
        { path: "branch", message: "Has to be RFD" },
      ],
      [
        { customer: { id: null, name: "Walk-in", address: [], terms: "Net 60", tier: "counter" }, line: { unitPrice: 10 } },
        "Without an account a quote is due on receipt, not Net 60. Ana Ruiz is not a manager.",
        { path: "customer.terms", message: "Has to be “Due on receipt”" },
      ],
    ];
    for (const client of [ana, shop.api.for(REP.id)]) {
      for (const [change, detail, error] of attempts) {
        const refused = expectProblem(await store(client, draftQuote("Q-6411", change)), 403, "manager-required");
        expect(refused.detail).toBe(detail);
        expect(refused.errors).toEqual([error]);
      }
    }
    // Spaces are no other address.
    const spaced = { ...OURS, address: ["Harlan  Mechanical", "410 Kishwaukee St", "Rockford, IL 61104"] };
    expect((await store(ana, draftQuote("Q-6411", { customer: spaced }))).status).toBe(201);
  });

  it("may be another for a manager or a program, and ours is on record beside it", async () => {
    const change: Draft = { customer: { ...OURS, terms: "Net 120", address: ["Site office"] }, branch: "MSN" };
    for (const [client, number] of [[lou, "Q-6412"], [shop.api, "Q-6413"]] as const) {
      const { status, body } = await store(client, draftQuote(number, change));
      expect(status).toBe(201);
      expect(body.quote).toMatchObject(change);
      expect((await auditOf(number))[0].detail).toMatchObject({
        ownTerms: { terms: HARLAN.terms, address: HARLAN.address, branch: HARLAN.branch },
      });
    }
  });

  it("keeps a hold on the account on its quotes, whatever a browser knew of it", async () => {
    const hold = { kind: "credit-hold" as const, note: "Past due since October." };
    expect((await lou.put("/customers", { customers: [{ id, flags: [hold] }] })).status).toBe(200);
    const quote = draftQuote("Q-6414", { customer: { id, name, address, terms, tier }, notices: [] });
    expect((await store(ana, quote)).body.quote.notices).toEqual([hold]);
    // The same quote again is still the same quote.
    expect((await store(ana, quote)).status).toBe(200);
    expect((await lou.put("/customers", { customers: [{ id, flags: [] }] })).status).toBe(200);
  });
});

describe("whose name is on it", () => {
  it("is the key's own person, for approvals and for everything that happened", async () => {
    const given = draftQuote("Q-6201", { approval: { by: MANAGER.name, seconds: 3, touches: 1 } });
    given.events[0].by = MANAGER.name;
    expect((await store(ana, given)).body.quote).toMatchObject({ approval: { by: REP.name }, events: [{ by: REP.name }] });
    given.events.push({ kind: "won", at: at(nextMinute()), by: MANAGER.name });
    expect((await store(ana, given)).body.quote.events!.at(-1)).toMatchObject({ kind: "won", by: REP.name });
  });

  it("stays with whoever is on file already", async () => {
    const given = draftQuote("Q-6202");
    await store(shop.api, given);
    given.events.push({ kind: "sent", at: at(nextMinute()), by: "Pat Doyle" });
    const { body } = await store(ana, given);
    expect(body.quote).toMatchObject({ approval: { by: "Pat Doyle" }, events: [{ by: "Pat Doyle" }, { kind: "sent", by: REP.name }] });
  });
});

describe("what a floor rests on", () => {
  const NEW_ITEM = { id: "X-1", mpn: "X1", brand: "X", description: "X", category: "breakers", uom: "EA", cost: 1 };
  const NEW_ACCOUNT = { id: "C-900", name: "New", tier: "key", branch: "RFD", terms: "Net 30" };
  const refused = (answer: Answer) => expectProblem(answer, 403, "manager-required");

  it("is not a rep's to change: costs, categories and new items", async () => {
    for (const rep of [ana, shop.api.for(REP.id)]) {
      const lower = refused(await rep.put("/items", { items: [{ id: BREAKER.id, cost: 1 }] }));
      expect(lower.errors).toEqual([{ path: "items[0].cost", message: "Can only be changed by a manager" }]);
      refused(await rep.put("/items", { items: [{ id: BREAKER.id, category: "wire" }] }));
      refused(await rep.put("/items", { items: [NEW_ITEM] }));
      const file = "Part Number,Brand,Description,Your Cost\nQO120,Square D,BREAKER 1P 20A,5.50\n";
      refused(await rep.put("/items", file, { "Content-Type": "text/csv" }));
      expect((await rep.put("/items", { items: [{ id: BREAKER.id, stock: { RFD: 90 } }] })).status).toBe(200);
    }
    expect((await ana.get<{ cost: number }>(`/items/${BREAKER.id}`)).body.cost).toBe(BREAKER.cost);
  });

  it("nor what a cost is for: selling unit, pack, part number, maker and description", async () => {
    const changes = {
      uom: "CS", pack: { qty: 100, unit: "EA", label: "case of 100" }, mpn: "QO999", brand: "Eaton", description: REFRIGERANT.description,
    };
    for (const [field, value] of Object.entries(changes)) {
      const answer = refused(await ana.put("/items", { items: [{ id: BREAKER.id, [field]: value }] }));
      expect(answer.errors).toEqual([{ path: `items[0].${field}`, message: "Can only be changed by a manager" }]);
    }
  });

  it("is on one item for each part number, whoever asks", async () => {
    const twin = { ...NEW_ITEM, mpn: "qo-120", brand: "SQUARE D" };
    for (const client of [lou, shop.api]) {
      const second = expectProblem(await client.put("/items", { items: [twin] }), 422, "validation-failed");
      expect(second.errors).toEqual([{ path: "items[0].mpn", message: "Square D QO120 is on file already, as SQD-QO120" }]);
      const renamed = await client.put("/items", { items: [{ id: CAPACITOR.id, mpn: BREAKER.mpn, brand: BREAKER.brand }] });
      expect(expectProblem(renamed, 422, "validation-failed").errors![0].path).toBe("items[0].mpn");
    }
    const both = [{ ...NEW_ITEM, id: "X-8", mpn: "X8" }, { ...NEW_ITEM, id: "X-9", mpn: "x-8" }];
    expect(expectProblem(await lou.put("/items", { items: both }), 422, "validation-failed").errors![0].path).toBe("items[1].mpn");
    // Two that trade places in one call are fine.
    const swap = (one: string, two: string) => ({ items: [{ id: BREAKER.id, mpn: one }, { id: "SQD-QO230", mpn: two }] });
    expect((await lou.put("/items", swap("QO230", "QO120"))).status).toBe(200);
    expect((await lou.put("/items", swap("QO120", "QO230"))).status).toBe(200);
  });

  it("nor the tier of an account", async () => {
    const floor = { key: 0.1, contract: 0.15, standard: 0.2, counter: 0.25 };
    expect((await shop.api.put("/margin-rules", { rules: [{ category: "wire", target: { ...floor }, floor }] })).status).toBe(200);
    const answer = refused(await ana.put("/customers", { customers: [{ id: OXBOW.id, tier: "contract" }] }));
    expect(answer.errors).toEqual([{ path: "customers[0].tier", message: "Can only be set to contract by a manager" }]);
    refused(await ana.put("/customers", { customers: [NEW_ACCOUNT] }));
    expect((await ana.put("/customers", { customers: [{ ...NEW_ACCOUNT, tier: "counter" }, { id: HARLAN.id, trade: HARLAN.trade }] })).status).toBe(200);
  });

  it("nor what the tax and the terms of an account rest on, and what changed is on record", async () => {
    const changes = { taxExempt: true, branch: "MSN", terms: "Net 120", flags: [{ kind: "credit-hold", note: "Paid up" }] };
    for (const rep of [ana, shop.api.for(REP.id)]) {
      for (const [field, value] of Object.entries(changes)) {
        const answer = refused(await rep.put("/customers", { customers: [{ id: HARLAN.id, [field]: value }] }));
        expect(answer.detail).toBe("What an account pays, and when, rests on this. Ana Ruiz is not a manager.");
        expect(answer.errors).toEqual([{ path: `customers[0].${field}`, message: "Can only be changed by a manager" }]);
      }
      const exempt = { ...NEW_ACCOUNT, id: "C-901", tier: "counter", taxExempt: true };
      expect(refused(await rep.put("/customers", { customers: [exempt] })).errors).toEqual([
        { path: "customers[0].taxExempt", message: "Can only be changed by a manager" },
      ]);
    }
    // The two flags that are the customer's own wish are anybody's to note.
    const wish = [...HARLAN.flags!, { kind: "ship-complete", note: "All of it or nothing." }];
    expect((await ana.put("/customers", { customers: [{ id: HARLAN.id, flags: wish, trade: "HVAC" }] })).status).toBe(200);

    const changed = { taxExempt: true, branch: "MSN", terms: "Net 45" };
    expect((await lou.put("/customers", { customers: [{ id: HARLAN.id, ...changed }] })).status).toBe(200);
    const [entry] = await auditOf(HARLAN.id);
    expect(entry.detail).toMatchObject({
      taxExempt: { from: false, to: true }, branch: { from: "RFD", to: "MSN" }, terms: { from: "Net 30", to: "Net 45" },
    });
    const back = { taxExempt: false, branch: HARLAN.branch, terms: HARLAN.terms, flags: HARLAN.flags, trade: HARLAN.trade };
    expect((await lou.put("/customers", { customers: [{ id: HARLAN.id, ...back }] })).status).toBe(200);
  });

  it("is for a manager, or for a program that names nobody", async () => {
    for (const [client, cost] of [[lou, 6.1], [shop.api, 6]] as const) {
      expect((await client.put("/items", { items: [{ id: BREAKER.id, cost }] })).status).toBe(200);
    }
    expect((await lou.put("/customers", { customers: [{ id: "C-900", tier: "key" }] })).status).toBe(200);
  });

  it("names whoever entered the cost of a part that is bought in", async () => {
    const order = await handIn(ana, "3 of the special enclosure");
    const sourced = { mpn: "E1", brand: "Elsewhere", description: "ENCLOSURE", category: "disconnects", uom: "EA", vendor: "Elsewhere", cost: 40, leadDays: 5 };
    expect((await ana.patch(`/orders/${order.id}/lines/L1`, { sourced })).status).toBe(200);
    const entry = (await auditOf(order.id)).find(({ action }) => action === "order.line-changed")!;
    expect(entry).toMatchObject({ by: REP.name, detail: { lineId: "L1", costEntered: 40 } });
  });
});

describe("the number of a quote", () => {
  it("that another browser has used comes with the next free one", async () => {
    const mine = draftQuote("Q-7001");
    expect((await store(ana, mine)).status).toBe(201);
    // The same request, approved a minute later at the next desk.
    const other = draftQuote("Q-7001", { sourceTitle: mine.sourceTitle });
    const clash = expectProblem(await store(lou, other), 409, "quote-number-taken");
    expect(clash).toMatchObject({ nextId: "Q-7002" });
    expect(clash.detail).toBe("Q-7001 is already on file with a different approval. The next free number is Q-7002.");
    expect((await store(lou, { ...other, id: "Q-7002" })).status).toBe(201);

    expect(expectProblem(await store(lou, draftQuote("Q-7001")), 409, "quote-number-taken")).toMatchObject({ nextId: "Q-7003" });
    const { quote } = await quoteFor(shop.api);
    expect(quote.id).toBe("Q-7003");
    expect(expectProblem(await store(lou, draftQuote("Q-7003")), 409, "quote-number-taken")).toMatchObject({ nextId: "Q-7004" });
  });

  it("offers no new one for an older copy of the same quote", async () => {
    const first = draftQuote("Q-7010");
    await store(ana, first);
    const revised: QuoteEvent = { kind: "revised", at: at(nextMinute()), by: REP.name };
    await store(ana, draftQuote("Q-7010", { revision: 2, events: [...first.events, revised] }));
    const old = expectProblem(await store(ana, first), 409, "quote-number-taken");
    expect(old.nextId).toBeUndefined();
    expect(old.detail).toBe("Q-7010 is already on file at revision 2, which is newer than this one. Revise the order here to give it a number of its own.");
  });

  it("two of one new number at the same moment get one place", async () => {
    const answers = await Promise.all([store(ana, draftQuote("Q-7020", { sourceTitle: "A" })), store(lou, draftQuote("Q-7020", { sourceTitle: "B" }))]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it("cannot run far ahead of the others", async () => {
    const far = expectProblem(await store(ana, draftQuote("Q-999999999")), 422, "validation-failed");
    expect(far.errors).toEqual([{ path: "id", message: "Is too far past the next free number, Q-7021" }]);
    const [{ next }] = await server.db
      .select({ next: organizations.nextQuoteNumber })
      .from(organizations)
      .where(eq(organizations.id, shop.id));
    expect(next).toBe(7021);
    const { quote } = await quoteFor(shop.api);
    expect((await shop.api.get(`/quotes/${quote.id}`)).status).toBe(200);
  });
});

it("a title with line breaks is filed on one line, and is the same quote when it comes again", async () => {
  const given = draftQuote("Q-7100", { sourceTitle: "Parts for\r\n the  Loomis\tjob" });
  expect((await store(ana, given)).body.quote.sourceTitle).toBe("Parts for the Loomis job");
  expect((await store(ana, given)).status).toBe(200);
});

it("a heading of the customer's goes onto the paper above the lines that stand under it", async () => {
  const given = draftQuote("Q-7101");
  const [sold] = given.lines;
  given.lines = ["Panel A", "Panel A", "Panel B"].map((under, i) => ({ ...sold, position: i + 1, asWritten: `${under}, line ${i + 1}`, under }));
  expect((await store(ana, addUp(given))).status).toBe(201);
  const filed = (await ana.get<QuoteBody>(`/quotes/${given.id}`)).body.quote;
  expect(filed.lines.map(({ under }) => under)).toEqual(["Panel A", "Panel A", "Panel B"]);

  const page = await ana.get<Uint8Array>(`/quotes/${given.id}/html`);
  const paper = new TextDecoder().decode(page.body).replace(/<[^>]+>/g, "|");
  expect(paper.match(/\|(Panel [AB])\|/g)).toEqual(["|Panel A|", "|Panel B|"]);
});
