import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HARLAN } from "./support/book";
import {
  call,
  expectProblem,
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Client,
  type OrderBody,
  type PageBody,
  type TestServer,
} from "./support/server";

let server: TestServer;
let api: Client;

beforeAll(async () => {
  server = await startServer();
  ({ api } = await openShop(server.db));
});
afterAll(() => server.close());

const formWith = (file: File, fields: Record<string, string> = {}) => {
  const form = new FormData();
  form.append("file", file);
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return form;
};

describe("reading without storing", () => {
  it("prices a request from the caller's own catalog and keeps nothing", async () => {
    const { status, body } = await api.post<OrderBody>("/parse", {
      text: "10 QO120",
      from: { name: "Nell Harlan", email: "nell@harlanmech.example" },
    });
    expect(status).toBe(200);
    expect(body).toMatchObject({
      customer: { id: HARLAN.id, name: HARLAN.name, chosen: false },
      totals: { lines: 1 },
      lines: [{ qty: 10, sku: { id: "SQD-QO120" }, unitPrice: 8.9 }],
      result: { header: { customerId: HARLAN.id } },
    });
    const list = await api.get<PageBody<unknown>>("/documents");
    expect(list.body.data).toEqual([]);
  });

  it("takes the account the caller names, and nobody's when it says so", async () => {
    const from = { name: "Nell Harlan", email: "nell@harlanmech.example" };
    const named = await api.post<OrderBody>("/parse", { text: "1 QO120", from, customerId: "C-200" });
    expect(named.body.customer).toMatchObject({ id: "C-200", chosen: true });
    const nobodys = await api.post<OrderBody>("/parse", { text: "1 QO120", from, customerId: null });
    expect(nobodys.body.customer).toMatchObject({ id: null, chosen: true });
    expectProblem(await api.post("/parse", { text: "1 QO120", customerId: "C-1" }), 422, "validation-failed");
  });
});

describe("taking documents in", () => {
  it("accepts a file the way a web form sends it", async () => {
    const file = new File(["12 QO120\n3 QO230\n"], "parts list.txt", { type: "text/plain" });
    const answer = await api.post<OrderBody>("/documents", formWith(file, { customerId: "C-200" }));
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({
      document: { origin: "file" },
      customer: { id: "C-200", chosen: true },
      totals: { lines: 2 },
    });
  });

  it("counts the same file sent twice under one key once, although no two forms are alike", async () => {
    const send = () => {
      const file = new File(["12 QO120"], "list.txt", { type: "text/plain" });
      return api.post<OrderBody>("/documents", formWith(file), { "Idempotency-Key": "form-1" });
    };
    const [first, second] = [await send(), await send()];
    expect(second.body.id).toBe(first.body.id);
  });

  it("says what is wrong with a form", async () => {
    const empty = new FormData();
    empty.append("subject", "No file");
    expect(expectProblem(await api.post("/documents", empty), 422, "validation-failed").errors?.[0].path).toBe("file");
    const file = new File(["12 QO120"], "list.txt", { type: "text/plain" });
    const extra = expectProblem(await api.post("/documents", formWith(file, { colour: "red" })), 422, "validation-failed");
    expect(extra.errors).toEqual([{ path: "colour", message: "There is no such field" }]);
    const broken = await api.post("/documents", "not a form", { "Content-Type": "multipart/form-data; boundary=x" });
    expectProblem(broken, 400, "malformed-request");
  });

  it("keeps the layout and drops the characters no database can store", async () => {
    const order = await handIn(api, "\u0000  12\tQO120\r\n\n   3 QO230 \uD800end\n");
    expect(order.document.text).toBe("  12\tQO120\r\n\n   3 QO230 \uFFFDend\n");
    expectProblem(await api.post("/documents", { text: " \n\u0000 " }), 422, "document-unreadable");
  });

  it("uses the time the message arrived", async () => {
    const order = await handIn(api, "1 QO120", { receivedAt: "2026-03-02T07:42:00-06:00" });
    expect(order.document.receivedAt).toBe("2026-03-02T13:42:00.000Z");
  });
});

describe("requests that are not right", () => {
  it("get a list of everything that is wrong, with the path to it", async () => {
    const answer = await api.post("/documents", {
      text: 12,
      form: "x",
      from: { email: "not an address" },
      receivedAt: "yesterday",
    });
    const { errors, detail } = expectProblem(answer, 422, "validation-failed");
    expect(errors).toEqual(
      expect.arrayContaining([
        { path: "text", message: "Has to be text" },
        { path: "form", message: "There is no such field" },
        { path: "from.name", message: "Is missing" },
        { path: "from.email", message: "Is not an email address" },
        { path: "receivedAt", message: "Has to look like 2027-01-12T07:42:00-06:00" },
      ]),
    );
    expect(detail).toMatch(/There are 5 problems in all\.$/);
  });

  it("are told apart: no body, no JSON, another type, too much", async () => {
    expectProblem(await api.post("/parse"), 400, "malformed-request");
    expectProblem(await api.post("/parse", "{", { "Content-Type": "application/json" }), 400, "malformed-request");
    const xml = await api.post("/parse", "<x/>", { "Content-Type": "application/xml" });
    expectProblem(xml, 415, "unsupported-type");
    expect(xml.headers.get("accept")).toBe("application/json");
    const notUtf8 = await api.post("/parse", new Uint8Array([0x7b, 0xff, 0x7d]), { "Content-Type": "application/json" });
    expectProblem(notUtf8, 400, "malformed-request");
    expectProblem(await api.post("/parse", { text: "x".repeat(1024 * 1024 + 1) }), 413, "too-large");
    expectProblem(await api.post("/parse", { text: "x".repeat(500_001) }), 422, "validation-failed");
  });

  it("hold as many lines as one order takes, and nothing is filed of more", async () => {
    const list = (lines: number) => Array.from({ length: lines }, (_, i) => `${(i % 9) + 1} QO120`).join("\n");
    const most = await api.post<{ lines: object[] }>("/parse", { text: list(1_500) });
    expect(most.body.lines).toHaveLength(1_500);
    const { detail } = expectProblem(await api.post("/parse", { text: list(1_501) }), 413, "too-large");
    expect(detail).toBe("This has 1,501 lines. One order takes up to 1,500. Keep the part they want to order, or read it in several goes.");

    const count = async () => (await api.get<{ data: object[] }>("/documents?limit=100")).body.data.length;
    const before = await count();
    expectProblem(await api.post("/documents", { text: list(1_501) }), 413, "too-large");
    expect(await count()).toBe(before);
  }, 30_000);

  it("are stopped by the size they announce, before anything is read", async () => {
    let read = false;
    const body = new ReadableStream({
      pull(controller) {
        read = true;
        controller.enqueue(new Uint8Array(1024));
      },
    }, { highWaterMark: 0 });
    const { callRoute } = await import("./support/routes");
    const response = await callRoute(
      new Request("http://localhost/api/v1/parse", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${api.key}`,
          "Content-Type": "application/json",
          "Content-Length": String(50 * 1024 * 1024),
        },
        body,
        duplex: "half",
      } as RequestInit),
    );
    expect(response.status).toBe(413);
    expect(read).toBe(false);
  });

  it("refuse unknown query fields and nonsense values", async () => {
    const answer = await api.get("/documents?limit=0&colour=red");
    const { errors } = expectProblem(answer, 422, "validation-failed");
    expect(errors?.map((error) => error.path).sort()).toEqual(["colour", "limit"]);
    expectProblem(await api.get("/documents?limit=1000"), 422, "validation-failed");
    expectProblem(await api.get("/documents?cursor=nonsense"), 422, "validation-failed");
    const elsewhere = await api.get<PageBody<unknown>>("/items?limit=1");
    expectProblem(await api.get(`/documents?cursor=${elsewhere.body.next}`), 422, "validation-failed");
  });

  it("find nothing at ids that could never exist", async () => {
    for (const id of ["%00", "x".repeat(200), "%0A", "'; drop table orders; --"]) {
      expectProblem(await api.get(`/orders/${id}`), 404, "not-found");
    }
    expectProblem(await api.get("/orders/%F0%28%8C%28"), 400, "malformed-request");
  });

  it("name the methods an address does answer", async () => {
    const answer = await api.delete("/documents");
    expectProblem(answer, 405, "method-not-allowed");
    expect(answer.headers.get("allow")).toBe("GET, POST, HEAD, OPTIONS");
    const options = await call("OPTIONS", "/documents");
    expect([options.status, options.headers.get("allow")]).toEqual([204, "GET, POST, HEAD, OPTIONS"]);
    expectProblem(await api.get("/no/such/thing"), 404, "not-found");
  });

  it("carry the id of the call, the caller's own when there is one", async () => {
    const own = await api.get("/orders/nothing", { "X-Request-Id": "nightly-sync-0042" });
    expect(expectProblem(own, 404, "not-found").requestId).toBe("nightly-sync-0042");
    const odd = await api.get("/orders/nothing", { "X-Request-Id": "a b" });
    expect(expectProblem(odd, 404, "not-found").requestId).toMatch(/^req_/);
  });

  it("are never cached", async () => {
    expect((await api.get("/items")).headers.get("cache-control")).toBe("no-store");
  });
});

describe("lists", () => {
  it("come a page at a time, in order, with nothing twice and nothing missing", async () => {
    // Several at the very same moment, which is where a page break goes wrong.
    const moments = ["2026-05-01T08:00:00Z", "2026-05-01T08:00:00Z", "2026-05-01T08:00:00Z", "2026-05-02T08:00:00Z"];
    for (const [i, receivedAt] of moments.entries()) await handIn(api, "1 QO120", { subject: `Page ${i}`, receivedAt });

    const seen: { id: string; receivedAt: string }[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `&cursor=${cursor}` : "";
      const { body } = await api.get<PageBody<{ id: string; receivedAt: string }>>(`/documents?limit=2${query}`);
      expect(body.data.length).toBeLessThanOrEqual(2);
      seen.push(...body.data);
      cursor = body.next;
    } while (cursor);

    const whole = await api.get<PageBody<{ id: string }>>("/documents?limit=100");
    expect(seen.map((row) => row.id)).toEqual(whole.body.data.map((row) => row.id));
    expect(new Set(seen.map((row) => row.id)).size).toBe(seen.length);
    const times = seen.map((row) => Date.parse(row.receivedAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("can be narrowed down", async () => {
    const { quote } = await quoteFor(api, "2 QO230", { customerId: "C-200" });
    await quoteFor(api, "3 QO230");
    const theirs = await api.get<PageBody<{ id: string }>>("/quotes?customerId=C-200");
    expect(theirs.body.data.map((row) => row.id)).toEqual([quote.id]);
    const open = await api.get<PageBody<{ status: string }>>("/documents?status=open&limit=100");
    expect(new Set(open.body.data.map((row) => row.status))).toEqual(new Set(["open"]));
    const approved = await api.get<PageBody<{ quoteId: string }>>("/documents?status=approved");
    expect(approved.body.data).toHaveLength(2);
  });

  it("list the audit log from the latest back", async () => {
    const first = await api.get<PageBody<{ id: number }>>("/audit-log?limit=3");
    const second = await api.get<PageBody<{ id: number }>>(`/audit-log?limit=3&cursor=${first.body.next}`);
    const ids = [...first.body.data, ...second.body.data].map((row) => row.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    expect(new Set(ids).size).toBe(6);
  });
});
