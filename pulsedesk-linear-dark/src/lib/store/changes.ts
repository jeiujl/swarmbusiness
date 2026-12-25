/**
 * What people did, kept apart from the sample data they did it to.
 *
 * Only this is saved. When the app opens again the sample is made afresh for that
 * moment and the changes go back on top (see replay.ts), so a demo somebody worked in
 * yesterday still has leads that are minutes old and visits that lie ahead.
 */

import { sampleOf } from "@/lib/store/sample";
import type { RoiInputs, VerticalId, Workspace } from "@/lib/types";

/** Records are whole, not only the fields that changed, so a save can be read by itself. */
export interface Changes
  extends Pick<Workspace, "leads" | "events" | "appointments" | "quotes" | "sequences"> {
  /** When this was how things stood. */
  asOf: number;
  /** True when none of our sample data lies underneath, as after some imports. */
  standsAlone: boolean;
  /** By id of a record the sample has too: the fields that differ. Any other record was added. */
  edited: Record<string, string[]>;
  /** Left out while the cards are in the sample's own order. */
  board?: Workspace["board"];
  /** Left out while the numbers are the sample's own. */
  roi?: RoiInputs;
}

export function isSame(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Null when everything is as the sample left it. */
export function changesIn(id: VerticalId, workspace: Workspace, now: number): Changes | null {
  const { data, madeAt } = sampleOf(id, workspace);
  const edited: Changes["edited"] = {};

  const changed = <T extends { id: string }>(was: readonly T[], is: readonly T[]): T[] => {
    const before = new Map(was.map((record) => [record.id, record]));
    return is.filter((record) => {
      const old = before.get(record.id);
      if (!old) return true;
      if (old === record) return false;
      const fields = Object.keys({ ...old, ...record }) as (keyof T & string)[];
      const different = fields.filter((field) => !isSame(old[field], record[field]));
      if (different.length > 0) edited[record.id] = different;
      return different.length > 0;
    });
  };

  const leads = changed(Object.values(data.leads), Object.values(workspace.leads));
  const events = Object.entries(workspace.events).flatMap(([leadId, history]) => {
    const known = new Set(data.events[leadId]?.map((event) => event.id));
    const added = history.filter((event) => !known.has(event.id));
    return added.length > 0 ? [[leadId, added] as const] : [];
  });
  const appointments = changed(data.appointments, workspace.appointments);
  const quotes = changed(data.quotes, workspace.quotes);
  const sequences = changed(data.sequences, workspace.sequences);
  const board = isSame(data.board, workspace.board) ? undefined : workspace.board;
  const roi = isSame(data.roi, workspace.roi) ? undefined : workspace.roi;

  const records = [leads, events, appointments, quotes, sequences];
  if (!board && !roi && records.every((list) => list.length === 0)) return null;
  return {
    asOf: now,
    standsAlone: madeAt === null,
    leads: Object.fromEntries(leads.map((lead) => [lead.id, lead])),
    events: Object.fromEntries(events),
    appointments,
    quotes,
    sequences,
    edited,
    board,
    roi,
  };
}
