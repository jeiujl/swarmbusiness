import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Sku } from "@/lib/types";
import { orders, priceExceptions } from "@/server/db/schema";
import { BREAKER, CAPACITOR, DOUBLE_BREAKER, HARLAN, MANAGER, OXBOW, REP } from "./support/book";
import {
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

/**
 * A decision belongs to the words of the customer. The catalog changes while an
 * order is open or is revised, rows become lines and stop being lines, and
 * nothing anybody said about one row may end up on another.
 */

let server: TestServer;
let shop: Shop;
let api: Client;
let rep: Client;
let manager: Client;

beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());
beforeEach(async () => {
  shop = await openShop(server.db);
  [api, rep, manager] = [shop.api, shop.api.for(REP.id), shop.api.for(MANAGER.id)];
});

/** Nobody carries the first row until the catalog changes. */
const TEXT = "Mike here, need for Friday:\n\nZORBLATT\n12 QO120\n4 TRCFD455 capacitors\n3 QO230\n\nThx, Mike";
const NEW_ITEM: Sku = { ...DOUBLE_BREAKER, id: "ZOR-ZORBLATT", mpn: "ZORBLATT", brand: "Zorb", description: "ZORBLATT MOUNTING KIT", cost: 210, list: 400 };

const put = async (...items: Sku[]) => expect((await api.put("/items", { items })).status).toBeLessThan(300);
const drop = async (id: string) => expect((await api.delete(`/items/${id}`)).status).toBeLessThan(300);
const read = async (id: string) => (await api.get<OrderBody>(`/orders/${id}`)).body;
const lineOn = (order: OrderBody, words: string) => {
  const line = order.lines.find(({ source }) => source.text.includes(words));
  if (!line) throw new Error(`No line on ${words}`);
  return line;
};
const decide = async (order: OrderBody, words: string, change: object) => {
  const answer = await rep.patch<OrderBody>(`/orders/${order.id}/lines/${lineOn(order, words).id}`, change);
  expect(answer.status).toBe(200);
  return answer.body;
};
/** What each row of the request comes to. */
const rows = (order: OrderBody) =>
  Object.fromEntries(order.lines.map(({ source, sku, qty, unitPrice, removed }) => [source.text, removed ? "off" : [sku?.mpn, qty, unitPrice]]));
const waiting = async () =>
  (await manager.get<PageBody<{ id: string; orderId: string; lineId: string; price: number; line: { source: { text: string } } }>>("/exceptions")).body.data;
const looks = (order: OrderBody) =>
  order.lines.flatMap(({ issues, source }) => (issues.some(({ code }) => code === "look-again") ? [source.text] : []));

describe("an open order, when a new item turns a row into a line", () => {
  it("keeps every decision on the words it was made about", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    expect(Object.keys(rows(order))).toEqual(["12 QO120", "4 TRCFD455 capacitors", "3 QO230"]);
    await decide(order, "QO120", { qty: 24, price: 11 });
    await decide(order, "TRCFD455", { removed: true });
    const before = await decide(order, "QO230", { price: 25 });

    await put(NEW_ITEM);
    const after = await read(order.id);
    expect(after.lines.map(({ id, source }) => [id, source.text])[1]).toEqual(["L2", "12 QO120"]);
    expect(rows(after)).toMatchObject(rows(before));
    // By today's numbers, and with nothing on the new line.
    expect(after.decisions).toMatchObject({ L2: { qty: 24, price: 11 }, L3: { removed: true }, L4: { price: 25 } });
    expect(after.decisions).not.toHaveProperty("L1");

    // Nor do they move when the next decision is stored, or when the item goes again.
    const next = await decide(after, "QO230", { qty: 5 });
    expect(rows(next)).toMatchObject({ "12 QO120": ["QO120", 24, 11], "4 TRCFD455 capacitors": "off", "3 QO230": ["QO230", 5, 25] });
    await drop(NEW_ITEM.id);
    expect(rows(await read(order.id))).toEqual({ "12 QO120": ["QO120", 24, 11], "4 TRCFD455 capacitors": "off", "3 QO230": ["QO230", 5, 25] });
  });

  it("keeps a price a manager was asked for on its line, in the list, and in the answer", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    const asked = await rep.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7.2, reason: "Match the other quote" });
    expect(asked.status).toBe(201);
    await put(NEW_ITEM);

    const [ask] = await waiting();
    expect(ask).toMatchObject({ orderId: order.id, lineId: "L2", price: 7.2, line: { source: { text: "12 QO120" } } });
    const yes = await manager.post<OrderBody>(`/exceptions/${ask.id}/answer`, { approved: true });
    expect(yes.status).toBe(200);
    expect(rows(yes.body)["12 QO120"]).toEqual(["QO120", 12, 7.2]);
    expect(yes.body.exceptions).toMatchObject([{ id: ask.id, lineId: "L2", status: "approved" }]);

    await decide(yes.body, "ZORBLATT", { qty: 2 });
    const filed = await rep.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.body.quote.lines.filter(({ exception }) => exception).map(({ mpn, unitPrice }) => [mpn, unitPrice])).toEqual([["QO120", 7.2]]);
  });

  it("takes a yes from before along as well, and an ask on every line at once", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    for (const [lineId, price] of [["L1", 7.2], ["L2", 11], ["L3", 17]] as const) {
      expect((await rep.post(`/orders/${order.id}/exceptions`, { lineId, price, reason: "Year end" })).status).toBe(201);
    }
    const [first] = await waiting();
    await manager.post(`/exceptions/${first.id}/answer`, { approved: true });
    await put(NEW_ITEM);
    // Stored again, so every ask gets another number while the others still have theirs.
    const after = await decide(await read(order.id), "ZORBLATT", { removed: true });
    expect(after.exceptions.map(({ lineId, price, status }) => [lineId, price, status]).sort()).toEqual([
      ["L2", 7.2, "approved"],
      ["L3", 11, "waiting"],
      ["L4", 17, "waiting"],
    ]);
    expect((await waiting()).map(({ price, line }) => [price, line.source.text])).toEqual([[11, "4 TRCFD455 capacitors"], [17, "3 QO230"]]);
  });
});

describe("a line that means something else now, or is gone", () => {
  it("keeps nothing that was said about the old one, and holds the order until somebody has looked", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24, price: 9 });
    // The number goes to another maker's part, at five times the cost.
    await drop(BREAKER.id);
    await put({ ...BREAKER, id: "GEX-QO120", brand: "Generic", cost: 30, list: 60 });

    const after = await read(order.id);
    expect(after.decisions).toEqual({});
    expect(lineOn(after, "QO120")).toMatchObject({ qty: 12, unitPrice: 50 });
    expect(looks(after)).toEqual(["12 QO120"]);
    expect(after.warnings).toContain("The catalog changed since you decided on line 1. Look at it again.");
    expect(after).toMatchObject({ readiness: { kind: "look", lineIds: ["L1"] }, nextStep: "Check line 1" });
    expectProblem(await rep.post(`/orders/${order.id}/approve`), 409, "order-not-ready");

    const looked = await decide(after, "QO120", { approved: true });
    expect(looked).toMatchObject({ warnings: [], readiness: { kind: "ready" } });
    expect((await rep.post<QuoteBody>(`/orders/${order.id}/approve`)).body.quote.lines[0]).toMatchObject({ skuId: "GEX-QO120", qty: 12, unitPrice: 50 });
  });

  it("leaves what was decided on a line behind while the line is gone, and has it back with the item", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "TRCFD455", { qty: 6 });
    await rep.post(`/orders/${order.id}/exceptions`, { lineId: "L2", price: 11, reason: "Match" });
    const [ask] = await waiting();
    await drop(CAPACITOR.id);
    await put({ ...CAPACITOR, id: "OTH-TRCFD455", brand: "Other", cost: 20 });

    // There is nothing for the manager to answer, and no yes that could land anywhere.
    expect(await waiting()).toEqual([]);
    const refused = expectProblem(await manager.post(`/exceptions/${ask.id}/answer`, { approved: true }), 409, "exception-answered");
    expect(refused.detail).toBe("The catalog has changed since, and the line reads as something else now. This ask no longer stands.");
    const without = await read(order.id);
    expect([without.exceptions, without.decisions, looks(without)]).toEqual([[], {}, ["4 TRCFD455 capacitors"]]);
    // Work on another line leaves it where it is.
    await decide(without, "QO230", { qty: 9 });

    await drop("OTH-TRCFD455");
    await put(CAPACITOR);
    const back = await read(order.id);
    expect(rows(back)["4 TRCFD455 capacitors"]).toEqual(["TRCFD455", 6, 11]);
    expect(looks(back)).toEqual([]);
    expect(await waiting()).toMatchObject([{ id: ask.id, line: { source: { text: "4 TRCFD455 capacitors" } } }]);
    expect((await manager.post(`/exceptions/${ask.id}/answer`, { approved: true })).status).toBe(200);
  });

  it("asks again when another account makes the words mean something else, and says so", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24 });
    // The words mean the same for this one, so there is nothing to look at.
    const other = (await rep.patch<OrderBody>(`/orders/${order.id}`, { customerId: OXBOW.id })).body;
    expect([rows(other)["12 QO120"][1], looks(other)]).toEqual([24, []]);
  });

  it("does not ask about an order nobody had worked on", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await put(NEW_ITEM);
    const after = await read(order.id);
    expect([after.lines.length, looks(after), after.warnings]).toEqual([4, [], []]);
  });
});

describe("a quote on file", () => {
  it("keeps what it says, and its revision starts from the lines as they were filed", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24 });
    await decide(order, "TRCFD455", { removed: true });
    const first = (await rep.post<QuoteBody>(`/orders/${order.id}/approve`)).body;
    const filed = (quote: QuoteBody["quote"]) => quote.lines.map(({ asWritten, mpn, qty, unitPrice }) => [asWritten, mpn, qty, unitPrice]);
    const sold = [["12 QO120", "QO120", 24, 8.9], ["3 QO230", "QO230", 3, 23.34]];
    expect(filed(first.quote)).toEqual(sold);

    await put(NEW_ITEM);
    expect(filed((await api.get<QuoteBody>(`/quotes/${first.quote.id}`)).body.quote)).toEqual(sold);
    expect(rows(await read(order.id))).toEqual({ "12 QO120": ["QO120", 24, 8.9], "4 TRCFD455 capacitors": "off", "3 QO230": ["QO230", 3, 23.34] });

    const { body: again } = await rep.post<OrderBody>(`/orders/${order.id}/revise`);
    expect(rows(again)).toMatchObject({ "12 QO120": ["QO120", 24, 8.9], "4 TRCFD455 capacitors": "off", "3 QO230": ["QO230", 3, 23.34] });
    // The row that was no line then is not on the quote, so nobody has decided on it.
    expect(looks(again)).toEqual(["ZORBLATT"]);
    expect(again.warnings).toEqual(["The catalog changed since you worked on this order. Look at line 1 again."]);
    expectProblem(await rep.post(`/orders/${order.id}/approve`), 409, "order-not-ready");

    await decide(again, "ZORBLATT", { removed: true });
    const second = (await rep.post<QuoteBody>(`/orders/${order.id}/approve`)).body;
    expect(second.quote.revision).toBe(2);
    expect(filed(second.quote)).toEqual(sold);
  });

  it("opens again as it was when the catalog is the same", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24 });
    await rep.post(`/orders/${order.id}/approve`);
    const { body: again } = await rep.post<OrderBody>(`/orders/${order.id}/revise`);
    expect([looks(again), again.warnings, again.nextStep]).toEqual([[], [], "Approve order"]);
  });

  it("asks about the new lines of an order that was closed after somebody worked on it", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24 });
    await api.post(`/orders/${order.id}/close`, { reason: "Came in twice." });
    await put(NEW_ITEM);
    const { body: again } = await rep.post<OrderBody>(`/orders/${order.id}/revise`);
    expect(rows(again)["12 QO120"]).toEqual(["QO120", 24, 8.9]);
  });
});

describe("orders from before the words were kept with a decision", () => {
  /** As they were stored then: by the number of the line, and nothing else. */
  const forget = async (id: string) => {
    const [{ decisions }] = await server.db.select({ decisions: orders.decisions }).from(orders).where(eq(orders.id, id));
    const old = Object.fromEntries(Object.entries(decisions).flatMap(([key, { at, ...rest }]) => (at && /^L\d+$/.test(key) ? [[key, rest]] : [])));
    await server.db.update(orders).set({ decisions: old }).where(eq(orders.id, id));
    return old;
  };

  it("go by the reading they were made with", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24, price: 11 });
    await rep.post(`/orders/${order.id}/exceptions`, { lineId: "L3", price: 17, reason: "Match" });
    expect(await forget(order.id)).toMatchObject({ L1: { qty: 24 }, L3: {} });
    expect(rows(await read(order.id))["12 QO120"]).toEqual(["QO120", 24, 11]);

    await put(NEW_ITEM);
    const after = await read(order.id);
    expect(rows(after)).toMatchObject({ "12 QO120": ["QO120", 24, 11], "4 TRCFD455 capacitors": ["TRCFD455", 4, 15.42] });
    expect(await waiting()).toMatchObject([{ price: 17, lineId: "L4", line: { source: { text: "3 QO230" } } }]);
  });

  it("so does an old quote that is revised", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await decide(order, "QO120", { qty: 24 });
    await rep.post(`/orders/${order.id}/approve`);
    await forget(order.id);
    await put(NEW_ITEM);
    expect(rows(await read(order.id))["12 QO120"]).toEqual(["QO120", 24, 8.9]);
    const { body: again } = await rep.post<OrderBody>(`/orders/${order.id}/revise`);
    expect(rows(again)["12 QO120"]).toEqual(["QO120", 24, 8.9]);
    expect(looks(again)).toEqual(["ZORBLATT"]);
  });
});

describe("the manager's list", () => {
  it("fills its pages with asks that stand, past those that do not", async () => {
    const made = [];
    for (const words of ["2 TRCFD455", "3 TRCFD455", "4 QO120", "5 QO120"]) {
      const order = await handIn(rep, words, { customerId: HARLAN.id });
      await rep.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: words.includes("QO120") ? 7 : 11, reason: words });
      made.push(order.id);
    }
    await drop(CAPACITOR.id);
    const first = (await manager.get<PageBody<{ orderId: string }>>("/exceptions?limit=1")).body;
    expect(first.data.map(({ orderId }) => orderId)).toEqual([made[2]]);
    const second = (await manager.get<PageBody<{ orderId: string }>>(`/exceptions?limit=1&cursor=${first.next}`)).body;
    expect([second.data.map(({ orderId }) => orderId), second.next]).toEqual([[made[3]], null]);
  });
});

describe("what is stored", () => {
  it("takes an ask on a line whose old number another ask still has", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    await rep.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7.2, reason: "Match" });
    await put(NEW_ITEM);
    const asked = await rep.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 260, reason: "Year end" });
    expect(asked.status).toBe(201);
    expect(asked.body.exceptions.map(({ lineId, price }) => [lineId, price]).sort()).toEqual([["L1", 260], ["L2", 7.2]]);
    // Asked again, the newer one counts, and the other line keeps its own.
    const again = await rep.post<OrderBody>(`/orders/${order.id}/exceptions`, { lineId: "L2", price: 7.5, reason: "Match" });
    expect(again.body.exceptions.map(({ lineId, price }) => [lineId, price]).sort()).toEqual([["L1", 260], ["L2", 7.5]]);
  });

  it("has one line for each ask, wherever it moved", async () => {
    const order = await handIn(rep, TEXT, { customerId: HARLAN.id });
    for (const [lineId, price] of [["L1", 7.2], ["L2", 11], ["L3", 17]] as const) await rep.post(`/orders/${order.id}/exceptions`, { lineId, price, reason: "Match" });
    await put(NEW_ITEM);
    await decide(await read(order.id), "ZORBLATT", { qty: 2 });
    await drop(NEW_ITEM.id);
    await decide(await read(order.id), "QO230", { qty: 7 });
    const stored = await server.db
      .select({ lineId: priceExceptions.lineId, price: priceExceptions.price })
      .from(priceExceptions)
      .where(sql`${priceExceptions.orderId} = ${order.id} and ${priceExceptions.supersededAt} is null`);
    expect(stored.sort((a, b) => a.price - b.price)).toEqual([
      { lineId: "L1", price: 7.2 },
      { lineId: "L2", price: 11 },
      { lineId: "L3", price: 17 },
    ]);
  });
});
