import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { checkSvixSignature } from "@/server/http/svix";
import { parseAddress } from "@/server/services/inbound";
import { HARLAN } from "./support/book";
import {
  expectProblem,
  nobody,
  openShop,
  setEnv,
  startServer,
  type Answer,
  type PageBody,
  type Shop,
  type TestServer,
} from "./support/server";
import { saying, startStub, type Stub } from "./support/stub";

/** Mail coming in: a signed notice from the mail service, whose API this process plays. */

const SECRET = `whsec_${Buffer.from("a-secret-that-only-the-stub-knows").toString("base64")}`;
const DESK = "rfq@rockriver.example";

interface Attached {
  filename?: string | null;
  type?: string;
  disposition?: string;
  content: string | Uint8Array;
  size?: number;
}

interface Mail {
  from?: string;
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  dmarc?: string;
  created_at?: string;
  attachments?: Attached[];
}

let server: TestServer;
let mail: Stub;
let shop: Shop;
const box = new Map<string, Mail>();
/** What the service answers in place of the message. */
let trouble: { status: number } | null = null;

beforeAll(async () => {
  mail = await startStub();
  server = await startServer({
    RESEND_API_URL: mail.url,
    RESEND_API_KEY: "re_stub",
    RESEND_WEBHOOK_SECRET: SECRET,
  });
  shop = await openShop(server.db, { addresses: [DESK] });
  mail.say(({ path }) => {
    if (path === "/v1/messages") return saying("12 QO120\n3 QO230");
    if (trouble) return { status: trouble.status, body: { message: "Not now" } };
    const [, id, rest] = /^\/emails\/receiving\/([^/?]+)(.*)$/.exec(path) ?? [];
    const message = box.get(id);
    if (id && message && rest === "") {
      const { from = "Nell Harlan <nell@harlanmech.example>", subject = "Parts", text = null, html = null } = message;
      const dmarc = message.dmarc ?? "pass";
      return { body: { id, from, subject, text, html, created_at: message.created_at, authentication: { dmarc } } };
    }
    if (id && message && rest.startsWith("/attachments")) {
      const data = (message.attachments ?? []).map(({ filename, type, disposition, content, size }, i) => ({
        id: `att-${i}`,
        filename,
        size: size ?? content.length,
        content_type: type ?? "text/plain",
        content_disposition: disposition ?? "attachment",
        download_url: `${mail.url}/files/${id}/${i}?signature=x`,
      }));
      return { body: { object: "list", has_more: false, data } };
    }
    const [, from, at] = /^\/files\/([^/]+)\/(\d+)\?/.exec(path) ?? [];
    const file = box.get(from)?.attachments?.[Number(at)];
    return file ? { body: file.content } : { status: 404, body: { message: "Not found" } };
  });
});
afterAll(async () => {
  await server.close();
  await mail.close();
});
beforeEach(() => {
  mail.heard.length = 0;
  trouble = null;
});

let count = 0;

const sign = (secret: string, id: string, at: number, body: string) =>
  `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${at}.${body}`).digest("base64")}`;

interface Receipt {
  outcome: string;
  documents: { id: string; orderId: string }[];
}

/** Delivers the notice the way the service does. */
function deliver(event: object, { secret = SECRET, at = Math.floor(Date.now() / 1000), signature = "", tamper = "" } = {}) {
  const body = JSON.stringify(event);
  const id = `msg_${++count}`;
  return nobody.post<Receipt>("/inbound/email", body + tamper, {
    "Content-Type": "application/json",
    "svix-id": id,
    "svix-timestamp": String(at),
    "svix-signature": signature || sign(secret, id, at, body),
  });
}

const received = (emailId: string, to: string[] = [DESK]) => ({
  type: "email.received",
  created_at: new Date().toISOString(),
  data: { email_id: emailId, from: "Nell Harlan <nell@harlanmech.example>", to, cc: [], bcc: [], subject: "x", attachments: [] },
});

const putIn = (message: Mail) => {
  const id = `mail-${++count}`;
  box.set(id, message);
  return id;
};

interface OnFile {
  document: { text: string; from: { name: string; email?: string } | null; title: string; channel: string; receivedAt: string; attachment?: object };
  order: { id: string; quoteId: string | null };
  message: { senderVerified: boolean | null; unread: { filename: string; reason: string }[] } | null;
}
const read = async ({ body }: Answer<Receipt>) =>
  (await shop.api.get<OnFile>(`/documents/${body.documents[0].id}`)).body;
interface Order {
  customer: object;
  lines: { qty: number; sku: { mpn: string } | null }[];
}
const orderOf = async ({ body }: Answer<Receipt>) =>
  (await shop.api.get<Order>(`/orders/${body.documents[0].orderId}`)).body;
const linesOf = async (answer: Answer<Receipt>) =>
  (await orderOf(answer)).lines.map(({ qty, sku }) => `${qty} ${sku?.mpn}`);

describe("the signature", () => {
  it("is checked the way Svix makes it", () => {
    const secret = "whsec_plJ3nmyCDGBKInavdOK15jsl";
    const body = '{"event_type":"ping","data":{"success":true}}';
    const headers = new Headers({
      "svix-id": "msg_loFOjxBNrRLzqYUf",
      "svix-timestamp": "1731705121",
      "svix-signature": "v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=",
    });
    const then = new Date(1731705121_000 + 60_000);
    expect(() => checkSvixSignature(secret, headers, body, then)).not.toThrow();
    expect(() => checkSvixSignature(secret, headers, `${body} `, then)).toThrow();
    // While a secret is being replaced there are two, and one of them fits.
    headers.set("svix-signature", `v1,${"A".repeat(43)}= v1a,xyz ${headers.get("svix-signature")}`);
    expect(() => checkSvixSignature(secret, headers, body, then)).not.toThrow();
  });

  it("turns away whoever does not have the secret, before anything else happens", async () => {
    const event = received(putIn({ text: "1 QO120" }));
    const now = Math.floor(Date.now() / 1000);
    const other = `whsec_${Buffer.from("another-secret-altogether-here").toString("base64")}`;
    expectProblem(await deliver(event, { secret: other }), 401, "signature-invalid");
    expectProblem(await deliver(event, { tamper: " " }), 401, "signature-invalid");
    expectProblem(await deliver(event, { at: now - 6 * 60 }), 401, "signature-invalid");
    expectProblem(await deliver(event, { at: now + 6 * 60 }), 401, "signature-invalid");
    expectProblem(await deliver(event, { signature: "v1," }), 401, "signature-invalid");
    expectProblem(await deliver(event, { signature: "nonsense" }), 401, "signature-invalid");
    const bare = await nobody.post("/inbound/email", JSON.stringify(event), { "Content-Type": "application/json" });
    expectProblem(bare, 401, "signature-invalid");
    // Not even a word about what is wrong with the body.
    expectProblem(await nobody.post("/inbound/email", "{", { "Content-Type": "application/json" }), 401, "signature-invalid");
    expect(mail.heard).toHaveLength(0);
    expect((await shop.api.get<PageBody<unknown>>("/documents")).body.data).toEqual([]);
  });
});

describe("a message", () => {
  it("becomes a request of the account it came from", async () => {
    const answer = await deliver(
      received(putIn({ subject: "RFQ for Friday", text: "Hi,\n\n12 QO120\n3 QO230\n\nNell", created_at: "2026-11-03T14:05:00.000Z" })),
    );
    expect(answer.status).toBe(200);
    expect(answer.body.outcome).toBe("filed");
    const { document, message } = await read(answer);
    expect(document).toMatchObject({
      title: "RFQ for Friday",
      channel: "email",
      from: { name: "Nell Harlan", email: "nell@harlanmech.example" },
      receivedAt: "2026-11-03T14:05:00.000Z",
      text: "Hi,\n\n12 QO120\n3 QO230\n\nNell",
    });
    expect(message).toMatchObject({ senderVerified: true, unread: [] });
    expect(await orderOf(answer)).toMatchObject({ customer: { id: HARLAN.id }, status: "open" });
    expect(mail.heard.every((one) => one.path.startsWith("/files/") || one.headers.authorization === "Bearer re_stub")).toBe(true);
    const log = await shop.api.get<PageBody<{ by: string; action: string }>>(
      `/audit-log?orderId=${answer.body.documents[0].orderId}`,
    );
    expect(log.body.data).toEqual([expect.objectContaining({ action: "document.received", by: "Inbound email" })]);
  });

  it("is filed once, however often it is delivered", async () => {
    const id = putIn({ text: "5 QO120" });
    const [first, second] = await Promise.all([deliver(received(id)), deliver(received(id))]);
    const third = await deliver(received(id));
    expect([first.body.outcome, second.body.outcome].sort()).toEqual(["filed", "repeated"]);
    expect(third.body).toEqual({ outcome: "repeated", documents: (first.body.outcome === "filed" ? first : second).body.documents });
    const list = await shop.api.get<PageBody<{ id: string }>>("/documents?limit=100");
    expect(list.body.data.filter((row) => row.id === third.body.documents[0].id)).toHaveLength(1);
  });

  it("brings its attachments along, and says which ones could not be read", async () => {
    const answer = await deliver(
      received(
        putIn({
          text: "List attached.",
          attachments: [
            { filename: "job 114.txt", content: "8 QO230\n2 TRCFD455\n" },
            { filename: "logo.png", type: "image/png", disposition: "inline", content: new Uint8Array(900) },
            { filename: "drawings.txt", content: "x", size: 40 * 1024 * 1024 },
          ],
        }),
      ),
    );
    const { document, message } = await read(answer);
    expect(document).toMatchObject({ channel: "pdf", attachment: { filename: "job 114.txt", kind: "digital" } });
    expect(document.text).toContain("List attached.");
    expect(document.text).toContain("8 QO230\n2 TRCFD455");
    expect(message!.unread).toEqual([{ filename: "drawings.txt", reason: "It is larger than 15 MB." }]);
    expect(mail.heard.filter((one) => one.path.startsWith("/files/"))).toHaveLength(1);
  });

  const PHOTO = { filename: "IMG_2231.jpg", type: "image/jpeg", content: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]) };

  it("keeps a photo in sight that nobody can read yet", async () => {
    const answer = await deliver(received(putIn({ text: "Need these by Friday, list in the photo.", attachments: [PHOTO] })));
    const { document, message } = await read(answer);
    expect(document).toMatchObject({
      channel: "email",
      text: "Need these by Friday, list in the photo.\n\nIMG_2231.jpg (not read: a picture)",
    });
    expect(document.attachment).toBeUndefined();
    expect(message!.unread).toEqual([
      { filename: "IMG_2231.jpg", reason: "This is a picture, with no text in it. Type or paste what it says instead." },
    ]);
    expect(await linesOf(answer)).toEqual([]);
  });

  it("has its photos read once the transcription service is connected", async () => {
    const service = { ANTHROPIC_BASE_URL: mail.url, ANTHROPIC_API_KEY: "stub-key", ORDERDESK_TRANSCRIBE_MODEL: "stub-model" };
    setEnv(service);
    const answer = await deliver(received(putIn({ text: "1 TRCFD455 and what is in the photo", attachments: [PHOTO] })));
    setEnv({ ANTHROPIC_BASE_URL: "", ANTHROPIC_API_KEY: "", ORDERDESK_TRANSCRIBE_MODEL: "" });
    expect((await read(answer)).document).toMatchObject({
      text: "1 TRCFD455 and what is in the photo\n\nIMG_2231.jpg\n12 QO120\n3 QO230",
      attachment: { filename: "IMG_2231.jpg", kind: "scan" },
    });
    expect(await linesOf(answer)).toEqual(["1 TRCFD455", "12 QO120", "3 QO230"]);
  });

  it("written as a table is read from the table, where the plain version has lost its rows", async () => {
    const answer = await deliver(
      received(
        putIn({
          text: "Please quote:\n\nQty\n\nPart\n\n12\n\nQO120\n\n3\n\nQO230\n\nNell",
          html: "<p>Please quote:</p><table><tr><th>Qty</th><th>Part</th></tr><tr><td>12</td><td>QO120</td></tr><tr><td>3</td><td>QO230</td></tr></table><p>Nell</p>",
        }),
      ),
    );
    expect((await read(answer)).document.text).toContain("12\tQO120\n3\tQO230");
    expect(await linesOf(answer)).toEqual(["12 QO120", "3 QO230"]);
  });

  it("without a word in it is still something to look at", async () => {
    const answer = await deliver(received(putIn({ subject: "Call me", text: "  ", html: null })));
    expect((await read(answer)).document).toMatchObject({ title: "Call me", text: "Call me" });
  });

  it("from somebody posing as an account does not get that account's prices", async () => {
    const answer = await deliver(received(putIn({ text: "1 QO120", dmarc: "fail" })));
    expect((await read(answer)).message).toMatchObject({ senderVerified: false });
    expect(await orderOf(answer)).toMatchObject({ customer: { id: null }, tier: "counter" });
    const unsure = await deliver(received(putIn({ text: "1 QO120", dmarc: "gray" })));
    expect((await read(unsure)).message).toMatchObject({ senderVerified: null });
    expect(await orderOf(unsure)).toMatchObject({ customer: { id: HARLAN.id } });
  });

  it("goes to whoever has the address, and to everyone who is on it", async () => {
    const other = await openShop(server.db, { addresses: ["parts@elsewhere.example"] });
    const both = await deliver(received(putIn({ text: "1 QO120" }), ["Desk <RFQ@RockRiver.example>", "parts@elsewhere.example"]));
    expect(both.body.documents).toHaveLength(2);
    const theirs = await other.api.get<PageBody<{ id: string }>>("/documents");
    expect(theirs.body.data).toHaveLength(1);

    const stray = await deliver(received(putIn({ text: "1 QO120" }), ["nobody@rockriver.example"]));
    expect(stray.body).toEqual({ outcome: "ignored", documents: [] });
    const bounced = await deliver({ type: "email.bounced", data: { email_id: "x", to: [DESK] } });
    expect(bounced.body).toEqual({ outcome: "ignored", documents: [] });
  });

  it("is asked for again when the service could not hand it over", async () => {
    const id = putIn({ text: "9 QO120" });
    trouble = { status: 503 };
    const failed = await deliver(received(id));
    expectProblem(failed, 504, "service-unreachable"); // Anything but a 2xx makes the service deliver it again.
    trouble = null;
    expect((await deliver(received(id))).body.outcome).toBe("filed");
  }, 20_000);
});

describe("addresses", () => {
  it("are read the ways people write them", () => {
    expect(parseAddress("Mike Dorsey <mike@dorsey.example>")).toEqual({ name: "Mike Dorsey", email: "mike@dorsey.example" });
    expect(parseAddress('"Dorsey, Mike" <mike@dorsey.example>')).toEqual({ name: "Dorsey, Mike", email: "mike@dorsey.example" });
    expect(parseAddress("<mike@dorsey.example>")).toEqual({ name: "mike@dorsey.example", email: "mike@dorsey.example" });
    expect(parseAddress("mike@dorsey.example")).toEqual({ name: "mike@dorsey.example", email: "mike@dorsey.example" });
    expect(parseAddress("")).toEqual({ name: "Unknown sender" });
  });
});

describe("without the mail service", () => {
  it("nothing is accepted", async () => {
    setEnv({ RESEND_WEBHOOK_SECRET: "" });
    const answer = expectProblem(await deliver(received("x")), 501, "not-configured");
    expect(answer.missing).toEqual(["RESEND_WEBHOOK_SECRET"]);
    setEnv({ RESEND_WEBHOOK_SECRET: SECRET });
  });
});
