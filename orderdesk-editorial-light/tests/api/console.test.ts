import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fileSize, type Answer } from "@/components/connections/answer";
import { referenceFrom, type ApiCall } from "@/components/connections/calls";
import { changeDraft, resetDraft, send, showCall, useConsole, walk, WALK, walkTime } from "@/components/connections/console-state";
import { canTry, findCalls } from "@/components/connections/find-calls";
import { addressOf, asCurl, UNTOUCHED, valueOf, type Outgoing } from "@/components/connections/request";
import { SNIPPETS, SPECIMEN } from "@/components/connections/snippets";
import { isSet, standingOf } from "@/components/connections/standing";
import { checkServer, forgetKey, saveKey, useServerLink } from "@/lib/api-client";
import { OPERATIONS } from "@/server/api/operations";
import { openApiDocument } from "@/server/api/openapi";
import type { ServerStatus } from "@/server/api/schemas";
import { disconnect } from "@/server/db/client";
import { NEEDS, SETTING_NAMES } from "@/server/env";
import { PROBLEMS } from "@/server/http/problem";
import { signature } from "@/server/outbound/erp";
import { callRoute } from "./support/routes";
import { setEnv } from "./support/server";

/** The Connections page, without its pixels: what it says about the API, and the calls it makes. */

const run = promisify(execFile);
const { calls, groups } = referenceFrom(openApiDocument());
const callOf = (id: string): ApiCall => calls.find((call) => call.id === id)!;

describe("the calls on the page", () => {
  it("are all there, in a group, with words for each and known errors", () => {
    expect(calls.map(({ id }) => id).sort()).toEqual(OPERATIONS.map(({ id }) => id).sort());
    for (const call of calls) {
      expect(groups.map(({ name }) => name), call.id).toContain(call.group);
      expect(call.summary, call.id).toBeTruthy();
      expect(call.answers.length, call.id).toBeGreaterThan(0);
      for (const code of call.problems) expect(PROBLEMS, call.id).toHaveProperty(code);
      for (const body of call.bodies) expect(body.example || body.type, call.id).toBeTruthy();
    }
  });

  it("say what a key needs, what can be repeated, and what is a file", () => {
    expect(callOf("getHealth").access).toBe("open");
    expect(callOf("getStatus").access).toBe("optional");
    expect(callOf("getOrder").access).toBe("read");
    expect(callOf("approveOrder")).toMatchObject({ access: "write", repeatable: true, speaksFor: true, file: false });
    expect(callOf("listKeys").access).toBe("admin");
    expect(callOf("receiveEmail").access).toBe("signed");
    expect(callOf("getQuotePdf").file).toBe(true);
    expect(calls.filter((call) => !canTry(call)).map(({ access }) => access)).toEqual(["scheduler", "scheduler", "signed"]);
  });

  it("list their fields one level deep, with types a person can read", () => {
    const fields = callOf("createDocument").bodies[0].fields;
    expect(fields.find(({ name }) => name === "text")).toMatchObject({ type: "text", required: true });
    expect(fields.map(({ name }) => name)).toContain("from.email");
    expect(callOf("getErpFile").params.find(({ name }) => name === "layout")).toMatchObject({
      in: "query",
      fallback: "generic",
      options: expect.arrayContaining(["prophet-21", "eclipse", "sxe", "netsuite"]),
    });
  });

  it("stand together by group, in the order an order takes", () => {
    const order = calls.map(({ group }) => group).filter((group, i, all) => group !== all[i - 1]);
    expect(order).toEqual(["Requests", "Orders", "Quotes", "Catalog", "Setup"]);
    expect(order).toEqual(groups.map(({ name }) => name));
  });

  it("are found by words in any order", () => {
    expect(findCalls(calls, "quote pdf").map(({ id }) => id)).toEqual(["getQuotePdf"]);
    expect(findCalls(calls, "PDF  quote").map(({ id }) => id)).toEqual(["getQuotePdf"]);
    expect(findCalls(calls, "delete keys").map(({ id }) => id)).toEqual(["revokeKey"]);
    expect(findCalls(calls, "")).toHaveLength(calls.length);
    expect(findCalls(calls, "refrigerator")).toEqual([]);
  });

  it("are found by a sentence, in spite of its small words", () => {
    const ids = (query: string) => findCalls(calls, query).map(({ id }) => id);
    expect(ids("list the quotes")).toEqual(ids("list quotes"));
    expect(ids("list the quotes")).toContain("listQuotes");
    // The other one takes an approved order back.
    expect(ids("how do I approve an order")).toEqual(["approveOrder", "reviseOrder"]);
  });

  it("start with an empty field where an example could only lead to an error", () => {
    const pdf = callOf("getQuotePdf");
    const [quoteId] = pdf.params;
    expect(quoteId.example).toBeTruthy();
    expect(valueOf(pdf, quoteId, UNTOUCHED, {})).toBe("");
    expect(addressOf(pdf, UNTOUCHED, {})).toBe("/api/v1/quotes/{quoteId}/pdf");
    expect(addressOf(pdf, UNTOUCHED, { quoteId: "Q-20001" })).toBe("/api/v1/quotes/Q-20001/pdf");
    // What somebody types counts more than what is known.
    expect(addressOf(pdf, { ...UNTOUCHED, params: { quoteId: "Q-7/a" } }, { quoteId: "Q-20001" })).toBe(
      "/api/v1/quotes/Q-7%2Fa/pdf",
    );
  });
});

/* ------------------------------------------------------------------ */
/* The console against the real handlers                               */
/* ------------------------------------------------------------------ */

const outcomeOf = (id: string) => useConsole.getState().outcomes[id];

function answerOf(id: string): Answer & { words: string | null } {
  const outcome = outcomeOf(id);
  if (outcome?.kind !== "answer") throw new Error(`${id}: ${outcome?.why ?? "not sent"}`);
  return { ...outcome.answer, words: outcome.words };
}

describe("the console, on a server without any settings", () => {
  const passedOn = globalThis.fetch;
  let sent: Request[] = [];

  beforeAll(async () => {
    setEnv(Object.fromEntries(SETTING_NAMES.map((name) => [name, undefined])));
    // The page's own addresses go to the handlers. Anything else is a library loading a part of itself.
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      if (typeof input !== "string" || !input.startsWith("/")) return passedOn(input, init);
      const request = new Request(`http://localhost${input}`, init);
      sent.push(request.clone());
      return callRoute(request);
    });
    await checkServer();
  }, 60_000);
  afterAll(async () => {
    vi.unstubAllGlobals();
    await disconnect();
  });
  beforeEach(() => {
    sent = [];
  });

  it("gets a key by itself and takes one order from the email to the ERP file", async () => {
    expect(useServerLink.getState()).toMatchObject({ key: null, status: { mode: "sandbox", access: null } });
    await walk(calls);

    expect(useServerLink.getState().key).toMatch(/^od_test_/);
    expect(useServerLink.getState().status?.access?.key.scopes).toEqual(["read", "write", "admin"]);
    expect(WALK.map(({ id }) => answerOf(id).status)).toEqual([200, 201, 200, 201, 200, 200]);
    expect(walkTime(useConsole.getState().outcomes)).toBeGreaterThan(0);
    expect(useConsole.getState()).toMatchObject({ walking: false, running: null, steady: true, callId: "getErpFile" });

    expect(answerOf("parse").words).toMatch(/^4 lines for Dorsey Mechanical, \$[\d.]+ in all\. 1 line has a fix ready to accept\. Nothing was kept\.$/);
    expect(answerOf("createDocument").words).toMatch(/^Filed\. 4 lines/);
    expect(answerOf("acceptLine").words).toBe("Sporlan C-163-S takes the place of “4 ek163s driers”. Every line is ready.");
    expect(answerOf("approveOrder").words).toMatch(/^Quote Q-20001 for Dorsey Mechanical comes to \$[\d.]+ and is good until \w+ \d+, \d{4}\.$/);
    const pdf = answerOf("getQuotePdf");
    expect(pdf).toMatchObject({ text: null, json: undefined, file: { name: "Q-20001 Dorsey Mechanical.pdf" } });
    expect(await pdf.file!.blob.slice(0, 5).text()).toBe("%PDF-");
    expect(answerOf("getErpFile").text).toContain("C-1042");
    expect(answerOf("getErpFile").words).toBe("The file is Q-20001 for Epicor Prophet 21.csv.");
  });

  it("gives every call that can be repeated a new Idempotency-Key, and sends the key along", async () => {
    await send(callOf("createDocument"));
    await send(callOf("createDocument"));
    const keys = sent.map(({ headers }) => headers.get("idempotency-key"));
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
    expect(sent.every(({ headers }) => headers.get("authorization")?.startsWith("Bearer od_test_"))).toBe(true);
  });

  /** An order that uses every other call, each just as the page fills it in. */
  const STORY = [
    ["getQuote", "getQuoteHtml", "addQuoteEvent", "listQuotes", "getOrder", "reviseOrder", "storeQuote"],
    ["createDocument", "changeOrderAccount", "decideLine", "askForPrice", "listExceptions", "answerPrice"],
    ["listDocuments", "getDocument"],
    ["createDocument", "closeOrder"],
    ["listItems", "getItem", "saveItems", "removeItem", "listCustomers", "getCustomer", "saveCustomers"],
    ["listMarginRules", "saveMarginRules", "listPeople", "savePeople", "removePerson"],
    ["getOrganization", "changeOrganization", "listChanges", "listKeys", "createKey", "revokeKey"],
    ["getHealth", "getStatus", "getOpenApi", "createSandboxKey"],
  ];
  /** These wait for a service. The sandbox says which settings they need. */
  const WAITING = ["sendQuote", "releaseQuote", "transcribe"];

  it.each(STORY)("answers from the examples as they stand: %s and what follows", async (...ids) => {
    if (ids[0] === "getQuote") await walk(calls);
    for (const id of ids) {
      const call = callOf(id);
      const well = await send(call);
      expect(useConsole.getState().flaws[id], id).toEqual({ params: {}, body: null });
      const { status, json } = answerOf(id);
      expect(call.answers.map((one) => one.status), `${id}: ${JSON.stringify(json)?.slice(0, 400)}`).toContain(status);
      expect(well).toBe(true);
    }
  });

  it("leaves no call out", () => {
    const all = [...WALK.map(({ id }) => id), ...STORY.flat(), ...WAITING];
    expect(new Set(all)).toEqual(new Set(calls.filter(canTry).map(({ id }) => id)));
  });

  it("says what is not connected yet", async () => {
    await walk(calls);
    expect(await send(callOf("sendQuote"))).toBe(false);
    expect(answerOf("sendQuote")).toMatchObject({ status: 501, json: { missing: ["RESEND_API_KEY", "QUOTE_FROM_EMAIL"] } });
    expect(await send(callOf("releaseQuote"))).toBe(false);
    expect(answerOf("releaseQuote")).toMatchObject({ status: 501, json: { code: "not-configured" } });

    const transcribe = callOf("transcribe");
    expect(await send(transcribe)).toBe(false);
    expect(useConsole.getState().flaws.transcribe.body).toBe("Choose a file first.");
    changeDraft("transcribe", { file: new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" }) });
    expect(useConsole.getState().flaws.transcribe.body).toBeNull();
    await send(transcribe);
    expect(answerOf("transcribe").status).toBe(501);
  });

  it("asks for ids it has not seen yet, and knows where they come from", async () => {
    await saveKey(useServerLink.getState().key!);
    useConsole.setState({ known: {}, outcomes: {} });
    expect(await send(callOf("getOrder"))).toBe(false);
    expect(sent.filter(({ url }) => url.includes("/orders/"))).toEqual([]);
    expect(useConsole.getState().flaws.getOrder.params).toEqual({
      orderId: "This is needed. Filing a request fills this in.",
    });
  });

  it("shares what is typed between reading a request and filing it, and finds bad JSON before sending", async () => {
    const type = "application/json";
    changeDraft("parse", { texts: { [type]: '{"text": "12 QO120" ' } });
    expect(await send(callOf("createDocument"))).toBe(false);
    expect(useConsole.getState().flaws.createDocument.body).toMatch(/^This is not valid JSON\. ./);
    expect(sent).toEqual([]);

    changeDraft("createDocument", { texts: { [type]: '{"text": "12 QO120"}' } });
    expect(await send(callOf("parse"))).toBe(true);
    expect(answerOf("parse").words).toMatch(/^1 line for nobody on file, .* Every line is ready\. Nothing was kept\.$/);
    changeDraft("parse", { texts: { [type]: '{"text": "12 QO120\\n5 ZZT-99913-Q"}' } });
    await send(callOf("parse"));
    expect(answerOf("parse").words).toContain(
      "1 line matches nothing in the catalog and will be listed as not quoted. The rest is ready.",
    );
    // With nothing to accept, the six go well all the same.
    await walk(calls);
    expect(WALK.map(({ id }) => answerOf(id).status)).toEqual([200, 201, 200, 201, 200, 200]);
    resetDraft("parse");
  });

  it("stops at the first of the six that does not go well, with the reason", async () => {
    changeDraft("parse", { texts: { "application/json": '{"text": "5 ZZT-99913-Q"}' } });
    await walk(calls);
    expect(answerOf("createDocument").words).toMatch(/Nothing in it can be quoted\.$/);
    const { callId, outcomes, walking } = useConsole.getState();
    expect(callId).toBe("acceptLine");
    expect(answerOf("acceptLine")).toMatchObject({
      status: 422,
      words: null,
      json: { detail: "This line has no item, so there is nothing to accept." },
    });
    expect(outcomes.approveOrder).toBeUndefined();
    expect(walkTime(outcomes)).toBeNull();
    expect(walking).toBe(false);
    resetDraft("parse");
  });

  it("replaces a sandbox key that ran out, and forgets the ids of the old copy", async () => {
    await walk(calls);
    expect(useConsole.getState().known.orderId).toBeTruthy();
    await saveKey("od_test_0000000000000000000000000000");
    expect(useConsole.getState()).toMatchObject({ known: {}, outcomes: {} });
    // The server is still known, and so is what is wrong with the key.
    expect(useServerLink.getState()).toMatchObject({ status: { mode: "sandbox", access: null }, problem: { status: 401 } });
    expect(await send(callOf("listQuotes"))).toBe(true);
    expect(useServerLink.getState().problem).toBeNull();
  });

  it("says so when nothing comes back", async () => {
    const good = globalThis.fetch;
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect(await send(callOf("getHealth"))).toBe(false);
    expect(outcomeOf("getHealth")).toEqual({
      kind: "nothing",
      why: "The server did not answer. Check that it is running, then send the call again.",
    });
    vi.stubGlobal("fetch", good);
    showCall("parse");
    expect(useConsole.getState().steady).toBe(false);
    await forgetKey();
    expect(useServerLink.getState().key).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Text that leaves the page                                           */
/* ------------------------------------------------------------------ */

describe("a call copied as cURL", () => {
  /** What curl would be given, by a shell that really reads the command. */
  async function argumentsOf(command: string): Promise<string[]> {
    const script = `curl() { printf '%s\\0' "$@"; }\n${command}\n`;
    const { stdout } = await run("bash", ["-c", script], { env: { ...process.env, ORDERDESK_KEY: "od_test_abc" } });
    return stdout.split("\0").slice(0, -1);
  }
  const outgoing: Outgoing = { method: "GET", path: "/api/v1/quotes", headers: {}, text: null, file: null };
  const options = { origin: "http://localhost:3100", withKey: true, savesFile: false };

  it("reads the key from the shell and keeps it out of the text", async () => {
    const command = asCurl(outgoing, options);
    expect(command).toBe(`curl 'http://localhost:3100/api/v1/quotes' \\\n  -H "Authorization: Bearer $ORDERDESK_KEY"`);
    expect(await argumentsOf(command)).toEqual([
      "http://localhost:3100/api/v1/quotes",
      "-H",
      "Authorization: Bearer od_test_abc",
    ]);
  });

  it("survives everything contractors write", async () => {
    const text = JSON.stringify({ text: `3/4" EMT, 10' sticks\nit's $HOME \\ \`date\` !! 50% "asap"` }, null, 2);
    const command = asCurl(
      { ...outgoing, method: "POST", path: "/api/v1/parse", headers: { "Content-Type": "application/json" }, text },
      options,
    );
    expect(await argumentsOf(command)).toEqual([
      "http://localhost:3100/api/v1/parse",
      "-H",
      "Authorization: Bearer od_test_abc",
      "-H",
      "Content-Type: application/json",
      "--data-raw",
      text,
    ]);
  });

  it("names the method only when curl would guess another, and saves files under their own name", async () => {
    const patch = asCurl({ ...outgoing, method: "PATCH", text: "{}" }, options);
    expect((await argumentsOf(patch)).slice(0, 2)).toEqual(["-X", "PATCH"]);
    const approve = asCurl({ ...outgoing, method: "POST" }, options);
    expect((await argumentsOf(approve)).slice(0, 2)).toEqual(["-X", "POST"]);
    const pdf = asCurl(outgoing, { ...options, withKey: false, savesFile: true });
    expect(await argumentsOf(pdf)).toEqual(["http://localhost:3100/api/v1/quotes", "--remote-name", "--remote-header-name"]);
    const file = new File(["x"], `Mike's "list".pdf`);
    const upload = asCurl({ ...outgoing, method: "POST", file }, { ...options, withKey: false });
    expect((await argumentsOf(upload)).slice(-2)).toEqual(["--form", `file=@"Mike's \\"list\\".pdf"`]);
  });
});

describe("the programs that check a signature", () => {
  let folder: string;
  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "orderdesk-snippets-"));
  });
  afterAll(() => rm(folder, { recursive: true, force: true }));

  const RUNNERS = {
    node: {
      file: "check.mjs",
      command: "node",
      whole: (code: string) =>
        `${code}\nconst cases = JSON.parse(process.argv[2]);\nconsole.log(JSON.stringify(cases.map((c) => isFromOrderDesk(...c))));`,
    },
    python: {
      file: "check.py",
      command: "python3",
      whole: (code: string) =>
        `${code}\nimport json, sys\nprint(json.dumps([is_from_orderdesk(h, b.encode(), s) for h, b, s in json.loads(sys.argv[1])]))`,
    },
    php: {
      file: "check.php",
      command: "php",
      whole: (code: string) =>
        `<?php\n${code}\necho json_encode(array_map(fn($c) => is_from_orderdesk(...$c), json_decode($argv[1])));`,
    },
  };

  it.each(SNIPPETS)("work in $label", async ({ id, code }) => {
    const { file, command, whole } = RUNNERS[id];
    const there = await run(command, ["--version"]).catch(() => null);
    if (!there) return;
    const { secret } = SPECIMEN;
    const body = JSON.stringify({ event: "quote.released", quote: { customer: 'Halloran & Pike, 3/4" – Größe' } });
    const now = Math.floor(Date.now() / 1000);
    const header = signature(secret, now, body);
    const cases = [
      [header, body, secret],
      [header, `${body} `, secret],
      [header, body, `${secret}!`],
      [signature(secret, now - 400, body), body, secret],
      [signature(secret, now - 200, body), body, secret],
      [header.replace(/t=\d+/, `t=${now - 1}`), body, secret],
      [`t=${now},v1=`, body, secret],
      ["", body, secret],
      // A later version may add another signature after this one.
      [`${header},v2=abc`, body, secret],
    ];
    const at = path.join(folder, file);
    await writeFile(at, whole(code));
    const { stdout } = await run(command, [at, JSON.stringify(cases)]);
    expect(JSON.parse(stdout)).toEqual([true, false, false, false, true, false, false, false, true]);
  });
});

/* ------------------------------------------------------------------ */
/* Where each connection stands                                        */
/* ------------------------------------------------------------------ */

describe("the list of connections", () => {
  const status = (missing: Partial<Record<keyof typeof NEEDS, string[]>>): ServerStatus => ({
    mode: "sandbox",
    time: "2026-12-25T10:00:00.000Z",
    connections: (Object.keys(NEEDS) as (keyof typeof NEEDS)[]).map((id) => {
      const still = (missing[id] ?? []) as (typeof NEEDS)[typeof id][number][];
      return { id, ready: still.length === 0, missing: still };
    }),
    access: null,
  });

  it("tells begun from not started by the settings that only one of them has", () => {
    const nothing = status(NEEDS as unknown as Record<keyof typeof NEEDS, string[]>);
    expect(standingOf("inbound-email", nothing, NEEDS)).toEqual({
      kind: "off",
      missing: ["RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"],
    });
    // The key for sending is there. Nobody said anything about receiving.
    const sending = status({ "inbound-email": ["RESEND_WEBHOOK_SECRET"] });
    expect(standingOf("outbound-email", sending, NEEDS)).toEqual({ kind: "ready" });
    expect(standingOf("inbound-email", sending, NEEDS).kind).toBe("off");
    const half = status({ erp: ["ERP_WEBHOOK_SECRET"] });
    expect(standingOf("erp", half, NEEDS)).toEqual({ kind: "begun", missing: ["ERP_WEBHOOK_SECRET"] });
  });

  it("does not claim to know what the server has not said", () => {
    expect(standingOf("erp", null, NEEDS)).toEqual({ kind: "unknown" });
    expect(standingOf("erp", { ...status({}), connections: null }, NEEDS)).toEqual({ kind: "locked" });
    expect(isSet("CRON_SECRET", null, NEEDS)).toBeNull();
    expect(isSet("CRON_SECRET", status({ scheduler: ["CRON_SECRET"] }), NEEDS)).toBe(false);
    expect(isSet("RESEND_API_KEY", status({ "inbound-email": ["RESEND_WEBHOOK_SECRET"] }), NEEDS)).toBe(true);
  });

  it("writes sizes the way people read them", () => {
    expect([1, 812, 1000, 16_400, 1_240_000].map(fileSize)).toEqual(["1 byte", "812 bytes", "1 KB", "16 KB", "1.2 MB"]);
  });
});
