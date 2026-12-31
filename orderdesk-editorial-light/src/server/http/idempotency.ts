import { and, eq, lt, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { idempotencyKeys } from "@/server/db/schema";
import { ApiProblem } from "@/server/http/problem";

/**
 * Lets a caller repeat a call that may or may not have gone through. The first
 * answer is kept for a day, and the same key gets the same answer again.
 *
 * Only success is kept. A call that failed changed nothing, so trying it again
 * should really try it again.
 */

export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** What is kept of an answer. */
export interface Remembered {
  status: number;
  /** JSON, letter for letter. */
  body: string;
  headers: Record<string, string>;
}

export function idempotencyKey(request: Request): string | null {
  const key = request.headers.get(IDEMPOTENCY_HEADER);
  if (key === null) return null;
  if (!/^[\x21-\x7e]{1,255}$/.test(key)) {
    throw new ApiProblem(
      "malformed-request",
      `${IDEMPOTENCY_HEADER} has to be 1 to 255 plain characters without spaces. A UUID is a good one.`,
    );
  }
  return key;
}

interface Claim {
  organizationId: string;
  /** With whose it is in front, so that nobody gets an answer meant for somebody else. */
  key: string;
  /** Who called, and for what. */
  fingerprint: string;
  /** How long the first call may take before a repeat can take over. */
  holdSeconds: number;
}

const inSeconds = (seconds: number) => sql`now() + make_interval(secs => ${seconds})`;

const same = ({ organizationId, key }: Pick<Claim, "organizationId" | "key">) =>
  and(eq(idempotencyKeys.organizationId, organizationId), eq(idempotencyKeys.key, key));

/**
 * Takes the key for this call, or returns the answer the first call got.
 *
 * Inside the transaction that does the work, a second call with the same key
 * waits here until the first has committed, and then finds its answer.
 */
export async function claim(db: Db, wanted: Claim): Promise<Remembered | null> {
  const { organizationId, key, fingerprint, holdSeconds } = wanted;
  await db
    .delete(idempotencyKeys)
    .where(and(same(wanted), lt(idempotencyKeys.expiresAt, sql`now()`)));
  const [taken] = await db
    .insert(idempotencyKeys)
    .values({ organizationId, key, fingerprint, expiresAt: inSeconds(holdSeconds) as never })
    .onConflictDoNothing()
    .returning({ key: idempotencyKeys.key });
  if (taken) return null;

  const [first] = await db.select().from(idempotencyKeys).where(same(wanted));
  if (!first) return claim(db, wanted); // Let go of between the two statements.
  if (first.fingerprint !== fingerprint) {
    throw new ApiProblem(
      "idempotency-key-reused",
      `This ${IDEMPOTENCY_HEADER} was sent before with a different request.`,
    );
  }
  if (first.status === null || first.body === null) {
    throw new ApiProblem("idempotency-key-busy", "The first call with this key has not finished yet.", {
      headers: { "Retry-After": "2" },
    });
  }
  return { status: first.status, body: first.body, headers: first.headers ?? {} };
}

const KEPT_SECONDS = 24 * 60 * 60;

export async function remember(
  db: Db,
  held: Pick<Claim, "organizationId" | "key">,
  { status, body, headers }: Remembered,
): Promise<void> {
  await db
    .update(idempotencyKeys)
    .set({ status, body, headers, expiresAt: inSeconds(KEPT_SECONDS) as never })
    .where(same(held));
}

export async function letGo(db: Db, held: Pick<Claim, "organizationId" | "key">): Promise<void> {
  await db.delete(idempotencyKeys).where(same(held));
}
