import { defineConfig } from "drizzle-kit";

/** Only used by `npm run db:generate`, which works offline. Migrating is scripts/db-migrate.ts. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
