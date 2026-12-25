import type { ServerStatus } from "@/server/api/schemas";
import type { Db } from "@/server/db/client";
import { CONNECTIONS, missingFor } from "@/server/env";
import type { Caller } from "@/server/http/auth";
import { listPeople } from "@/server/services/catalog";
import { inboundAddressesOf } from "@/server/services/organizations";

const connectionsNow = () =>
  CONNECTIONS.map((id) => {
    const missing = missingFor(id);
    return { id, ready: missing.length === 0, missing };
  });

/** What anybody may know. A live server keeps what it is connected to for those with a key. */
export const openStatus = ({ sandbox, now }: { sandbox: boolean; now: Date }): ServerStatus => ({
  mode: sandbox ? "sandbox" : "live",
  time: now.toISOString(),
  connections: sandbox ? connectionsNow() : null,
  access: null,
});

/** What this server can do, by name and never by value. */
export async function serverStatus(
  db: Db,
  { sandbox, caller, now }: { sandbox: boolean; caller: Caller | null; now: Date },
): Promise<ServerStatus> {
  const open = openStatus({ sandbox, now });
  if (!caller) return open;

  const { organization, key, person } = caller;
  return {
    ...open,
    connections: connectionsNow(),
    access: {
      organization: { id: organization.id, name: organization.name },
      key: { id: key.id, name: key.name, scopes: key.scopes, expiresAt: key.expiresAt?.toISOString() ?? null },
      person,
      people: await listPeople({ db, caller }),
      inboundAddresses: await inboundAddressesOf(db, organization.id),
    },
  };
}
