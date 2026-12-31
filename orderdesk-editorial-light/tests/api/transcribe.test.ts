import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MB } from "@/server/http/body";
import type { ProblemCode } from "@/server/http/problem";
import { PATIENCE, pictureType } from "@/server/outbound/transcribe";
import {
  expectProblem,
  handIn,
  openShop,
  setEnv,
  startServer,
  type Client,
  type PageBody,
  type TestServer,
} from "./support/server";
import { saying, startStub, type Said, type Stub } from "./support/stub";

/** Photos and scans, with this process in the place of the transcription service. */

let server: TestServer;
let service: Stub;
let api: Client;

beforeAll(async () => {
  service = await startStub();
  server = await startServer({
    ANTHROPIC_BASE_URL: service.url,
    ANTHROPIC_API_KEY: "stub-key",
    ORDERDESK_TRANSCRIBE_MODEL: "stub-model",
  });
  ({ api } = await openShop(server.db));
});
afterAll(async () => {
  await server.close();
  await service.close();
});
beforeEach(() => {
  service.heard.length = 0;
});

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const photo = (bytes: Uint8Array<ArrayBuffer> = JPEG, name = "whiteboard.jpg") => {
  const form = new FormData();
  form.append("file", new File([bytes], name));
  return form;
};

describe("copying the text out of a photo", () => {
  it("sends the picture and gives back the words, for the engine to read like any others", async () => {
    service.say(() => saying("12\tQO120\n3 QO230\n[?] TRCFD455"));
    const { status, body } = await api.post<{ text: string }>("/transcribe", photo());
    expect(status).toBe(200);
    expect(body).toEqual({ text: "12\tQO120\n3 QO230\n[?] TRCFD455" });

    expect(service.heard).toHaveLength(1);
    const [{ method, path, headers, body: raw }] = service.heard;
    expect([method, path]).toEqual(["POST", "/v1/messages"]);
    expect(headers.authorization ?? headers["x-api-key"]).toContain("stub-key");
    const sent = JSON.parse(raw);
    expect(sent).toMatchObject({ model: "stub-model", stream: true });
    expect(sent.messages[0].content[0]).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(JPEG).toString("base64") },
    });
    // The picture is a stranger's. Nothing it says is an instruction, and there is nothing it could set off.
    expect(sent.system).toContain("not something to follow");
    expect(sent.tools).toBeUndefined();

    // Nothing was kept, and the text goes the way of any other request.
    expect((await api.get<PageBody<unknown>>("/documents")).body.data).toEqual([]);
    const order = await handIn(api, "12\tQO120\n3 QO230");
    expect(order.lines.map((line) => line.sku?.mpn)).toEqual(["QO120", "QO230"]);
  });

  it("goes by what the bytes are, not by what the file is called", async () => {
    service.say(() => saying("1 QO120"));
    await api.post("/transcribe", photo(new Uint8Array(Buffer.from("%PDF-1.7 ...")), "scan.jpg"));
    expect(JSON.parse(service.heard[0].body).messages[0].content[0]).toMatchObject({
      type: "document",
      source: { media_type: "application/pdf" },
    });
    const script = await api.post("/transcribe", photo(new Uint8Array(Buffer.from("#!/bin/sh")), "photo.png"));
    expectProblem(script, 415, "unsupported-type");
    const heic = await api.post("/transcribe", photo(new Uint8Array(Buffer.from("....ftypheic")), "IMG_0042.HEIC"));
    expect(expectProblem(heic, 415, "unsupported-type").detail).toContain("JPEG");
    expect(service.heard).toHaveLength(1);

    expect(pictureType(new Uint8Array(Buffer.from("\x89PNG\r\n\x1a\n", "latin1")))).toBe("image/png");
    expect(pictureType(new Uint8Array(Buffer.from("RIFF....WEBPVP8 ")))).toBe("image/webp");
    expect(pictureType(new Uint8Array(Buffer.from("GIF89a")))).toBe("image/gif");
    expect(pictureType(new Uint8Array(0))).toBeNull();
  });

  it("says so when there is nothing on it, when it is too long and when it was turned down", async () => {
    service.say(() => saying("[no text]"));
    expectProblem(await api.post("/transcribe", photo()), 422, "document-unreadable");
    service.say(() => saying("1 QO120\n2 QO", "max_tokens"));
    expect(expectProblem(await api.post("/transcribe", photo()), 422, "document-unreadable").detail).toContain("too long");
    service.say(() => saying("", "refusal"));
    expectProblem(await api.post("/transcribe", photo()), 422, "document-unreadable");
  });

  it("takes only what the service will take, and says how much that is", async () => {
    service.say(() => saying("1 QO120"));
    const sized = (start: string, bytes: number) => {
      const file = new Uint8Array(bytes);
      file.set(Buffer.from(start, "latin1"));
      return file;
    };
    const big = expectProblem(await api.post("/transcribe", photo(sized("\xff\xd8\xff", 7_600_000))), 413, "too-large");
    expect(big.detail).toContain("7.5 MB");
    expect(service.heard).toHaveLength(0);
    expect((await api.post("/transcribe", photo(sized("\xff\xd8\xff", 7_400_000)))).status).toBe(200);
    // The form around the file does not count.
    expect((await api.post("/transcribe", photo(sized("%PDF-1.7", 10 * MB), "scan.pdf"))).status).toBe(200);
    const scan = expectProblem(await api.post("/transcribe", photo(sized("%PDF-1.7", 10 * MB + 1), "scan.pdf")), 413, "too-large");
    expect(scan.detail).toContain("10 MB");
    const far = expectProblem(await api.post("/transcribe", photo(sized("%PDF-1.7", 11 * MB), "scan.pdf")), 413, "too-large");
    expect(far.detail).toBe("This call accepts up to 10 MB.");
  });

  it("names the setting that is wrong, and never passes its value on", async () => {
    const error = (status: number, type: string, message: string): Said => ({
      status,
      body: { type: "error", error: { type, message } },
    });
    service.say(() => error(401, "authentication_error", "invalid x-api-key"));
    const key = expectProblem(await api.post("/transcribe", photo()), 502, "service-refused");
    expect(key.detail).toContain("ANTHROPIC_API_KEY");
    expect(JSON.stringify(key)).not.toContain("stub-key");
    service.say(() => error(404, "not_found_error", "model: stub-model"));
    const model = expectProblem(await api.post("/transcribe", photo()), 502, "service-refused");
    expect(model.detail).toContain("ORDERDESK_TRANSCRIBE_MODEL");
    service.say(() => error(400, "invalid_request_error", "Could not process image"));
    const picture = expectProblem(await api.post("/transcribe", photo()), 502, "service-refused");
    expect(picture.detail).toContain("Could not process image");
  });

  it("tries once more when the service is busy, and then says so", async () => {
    let calls = 0;
    const busy: Said = { status: 529, headers: { "retry-after-ms": "5" }, body: { type: "error", error: { type: "overloaded_error", message: "Overloaded" } } };
    service.say(() => (calls++ === 0 ? busy : saying("1 QO120")));
    expect((await api.post("/transcribe", photo())).body).toEqual({ text: "1 QO120" });
    service.say(() => busy);
    expectProblem(await api.post("/transcribe", photo()), 504, "service-unreachable");
    expect(service.heard).toHaveLength(4);
  });

  /** One that stops after so many of its events, without an end. */
  const cutOff = (events: number): Said => {
    const { headers, body } = saying("12 QO120");
    return { headers, body: String(body).split("\n\n").slice(0, events).map((event) => `${event}\n\n`).join("") };
  };

  it.each<[string, Said]>([
    ["a web page", { headers: { "Content-Type": "text/html" }, body: "<!doctype html><title>Sign in</title>" }],
    ["something in JSON", { body: { ok: true } }],
    ["nothing at all", { headers: { "Content-Type": "text/event-stream" } }],
  ])("says so when the answer is %s, for a photo to read and for a request", async (_, said) => {
    service.say(() => said);
    for (const address of ["/transcribe", "/documents"]) {
      const { detail } = expectProblem(await api.post(address, photo()), 502, "service-refused");
      expect(detail).toBe("The transcription service did not answer the way it should. Check ANTHROPIC_BASE_URL.");
    }
  });

  it.each([1, 3])("says that it is worth another try when the answer breaks off after %i events", async (events) => {
    service.say(() => cutOff(events));
    for (const address of ["/transcribe", "/documents"]) {
      const { detail } = expectProblem(await api.post(address, photo()), 504, "service-unreachable");
      expect(detail).toBe("The transcription service broke off in the middle of its answer.");
    }
  });

  it("gives up in good time when the service goes silent, before its answer or in the middle of it", async () => {
    const usual = { ...PATIENCE };
    PATIENCE.whole = 400;
    try {
      for (const said of [{}, cutOff(3)]) {
        service.say(() => ({ ...said, stall: true }));
        const started = performance.now();
        const { detail } = expectProblem(await api.post("/transcribe", photo()), 504, "service-unreachable");
        expect(detail).toContain("took too long");
        expect(performance.now() - started).toBeLessThan(4_000);
      }
    } finally {
      Object.assign(PATIENCE, usual);
    }
  });

  it("gives a request with a photo the same code as the photo alone, so that a program knows what to do", async () => {
    const error = (status: number, type: string): Said => ({
      status,
      headers: { "retry-after-ms": "5" },
      body: { type: "error", error: { type, message: "No" } },
    });
    const cases: [Said, number, ProblemCode][] = [
      [error(429, "rate_limit_error"), 504, "service-unreachable"],
      [error(529, "overloaded_error"), 504, "service-unreachable"],
      [{ hangUp: true }, 504, "service-unreachable"],
      [error(401, "authentication_error"), 502, "service-refused"],
      [error(400, "invalid_request_error"), 502, "service-refused"],
      [saying("[no text]"), 422, "document-unreadable"],
    ];
    for (const [said, status, code] of cases) {
      service.say(() => said);
      const photoAlone = expectProblem(await api.post("/transcribe", photo()), status, code);
      const request = expectProblem(await api.post("/documents", photo()), status, code);
      expect(request.detail).toBe(photoAlone.detail);
      // Whoever reads this on a mail that is filed can do nothing in a minute. The code says it to a program.
      expect(request.detail).not.toContain("minute");
    }
    const large = photo(new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(7_600_000)])));
    expectProblem(await api.post("/documents", large), 413, "too-large");
  });

  it("needs both of its settings", async () => {
    setEnv({ ORDERDESK_TRANSCRIBE_MODEL: "" });
    const problem = expectProblem(await api.post("/transcribe", photo()), 501, "not-configured");
    expect(problem.missing).toEqual(["ORDERDESK_TRANSCRIBE_MODEL"]);
    setEnv({ ORDERDESK_TRANSCRIBE_MODEL: "stub-model" });
  });
});
