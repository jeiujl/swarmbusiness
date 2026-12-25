import { env, EnvironmentError, halfDone, type Env } from "@/server/env";
import { errorFields, log } from "@/server/log";

/**
 * Dates on quotes, "by Friday" and "12 days ago" are the business's, not the
 * machine's: a host runs on UTC, where a quote approved at seven in the evening
 * is already tomorrow's.
 */
export function setTimeZone({ ORDERDESK_TIMEZONE }: Env): void {
  process.env.TZ = ORDERDESK_TIMEZONE;
}

/**
 * Runs once, before the first request: see src/instrumentation.ts. A wrong
 * setting is reported here and answered with a 500 by every call that needs it.
 * The screens work without a server, so they stay up.
 */
export function startServer(): void {
  let settings: Env;
  try {
    settings = env();
  } catch (error) {
    if (error instanceof EnvironmentError) log("error", "settings.wrong", { problems: error.problems });
    else log("error", "settings.unreadable", errorFields(error));
    return;
  }
  setTimeZone(settings);

  if (settings.production && !settings.DATABASE_URL) {
    log("warn", "database.sandbox", {
      message: "There is no DATABASE_URL, so the API runs on a sandbox that is empty again after every restart.",
    });
  }
  for (const { id, missing } of halfDone(settings)) {
    log("warn", "connection.unfinished", { connection: id, missing });
  }
}
