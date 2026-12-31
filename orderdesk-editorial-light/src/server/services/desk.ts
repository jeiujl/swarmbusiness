import { eq, sql } from "drizzle-orm";
import { inTransaction, type Db } from "@/server/db/client";
import { TO_CHANGE } from "@/server/db/locks";
import { organizations } from "@/server/db/schema";
import type { Caller } from "@/server/http/auth";
import { auditor, type Auditor } from "@/server/services/audit";
import { loadBook, type DeskBook } from "@/server/services/book";

/** Who is at work, for which organization, and when. */
export interface Shift {
  /** One clock for the whole piece of work. */
  now: Date;
  requestId: string;
  /** key is null for work no API key asked for, such as mail that came in. */
  caller: Omit<Caller, "key"> & { key: Caller["key"] | null };
}

/** What everything that reads or changes an organization's data needs. The context of a call is one. */
export interface Desk extends Shift, Auditor {
  /** The transaction the work belongs to, or the plain database. */
  db: Db;
  /** The organization's catalog, accounts and margin rules. */
  desk: () => Promise<DeskBook>;
  /** The same desk in a transaction of its own, for work that has to happen as a whole. */
  inOne: <T>(work: (desk: Desk) => Promise<T>) => Promise<T>;
}

export function deskOn(db: Db, shift: Shift): Desk {
  const { now, requestId, caller } = shift;
  const { organization, key, by } = caller;
  return {
    db,
    now,
    requestId,
    caller,
    desk: () => loadBook(db, organization, now),
    inOne: (work) => inTransaction(db, (tx) => work(deskOn(tx, shift))),
    ...auditor(db, { organizationId: organization.id, by, keyId: key?.id, requestId }),
  };
}

/**
 * Whoever changes the catalog, the accounts or the rules goes through here, so
 * they take turns and each one starts from what the last one left.
 */
export async function changeDesk<T>(
  { db, now, caller }: Desk,
  change: (current: DeskBook) => Promise<{ changed: boolean; answer: T }>,
): Promise<T> {
  const { id } = caller.organization;
  const [held] = await db
    .select({ deskVersion: organizations.deskVersion })
    .from(organizations)
    .where(eq(organizations.id, id))
    .for(TO_CHANGE);
  const { changed, answer } = await change(await loadBook(db, { id, ...held }, now));
  if (changed) {
    // Every order and every cached book is checked against this number.
    await db
      .update(organizations)
      .set({ deskVersion: sql`${organizations.deskVersion} + 1` })
      .where(eq(organizations.id, id));
  }
  return answer;
}
