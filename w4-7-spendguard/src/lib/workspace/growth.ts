import type { WorkspaceData } from "@/lib/types";

/**
 * A workspace is never changed in place, so one more request means a new copy of the two records that hold them all.
 * Over a long history that is most of the work, spent on versions nobody will ever see. The records of a history that
 * is still being built are listed here, and only those are added to directly.
 */
const unseen = new WeakSet<object>();

/** Adds entries to a copy of a record, or to the record itself while nobody else can have seen it. */
export function extend<Item>(items: Record<string, Item>, added: Record<string, Item>): Record<string, Item> {
  return unseen.has(items) ? Object.assign(items, added) : { ...items, ...added };
}

/** Hands `build` a workspace of its own to extend. Only the result gets out, and from then on it no longer changes. */
export function buildUnseen(data: WorkspaceData, build: (own: WorkspaceData) => WorkspaceData): WorkspaceData {
  const own: WorkspaceData = { ...data, requests: { ...data.requests }, evaluations: { ...data.evaluations } };
  const records = [own.requests, own.evaluations];
  for (const record of records) unseen.add(record);
  const built = build(own);
  for (const record of records) unseen.delete(record);
  return built;
}
