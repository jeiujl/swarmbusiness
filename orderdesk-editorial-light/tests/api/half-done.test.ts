import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connect, connectTo, type Connection, type Db } from "@/server/db/client";
import { logOutput } from "@/server/log";
import { expectProblem, handIn, openShop, quoteFor, startServer, type Client, type QuoteBody, type TestServer } from "./support/server";
import { startStub, type Said, type Stub } from "./support/stub";

/**
 * What an error says is done for good by then. Nobody hears that nothing was
 * changed once an order or an email has left the house.
 */

let server: TestServer;
let mail: Stub;
let erp: Stub;
let api: Client;

beforeAll(async () => {
  vi.spyOn(logOutput, "write").mockImplementation(() => {});
  [mail, erp] = await Promise.all([startStub(), startStub()]);
  server = await startServer({
    RESEND_API_URL: mail.url,
    RESEND_API_KEY: "re_stub",
    QUOTE_FROM_EMAIL: "quotes@rockriver.example",
    ERP_WEBHOOK_URL: erp.url,
    ERP_WEBHOOK_SECRET: "a-secret-for-the-erp-stub",
  });
  ({ api } = await openShop(server.db));
});
afterAll(async () => {
  vi.restoreAllMocks();
  await server.close();
  await Promise.all([mail.close(), erp.close()]);
});
beforeEach(() => {
  mail.heard.length = 0;
  erp.heard.length = 0;
});

const GONE = "57P01";
const AWAY = "The database is not answering right now.";
const FAILED = "This call failed.";

/** The database gives this answer to every change in a table until the work is over. */
async function whileItFails<T>(table: string, code: string, work: () => Promise<T>): Promise<T> {
  await server.db.execute(sql.raw(`
    create function fails() returns trigger language plpgsql as $$
    begin raise exception 'not now' using errcode = '${code}'; end $$`));
  await server.db.execute(sql.raw(`create trigger fails before update on ${table} for each row execute function fails()`));
  try {
    return await work();
  } finally {
    await server.db.execute(sql.raw(`drop trigger fails on ${table}`));
    await server.db.execute(sql`drop function fails`);
  }
}

describe("a release that could not be written down", () => {
  const release = (id: string) => api.post<QuoteBody>(`/quotes/${id}/release`);
  const AGAIN = "It is asked again by itself, under the same id.";

  it.each<[string, Said, (id: string) => string]>([
    ["took it", { body: { reference: "SO-88120" } }, (id) => `The ERP took ${id} as SO-88120, and our note of it may be missing. ${AGAIN}`],
    ["took it without a number", { body: {} }, (id) => `The ERP took ${id}, and our note of it may be missing. ${AGAIN}`],
    ["failed", { status: 500 }, (id) => `The ERP answered 500. We do not know whether it has ${id}. ${AGAIN}`],
    ["broke off", { hangUp: true }, (id) => `The ERP broke off without an answer. We do not know whether it has ${id}. ${AGAIN}`],
    ["said no", { status: 422 }, (id) => `The ERP answered 422. It does not have ${id}. ${AGAIN}`],
  ])("says that the ERP %s", async (_, said, known) => {
    erp.say(() => said);
    const { quote } = await quoteFor(api);
    const away = await whileItFails("erp_deliveries", GONE, () => release(quote.id));
    expect(expectProblem(away, 503, "database-unavailable").detail).toBe(`${AWAY} ${known(quote.id)}`);
    expect(erp.heard).toHaveLength(1);
  });

  it("says so for any other trouble on our side", async () => {
    erp.say(() => ({ body: { reference: "SO-9" } }));
    const { quote } = await quoteFor(api);
    const failed = await whileItFails("erp_deliveries", "P0001", () => release(quote.id));
    expect(expectProblem(failed, 500, "internal-error").detail).toBe(
      `${FAILED} The ERP took ${quote.id} as SO-9, and our note of it may be missing. ${AGAIN}`,
    );
  });

  it("knows when the ERP was not even asked", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ status: 500 }));
    expect((await release(quote.id)).status).toBe(202);
    erp.heard.length = 0;
    const refused = await whileItFails("erp_deliveries", GONE, () => release(quote.id));
    expect(expectProblem(refused, 503, "database-unavailable").detail).toBe(`${AWAY} Nothing was changed.`);
    expect(erp.heard).toEqual([]);
  });
});

describe("an email that could not be written down", () => {
  const send = (id: string) => api.post<QuoteBody>(`/quotes/${id}/send`, { to: ["nell@harlanmech.example"] });
  const SAME = "the service can tell that it is the same one.";

  it("says that it went out, and is noted when the same one is sent again", async () => {
    mail.say(() => ({ body: { id: "4f7a" } }));
    const { quote } = await quoteFor(api);
    const away = await whileItFails("outbound_messages", GONE, () => send(quote.id));
    expect(expectProblem(away, 503, "database-unavailable").detail).toBe(
      `${AWAY} The email went out, and our note of it may be missing. Send the same message again to have it noted: ${SAME}`,
    );
    expect((await send(quote.id)).body.status).toBe("sent");
    const [first, second] = mail.heard.map(({ headers }) => headers["idempotency-key"]);
    expect(second).toBe(first);
  });

  it("says that nobody knows when the service gave no answer, and that it did not where it said no", async () => {
    mail.say(() => ({ hangUp: true }));
    const { quote } = await quoteFor(api);
    const lost = await whileItFails("outbound_messages", GONE, () => send(quote.id));
    expect(expectProblem(lost, 503, "database-unavailable").detail).toBe(
      `${AWAY} The email service broke off without an answer. We do not know whether it went out. Send the same message again, and ${SAME}`,
    );
    mail.say(() => ({ status: 403, body: { message: "The domain is not verified." } }));
    const { quote: other } = await quoteFor(api);
    const refused = await whileItFails("outbound_messages", GONE, () => send(other.id));
    expect(expectProblem(refused, 503, "database-unavailable").detail).toBe(
      `${AWAY} The email service did not accept RESEND_API_KEY for this. It said: The domain is not verified. The email did not go out.`,
    );
  });
});

describe("a change that failed", () => {
  it("was not made where all of it was undone", async () => {
    const order = await handIn(api, "12 QO120");
    const failed = await whileItFails("orders", "P0001", () => api.post(`/orders/${order.id}/approve`));
    expect(expectProblem(failed, 500, "internal-error").detail).toBe(`${FAILED} Nothing was changed.`);
    expect((await api.get<{ status: string }>(`/orders/${order.id}`)).body.status).toBe("open");
  });

  it.each(["55000", "53300", "57014", "55P03"])("is for later when the database takes nobody, too many or too long (%s)", async (code) => {
    const order = await handIn(api, "12 QO120");
    const failed = await whileItFails("orders", code, () => api.post(`/orders/${order.id}/approve`));
    expect(expectProblem(failed, 503, "database-unavailable").detail).toBe(`${AWAY} Nothing was changed.`);
  });

  it("may have been made where the last word of the database got lost", async () => {
    const order = await handIn(api, "12 QO120");
    const usual: Connection = await connect();
    const db = new Proxy(usual.db, {
      get(target, name) {
        if (name !== "transaction") return Reflect.get(target, name);
        return async (work: (tx: Db) => Promise<unknown>) => {
          await target.transaction(work);
          throw Object.assign(new Error("write CONNECTION_CLOSED"), { code: "CONNECTION_CLOSED" });
        };
      },
    });
    connectTo({ ...usual, db });
    try {
      const lost = await api.post(`/orders/${order.id}/close`, { reason: "Bought elsewhere" });
      expect(expectProblem(lost, 503, "database-unavailable").detail).toBe(
        `${AWAY} It may have been saved all the same: read it again before you repeat the call.`,
      );
    } finally {
      connectTo(usual);
    }
    expect((await api.get<{ status: string }>(`/orders/${order.id}`)).body.status).toBe("closed");
  });
});
