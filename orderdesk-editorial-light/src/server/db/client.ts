import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env, type Env } from "@/server/env";
import { databaseError } from "@/server/log";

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

export const MIGRATIONS_FOLDER = path.join(/* turbopackIgnore: true */ process.cwd(), "drizzle");

/** Held outside the module, because the dev server loads modules again after every edit. */
const shared = globalThis as typeof globalThis & {
  orderdeskConnection?: { key: string; ready: Promise<Connection> };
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
  const held = shared.orderdeskConnection;
  delete shared.orderdeskConnection;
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

async function openPostgres({ DATABASE_URL, DATABASE_POOL_MAX }: Env): Promise<Connection> {
  const [{ default: postgres }, { drizzle }] = await Promise.all([
    import("postgres"),
    import("drizzle-orm/postgres-js"),
  ]);
  const client = postgres(DATABASE_URL!, {
    max: DATABASE_POOL_MAX,
    connect_timeout: 10,
    idle_timeout: 30,
    max_lifetime: 30 * 60,
    // Hosted databases usually sit behind a pooler that hands out a different
    // connection per transaction, where prepared statements go missing.
    prepare: false,
    onnotice: () => {},
  });
  return { db: drizzle(client), sandbox: false, close: () => client.end({ timeout: 5 }) };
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

/* ------------------------------------------------------------------ */
/* Using it                                                            */
/* ------------------------------------------------------------------ */

/** Two transactions got in each other's way and the database picked one to start over. */
const STARTED_OVER = new Set(["40001", "40P01"]);

/**
 * Runs work that has to happen as a whole or not at all. Inside it, use only
 * the tx it is given: the sandbox has a single connection, and asking for
 * another would wait forever.
 */
export async function inTransaction<T>(db: Db, work: (tx: Db) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(async (tx) => {
        await tx.execute(sql`set local lock_timeout = '10s'`);
        await tx.execute(sql`set local statement_timeout = '30s'`);
        return work(tx);
      });
    } catch (error) {
      const code = databaseError(error).database?.code;
      if (attempt >= 3 || !code || !STARTED_OVER.has(code)) throw error;
    }
  }
}

/** Postgres accepts 65,535 values in one statement, so long inserts go in slices. */
export async function inSlices<T>(
  rows: T[],
  size: number,
  insert: (slice: T[]) => Promise<unknown>,
): Promise<void> {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}
