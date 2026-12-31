import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { disconnect } from "@/server/db/client";
import { migrateDatabase } from "@/server/db/migrate";
import { clientWith, setEnv, type OrderBody, type PageBody } from "./support/server";

/**
 * The commands in scripts/, run the way npm runs them. The first part needs no
 * database. The second needs a real one, because the sandbox cannot be reached
 * from outside the server: set TEST_DATABASE_URL.
 */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const { TEST_DATABASE_URL } = process.env;
const execute = promisify(execFile);

interface Outcome {
  code: number;
  /** What it made. */
  out: string;
  /** What it said. */
  said: string;
}

async function run(script: string, args: string[] = [], url = ""): Promise<Outcome> {
  const command = [path.resolve("node_modules/tsx/dist/cli.mjs"), `scripts/${script}.ts`, ...args];
  const options = { env: { ...process.env, DATABASE_URL: url, TZ: undefined } as unknown as NodeJS.ProcessEnv };
  try {
    const { stdout, stderr } = await execute(process.execPath, command, options);
    return { code: 0, out: stdout.trim(), said: stderr.trim() };
  } catch (error) {
    const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
    return { code, out: stdout.trim(), said: stderr.trim() };
  }
}

describe("without a database", () => {
  it("each command says what is missing instead of failing with a stack trace", async () => {
    const outcomes = await Promise.all([run("db-migrate"), run("db-seed"), run("api-key", ["--list"])]);
    for (const { code, out, said } of outcomes) {
      expect(code).toBe(1);
      expect(out).toBe("");
      expect(said).toMatch(/^Set DATABASE_URL first/);
      expect(said).not.toMatch(/\n\s+at /);
    }
  });

  it("explain themselves, and point there after a wrong option", async () => {
    const [seed, key, wrong] = await Promise.all([
      run("db-seed", ["--help"]),
      run("api-key"),
      run("api-key", ["--nmae", "ERP"]),
    ]);
    expect(seed).toMatchObject({ code: 0, said: expect.stringContaining("--empty") });
    expect(key).toMatchObject({ code: 0, said: expect.stringContaining("--scopes") });
    expect(wrong).toMatchObject({ code: 1, said: expect.stringMatching(/--nmae[^]*--help/) });
  });

  it("say so when the database does not answer or a setting is wrong", async () => {
    const [away, wrong] = await Promise.all([
      run("db-migrate", [], "postgres://desk:hunter2@127.0.0.1:9/none"),
      run("db-migrate", [], "mysql://desk:hunter2@127.0.0.1/none"),
    ]);
    expect(away).toMatchObject({ code: 1, said: expect.stringMatching(/does not answer/) });
    expect(wrong).toMatchObject({ code: 1, said: expect.stringMatching(/DATABASE_URL is not a Postgres address/) });
    expect(away.said + wrong.said).not.toContain("hunter2");
  });
});

describe.skipIf(!TEST_DATABASE_URL)("on a new Postgres database", () => {
  const name = `orderdesk_scripts_${randomUUID().slice(0, 8)}`;
  let url: string;
  let admin: ReturnType<typeof postgres>;

  beforeAll(async () => {
    admin = postgres(TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
    await admin`create database ${admin(name)}`;
    const address = new URL(TEST_DATABASE_URL!);
    address.pathname = `/${name}`;
    url = address.href;
  });
  afterAll(async () => {
    await disconnect();
    setEnv({ DATABASE_URL: undefined });
    await admin`drop database if exists ${admin(name)} with (force)`;
    await admin.end();
  });

  it("they take it from empty to answering calls", async () => {
    const early = await run("db-seed", [], url);
    expect(early).toMatchObject({ code: 1, said: expect.stringContaining("npm run db:migrate") });

    // Two at once, as when two servers are deployed at the same moment.
    const both = await Promise.all([run("db-migrate", [], url), run("db-migrate", [], url)]);
    expect(both.map(({ code }) => code)).toEqual([0, 0]);
    expect(both.map(({ said }) => /^Applied/.test(said)).sort()).toEqual([false, true]);
    expect((await run("db-migrate", [], url)).said).toMatch(/^Nothing to do/);

    const nobody = await run("api-key", ["--name", "Trial"], url);
    expect(nobody).toMatchObject({ code: 1, said: expect.stringContaining("no organization yet") });

    const demo = await run("db-seed", [], url);
    expect(demo.code, demo.said).toBe(0);
    expect(demo.out).toMatch(/^org_[0-9a-z]{20}$/);
    expect(await run("db-seed", [], url)).toMatchObject({ code: 1, said: expect.stringContaining(demo.out) });

    const key = await run("api-key", ["--name", "Trial", "--scopes", "read,write,admin", "--person", "dale", "--days", "30"], url);
    expect(key.code, key.said).toBe(0);
    expect(key.out).toMatch(/^od_live_[0-9A-Za-z]{43}$/);
    expect(key.said).not.toContain(key.out);

    setEnv({ DATABASE_URL: url });
    const api = clientWith(key.out);
    const reading = await api.post<OrderBody>("/parse", { text: "12 QO120" });
    expect(reading.status).toBe(200);
    expect(reading.body.lines[0].sku?.id).toBe("SQD-QO120");
    const log = await api.get<PageBody<{ action: string; by: string }>>("/audit-log");
    expect(log.body.data.map(({ action, by }) => `${by}: ${action}`)).toEqual([
      "Command line: key.created",
      "Command line: organization.created",
    ]);
  });

  it("do not queue up behind a long query, which would hold up everyone after them", async () => {
    const busy = postgres(url, { max: 1, onnotice: () => {} });
    try {
      await busy.begin(async (sql) => {
        await sql`lock table drizzle.__drizzle_migrations in access exclusive mode`;
        const code = (error: Error) => (error as { code?: string; cause?: { code?: string } }).code ?? (error.cause as { code?: string })?.code;
        const refused = await migrateDatabase(url, { lockTimeout: "200ms" }).catch((error: Error) => error);
        expect(code(refused as Error)).toBe("55P03");
        const told = await run("db-migrate", [], url);
        expect(told).toMatchObject({ code: 1, said: expect.stringMatching(/in use[^]*Nothing was changed/) });
        expect(told.said).not.toMatch(/\n\s+at /);
      });
    } finally {
      await busy.end();
    }
    expect((await run("db-migrate", [], url)).code).toBe(0);
  });

  it("start an organization of your own, with its addresses and a manager", async () => {
    const args = ["--empty", "Blackhawk Supply", "--phone", "815-555-0199", "--address", "14 Mill Road", "--address", "Freeport, IL 61032"];
    const refused = await run("db-seed", args, url);
    expect(refused).toMatchObject({ code: 1, said: expect.stringContaining("--email") });

    const own = await run(
      "db-seed",
      [...args, "--email", "quotes@blackhawk.example", "--manager", "Dana Cole", "--first-quote", "5001", "--inbound", "RFQ@blackhawk.example"],
      url,
    );
    expect(own.code, own.said).toBe(0);
    expect(own.said).toContain("Q-5001");

    // Two organizations now, so a key has to say for which.
    expect(await run("api-key", ["--name", "Setup"], url)).toMatchObject({ code: 1, said: expect.stringContaining(own.out) });
    const key = await run("api-key", ["--name", "Setup", "--organization", own.out, "--scopes", "read,admin"], url);
    const api = clientWith(key.out);
    const { body } = await api.get<{ brand: object; inboundAddresses: string[] }>("/organization");
    expect(body.brand).toMatchObject({ name: "Blackhawk Supply", address: ["14 Mill Road", "Freeport, IL 61032"], email: "quotes@blackhawk.example" });
    expect(body.inboundAddresses).toEqual(["rfq@blackhawk.example"]);
    expect((await api.get<PageBody<unknown>>("/items")).body.data).toEqual([]);
    expect((await api.get<{ data: object[] }>("/people")).body.data).toMatchObject([{ id: "dana", role: "manager" }]);

    const added = await run("db-seed", ["--organization", own.out, "--inbound", "parts@blackhawk.example"], url);
    expect(added.code, added.said).toBe(0);
    const taken = await run("db-seed", ["--empty", "Copycat", "--email", "a@copycat.example", "--inbound", "rfq@blackhawk.example"], url);
    expect(taken).toMatchObject({ code: 1, said: expect.stringContaining("another organization") });

    const list = await run("api-key", ["--list", "--organization", own.out], url);
    expect(list.out).toMatch(/^key_\S+ {2}od_live_\S{4}\.\.\. {2}read,admin {2}last used \d{4}-\d\d-\d\d {2}Setup$/);
    const id = list.out.split("  ")[0];
    expect((await run("api-key", ["--revoke", id, "--organization", own.out], url)).code).toBe(0);
    expect((await api.get("/people")).status).toBe(401);
    expect((await run("api-key", ["--revoke", "key_none", "--organization", own.out], url)).code).toBe(1);
  });
});
