import { sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { rateLimits } from "@/server/db/schema";
import { ApiProblem } from "@/server/http/problem";

/**
 * So many units a minute for each key. Most calls cost one; the ones that render
 * a file, call another service or load a catalog cost more, and say so.
 *
 * Counted in the database, so it holds however many servers share the work.
 */

export interface Allowance {
  limit: number;
  remaining: number;
  /** Seconds until the count starts again. */
  reset: number;
}

const WINDOW_SECONDS = 60;

export async function spendAllowance(
  db: Db,
  bucket: string,
  cost: number,
  limit: number,
  rule = `This key may spend ${limit} units a minute, and this call costs ${cost}.`,
): Promise<Allowance> {
  const window = sql`date_trunc('minute', now())`;
  const [row] = await db
    .insert(rateLimits)
    .values({ bucket, windowStart: window as never, used: cost })
    .onConflictDoUpdate({
      target: rateLimits.bucket,
      set: {
        used: sql`case when ${rateLimits.windowStart} = excluded.window_start
          then ${rateLimits.used} + excluded.used else excluded.used end`,
        windowStart: sql`excluded.window_start`,
      },
    })
    .returning({
      used: rateLimits.used,
      elapsed: sql<number>`extract(epoch from now() - ${rateLimits.windowStart})::int`,
    });

  const allowance: Allowance = {
    limit,
    remaining: Math.max(0, limit - row.used),
    reset: Math.max(1, WINDOW_SECONDS - row.elapsed),
  };
  if (row.used > limit) {
    throw new ApiProblem("rate-limited", `${rule} Try again in ${allowance.reset} seconds.`, {
      headers: { ...allowanceHeaders(allowance), "Retry-After": String(allowance.reset) },
    });
  }
  return allowance;
}

export const allowanceHeaders = ({ limit, remaining, reset }: Allowance): Record<string, string> => ({
  "RateLimit-Limit": String(limit),
  "RateLimit-Remaining": String(remaining),
  "RateLimit-Reset": String(reset),
});
