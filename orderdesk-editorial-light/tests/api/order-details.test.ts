import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { isoDay } from "@/lib/format";
import { CAPACITOR, HARLAN, MANAGER, REP, SCARCE_CAPACITOR } from "./support/book";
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

/** What a customer says on the phone after the request was read, set on the order as a whole. */

let server: TestServer;
let shop: Shop;
let api: Client;
let rep: Client;

beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());
beforeEach(async () => {
  shop = await openShop(server.db);
  [api, rep] = [shop.api, shop.api.for(REP.id)];
});

const HURRY = "Need these ASAP please.\n\n4 QO120\n2 QO230\n\nPO 77120\n\nthanks, Nell";
const inDays = (days: number) => isoDay(new Date(Date.now() + days * 86_400_000));
const set = (id: string, details: unknown, more: object = {}) => rep.patch<OrderBody>(`/orders/${id}`, { ...more, details });

describe("the details of an open order", () => {
  it("change the freight, and go on the quote", async () => {
    const order = await handIn(rep, HURRY, { customerId: HARLAN.id });
    expect(order.totals.freightLabel).toBe("Rush courier");
    await rep.patch(`/orders/${order.id}/lines/L1`, { qty: 6 });

    const day = inDays(9);
    const told = { delivery: "will-call", needBy: day, po: "88341", job: "Unit 4 rooftop", contact: "Dana Cole", shipTo: "44 Harbor Rd\nRockford" };
    const { status, body } = await set(order.id, told);
    expect(status).toBe(200);
    expect(body.totals).toMatchObject({ freight: 0, freightLabel: "Will call" });
    expect(body.lines[0].qty, "what was decided on the lines stays").toBe(6);
    expect(body.result.header).toMatchObject({
      delivery: "will-call",
      po: { value: "88341", span: null },
      needBy: { value: day, span: null },
      byHand: expect.arrayContaining(["delivery", "po", "job", "contact", "needBy", "shipTo"]),
    });

    const { body: filed } = await rep.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.quote).toMatchObject({ delivery: "will-call", po: "88341", job: "Unit 4 rooftop", contact: "Dana Cole", needBy: day });
    expect(filed.quote.totals).toMatchObject({ freight: 0, total: body.totals.total });
    expect((await rep.get<OrderBody>(`/orders/${order.id}`)).body.totals, "an approved order reads the same").toEqual(body.totals);
  });

  it("are told apart from what the customer wrote, and one by one can be left alone", async () => {
    const order = await handIn(rep, HURRY, { customerId: HARLAN.id });
    await set(order.id, { po: "88341" });
    const both = await set(order.id, { rush: false });
    expect(both.body.result.header).toMatchObject({ po: { value: "88341" }, rush: null, byHand: ["po", "rush"] });
    expect(both.body.totals.freightLabel).not.toBe("Rush courier");

    const theirs = await set(order.id, { po: "77120" });
    expect(theirs.body.result.header.byHand, "their own number is theirs again").toEqual(["rush"]);
    expect(theirs.body.result.header.po!.span).not.toBeNull();
    const none = await set(order.id, { po: null });
    expect(none.body.result.header.po).toBeNull();

    const asWritten = await set(order.id, null);
    expect(asWritten.body.result.header).toEqual(order.result.header);
    expect(asWritten.body.totals).toEqual(order.totals);
  });

  it("stay when the account changes, when the catalog changes, and when a quote is revised", async () => {
    const order = await handIn(rep, HURRY, { customerId: HARLAN.id });
    await set(order.id, { delivery: "will-call", company: "Harlan & Sons" });
    const nobodys = await rep.patch<OrderBody>(`/orders/${order.id}`, { customerId: null });
    expect(nobodys.body.totals.freightLabel).toBe("Will call");
    await api.put("/items", { items: [{ id: CAPACITOR.id, cost: 9.5 }] });
    const filed = await rep.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.body.quote).toMatchObject({ delivery: "will-call", customer: { id: null, name: "Harlan & Sons" } });
    const again = await rep.post<OrderBody>(`/orders/${order.id}/revise`);
    expect(again.body.totals.freightLabel).toBe("Will call");
    expect(again.body.result.header.company).toBe("Harlan & Sons");
  });

  it("go with the account in one call", async () => {
    const order = await handIn(rep, HURRY);
    const { body } = await set(order.id, { po: "88341" }, { customerId: HARLAN.id });
    expect([body.customer.id, body.result.header.po?.value]).toEqual([HARLAN.id, "88341"]);
  });

  it("say in the audit log what was there before", async () => {
    const order = await handIn(rep, HURRY, { customerId: HARLAN.id });
    await set(order.id, { po: "88341", delivery: "will-call" });
    const { body } = await api.get<PageBody<{ action: string; by: string; detail: object }>>(`/audit-log?targetId=${order.id}`);
    expect(body.data.find(({ action }) => action === "order.details-changed")).toMatchObject({
      by: REP.name,
      detail: { from: { po: "77120", delivery: "delivery" }, to: { po: "88341", delivery: "will-call" } },
    });
  });

  it("refuse a day that has passed, words nobody knows, and an order that is on file", async () => {
    const order = await handIn(rep, HURRY, { customerId: HARLAN.id });
    const over = expectProblem(await set(order.id, { needBy: inDays(-1) }), 422, "validation-failed");
    expect(over.errors).toEqual([{ path: "details.needBy", message: "That day has passed. Pick a later one." }]);
    expect((await set(order.id, { needBy: isoDay(new Date()) })).status, "today is not over").toBe(200);
    for (const wrong of [{}, { payment: "Net 90" }, { po: "" }, { delivery: "drone" }, { needBy: "Friday" }]) {
      expectProblem(await set(order.id, wrong), 422, "validation-failed");
    }
    expectProblem(await rep.patch(`/orders/${order.id}`, {}), 422, "validation-failed");
    await rep.post(`/orders/${order.id}/approve`);
    expectProblem(await set(order.id, { po: "1" }), 409, "order-approved");
  });

  it("offer the stand-in again when the day needed is another one", async () => {
    const order = await handIn(rep, "2 97F9895", { customerId: HARLAN.id });
    const offer = order.lines[0].offer?.skuId;
    const { body } = await set(order.id, { needBy: inDays(2) });
    expect([offer, body.lines[0].offer?.skuId]).toEqual([CAPACITOR.id, CAPACITOR.id]);
    expect(body.lines[0].stock?.meetsNeedBy).toBe(false);
    const { body: filed } = await shop.api.for(MANAGER.id).post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.quote.lines[0].skuId).toBe(CAPACITOR.id);
    const { body: kept } = await rep.get<OrderBody>(`/orders/${order.id}`);
    expect(kept.lines[0]).toMatchObject({ sku: { id: CAPACITOR.id }, substituted: { inPlaceOf: SCARCE_CAPACITOR.id } });
  });
});
