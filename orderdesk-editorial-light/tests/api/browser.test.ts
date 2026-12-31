import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { releaseToErp, reportLost, saveKey, sendQuote } from "@/lib/api-client";
import { useDesk } from "@/lib/store";
import { MOST_LINES } from "@/lib/too-long";
import type { Quote, QuoteEvent } from "@/lib/types";
import { MANAGER } from "./support/book";
import { addUp, at, draftQuote, nextMinute } from "./support/quote";
import { callRoute } from "./support/routes";
import { openShop, startServer, type Client, type QuoteBody, type TestServer } from "./support/server";
import { startStub, type Stub } from "./support/stub";

/** What the screens hand to the server, sent by the code they use. */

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
    ERP_WEBHOOK_URL: erp.url,
    ERP_WEBHOOK_SECRET: "a-secret-for-the-erp-stub",
  });
  const shop = await openShop(server.db);
  ({ api } = shop);
  const passedOn = globalThis.fetch;
  vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) =>
    typeof input === "string" && input.startsWith("/")
      ? callRoute(new Request(`http://localhost${input}`, init))
      : passedOn(input, init),
  );
  await saveKey((await shop.as({ personId: MANAGER.id })).key!);
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await server.close();
  await Promise.all([mail.close(), erp.close()]);
});
beforeEach(() => {
  mail.say(() => ({ body: { id: "4f7a" } }));
  erp.say(() => ({ body: { reference: "SO-88120" } }));
});

const MAIL = { to: ["nell@harlanmech.example"], subject: "", text: "" };
const read = async (id: string) => (await api.get<QuoteBody>(`/quotes/${id}`)).body;

/** Three versions of one quote, the way the desk keeps them. Only the second went out. */
function threeVersions(id: string): [Quote, Quote, Quote] {
  const step = (kind: QuoteEvent["kind"]): QuoteEvent => ({ kind, at: at(nextMinute()), by: "Pat Doyle" });
  const first = draftQuote(id);
  const before = [...first.events, step("revised")];
  const second = draftQuote(id, { revision: 2, line: { qty: 20 }, events: [...before, step("sent")] });
  const third = draftQuote(id, { revision: 3, line: { qty: 30 }, events: [...second.events, step("revised")] });
  useDesk.setState({ quotes: [third], earlier: { [id]: [first, second] } });
  return [first, second, third];
}

describe("a quote over as many lines as one order takes", () => {
  it("can be emailed and handed to the ERP", async () => {
    const quote = draftQuote("Q-6100");
    const [line] = quote.lines;
    quote.lines = Array.from({ length: MOST_LINES }, (_, i) => ({ ...line, position: i + 1 }));
    quote.notQuoted = Array.from({ length: MOST_LINES }, (_, i) => ({ text: `${i + 1} left-handed couplings`, reason: "Not in our catalog, sourcing" }));
    await sendQuote(addUp(quote), MAIL);
    await releaseToErp(quote, () => {});
    expect((await read("Q-6100")).revisions).toEqual([
      expect.objectContaining({ lines: MOST_LINES, total: quote.totals.total, sentAt: expect.any(String) }),
    ]);
  }, 60_000);
});

describe("a quote that was revised in the browser", () => {
  it("brings the versions before it along, the first time it is handed in", async () => {
    const [first, second, third] = threeVersions("Q-6101");
    await sendQuote(third, MAIL);
    const { revisions, inHand } = await read("Q-6101");
    expect(revisions.map(({ revision, total }) => [revision, total])).toEqual([
      [1, first.totals.total],
      [2, second.totals.total],
      [3, third.totals.total],
    ]);
    expect(revisions[1].sentAt).toBe(second.events.at(-1)!.at);
    expect(inHand).toBe(3);
  });

  it("only brings what is not there yet", async () => {
    const [first, , third] = threeVersions("Q-6102");
    expect((await api.for(MANAGER.id).post("/quotes", first)).status).toBe(201);
    await releaseToErp(third, () => {});
    expect((await read("Q-6102")).revisions.map(({ revision }) => revision)).toEqual([1, 2, 3]);
  });

  it("goes on file by itself when an earlier one is refused", async () => {
    const [first, second, third] = threeVersions("Q-6103");
    const broken = { ...first, totals: { ...first.totals, total: first.totals.total + 5 } };
    useDesk.setState({ earlier: { "Q-6103": [broken, second] } });
    await sendQuote(third, MAIL);
    expect((await read("Q-6103")).revisions.map(({ revision }) => revision)).toEqual([2, 3]);
  });

  it("is not put on file for the news that it was lost", async () => {
    const [, , third] = threeVersions("Q-6104");
    expect(await reportLost(third)).toBeNull();
    expect((await api.get("/quotes/Q-6104")).status).toBe(404);
  });
});
