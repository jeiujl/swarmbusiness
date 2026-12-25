import { migrateDatabase } from "@/server/db/migrate";
import { databaseUrl, runScript, say } from "@/server/script";

/**
 * Brings the database in DATABASE_URL up to date with drizzle/.
 *
 *   npm run db:migrate
 *
 * Run it before each new version goes live. Running it again does no harm.
 */
runScript(async () => {
  const { applied, total } = await migrateDatabase(databaseUrl());
  const all = `${total} ${total === 1 ? "migration" : "migrations"}`;
  say(applied === 0 ? "Nothing to do. The database is up to date." : `Applied ${applied} of ${all}. The database is up to date.`);
});
