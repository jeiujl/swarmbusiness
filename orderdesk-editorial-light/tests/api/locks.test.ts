import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { goodThrough } from "@/lib/charges";
import type { Person, Quote } from "@/lib/types";
import { BREAKER, HARLAN, MANAGER, OXBOW, REP, STAFF } from "./support/book";
import {
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Answer,
  type Client,
  type QuoteBody,
  type Shop,
  type TestServer,
} from "./support/server";
import { startStub, type Stub } from "./support/stub";

/**
 * Many calls at the same moment on a real Postgres. The database inside this
 * process has one connection, so there nobody ever waits for anybody. Runs when
 * TEST_DATABASE_URL is set.
 */

const ROUNDS = 20;

describe.skipIf(!process.env.TEST_DATABASE_URL)("calls that cross", () => {
  let server: TestServer;
  let service: Stub;
  let shop: Shop;
  let ana: Client;
  let lou: Client;

  beforeAll(async () => {
    service = await startStub();
    service.say(({ path }) => ({ body: path === "/emails" ? { id: "4f7a" } : { reference: "SO-1" } }));
    server = await startServer({
      RESEND_API_URL: service.url,
      RESEND_API_KEY: "re_stub",
      QUOTE_FROM_EMAIL: "quotes@rockriver.example",
      ERP_WEBHOOK_URL: `${service.url}/orders`,
      ERP_WEBHOOK_SECRET: "a-secret-for-the-erp-stub",
    });
    shop = await openShop(server.db, { firstQuoteNumber: 50_001 });
    [ana, lou] = await Promise.all([shop.as({ personId: REP.id }), shop.as({ personId: MANAGER.id })]);
  });
  afterAll(async () => {
    await server.close();
    await service.close();
  });

  let count = 0;
  const once = () => ({ "Idempotency-Key": `crossing-${++count}` });

  /** The database counts them itself, and writes the count down within a second or so. */
  async function deadlocks(): Promise<number> {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const [row] = (await server.db.execute(
      sql`select deadlocks from pg_stat_database where datname = current_database()`,
    )) as unknown as { deadlocks: string }[];
    return Number(row.deadlocks);
  }

  /** What went wrong. A release that a revision overtakes is told so, and that is as it should be. */
  const trouble = (answers: Answer[], expected = ["quote-revised"]) =>
    answers.flatMap(({ status, body }) => {
      const { code, detail } = (body ?? {}) as { code?: string; detail?: string };
      return status < 400 || (code && expected.includes(code)) ? [] : [`${status} ${code} ${detail}`];
    });

  let minute = 0;
  const at = () => new Date(Date.now() - 7 * 86_400_000 + minute++ * 60_000).toISOString();

  /** As a browser would send it. */
  function quoteFrom(like: Quote, id: string): Quote {
    const approved = at();
    return {
      ...like, id, revision: 1, sourceTitle: `Parts ${id}`, createdAt: approved,
      validUntil: goodThrough(new Date(approved)).toISOString(),
      events: [{ kind: "approved", at: approved, by: REP.name }],
    };
  }
  const revisionOf = (quote: Quote): Quote => ({
    ...quote, revision: quote.revision + 1, events: [...quote.events, { kind: "revised", at: at(), by: REP.name }],
  });

  it("a revision beside events, a release, an email and other quotes", async () => {
    const { quote: like } = await quoteFor(ana);
    const model = like as Quote;
    const before = await deadlocks();
    const wrong: string[] = [];
    let slowest = 0;
    for (let round = 0; round < ROUNDS; round++) {
      const quote = quoteFrom(model, `Q-${10_000 + round}`);
      expect((await ana.post("/quotes", quote)).status).toBe(201);
      const order = await handIn(ana, "3 QO120");
      const started = performance.now();
      const answers = await Promise.all([
        ana.post("/quotes", revisionOf(quote), once()),
        ana.post(`/quotes/${quote.id}/events`, { kind: "sent" }),
        lou.post(`/quotes/${quote.id}/events`, { kind: "won" }),
        ana.post(`/quotes/${quote.id}/release`),
        lou.post(`/quotes/${quote.id}/send`, { to: ["nell@harlanmech.example"] }, once()),
        lou.post("/quotes", quoteFrom(model, `Q-${20_000 + round}`), once()),
        ana.post("/quotes", quoteFrom(model, `Q-${30_000 + round}`), once()),
        ana.post(`/orders/${order.id}/approve`, undefined, once()),
      ]);
      slowest = Math.max(slowest, performance.now() - started);
      wrong.push(...trouble(answers));
      const { body } = await ana.get<QuoteBody>(`/quotes/${quote.id}`);
      expect(body.revisions.map(({ revision }) => revision)).toEqual([1, 2]);
      const [row] = (await server.db.execute(
        sql`select status from quotes where organization_id = ${shop.id} and id = ${quote.id}`,
      )) as unknown as { status: string }[];
      expect(body.status).toBe(row.status);
    }
    expect(wrong).toEqual([]);
    expect((await deadlocks()) - before).toBe(0);
    // Whoever is picked out of a deadlock waits a second for it.
    expect(slowest).toBeLessThan(1000);
  });

  it("an order approved again beside news about its quote, and changes to the catalog, the company and the people", async () => {
    const before = await deadlocks();
    const wrong: string[] = [];
    const { quote, orderId } = await quoteFor(ana, "4 QO120", { customerId: HARLAN.id });
    const titled = (title: string): Person[] => STAFF.map((person) => ({ ...person, title }));
    for (let round = 0; round < ROUNDS; round++) {
      expect((await ana.post(`/orders/${orderId}/revise`)).status).toBe(200);
      const answers = await Promise.all([
        ana.post(`/orders/${orderId}/approve`, undefined, once()),
        ana.post(`/quotes/${quote.id}/events`, { kind: "sent" }),
        ana.post(`/quotes/${quote.id}/release`),
        ana.post("/documents", { text: "2 QO120", customerId: OXBOW.id }, once()),
        shop.api.put("/items", { items: [{ id: BREAKER.id, stock: { RFD: 90 + round } }] }, once()),
        shop.api.put("/customers", { customers: [{ id: HARLAN.id, terms: `Net ${30 + round}` }] }, once()),
        shop.api.patch("/organization", { brand: { tagline: `Round ${round}` } }),
        shop.api.put("/people", { people: titled(`One ${round}`) }),
        shop.api.put("/people", { people: titled(`Two ${round}`).reverse() }),
      ]);
      wrong.push(...trouble(answers));
    }
    expect(wrong).toEqual([]);
    expect((await deadlocks()) - before).toBe(0);
  });

  it("the same quote sent again beside news about it, with the status on file still true", async () => {
    const { quote: like } = await quoteFor(ana);
    for (let round = 0; round < ROUNDS; round++) {
      const quote = quoteFrom(like as Quote, `Q-${40_000 + round}`);
      await ana.post("/quotes", quote);
      const told: Quote = { ...quote, events: [...quote.events, { kind: "sent", at: at(), by: REP.name }] };
      const answers = await Promise.all([
        ana.post("/quotes", told), lou.post(`/quotes/${quote.id}/events`, { kind: "lost" }),
      ]);
      expect(trouble(answers)).toEqual([]);
      const [row] = (await server.db.execute(
        sql`select status from quotes where organization_id = ${shop.id} and id = ${quote.id}`,
      )) as unknown as { status: string }[];
      expect(row.status).toBe("lost");
    }
  });
});
