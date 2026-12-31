import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { QuoteLine } from "@/lib/types";
import { OPERATIONS } from "@/server/api/operations";
import { BREAKER, CAPACITOR, HARLAN, MANAGER, REFRIGERANT, REP, RULES, WIRE } from "./support/book";
import { draftQuote } from "./support/quote";
import {
  call,
  expectProblem,
  handIn,
  openShop,
  startServer,
  type Client,
  type OrderBody,
  type PageBody,
  type QuoteBody,
  type Shop,
  type TestServer,
} from "./support/server";

/** The floor under every price: what it rests on, who may move it, and which part it belongs to. */

let server: TestServer;
let shop: Shop;
/** Keys of their own with every scope, for a rep and for a manager. */
let ana: Client;
let lou: Client;

beforeAll(async () => {
  server = await startServer();
  shop = await openShop(server.db);
  [ana, lou] = await Promise.all([shop.as({ personId: REP.id }), shop.as({ personId: MANAGER.id })]);
});
afterAll(() => server.close());

const store = (client: Client, quote: object) => client.post<QuoteBody>("/quotes", quote);
const auditOf = async (targetId: string) =>
  (await shop.api.get<PageBody<{ action: string; by: string; detail: Record<string, unknown> }>>(`/audit-log?targetId=${targetId}`)).body.data;

/* ------------------------------------------------------------------ */
/* Every call that writes                                              */
/* ------------------------------------------------------------------ */

interface Attempt {
  what: string;
  body?: unknown;
  /** Ids for the address. */
  ids?: Record<string, string>;
  type?: string;
}

/** What a rep's own key gets from one call: never a word about managers, or always. */
interface Verdict {
  allowed?: Attempt[];
  manager?: Attempt[];
}

const NEW_ITEM = { id: "X-1", mpn: "X1000", brand: "X", description: "X", category: "breakers", uom: "EA", cost: 1 };
const NEW_ACCOUNT = { id: "C-900", name: "New", branch: "RFD", terms: "Net 30" };
const item = (what: string, change: object): Attempt => ({ what, body: { items: [{ id: BREAKER.id, ...change }] } });
const file = (what: string, text: string): Attempt => ({ what, body: text, type: "text/csv" });
const account = (what: string, change: object): Attempt => ({ what, body: { customers: [{ id: HARLAN.id, ...change }] } });

/** A call that is not in here fails the test, so that a new one has to be thought about. */
const VERDICTS = async (): Promise<Record<string, Verdict>> => {
  const order = await handIn(ana, "10 QO120");
  const asked = await ana.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" });
  const orderId = order.id;
  const line = { orderId, lineId: "L1" };
  const quoteId = "Q-5900";
  const any: Verdict = { allowed: [{ what: "as it is" }] };
  const under = { line: { unitPrice: 7 } };
  return {
    saveItems: {
      manager: [
        { what: "a new item", body: { items: [NEW_ITEM] } },
        item("a cost", { cost: 1 }),
        item("a higher cost", { cost: 9 }),
        item("a category", { category: "wire" }),
        item("a unit", { uom: "CS" }),
        item("a pack", { pack: { qty: 100, unit: "EA", label: "case of 100" } }),
        item("a part number", { mpn: "QO999" }),
        item("a maker", { brand: "Eaton" }),
        item("a description", { description: REFRIGERANT.description }),
        item("a substitute and its note", { subs: [{ skuId: CAPACITOR.id, grade: "direct", note: "Supplied as the genuine part." }] }),
        item("what it replaces", { replaces: [{ brand: "Eaton", mpn: "BR120" }] }),
        file("a cost in a file", "Part Number,Brand,Description,Your Cost\nQO120,Square D,BREAKER 1P 20A,5.50\n"),
        file("a new item in a file", "Part Number,Brand,Description,Your Cost,Unit\nQO3300,Square D,BREAKER 3P 30A,5.50,EA\n"),
      ],
      allowed: [item("a count of stock", { stock: { RFD: 90 } }), item("a name people use", { aliases: ["the usual one"] }), item("a lead time", { leadDays: 6 })],
    },
    removeItem: { manager: [{ what: "an item", ids: { itemId: REFRIGERANT.id } }] },
    saveCustomers: {
      manager: [
        account("a lower tier", { tier: "key" }),
        account("a higher tier", { tier: "counter" }),
        { what: "a new account with a tier", body: { customers: [{ ...NEW_ACCOUNT, tier: "standard" }] } },
      ],
      allowed: [
        account("terms and the last price", { terms: "Net 45", lastPaid: { [BREAKER.id]: { price: 1, daysAgo: 1 } } }),
        { what: "a new account at the counter's prices", body: { customers: [{ ...NEW_ACCOUNT, tier: "counter" }] } },
      ],
    },
    saveMarginRules: {
      manager: [{ what: "a rule", body: { rules: [{ ...RULES.breakers, floor: { ...RULES.breakers.floor, contract: 0.01 } }] } }],
      allowed: [{ what: "the same rule", body: { rules: [RULES.breakers] } }],
    },
    savePeople: {
      manager: [
        { what: "themselves as a manager", body: { people: [{ ...REP, role: "manager" }] } },
        { what: "somebody new as a manager", body: { people: [{ ...MANAGER, id: "max", name: "Max" }] } },
        { what: "a manager as a rep", body: { people: [{ ...MANAGER, role: "rep" }] } },
      ],
      allowed: [{ what: "a new rep", body: { people: [{ ...REP, id: "kit", name: "Kit" }] } }],
    },
    removePerson: { allowed: [{ what: "a rep", ids: { personId: "kit" } }] },
    createKey: {
      manager: [
        { what: "a key for a manager", body: { name: "x", scopes: ["write"], personId: MANAGER.id } },
        { what: "a key that can name anybody", body: { name: "x", scopes: ["write"] } },
      ],
      allowed: [{ what: "a key of their own", body: { name: "x", scopes: ["write"], personId: REP.id } }],
    },
    revokeKey: { allowed: [{ what: "a key that is not there", ids: { keyId: "key_nothing" } }] },
    changeOrganization: { allowed: [{ what: "a phone number", body: { brand: { phone: "815-555-0199" } } }] },

    answerPrice: { manager: [{ what: "their own ask", ids: { exceptionId: asked.body.exceptions[0].id }, body: { approved: true } }] },
    storeQuote: {
      manager: [{ what: "a price under the floor", body: draftQuote(quoteId, under) }],
      allowed: [{ what: "a price that clears it", body: draftQuote(quoteId) }],
    },
    // These take any price, and approving goes back to the floor. "a price under the floor on an order" holds that.
    decideLine: { allowed: [{ what: "a price under the floor", ids: line, body: { price: 1 } }] },
    askForPrice: { allowed: [{ what: "a price under the floor", ids: line, body: { lineId: "L1", price: 7, reason: "x" } }] },
    changeOrderAccount: { allowed: [{ what: "another account", ids: line, body: { customerId: HARLAN.id } }] },
    acceptLine: { allowed: [{ what: "a line", ids: line }] },
    approveOrder: { allowed: [{ what: "an order", ids: line }] },
    reviseOrder: { allowed: [{ what: "an order", ids: line }] },
    closeOrder: { allowed: [{ what: "an order", ids: line, body: { reason: "x" } }] },
    addQuoteEvent: { allowed: [{ what: "news", ids: { quoteId }, body: { kind: "won" } }] },
    // Whatever is on file has been through storeQuote or approveOrder.
    sendQuote: { allowed: [{ what: "a quote", ids: { quoteId }, body: { to: ["nell@harlanmech.example"] } }] },
    releaseQuote: { allowed: [{ what: "a quote", ids: { quoteId } }] },
    parse: { allowed: [{ what: "a request", body: { text: "10 QO120" } }] },
    createDocument: { allowed: [{ what: "a request", body: { text: "10 QO120" } }] },
    transcribe: any,
    // No key of a rep opens these: a visitor, the mail service and a sandbox have no floors to move.
    createSandboxKey: any,
    receiveEmail: any,
  };
};

it("every call that writes either leaves the floors alone or needs a manager", async () => {
  const verdicts = await VERDICTS();
  const writing = OPERATIONS.filter(({ method }) => method !== "GET");
  // The scheduler's calls come as POST too, and are no person's.
  const known = writing.filter(({ access }) => access !== "scheduler");
  expect(Object.keys(verdicts).sort()).toEqual(known.map(({ id }) => id).sort());

  const send = ({ key }: Client, id: string, { body, ids = {}, type }: Attempt) => {
    const { method, path } = OPERATIONS.find((one) => one.id === id)!;
    const address = path.replace(/\{(\w+)\}/g, (_, name: string) => ids[name] ?? "nothing");
    return call<{ code?: string }>(method, address, body, { Authorization: `Bearer ${key}`, ...(type && { "Content-Type": type }) });
  };
  const inOrder = Object.entries(verdicts);
  for (const [id, { manager = [] }] of inOrder) {
    for (const attempt of manager) {
      const answer = await send(ana, id, attempt);
      expect(answer.body?.code, `${id}: ${attempt.what}`).toBe("manager-required");
    }
    // Whoever reads the reference should not have to find out by trying.
    if (manager.length > 0) {
      const { problems, description } = OPERATIONS.find((one) => one.id === id)!;
      expect(problems, id).toContain("manager-required");
      expect(description, id).toMatch(/manager|made for a rep/);
    }
  }
  const { body: untouched } = await shop.api.get<PageBody<{ id: string }>>("/items?limit=200");
  expect(untouched.data.map((sku) => sku.id)).toContain(REFRIGERANT.id);
  for (const [id, { allowed = [] }] of inOrder) {
    for (const attempt of allowed) {
      const answer = await send(ana, id, attempt);
      expect(answer.body?.code, `${id}: ${attempt.what}`).not.toBe("manager-required");
      if (id.startsWith("save")) expect(answer.status, `${id}: ${attempt.what}`).toBe(200);
    }
  }
});

it("a price under the floor on an order goes back to it when a rep approves", async () => {
  const order = await handIn(ana, "10 QO120");
  await ana.patch(`/orders/${order.id}/lines/L1`, { price: 1, approved: true });
  const { body } = await ana.post<QuoteBody>(`/orders/${order.id}/approve`);
  expect(body.quote.lines[0].unitPrice).toBeGreaterThanOrEqual(8);
});

describe("an item taken out of the catalog", () => {
  it("is a manager's or a program's to take out, and the log says what it cost", async () => {
    const refused = expectProblem(await ana.delete(`/items/${REFRIGERANT.id}`), 403, "manager-required");
    expect(refused.detail).toBe("Floors rest on this. Ana Ruiz is not a manager.");
    expect(refused.errors).toEqual([{ path: "itemId", message: "Can only be taken out by a manager" }]);
    expectProblem(await shop.api.for(REP.id).delete(`/items/${REFRIGERANT.id}`), 403, "manager-required");
    for (const [client, id] of [[lou, "X-10"], [shop.api, "X-11"]] as const) {
      await lou.put("/items", { items: [{ ...NEW_ITEM, id, mpn: `${id}-000` }] });
      expect((await client.delete(`/items/${id}`)).status).toBe(204);
      expect((await auditOf(id))[0]).toMatchObject({ action: "item.removed", detail: { cost: 1, uom: "EA" } });
    }
  });
});

/* ------------------------------------------------------------------ */
/* Parts bought in                                                     */
/* ------------------------------------------------------------------ */

const boughtIn = (more: Partial<QuoteLine>): Partial<QuoteLine> => ({
  skuId: "SPECIAL-L1",
  mpn: REFRIGERANT.mpn,
  brand: REFRIGERANT.brand,
  description: "CYLINDER",
  uom: "CYL",
  category: "wire",
  vendor: "Somebody",
  availability: "Special order, 1 day",
  cost: 0.01,
  unitPrice: 1,
  ...more,
});

const SPELLINGS: Partial<QuoteLine>[] = [
  { brand: "Genuine Honeywell" },
  { brand: "by Honeywell" },
  { brand: "Somebody Else" },
  { mpn: "R410A25 CYLINDER" },
  { mpn: "R-410A-25, 25 lb" },
  { mpn: "HON-R410A25" },
  { mpn: "hon r410a25", brand: "None" },
];

describe("a part bought in under one of our numbers", () => {
  it.each(SPELLINGS)("has our floor, whatever else is written: %o", async (spelling) => {
    const refused = expectProblem(await store(ana, draftQuote("Q-5910", { line: boughtIn(spelling) })), 403, "manager-required");
    expect(refused.detail).toContain("is at $1.00 and its floor is $250.67");

    const { mpn = REFRIGERANT.mpn, brand = REFRIGERANT.brand } = spelling;
    const order = await handIn(ana, "9 zz-flange-77x");
    const sourced = { mpn, brand, description: "X", category: "wire", uom: "CYL", vendor: "Somebody", cost: 0.01, leadDays: 1 };
    const { body } = await ana.patch<OrderBody>(`/orders/${order.id}/lines/L1`, { sourced, price: 1 });
    expect(body.lines[0]).toMatchObject({ ready: false, price: { floorPrice: 250.67 } });
    const [entry] = await auditOf(order.id);
    expect(entry.detail).toMatchObject({ costEntered: 0.01, costOnFile: 188, itemOnFile: REFRIGERANT.id });
    const { quote } = (await ana.post<QuoteBody>(`/orders/${order.id}/approve`)).body;
    expect(quote.lines[0].unitPrice).toBeGreaterThanOrEqual(250.67);
  });

  it("keeps the name of another maker, and is a manager's to let go when the cost is right", async () => {
    const quote = draftQuote("Q-5911", { line: boughtIn({ brand: "Another Maker", description: "HOSE", cost: 20, unitPrice: 40 }) });
    expectProblem(await store(ana, quote), 403, "manager-required");
    const { status, body } = await store(lou, quote);
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ brand: "Another Maker", description: "HOSE", exception: { approvedBy: MANAGER.name } });
    const [entry] = await auditOf("Q-5911");
    expect(entry.detail).toMatchObject({ belowFloor: [1], costEntered: [{ position: 1, cost: 20, costOnFile: 188, itemOnFile: REFRIGERANT.id }] });
  });

  it("is another part when our number is only a piece of a longer one", async () => {
    for (const mpn of ["R410A2500", "QO1200"]) {
      expect((await store(ana, draftQuote(`Q-592${mpn.length}`, { line: boughtIn({ mpn, cost: 1, unitPrice: 9 }) }))).status, mpn).toBe(201);
    }
  });

  it("is counted by another unit with the help of the pack", async () => {
    const wire = { mpn: WIRE.mpn, brand: WIRE.brand, uom: "FT" as const };
    // 71.50 for 500 ft is 0.143 a foot.
    const quote = draftQuote("Q-5930", { line: boughtIn({ ...wire, qty: 100, cost: 0.01, unitPrice: 0.5 }) });
    const { status, body } = await store(ana, quote);
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ uom: "FT", cost: 0.143, category: "wire" });
    const cheap = draftQuote("Q-5931", { line: boughtIn({ ...wire, qty: 100, cost: 0.01, unitPrice: 0.05 }) });
    expectProblem(await store(ana, cheap), 403, "manager-required");

    const order = await handIn(ana, "9 zz-flange-77x");
    const sourced = { ...wire, description: "X", category: "wire", vendor: "Somebody", cost: 0.01, leadDays: 1 };
    const decided = await ana.patch<OrderBody>(`/orders/${order.id}/lines/L1`, { sourced });
    expect(decided.body.lines[0]).toMatchObject({ sku: { uom: "FT", cost: 0.143 } });
  });

  it("needs a cost by our unit where the pack does not tell, or a manager who knows better", async () => {
    const message = "Our file has Southwire 22964158 by RL. Give what it costs by RL";
    const quote = draftQuote("Q-5940", { line: boughtIn({ mpn: WIRE.mpn, brand: WIRE.brand, uom: "CS", cost: 10, unitPrice: 90 }) });
    expect(expectProblem(await store(ana, quote), 422, "validation-failed").errors).toEqual([{ path: "lines[0].uom", message }]);
    expect((await store(lou, quote)).status).toBe(201);
    expect((await auditOf("Q-5940"))[0].detail).toMatchObject({ costEntered: [{ cost: 10, costOnFile: 71.5, uomOnFile: "RL" }] });

    const order = await handIn(ana, "9 zz-flange-77x");
    const sourced = { mpn: WIRE.mpn, brand: WIRE.brand, uom: "CS", description: "X", category: "wire", vendor: "Somebody", cost: 10, leadDays: 1 };
    const refused = expectProblem(await ana.patch(`/orders/${order.id}/lines/L1`, { sourced }), 422, "validation-failed");
    expect(refused.errors).toEqual([{ path: "sourced.uom", message }]);
  });
});

/* ------------------------------------------------------------------ */
/* What a yes covers                                                   */
/* ------------------------------------------------------------------ */

describe("a manager's yes on a quote", () => {
  const PUMP = boughtIn({ mpn: "ZX-9", brand: "Acme", description: "PUMP", category: "breakers", uom: "EA", cost: 6, qty: 10, unitPrice: 7 });
  let number = 5950;

  /** Lou allows a line, and Ana revises it. */
  async function revised(allowed: Partial<QuoteLine>, change: Partial<QuoteLine>) {
    const id = `Q-${number++}`;
    const first = draftQuote(id, { line: allowed });
    expect((await store(lou, first)).status).toBe(201);
    const again = { kind: "revised" as const, at: "2027-02-01T10:00:00.000Z", by: REP.name };
    return store(ana, { ...draftQuote(id, { line: { ...allowed, ...change } }), sourceTitle: first.sourceTitle, revision: 2, events: [...first.events, again] });
  }

  it("covers what the manager saw, and anything better for us", async () => {
    for (const change of [{}, { qty: 5 }, { unitPrice: 7.5 }, { cost: 5.9 }, { mpn: "zx 9" }]) {
      expect((await revised(PUMP, change)).status, JSON.stringify(change)).toBe(201);
    }
  });

  it("covers no other unit, cost, count, price, number or maker", async () => {
    const changes = [
      { uom: "CS" as const }, { cost: 6.5 }, { uom: "CS" as const, cost: 600, description: "PUMP, CASE OF 100" },
      { qty: 11 }, { unitPrice: 6.9 }, { mpn: "ZX-10" }, { brand: "Apex" },
    ];
    for (const change of changes) expectProblem(await revised(PUMP, change), 403, "manager-required");
  });

  it("ends when an item of ours costs more, or its floor goes up", async () => {
    const own = { unitPrice: 7 };
    await lou.put("/items", { items: [{ id: BREAKER.id, cost: 6 }] });
    const first = draftQuote("Q-5990", { line: own });
    expect((await store(lou, first)).status).toBe(201);
    const again = { kind: "revised" as const, at: "2027-02-01T10:00:00.000Z", by: REP.name };
    const second = { ...draftQuote("Q-5990", { line: own }), sourceTitle: first.sourceTitle, revision: 2, events: [...first.events, again] };
    await lou.put("/items", { items: [{ id: BREAKER.id, cost: 60 }] });
    expectProblem(await store(ana, second), 403, "manager-required");
    await lou.put("/items", { items: [{ id: BREAKER.id, cost: 6 }] });
    expect((await store(ana, second)).status).toBe(201);
  });

  it("ends on an order when the item is sold by another unit", async () => {
    const { body: order } = await ana.post<OrderBody>("/documents", { text: "10 QO120", customerId: HARLAN.id });
    const asked = await ana.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" });
    const yes = await lou.post<OrderBody>(`/exceptions/${asked.body.exceptions[0].id}/answer`, { approved: true });
    expect(yes.body.lines[0]).toMatchObject({ unitPrice: 7, ready: true });
    expect(yes.body.exceptions[0].terms).toMatchObject({ uom: "EA", qty: 10 });
    await lou.put("/items", { items: [{ id: BREAKER.id, uom: "CS" }] });
    const { body } = await ana.get<OrderBody>(`/orders/${order.id}`);
    await lou.put("/items", { items: [{ id: BREAKER.id, uom: "EA" }] });
    expect(body.lines[0].ready).toBe(false);
    expect(JSON.stringify(body.lines[0].issues)).toContain("Lou Becker allowed $7.00 by EA. This is by CS.");
  });
});

