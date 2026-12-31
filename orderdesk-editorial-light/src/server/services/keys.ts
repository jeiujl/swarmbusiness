import { and, desc, eq } from "drizzle-orm";
import { sha256 } from "@/server/crypto";
import type { Db } from "@/server/db/client";
import { TO_CHANGE } from "@/server/db/locks";
import { apiKeys, people } from "@/server/db/schema";
import type { Scope } from "@/server/domain";
import { invalid } from "@/server/http/body";
import { ApiProblem, notFound } from "@/server/http/problem";
import { newId, newToken } from "@/server/ids";
import type { Desk } from "@/server/services/desk";

/** API keys. The token is given out once, when it is made, and only its hash is kept. */

export type KeyRow = typeof apiKeys.$inferSelect;

export interface NewKey {
  name: string;
  scopes: Scope[];
  /** Everything done with the key is this person's work. */
  personId?: string | null;
  expiresAt?: Date | null;
}

export async function createKey(
  tx: Db,
  organizationId: string,
  { name, scopes, personId = null, expiresAt = null }: NewKey,
  { createdBy, sandbox }: { createdBy: string; sandbox: boolean },
): Promise<{ row: KeyRow; token: string }> {
  if (personId) {
    const [person] = await tx
      .select({ id: people.id })
      .from(people)
      .where(and(eq(people.organizationId, organizationId), eq(people.id, personId)));
    if (!person) throw invalid("body", [{ path: "personId", message: `There is nobody with the id ${personId}` }]);
  }
  const token = newToken(sandbox ? "od_test_" : "od_live_");
  const [row] = await tx
    .insert(apiKeys)
    .values({
      id: newId("key"),
      organizationId,
      name,
      prefix: token.slice(0, 12),
      hash: sha256(token),
      scopes: [...new Set(scopes)],
      personId,
      createdBy,
      expiresAt,
    })
    .returning();
  return { row, token };
}

export const listKeys = ({ db, caller }: Desk): Promise<KeyRow[]> =>
  db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.organizationId, caller.organization.id))
    .orderBy(desc(apiKeys.createdAt), desc(apiKeys.id));

/** Stops a key from working, at once and for good. Doing it twice is fine. */
export async function revokeKey(desk: Desk, id: string): Promise<void> {
  if (desk.caller.key?.id === id) {
    throw new ApiProblem("key-in-use", "This call was made with the key it wants to revoke.");
  }
  const mine = and(eq(apiKeys.organizationId, desk.caller.organization.id), eq(apiKeys.id, id));
  const [key] = await desk.db.select().from(apiKeys).where(mine).for(TO_CHANGE);
  if (!key) throw notFound("key");
  if (key.revokedAt) return;
  await desk.db.update(apiKeys).set({ revokedAt: desk.now }).where(mine);
  await desk.audit("key.revoked", id);
}
