import { usePulse, verticalOfLead } from "@/lib/store";
import {
  type Appointment,
  type Lead,
  STAGE_KEYS,
  type StageKey,
  type Workspace,
} from "@/lib/types";

function placeOf({ board }: Workspace, leadId: string): { stage: StageKey; index: number } | null {
  for (const stage of STAGE_KEYS) {
    const index = board[stage].indexOf(leadId);
    if (index !== -1) return { stage, index };
  }
  return null;
}

/** What is in the second list and was not in the first. */
function idsAdded(was: { id: string }[] = [], is: { id: string }[] = []): Set<string> {
  const known = new Set(was.map(({ id }) => id));
  return new Set(is.map(({ id }) => id).filter((id) => !known.has(id)));
}

/** Visits that were moved or called off, by what they became. */
function visitsChanged(was: Appointment[], is: Appointment[]): Map<Appointment, Appointment> {
  const before = new Map(was.map((visit) => [visit.id, visit]));
  const changed = new Map<Appointment, Appointment>();
  for (const visit of is) {
    const old = before.get(visit.id);
    if (old && old !== visit) changed.set(visit, old);
  }
  return changed;
}

/**
 * Takes back what changed about one contact between `before` and `after`, down to the
 * lines it left in the history. Whatever happened to them since then stays.
 */
export function takeBack(
  now: Workspace,
  leadId: string,
  before: Workspace,
  after: Workspace,
): Workspace {
  const lead = now.leads[leadId];
  const was = before.leads[leadId];
  const became = after.leads[leadId];
  if (!lead || !was || !became) return now;

  const restored: Partial<Lead> = {};
  for (const key of Object.keys({ ...was, ...became }) as (keyof Lead)[]) {
    const isOurs = was[key] !== became[key] && lead[key] === became[key];
    if (isOurs) Object.assign(restored, { [key]: was[key] });
  }

  const from = placeOf(before, leadId);
  const to = placeOf(after, leadId);
  const at = placeOf(now, leadId);
  let { board } = now;
  if ((from?.stage !== to?.stage || from?.index !== to?.index) && at?.stage === to?.stage) {
    board = { ...board };
    if (at) board[at.stage] = board[at.stage].filter((id) => id !== leadId);
    if (from) board[from.stage] = board[from.stage].toSpliced(from.index, 0, leadId);
  }

  const events = idsAdded(before.events[leadId], after.events[leadId]);
  const visits = idsAdded(before.appointments, after.appointments);
  const changed = visitsChanged(before.appointments, after.appointments);
  return {
    ...now,
    board,
    leads: { ...now.leads, [leadId]: { ...lead, ...restored } },
    events: {
      ...now.events,
      [leadId]: (now.events[leadId] ?? []).filter(({ id }) => !events.has(id)),
    },
    appointments: now.appointments
      .filter(({ id }) => !visits.has(id))
      .map((visit) => changed.get(visit) ?? visit),
  };
}

/** Makes a change to one contact and returns the way back, for a toast's Undo. */
export function undoable(leadId: string, change: () => void): () => void {
  const verticalId = verticalOfLead(leadId);
  if (!verticalId) return () => {};
  const before = usePulse.getState().workspaces[verticalId];
  change();
  const after = usePulse.getState().workspaces[verticalId];
  return () =>
    usePulse.setState(({ workspaces }) => ({
      workspaces: {
        ...workspaces,
        [verticalId]: takeBack(workspaces[verticalId], leadId, before, after),
      },
    }));
}
