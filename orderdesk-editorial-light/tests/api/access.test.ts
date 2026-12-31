import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OPERATIONS } from "@/server/api/operations";
import type { Operation } from "@/server/http/operation";
import { BREAKER, HARLAN, MANAGER, REP } from "./support/book";
import {
  call,
  clientWith,
  expectProblem,
  handIn,
  nobody,
  openShop,
  quoteFor,
  setEnv,
  startServer,
  type Answer,
  type OrderBody,
  type PageBody,
  type Shop,
  type TestServer,
} from "./support/server";

let server: TestServer;
let ours: Shop;
let theirs: Shop;

beforeAll(async () => {
  server = await startServer({
    // Everything is switched on, so that what refuses a call is never a missing setting.
    ERP_WEBHOOK_URL: "http://127.0.0.1:9",
    ERP_WEBHOOK_SECRET: "a-secret-for-the-erp-stub",
    RESEND_API_KEY: "re_test",
    QUOTE_FROM_EMAIL: "quotes@rockriver.example",
    ANTHROPIC_API_KEY: "test",
    ORDERDESK_TRANSCRIBE_MODEL: "test",
    CRON_SECRET: "a-secret-for-the-scheduler",
  });
  ours = await openShop(server.db);
  theirs = await openShop(server.db, { brand: { name: "Somebody Else Supply" } });
});
afterAll(() => server.close());

const known = OPERATIONS.filter(({ access }) => ["read", "write", "admin"].includes(access));

/** An address that fits the operation, with an id that does not exist where none is given. */
const addressOf = ({ path }: Operation, ids: Record<string, string> = {}) =>
  path.replace(/\{(\w+)\}/g, (_, name: string) => ids[name] ?? "nothing");

const named = (operation: Operation) => `${operation.method} ${operation.path}`;

describe("API keys", () => {
  it.each(known.map((operation) => [named(operation), operation] as const))("%s needs one", async (_, operation) => {
    const answer = await call(operation.method, addressOf(operation));
    expectProblem(answer, 401, "key-missing");
    expect(answer.headers.get("www-authenticate")).toMatch(/^Bearer/);
  });

  it("are not accepted when made up, malformed or sent as something else", async () => {
    const wrong = await clientWith("od_live_madeupmadeupmadeupmadeupmadeupmadeupmadeup1").get("/quotes");
    expectProblem(wrong, 401, "key-invalid");
    expect(wrong.headers.get("www-authenticate")).toContain('error="invalid_token"');
    expectProblem(await nobody.get("/quotes", { Authorization: `Basic ${ours.api.key}` }), 401, "key-missing");
    expectProblem(await nobody.get("/quotes", { Authorization: "Bearer" }), 401, "key-missing");
    // A wrong key is told so even where none is needed, or a typing mistake would look like a sandbox.
    expectProblem(await clientWith("od_live_nope").get("/status"), 401, "key-invalid");
  });

  it("do what their scopes say and nothing else", async () => {
    for (const scope of ["read", "write", "admin"] as const) {
      const client = await ours.as({ scopes: [scope] });
      for (const operation of known) {
        const answer = await call(operation.method, addressOf(operation), undefined, {
          Authorization: `Bearer ${client.key}`,
        });
        const what = `${scope} calling ${named(operation)}`;
        if (operation.access === scope) expect(answer.status, what).not.toBe(403);
        else expect((answer.body as { code?: string })?.code, what).toBe("scope-missing");
      }
    }
  });

  it("are shown once, listed without the secret and gone when revoked", async () => {
    const made = await ours.api.post<{ token: string; key: { id: string; prefix: string } }>("/keys", {
      name: "Nightly sync",
      scopes: ["read"],
    });
    expect(made.status).toBe(201);
    const { token, key } = made.body;
    expect(token).toMatch(/^od_live_[0-9A-Za-z]{40,}$/);
    expect(token.startsWith(key.prefix)).toBe(true);

    const list = await ours.api.get<PageBody<{ id: string }>>("/keys");
    expect(list.body.data.map((k) => k.id)).toContain(key.id);
    expect(JSON.stringify(list.body)).not.toContain(token);

    const sync = clientWith(token);
    expect((await sync.get("/items")).status).toBe(200);
    expect((await ours.api.delete(`/keys/${key.id}`)).status).toBe(204);
    expectProblem(await sync.get("/items"), 401, "key-invalid");
    expect((await ours.api.delete(`/keys/${key.id}`)).status).toBe(204);
  });

  it("cannot revoke themselves, so nobody locks everyone out", async () => {
    const list = await ours.api.get<{ access: { key: { id: string } } }>("/status");
    expectProblem(await ours.api.delete(`/keys/${list.body.access.key.id}`), 409, "key-in-use");
  });

  it("stop working when they expire", async () => {
    const expired = await ours.as({ expiresAt: new Date(Date.now() - 1000) });
    expectProblem(await expired.get("/items"), 401, "key-invalid");
    const running = await ours.as({ expiresAt: new Date(Date.now() + 60_000) });
    expect((await running.get("/items")).status).toBe(200);
  });

  it("speak for a person, or for whoever a shared key names", async () => {
    const lou = await ours.as({ personId: MANAGER.id });
    const status = await lou.get<{ access: { person: { id: string } } }>("/status");
    expect(status.body.access.person.id).toBe(MANAGER.id);
    expectProblem(await lou.for(REP.id).get("/status"), 403, "scope-missing");
    expectProblem(await ours.api.for("nobody-here").get("/status"), 422, "validation-failed");
    const refused = await ours.api.post("/keys", { name: "x", scopes: ["read"], personId: "nobody-here" });
    expect(expectProblem(refused, 422, "validation-failed").errors?.[0].path).toBe("personId");
  });
});

describe("two organizations on one server", () => {
  let order: OrderBody;
  let ids: Record<string, string>;

  beforeAll(async () => {
    order = await handIn(theirs.api, "12 QO120", {
      from: { name: "Nell Harlan", email: "nell@harlanmech.example" },
    });
    const asked = await theirs.api.post<OrderBody>(`/orders/${order.id}/exceptions`, {
      lineId: "L1",
      price: 7,
      reason: "Match",
    });
    const quote = await quoteFor(theirs.api, "2 QO230");
    const keys = await theirs.api.get<PageBody<{ id: string }>>("/keys");
    await theirs.api.put("/items", { items: [{ ...BREAKER, id: "ONLY-THEIRS", mpn: "THEIRS1", aliases: [] }] });
    await theirs.api.put("/customers", { customers: [{ ...HARLAN, id: "C-THEIRS", domains: [], lastPaid: {} }] });
    await theirs.api.put("/people", { people: [{ ...REP, id: "their-rep" }] });
    ids = {
      documentId: order.document.id,
      orderId: order.id,
      lineId: "L1",
      exceptionId: asked.body.exceptions[0].id,
      quoteId: quote.quote.id,
      itemId: "ONLY-THEIRS",
      customerId: "C-THEIRS",
      keyId: keys.body.data[0].id,
      personId: "their-rep",
    };
  });

  /** Bodies that would work for their owner. */
  const BODIES: Record<string, unknown> = {
    changeOrderAccount: { customerId: null },
    decideLine: { qty: 999 },
    askForPrice: { lineId: "L1", price: 6.5, reason: "Match" },
    answerPrice: { approved: true },
    closeOrder: { reason: "Taken on elsewhere" },
    addQuoteEvent: { kind: "lost" },
    sendQuote: { to: ["someone@elsewhere.example"] },
  };

  /** All but how long the engine took, which it measures anew each time an order is read. */
  const everythingOfTheirs = async (): Promise<unknown> => {
    const addresses = ["/documents", "/exceptions", "/quotes", "/items", "/customers", "/margin-rules", "/people"];
    const all = await Promise.all([...addresses, `/orders/${order.id}`].map((address) => theirs.api.get(address)));
    const bodies = all.map((answer) => answer.body);
    return JSON.parse(JSON.stringify(bodies, (name, value) => (name === "ms" ? undefined : value)));
  };

  it("cannot reach each other's records by id, and cannot tell that they exist", async () => {
    const before = await everythingOfTheirs();
    const manager = ours.api.for(MANAGER.id);
    const byId = known.filter(({ path }) => path.includes("{"));
    expect(byId.length).toBeGreaterThan(15);

    for (const operation of byId) {
      const send = (address: string): Promise<Answer> =>
        call(operation.method, address, BODIES[operation.id], {
          Authorization: `Bearer ${manager.key}`,
          "OrderDesk-Person": MANAGER.id,
        });
      const theirsAnswer = expectProblem(await send(addressOf(operation, ids)), 404, "not-found");
      const missing = { ...ids };
      for (const name of Object.keys(missing)) if (name !== "lineId") missing[name] = "nothing-1";
      if (operation.path.includes("{quoteId}")) missing.quoteId = "Q-999999";
      const madeUp = expectProblem(await send(addressOf(operation, missing)), 404, "not-found");
      expect(theirsAnswer.detail, named(operation)).toBe(madeUp.detail);
    }
    expect(await everythingOfTheirs()).toEqual(before);
  });

  it("see only their own in every list", async () => {
    await handIn(ours.api, "1 QO230", { subject: "Ours" });
    for (const address of ["/documents", "/exceptions", "/quotes", "/items?limit=200", "/customers", "/people", "/keys", "/audit-log"]) {
      const { body } = await ours.api.get<PageBody<unknown>>(address);
      const text = JSON.stringify(body);
      for (const id of [order.id, order.document.id, ids.exceptionId, ids.keyId, "ONLY-THEIRS", "C-THEIRS", "their-rep"]) {
        expect(text.includes(id), `${address} shows ${id}`).toBe(false);
      }
    }
    expect((await ours.api.get<PageBody<unknown>>("/items?q=THEIRS1")).body.data).toEqual([]);
    const erp = await ours.api.get(`/quotes/erp?ids=${ids.quoteId}`);
    expectProblem(erp, 404, "not-found");
  });

  it("cannot use a cursor to look into the other's list", async () => {
    const { body } = await theirs.api.get<PageBody<unknown>>("/items?limit=1");
    const { body: page } = await ours.api.get<PageBody<{ id: string }>>(`/items?limit=200&cursor=${body.next}`);
    expect(page.data.map((item) => item.id)).not.toContain("ONLY-THEIRS");
  });

  it("use the same numbers without getting in each other's way", async () => {
    const mine = await quoteFor(ours.api);
    expect(mine.quote.id).toBe(ids.quoteId); // Both count from 5001.
    const seen = await theirs.api.get<{ quote: { sourceTitle: string; lines: { skuId: string }[] } }>(`/quotes/${ids.quoteId}`);
    expect(seen.body.quote.lines[0].skuId).toBe("SQD-QO230");
  });
});

describe("the calls that need no key", () => {
  it("say that the server is up, and nothing more", async () => {
    const { status, body } = await nobody.get("/health");
    expect(status).toBe(200);
    expect(Object.keys(body as object).sort()).toEqual(["status", "time"]);
  });

  it("do not tell a stranger what a live server is connected to", async () => {
    const { body } = await nobody.get("/status");
    expect(body).toMatchObject({ mode: "live", connections: null, access: null });
    const known = await ours.api.get("/status");
    expect(known.body).toMatchObject({ access: { organization: { id: ours.id }, inboundAddresses: [] } });
    expect(JSON.stringify(known.body)).not.toContain("a-secret");
  });

  it("do not open a sandbox on a live server", async () => {
    expectProblem(await nobody.post("/sandbox/key"), 404, "not-found");
  });

  it("keep the scheduler's call to whoever has its secret", async () => {
    expectProblem(await nobody.post("/cron/deliver"), 401, "key-invalid");
    expectProblem(await ours.api.post("/cron/deliver"), 401, "key-invalid");
    const answer = await nobody.post("/cron/deliver", undefined, {
      Authorization: "Bearer a-secret-for-the-scheduler",
    });
    expect(answer.status).toBe(200);
  });
});

describe("limits", () => {
  it("count what each key spends and say what is left", async () => {
    const client = await ours.as({});
    setEnv({ API_RATE_LIMIT_PER_MINUTE: "10" });
    try {
      const first = await client.get("/items/SQD-QO120");
      const { headers } = first;
      expect(headers.get("ratelimit-limit")).toBe("10");
      expect(headers.get("ratelimit-remaining")).toBe("9");
      expect(Number(headers.get("ratelimit-reset"))).toBeGreaterThan(0);

      const answers = [];
      for (let i = 0; i < 12; i++) answers.push(await client.get("/items/SQD-QO120"));
      const stopped = answers.filter((answer) => answer.status === 429);
      // The minute may turn over while this runs, which gives the key a fresh ten.
      expect(stopped.length).toBeGreaterThan(0);
      expectProblem(stopped[0], 429, "rate-limited");
      expect(Number(stopped[0].headers.get("retry-after"))).toBeGreaterThan(0);
      expect(stopped[0].headers.get("ratelimit-remaining")).toBe("0");

      const other = await ours.as({});
      expect((await other.get("/items/SQD-QO120")).status).toBe(200);
    } finally {
      setEnv({ API_RATE_LIMIT_PER_MINUTE: "100000" });
    }
  });
});
