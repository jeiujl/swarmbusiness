import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MANAGER, REP } from "./support/book";
import { draftQuote } from "./support/quote";
import { expectProblem, openShop, startServer, type Client, type PageBody, type QuoteBody, type TestServer } from "./support/server";

/**
 * A line that was read and is not certain holds its order. Whatever way
 * somebody tries to file it, a person has to have looked at the line first.
 */

interface Order {
  id: string;
  document: { id: string };
  quoteId: string | null;
  nextStep: string;
  readiness: { kind: string; lineIds?: string[] };
  lines: { id: string; qty: number; issues: { code: string; severity: string }[] }[];
}

let server: TestServer;
let api: Client;
let rep: Client;
let manager: Client;

beforeAll(async () => {
  server = await startServer();
  ({ api } = await openShop(server.db));
  [rep, manager] = [api.for(REP.id), api.for(MANAGER.id)];
});
afterAll(() => server.close());

const EITHER = "12 or 14 QO120";
const handIn = async (text = EITHER) => (await api.post<Order>("/documents", { text })).body;
const line = (id: string) => `/orders/${id}/lines/L1`;
const read = async (id: string) => (await api.get<Order>(`/orders/${id}`)).body;
const quotes = async () => (await api.get<PageBody<{ id: string }>>("/quotes?limit=100")).body.data.map(({ id }) => id);

/** Every way to approve, by everybody who can ask. */
async function isHeld(id: string) {
  const before = await quotes();
  for (const who of [api, rep, manager]) {
    const refused = expectProblem(await who.post(`/orders/${id}/approve`), 409, "order-not-ready");
    expect(refused).toMatchObject({ readiness: { kind: "look", lineIds: ["L1"] } });
  }
  expect(await quotes()).toEqual(before);
  expect((await read(id)).nextStep).toBe("Check line 1");
}

describe("a line that is only to be checked", () => {
  it.each([EITHER, "600 ft 22964158"])("holds the order, whoever approves: %s", async (text) => {
    const order = await handIn(text);
    expect(order.lines[0].issues).toMatchObject([{ severity: "check" }]);
    await isHeld(order.id);
  });

  it("goes on holding it after a change that does not answer the question", async () => {
    const { id } = await handIn();
    for (const change of [{ price: 9 }, { acceptShort: true }, { approved: false }, { approved: null }, { qty: null }]) {
      expect((await rep.patch(line(id), change)).status, JSON.stringify(change)).toBe(200);
      await isHeld(id);
    }
    // A manager's yes is about the price.
    const asked = await rep.post(`/orders/${id}/exceptions`, { lineId: "L1", price: 6.5, reason: "Matching a quote" });
    expect(asked.status).toBe(201);
    const { body: open } = await api.get<PageBody<{ id: string }>>("/exceptions");
    expect((await manager.post(`/exceptions/${open.data[0].id}/answer`, { approved: true })).status).toBe(200);
    await isHeld(id);
  });

  it.each([{ approved: true }, { qty: 12 }, { skuId: "SQD-QO120", qty: 14 }])("is settled by an answer: %o", async (answer) => {
    const { id } = await handIn();
    expect((await rep.patch<Order>(line(id), answer)).body.readiness.kind).toBe("ready");
    expect((await rep.post(`/orders/${id}/approve`)).status).toBe(201);
  });

  it("holds the next revision as well when the answer is taken back", async () => {
    const { id } = await handIn();
    await rep.patch(line(id), { approved: true });
    const { quote } = (await rep.post<QuoteBody>(`/orders/${id}/approve`)).body;
    expect((await rep.post(`/orders/${id}/revise`)).status).toBe(200);
    await rep.patch(line(id), { approved: null });
    await isHeld(id);
    expect((await api.get<QuoteBody>(`/quotes/${quote.id}`)).body.quote.revision).toBe(1);

    // Nor does a quote from a browser get in under the number of that order.
    const second = { ...quote, revision: 2, events: [...quote.events, { kind: "revised", at: new Date().toISOString(), by: REP.name }] };
    for (const who of [rep, manager, api]) expectProblem(await who.post("/quotes", second), 409, "quote-number-taken");
    expect((await api.get<QuoteBody>(`/quotes/${quote.id}`)).body.quote.revision).toBe(1);
  });

  it("holds an order that was closed and opened again", async () => {
    const { id } = await handIn();
    await api.post(`/orders/${id}/close`, { reason: "Came in twice." });
    expectProblem(await api.post(`/orders/${id}/approve`), 409, "order-closed");
    await api.post(`/orders/${id}/revise`);
    await isHeld(id);
  });

  it("stays open when a quote from a browser says it is for the same request", async () => {
    const order = await handIn();
    const quote = { ...draftQuote("Q-6901"), rfqId: order.document.id };
    const filed = await rep.post<QuoteBody>("/quotes", quote);
    // It is a quote of its own. The order knows nothing of it.
    expect([filed.status, filed.body]).toMatchObject([201, { orderId: null }]);
    expect(await read(order.id)).toMatchObject({ quoteId: null, readiness: { kind: "look" } });
    await isHeld(order.id);
  });

  it("does not come along with a quote from a browser unseen", async () => {
    const quote = draftQuote("Q-6902");
    const issue = { code: "qty-unclear", severity: "check", message: "12 or 14?" };
    for (const [path, wrong] of [
      ["lines[0].issues", { ...quote, lines: [{ ...quote.lines[0], issues: [issue] }] }],
      ["readiness", { ...quote, readiness: { kind: "look", lineIds: ["L1"] } }],
    ] as const) {
      const refused = expectProblem(await rep.post("/quotes", wrong), 422, "validation-failed");
      expect(refused.errors).toEqual([{ path, message: "There is no such field" }]);
    }
    expect(await quotes()).not.toContain("Q-6902");
  });
});
