import { eq } from "drizzle-orm";
import type { ServerStatus } from "@/server/api/schemas";
import type { Db } from "@/server/db/client";
import { inboundAddresses } from "@/server/db/schema";
import { CONNECTIONS, missingFor } from "@/server/env";
import type { Caller } from "@/server/http/auth";
import { listPeople } from "@/server/services/catalog";

/**
 * What this server can do, by name and never by value. A live server only tells
 * someone with a key.
 */
export async function serverStatus(
  db: Db,
  { sandbox, caller, now }: { sandbox: boolean; caller: Caller | null; now: Date },
): Promise<ServerStatus> {
  const open = { mode: sandbox ? "sandbox" : "live", time: now.toISOString() } as const;
  const connections = CONNECTIONS.map((id) => {
    const missing = missingFor(id);
    return { id, ready: missing.length === 0, missing };
  });
  if (!caller) return { ...open, connections: sandbox ? connections : null, access: null };

  const { organization, key, person } = caller;
  const addresses = await db
    .select({ address: inboundAddresses.address })
    .from(inboundAddresses)
    .where(eq(inboundAddresses.organizationId, organization.id))
    .orderBy(inboundAddresses.address);
  return {
    ...open,
    connections,
    access: {
      organization: { id: organization.id, name: organization.name },
      key: { id: key.id, name: key.name, scopes: key.scopes },
      person,
      people: await listPeople({ db, caller }),
      inboundAddresses: addresses.map((row) => row.address),
    },
  };
}
