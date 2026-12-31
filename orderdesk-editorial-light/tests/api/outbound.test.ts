import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { erpDeliveries } from "@/server/db/schema";
import { fromAddress } from "@/server/services/email";
import { WAITS } from "@/server/services/erp";
import { BRAND, HARLAN, MANAGER, REP } from "./support/book";
import {
  expectProblem,
  nobody,
  openShop,
  quoteFor,
  setEnv,
  startServer,
  type Client,
  type PageBody,
  type QuoteBody,
  type TestServer,
} from "./support/server";
import { startStub, type Said, type Stub } from "./support/stub";

/** Mail and ERP, played by a server in this process. */

const ERP_SECRET = "a-secret-for-the-erp-stub";
const CRON_SECRET = "a-secret-for-the-scheduler";

let server: TestServer;
let mail: Stub;
let erp: Stub;
let api: Client;

beforeAll(async () => {
  [mail, erp] = await Promise.all([startStub(), startStub()]);
  server = await startServer({
    RESEND_API_URL: mail.url,
    RESEND_API_KEY: "re_stub",
    QUOTE_FROM_EMAIL: "quotes@rockriver.example",
    ERP_WEBHOOK_URL: `${erp.url}/orders?company=07`,
    ERP_WEBHOOK_SECRET: ERP_SECRET,
    CRON_SECRET,
  });
  ({ api } = await openShop(server.db));
});
afterAll(async () => {
  await server.close();
  await Promise.all([mail.close(), erp.close()]);
});
beforeEach(() => {
  mail.heard.length = 0;
  erp.heard.length = 0;
  mail.say(() => ({ body: { id: "4f7a" } }));
  erp.say(() => ({ body: { reference: "SO-88120" } }));
});

/** Says one thing after another, and the last one from then on. */
const inTurn = (...answers: Said[]) => {
  let at = 0;
  return () => answers[Math.min(at++, answers.length - 1)];
};

const to = ["nell@harlanmech.example"];

describe("sending a quote", () => {
  it("mails the PDF from the company's own address and notes it on the quote", async () => {
    const { quote } = await quoteFor(api.for(REP.id), "12 QO120", { from: { name: "Nell Harlan", email: to[0] } });
    const { status, body } = await api.for(REP.id).post<QuoteBody>(`/quotes/${quote.id}/send`, {
      to,
      cc: ["shop@harlanmech.example"],
      message: "Nell,\nhere it is. <b>Friday</b> works.",
    });
    expect(status).toBe(200);
    expect(body).toMatchObject({
      status: "sent",
      quote: { events: [{ kind: "approved" }, { kind: "sent", by: REP.name }] },
      emails: [{ revision: 1, status: "sent", to: [...to, "shop@harlanmech.example"], sentBy: REP.name }],
    });

    expect(mail.heard).toHaveLength(1);
    const [{ method, path, headers, body: raw }] = mail.heard;
    expect([method, path, headers.authorization]).toEqual(["POST", "/emails", "Bearer re_stub"]);
    expect(headers["idempotency-key"]).toMatch(/^quote\/eml_/);
    const sent = JSON.parse(raw);
    expect(sent).toMatchObject({
      from: `"${BRAND.name}" <quotes@rockriver.example>`,
      to,
      cc: ["shop@harlanmech.example"],
      reply_to: BRAND.email,
    });
    expect(sent.subject).toContain(quote.id);
    expect(sent.text).toContain("Friday");
    // What a rep types is text, wherever it ends up.
    expect(sent.html).toContain("&lt;b&gt;Friday&lt;/b&gt;");
    expect(sent.attachments).toHaveLength(1);
    expect(sent.attachments[0].filename).toMatch(/^Q-\d+ .*\.pdf$/);
    expect(Buffer.from(sent.attachments[0].content, "base64").subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("writes the message itself when none comes along, and signs for the company when a program approved", async () => {
    const { quote } = await quoteFor(api);
    expect((await api.post(`/quotes/${quote.id}/send`, { to })).status).toBe(200);
    const { text } = JSON.parse(mail.heard[0].body);
    expect(text).toContain(`or call us at ${BRAND.phone}.\n\n${BRAND.name}\n${BRAND.phone}`);
    expect(text).not.toContain("Test key");
  });

  it("tries again when the service is busy, under the same key", async () => {
    mail.say(inTurn({ status: 429, headers: { "Retry-After": "0.05" } }, { status: 500 }, { body: { id: "x" } }));
    const { quote } = await quoteFor(api);
    const answer = await api.post(`/quotes/${quote.id}/send`, { to });
    expect(answer.status).toBe(200);
    expect(mail.heard).toHaveLength(3);
    expect(new Set(mail.heard.map((one) => one.headers["idempotency-key"])).size).toBe(1);
    expect(new Set(mail.heard.map((one) => one.body)).size).toBe(1);
  });

  it("does not repeat what was refused, and leaves the quote unsent", async () => {
    mail.say(() => ({ status: 403, body: { name: "validation_error", message: "The rockriver.example domain is not verified." } }));
    const { quote } = await quoteFor(api);
    const refused = expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }), 502, "service-refused");
    expect(refused.detail).toContain("domain is not verified");
    expect(refused).toMatchObject({ serviceStatus: 403 });
    expect(mail.heard).toHaveLength(1);
    const { body } = await api.get<QuoteBody>(`/quotes/${quote.id}`);
    expect(body).toMatchObject({ status: "open", emails: [{ status: "failed", sentAt: null }] });
    expect(body.quote.events!.map((event) => event.kind)).toEqual(["approved"]);

    mail.say(() => ({ body: { id: "y" } }));
    expect((await api.post(`/quotes/${quote.id}/send`, { to })).status).toBe(200);
  });

  it("sends one message for one Idempotency-Key, even when the first answer got lost", async () => {
    const { quote } = await quoteFor(api);
    const key = { "Idempotency-Key": "send-1" };
    mail.say(() => ({ hangUp: true }));
    expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }, key), 504, "service-unreachable");
    const first = mail.heard[0].headers["idempotency-key"];
    mail.say(() => ({ body: { id: "z" } }));
    const sent = await api.post(`/quotes/${quote.id}/send`, { to }, key);
    expect(sent.status).toBe(200);
    // The service sees the key it may already have sent the message for.
    expect(mail.heard.at(-1)!.headers["idempotency-key"]).toBe(first);
    const calls = mail.heard.length;
    const again = await api.post(`/quotes/${quote.id}/send`, { to }, key);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(mail.heard).toHaveLength(calls);
  });

  it("keeps a true record of both when a key is used again for another message", async () => {
    const [first, second] = [(await quoteFor(api)).quote, (await quoteFor(api)).quote];
    const key = { "Idempotency-Key": "send-2" };
    mail.say(() => ({ status: 403, body: { message: "Not now." } }));
    expectProblem(await api.post(`/quotes/${first.id}/send`, { to: ["first@harlanmech.example"] }, key), 502, "service-refused");
    mail.say(() => ({ body: { id: "second" } }));
    const other = { to: ["second@harlanmech.example"], subject: "The second one" };
    expect((await api.post(`/quotes/${second.id}/send`, other, key)).status).toBe(200);

    const { emails } = (await api.get<QuoteBody>(`/quotes/${second.id}`)).body;
    expect(emails).toMatchObject([{ status: "sent", to: other.to, subject: other.subject, revision: 1 }]);
    const before = (await api.get<QuoteBody>(`/quotes/${first.id}`)).body;
    expect(before).toMatchObject({ status: "open", emails: [{ status: "failed", to: ["first@harlanmech.example"] }] });
  });

  it("asks for patience while the service is still busy with the first try", async () => {
    const message = "Same idempotency key used while original request is still in progress.";
    mail.say(() => ({ status: 409, body: { name: "concurrent_idempotent_requests", message } }));
    const { quote } = await quoteFor(api);
    const busy = expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }), 504, "service-unreachable");
    expect(busy.detail).toContain("Try again in a minute");
  });

  it("writes a subject on one line, whatever the request was called", async () => {
    const { quote } = await quoteFor(api);
    // As older versions filed it.
    await server.db.execute(
      sql`update quote_revisions set source_title = ${"Parts\r\nBcc: spy@evil.example"}, channel = 'email' where quote_id = ${quote.id}`,
    );
    expect((await api.post(`/quotes/${quote.id}/send`, { to })).status).toBe(200);
    const { subject } = JSON.parse(mail.heard[0].body);
    expect(subject).toMatch(/^Re: Parts Bcc: spy@evil\.example/);
    expect((await api.get<QuoteBody>(`/quotes/${quote.id}`)).body.emails[0].subject).toBe(subject);
  });

  it("refuses the wrong revision, a lost quote and addresses that are none", async () => {
    const { quote } = await quoteFor(api);
    const old = expectProblem(await api.post(`/quotes/${quote.id}/send`, { to, revision: 2 }), 409, "quote-revised");
    expect(old).toMatchObject({ revision: 1 });
    const wrong = await api.post(`/quotes/${quote.id}/send`, { to: ["nell"], subject: "a\nBcc: x@y.example" });
    expect(expectProblem(wrong, 422, "validation-failed").errors!.map((e) => e.path).sort()).toEqual(["subject", "to[0]"]);
    await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
    expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }), 409, "quote-lost");
    expect(mail.heard).toHaveLength(0);
  });

  it("puts the company's name in front of a bare address only", () => {
    expect(fromAddress("q@x.example", { name: 'Bob "Doc" Supply' })).toBe('"Bob \\"Doc\\" Supply" <q@x.example>');
    expect(fromAddress("Quotes <q@x.example>", BRAND)).toBe("Quotes <q@x.example>");
  });
});

describe("releasing a quote to the ERP", () => {
  const release = (id: string, more?: object) => api.post<QuoteBody>(`/quotes/${id}/release`, more);

  it("posts the quote, signed, and keeps the ERP's own number", async () => {
    const { quote } = await quoteFor(api.for(REP.id));
    const { status, body } = await release(quote.id);
    expect(status).toBe(200);
    expect(body.quote.events!.at(-1)).toMatchObject({ kind: "released", note: "ERP reference SO-88120" });
    expect(body.erp).toMatchObject({ status: "delivered", attempts: 1, reference: "SO-88120", revision: 1 });

    expect(erp.heard).toHaveLength(1);
    const [{ method, path, headers, body: raw }] = erp.heard;
    expect([method, path]).toEqual(["POST", "/orders?company=07"]);
    expect(headers).toMatchObject({ "orderdesk-event": "quote.released", "orderdesk-delivery": body.erp!.id });
    // Checked the way docs/api.md tells a receiver to.
    const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(String(headers["orderdesk-signature"]))!;
    expect(v1).toBe(createHmac("sha256", ERP_SECRET).update(`${t}.${raw}`).digest("hex"));
    expect(Math.abs(Date.now() / 1000 - Number(t))).toBeLessThan(5);
    expect(JSON.parse(raw)).toMatchObject({
      id: body.erp!.id,
      event: "quote.released",
      organization: { name: BRAND.name },
      quote: { id: quote.id, revision: 1, lines: [{ skuId: "SQD-QO120", qty: 12 }] },
    });
  });

  it("does so once, whoever asks again", async () => {
    const { quote } = await quoteFor(api);
    const answers = await Promise.all([1, 2, 3].map(() => release(quote.id)));
    expect(answers.every(({ status }) => status === 200 || status === 202)).toBe(true);
    const again = await release(quote.id);
    expect(again.body.erp!.status).toBe("delivered");
    expect(erp.heard).toHaveLength(1);
  });

  it("keeps a quote the ERP did not take in, and hands it over later under the same id", async () => {
    erp.say(() => ({ status: 503 }));
    const { quote } = await quoteFor(api);
    const first = await release(quote.id);
    expect(first.status).toBe(202);
    expect(first.body).toMatchObject({ status: "open", erp: { status: "pending", attempts: 1, lastStatus: 503 } });

    const run = () => nobody.post<Record<string, number>>("/cron/deliver", undefined, { Authorization: `Bearer ${CRON_SECRET}` });
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 }); // Not due yet.

    const due = () => server.db.update(erpDeliveries).set({ nextAttemptAt: new Date(Date.now() - 1000) }).where(sql`status = 'pending'`);
    await due();
    expect((await run()).body).toEqual({ delivered: 0, waiting: 1, failed: 0 });
    erp.say(() => ({ status: 200, body: "OK" }));
    await due();
    expect((await run()).body).toEqual({ delivered: 1, waiting: 0, failed: 0 });

    const { body } = await api.get<QuoteBody>(`/quotes/${quote.id}`);
    expect(body.erp).toMatchObject({ status: "delivered", attempts: 3, reference: null });
    expect(body.quote.events!.map((event) => event.kind)).toEqual(["approved", "released"]);
    expect(new Set(erp.heard.map((one) => one.headers["orderdesk-delivery"])).size).toBe(1);
    expect(new Set(erp.heard.map((one) => one.body)).size).toBe(1);
  });

  it("waits longer after every try, and then asks for a person", async () => {
    erp.say(() => ({ hangUp: true }));
    const { quote } = await quoteFor(api);
    const { id } = (await release(quote.id)).body.erp!;
    const row = async () => (await server.db.select().from(erpDeliveries).where(sql`id = ${id}`))[0];
    const waits: number[] = [];
    for (;;) {
      const { status, nextAttemptAt } = await row();
      if (status !== "pending") break;
      waits.push(Math.round((nextAttemptAt!.getTime() - Date.now()) / 60_000));
      await server.db.update(erpDeliveries).set({ nextAttemptAt: new Date(0) }).where(sql`id = ${id}`);
      await nobody.post("/cron/deliver", undefined, { Authorization: `Bearer ${CRON_SECRET}` });
    }
    expect(waits).toEqual(WAITS.map((ms) => ms / 60_000));
    expect(await row()).toMatchObject({ status: "failed", attempts: WAITS.length + 1, nextAttemptAt: null });

    erp.say(() => ({ body: { reference: 4711 } }));
    const retried = await release(quote.id);
    expect(retried.body.erp).toMatchObject({ id, status: "delivered", reference: "4711" });
  });

  it("does not keep knocking when the ERP says no", async () => {
    erp.say(() => ({ status: 422, body: { error: "unknown customer" } }));
    const { quote } = await quoteFor(api);
    const refused = expectProblem(await release(quote.id), 502, "service-refused");
    expect(refused).toMatchObject({ serviceStatus: 422, deliveryId: expect.stringMatching(/^dlv_/) });
    expect(erp.heard).toHaveLength(1);
    const { body } = await api.get<QuoteBody>(`/quotes/${quote.id}`);
    expect(body.erp).toMatchObject({ status: "failed", nextAttemptAt: null });
    expect(body.quote.events).toHaveLength(1);
  });

  it("does not follow the ERP to another address with a signed order", async () => {
    erp.say(() => ({ status: 307, headers: { Location: `${mail.url}/elsewhere` } }));
    const { quote } = await quoteFor(api);
    expectProblem(await release(quote.id), 502, "service-refused");
    expect(mail.heard).toHaveLength(0);
  });

  it("releases a revision as an order of its own", async () => {
    const { quote } = await quoteFor(api, "2 QO230", { customerId: HARLAN.id });
    await release(quote.id);
    const list = await api.get<PageBody<{ orderId: string; quoteId: string | null }>>("/documents?limit=100");
    const { orderId } = list.body.data.find((row) => row.quoteId === quote.id)!;
    await api.post(`/orders/${orderId}/revise`);
    await api.patch(`/orders/${orderId}/lines/L1`, { qty: 5 });
    await api.post(`/orders/${orderId}/approve`);
    const second = await release(quote.id, { revision: 2 });
    expect(second.body.erp).toMatchObject({ revision: 2, status: "delivered" });
    expect(erp.heard.map((one) => JSON.parse(one.body).quote.revision)).toEqual([1, 2]);
    expect(erp.heard[0].headers["orderdesk-delivery"]).not.toBe(erp.heard[1].headers["orderdesk-delivery"]);
  });

  it("tells the ERP and the audit log which numbers the quote had before", async () => {
    const { quote } = await quoteFor(api);
    const id = `Q-${Number(quote.id.slice(2)) + 50}`;
    const filed = await api.post<QuoteBody>("/quotes", { ...quote, id, formerIds: ["Q-10432"] });
    expect(filed.status).toBe(201);
    await release(id);
    expect(JSON.parse(erp.heard.at(-1)!.body).quote).toMatchObject({ id, formerIds: ["Q-10432"] });
    const log = await api.get<PageBody<{ action: string; detail: object }>>(`/audit-log?targetId=${id}`);
    expect(log.body.data.find(({ action }) => action === "quote.stored")!.detail).toMatchObject({ formerly: ["Q-10432"] });
  });
});

describe("what the ERP never gets", () => {
  const release = (id: string, more?: object) => api.post<QuoteBody>(`/quotes/${id}/release`, more);
  const run = () => nobody.post<Record<string, number>>("/cron/deliver", undefined, { Authorization: `Bearer ${CRON_SECRET}` });
  const due = () => server.db.update(erpDeliveries).set({ nextAttemptAt: new Date(Date.now() - 1000) }).where(sql`status = 'pending'`);
  const deliveriesOf = (quoteId: string) =>
    server.db.select().from(erpDeliveries).where(sql`quote_id = ${quoteId}`).orderBy(erpDeliveries.revision);
  const revise = async (orderId: string) => {
    await api.post(`/orders/${orderId}/revise`);
    await api.patch(`/orders/${orderId}/lines/L1`, { qty: 5 });
    expect((await api.post(`/orders/${orderId}/approve`)).status).toBe(201);
  };
  const revisionsHeard = () => erp.heard.map((one) => JSON.parse(one.body).quote.revision);

  it("is a revision that was replaced while the ERP was being asked", async () => {
    const { quote, orderId } = await quoteFor(api);
    erp.say(async () => {
      await revise(orderId!);
      return { status: 503 };
    });
    expectProblem(await release(quote.id), 409, "quote-revised");
    erp.say(() => ({ body: { reference: "SO-1" } }));
    expect((await release(quote.id)).body.erp).toMatchObject({ revision: 2, status: "delivered" });
    await due();
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
    expect(revisionsHeard()).toEqual([1, 2]);
    const [first] = await deliveriesOf(quote.id);
    expect(first).toMatchObject({ status: "failed", nextAttemptAt: null, lastStatus: 503 });
    expect(first.lastError).toBe("The ERP answered 503. Not tried again, because revision 2 replaced it.");
  });

  it("is a revision that was replaced before a try began", async () => {
    erp.say(() => ({ status: 503 }));
    const { quote, orderId } = await quoteFor(api);
    await release(quote.id);
    await revise(orderId!);
    // As if a try had picked it up a moment before the revision was filed.
    await server.db.update(erpDeliveries).set({ status: "pending", nextAttemptAt: new Date(0) }).where(sql`quote_id = ${quote.id}`);
    erp.heard.length = 0;
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect(erp.heard).toHaveLength(0);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "failed", lastError: "Not sent, because revision 2 replaced it." });
  });

  it("is an order that was lost while it waited", async () => {
    erp.say(() => ({ status: 503 }));
    const { quote } = await quoteFor(api);
    await release(quote.id);
    await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", nextAttemptAt: null, lastError: "Not sent, because the quote was marked as lost.",
    });
    erp.say(() => ({ body: {} }));
    await due();
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
    expect(erp.heard).toHaveLength(1);
  });

  it("is an order that was lost while the ERP was being asked", async () => {
    const { quote } = await quoteFor(api);
    erp.say(async () => {
      await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
      return { status: 503 };
    });
    expectProblem(await release(quote.id), 409, "quote-lost");
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", lastError: "The ERP answered 503. Not tried again, because the quote was marked as lost.",
    });
  });

  it("is the same order again because its answer was too long to read", async () => {
    erp.say(() => ({ body: "x".repeat(70 * 1024) }));
    const { quote } = await quoteFor(api);
    const taken = await release(quote.id);
    expect(taken.status).toBe(200);
    expect(taken.body.erp).toMatchObject({ status: "delivered", reference: null, lastStatus: 200 });

    erp.say(() => ({ status: 400, body: "x".repeat(70 * 1024) }));
    const other = await quoteFor(api);
    expect(expectProblem(await release(other.quote.id), 502, "service-refused").detail).toContain("The ERP answered 400.");
  });

  it("goes on with the others when one delivery fails in a way nobody expected", async () => {
    erp.say(() => ({ status: 503 }));
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) {
      const { quote } = await quoteFor(api);
      await release(quote.id);
      ids.push(quote.id);
    }
    await server.db.execute(sql`
      create function odd() returns trigger language plpgsql as $$
      begin raise exception 'odd'; end $$`);
    await server.db.execute(sql.raw(`
      create trigger odd before update on erp_deliveries for each row
      when (new.quote_id = '${ids[0]}' and new.status <> 'pending') execute function odd()`));
    try {
      erp.say(() => ({ body: {} }));
      await due();
      const { status, body } = await run();
      expect(status).toBe(200);
      expect(body).toEqual({ delivered: 6, waiting: 1, failed: 0 });
    } finally {
      await server.db.execute(sql`drop trigger odd on erp_deliveries`);
      await server.db.execute(sql`drop function odd`);
    }
    // One whose tries were all cut short is given up as well, instead of being sent for ever.
    await server.db.update(erpDeliveries).set({ attempts: WAITS.length + 1, nextAttemptAt: new Date(0) }).where(sql`quote_id = ${ids[0]}`);
    erp.heard.length = 0;
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect(erp.heard).toHaveLength(0);
  });
});

describe("what we know about a delivery, and what we do not", () => {
  const release = (id: string, client = api) => client.post<QuoteBody>(`/quotes/${id}/release`);
  const run = () => nobody.post<Record<string, number>>("/cron/deliver", undefined, { Authorization: `Bearer ${CRON_SECRET}` });
  const due = (quoteId: string) =>
    server.db.update(erpDeliveries).set({ nextAttemptAt: new Date(0) }).where(sql`status = 'pending' and quote_id = ${quoteId}`);
  const deliveriesOf = (quoteId: string) =>
    server.db.select().from(erpDeliveries).where(sql`quote_id = ${quoteId}`).orderBy(erpDeliveries.revision);
  const revise = async (orderId: string) => {
    await api.post(`/orders/${orderId}/revise`);
    await api.patch(`/orders/${orderId}/lines/L1`, { qty: 5 });
    expect((await api.post(`/orders/${orderId}/approve`)).status).toBe(201);
  };
  const heard = () =>
    erp.heard.map((one) => [JSON.parse(one.body).quote.revision, one.headers["orderdesk-delivery"]] as const);
  const auditOf = async (quoteId: string) =>
    (await api.get<PageBody<{ action: string; by: string; detail: Record<string, unknown> }>>(`/audit-log?targetId=${quoteId}`)).body.data;
  const LOOK = (quoteId: string) => `We do not know whether the ERP has it. Look for order ${quoteId} there.`;

  /** Writing down that an order arrived fails this many times. The count outlives a transaction that is undone. */
  async function whileWritingFails(times: number, work: () => Promise<void>) {
    await server.db.execute(sql`create sequence failures`);
    await server.db.execute(sql.raw(`
      create function fails() returns trigger language plpgsql as $$
      begin if nextval('failures') <= ${times} then raise exception 'no room'; end if; return new; end $$`));
    await server.db.execute(sql`
      create trigger fails before update on erp_deliveries for each row
      when (new.status = 'delivered') execute function fails()`);
    try {
      await work();
    } finally {
      await server.db.execute(sql`drop trigger fails on erp_deliveries`);
      await server.db.execute(sql`drop function fails`);
      await server.db.execute(sql`drop sequence failures`);
    }
  }

  /** The ERP takes the order, and this side never gets to write it down. */
  async function takenButNotNoted() {
    const { quote, orderId } = await quoteFor(api);
    erp.heard.length = 0;
    erp.say(() => ({ body: { reference: "SO-77" } }));
    await whileWritingFails(1000, async () => {
      expect((await release(quote.id)).status).toBeGreaterThanOrEqual(500);
    });
    expect(erp.heard).toHaveLength(1);
    return { id: quote.id, orderId: orderId! };
  }

  it("writes down that an order arrived once more when that fails", async () => {
    const { quote } = await quoteFor(api);
    await whileWritingFails(2, async () => {
      const { status, body } = await release(quote.id);
      expect(status).toBe(200);
      expect(body.erp).toMatchObject({ status: "delivered", reference: "SO-88120" });
    });
    expect(erp.heard).toHaveLength(1);
  });

  it("asks again under the same id when nobody knows how a try ended, even after a revision", async () => {
    const { id, orderId } = await takenButNotNoted();
    await revise(orderId);
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "pending", lastError: null });
    await due(id);
    expect((await run()).body).toEqual({ delivered: 1, waiting: 0, failed: 0 });
    const [first, second] = heard();
    expect(second).toEqual(first);
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "delivered", reference: "SO-77", attempts: 2 });
    expect((await auditOf(id))[0]).toMatchObject({ action: "quote.released", detail: { revision: 1, reference: "SO-77" } });
    // It is the earlier revision that went, so the one that counts is still to be released.
    expect((await api.get<QuoteBody>(`/quotes/${id}`)).body.quote.events!.map(({ kind }) => kind)).toEqual(["approved", "revised"]);
  });

  it("settles the earlier revision before the next one goes", async () => {
    const { id, orderId } = await takenButNotNoted();
    await revise(orderId);
    await due(id);
    expect((await release(id)).status).toBe(200);
    expect(heard().map(([revision]) => revision)).toEqual([1, 1, 2]);
    expect((await deliveriesOf(id)).map(({ status }) => status)).toEqual(["delivered", "delivered"]);
  });

  it("never sends the earlier one after the next one, and says what nobody knows", async () => {
    const { id, orderId } = await takenButNotNoted();
    await revise(orderId);
    await due(id);
    erp.say(({ body }) => (JSON.parse(body).quote.revision === 1 ? { status: 503 } : { body: { reference: "SO-78" } }));
    expect((await release(id)).status).toBe(200);
    expect(heard().map(([revision]) => revision)).toEqual([1, 1, 2]);
    const [first, second] = await deliveriesOf(id);
    expect(first).toMatchObject({
      status: "failed", nextAttemptAt: null, lastError: `The ERP answered 503. Not tried again, because revision 2 replaced it. ${LOOK(id)}`,
    });
    expect(second).toMatchObject({ status: "delivered", reference: "SO-78" });
    await due(id);
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
  });

  it("asks again when the ERP broke off without an answer, even for a quote that was lost since", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ hangUp: true }));
    expect((await release(quote.id)).status).toBe(202);
    await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "pending" });
    erp.say(() => ({ status: 503 }));
    await due(quote.id);
    // This answer is no, but it says nothing about the first try.
    expect((await run()).body).toEqual({ delivered: 0, waiting: 1, failed: 0 });
    erp.say(() => ({ body: { reference: "SO-79" } }));
    await due(quote.id);
    expect((await run()).body).toEqual({ delivered: 1, waiting: 0, failed: 0 });
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "delivered", reference: "SO-79" });
  });

  it("says that nobody knows when the tries are used up", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ hangUp: true }));
    await release(quote.id);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "pending", unsettled: true });
    await server.db.update(erpDeliveries).set({ attempts: WAITS.length }).where(sql`quote_id = ${quote.id}`);
    await due(quote.id);
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect((await deliveriesOf(quote.id))[0].lastError).toBe(`The ERP broke off without an answer. ${LOOK(quote.id)}`);

    // Every try was cut short on this side.
    const { id } = await takenButNotNoted();
    await server.db.update(erpDeliveries).set({ attempts: WAITS.length + 1 }).where(sql`quote_id = ${id}`);
    await due(id);
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect((await deliveriesOf(id))[0].lastError).toBe(`None of 8 tries came to an end. ${LOOK(id)}`);
  });

  it("knows that an order did not arrive where nobody picked up", async () => {
    const { quote } = await quoteFor(api);
    const gone = await startStub();
    await gone.close();
    setEnv({ ERP_WEBHOOK_URL: `${gone.url}/orders` });
    try {
      expect((await release(quote.id)).status).toBe(202);
    } finally {
      setEnv({ ERP_WEBHOOK_URL: `${erp.url}/orders?company=07` });
    }
    await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", lastError: "Not sent, because the quote was marked as lost.",
    });
  });

  it("names whoever asked last", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ status: 422 }));
    expectProblem(await release(quote.id, api.for(REP.id)), 502, "service-refused");
    erp.say(() => ({ body: { reference: "SO-9" } }));
    const { body } = await release(quote.id, api.for(MANAGER.id));
    expect(body.quote.events!.at(-1)).toMatchObject({ kind: "released", by: MANAGER.name });
    const known = (await auditOf(quote.id)).filter(({ action }) => action.startsWith("quote.release"));
    expect(known.map(({ action, by }) => [action, by])).toEqual([
      ["quote.released", MANAGER.name],
      ["quote.release-asked", MANAGER.name],
      ["quote.release-asked", REP.name],
    ]);
    expect((await deliveriesOf(quote.id))[0].releasedBy).toBe(MANAGER.name);
  });

  it("keeps the good news when two tries cross", async () => {
    const { quote } = await quoteFor(api);
    let answer!: (said: Said) => void;
    const slow = new Promise<Said>((resolve) => (answer = resolve));
    let firstIsThere!: () => void;
    const asked = new Promise<void>((resolve) => (firstIsThere = resolve));
    erp.say(() => (firstIsThere(), slow));
    const first = release(quote.id, api.for(REP.id));
    await asked;
    // Its time is up, so somebody else may try, and gets another answer.
    await due(quote.id);
    erp.say(async () => {
      answer({ body: { reference: "SO-FIRST" } });
      expect((await first).status).toBe(200);
      return { status: 503 };
    });
    const second = await release(quote.id, api.for(MANAGER.id));
    expect(second.status).toBe(200);
    expect(second.body.erp).toMatchObject({ status: "delivered", reference: "SO-FIRST" });
    expect(second.body.quote.events!.filter(({ kind }) => kind === "released")).toHaveLength(1);
    expect(erp.heard).toHaveLength(2);
  });
});

describe("what is not connected", () => {
  it("says so, and names the variables", async () => {
    setEnv({ RESEND_API_KEY: "", ERP_WEBHOOK_URL: "", ERP_WEBHOOK_SECRET: "", CRON_SECRET: "" });
    try {
      const { quote } = await quoteFor(api);
      const send = expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }), 501, "not-configured");
      expect(send.missing).toEqual(["RESEND_API_KEY"]);
      const handOver = expectProblem(await api.post(`/quotes/${quote.id}/release`), 501, "not-configured");
      expect(handOver.missing).toEqual(["ERP_WEBHOOK_URL", "ERP_WEBHOOK_SECRET"]);
      expect(handOver.detail).toContain("ERP_WEBHOOK_URL and ERP_WEBHOOK_SECRET");
      expectProblem(await nobody.post("/cron/deliver"), 501, "not-configured");
      const image = new FormData();
      image.append("file", new File([new Uint8Array([0xff, 0xd8, 0xff, 0])], "list.jpg"));
      const read = expectProblem(await api.post("/transcribe", image), 501, "not-configured");
      expect(read.missing).toEqual(["ANTHROPIC_API_KEY", "ORDERDESK_TRANSCRIBE_MODEL"]);
      expectProblem(await nobody.post("/inbound/email", {}), 501, "not-configured");
    } finally {
      setEnv({
        RESEND_API_KEY: "re_stub",
        ERP_WEBHOOK_URL: `${erp.url}/orders?company=07`,
        ERP_WEBHOOK_SECRET: ERP_SECRET,
        CRON_SECRET,
      });
    }
  });
});
