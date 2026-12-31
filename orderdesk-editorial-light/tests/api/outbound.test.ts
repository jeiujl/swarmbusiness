import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer as createPlainServer } from "node:http";
import { createServer } from "node:https";
import { createServer as createBareServer, type AddressInfo, type Server } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer as createSecureServer } from "node:tls";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { isReleased } from "@/lib/quotes";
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
import { at, draftQuote, nextMinute } from "./support/quote";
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
    const lost = expectProblem(await api.post(`/quotes/${quote.id}/send`, { to }, key), 504, "service-unreachable");
    expect(lost.detail).toContain("We do not know whether it went out.");
    expect((await api.get<QuoteBody>(`/quotes/${quote.id}`)).body.emails).toMatchObject([{ status: "unknown", sentAt: null }]);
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
    expect((await api.get<QuoteBody>(`/quotes/${quote.id}`)).body.emails).toMatchObject([{ status: "unknown" }]);
  });

  describe("when nobody knows whether it went out", () => {
    const send = (id: string, more: object = {}, headers = {}) => api.post<QuoteBody>(`/quotes/${id}/send`, { to, ...more }, headers);
    const keys = () => [...new Set(mail.heard.map((one) => one.headers["idempotency-key"]))];
    const emailsOf = async (id: string) => (await api.get<QuoteBody>(`/quotes/${id}`)).body.emails;
    const auditOf = async (id: string) =>
      (await api.get<PageBody<{ action: string; detail: object }>>(`/audit-log?targetId=${id}`)).body.data;

    it.each<[string, Said]>([
      ["no answer", { hangUp: true }],
      ["a 500", { status: 500 }],
      ["a 503", { status: 503 }],
      ["a 408", { status: 408 }],
      ["an answer nobody can read", { status: 200, body: "OK" }],
    ])("says so after %s, and uses the same key for the same message", async (_, said) => {
      mail.say(() => said);
      const { quote } = await quoteFor(api);
      const { detail } = (await send(quote.id)).body as unknown as { detail: string };
      expect(detail).toContain("We do not know whether it went out.");
      expect(await emailsOf(quote.id)).toMatchObject([{ status: "unknown", sentAt: null }]);
      expect((await auditOf(quote.id))[0]).toMatchObject({ action: "quote.send-unknown", detail: { revision: 1 } });

      mail.say(() => ({ body: { id: "now" } }));
      expect((await send(quote.id, {}, { "Idempotency-Key": `other-${quote.id}` })).status).toBe(200);
      expect(keys()).toHaveLength(1);
      expect(await emailsOf(quote.id)).toMatchObject([{ status: "sent" }]);
    });

    it("takes another key for another text, address or revision", async () => {
      mail.say(() => ({ hangUp: true }));
      const { quote, orderId } = await quoteFor(api);
      await send(quote.id);
      await send(quote.id, { message: "Another text" });
      await send(quote.id, { cc: ["shop@harlanmech.example"] });
      await api.post(`/orders/${orderId}/revise`);
      await api.post(`/orders/${orderId}/approve`);
      await send(quote.id);
      expect(keys()).toHaveLength(4);
      expect((await emailsOf(quote.id)).map(({ status }) => status)).toEqual(["unknown", "unknown", "unknown", "unknown"]);
    });

    it("is not talked out of it by a no that comes later", async () => {
      const no: Said = { status: 403, body: { message: "Not now." } };
      mail.say(inTurn({ status: 500 }, no));
      const { quote } = await quoteFor(api);
      const refused = expectProblem(await send(quote.id), 502, "service-refused");
      expect(refused.detail).toContain("We do not know whether it went out.");
      expect(await emailsOf(quote.id)).toMatchObject([{ status: "unknown" }]);
      mail.say(() => no);
      expectProblem(await send(quote.id), 502, "service-refused");
      expect(await emailsOf(quote.id)).toMatchObject([{ status: "unknown" }]);
    });

    it("knows that it did not where the service said no, or not now, or was not there", async () => {
      for (const status of [422, 429]) {
        mail.say(() => ({ status, headers: { "Retry-After": "0.01" } }));
        const { quote } = await quoteFor(api);
        expect((await send(quote.id)).status).toBeGreaterThanOrEqual(500);
        expect(await emailsOf(quote.id)).toMatchObject([{ status: "failed" }]);
      }
      const gone = await startStub();
      await gone.close();
      const { quote } = await quoteFor(api);
      setEnv({ RESEND_API_URL: gone.url });
      try {
        expectProblem(await send(quote.id), 504, "service-unreachable");
      } finally {
        setEnv({ RESEND_API_URL: mail.url });
      }
      expect(await emailsOf(quote.id)).toMatchObject([{ status: "failed" }]);
    });

    it("sends one message when the same one is asked for twice at once", async () => {
      const { quote } = await quoteFor(api);
      let go!: () => void;
      const waiting = new Promise<void>((resolve) => (go = resolve));
      mail.say(async () => (await waiting, { body: { id: "one" } }));
      const both = [send(quote.id), send(quote.id)];
      while (mail.heard.length < 2) await new Promise((resolve) => setTimeout(resolve, 10));
      go();
      expect((await Promise.all(both)).map(({ status }) => status)).toEqual([200, 200]);
      expect(keys()).toHaveLength(1);
      const { body } = await api.get<QuoteBody>(`/quotes/${quote.id}`);
      expect(body.emails).toMatchObject([{ status: "sent" }]);
      expect(body.quote.events!.map(({ kind }) => kind)).toEqual(["approved", "sent"]);
    });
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

/** How every record ends where the ERP may have the order. */
const LOOK = (quoteId: string) => `We do not know whether it has it. Look for order ${quoteId} there.`;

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
    expect(first).toMatchObject({ status: "failed", nextAttemptAt: null, lastStatus: 503, unsettled: true });
    expect(first.lastError).toBe(`Sent once, and the ERP answered 503. ${LOOK(quote.id)}`);
  });

  it("stays there when the ERP takes a revision that was replaced meanwhile, and somebody is told", async () => {
    const { quote, orderId } = await quoteFor(api);
    erp.say(async () => {
      await revise(orderId!);
      return { body: { reference: "SO-31" } };
    });
    const told = "The ERP has revision 1 as SO-31. Revision 2 replaced it. Take it back or change it there.";
    const refused = await release(quote.id);
    const read = async () => (await api.get<QuoteBody>(`/quotes/${quote.id}`)).body;
    expect(JSON.stringify(refused.body)).toContain(told);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "delivered", reference: "SO-31", lastError: told });

    // Revision 2 is not in the ERP, whatever the history says about the first one.
    const now = await read();
    expect(now.warnings).toEqual([told]);
    expect(now.erp).toBeNull();
    expect(now.quote.events.filter(({ kind }) => kind === "released")).toEqual([
      expect.objectContaining({ revision: 1, note: "Revision 1, ERP reference SO-31" }),
    ]);
    expect(isReleased(now.quote)).toBe(false);

    erp.say(() => ({ body: { reference: "SO-32" } }));
    const second = await release(quote.id);
    expect(second.body.erp).toMatchObject({ revision: 2, status: "delivered", reference: "SO-32" });
    expect(second.body.warnings).toEqual([told]);
    expect(isReleased(second.body.quote)).toBe(true);
    expect(revisionsHeard()).toEqual([1, 2]);
    const { body: log } = await api.get<PageBody<{ action: string; detail: { note?: string } }>>(`/audit-log?targetId=${quote.id}`);
    expect(log.data.some(({ detail }) => detail?.note === told)).toBe(true);
  });

  it("stays there when the ERP takes an order that was lost meanwhile", async () => {
    const { quote } = await quoteFor(api);
    erp.say(async () => {
      await api.post(`/quotes/${quote.id}/events`, { kind: "lost" });
      return { body: { reference: "SO-33" } };
    });
    await release(quote.id);
    const { status, warnings } = (await api.get<QuoteBody>(`/quotes/${quote.id}`)).body;
    expect(status).toBe("lost");
    expect(warnings).toEqual(["The ERP has revision 1 as SO-33. The quote was marked as lost. Take it back there."]);
  });

  it("is a revision that was replaced before the first try began", async () => {
    const { quote, orderId } = await quoteFor(api);
    await release(quote.id);
    // As if the process had taken it up and stopped before it called the ERP.
    await server.db
      .update(erpDeliveries)
      .set({ status: "pending", nextAttemptAt: new Date(0), deliveredAt: null, attempts: 0, sent: 0, lastStatus: null, lastError: "-", reference: null })
      .where(sql`quote_id = ${quote.id}`);
    await revise(orderId!);
    erp.heard.length = 0;
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
    expect(erp.heard).toHaveLength(0);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "failed", lastError: "Not sent, because revision 2 replaced it." });
  });

  it("is an order that was lost while it waited", async () => {
    erp.say(() => ({ status: 429 }));
    const { quote } = await quoteFor(api);
    await release(quote.id);
    const lost = await api.post<QuoteBody>(`/quotes/${quote.id}/events`, { kind: "lost" });
    // 429 is the ERP's own word that it has nothing.
    expect(lost.body.warnings).toEqual([]);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", nextAttemptAt: null, unsettled: false,
      lastError: "Tried once, and the ERP answered 429. Not tried again, because the quote was marked as lost.",
    });
    erp.say(() => ({ body: {} }));
    await due();
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
    expect(erp.heard).toHaveLength(1);
  });

  it("is an order that was lost while the ERP was being asked", async () => {
    const { quote } = await quoteFor(api);
    let told: string[] = [];
    erp.say(async () => {
      told = (await api.post<QuoteBody>(`/quotes/${quote.id}/events`, { kind: "lost" })).body.warnings;
      return { status: 503 };
    });
    const lost = expectProblem(await release(quote.id), 409, "quote-lost");
    expect(told).toEqual([`Sent once, and the ERP has not answered yet. ${LOOK(quote.id)}`]);
    const known = `Sent once, and the ERP answered 503. ${LOOK(quote.id)}`;
    expect(lost.detail).toContain(known);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "failed", lastError: known });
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

describe("the order number of the ERP", () => {
  it.each<[string, string | null]>([
    ['"SO-1"', "SO-1"],
    ["4711", "4711"],
    ["null", null],
    ["false", null],
    ['{"no":7}', null],
    ['["SO-1"]', null],
    ['"  "', null],
    // Read as a number it would come out as another one.
    ["12345678901234567890", null],
  ])("is kept when it is text or a number: %s", async (reference, kept) => {
    erp.say(() => ({ body: `{"reference":${reference}}` }));
    const { quote } = await quoteFor(api);
    const { body } = await api.post<QuoteBody>(`/quotes/${quote.id}/release`);
    expect(body.erp).toMatchObject({ status: "delivered", reference: kept });
    expect(body.quote.events!.at(-1)!.note).toBe(kept ? `ERP reference ${kept}` : undefined);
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
  const lose = async (quoteId: string) =>
    (await api.post<QuoteBody>(`/quotes/${quoteId}/events`, { kind: "lost" })).body;
  const warningsOf = async (quoteId: string) => (await api.get<QuoteBody>(`/quotes/${quoteId}`)).body.warnings;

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

  const CUT_SHORT = "Sent once, and we have no answer from the ERP on record.";

  it("asks again under the same id when nobody knows how a try ended", async () => {
    const { id } = await takenButNotNoted();
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "pending", lastError: null, sent: 1 });
    await due(id);
    expect((await run()).body).toEqual({ delivered: 1, waiting: 0, failed: 0 });
    const [first, second] = heard();
    expect(second).toEqual(first);
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "delivered", reference: "SO-77", attempts: 2, sent: 2 });
    expect((await auditOf(id))[0]).toMatchObject({ action: "quote.released", detail: { revision: 1, reference: "SO-77" } });
  });

  it("does not ask again once the quote is lost or replaced, and says what nobody knows", async () => {
    const replaced = await takenButNotNoted();
    await due(replaced.id);
    await revise(replaced.orderId);
    const lost = await takenButNotNoted();
    await due(lost.id);
    expect((await lose(lost.id)).warnings).toEqual([`${CUT_SHORT} ${LOOK(lost.id)}`]);
    erp.heard.length = 0;
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 0 });
    for (const { id } of [replaced, lost]) {
      const said = `${CUT_SHORT} ${LOOK(id)}`;
      expect((await deliveriesOf(id))[0]).toMatchObject({ status: "failed", nextAttemptAt: null, unsettled: true, lastError: said });
      expect(await warningsOf(id)).toEqual([said]);
    }
    // The next revision goes by itself, and the warning stays with it.
    expect((await release(replaced.id)).body.warnings).toHaveLength(1);
    expect(heard().map(([revision]) => revision)).toEqual([2]);
  });

  it("stops at the last moment, when the quote is lost after a try was taken up", async () => {
    const { id } = await takenButNotNoted();
    await lose(id);
    // The try was still running then, so its row was left alone.
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "pending" });
    await due(id);
    erp.heard.length = 0;
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect(erp.heard).toHaveLength(0);
    expect((await deliveriesOf(id))[0]).toMatchObject({ status: "failed", sent: 1, attempts: 1, lastError: `${CUT_SHORT} ${LOOK(id)}` });
  });

  it.each<[string, Said]>([
    ["answered 408", { status: 408 }],
    ["answered 500", { status: 500 }],
    ["answered 502", { status: 502 }],
    ["answered 503", { status: 503 }],
    ["answered 524", { status: 524 }],
    ["broke off without an answer", { hangUp: true }],
  ])("does not claim that an order is not there when the ERP %s", async (words, said) => {
    const { quote, orderId } = await quoteFor(api);
    const { id } = quote;
    erp.say(() => said);
    expect((await release(id)).body).toMatchObject({ erp: { status: "pending", lastError: `The ERP ${words}.` }, warnings: [] });
    const sentence = `Sent once, and the ERP ${words}. ${LOOK(id)}`;

    await api.post(`/orders/${orderId}/revise`);
    const { body } = await api.post<QuoteBody>(`/orders/${orderId}/approve`);
    expect(body.warnings).toEqual([sentence]);
    const [row] = await deliveriesOf(id);
    expect(row).toMatchObject({ status: "failed", nextAttemptAt: null, unsettled: true, lastError: sentence });
    expect((await auditOf(id)).find(({ action }) => action === "quote.delivery-unknown")).toMatchObject({
      detail: { deliveryId: row.id, revision: 1, note: sentence },
    });
    erp.heard.length = 0;
    await due(id);
    await run();
    expect(erp.heard).toHaveLength(0);
  });

  it("tells whoever stores a later revision or news from a browser", async () => {
    erp.say(() => ({ status: 502 }));
    const id = "Q-7400";
    const first = draftQuote(id);
    await api.post("/quotes", first);
    await release(id);
    const revised = { kind: "revised" as const, at: at(nextMinute()), by: REP.name };
    const second = { ...draftQuote(id, { line: { qty: 3 } }), sourceTitle: first.sourceTitle, revision: 2, events: [...first.events, revised] };
    const sentence = `Sent once, and the ERP answered 502. ${LOOK(id)}`;
    expect((await api.post<QuoteBody>("/quotes", second)).body.warnings).toEqual([sentence]);

    await release(id);
    const lost = { ...second, events: [...second.events, { kind: "lost" as const, at: at(nextMinute()), by: REP.name }] };
    expect((await api.post<QuoteBody>("/quotes", lost)).body.warnings).toEqual([sentence, sentence]);
    const noted = (await auditOf(id)).filter(({ action }) => action === "quote.delivery-unknown");
    expect(noted.map(({ detail }) => detail.revision).sort()).toEqual([1, 1, 2]);
  });

  it("counts every try, whoever asked for it", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ status: 502 }));
    await release(quote.id);
    erp.say(() => ({ status: 422 }));
    // No to this one says nothing about the one before.
    const refused = expectProblem(await release(quote.id), 502, "service-refused");
    const sentence = `Sent twice, and the last time the ERP answered 422. ${LOOK(quote.id)}`;
    expect(refused.detail).toBe(sentence);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "failed", attempts: 1, sent: 2, lastError: sentence });
    expect((await lose(quote.id)).warnings).toEqual([sentence]);
  });

  it("says that nobody knows when the tries are used up", async () => {
    const { quote } = await quoteFor(api);
    erp.say(() => ({ hangUp: true }));
    await release(quote.id);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({ status: "pending", unsettled: true });
    await server.db.update(erpDeliveries).set({ attempts: WAITS.length, sent: WAITS.length }).where(sql`quote_id = ${quote.id}`);
    await due(quote.id);
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect((await deliveriesOf(quote.id))[0].lastError).toBe(
      `Sent 8 times, and the last time the ERP broke off without an answer. ${LOOK(quote.id)}`,
    );

    // Every try was cut short on this side.
    const { id } = await takenButNotNoted();
    await server.db.update(erpDeliveries).set({ attempts: WAITS.length + 1, sent: WAITS.length + 1 }).where(sql`quote_id = ${id}`);
    await due(id);
    expect((await run()).body).toEqual({ delivered: 0, waiting: 0, failed: 1 });
    expect((await deliveriesOf(id))[0].lastError).toBe(`Sent 8 times, and we have no answer from the ERP on record. ${LOOK(id)}`);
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
    expect((await lose(quote.id)).warnings).toEqual([]);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", unsettled: false,
      lastError: "Tried once, and the ERP could not be reached. Not tried again, because the quote was marked as lost.",
    });
  });

  it.each<[string, () => Server, string]>([
    ["speaks no https there", () => createPlainServer((_, response) => response.end("{}")), "could not be reached over https"],
    ["agrees on no secure connection", () => createSecureServer({}), "could not be reached over https"],
    ["hangs up before there is one", () => createBareServer((socket) => void socket.once("data", () => socket.destroy())), "could not be reached"],
  ])("knows that an order did not arrive where the ERP %s", async (_, make, words) => {
    const { quote } = await quoteFor(api);
    const own = make();
    await new Promise<void>((resolve) => own.listen(0, "127.0.0.1", resolve));
    setEnv({ ERP_WEBHOOK_URL: `https://127.0.0.1:${(own.address() as AddressInfo).port}/orders` });
    try {
      expect((await release(quote.id)).body.erp).toMatchObject({ status: "pending", lastError: `The ERP ${words}.` });
    } finally {
      setEnv({ ERP_WEBHOOK_URL: `${erp.url}/orders?company=07` });
      own.close();
    }
    expect((await lose(quote.id)).warnings).toEqual([]);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", unsettled: false,
      lastError: `Tried once, and the ERP ${words}. Not tried again, because the quote was marked as lost.`,
    });
  });

  /** While a new version moves in, the one before it still writes rows, and does not count what it sends. */
  const asBefore = (quoteId: string, more: Partial<typeof erpDeliveries.$inferInsert> = {}) =>
    server.db.update(erpDeliveries).set({ sent: 0, unsettled: false, ...more }).where(sql`quote_id = ${quoteId}`);

  it("counts what the version before this one sent, and does not claim that the ERP has nothing", async () => {
    erp.say(() => ({ status: 500 }));
    const { quote: lost } = await quoteFor(api);
    await release(lost.id);
    await asBefore(lost.id);
    expect((await lose(lost.id)).warnings).toEqual([`Sent once, and the ERP answered 500. ${LOOK(lost.id)}`]);

    erp.say(() => ({ hangUp: true }));
    const { quote: brokenOff } = await quoteFor(api);
    await release(brokenOff.id);
    await asBefore(brokenOff.id, { unsettled: true });
    expect((await lose(brokenOff.id)).warnings).toEqual([`Sent once, and the ERP broke off without an answer. ${LOOK(brokenOff.id)}`]);

    erp.say(() => ({ status: 429 }));
    const { quote: refused } = await quoteFor(api);
    await release(refused.id);
    await asBefore(refused.id);
    expect((await lose(refused.id)).warnings).toEqual([]);
    expect((await deliveriesOf(refused.id))[0].lastError).toBe("Tried once, and the ERP answered 429. Not tried again, because the quote was marked as lost.");
  });

  it("goes on counting from there, for a person and for the schedule", async () => {
    for (const again of [(id: string) => release(id), run]) {
      const { quote } = await quoteFor(api);
      erp.say(() => ({ status: 500 }));
      await release(quote.id);
      await asBefore(quote.id);
      await due(quote.id);
      erp.say(() => ({ status: 422 }));
      await again(quote.id);
      expect((await deliveriesOf(quote.id))[0]).toMatchObject({
        status: "failed", sent: 2, unsettled: true,
        lastError: `Sent twice, and the last time the ERP answered 422. ${LOOK(quote.id)}`,
      });
    }
  });

  it("knows that an order did not arrive over a connection whose certificate was not accepted", async () => {
    const { quote } = await quoteFor(api);
    const folder = await mkdtemp(path.join(tmpdir(), "orderdesk-certificate-"));
    const [key, cert] = [path.join(folder, "key.pem"), path.join(folder, "cert.pem")];
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-subj", "/CN=127.0.0.1", "-days", "2"], { stdio: "ignore" });
    let heard = 0;
    const own = createServer({ key: await readFile(key), cert: await readFile(cert) }, (_, response) => {
      heard += 1;
      response.end("{}");
    });
    await new Promise<void>((resolve) => own.listen(0, "127.0.0.1", resolve));
    setEnv({ ERP_WEBHOOK_URL: `https://127.0.0.1:${(own.address() as AddressInfo).port}/orders` });
    try {
      const waiting = await release(quote.id);
      expect([waiting.status, waiting.body.erp]).toMatchObject([202, { status: "pending", lastError: "The ERP's certificate was not accepted." }]);
    } finally {
      setEnv({ ERP_WEBHOOK_URL: `${erp.url}/orders?company=07` });
      own.close();
      await rm(folder, { recursive: true, force: true });
    }
    expect(heard).toBe(0);
    expect((await lose(quote.id)).warnings).toEqual([]);
    expect((await deliveriesOf(quote.id))[0]).toMatchObject({
      status: "failed", unsettled: false,
      lastError: "Tried once, and the ERP's certificate was not accepted. Not tried again, because the quote was marked as lost.",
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
