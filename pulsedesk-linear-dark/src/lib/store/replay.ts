import { INDUSTRIES } from "@/lib/data";
import {
  type Schedule,
  daysApart,
  isFree,
  isOpen,
  nextFreeSlot,
  saySlot,
  saySlotInFull,
  startsOn,
  workdayFrom,
  workdaysUntil,
} from "@/lib/data/calendar";
import { dealOut } from "@/lib/store/board";
import type { Changes } from "@/lib/store/changes";
import { isReply } from "@/lib/store/lead-rules";
import { plant, plantNothing } from "@/lib/store/sample";
import type { Appointment, Lead, Quote, TimelineEvent, VerticalId, Workspace } from "@/lib/types";

const MINUTE = 60_000;

/* ------------------------------------------------------------------ */
/* Time that has passed since the save                                 */
/* ------------------------------------------------------------------ */

interface Passage {
  /** For what already happened: moves it by whole days, as many as fit before now. */
  past: (at: number) => number;
  /** For what lies ahead: the same hour, as many working days away as it was. */
  ahead: (at: number) => number;
}

function daysLater(at: number, days: number): number {
  const time = new Date(at);
  return time.setDate(time.getDate() + days);
}

function passageOf(asOf: number, now: number, schedule: Schedule): Passage {
  const apart = daysApart(now, asOf);
  const days = daysLater(asOf, apart) > now ? apart - 1 : apart;
  return {
    past: (at) => daysLater(at, days),
    ahead: (at) => {
      if (apart === 0) return at;
      const day = workdayFrom(schedule, now, workdaysUntil(schedule, asOf, at));
      return daysLater(at, daysApart(day.getTime(), at));
    },
  };
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

function pick<T extends object>(from: T, fields: readonly string[]): Partial<T> {
  return Object.fromEntries(fields.map((field) => [field, from[field as keyof T]])) as Partial<T>;
}

/** The sample's records with the edits made to them, then the records people added. */
function merge<T extends { id: string }>(
  sample: readonly T[],
  changed: readonly T[],
  edited: Changes["edited"],
): T[] {
  const byId = new Map(changed.map((record) => [record.id, record]));
  const kept = sample.map((record) => {
    const change = byId.get(record.id);
    return change ? { ...record, ...pick(change, edited[record.id] ?? []) } : record;
  });
  return [...kept, ...changed.filter((record) => !Object.hasOwn(edited, record.id))];
}

/** Changing any of these means somebody chose the slot. */
const SLOT = ["startAt", "durationMin", "assigneeId"];

/**
 * Finds the time now for every visit somebody chose a slot for, by id. What is over
 * stays over. What was ahead is ahead again, on a day and at an hour the trade works.
 */
function settle(
  { appointments, edited, asOf }: Changes,
  { past, ahead }: Passage,
  schedule: Schedule,
  now: number,
): Map<string, Appointment> {
  const settled = new Map<string, Appointment>();
  const put = (visit: Appointment, startAt: number) =>
    settled.set(visit.id, { ...visit, startAt });

  const inTheWay: Appointment[] = [];
  for (const visit of appointments) {
    if (edited[visit.id] && !edited[visit.id].some((field) => SLOT.includes(field))) continue;
    const { status, startAt, durationMin: minutes, assigneeId } = visit;
    if (startAt <= asOf && status !== "held" && status !== "confirmed") {
      put(visit, past(startAt));
      continue;
    }
    const at = ahead(startAt);
    const isFine =
      at > now &&
      isFree([...settled.values()], assigneeId, at, minutes) &&
      (at === startAt || startsOn(schedule, new Date(at), minutes).includes(at));
    if (isFine) put(visit, at);
    else inTheWay.push(visit);
  }
  /* These take what is left, so that nobody else has to move for them. */
  for (const visit of inTheWay) {
    const { startAt, durationMin: minutes, assigneeId } = visit;
    const from = Math.max(ahead(startAt), now + MINUTE);
    put(visit, nextFreeSlot(schedule, [...settled.values()], { from, minutes, assigneeId }));
  }
  return settled;
}

interface Telling {
  /** When it was said. */
  at: number;
  visit: Appointment;
}

/** Changes the time of a visit wherever `story` mentions it, so words and calendar agree. */
function retell<T>(story: T, was: Telling, is: Telling, schedule: Schedule): T {
  let text = JSON.stringify(story);
  for (const language of ["en", "es"] as const) {
    const phrases = ({ at, visit: { startAt, durationMin } }: Telling) => [
      saySlotInFull(startAt, durationMin, schedule, language),
      saySlot(startAt, at, schedule, language),
    ];
    const after = phrases(is);
    phrases(was).forEach((phrase, i) => (text = text.replaceAll(phrase, after[i])));
  }
  return JSON.parse(text) as T;
}

const QUOTE_DATES = ["createdAt", "sentAt", "viewedAt", "decidedAt"] as const;

/* ------------------------------------------------------------------ */

/** Fresh sample data for `now` with the changes back on top. */
export function replay(id: VerticalId, changes: Changes, now: number): Workspace {
  const { schedule } = INDUSTRIES[id];
  const { edited } = changes;
  const passage = passageOf(changes.asOf, now, schedule);

  /* The visits people chose come first. The sample is made around them. */
  const settled = settle(changes, passage, schedule, now);
  const fresh = changes.standsAlone ? plantNothing(id) : plant(id, now, [...settled.values()]);

  /* The sample follows the seasons, so somebody who was in it may be gone. */
  const isAdded = (leadId: string) =>
    Object.hasOwn(changes.leads, leadId) && !Object.hasOwn(edited, leadId);
  const isHere = (leadId: string) => Object.hasOwn(fresh.leads, leadId) || isAdded(leadId);

  const appointments = merge(fresh.appointments, changes.appointments, edited)
    .filter(({ leadId }) => leadId === null || isHere(leadId))
    .map((visit) => {
      const own = settled.get(visit.id);
      return own ? { ...visit, startAt: own.startAt } : visit;
    })
    .sort((a, b) => a.startAt - b.startAt);

  const leads = { ...fresh.leads };
  const events = { ...fresh.events };
  /** Moves something that happened to one contact. */
  const moves: Record<string, (at: number) => number> = {};
  for (const leadId of new Set([...Object.keys(changes.leads), ...Object.keys(changes.events)])) {
    if (!isHere(leadId)) continue;
    const change = changes.leads[leadId] as Lead | undefined;
    const added = changes.events[leadId] ?? [];
    const sample = isAdded(leadId) ? undefined : fresh.leads[leadId];

    /* A contact's own events move together, to after everything the sample says came before. */
    const first = sample ? (added.at(0)?.at ?? changes.asOf) : change!.createdAt;
    const start = Math.max(passage.past(first), sample ? sample.lastActivityAt + MINUTE : 0);
    const move = (at: number) => Math.min(now, at + start - first);
    moves[leadId] = move;

    const theirs = appointments.filter((visit) => visit.leadId === leadId);
    const retold = <T>(story: T, at: number): T =>
      theirs.reduce((told, visit) => {
        const was = changes.appointments.find(({ id }) => id === visit.id);
        return was ? retell(told, { at, visit: was }, { at: move(at), visit }, schedule) : told;
      }, story);

    const own = added.map((event) => ({ ...retold(event, event.at), at: move(event.at) }));
    events[leadId] = [...(sample ? fresh.events[leadId] : []), ...own];
    leads[leadId] = sample
      ? editSample(sample, change ? pick(change, edited[leadId]) : {}, own, move)
      : carryLead(retold(change!, change!.lastActivityAt), move, schedule);
  }

  const quotes = merge(fresh.quotes, changes.quotes, edited)
    .filter(({ leadId }) => isHere(leadId))
    .map((quote) => redate(quote, changes, moves[quote.leadId] ?? passage.past));

  return {
    ...fresh,
    leads,
    events,
    appointments,
    quotes,
    sequences: merge(fresh.sequences, changes.sequences, edited),
    board: dealOut(leads, ...(changes.board ? [changes.board] : []), fresh.board),
    roi: changes.roi ?? fresh.roi,
  };
}

function editSample(
  sample: Lead,
  edits: Partial<Lead>,
  added: TimelineEvent[],
  move: (at: number) => number,
): Lead {
  const lead = { ...sample, ...edits };
  lead.lastActivityAt = added.at(-1)?.at ?? sample.lastActivityAt;
  const reply = added.find(isReply);
  if (edits.firstResponseMs && reply) lead.firstResponseMs = reply.at - sample.createdAt;
  if (edits.sequence) {
    const { sequenceId, enrolledAt } = edits.sequence;
    const isTheSame = sequenceId === sample.sequence?.sequenceId;
    lead.sequence = {
      ...edits.sequence,
      enrolledAt: isTheSame ? sample.sequence!.enrolledAt : move(enrolledAt),
    };
  }
  return lead;
}

function carryLead(lead: Lead, move: (at: number) => number, schedule: Schedule): Lead {
  const { sequence } = lead;
  const createdAt = move(lead.createdAt);
  return {
    ...lead,
    createdAt,
    lastActivityAt: move(lead.lastActivityAt),
    afterHours: !isOpen(schedule, createdAt),
    ...(sequence && { sequence: { ...sequence, enrolledAt: move(sequence.enrolledAt) } }),
  };
}

function redate(
  quote: Quote,
  { quotes, edited }: Changes,
  move: (at: number) => number,
): Quote {
  if (!quotes.some(({ id }) => id === quote.id)) return quote;
  const theirs = QUOTE_DATES.filter((date) => edited[quote.id]?.includes(date) ?? true);
  const moved = theirs.map((date) => [date, quote[date] === null ? null : move(quote[date]!)]);
  return { ...quote, ...Object.fromEntries(moved) };
}
