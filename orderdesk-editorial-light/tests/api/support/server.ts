import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import postgres from "postgres";
import { expect, vi } from "vitest";
import type { z } from "zod";
import type { Brand, Customer, MarginRules, Person, Sku } from "@/lib/types";
import type * as Schemas from "@/server/api/schemas";
import { sha256 } from "@/server/crypto";
import { connect, connectTo, disconnect, inTransaction, MIGRATIONS_FOLDER, type Db } from "@/server/db/client";
import { migrateDatabase } from "@/server/db/migrate";
import { SCOPES, type Scope } from "@/server/domain";
import { forgetEnv, SETTING_NAMES, type SettingName } from "@/server/env";
import type { ProblemCode } from "@/server/http/problem";
import { writeCustomers, writeItems } from "@/server/services/book";
import { createKey } from "@/server/services/keys";
import { addInboundAddress, createOrganization } from "@/server/services/organizations";
import { BRAND, CUSTOMERS, ITEMS, RULES, STAFF } from "./book";
import { expectDocumented } from "./documented";
import { callRoute } from "./routes";

/**
 * A server for one test file: a migrated database and the real route handlers.
 *
 * The database is Postgres inside this process, or a fresh one on the server in
 * TEST_DATABASE_URL when that is set. The tests are the same for both.
 */

vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

const { TEST_DATABASE_URL } = process.env;

type Settings = Partial<Record<SettingName, string>>;

/** Changes the server's settings while it runs. Anything set to undefined is taken away. */
export function setEnv(settings: Partial<Record<SettingName, string | undefined>>): void {
  for (const [name, value] of Object.entries(settings)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  forgetEnv();
}

/**
 * Starting an empty Postgres in this process takes a second or two, and loading
 * the files of one that was migrated before a fraction of that. So the first
 * run leaves a copy behind, under a name that changes with the migrations.
 */
async function migratedPglite(): Promise<PGlite> {
  const read = (file: string) => readFile(file, "utf8");
  const steps = (await readdir(MIGRATIONS_FOLDER)).filter((name) => name.endsWith(".sql")).sort();
  const files = [...steps.map((name) => path.join(MIGRATIONS_FOLDER, name)), "node_modules/@electric-sql/pglite/package.json"];
  const version = sha256((await Promise.all(files.map(read))).join("\n")).slice(0, 16);
  const kept = path.join("node_modules/.cache/orderdesk-tests", `${version}.tar`);
  const copy = await readFile(kept).catch(() => null);
  if (copy) return PGlite.create({ loadDataDir: new Blob([copy]) });

  const fresh = await PGlite.create();
  await migrate(drizzle(fresh), { migrationsFolder: MIGRATIONS_FOLDER });
  const dump = Buffer.from(await (await fresh.dumpDataDir("none")).arrayBuffer());
  await mkdir(path.dirname(kept), { recursive: true });
  // Other test files may be doing the same right now, so it only appears once it is complete.
  await writeFile(`${kept}.${process.pid}`, dump);
  await rename(`${kept}.${process.pid}`, kept);
  return fresh;
}

async function openPglite(): Promise<() => Promise<void>> {
  const client = await migratedPglite();
  connectTo({ db: drizzle(client), sandbox: false, close: () => client.close() });
  return disconnect;
}

async function openPostgres(server: string): Promise<() => Promise<void>> {
  const admin = postgres(server, { max: 1, onnotice: () => {} });
  const name = `orderdesk_test_${randomUUID().replaceAll("-", "")}`;
  await admin.unsafe(`create database ${name} encoding 'UTF8' template template0`);
  const address = new URL(server);
  address.pathname = `/${name}`;
  await migrateDatabase(address.href);
  setEnv({ DATABASE_URL: address.href, DATABASE_POOL_MAX: "10" });
  return async () => {
    await disconnect();
    // Without force: that would also want to stop a vacuum in there, which only a superuser may.
    await admin.unsafe(`drop database ${name}`);
    await admin.end();
  };
}

export interface TestServer {
  db: Db;
  close: () => Promise<void>;
}

export async function startServer(settings: Settings = {}): Promise<TestServer> {
  setEnv(Object.fromEntries(SETTING_NAMES.map((name) => [name, undefined])));
  const close = await (TEST_DATABASE_URL ? openPostgres(TEST_DATABASE_URL) : openPglite());
  setEnv({ API_RATE_LIMIT_PER_MINUTE: "100000", ...settings });
  const { db } = await connect();
  return { db, close };
}

/* ------------------------------------------------------------------ */
/* An organization and its keys                                        */
/* ------------------------------------------------------------------ */

export interface Shop {
  id: string;
  /** Speaks for nobody in particular and may do everything. */
  api: Client;
  /** A client with a key of its own. */
  as: (key: { scopes?: Scope[]; personId?: string; expiresAt?: Date }) => Promise<Client>;
}

export interface NewShop {
  brand?: Partial<Brand>;
  people?: Person[];
  items?: Sku[];
  customers?: Customer[];
  rules?: MarginRules;
  addresses?: string[];
  firstQuoteNumber?: number;
}

export async function openShop(
  db: Db,
  {
    brand,
    people = STAFF,
    items = ITEMS,
    customers = CUSTOMERS,
    rules = RULES,
    addresses = [],
    firstQuoteNumber = 5001,
  }: NewShop = {},
): Promise<Shop> {
  const id = await inTransaction(db, async (tx) => {
    const id = await createOrganization(tx, { brand: { ...BRAND, ...brand }, people, rules, firstQuoteNumber });
    await writeItems(tx, id, items);
    await writeCustomers(tx, id, customers, new Date());
    for (const address of addresses) await addInboundAddress(tx, id, address);
    return id;
  });
  const as: Shop["as"] = async ({ scopes = [...SCOPES], personId, expiresAt }) => {
    const { token } = await createKey(
      db,
      id,
      { name: "Test key", scopes, personId, expiresAt },
      { createdBy: "Tests", sandbox: false },
    );
    return clientWith(token);
  };
  return { id, as, api: await as({}) };
}

/* ------------------------------------------------------------------ */
/* Calling it                                                          */
/* ------------------------------------------------------------------ */

export type OrderBody = z.output<typeof Schemas.Order>;
export type QuoteBody = z.output<typeof Schemas.QuoteOnFile>;
export interface PageBody<T> {
  data: T[];
  next: string | null;
}

export interface Answer<T = unknown> {
  status: number;
  headers: Headers;
  /** Parsed when it is JSON, bytes when it is a file, null when there is none. */
  body: T;
}

type Headed = Record<string, string>;

export interface Client {
  key: string | null;
  get: <T>(path: string, headers?: Headed) => Promise<Answer<T>>;
  post: <T>(path: string, body?: unknown, headers?: Headed) => Promise<Answer<T>>;
  put: <T>(path: string, body?: unknown, headers?: Headed) => Promise<Answer<T>>;
  patch: <T>(path: string, body?: unknown, headers?: Headed) => Promise<Answer<T>>;
  delete: <T>(path: string, headers?: Headed) => Promise<Answer<T>>;
  /** The same key, saying who is at work. */
  for: (personId: string) => Client;
}

/** Objects go out as JSON. Text, bytes and forms go out as they are, with the headers given. */
function requestFor(method: string, address: string, body: unknown, headers: Headed): Request {
  const asIs = body === undefined || typeof body === "string" || body instanceof FormData || body instanceof Uint8Array;
  return new Request(`http://localhost/api/v1${address}`, {
    method,
    headers: { ...(asIs ? {} : { "Content-Type": "application/json" }), ...headers },
    body: asIs ? (body as BodyInit | undefined) : JSON.stringify(body),
  });
}

export async function call<T>(
  method: string,
  address: string,
  body?: unknown,
  headers: Headed = {},
): Promise<Answer<T>> {
  const response = await callRoute(requestFor(method, address, body, headers));
  const type = response.headers.get("content-type") ?? "";
  const read = type.includes("json")
    ? await response.json()
    : response.body
      ? new Uint8Array(await response.arrayBuffer())
      : null;
  expectDocumented(method, address, response.status, read);
  return { status: response.status, headers: response.headers, body: read as T };
}

export function clientWith(key: string | null, always: Headed = {}): Client {
  const base = { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...always };
  const send =
    (method: string) =>
    <T>(address: string, body?: unknown, headers?: Headed) =>
      call<T>(method, address, body, { ...base, ...headers });
  return {
    key,
    get: (address, headers) => call("GET", address, undefined, { ...base, ...headers }),
    delete: (address, headers) => call("DELETE", address, undefined, { ...base, ...headers }),
    post: send("POST"),
    put: send("PUT"),
    patch: send("PATCH"),
    for: (personId) => clientWith(key, { ...always, "OrderDesk-Person": personId }),
  };
}

/** Someone without a key. */
export const nobody = clientWith(null);

/* ------------------------------------------------------------------ */
/* What comes up again and again                                       */
/* ------------------------------------------------------------------ */

/** Hands in a request and returns the order it was read into. */
export async function handIn(api: Client, text: string, more: object = {}): Promise<OrderBody> {
  const answer = await api.post<OrderBody>("/documents", { text, ...more });
  expect(answer.body).toMatchObject({ status: "open" });
  expect(answer.status).toBe(201);
  return answer.body;
}

/** The same, approved. */
export async function quoteFor(api: Client, text = "12 QO120", more: object = {}): Promise<QuoteBody> {
  const order = await handIn(api, text, more);
  const answer = await api.post<QuoteBody>(`/orders/${order.id}/approve`);
  expect(answer.body).toMatchObject({ orderId: order.id });
  expect(answer.status).toBe(201);
  return answer.body;
}

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  code: ProblemCode;
  detail: string;
  requestId: string;
  errors?: { path: string; message: string }[];
  missing?: string[];
  [more: string]: unknown;
}

/** Checks that an answer is a problem document of this kind, and returns it. */
export function expectProblem(answer: Answer, status: number, code: ProblemCode): ProblemBody {
  expect(answer.body).toMatchObject({ code, status, type: `/connections#error-${code}` });
  expect(answer.status).toBe(status);
  expect(answer.headers.get("content-type")).toBe("application/problem+json");
  expect(answer.headers.get("cache-control")).toBe("no-store");
  const problem = answer.body as ProblemBody;
  expect(problem.requestId).toBe(answer.headers.get("x-request-id"));
  expect(problem.title).toBeTruthy();
  expect(problem.detail).toMatch(/[.]$/);
  return problem;
}
