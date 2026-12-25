/**
 * One JSON line per event, for whatever collects the output of the process.
 *
 * What never goes in: the text of a request, a message or a document, email
 * addresses, prices, API keys and secrets. Ids are fine.
 */

export type LogFields = Record<string, string | number | boolean | null | undefined | string[]>;

type Level = "info" | "warn" | "error";

/** Tests swap write() to look at what would have been logged. */
export const logOutput = {
  write(level: Level, line: string) {
    if (level === "info") console.log(line);
    else if (level === "warn") console.warn(line);
    else console.error(line);
  },
};

export function log(level: Level, event: string, fields: LogFields = {}): void {
  logOutput.write(level, JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Where the code was, without the message lines above it. */
const framesOf = (error: Error): string[] =>
  (error.stack ?? "")
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 8)
    .map((line) => line.trim());

/**
 * An error, cut down to what is safe to keep. Database errors quote the values
 * they choked on, and the query builder repeats every parameter, so for those
 * only the code and the names of things are kept.
 */
export function errorFields(error: unknown): LogFields {
  if (!(error instanceof Error)) return { error: typeof error };
  const { database } = databaseError(error);
  const fields: LogFields = database
    ? {
        error: "DatabaseError",
        code: String(database.code),
        constraint: database.constraint_name ?? database.constraint,
        table: database.table_name ?? database.table,
      }
    : { error: error.name, message: isQueryError(error) ? undefined : error.message };
  return { ...fields, stack: framesOf(error) };
}

interface DatabaseFields {
  code: string;
  constraint?: string;
  constraint_name?: string;
  table?: string;
  table_name?: string;
}

const isQueryError = (error: Error) => "query" in error && "params" in error;

/** Finds the database's own error, which the query builder wraps in one of its own. */
export function databaseError(error: unknown): { database: DatabaseFields | null } {
  for (let e: unknown = error, depth = 0; isRecord(e) && depth < 5; e = e.cause, depth++) {
    // SQLSTATE: five characters, at least one of them a digit, which rules out EPIPE.
    if (typeof e.code === "string" && /^(?=.*\d)[0-9A-Z]{5}$/.test(e.code)) {
      return { database: e as unknown as DatabaseFields };
    }
  }
  return { database: null };
}
