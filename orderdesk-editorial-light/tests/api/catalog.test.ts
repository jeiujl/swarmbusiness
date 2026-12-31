import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Customer, MarginRule, Person, Sku } from "@/lib/types";
import type { ItemsReceipt } from "@/server/api/schemas";
import {
  BREAKER,
  CAPACITOR,
  DOUBLE_BREAKER,
  HARLAN,
  ITEMS,
  MANAGER,
  OXBOW,
  REFRIGERANT,
  REP,
  SCARCE_CAPACITOR,
  WIRE,
} from "./support/book";
import {
  expectProblem,
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Client,
  type OrderBody,
  type PageBody,
  type TestServer,
} from "./support/server";

let server: TestServer;

beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const CSV = { "Content-Type": "text/csv" };

describe("items", () => {
  let api: Client;
  beforeAll(async () => {
    ({ api } = await openShop(server.db));
  });

  it("come back exactly as they went in", async () => {
    for (const item of ITEMS) {
      const { body } = await api.get<Sku>(`/items/${item.id}`);
      expect(body).toEqual(item);
    }
    const list = await api.get<PageBody<Sku>>("/items");
    expect(list.body.data.map((sku) => sku.id)).toEqual(ITEMS.map((sku) => sku.id).sort());
    expect(list.body.next).toBeNull();
  });

  it("are found by part number, by another maker's number and by what people call them", async () => {
    const find = async (q: string) =>
      (await api.get<PageBody<Sku & { via?: string }>>(`/items?q=${encodeURIComponent(q)}`)).body.data;
    expect((await find("QO120"))[0].id).toBe(BREAKER.id);
    const [crossed] = await find("PRCFD455");
    expect(crossed.id).toBe(CAPACITOR.id);
    expect(crossed.via).toContain("PRCFD455");
    expect((await find("jug of 410"))[0].id).toBe(REFRIGERANT.id);
    expect(await find("zzzz-nothing")).toEqual([]);
    const breakers = await api.get<PageBody<Sku>>("/items?category=breakers");
    expect(breakers.body.data.map((sku) => sku.id).sort()).toEqual([BREAKER.id, DOUBLE_BREAKER.id].sort());
  });

  it("change by what is sent, and nothing else", async () => {
    const { body } = await api.put<ItemsReceipt>("/items", {
      items: [
        { id: WIRE.id, cost: 74.25, stock: { MSN: 2 } },
        { id: BREAKER.id, cost: BREAKER.cost },
        { id: "NEW-1", mpn: "HOM120", brand: "Square D", description: "BREAKER 1P 20A HOMELINE", category: "breakers", uom: "EA", cost: 4.1 },
      ],
    });
    expect(body).toMatchObject({ dryRun: false, added: 1, changed: 1, unchanged: 1, leftOut: 0 });

    const wire = await api.get<Sku>(`/items/${WIRE.id}`);
    expect(wire.body).toEqual({ ...WIRE, cost: 74.25, stock: { ...WIRE.stock, MSN: 2 } });
    const added = await api.get<Sku>("/items/NEW-1");
    expect(added.body).toMatchObject({
      kind: expect.stringMatching(/breaker$/),
      leadDays: 7,
      stock: { RFD: 0, MSN: 0, DBQ: 0 },
      subs: [],
    });

    const log = await api.get<PageBody<{ action: string; detail: unknown }>>(`/audit-log?targetId=${WIRE.id}`);
    expect(log.body.data).toEqual([
      expect.objectContaining({
        action: "item.changed",
        detail: { fields: expect.arrayContaining(["cost", "stock"]), cost: { from: 71.5, to: 74.25 } },
      }),
    ]);
  });

  it("drop what is sent as null", async () => {
    await api.put("/items", { items: [{ id: REFRIGERANT.id, compliance: null }, { id: WIRE.id, pack: null }] });
    expect((await api.get<Sku>(`/items/${REFRIGERANT.id}`)).body).not.toHaveProperty("compliance");
    expect((await api.get<Sku>(`/items/${WIRE.id}`)).body).not.toHaveProperty("pack");
    await api.put("/items", { items: [{ id: REFRIGERANT.id, compliance: "epa-608" }, { id: WIRE.id, pack: WIRE.pack }] });
  });

  it("are all saved or none", async () => {
    const answer = await api.put("/items", {
      items: [
        { id: BREAKER.id, cost: 99 },
        { id: "NEW-2", mpn: "X" },
        { id: DOUBLE_BREAKER.id, subs: [{ skuId: "NOPE", grade: "direct", note: "x" }] },
      ],
    });
    const { errors } = expectProblem(answer, 422, "validation-failed");
    expect(errors!.map((error) => error.path)).toEqual(
      expect.arrayContaining(["items[1].brand", "items[1].cost", "items[1].category"]),
    );
    expect((await api.get<Sku>(`/items/${BREAKER.id}`)).body.cost).toBe(BREAKER.cost);

    const substitute = await api.put("/items", {
      items: [
        { id: BREAKER.id, cost: 99, subs: [{ skuId: BREAKER.id, grade: "direct", note: "itself" }] },
        { id: DOUBLE_BREAKER.id, subs: [{ skuId: "NOPE", grade: "direct", note: "x" }] },
      ],
    });
    expect(expectProblem(substitute, 422, "validation-failed").errors).toEqual([
      { path: "items[0].subs[0].skuId", message: "Is the item itself" },
      { path: "items[1].subs[0].skuId", message: "There is no item NOPE" },
    ]);
    const twice = await api.put("/items", { items: [{ id: BREAKER.id, cost: 9 }, { id: BREAKER.id, cost: 8 }] });
    expect(expectProblem(twice, 422, "validation-failed").errors).toEqual([
      { path: "items[1].id", message: `${BREAKER.id} is in the list twice` },
    ]);
  });

  it("may name a substitute that comes in the same call", async () => {
    const twin = (id: string, other: string) => ({
      ...BREAKER,
      id,
      mpn: id,
      aliases: [],
      replaces: [],
      subs: [{ skuId: other, grade: "direct", note: "Same breaker, other box" }],
    });
    const answer = await api.put<ItemsReceipt>("/items", { items: [twin("PAIR-A", "PAIR-B"), twin("PAIR-B", "PAIR-A")] });
    expect(answer.body).toMatchObject({ added: 2 });
    expect((await api.get<Sku>("/items/PAIR-A")).body.subs).toMatchObject([{ skuId: "PAIR-B" }]);
    for (const id of ["PAIR-A", "PAIR-B"]) expect((await api.delete(`/items/${id}`)).status).toBe(204);
  });

  it("say what a change would do without doing it", async () => {
    const { body } = await api.put<ItemsReceipt>("/items?dryRun=true", { items: [{ id: BREAKER.id, cost: 7 }] });
    expect(body).toMatchObject({ dryRun: true, changed: 1 });
    expect((await api.get<Sku>(`/items/${BREAKER.id}`)).body.cost).toBe(BREAKER.cost);
  });

  it("work an open order out again, and leave a quote as it was", async () => {
    const quote = await quoteFor(api, "4 QO230");
    const order = await handIn(api, "4 QO230");
    expect(order.lines[0].sku!.cost).toBe(14);
    await api.put("/items", { items: [{ id: DOUBLE_BREAKER.id, cost: 15 }] });
    const after = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(after.body.lines[0]).toMatchObject({ sku: { cost: 15 }, unitPrice: 25 });
    const kept = await api.get<{ quote: { lines: { cost: number; unitPrice: number }[] } }>(`/quotes/${quote.quote.id}`);
    expect(kept.body.quote.lines[0]).toMatchObject({ cost: 14, unitPrice: quote.quote.lines[0].unitPrice });
    await api.put("/items", { items: [{ id: DOUBLE_BREAKER.id, cost: 14 }] });
  });

  it("are taken out for good, with every offer to use them instead", async () => {
    const quote = await quoteFor(api, "2 TRCFD455");
    const { body: scarce } = await api.get<Sku>(`/items/${SCARCE_CAPACITOR.id}`);
    expect(scarce.subs).toEqual(SCARCE_CAPACITOR.subs);
    expect((await api.delete(`/items/${CAPACITOR.id}`)).status).toBe(204);
    expectProblem(await api.get(`/items/${CAPACITOR.id}`), 404, "not-found");
    expectProblem(await api.delete(`/items/${CAPACITOR.id}`), 404, "not-found");
    expect((await api.get<Sku>(`/items/${SCARCE_CAPACITOR.id}`)).body.subs).toEqual([]);
    const after = await handIn(api, "2 97F9895");
    expect(after.result.lines[0].substitute).toBeNull();
    const kept = await api.get<{ quote: { lines: { skuId: string }[] } }>(`/quotes/${quote.quote.id}`);
    expect(kept.body.quote.lines[0].skuId).toBe(CAPACITOR.id);
  });

  it("are found under their own id, whatever is in it", async () => {
    const ids = ["1/2-13", "50%", "A/50%", "x%2Fy", "a b", "a+b", "a?b", "a#b&c=d", "é", "100%25"];
    const items = ids.map((id, i) => ({ ...BREAKER, id, mpn: `ODD-${i}` }));
    expect((await api.put("/items", { items })).body).toMatchObject({ added: ids.length });
    for (const id of ids) {
      const at = `/items/${encodeURIComponent(id)}`;
      const { status, body } = await api.get<{ id: string }>(at);
      expect({ at, status, id: body.id }).toEqual({ at, status: 200, id });
    }
  });
});

describe("a vendor's price file", () => {
  let api: Client;
  beforeAll(async () => {
    ({ api } = await openShop(server.db));
  });

  const FILE = [
    "Mfr Part No,Mfg,Item Description,Your Net,List Price",
    "QO120,Square D,BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO,6.35,15.50",
    "QO230,Square D,BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO,14.00,38.00",
    "QO115,Square D,BREAKER 1P 15A 120/240V 10KAIC PLUG-ON QO,6.35,15.50",
  ].join("\n");

  it("is tried first and then taken, with the columns it was read by", async () => {
    const trial = await api.put<ItemsReceipt>("/items?dryRun=true", FILE, CSV);
    expect(trial.status).toBe(200);
    expect(trial.body).toMatchObject({ dryRun: true, added: 1, changed: 1, unchanged: 1, leftOut: 0 });
    expect(trial.body.columns).toEqual(
      expect.arrayContaining([
        { field: "part", heading: "Mfr Part No" },
        { field: "cost", heading: "Your Net" },
      ]),
    );
    expect((await api.get<Sku>(`/items/${BREAKER.id}`)).body.cost).toBe(6);

    const taken = await api.put<ItemsReceipt>("/items", FILE, CSV);
    expect(taken.body).toMatchObject({ dryRun: false, added: 1, changed: 1 });
    expect(taken.body.rows.find((row) => row.itemId === BREAKER.id)).toMatchObject({
      outcome: "changed",
      costBefore: 6,
      costAfter: 6.35,
    });
    expect((await api.get<Sku>(`/items/${BREAKER.id}`)).body).toMatchObject({ cost: 6.35, list: 15.5 });
    const order = await handIn(api, "5 QO115");
    expect(order.lines[0].sku).toMatchObject({ mpn: "QO115", cost: 6.35 });
  });

  it("is held when a cost jumps, until someone means it", async () => {
    const jump = "Part Number,Brand,Cost\nQO230,Square D,140.00\nQO120,Square D,6.40\n";
    const refused = expectProblem(await api.put("/items", jump, CSV), 422, "validation-failed");
    expect(refused.errors).toHaveLength(1);
    expect(refused.errors![0].path).toMatch(/^row \d+$/);
    expect((await api.get<Sku>(`/items/${BREAKER.id}`)).body.cost).toBe(6.35);

    const partly = await api.put<ItemsReceipt>("/items?skipProblems=true", jump, CSV);
    expect(partly.body).toMatchObject({ changed: 1, leftOut: 1 });
    expect((await api.get<Sku>(`/items/${DOUBLE_BREAKER.id}`)).body.cost).toBe(14);
    const meant = await api.put<ItemsReceipt>("/items?acceptBigMoves=true", jump, CSV);
    expect(meant.body).toMatchObject({ changed: 1, unchanged: 1, leftOut: 0 });
    expect((await api.get<Sku>(`/items/${DOUBLE_BREAKER.id}`)).body.cost).toBe(140);
  });

  it("without part numbers is refused in plain words", async () => {
    const answer = await api.put("/items", "Color,Weight\nred,12\nblue,14\n", CSV);
    expect(expectProblem(answer, 422, "validation-failed").errors![0].path).toBe("part");
  });
});

describe("accounts", () => {
  let api: Client;
  beforeAll(async () => {
    ({ api } = await openShop(server.db));
  });

  it("come back exactly as they went in", async () => {
    for (const customer of [HARLAN, OXBOW]) {
      const { body } = await api.get<Customer>(`/customers/${customer.id}`);
      expect(body).toEqual(customer);
    }
    const found = await api.get<PageBody<Customer>>("/customers?q=oxbow");
    expect(found.body.data.map((c) => c.id)).toEqual([OXBOW.id]);
  });

  it("change by what is sent, and decide who a sender is from then on", async () => {
    const { body } = await api.put("/customers", {
      customers: [
        { id: OXBOW.id, domains: ["oxbowelectric.example", "OxbowSolar.example"], tier: "key" },
        { id: "C-300", name: "Prairie Refrigeration", tier: "standard", branch: "DBQ", terms: "Net 30" },
        { id: HARLAN.id, name: HARLAN.name },
      ],
    });
    expect(body).toEqual({ added: 1, changed: 1, unchanged: 1 });
    const order = await handIn(api, "1 QO120", { from: { name: "Kim", email: "kim@oxbowsolar.example" } });
    expect(order).toMatchObject({ customer: { id: OXBOW.id }, tier: "key", branch: "MSN" });
    expect((await api.get<Customer>("/customers/C-300")).body).toMatchObject({ trade: "Contractor", contacts: [], lastPaid: {} });
  });

  it("take invoiced prices by date and count the days", async () => {
    const day = new Date(Date.now() - 12 * 86_400_000).toISOString().slice(0, 10);
    await api.put("/customers", {
      customers: [{ id: OXBOW.id, lastPaid: { [BREAKER.id]: { price: 9.75, invoicedOn: day } } }],
    });
    const { body } = await api.get<Customer>(`/customers/${OXBOW.id}`);
    expect(body.lastPaid).toEqual({ [BREAKER.id]: { price: 9.75, daysAgo: 12 } });
    const order = await handIn(api, "1 QO120", { customerId: OXBOW.id });
    expect(order.lines[0]).toMatchObject({ unitPrice: 9.75, price: { basis: "last-paid" } });
    await api.put("/customers", { customers: [{ id: OXBOW.id, lastPaid: { [BREAKER.id]: null } }] });
    expect((await api.get<Customer>(`/customers/${OXBOW.id}`)).body.lastPaid).toEqual({});
  });

  it("refuse a price for something that is not in the catalog", async () => {
    const answer = await api.put("/customers", {
      customers: [{ id: OXBOW.id, lastPaid: { "NO-SUCH": { price: 1, daysAgo: 1 } } }],
    });
    expect(expectProblem(answer, 422, "validation-failed").errors).toEqual([
      { path: "customers[0].lastPaid.NO-SUCH", message: "There is no item NO-SUCH" },
    ]);
  });
});

describe("margin rules", () => {
  it("move every open price at once, and only an admin moves them", async () => {
    const { api, as } = await openShop(server.db);
    const order = await handIn(api, "10 QO120");
    expect(order.lines[0].unitPrice).toBe(10);
    const rule = (await api.get<{ data: MarginRule[] }>("/margin-rules")).body.data.find((r) => r.category === "breakers")!;
    const higher = { ...rule, target: { ...rule.target, counter: 0.5 }, floor: { ...rule.floor, counter: 0.4 } };

    const rep = await as({ scopes: ["read", "write"] });
    expectProblem(await rep.put("/margin-rules", { rules: [higher] }), 403, "scope-missing");
    const { body } = await api.put<{ data: MarginRule[] }>("/margin-rules", { rules: [higher] });
    expect(body.data.find((r) => r.category === "breakers")).toEqual(higher);
    expect(body.data.find((r) => r.category === "wire")).toMatchObject({ target: { counter: 0.4 } });
    const after = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(after.body.lines[0]).toMatchObject({ unitPrice: 12, price: { floorPct: 0.4 } });

    const upsideDown = { ...rule, floor: { ...rule.floor, key: 0.9 } };
    expect(expectProblem(await api.put("/margin-rules", { rules: [upsideDown] }), 422, "validation-failed").errors).toEqual([
      { path: "rules[0].floor.key", message: "Is above the target" },
    ]);
    const log = await api.get<PageBody<{ action: string }>>("/audit-log?targetId=breakers");
    expect(log.body.data.map((row) => row.action)).toEqual(["margin-rules.changed"]);
  });
});

describe("people", () => {
  it("are added, changed and removed, and their keys go with them", async () => {
    const { api } = await openShop(server.db);
    const kit: Person = { id: "kit", name: "Kit Moreno", role: "rep", title: "Counter sales", branch: "MSN" };
    const saved = await api.put<{ data: Person[] }>("/people", { people: [kit, { ...REP, title: "Desk lead" }] });
    expect(saved.body.data).toEqual([{ ...REP, title: "Desk lead" }, kit, MANAGER]);

    const made = await api.post<{ token: string }>("/keys", { name: "Kit", scopes: ["read"], personId: "kit" });
    const { clientWith } = await import("./support/server");
    const kits = clientWith(made.body.token);
    expect((await kits.get("/people")).status).toBe(200);
    expect((await api.delete("/people/kit")).status).toBe(204);
    expectProblem(await kits.get("/people"), 401, "key-invalid");
    const own = await openShop(server.db);
    const lous = await own.as({ scopes: ["admin", "read"], personId: MANAGER.id });
    expectProblem(await lous.delete(`/people/${MANAGER.id}`), 409, "key-in-use");
  });

  it("have a name of their own, and the audit log has the old and the new one", async () => {
    const { api } = await openShop(server.db);
    const people = async () => (await api.get<{ data: Person[] }>("/people")).body.data;
    const before = await people();
    const same = `${MANAGER.name.toUpperCase().replace(" ", "  ")} `;
    // No manager can do it either, so nobody is sent to one.
    for (const who of [api, api.for(MANAGER.id), api.for(REP.id)]) {
      const refused = expectProblem(await who.put("/people", { people: [{ ...REP, name: same }] }), 422, "validation-failed");
      expect(refused.errors).toEqual([{ path: "people[0].name", message: "Is the name of somebody else" }]);
      const twins = ["kit", "kim"].map((id) => ({ ...REP, id, name: "Kit Moreno" }));
      expectProblem(await who.put("/people", { people: twins }), 422, "validation-failed");
      // Written with a letter of another alphabet, or with a character nobody sees.
      for (const alike of [MANAGER.name.replace("e", "\u0435"), MANAGER.name.replace(" ", "\u200d "), MANAGER.name.replace("e", "e\u00ad")]) {
        expect(alike).not.toBe(MANAGER.name);
        expectProblem(await who.put("/people", { people: [{ ...REP, name: alike }] }), 422, "validation-failed");
      }
    }
    expect(await people()).toEqual(before);

    // Two people can swap their names in one call, because nobody shares one then.
    const swapped = [{ ...REP, name: MANAGER.name }, { ...MANAGER, name: REP.name }];
    expect((await api.put("/people", { people: swapped })).status).toBe(200);
    const log = await api.get<PageBody<{ action: string; detail: object }>>(`/audit-log?targetId=${REP.id}`);
    expect(log.body.data[0]).toMatchObject({
      action: "people.changed",
      detail: { from: { name: REP.name, role: "rep" }, to: { name: MANAGER.name, role: "rep" } },
    });
    expect((await api.delete(`/people/${REP.id}`)).status).toBe(204);
    const gone = await api.get<PageBody<{ action: string; detail: object }>>(`/audit-log?targetId=${REP.id}`);
    expect(gone.body.data[0].detail).toMatchObject({ name: MANAGER.name, role: "rep" });
  });
});
