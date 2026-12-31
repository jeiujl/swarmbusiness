import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { organizations } from "@/server/db/schema";
import { BREAKER, MANAGER, REP } from "./support/book";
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

let server: TestServer;
let shop: Shop;
let api: Client;

beforeAll(async () => {
  server = await startServer();
  shop = await openShop(server.db);
  api = shop.api;
});
afterAll(() => server.close());

const codes = (answers: Answer[]) => answers.map((a) => (a.body as { code?: string })?.code ?? a.status);

describe("Idempotency-Key", () => {
  it("gives a repeated call the first answer, letter for letter", async () => {
    const order = await handIn(api, "2 QO120");
    const again = { "Idempotency-Key": "approve-1" };
    const first = await api.post<QuoteBody>(`/orders/${order.id}/approve`, undefined, again);
    const second = await api.post<QuoteBody>(`/orders/${order.id}/approve`, undefined, again);
    expect(second.status).toBe(201);
    expect(JSON.stringify(second.body)).toBe(JSON.stringify(first.body));
    expect(second.headers.get("location")).toBe(first.headers.get("location"));
    expect(first.headers.get("idempotent-replayed")).toBeNull();
    expect(second.headers.get("idempotent-replayed")).toBe("true");
  });

  it("files a request once, however often it is sent", async () => {
    const send = () => api.post<OrderBody>("/documents", { text: "7 QO230" }, { "Idempotency-Key": "doc-1" });
    const [first, second] = [await send(), await send()];
    expect(second.body.id).toBe(first.body.id);
    const list = await api.get<PageBody<{ orderId: string; title: string }>>("/documents?limit=100");
    expect(list.body.data.filter((row) => row.orderId === first.body.id)).toHaveLength(1);
  });

  it("refuses the same key for something else", async () => {
    const key = { "Idempotency-Key": "doc-2" };
    await api.post("/documents", { text: "1 QO120" }, key);
    expectProblem(await api.post("/documents", { text: "2 QO120" }, key), 409, "idempotency-key-reused");
    const order = await handIn(api, "2 QO120");
    expectProblem(await api.post(`/orders/${order.id}/approve`, undefined, key), 409, "idempotency-key-reused");
  });

  it("belongs to one organization", async () => {
    const other = await openShop(server.db);
    const key = { "Idempotency-Key": "shared-name" };
    const ours = await api.post<OrderBody>("/documents", { text: "1 QO120" }, key);
    const theirs = await other.api.post<OrderBody>("/documents", { text: "9 QO230" }, key);
    expect(theirs.status).toBe(201);
    expect(theirs.body.id).not.toBe(ours.body.id);
  });

  it("belongs to the API key that calls, and to the person it speaks for", async () => {
    const same = { "Idempotency-Key": "counted-alike" };
    const file = (client: Client) => client.post<OrderBody>("/documents", { text: "3 QO120" }, same);
    const [first, second] = [await file(await shop.as({ personId: REP.id })), await file(await shop.as({ personId: MANAGER.id }))];
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.headers.get("idempotent-replayed")).toBeNull();
    expect(second.body.id).not.toBe(first.body.id);
    // One API key for the whole company names the person with each call.
    expect((await file(api.for(REP.id))).status).toBe(201);
    expectProblem(await file(api.for(MANAGER.id)), 409, "idempotency-key-reused");
  });

  it("does not hold on to a call that failed", async () => {
    const order = await handIn(api, "2 QO120");
    const key = { "Idempotency-Key": "try-again" };
    const refused = await api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 9, reason: "x" }, key);
    expectProblem(refused, 409, "exception-not-needed");
    const asked = await api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" }, key);
    expect(asked.status).toBe(201);
  });

  it("does not show a new API key twice", async () => {
    const make = () =>
      api.post<{ token: string | null; key: { id: string } }>(
        "/keys",
        { name: "Sync", scopes: ["read"] },
        { "Idempotency-Key": "key-1" },
      );
    const [first, second] = [await make(), await make()];
    expect(first.body.token).toMatch(/^od_/);
    expect(second.body).toEqual({ key: first.body.key, token: null });
    const { rows } = (await server.db.execute(
      sql`select body from idempotency_keys where key like '% key-1'`,
    )) as unknown as { rows?: { body: string }[] };
    if (rows) expect(rows[0].body).not.toContain(first.body.token!);
  });

  it("has to be plain characters", async () => {
    const answer = await api.post("/documents", { text: "1 QO120" }, { "Idempotency-Key": "two words" });
    expectProblem(answer, 400, "malformed-request");
  });

  it("lets one of two calls at the same moment do the work", async () => {
    const order = await handIn(api, "3 QO120");
    const key = { "Idempotency-Key": "at-once" };
    const both = await Promise.all(
      [1, 2, 3].map(() => api.post<QuoteBody>(`/orders/${order.id}/approve`, undefined, key)),
    );
    expect(both.map((answer) => answer.status)).toEqual([201, 201, 201]);
    expect(new Set(both.map((answer) => answer.body.quote.id)).size).toBe(1);
    expect(both.filter((answer) => answer.headers.get("idempotent-replayed")).length).toBe(2);
  });
});

describe("at the same moment", () => {
  it("one of several approvals of an order wins", async () => {
    const order = await handIn(api, "4 QO120");
    const answers = await Promise.all([1, 2, 3, 4].map(() => api.post(`/orders/${order.id}/approve`)));
    expect(codes(answers).sort()).toEqual([201, "order-approved", "order-approved", "order-approved"].sort());
    const { body } = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(body.quoteId).toMatch(/^Q-/);
  });

  it("orders get numbers of their own, without a gap", async () => {
    const orders = await Promise.all(Array.from({ length: 12 }, (_, i) => handIn(api, `${i + 1} QO120`)));
    const quotes = await Promise.all(orders.map((order) => api.post<QuoteBody>(`/orders/${order.id}/approve`)));
    const numbers = quotes.map(({ body }) => Number(body.quote.id.slice(2))).sort((a, b) => a - b);
    expect(new Set(numbers).size).toBe(12);
    expect(numbers.at(-1)! - numbers[0]).toBe(11);
  });

  it("an approval that fails gives its number back", async () => {
    const before = await quoteFor(api);
    const order = await handIn(api, "2 QO120");
    await api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" });
    expectProblem(await api.post(`/orders/${order.id}/approve`), 409, "order-not-ready");
    const after = await quoteFor(api);
    expect(Number(after.quote.id.slice(2))).toBe(Number(before.quote.id.slice(2)) + 1);
  });

  it("two people deciding on two lines both have their say", async () => {
    const order = await handIn(api, "4 QO120\n5 QO230\n6 TRCFD455");
    await Promise.all([
      api.patch(`/orders/${order.id}/lines/L1`, { qty: 40 }),
      api.patch(`/orders/${order.id}/lines/L2`, { qty: 50 }),
      api.patch(`/orders/${order.id}/lines/L3`, { removed: true }),
    ]);
    const { body } = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(body.lines.map((line) => [line.qty, line.removed])).toEqual([
      [40, false],
      [50, false],
      [6, true],
    ]);
    expect(body.touches).toBe(3);
  });

  it("two managers cannot both answer", async () => {
    const order = await handIn(api, "4 QO120");
    const asked = await api.for(REP.id).post<OrderBody>(`/orders/${order.id}/exceptions`, {
      lineId: "L1",
      price: 7,
      reason: "x",
    });
    const manager = api.for(MANAGER.id);
    const answers = await Promise.all(
      [true, false, true].map((approved) =>
        manager.post(`/exceptions/${asked.body.exceptions[0].id}/answer`, { approved }),
      ),
    );
    expect(codes(answers).sort()).toEqual([200, "exception-answered", "exception-answered"].sort());
  });

  it("two changes to the catalog are both kept", async () => {
    const answers = await Promise.all([
      api.put("/items", { items: [{ id: BREAKER.id, cost: 6.1 }] }),
      api.put("/items", { items: [{ id: "SQD-QO230", cost: 14.1 }] }),
      api.put("/items", { items: [{ id: "TIT-TRCFD455", cost: 9.3 }] }),
    ]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    const costs = await Promise.all(
      [BREAKER.id, "SQD-QO230", "TIT-TRCFD455"].map((id) => api.get<{ cost: number }>(`/items/${id}`)),
    );
    expect(costs.map((answer) => answer.body.cost)).toEqual([6.1, 14.1, 9.3]);
    const order = await handIn(api, "1 QO120\n1 QO230\n1 TRCFD455");
    expect(order.lines.map((line) => line.sku?.cost)).toEqual([6.1, 14.1, 9.3]);
  });

  it("deleting an organization takes everything with it", async () => {
    const gone = await openShop(server.db, { addresses: ["rfq@gone.example"] });
    const { quote } = await quoteFor(gone.api);
    await gone.api.post(`/quotes/${quote.id}/events`, { kind: "sent" });
    const order = await handIn(gone.api, "1 QO120");
    await gone.api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "x" });
    await server.db.delete(organizations).where(sql`id = ${gone.id}`);
    expectProblem(await gone.api.get("/quotes"), 401, "key-invalid");

    const tables = (await server.db.execute(sql`
      select table_name as name from information_schema.columns
      where table_schema = 'public' and column_name = 'organization_id'`)) as unknown as
      | { name: string }[]
      | { rows: { name: string }[] };
    const names = ("rows" in tables ? tables.rows : tables).map((row) => row.name);
    expect(names.length).toBeGreaterThan(15);
    for (const name of names) {
      const left = (await server.db.execute(
        sql`select 1 as found from ${sql.identifier(name)} where organization_id = ${gone.id}`,
      )) as unknown as unknown[] | { rows: unknown[] };
      expect("rows" in left ? left.rows : [...left], name).toEqual([]);
    }
  });
});
