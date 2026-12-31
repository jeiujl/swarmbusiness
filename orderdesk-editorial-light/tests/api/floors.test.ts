import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { QuoteLine } from "@/lib/types";
import { OPERATIONS } from "@/server/api/operations";
import { BREAKER, CAPACITOR, HARLAN, MANAGER, REFRIGERANT, REP, RULES, WIRE } from "./support/book";
import { at, draftQuote, nextMinute } from "./support/quote";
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
        { what: "the mark for EPA 608", body: { items: [{ id: REFRIGERANT.id, compliance: null }] } },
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
        account("the sales tax", { taxExempt: true }),
        account("the branch, which has a tax of its own", { branch: "MSN" }),
        account("the terms", { terms: "Net 120" }),
        account("a hold on the account", { flags: [{ kind: "credit-hold", note: "x" }] }),
        { what: "a new account without sales tax", body: { customers: [{ ...NEW_ACCOUNT, tier: "counter", taxExempt: true }] } },
      ],
      allowed: [
        account("an address and the last price", { address: HARLAN.address, lastPaid: { [BREAKER.id]: { price: 1, daysAgo: 1 } } }),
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
        { what: "somebody else's title", body: { people: [{ ...MANAGER, title: "Driver" }] } },
        { what: "the manager's name", body: { people: [{ ...REP, name: "lou  becker " }] } },
        { what: "somebody new by the manager's name", body: { people: [{ ...REP, id: "kit", name: MANAGER.name }] } },
      ],
      allowed: [
        { what: "a new rep", body: { people: [{ ...REP, id: "kit", name: "Kit" }] } },
        { what: "their own title", body: { people: [{ ...REP, title: "Counter sales" }] } },
      ],
    },
    removePerson: { manager: [{ what: "a manager", ids: { personId: MANAGER.id } }], allowed: [{ what: "a rep", ids: { personId: "kit" } }] },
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
    changeOrder: { allowed: [{ what: "another account", ids: line, body: { customerId: HARLAN.id } }] },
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

  it("is refused without a cost by the unit asked, whatever cheaper number of ours stands beside it", async () => {
    const { mpn, brand } = REFRIGERANT;
    const both = `${mpn} ${BREAKER.mpn}`;
    const message = `Our file has ${brand} ${mpn} by the cylinder. Give what it costs by the cylinder. If this is another part, a manager can file it`;
    const quote = draftQuote("Q-5970", { line: boughtIn({ mpn: both, uom: "EA", unitPrice: 9 }) });
    expect(expectProblem(await store(ana, quote), 422, "validation-failed").errors).toEqual([{ path: "lines[0].uom", message }]);
    const order = await handIn(ana, "9 zz-flange-77x");
    const sourced = { mpn: both, brand, uom: "EA", description: "X", category: "wire", vendor: "Somebody", cost: 0.01, leadDays: 1 };
    const refused = expectProblem(await ana.patch(`/orders/${order.id}/lines/L1`, { sourced }), 422, "validation-failed");
    expect(refused.errors).toEqual([{ path: "sourced.uom", message }]);

    // Whoever reads the log finds the one that matters first, and all the others.
    expect((await store(lou, quote)).status).toBe(201);
    const known = { itemOnFile: REFRIGERANT.id, costOnFile: 188, uomOnFile: "CYL", alsoOnFile: [{ item: BREAKER.id, cost: 6, uom: "EA" }] };
    expect((await auditOf("Q-5970"))[0].detail).toMatchObject({ costEntered: [{ position: 1, cost: 0.01, ...known }] });
    expect((await lou.patch(`/orders/${order.id}/lines/L1`, { sourced })).status).toBe(200);
    expect((await auditOf(order.id))[0].detail).toMatchObject({ costEntered: 0.01, ...known });
  });

  it("is recognized by a short number where the maker stands beside it", async () => {
    const short = { ...NEW_ITEM, brand: "Aprilaire" };
    const items = [{ ...short, id: "APR-10", mpn: "10", cost: 40 }, { ...short, id: "SQD-H361", mpn: "H361", brand: "Square D", cost: 221 }];
    expect((await lou.put("/items", { items })).status).toBe(200);
    const ask = (mpn: string, brand: string, id = "Q-5971") =>
      store(ana, draftQuote(id, { line: boughtIn({ mpn, brand, uom: "EA", cost: 1, unitPrice: 9 }) }));
    for (const [mpn, brand] of [["H361 SWITCH", "Square D"], ["SQD H361", "x"], ["SWITCH H361", "by Square D Co"], ["Н361 SWITCH", "Square D"], ["Square D H361 switch", "None"], ["10 WATER PANEL", "Aprilaire"]]) {
      expect(expectProblem(await ask(mpn, brand), 403, "manager-required").detail, mpn).toMatch(/its floor is \$(294\.67|53\.34)/);
    }
    expect((await ask("10 AMP FUSE", "Bussmann")).status).toBe(201);
    // Another one of ours inside a number that is ours as a whole does not count.
    const elbow = { ...short, id: "SQD-EL-H361", mpn: "EL-H361", brand: "Square D", cost: 6 };
    expect((await lou.put("/items", { items: [elbow] })).status).toBe(200);
    items.push(elbow);
    expect((await ask("EL-H361", "Square D", "Q-5978")).status).toBe(201);
    expect((await ask("EL-H361 90", "Square D", "Q-5979")).status).toBe(403);
    for (const { id } of items) await lou.delete(`/items/${id}`);
  });

  it("goes into no quote under an id of ours that is written another way", async () => {
    for (const skuId of ["hon-r410a25", "HON-R410A25 ", "R410A25", "SPECIAL-HON-R410A25", "SPECIAL-"]) {
      const wrong = expectProblem(await store(lou, draftQuote("Q-5972", { line: boughtIn({ skuId, mpn: "RX25" }) })), 422, "validation-failed");
      expect(wrong.errors![0].path, skuId).toBe("lines[0].skuId");
      expect(wrong.errors![0].message, skuId).toMatch(/^Is not in the catalog on the server/);
    }
    const near = await store(lou, draftQuote("Q-5972", { line: boughtIn({ skuId: "hon-r410a25", mpn: "RX25" }) }));
    expect(near.body).toMatchObject({ errors: [{ message: "Is not in the catalog on the server. Our file has it as HON-R410A25" }] });
    // The two ways the screens write one: a line that was read, and one that was added by hand.
    for (const skuId of ["SPECIAL-L12", "SPECIAL-A1"]) {
      const free = boughtIn({ skuId, mpn: "RX25", uom: "EA", cost: 1, unitPrice: 9 });
      expect((await store(ana, draftQuote(`Q-597${skuId.length - 8}`, { line: free }))).status, skuId).toBe(201);
    }
  });

  it("can be worked with by others once a manager has filed it, as long as it costs no less", async () => {
    const kit = boughtIn({ mpn: "TIE KIT QO120", brand: BREAKER.brand, description: "HANDLE TIE KIT", uom: "PK", qty: 2, cost: 6, unitPrice: 20 });
    const first = draftQuote("Q-5980", { line: kit });
    expectProblem(await store(ana, first), 422, "validation-failed");
    expect((await store(lou, first)).status).toBe(201);
    const again = { kind: "revised" as const, at: at(nextMinute()), by: REP.name };
    const second = (change: Partial<QuoteLine>) =>
      store(ana, { ...draftQuote("Q-5980", { line: { ...kit, ...change } }), sourceTitle: first.sourceTitle, revision: 2, events: [...first.events, again] });
    for (const change of [{ cost: 5 }, { uom: "BX" as const }, { mpn: "COVER QO120" }, { brand: "Eaton" }]) {
      expect(expectProblem(await second(change), 422, "validation-failed").errors![0].path, JSON.stringify(change)).toBe("lines[0].uom");
    }
    expect((await second({ qty: 3 })).status).toBe(201);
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
    const message = "Our file has Southwire 22964158 by the roll. Give what it costs by the roll. If this is another part, a manager can file it";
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
    const again = { kind: "revised" as const, at: at(nextMinute()), by: REP.name };
    return store(ana, { ...draftQuote(id, { line: { ...allowed, ...change } }), sourceTitle: first.sourceTitle, revision: 2, events: [...first.events, again] });
  }

  it("covers what the manager saw, and anything better for us", async () => {
    for (const change of [{}, { qty: 5 }, { unitPrice: 7.5 }, { cost: 5.9 }, { mpn: "zx 9" }, { description: " Pu mp" }]) {
      expect((await revised(PUMP, change)).status, JSON.stringify(change)).toBe(201);
    }
  });

  it("covers no other unit, cost, count, price, number or maker", async () => {
    const changes = [
      { uom: "CS" as const }, { cost: 6.5 }, { uom: "CS" as const, cost: 600, description: "PUMP, CASE OF 100" },
      { qty: 11 }, { unitPrice: 6.9 }, { mpn: "ZX-10" }, { brand: "Apex" }, { description: "CHILLER 4 TON" },
    ];
    for (const change of changes) expectProblem(await revised(PUMP, change), 403, "manager-required");
  });

  it("ends when an item of ours costs more, or its floor goes up", async () => {
    const own = { unitPrice: 7 };
    await lou.put("/items", { items: [{ id: BREAKER.id, cost: 6 }] });
    const first = draftQuote("Q-5990", { line: own });
    expect((await store(lou, first)).status).toBe(201);
    const again = { kind: "revised" as const, at: at(nextMinute()), by: REP.name };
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
    // Seven dollars was for a piece, so it is no price for a case, whoever allowed it.
    expect(body.lines[0]).toMatchObject({ ready: false, issues: expect.arrayContaining([expect.objectContaining({ code: "look-again", message: "When this was decided on, the item was sold in another unit." })]) });
    expect([body.lines[0].unitPrice === 7, body.exceptions, body.readiness.kind]).toEqual([false, [], "look"]);
  });
});

