import type { APIRequestContext } from "@playwright/test";
import { pictureSize } from "../support/files";
import { expect, someone, test } from "../support/test";

/** One person's browser, as far as the server can tell. */
const client = (request: APIRequestContext, from = someone()) => ({
  signUp: (data: unknown) => request.post("/api/waitlist", { data, headers: { "content-type": "application/json", "x-forwarded-for": from } }),
  post: (body: string, type: string) => request.post("/api/waitlist", { data: Buffer.from(body), headers: { "content-type": type, "x-forwarded-for": from } }),
});

test.describe("joining the waitlist", () => {
  test("a real address is taken, and the answer says whether it was kept", async ({ request }) => {
    const res = await client(request).signUp({ email: "qa@example.com", source: "hero" });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true, stored: expect.any(Boolean) });
  });

  test("signing up twice gives the same answer, so nobody can check who’s on the list", async ({ request }) => {
    const me = client(request);
    const first = await me.signUp({ email: "qa@example.com", source: "hero" });
    const second = await me.signUp({ email: " QA@Example.com ", source: "chat" });
    expect(second.status()).toBe(first.status());
    expect(await second.json()).toEqual(await first.json());
  });

  test("a mangled referral code or source never costs someone their place", async ({ request }) => {
    const res = await client(request).signUp({ email: "qa@example.com", source: "<b>hero</b>", ref: "x".repeat(300) });
    expect(res.status()).toBe(200);
  });

  const notAddresses: [string, unknown][] = [
    ["nothing", { email: "" }],
    ["a word", { email: "nadia" }],
    ["half an address", { email: "nadia@example" }],
    ["two addresses", { email: "nadia@example.com, sam@example.com" }],
    ["a space in the middle", { email: "nadia k@example.com" }],
    ["a hidden line break", { email: "nadia@example.com\nBcc: everyone@example.com" }],
    ["an address longer than any address", { email: `${"n".repeat(260)}@example.com` }],
    ["a number", { email: 42 }],
    ["no address at all", { source: "hero" }],
    ["a list", ["nadia@example.com"]],
    ["null", null],
  ];
  for (const [what, body] of notAddresses) {
    test(`${what} is turned down in words`, async ({ request }) => {
      const res = await client(request).signUp(body);
      expect(res.status()).toBe(400);
      const answer = await res.json();
      expect(answer).toEqual({ ok: false, error: expect.stringMatching(/^[A-Z].{10,}[.]$/) });
      expect(answer.error).not.toContain("nadia");
    });
  }

  test("broken JSON, the wrong kind of body and a huge one each get their own answer", async ({ request }) => {
    const me = client(request);
    expect((await me.post("{ email:", "application/json")).status()).toBe(400);
    expect((await me.post("", "application/json")).status()).toBe(400);
    expect((await me.post("email=qa@example.com", "application/x-www-form-urlencoded")).status()).toBe(415);
    expect((await me.post(JSON.stringify({ email: "qa@example.com", source: "x".repeat(200_000) }), "application/json")).status()).toBe(413);
  });

  test("a bot that fills in the hidden field learns nothing and is never told it was saved", async ({ request }) => {
    const res = await client(request).signUp({ email: "bot@example.com", website: "https://example.com" });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true, stored: false });
  });

  test("too many tries from one place are slowed down, and nobody else is", async ({ request }) => {
    const eager = client(request);
    const codes: number[] = [];
    for (let i = 0; i < 30 && codes.at(-1) !== 429; i++) codes.push((await eager.signUp({ email: "not an address" })).status());
    expect(codes.at(-1)).toBe(429);
    expect(codes.length, "a person fixing a typo or two shouldn’t hit the limit").toBeGreaterThan(5);

    const res = await eager.signUp({ email: "qa@example.com" });
    expect(res.status()).toBe(429);
    expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
    expect(await res.json()).toEqual({ ok: false, error: expect.stringMatching(/^[A-Z].{10,}[.]$/) });

    expect((await client(request).signUp({ email: "qa@example.com" })).status()).toBe(200);
  });

  test("there’s nothing to read there", async ({ request }) => {
    expect((await request.get("/api/waitlist")).status()).toBe(405);
  });
});

test.describe("the contact card", () => {
  /** Undoes the folding, then splits each line into its name, its options and its value. */
  const parse = (card: string) =>
    card
      .replace(/\r\n[ \t]/g, "")
      .split("\r\n")
      .filter(Boolean)
      .map((line) => {
        const [, name, options, value] = /^([^:;]+)((?:;[^:]*)?):([^]*)$/.exec(line) ?? [];
        return { name, options, value };
      });

  test("opens as a contact with a name, a number and a face", async ({ request }) => {
    const res = await request.get("/api/contact");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/^text\/vcard\b/);

    const lines = parse(await res.text());
    expect(lines.every((l) => l.name), "every line is a property").toBe(true);
    expect(lines[0]).toMatchObject({ name: "BEGIN", value: "VCARD" });
    expect(lines[1]).toMatchObject({ name: "VERSION", value: "3.0" });
    expect(lines.at(-1)).toMatchObject({ name: "END", value: "VCARD" });

    const field = (name: string) => lines.find((l) => l.name === name);
    expect(field("FN")?.value).toBe("TextPilot");
    expect(field("N")).toBeDefined();
    expect(field("TEL")?.value.replace(/\D/g, ""), "a number reserved for fiction").toMatch(/^1\d{3}55501\d\d$/);

    const photo = field("PHOTO");
    expect(photo?.options).toMatch(/ENCODING=(b|BASE64)/i);
    const size = pictureSize(Buffer.from(photo?.value ?? "", "base64"));
    expect(size.width).toBe(size.height);
    expect(size.width).toBeGreaterThanOrEqual(192);
  });

  test("is written the way phones expect", async ({ request }) => {
    const raw = await (await request.get("/api/contact")).body();
    const text = raw.toString("utf8");
    expect(text.replace(/\r\n/g, ""), "every line ends in CRLF").not.toMatch(/[\r\n]/);
    const long = text.split("\r\n").filter((l) => Buffer.byteLength(l) > 75);
    expect(long, "no line over 75 bytes").toEqual([]);
  });
});

test.describe("referral links", () => {
  test("send people to the page with the code", async ({ request }) => {
    const res = await request.get("/r/otter4729", { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
    const to = new URL(res.headers().location, "http://here.example");
    expect(to.pathname).toBe("/");
    expect(to.searchParams.get("ref")).toBe("otter4729");
  });

  for (const code of ["%2F%2Fevil.example", "https%3A%2F%2Fevil.example", "%5C%5Cevil.example", "%0d%0aLocation%3A%20evil.example", "%3Cscript%3E"]) {
    test(`can’t be bent to go somewhere else: ${code}`, async ({ request }) => {
      const res = await request.get(`/r/${code}`, { maxRedirects: 0 });
      const { location } = res.headers();
      if (!location) return expect(res.status()).toBeLessThan(500);
      expect(new URL(location, "http://here.example").host).toMatch(/^(here\.example|localhost(:\d+)?)$/);
      expect(location).not.toMatch(/[<>\r\n]/);
    });
  }
});
