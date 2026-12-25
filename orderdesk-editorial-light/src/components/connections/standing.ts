import type { ServerStatus } from "@/server/api/schemas";
import type { ConnectionId, SettingName } from "@/server/env";

/** How far along a connection is, worked out from what the server says about itself. */

export type Needs = Record<ConnectionId, SettingName[]>;

export type Standing =
  /** The server has not said, or did not answer. */
  | { kind: "unknown" }
  /** A live server tells this only to someone with a key. */
  | { kind: "locked" }
  /** Its settings are all there. */
  | { kind: "ready" }
  /** Somebody started and did not finish. */
  | { kind: "begun"; missing: string[] }
  | { kind: "off"; missing: string[] };

/** What a connection needs that no other one needs too. */
const ownNeeds = (id: ConnectionId, needs: Needs): string[] =>
  needs[id].filter((name) =>
    Object.entries(needs).every(([other, names]) => other === id || !names.includes(name)),
  );

export function standingOf(id: ConnectionId, status: ServerStatus | null, needs: Needs): Standing {
  if (!status) return { kind: "unknown" };
  if (!status.connections) return { kind: "locked" };
  const found = status.connections.find((one) => one.id === id);
  if (!found) return { kind: "unknown" };
  if (found.ready) return { kind: "ready" };
  const { missing } = found;
  // Two kinds of email share a key. Its presence alone does not say which one was meant.
  const begun = ownNeeds(id, needs).some((name) => !missing.includes(name));
  return { kind: begun ? "begun" : "off", missing };
}

/** Whether a variable is there. Null when the server has not said. */
export function isSet(name: string, status: ServerStatus | null, needs: Needs): boolean | null {
  if (!status?.connections) return null;
  const asks = status.connections.filter(({ id }) => (needs[id] as string[]).includes(name));
  return asks.length > 0 ? asks.every(({ missing }) => !missing.includes(name)) : null;
}
