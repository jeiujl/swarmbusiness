import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { QuoteEvent } from "@/lib/types";
import { HARLAN, MANAGER, REP } from "./support/book";
import { at, draftQuote, nextMinute } from "./support/quote";
import {
  expectProblem,
  openShop,
  quoteFor,
  startServer,
  type Client,
  type QuoteBody,
  type TestServer,
} from "./support/server";

let server: TestServer;
let api: Client;

beforeAll(async () => {
  server = await startServer();
  ({ api } = await openShop(server.db));
});
afterAll(() => server.close());

const text = (bytes: unknown) => new TextDecoder().decode(bytes as Uint8Array);

const read = async (id: string, revision?: number) =>
  (await api.get<QuoteBody>(`/quotes/${id}${revision === undefined ? "" : `?revision=${revision}`}`)).body;

/** Approves an order for two breakers. */
async function firstQuote(): Promise<{ orderId: string; quote: QuoteBody["quote"] }> {
  const { orderId, quote } = await quoteFor(api.for(REP.id), "2 QO120", { customerId: HARLAN.id });
  return { orderId: orderId!, quote };
}

async function reviseTo(orderId: string, qty: number): Promise<QuoteBody["quote"]> {
  const lou = api.for(MANAGER.id);
  await lou.post(`/orders/${orderId}/revise`);
  await lou.patch(`/orders/${orderId}/lines/L1`, { qty });
  return (await lou.post<QuoteBody>(`/orders/${orderId}/approve`)).body.quote;
}

describe("the versions of a quote", () => {
  it("are all named, with the one that went out and the one the customer has", async () => {
    const { orderId, quote } = await firstQuote();
    expect(await read(quote.id)).toMatchObject({ inHand: null, revisions: [{ revision: 1, sentAt: null }] });

    await api.post(`/quotes/${quote.id}/events`, { kind: "sent" });
    const sentAt = (await read(quote.id)).quote.events.at(-1)!.at;
    const second = await reviseTo(orderId, 5);
    const between = await read(quote.id);
    expect(between.inHand).toBe(1);
    expect(between.revisions).toEqual([
      { revision: 1, approvedAt: quote.createdAt, approvedBy: REP.name, lines: 1, total: quote.totals.total, sentAt },
      { revision: 2, approvedAt: second.createdAt, approvedBy: MANAGER.name, lines: 1, total: second.totals.total, sentAt: null },
    ]);
    expect(second.totals.total).toBeGreaterThan(quote.totals.total);

    await api.post(`/quotes/${quote.id}/events`, { kind: "sent" });
    const after = await read(quote.id);
    expect(after.inHand).toBe(2);
    expect(after.revisions.map((one) => one.sentAt !== null)).toEqual([true, true]);
  });

  it("can each be read as they were, also when the quote went another way since", async () => {
    const { orderId, quote } = await firstQuote();
    await api.post(`/quotes/${quote.id}/events`, { kind: "sent" });
    const asItWas = await read(quote.id);
    await reviseTo(orderId, 5);
    await api.post(`/quotes/${quote.id}/events`, { kind: "lost", note: "Price" });

    const first = await read(quote.id, 1);
    expect(first.quote).toEqual(asItWas.quote);
    expect(first.status).toBe("sent");
    expect(first.revisions).toHaveLength(2);
    expect(await read(quote.id)).toMatchObject({ status: "lost", inHand: 2, quote: { revision: 2 } });

    // One that nobody sent was open until the next one replaced it, whatever became of that.
    await reviseTo(orderId, 7);
    await reviseTo(orderId, 8);
    const third = await read(quote.id, 3);
    expect(third).toMatchObject({ status: "open", quote: { revision: 3, lines: [{ qty: 7 }] } });
    expect(third.quote.events.map(({ kind }) => kind)).toEqual(["approved", "sent", "revised", "lost", "revised"]);
  });

  it("can each be printed", async () => {
    const { orderId, quote } = await firstQuote();
    await reviseTo(orderId, 5);
    const paper = async (query: string) => text((await api.get(`/quotes/${quote.id}/html${query}`)).body);
    expect(await paper("?revision=1")).toContain(`$${quote.totals.total.toFixed(2)}`);
    expect(await paper("?revision=1")).not.toContain("Revision 2");
    expect(await paper("")).toContain("Revision 2");
    const pdf = await api.get(`/quotes/${quote.id}/pdf?revision=1`);
    expect(text(pdf.body).slice(0, 5)).toBe("%PDF-");
  });

  it("are named where one is asked for that there is not", async () => {
    const { orderId, quote } = await firstQuote();
    const missing = async (path: string) => expectProblem(await api.get(path), 404, "not-found").detail;
    expect(await missing(`/quotes/${quote.id}?revision=2`)).toBe(`${quote.id} has no revision 2. There is only revision 1.`);
    await reviseTo(orderId, 5);
    await reviseTo(orderId, 6);
    expect(await missing(`/quotes/${quote.id}/pdf?revision=9`)).toBe(`${quote.id} has no revision 9. There are revisions 1, 2 and 3.`);
  });

  it("only count from the first that was handed in", async () => {
    const first = draftQuote("Q-7001");
    const revised: QuoteEvent = { kind: "revised", at: at(nextMinute()), by: "Pat Doyle" };
    const sent: QuoteEvent = { kind: "sent", at: at(nextMinute()), by: "Pat Doyle" };
    const second = draftQuote("Q-7001", { revision: 2, line: { qty: 12 }, events: [...first.events, revised, sent] });
    expect((await api.for(MANAGER.id).post("/quotes", second)).status).toBe(201);
    const { body } = await api.get<QuoteBody>("/quotes/Q-7001");
    expect(body).toMatchObject({ inHand: 2, revisions: [{ revision: 2, sentAt: sent.at }] });
    expect(expectProblem(await api.get("/quotes/Q-7001?revision=1"), 404, "not-found").detail).toContain("There is only revision 2.");
  });
});
