import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { MIGRATIONS_FOLDER } from "@/server/db/client";

/** Any number, as long as nothing else on the same database uses it. */
const MIGRATION_LOCK = 7_326_140_915;

/**
 * How long a migration waits for a table that is in use. While it waits, every
 * query that comes after it waits as well, so it gives up before anyone notices.
 */
const LOCK_TIMEOUT = "10s";

/**
 * Brings a Postgres database up to date with drizzle/. Safe to run on every
 * deploy: what is already there is skipped, and two at once take turns.
 */
export async function migrateDatabase(
  url: string,
  { lockTimeout = LOCK_TIMEOUT }: { lockTimeout?: string } = {},
): Promise<{ applied: number; total: number }> {
  // One connection, because the lock belongs to the connection that took it.
  const client = postgres(url, { max: 1, connect_timeout: 15, onnotice: () => {} });
  const count = async () => {
    const [{ found }] = await client`
      select to_regclass('drizzle.__drizzle_migrations') is not null as found`;
    if (!found) return 0;
    const [{ n }] = await client`select count(*)::int as n from drizzle.__drizzle_migrations`;
    return n as number;
  };
  try {
    await client`select pg_advisory_lock(${MIGRATION_LOCK})`;
    // Set after that, because waiting for another migration to finish holds up nobody.
    await client`select set_config('lock_timeout', ${lockTimeout}, false)`;
    const before = await count();
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
    const total = await count();
    return { applied: total - before, total };
  } finally {
    await client.end({ timeout: 5 });
  }
}
