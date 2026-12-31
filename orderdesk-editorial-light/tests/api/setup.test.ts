import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connect, connectTo, disconnect, MIGRATIONS_FOLDER } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { CONNECTIONS, EnvironmentError, halfDone, missingFor, NEEDS, readEnv, SETTING_NAMES } from "@/server/env";
import { logOutput } from "@/server/log";
import { startServer as startUp } from "@/server/start";
import {
  clientWith,
  expectProblem,
  nobody,
  openShop,
  setEnv,
  startServer,
  type Client,
  type QuoteBody,
  type TestServer,
} from "./support/server";

const problemsOf = (source: Record<string, string>): string[] => {
  try {
    readEnv(source);
    return [];
  } catch (error) {
    if (error instanceof EnvironmentError) return error.problems;
    throw error;
  }
};

describe("the settings", () => {
  it("are all optional, and blank counts as not set", () => {
    const none = readEnv({});
    expect(none).toMatchObject({ DATABASE_POOL_MAX: 5, API_RATE_LIMIT_PER_MINUTE: 300, ORDERDESK_TIMEZONE: "America/Chicago" });
    expect(readEnv(Object.fromEntries(SETTING_NAMES.map((name) => [name, "  "])))).toEqual(none);
  });

  it.each([
    ["DATABASE_URL", "mysql://localhost/db", /Postgres address/],
    ["DATABASE_POOL_MAX", "many", /whole number/],
    ["DATABASE_POOL_MAX", "0", /between 1 and 200/],
    ["RESEND_API_KEY", "hunter2", /re_/],
    ["QUOTE_FROM_EMAIL", "quotes", /email address/],
    ["RESEND_WEBHOOK_SECRET", "hunter2", /whsec_/],
    ["ERP_WEBHOOK_URL", "erp.example/quotes", /https:\/\//],
    ["ERP_WEBHOOK_URL", "http://erp.example/quotes", /https/],
    ["ERP_WEBHOOK_SECRET", "hunter2", /at least 16 characters/],
    ["CRON_SECRET", "hunter2", /openssl rand/],
    ["ORDERDESK_TIMEZONE", "Central", /America\/Chicago/],
    ["API_RATE_LIMIT_PER_MINUTE", "1", /between 10 and 100/],
  ])("%s cannot be %s, and says why", (name, value, why) => {
    const [problem, ...more] = problemsOf({ [name]: value });
    expect(more).toEqual([]);
    expect(problem.startsWith(name)).toBe(true);
    expect(problem).toMatch(why);
    expect(problem).not.toContain("hunter2");
  });

  it("reports everything that is wrong at once", () => {
    expect(problemsOf({ DATABASE_URL: "x", CRON_SECRET: "x", ORDERDESK_TIMEZONE: "x" })).toHaveLength(3);
  });

  it("take plain http only for this machine", () => {
    expect(problemsOf({ ERP_WEBHOOK_URL: "http://localhost:8080/quotes" })).toEqual([]);
    expect(problemsOf({ ERP_WEBHOOK_URL: "http://localhost.evil.example/quotes" })).toHaveLength(1);
  });

  it("are the ones .env.example explains, no more and no fewer", async () => {
    const text = await readFile(".env.example", "utf8");
    const named = [...text.matchAll(/^([A-Z][A-Z0-9_]+)=(.*)$/gm)];
    // The screens read this one, in the browser. The server never looks at it.
    const screens = ["NEXT_PUBLIC_APP_URL"];
    expect(named.map(([, name]) => name).sort()).toEqual([...SETTING_NAMES, ...screens].sort());
    // Copied as it is, it changes nothing.
    expect(readEnv(Object.fromEntries(named.map(([, name, value]) => [name, value])))).toEqual(readEnv({}));
    for (const [line] of named) {
      const before = text.slice(0, text.indexOf(`\n${line}`)).split("\n").at(-1);
      expect(before, `${line} follows an explanation`).toMatch(/^# |^[A-Z_]+=/);
    }
    expect(text).not.toMatch(/\u2014/);
  });

  it("say what each connection still needs", () => {
    const bare = readEnv({});
    for (const id of CONNECTIONS) expect(missingFor(id, bare)).toEqual(NEEDS[id]);
    const erp = readEnv({ ERP_WEBHOOK_URL: "https://erp.example/in" });
    expect(missingFor("erp", erp)).toEqual(["ERP_WEBHOOK_SECRET"]);
    expect(halfDone(erp)).toEqual([{ id: "erp", missing: ["ERP_WEBHOOK_SECRET"] }]);
    expect(halfDone(bare)).toEqual([]);
  });

  it("switch nothing on for a live site without a database, because anybody could open a sandbox", () => {
    const settings = { ERP_WEBHOOK_URL: "https://erp.example/in", ERP_WEBHOOK_SECRET: "0123456789abcdef" };
    expect(missingFor("erp", readEnv(settings))).toEqual([]);
    expect(missingFor("erp", readEnv({ ...settings, NODE_ENV: "production" }))).toEqual(["DATABASE_URL"]);
    const complete = { ...settings, NODE_ENV: "production", DATABASE_URL: "postgres://u:p@db.example/desk" };
    expect(missingFor("erp", readEnv(complete))).toEqual([]);
  });
});

describe("starting the server", () => {
  const logged: { event: string; [field: string]: unknown }[] = [];
  const zone = process.env.TZ;
  beforeEach(() => {
    logged.length = 0;
    vi.spyOn(logOutput, "write").mockImplementation((_, line) => void logged.push(JSON.parse(line)));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    setEnv(Object.fromEntries(SETTING_NAMES.map((name) => [name, undefined])));
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  it("puts dates in the time zone of the business, wherever the machine is", () => {
    const sevenInTheEvening = new Date("2026-06-02T00:00:00Z");
    setEnv({});
    startUp();
    expect(sevenInTheEvening.toLocaleString("en-US", { timeStyle: "short", dateStyle: "short" })).toMatch(/6\/1\/26, 7:00\sPM/);
    setEnv({ ORDERDESK_TIMEZONE: "Pacific/Honolulu" });
    startUp();
    expect(sevenInTheEvening.getHours()).toBe(14);
  });

  it("reports a wrong setting by name, never with a secret in it, and stays up", () => {
    setEnv({ CRON_SECRET: "hunter2", DATABASE_URL: "mysql://user:hunter2@db.example" });
    startUp();
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ level: "error", event: "settings.wrong" });
    expect(logged[0].problems).toHaveLength(2);
    expect(JSON.stringify(logged)).not.toContain("hunter2");
  });

  it("mentions a connection that was not finished, and a live site without a database", () => {
    setEnv({ ERP_WEBHOOK_URL: "https://erp.example/in" });
    vi.stubEnv("NODE_ENV", "production");
    startUp();
    expect(logged.map(({ event }) => event)).toEqual(["database.sandbox", "connection.unfinished"]);
    expect(logged[1]).toMatchObject({ connection: "erp", missing: ["DATABASE_URL", "ERP_WEBHOOK_SECRET"] });
  });
});

describe("the migrations", () => {
  it("create exactly what the schema describes", async () => {
    const journal = JSON.parse(readFileSync(path.join(MIGRATIONS_FOLDER, "meta/_journal.json"), "utf8")) as {
      entries: { idx: number }[];
    };
    const last = String(journal.entries.at(-1)!.idx).padStart(4, "0");
    const recorded = JSON.parse(readFileSync(path.join(MIGRATIONS_FOLDER, `meta/${last}_snapshot.json`), "utf8"));
    const missing = await generateMigration(recorded, generateDrizzleJson({ ...schema }));
    expect(missing, "run npm run db:generate").toEqual([]);
  });

  it("put what the records say about a failed delivery into the words we use now", async () => {
    const statements = (file: string) => readFileSync(path.join(MIGRATIONS_FOLDER, file), "utf8").split("--> statement-breakpoint");
    const files = readdirSync(MIGRATIONS_FOLDER).filter((name) => name.endsWith(".sql")).sort();
    const at = files.findIndex((name) => name.startsWith("0004"));
    const old = await PGlite.create();
    const run = async (names: string[]) => {
      for (const statement of names.flatMap(statements)) await old.exec(statement);
    };
    await run(files.slice(0, at));
    // Only the deliveries matter here, so nothing asks for the quotes they belong to.
    await old.exec("set session_replication_role = replica");
    const rows: [quoteId: string, attempts: number, unsettled: boolean, status: number | null, said: string | null][] = [
      ["Q-1", 8, false, 500, "The ERP answered 500."],
      ["Q-2", 1, true, null, "The ERP broke off without an answer."],
      ["Q-3", 1, false, 503, "Not sent, because revision 2 replaced it."],
      ["Q-4", 1, false, 422, "The ERP answered 422."],
      ["Q-5", 1, false, 429, "Not sent, because the quote was marked as lost."],
      ["Q-6", 2, true, null, null],
      ["Q-7", 0, false, null, "Not sent, because revision 2 replaced it."],
    ];
    for (const [quoteId, attempts, unsettled, status, said] of rows) {
      await old.query(
        `insert into erp_deliveries (organization_id, id, quote_id, revision, status, body, released_by, attempts, unsettled, last_status, last_error)
         values ('org', $1, $1, 1, 'failed', '{}', 'Ana', $2, $3, $4, $5)`,
        [quoteId, attempts, unsettled, status, said],
      );
    }
    await run([files[at]]);
    const after = await old.query<{ last_error: string }>("select last_error from erp_deliveries order by quote_id");
    await old.close();
    const look = (quoteId: string) => `We do not know whether it has it. Look for order ${quoteId} there.`;
    expect(after.rows.map((row) => row.last_error)).toEqual([
      `Sent 8 times, and the last time the ERP answered 500. ${look("Q-1")}`,
      `Sent once, and the ERP broke off without an answer. ${look("Q-2")}`,
      `Sent once, and the last answer we have from the ERP is 503. ${look("Q-3")}`,
      "The ERP answered 422.",
      "Not tried again, because the quote was marked as lost.",
      `Sent twice, and we have no answer from the ERP on record. ${look("Q-6")}`,
      "Not sent, because revision 2 replaced it.",
    ]);
  });
});

describe("the letterhead", () => {
  let server: TestServer;
  let api: Client;
  let reader: Client;
  beforeAll(async () => {
    server = await startServer();
    const shop = await openShop(server.db);
    api = shop.api;
    reader = await shop.as({ scopes: ["read"] });
  });
  afterAll(() => server.close());

  const LOGO = `data:image/png;base64,${"iVBORw0KGgo".padEnd(40, "A")}=`;

  it("changes one field at a time and shows on quotes", async () => {
    const before = await reader.get<{ brand: { phone: string; email: string } }>("/organization");
    expect(before.status).toBe(200);
    const after = await api.patch<{ name: string; brand: object }>("/organization", {
      brand: { name: "Kettle Creek Electric Supply", accent: "#1f4e79", logo: null },
    });
    expect(after.body).toEqual({
      ...before.body,
      name: "Kettle Creek Electric Supply",
      brand: { ...before.body.brand, name: "Kettle Creek Electric Supply", accent: "#1f4e79", logo: null },
    });
    const quote = await api.post<{ id: string }>("/documents", { text: "2 QO120" });
    const approved = await api.post<QuoteBody>(`/orders/${quote.body.id}/approve`);
    const page = await api.get<Uint8Array>(`/quotes/${approved.body.quote.id}/html`);
    expect(new TextDecoder().decode(page.body)).toContain("Kettle Creek Electric Supply");
    const { body: log } = await api.get<{ data: { action: string; detail: object }[] }>("/audit-log");
    expect(log.data.find(({ action }) => action === "organization.changed")?.detail).toEqual({ fields: ["name", "accent"] });
  });

  it("takes a small picture as a logo, and never an address to fetch", async () => {
    expect((await api.patch<{ brand: { logo: string } }>("/organization", { brand: { logo: LOGO } })).body.brand.logo).toBe(LOGO);
    for (const logo of ["https://example.com/logo.png", "data:image/svg+xml;base64,AAAA", "data:image/png;base64,\"><b>"]) {
      expectProblem(await api.patch("/organization", { brand: { logo } }), 422, "validation-failed");
    }
  });

  it("is for people with an admin key to change", async () => {
    expectProblem(await reader.patch("/organization", { brand: { phone: "" } }), 403, "scope-missing");
  });
});

describe("a server whose database is away", () => {
  afterEach(() => disconnect());

  it("says so with a 503, in /health and everywhere else, without details", async () => {
    vi.spyOn(logOutput, "write").mockImplementation(() => {});
    setEnv({ DATABASE_URL: "postgres://nobody:hunter2@127.0.0.1:9/none" });
    await disconnect();
    for (const answer of [await nobody.get("/health"), await clientWith("od_live_x").get("/quotes")]) {
      expectProblem(answer, 503, "database-unavailable");
      expect(JSON.stringify(answer.body)).not.toMatch(/hunter2|127\.0\.0\.1|ECONN|stack/);
    }
    setEnv({ DATABASE_URL: undefined });
    vi.restoreAllMocks();
  });
});

describe("the real sandbox", () => {
  let folder: string;
  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "orderdesk-sandbox-"));
  });
  afterAll(async () => {
    await disconnect();
    setEnv({ ORDERDESK_SANDBOX_DIR: undefined });
    await rm(folder, { recursive: true, force: true });
  });

  it("starts by itself, gives out a key, and keeps its data in a folder when it is given one", async () => {
    await disconnect();
    setEnv({ ORDERDESK_SANDBOX_DIR: path.join(folder, "db") });
    expect((await connect()).sandbox).toBe(true);
    const opened = await nobody.post<{ key: string }>("/sandbox/key");
    expect(opened.status).toBe(201);
    const api = clientWith(opened.body.key);
    const filed = await api.post<{ id: string }>("/documents", { text: "12 QO120" });
    expect(filed.status).toBe(201);

    await disconnect();
    const again = await api.get<{ lines: unknown[] }>(`/orders/${filed.body.id}`);
    expect(again.status).toBe(200);
    expect(again.body.lines).toHaveLength(1);
  });

  it("is what connectTo replaces in the other tests", async () => {
    const real = await connect();
    connectTo(real);
    expect(await connect()).toBe(real);
  });
});
