import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { checkSvixSignature } from "@/server/http/svix";
import { parseAddress, PATIENCE } from "@/server/services/inbound";
import { BREAKER, HARLAN } from "./support/book";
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
import { saying, startStub, type Said, type Stub } from "./support/stub";

/** Mail coming in: a signed notice from the mail service, whose API this process plays. */

const SECRET = `whsec_${Buffer.from("a-secret-that-only-the-stub-knows").toString("base64")}`;
const DESK = "rfq@rockriver.example";

interface Attached {
  filename?: string | null;
  type?: string;
  disposition?: string;
  content: string | Uint8Array;
  size?: number;
  /** What the service answers in place of the file. */
  status?: number;
  /** How long it takes, in ms. */
  slow?: number;
}

interface Mail {
  from?: string;
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  dmarc?: string;
  created_at?: string;
  attachments?: Attached[];
  /** What the service answers in place of the list of attachments. */
  listStatus?: number;
  /** The service has more attachments than it lists. */
  hasMore?: boolean;
}

let server: TestServer;
let mail: Stub;
let shop: Shop;
const box = new Map<string, Mail>();
/** What the service answers in place of the message. */
let trouble: { status: number } | null = null;
/** What the transcription service says, when it does not copy out the usual list. */
let photos: Said | null = null;

beforeAll(async () => {
  mail = await startStub();
  server = await startServer({
    RESEND_API_URL: mail.url,
    RESEND_API_KEY: "re_stub",
    RESEND_WEBHOOK_SECRET: SECRET,
  });
  shop = await openShop(server.db, { addresses: [DESK] });
  mail.say(async ({ path }) => {
    if (path === "/v1/messages") return photos ?? saying("12 QO120\n3 QO230");
    if (trouble) return { status: trouble.status, body: { message: "Not now" } };
    const [, id, rest] = /^\/emails\/receiving\/([^/?]+)(.*)$/.exec(path) ?? [];
    const message = box.get(id);
    if (id && message && rest === "") {
      const { from = "Nell Harlan <nell@harlanmech.example>", subject = "Parts", text = null, html = null } = message;
      const dmarc = message.dmarc ?? "pass";
      return { body: { id, from, subject, text, html, created_at: message.created_at, authentication: { dmarc } } };
    }
    if (id && message && rest.startsWith("/attachments")) {
      if (message.listStatus) return { status: message.listStatus, body: { message: "Not found" } };
      const data = (message.attachments ?? []).map(({ filename, type, disposition, content, size }, i) => ({
        id: `att-${i}`,
        filename,
        size: size ?? content.length,
        content_type: type ?? "text/plain",
        content_disposition: disposition ?? "attachment",
        download_url: `${mail.url}/files/${id}/${i}?signature=x`,
      }));
      return { body: { object: "list", has_more: message.hasMore ?? false, data } };
    }
    const [, from, at] = /^\/files\/([^/]+)\/(\d+)\?/.exec(path) ?? [];
    const file = box.get(from)?.attachments?.[Number(at)];
    if (file?.slow) await new Promise((resolve) => setTimeout(resolve, file.slow));
    return file && !file.status ? { body: file.content } : { status: file?.status ?? 404, body: { message: "Not found" } };
  });
});
afterAll(async () => {
  await server.close();
  await mail.close();
});
beforeEach(() => {
  mail.heard.length = 0;
  trouble = null;
  photos = null;
});

const JUST_NOW = () => new Date().toISOString();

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
  id: string;
  customer: object;
  warnings: string[];
  nextStep: string;
  lines: { qty: number; sku: { mpn: string } | null; issues: { message: string }[] }[];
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
    expect(document.text).toContain("[Attached: drawings.txt, not read: larger than 15 MB]");
    expect(document.text).not.toContain("logo.png");
    expect(message!.unread).toEqual([{ filename: "drawings.txt", reason: "It is larger than 15 MB." }]);
    expect(mail.heard.filter((one) => one.path.startsWith("/files/"))).toHaveLength(1);
  });

  const PHOTO = { filename: "IMG_2231.jpg", type: "image/jpeg", content: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]) };

  it("mentions a larger logo in the text, and warns nobody about it", async () => {
    const picture = { type: "image/png", disposition: "inline", content: Uint8Array.from({ length: 30_000 }, (_, i) => [0x89, 0x50, 0x4e, 0x47][i] ?? 1) };
    const answer = await deliver(received(putIn({ text: "4 QO120", attachments: [{ filename: "image001.png", ...picture }, { filename: "list.png", ...picture }] })));
    const { document, message } = await read(answer);
    expect(document.text).toBe("4 QO120\n\n[Picture in the message: image001.png]\n\n[Attached: list.png, not read: a picture]");
    expect(message!.unread.map(({ filename }) => filename)).toEqual(["list.png"]);
  });

  it("keeps a photo in sight that nobody can read yet", async () => {
    const answer = await deliver(received(putIn({ text: "Need these by Friday, list in the photo.", attachments: [PHOTO] })));
    const { document, message } = await read(answer);
    expect(document).toMatchObject({
      channel: "email",
      text: "Need these by Friday, list in the photo.\n\n[Attached: IMG_2231.jpg, not read: a picture]",
    });
    expect(document.attachment).toBeUndefined();
    expect(message!.unread).toEqual([
      { filename: "IMG_2231.jpg", reason: "This is a picture, with no text in it. Type or paste what it says instead." },
    ]);
    const { lines } = await orderOf(answer);
    expect(lines.map(({ issues }) => issues[0].message)).toEqual(["We could not read IMG_2231.jpg, a picture. The order may be in it."]);
  });

  it("has its photos read once the transcription service is connected", async () => {
    const service = { ANTHROPIC_BASE_URL: mail.url, ANTHROPIC_API_KEY: "stub-key", ORDERDESK_TRANSCRIBE_MODEL: "stub-model" };
    setEnv(service);
    const answer = await deliver(received(putIn({ text: "1 TRCFD455 and what is in the photo", attachments: [PHOTO] })));
    setEnv({ ANTHROPIC_BASE_URL: "", ANTHROPIC_API_KEY: "", ORDERDESK_TRANSCRIBE_MODEL: "" });
    expect((await read(answer)).document).toMatchObject({
      text: "1 TRCFD455 and what is in the photo\n\n[Attached: IMG_2231.jpg]\n12 QO120\n3 QO230",
      attachment: { filename: "IMG_2231.jpg", kind: "scan" },
    });
    expect(await linesOf(answer)).toEqual(["1 TRCFD455", "12 QO120", "3 QO230"]);
  });

  it("waits a while for a transcription service that is busy, and is filed with the reason after that", async () => {
    setEnv({ ANTHROPIC_BASE_URL: mail.url, ANTHROPIC_API_KEY: "stub-key", ORDERDESK_TRANSCRIBE_MODEL: "stub-model" });
    const old = new Date(Date.now() - 60 * 60_000).toISOString();
    const error = (status: number, type: string): Said => ({
      status,
      headers: { "retry-after-ms": "5" },
      body: { type: "error", error: { type, message: "No" } },
    });
    try {
      photos = error(529, "overloaded_error");
      const text = "The list is in the photo.";
      const young = putIn({ text, created_at: JUST_NOW(), attachments: [PHOTO] });
      expectProblem(await deliver(received(young)), 504, "service-unreachable");
      const late = await deliver(received(putIn({ text, created_at: old, attachments: [PHOTO] })));
      expect((await read(late)).message!.unread).toEqual([{ filename: PHOTO.filename, reason: "The transcription service is busy." }]);

      // Nothing gets better by waiting when the service says no.
      photos = error(401, "authentication_error");
      const refused = await deliver(received(putIn({ text, created_at: JUST_NOW(), attachments: [PHOTO] })));
      expect((await read(refused)).message!.unread).toEqual([{ filename: PHOTO.filename, reason: "The transcription service did not accept ANTHROPIC_API_KEY." }]);

      photos = null;
      expect(await linesOf(await deliver(received(young)))).toEqual(["12 QO120", "3 QO230"]);
    } finally {
      setEnv({ ANTHROPIC_BASE_URL: "", ANTHROPIC_API_KEY: "", ORDERDESK_TRANSCRIBE_MODEL: "" });
    }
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

describe("a message that is hard to take in", () => {
  const FINE = { filename: "list.txt", content: "8 QO230" };

  it("is filed without the attachment that is gone, and says so", async () => {
    const answer = await deliver(
      received(putIn({ text: "Two lists.", created_at: JUST_NOW(), attachments: [{ filename: "gone.pdf", content: "x", status: 404 }, FINE] })),
    );
    expect(answer.status).toBe(200);
    const { document, message } = await read(answer);
    expect(document.text).toBe("Two lists.\n\n[Attached: gone.pdf, not read]\n\n[Attached: list.txt]\n8 QO230");
    expect(message!.unread).toEqual([
      { filename: "gone.pdf", reason: "The email service refused the call (status 404). It said: Not found." },
    ]);
    expect((await orderOf(answer)).warnings).toEqual([
      "gone.pdf was not read. The email service refused the call (status 404). It said: Not found.",
    ]);
  });

  it("is filed when not even the list of attachments can be had", async () => {
    const answer = await deliver(received(putIn({ text: "4 QO120", listStatus: 422 })));
    expect((await read(answer)).message!.unread).toEqual([
      { filename: "All attachments", reason: "The email service refused the call (status 422). It said: Not found." },
    ]);
    expect((await orderOf(answer)).warnings).toEqual([
      "None of the attachments were read. The email service refused the call (status 422). It said: Not found.",
    ]);
    expect(await linesOf(answer)).toEqual(["4 QO120"]);
  });

  it("says when there are more attachments than the service lists", async () => {
    const answer = await deliver(received(putIn({ text: "4 QO120", attachments: [FINE], hasMore: true })));
    expect((await read(answer)).message!.unread).toEqual([
      { filename: "More attachments", reason: "The message has more than the 100 that were listed." },
    ]);
    expect((await orderOf(answer)).warnings).toEqual([
      "More attachments were not read. The message has more than the 100 that were listed.",
    ]);
  });

  it("asks about a file nobody read under its own name, which is never goods", async () => {
    const names = ["10 QO230 drawing.pdf", "photo 5 QO120.jpg"];
    const attachments = [
      { filename: names[0], content: "x", status: 404 },
      { ...FINE, filename: names[1], type: "image/jpeg", content: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]) },
    ];
    const answer = await deliver(received(putIn({ text: "4 QO120", attachments })));
    // A drawing goes along with the rest. A photo may be the rest.
    expect(await linesOf(answer)).toEqual(["4 QO120", "1 undefined"]);
    const { message } = await read(answer);
    expect(message!.unread.map(({ filename }) => filename)).toEqual(names);
    const { id, warnings } = await orderOf(answer);
    expect(warnings).toHaveLength(2);
    const { status, body } = await shop.api.post<{ quote: { lines: { qty: number }[]; notQuoted: object[] } }>(`/orders/${id}/approve`);
    expect(status).toBe(201);
    expect(body.quote.lines.map(({ qty }) => qty)).toEqual([4]);
    expect(body.quote.notQuoted).toEqual([{ text: names[1], reason: "Could not be read" }]);
  });

  it("is worth another try while the service may only be busy, and filed without the file after that", async () => {
    const busy = { filename: "list.txt", content: "8 QO230", status: 503 };
    const young = putIn({ text: "4 QO120", created_at: JUST_NOW(), attachments: [busy] });
    expectProblem(await deliver(received(young)), 504, "service-unreachable");
    box.get(young)!.attachments = [FINE];
    expect(await linesOf(await deliver(received(young)))).toEqual(["4 QO120", "8 QO230"]);

    const old = new Date(Date.now() - 60 * 60_000).toISOString();
    const answer = await deliver(received(putIn({ text: "4 QO120", created_at: old, attachments: [busy] })));
    expect((await read(answer)).message!.unread).toEqual([
      { filename: "list.txt", reason: "The email service is not taking calls right now (status 503)." },
    ]);
  }, 20_000);

  it("is filed with as much as there is room for", async () => {
    const long = "Please quote the usual parts for this job and call me back.\n".repeat(5_000);
    const answer = await deliver(
      received(putIn({ text: "4 QO120", attachments: [{ filename: "a.txt", content: long }, { filename: "b.txt", content: long }, FINE] })),
    );
    expect(answer.status).toBe(200);
    const { document, message } = await read(answer);
    expect(document.text).toContain("[Attached: a.txt]\nPlease quote");
    expect(document.text).toContain("[Attached: b.txt, not read: too long to go with the rest]");
    expect(document.text).toContain("[Attached: list.txt]\n8 QO230");
    expect(message!.unread).toEqual([
      { filename: "b.txt", reason: "With it, the request would be longer than 500,000 characters." },
    ]);
  });

  it("asks about a price list that came along, and does not order all of it", async () => {
    const prices = Array.from({ length: 1_501 }, (_, i) => `QO120,BREAKER 1P 20A,${(i / 100).toFixed(2)}`).join("\n");
    const answer = await deliver(received(putIn({ text: "4 QO120", attachments: [{ filename: "prices.csv", content: prices }, FINE] })));
    const { document, message } = await read(answer);
    expect(document.text).toContain("[Attached: prices.csv, not read: more than 1,500 rows]");
    expect(message!.unread).toEqual([
      { filename: "prices.csv", reason: "It has more than 1,500 rows, and that is more than one order takes." },
    ]);
    expect(await linesOf(answer)).toEqual(["4 QO120", "1 undefined", "8 QO230"]);
  });

  it("is filed whole when it has more lines than one order takes, and says so where the order would be", async () => {
    const list = (lines: number) => Array.from({ length: lines }, (_, i) => `${(i % 9) + 1} QO120`).join("\n");
    const text = `${list(1_500)}\nRFID-9 readers, two of them`;
    // Under the limit by itself. With what came along it is over.
    const answer = await deliver(received(putIn({ text, attachments: [{ filename: "more.txt", content: list(3) }] })));
    expect(answer.status).toBe(200);
    const TOO_LONG = "One order takes up to 1,500. Keep the part they want to order, or read it in several goes.";
    const { document, message } = await read(answer);
    expect(document.text).toBe(`${text}\n\n[Attached: more.txt]\n${list(3)}`);
    expect(message!.unread).toEqual([]);

    const NOT_READ = { lines: 0, nextStep: "Too long to read at once" };
    const inShort = ({ lines, nextStep }: Order) => ({ lines: lines.length, nextStep });
    const order = await orderOf(answer);
    expect(inShort(order)).toEqual(NOT_READ);
    expect(order.warnings).toEqual([expect.stringMatching(/^This has 1,50\d lines\. /)]);
    expect(order.warnings[0]).toContain(TOO_LONG);
    const { data } = (await shop.api.get<PageBody<{ orderId: string; label: string; nextStep: string }>>("/documents")).body;
    const label = NOT_READ.nextStep;
    expect(data.find(({ orderId }) => orderId === order.id)).toMatchObject({ ...NOT_READ, label });
    const refused = expectProblem(await shop.api.post(`/orders/${order.id}/approve`), 409, "order-not-ready");
    expect(refused.detail).toBe("Too long to read at once.");

    // Reading it again for another account, or with another catalog, does not make it shorter.
    const moved = await shop.api.patch<Order>(`/orders/${order.id}`, { customerId: null });
    expect(inShort(moved.body)).toEqual(NOT_READ);
    const reader = { ...BREAKER, id: "SQD-RFID9", mpn: "RFID-9" };
    expect((await shop.api.put("/items", { items: [reader] })).status).toBe(200);
    expect(inShort(await orderOf(answer))).toEqual(NOT_READ);

    const part = await shop.api.post<Order>("/documents", { text: document.text.slice(-12) });
    expect(part.body.lines.length).toBeGreaterThan(0);
    const closed = await shop.api.post<{ status: string }>(`/orders/${order.id}/close`, { reason: "Read in two goes" });
    expect(closed.body.status).toBe("closed");
  }, 60_000);

  it.each(["text", "html"] as const)("is cut where its own %s goes on for ever", async (kind) => {
    const long = `4 QO120\n${"This line says nothing about any part at all.\n".repeat(13_000)}`;
    const answer = await deliver(received(putIn({ [kind]: kind === "html" ? `<pre>${long}</pre>` : long, attachments: [FINE] })));
    expect(answer.status).toBe(200);
    const { document, message } = await read(answer);
    expect(document.text.startsWith("4 QO120\n")).toBe(true);
    expect(document.text.length).toBeLessThanOrEqual(500_000);
    expect(message!.unread[0]).toEqual({
      filename: "The message itself", reason: "It is longer than 400,000 characters. Only the beginning was read.",
    });
    expect(document.text).toContain("8 QO230");
  });

  it("is filed in time, however slow its attachments are", async () => {
    const usual = { ...PATIENCE };
    Object.assign(PATIENCE, { whole: 1_500, file: 400 });
    try {
      const slow = (i: string) => ({ filename: `slow ${i}.txt`, content: "1 QO120", slow: 5_000 });
      const started = Date.now();
      const answer = await deliver(
        received(putIn({ text: "4 QO120", created_at: JUST_NOW(), attachments: [slow("a"), FINE, ...["b", "c", "d", "e"].map(slow)] })),
      );
      expect(answer.status).toBe(200);
      expect(Date.now() - started).toBeLessThan(4_000);
      // Each of the others is a question, in the order they came in.
      expect((await linesOf(answer)).filter((line) => !line.endsWith("undefined"))).toEqual(["4 QO120", "8 QO230"]);
      expect(await linesOf(answer)).toHaveLength(7);
      const { message } = await read(answer);
      expect(message!.unread.map(({ filename }) => filename)).toEqual(["a", "b", "c", "d", "e"].map((i) => `slow ${i}.txt`));
      expect(new Set(message!.unread.map(({ reason }) => reason))).toEqual(new Set(["It took too long to fetch and read."]));
    } finally {
      Object.assign(PATIENCE, usual);
    }
  });

  it("has a subject on one line", async () => {
    const answer = await deliver(received(putIn({ subject: "Parts for\r\n  the Loomis\tjob", text: "1 QO120" })));
    expect((await read(answer)).document.title).toBe("Parts for the Loomis job");
  });

  it("from a sender nobody can vouch for keeps its account, and says so on the order", async () => {
    const unsure = await orderOf(await deliver(received(putIn({ text: "1 QO120", dmarc: "none" }))));
    expect(unsure.customer).toMatchObject({ id: HARLAN.id });
    expect(unsure.warnings).toEqual([
      "Nobody vouches for the sender's address. Make sure it is them before you quote this account's prices.",
    ]);
    const posing = await orderOf(await deliver(received(putIn({ text: "1 QO120", dmarc: "fail" }))));
    expect(posing.warnings).toEqual([
      "The sender's domain says it did not send this. Check with them before you answer.",
    ]);
    expect((await orderOf(await deliver(received(putIn({ text: "1 QO120" }))))).warnings).toEqual([]);
  });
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
