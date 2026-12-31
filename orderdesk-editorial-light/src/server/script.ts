import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { connect, disconnect, inTransaction, type Db } from "@/server/db/client";
import { organizations } from "@/server/db/schema";
import { env, EnvironmentError } from "@/server/env";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { databaseError } from "@/server/log";
import { deskOn, type Desk } from "@/server/services/desk";
import { setTimeZone } from "@/server/start";

/** What the commands in scripts/ have in common. */

/** Something the person at the keyboard can put right. Shown without a stack trace. */
export class ScriptError extends Error {}

/** Explanations go to stderr, so that what a command makes can be piped from stdout. */
export const say = (line = ""): void => void process.stderr.write(`${line}\n`);
export const print = (line: string): void => void process.stdout.write(`${line}\n`);

/** Runs a command with the settings the app would have, and leaves nothing open behind it. */
export async function runScript(work: () => Promise<void>): Promise<void> {
  try {
    // Set in the shell wins, then .env.local, then .env, as in the app.
    for (const file of [".env.local", ".env"]) if (existsSync(file)) process.loadEnvFile(file);
    setTimeZone(env());
    await work();
  } catch (error) {
    say(explain(error));
    process.exitCode = 1;
  } finally {
    await disconnect().catch(() => {});
  }
}

/** The database the commands work on. The sandbox lives inside the server, so they cannot reach it. */
export function databaseUrl(): string {
  const { DATABASE_URL } = env();
  if (DATABASE_URL) return DATABASE_URL;
  throw new ScriptError(
    "Set DATABASE_URL first, in .env.local or in front of the command.\n" +
      "Without one the app runs on its sandbox, which sets itself up and gives out keys on the Connections page.",
  );
}

export async function openDatabase(): Promise<Db> {
  databaseUrl();
  return (await connect()).db;
}

/** The name in the audit log for what is done from here. */
export const BY = "Command line";

/** Does a piece of work as a whole, on record as done from the command line. */
export const atTheDesk = <T>(db: Db, organizationId: string, work: (desk: Desk) => Promise<T>): Promise<T> =>
  inTransaction(db, async (tx) => {
    const [organization] = await tx.select().from(organizations).where(eq(organizations.id, organizationId));
    const caller = { organization, key: null, person: null, by: BY };
    return work(deskOn(tx, { now: new Date(), requestId: newId("req"), caller }));
  });

/** The organization that was named, or the only one there is. */
export async function chooseOrganization(db: Db, wanted?: string): Promise<{ id: string; name: string }> {
  const all = await db
    .select({ id: organizations.id, name: organizations.name })
    .from(organizations)
    .orderBy(organizations.createdAt);
  const found = wanted ? all.find(({ id }) => id === wanted) : all.length === 1 ? all[0] : undefined;
  if (found) return found;
  if (all.length === 0) {
    throw new ScriptError("There is no organization yet. Set one up with: npm run db:seed -- --help");
  }
  const list = all.map(({ id, name }) => `  ${id}  ${name}`).join("\n");
  throw new ScriptError(
    wanted
      ? `There is no organization ${wanted}. These are here:\n${list}`
      : `Say which organization, with --organization and one of these ids:\n${list}`,
  );
}

/** Errors of node:util's parseArgs, which quote the option that was wrong. */
const isUsageError = (error: Error): boolean =>
  "code" in error && String(error.code).startsWith("ERR_PARSE_ARGS_");

const DATABASE_PROBLEMS: Record<string, string> = {
  "28P01": "The database did not accept the user and password in DATABASE_URL.",
  "28000": "The database did not accept the user in DATABASE_URL.",
  "3D000": "There is no database with the name in DATABASE_URL. Create it first.",
  "42P01": "The tables are not there yet. Run npm run db:migrate first.",
  "42703": "The tables are from an earlier version. Run npm run db:migrate first.",
  "55P03":
    "A table was in use for too long. Nothing was changed. Try again when it is quieter, or end the long query that holds it.",
  "42501": "The user in DATABASE_URL is not allowed to do this. Migrating needs one that may create schemas and tables.",
};

const UNREACHABLE = /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EHOSTUNREACH|EAI_AGAIN|CONNECT_TIMEOUT|CONNECTION_/;

function explain(error: unknown): string {
  if (error instanceof ScriptError || error instanceof EnvironmentError) return error.message;
  if (error instanceof ApiProblem) return error.message;
  if (error instanceof Error && isUsageError(error)) return `${error.message}\nAdd --help to see what this takes.`;

  const code = databaseError(error).database?.code;
  if (code && code in DATABASE_PROBLEMS) return DATABASE_PROBLEMS[code];
  for (let e = error, depth = 0; e instanceof Error && depth < 5; e = e.cause, depth++) {
    if (UNREACHABLE.test(`${"code" in e ? String(e.code) : ""} ${e.message}`)) {
      return "The database in DATABASE_URL does not answer. Check the address, and that this machine may reach it.";
    }
  }
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}
