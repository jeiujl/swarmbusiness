import { readFileSync } from "node:fs";
import path from "node:path";
import { is, sql } from "drizzle-orm";
import { PgTransaction, type PgDatabase, type PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Options, Sql } from "postgres";
import { env, type Env } from "@/server/env";
import { databaseError } from "@/server/log";
import { noteSaved } from "@/server/progress";

/**
 * One way in to the database, whichever it is.
 *
 * With DATABASE_URL it is Postgres, and the schema is expected to be there
 * already: see scripts/db-migrate.ts. Without it, it is a real Postgres compiled
 * to run inside this process. That sandbox migrates and fills itself on first
 * use and lives in memory, so it starts over whenever the server does.
 */

export type Db = PgDatabase<PgQueryResultHKT>;

export interface Connection {
  db: Db;
  sandbox: boolean;
  close: () => Promise<void>;
}

interface Limits {
  /** For a row or a table that somebody else holds. */
  lock: number;
  /** For one statement, waiting included. */
  statement: number;
}

/** How long anybody waits for the database, in seconds. */
export const PATIENCE = {
  /** For a new connection. */
  connect: 10,
  /** For one that is free, when all of them are at work. */
  queue: 10,
  reading: { lock: 5, statement: 10 } as Limits,
  changing: { lock: 10, statement: 15 } as Limits,
  /** For a database that takes a statement and says nothing at all. It would have given up by itself before that. */
  query: 18,
  /** For its answer to being told to stop. After that the connection is dropped. */
  cancel: 2,
  health: 3,
};

export const MIGRATIONS_FOLDER = path.join(/* turbopackIgnore: true */ process.cwd(), "drizzle");

/** Held outside the module, because the dev server loads modules again after every edit. */
const shared = globalThis as typeof globalThis & {
  orderdeskConnection?: { key: string; ready: Promise<Connection> };
  orderdeskHealth?: { url: string; client: Promise<Sql> };
};

export function connect(): Promise<Connection> {
  const settings = env();
  const key = keyFor(settings);
  const held = shared.orderdeskConnection;
  if (held?.key === key) return held.ready;

  void held?.ready.then((old) => old.close()).catch(() => {});
  const ready = settings.DATABASE_URL ? openPostgres(settings) : openSandbox(settings);
  shared.orderdeskConnection = { key, ready };
  // A failed start is forgotten, so that the next request tries again.
  ready.catch(() => {
    if (shared.orderdeskConnection?.ready === ready) delete shared.orderdeskConnection;
  });
  return ready;
}

/** Uses a database that is open already instead of the one the settings name. For tests. */
export function connectTo(connection: Connection): void {
  shared.orderdeskConnection = { key: keyFor(env()), ready: Promise.resolve(connection) };
}

export async function disconnect(): Promise<void> {
  const { orderdeskConnection: held, orderdeskHealth: health } = shared;
  delete shared.orderdeskConnection;
  delete shared.orderdeskHealth;
  await health?.client.then(endOf);
  await held?.ready.then((connection) => connection.close());
}

function keyFor(settings: Env): string {
  if (settings.DATABASE_URL) return `${settings.DATABASE_URL} ${settings.DATABASE_POOL_MAX}`;
  // While developing, a new migration means a new sandbox.
  const migrations = settings.production
    ? ""
    : readFileSync(path.join(MIGRATIONS_FOLDER, "meta", "_journal.json"), "utf8");
  return `sandbox ${settings.ORDERDESK_SANDBOX_DIR ?? ""} ${migrations}`;
}

async function clientFor(url: string, options: Options<Record<string, never>>): Promise<Sql> {
  const { default: postgres } = await import("postgres");
  return postgres(url, {
    idle_timeout: 30,
    max_lifetime: 30 * 60,
    // Hosted databases usually sit behind a pooler that hands out a different
    // connection per transaction, where prepared statements go missing. It also
    // refuses limits that are set for a whole connection, so each transaction sets its own.
    prepare: false,
    onnotice: () => {},
    ...options,
  });
}

const endOf = (client: Sql) => client.end({ timeout: 5 });

async function openPostgres({ DATABASE_URL, DATABASE_POOL_MAX }: Env): Promise<Connection> {
  const { connect: connect_timeout, queue, query, cancel } = PATIENCE;
  const [client, { drizzle }] = await Promise.all([
    clientFor(DATABASE_URL!, {
      max: DATABASE_POOL_MAX,
      connect_timeout,
      queue_timeout: queue,
      query_timeout: query,
      cancel_timeout: cancel,
    }),
    import("drizzle-orm/postgres-js"),
  ]);
  return { db: drizzle(client), sandbox: false, close: () => endOf(client) };
}

async function openSandbox({ ORDERDESK_SANDBOX_DIR }: Env): Promise<Connection> {
  const [{ PGlite }, { drizzle }, { migrate }, { prepareSandbox }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
    import("@/server/services/sandbox"),
  ]);
  const client = await PGlite.create(ORDERDESK_SANDBOX_DIR);
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  await prepareSandbox(db);
  return { db, sandbox: true, close: () => client.close() };
}

/**
 * Asks the database whether it is there. On a connection of its own, so that a
 * server whose connections are all at work does not look like a dead one.
 */
export async function askForLife(): Promise<void> {
  const { DATABASE_URL: url } = env();
  if (!url) {
    await (await connect()).db.execute(sql`select 1`);
    return;
  }
  if (shared.orderdeskHealth?.url !== url) {
    void shared.orderdeskHealth?.client.then(endOf).catch(() => {});
    const { health } = PATIENCE;
    const limits = { connect_timeout: health, query_timeout: health, cancel_timeout: 1 };
    shared.orderdeskHealth = { url, client: clientFor(url, { max: 1, ...limits }) };
  }
  await (await shared.orderdeskHealth.client)`select 1`;
}

/* ------------------------------------------------------------------ */
/* Using it                                                            */
/* ------------------------------------------------------------------ */

const limit = (tx: Db, { lock, statement }: Limits) =>
  tx.execute(
    sql`select set_config('lock_timeout', ${`${lock * 1000}ms`}, true), set_config('statement_timeout', ${`${statement * 1000}ms`}, true)`,
  );

/** Two transactions got in each other's way and the database picked one to start over. */
const STARTED_OVER = new Set(["40001", "40P01"]);

/** All of it was done, and the database never said whether it is kept. */
export class MaybeSaved extends Error {}

/**
 * Runs work that has to happen as a whole or not at all. Inside it, use only
 * the tx it is given: the sandbox has a single connection, and asking for
 * another would wait forever.
 */
export async function inTransaction<T>(db: Db, work: (tx: Db) => Promise<T>): Promise<T> {
  // Within another one it is a part of that, and saved when the whole of it is.
  const isPart = is(db, PgTransaction);
  for (let attempt = 1; ; attempt++) {
    let done = false;
    try {
      const result = await db.transaction(async (tx) => {
        await limit(tx, PATIENCE.changing);
        const made = await work(tx);
        done = true;
        return made;
      });
      if (!isPart) noteSaved();
      return result;
    } catch (error) {
      const code = databaseError(error).database?.code;
      if (attempt < 3 && code && STARTED_OVER.has(code)) continue;
      // Without a word from the database about it, or cut off by its end.
      if (done && !isPart && (!code || /^(08|57)/.test(code))) {
        throw new MaybeSaved("The end of a transaction got lost", { cause: error });
      }
      throw error;
    }
  }
}

/** Runs work that only reads, so that nobody waits for its answer longer than people do. */
export const inReading = <T>(db: Db, work: (tx: Db) => Promise<T>): Promise<T> =>
  db.transaction(async (tx) => {
    await limit(tx, PATIENCE.reading);
    return work(tx);
  });

/** What the system and the driver call a database that is not there, or says nothing. */
const NO_ANSWER = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "EPIPE",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "CONNECTION_ENDED",
  "CONNECTION_DESTROYED",
  "QUEUE_TIMEOUT",
  "QUERY_TIMEOUT",
  "CANCEL_UNANSWERED",
]);

/** Whether this error, what caused it or one of the attempts it sums up is that the database gave no answer. */
export function isNoAnswer(error: unknown, depth = 0): boolean {
  if (typeof error !== "object" || error === null || depth > 5) return false;
  const { code, cause, errors } = error as { code?: unknown; cause?: unknown; errors?: unknown };
  return (
    (typeof code === "string" && NO_ANSWER.has(code)) ||
    isNoAnswer(cause, depth + 1) ||
    (Array.isArray(errors) && errors.some((one) => isNoAnswer(one, depth + 1)))
  );
}

/** Postgres accepts 65,535 values in one statement, so long inserts go in slices. */
export async function inSlices<T>(
  rows: T[],
  size: number,
  insert: (slice: T[]) => Promise<unknown>,
): Promise<void> {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}
