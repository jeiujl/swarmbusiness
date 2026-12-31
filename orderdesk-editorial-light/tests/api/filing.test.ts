import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Quote, QuoteEvent, QuoteLine } from "@/lib/types";
import { organizations } from "@/server/db/schema";
import { BREAKER, HARLAN, MANAGER, OXBOW, REP } from "./support/book";
import {
  expectProblem,
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Answer,
  type Client,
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

const LINE: QuoteLine = {
  position: 1,
  skuId: BREAKER.id,
  mpn: BREAKER.mpn,
  brand: BREAKER.brand,
  description: BREAKER.description,
  asWritten: "10 QO120",
  qty: 10,
  uom: "EA",
  unitPrice: 9,
  extended: 90,
  cost: 6,
  marginPct: 0.3333,
  recovered: 0,
  floorPct: 0.25,
  category: "breakers",
  availability: "In stock, Rockford",
};

/** Bought in: the server has never heard of it. */
const BOUGHT_IN: Partial<QuoteLine> = {
  skuId: "SPECIAL-L1",
  mpn: "E-2210",
  brand: "Elsewhere",
  description: "SPECIAL ENCLOSURE",
  vendor: "Elsewhere Supply",
  category: "disconnects",
};

const at = (minute: number) => new Date(Date.UTC(2027, 0, 12, 15, minute)).toISOString();
let minute = 0;

type Draft = Omit<Partial<Quote>, "lines"> & { line?: Partial<QuoteLine> };

/** A quote from the browser of someone called Pat, over one line. */
function quoteWith(id: string, { line, ...more }: Draft = {}): Quote {
  const sold = { ...LINE, ...line };
  sold.extended = Math.round(sold.qty * sold.unitPrice * 100) / 100;
  const cost = sold.qty * sold.cost;
  const approved = at(minute++);
  return {
    id,
    revision: 1,
    rfqId: null,
    sourceTitle: `Parts ${id}`,
    channel: "email",
    receivedAt: at(0),
    createdAt: approved,
    validUntil: "2099-01-01T00:00:00.000Z",
    customer: { id: HARLAN.id, name: HARLAN.name, address: HARLAN.address, terms: HARLAN.terms, tier: HARLAN.tier },
    contact: "Nell Harlan",
    po: null,
    job: null,
    needBy: null,
    rush: false,
    delivery: "will-call",
    branch: "RFD",
    lines: [sold],
    notQuoted: [],
    notices: [],
    totals: {
      lines: 1,
      subtotal: sold.extended,
      cost,
      marginPct: (sold.extended - cost) / sold.extended,
      freight: 0,
      freightLabel: "Will call",
      tax: 0,
      total: sold.extended,
      recovered: 0,
    },
    approval: { by: "Pat Doyle", seconds: 30, touches: 1 },
    events: [{ kind: "approved", at: approved, by: "Pat Doyle" }],
    ...more,
  };
}

const store = (client: Client, quote: object) => client.post<QuoteBody>("/quotes", quote);
const ALLOWED = { reason: "He said yes on the phone.", approvedBy: MANAGER.name };
const auditOf = async (targetId: string) =>
  (await shop.api.get<PageBody<{ action: string; by: string; detail: Record<string, unknown> }>>(`/audit-log?targetId=${targetId}`)).body.data;

describe("a price under the floor", () => {
  const CHEAP = { unitPrice: 7, exception: ALLOWED };

  it("is not filed for a rep, whatever names and figures come along", async () => {
    const plain = expectProblem(await store(ana, quoteWith("Q-6001", { line: { unitPrice: 7 } })), 403, "manager-required");
    expect(plain.detail).toBe("Line 1, QO120, is at $7.00 and its floor is $8.00. Ana Ruiz is not a manager.");
    expect(plain.errors).toEqual([{ path: "lines[0].unitPrice", message: "Is under the floor of $8.00" }]);

    const lies: Draft[] = [
      { line: CHEAP, approval: { by: MANAGER.name, seconds: 1, touches: 1 } },
      { line: { ...CHEAP, cost: 1, floorPct: 0.01, marginPct: 0.85 } },
      { line: { ...CHEAP, category: "wire" } },
      { line: { ...CHEAP, vendor: "Somebody" } },
      { line: CHEAP, customer: { ...quoteWith("Q-6001").customer, tier: "key" } },
    ];
    for (const lie of lies) expectProblem(await store(ana, quoteWith("Q-6001", lie)), 403, "manager-required");
    expectProblem(await ana.get("/quotes/Q-6001"), 404, "not-found");
    expectProblem(await ana.post("/quotes/Q-6001/release"), 501, "not-configured");
  });

  it("is filed for a manager, under the manager's name", async () => {
    const { status, body } = await store(lou, quoteWith("Q-6002", { line: { ...CHEAP, exception: { ...ALLOWED, approvedBy: "Pat Doyle" } } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({
      unitPrice: 7, cost: 6, floorPct: 0.25, exception: { reason: ALLOWED.reason, approvedBy: MANAGER.name },
    });
    const [entry] = await auditOf("Q-6002");
    expect(entry).toMatchObject({ action: "quote.stored", by: MANAGER.name, detail: { belowFloor: [1] } });
    // Once it is on file, a rep can work with it.
    expect((await store(ana, quoteWith("Q-6002", { ...body.quote, line: body.quote.lines[0] } as Draft))).status).toBe(200);
  });

  it("goes by who a shared key speaks for", async () => {
    const quote = quoteWith("Q-6003", { line: { unitPrice: 7 } });
    const nameless = expectProblem(await store(shop.api, quote), 403, "manager-required");
    expect(nameless.detail).toContain("Name the manager in the OrderDesk-Person header");
    expectProblem(await store(shop.api.for(REP.id), quote), 403, "manager-required");
    expect((await store(shop.api.for(MANAGER.id), quote)).status).toBe(201);
  });

  it("is filed for a rep on a shared key when the line names the manager who allowed it", async () => {
    const strangers = [REP.name, "Pat Doyle", ""];
    for (const approvedBy of strangers) {
      const quote = quoteWith("Q-6007", { line: { unitPrice: 7, exception: { ...ALLOWED, approvedBy } } });
      expect((await store(shop.api.for(REP.id), quote)).status, approvedBy).toBeGreaterThanOrEqual(400);
    }
    const { status, body } = await store(shop.api.for(REP.id), quoteWith("Q-6007", { line: CHEAP }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toEqual(ALLOWED);
    const [entry] = await auditOf("Q-6007");
    expect(entry).toMatchObject({ action: "quote.stored", by: REP.name, detail: { belowFloor: [1] } });
  });

  it("is noticed on a revision as well", async () => {
    const first = quoteWith("Q-6004");
    expect((await store(ana, first)).status).toBe(201);
    const revised: QuoteEvent = { kind: "revised", at: at(minute++), by: REP.name };
    const second = quoteWith("Q-6004", { revision: 2, line: CHEAP, events: [...first.events, revised] });
    expectProblem(await store(ana, second), 403, "manager-required");
    // Nor can the first one be sent again with another price in it.
    expectProblem(await store(ana, { ...quoteWith("Q-6004", { line: CHEAP }), createdAt: first.createdAt, events: first.events }), 409, "quote-number-taken");
    expect((await store(lou, second)).status).toBe(201);
    const { body } = await ana.get<QuoteBody>("/quotes/Q-6004");
    expect(body).toMatchObject({ revisions: 2, quote: { lines: [{ unitPrice: 7, exception: { approvedBy: MANAGER.name } }] } });
  });

  it("stays allowed on the next revision, for the same item and at no less", async () => {
    const first = quoteWith("Q-6006", { line: CHEAP });
    expect((await store(lou, first)).status).toBe(201);
    const next = (line: Partial<QuoteLine>) => {
      const revised: QuoteEvent = { kind: "revised", at: at(minute++), by: REP.name };
      return quoteWith("Q-6006", { revision: 2, line, events: [...first.events, revised] });
    };
    expectProblem(await store(ana, next({ unitPrice: 6.5, exception: ALLOWED })), 403, "manager-required");
    const { status, body } = await store(ana, next({ unitPrice: 7, qty: 12 }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toEqual({ reason: ALLOWED.reason, approvedBy: MANAGER.name });
  });

  it("needs nobody's word when it clears the floor after all", async () => {
    const { status, body } = await store(ana, quoteWith("Q-6005", { line: { unitPrice: 8, exception: ALLOWED } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0].exception).toBeUndefined();
  });
});

describe("the figures on a quote", () => {
  it("come from the catalog, the account and the rules on file", async () => {
    const given = quoteWith("Q-6101", { line: { cost: 2, marginPct: 0.7, floorPct: 0.01, category: "wire" } });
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
    const given = quoteWith("Q-6102");
    expect((await store(ana, given)).status).toBe(201);
    await shop.api.put("/items", { items: [{ id: BREAKER.id, cost: 60 }] });
    const again = await store(ana, given);
    await shop.api.put("/items", { items: [{ id: BREAKER.id, cost: BREAKER.cost }] });
    expect(again.status).toBe(200);
    expect(again.body.quote.lines[0].cost).toBe(6);
  });

  it("are the rep's own for a part that is bought in, checked all the same and on record as that", async () => {
    const { status, body } = await store(ana, quoteWith("Q-6103", { line: { ...BOUGHT_IN, cost: 5, unitPrice: 9 } }));
    expect(status).toBe(201);
    expect(body.quote.lines[0]).toMatchObject({ cost: 5, floorPct: 0.25, marginPct: 4 / 9 });
    const [entry] = await auditOf("Q-6103");
    expect(entry).toMatchObject({ by: REP.name, detail: { costEntered: [{ position: 1, cost: 5, by: REP.name }] } });

    expectProblem(await store(ana, quoteWith("Q-6104", { line: { ...BOUGHT_IN, cost: 8, unitPrice: 9 } })), 403, "manager-required");
    // Without a category there is no telling which floor it has, so the highest one counts.
    expectProblem(await store(ana, quoteWith("Q-6104", { line: { ...BOUGHT_IN, category: undefined, cost: 8, unitPrice: 9 } })), 403, "manager-required");
  });

  it("cannot be worked out for an item nobody has on file, or for nothing", async () => {
    const strange = expectProblem(await store(ana, quoteWith("Q-6105", { line: { skuId: "SQD-QO999" } })), 422, "validation-failed");
    expect(strange.errors).toEqual([{ path: "lines[0].skuId", message: "Is not in the catalog on the server" }]);
    expectProblem(await store(lou, quoteWith("Q-6105", { line: { unitPrice: 0 } })), 422, "validation-failed");
    const nobody = quoteWith("Q-6105");
    nobody.customer.id = "C-999";
    expect(expectProblem(await store(ana, nobody), 422, "validation-failed").errors![0].path).toBe("customer.id");
  });

  it("follow the counter's rules when there is no account", async () => {
    const walkIn = quoteWith("Q-6106");
    walkIn.customer = { ...walkIn.customer, id: null, name: "Counter sale", tier: "key" };
    expect((await store(ana, walkIn)).body.quote.customer.tier).toBe("counter");
  });
});

describe("whose name is on it", () => {
  it("is the key's own person, for approvals and for everything that happened", async () => {
    const given = quoteWith("Q-6201", { approval: { by: MANAGER.name, seconds: 3, touches: 1 } });
    given.events[0].by = MANAGER.name;
    expect((await store(ana, given)).body.quote).toMatchObject({ approval: { by: REP.name }, events: [{ by: REP.name }] });
    given.events.push({ kind: "won", at: at(minute++), by: MANAGER.name });
    expect((await store(ana, given)).body.quote.events!.at(-1)).toMatchObject({ kind: "won", by: REP.name });
  });

  it("stays with whoever is on file already", async () => {
    const given = quoteWith("Q-6202");
    await store(shop.api, given);
    given.events.push({ kind: "sent", at: at(minute++), by: "Pat Doyle" });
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

  it("nor the tiers with the lowest floors", async () => {
    const floor = { key: 0.1, contract: 0.15, standard: 0.2, counter: 0.25 };
    expect((await shop.api.put("/margin-rules", { rules: [{ category: "wire", target: { ...floor }, floor }] })).status).toBe(200);
    const answer = refused(await ana.put("/customers", { customers: [{ id: OXBOW.id, tier: "contract" }] }));
    expect(answer.errors).toEqual([{ path: "customers[0].tier", message: "Can only be set to contract by a manager" }]);
    refused(await ana.put("/customers", { customers: [NEW_ACCOUNT] }));
    expect((await ana.put("/customers", { customers: [{ ...NEW_ACCOUNT, tier: "standard" }, { id: HARLAN.id, terms: "Net 45" }] })).status).toBe(200);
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
    const mine = quoteWith("Q-7001");
    expect((await store(ana, mine)).status).toBe(201);
    // The same request, approved a minute later at the next desk.
    const other = quoteWith("Q-7001", { sourceTitle: mine.sourceTitle });
    const clash = expectProblem(await store(lou, other), 409, "quote-number-taken");
    expect(clash).toMatchObject({ nextId: "Q-7002" });
    expect(clash.detail).toBe("Q-7001 is already on file with a different approval. The next free number is Q-7002.");
    expect((await store(lou, { ...other, id: "Q-7002" })).status).toBe(201);

    expect(expectProblem(await store(lou, quoteWith("Q-7001")), 409, "quote-number-taken")).toMatchObject({ nextId: "Q-7003" });
    const { quote } = await quoteFor(shop.api);
    expect(quote.id).toBe("Q-7003");
    expect(expectProblem(await store(lou, quoteWith("Q-7003")), 409, "quote-number-taken")).toMatchObject({ nextId: "Q-7004" });
  });

  it("offers no new one for an older copy of the same quote", async () => {
    const first = quoteWith("Q-7010");
    await store(ana, first);
    const revised: QuoteEvent = { kind: "revised", at: at(minute++), by: REP.name };
    await store(ana, quoteWith("Q-7010", { revision: 2, events: [...first.events, revised] }));
    const old = expectProblem(await store(ana, first), 409, "quote-number-taken");
    expect(old.nextId).toBeUndefined();
    expect(old.detail).toBe("Q-7010 is already on file at revision 2, which is newer than this one. Revise the order here to give it a number of its own.");
  });

  it("two of one new number at the same moment get one place", async () => {
    const answers = await Promise.all([store(ana, quoteWith("Q-7020", { sourceTitle: "A" })), store(lou, quoteWith("Q-7020", { sourceTitle: "B" }))]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it("cannot run far ahead of the others", async () => {
    const far = expectProblem(await store(ana, quoteWith("Q-999999999")), 422, "validation-failed");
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
  const given = quoteWith("Q-7100", { sourceTitle: "Parts for\r\n the  Loomis\tjob" });
  expect((await store(ana, given)).body.quote.sourceTitle).toBe("Parts for the Loomis job");
  expect((await store(ana, given)).status).toBe(200);
});
