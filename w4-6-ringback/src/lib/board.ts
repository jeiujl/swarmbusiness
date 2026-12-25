import { isFree, offerSlots, type SlotOffer } from "./engine";
import { money } from "./format";
import { JOB_STATUS_LABEL } from "./labels";
import { addDays, dayOf, formatDay, formatSlot } from "./time";
import {
  JOB_STATUSES,
  type ArrivalSlot,
  type DayKey,
  type Job,
  type JobPatch,
  type JobStatus,
  type LocalIso,
  type ResolvedJob,
  type Shop,
  type ShopSettings,
} from "./types";

/*
 * The dispatch board's rules. The simulator's board column uses the same ones, so a ticket that lands
 * beside the phone sits in the same lane, in the same place, on the board itself.
 */

/* ------------------------------------------------------------------ */
/* One day's board                                                     */
/* ------------------------------------------------------------------ */

/** A day's board holds what came in that day and what runs that day, whenever it was booked. */
export function isOnBoard({ createdAt, slot }: Pick<Job, "createdAt" | "slot">, day: DayKey) {
  return dayOf(createdAt) === day || (slot !== null && dayOf(slot.start) === day);
}

export interface BoardFilter {
  emergenciesOnly: boolean;
  /** One tech's visits. Null shows everybody's. */
  techId: string | null;
}

export const NO_FILTER: BoardFilter = { emergenciesOnly: false, techId: null };

export function matchesFilter(
  job: Pick<Job, "urgency" | "techId">,
  { emergenciesOnly, techId }: BoardFilter,
): boolean {
  return (
    (!emergenciesOnly || job.urgency === "emergency") && (techId === null || job.techId === techId)
  );
}

export interface BoardLane {
  status: JobStatus;
  jobs: ResolvedJob[];
  /** What the tickets in the lane add up to. */
  worth: number;
}

const URGENCY_RANK: Record<Job["urgency"], number> = { emergency: 0, same_day: 1, routine: 2 };

type Order = (a: ResolvedJob, b: ResolvedJob) => number;

const newestFirst: Order = (a, b) =>
  b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

const visitOf = (job: ResolvedJob) => job.slot?.start ?? job.createdAt;
const firstVisitFirst: Order = (a, b) =>
  visitOf(a).localeCompare(visitOf(b)) || a.id.localeCompare(b.id);
const lastVisitFirst: Order = (a, b) => firstVisitFirst(b, a);

/** Whoever has water coming through the ceiling, then whoever has waited longest. */
const mostUrgentFirst: Order = (a, b) =>
  URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || newestFirst(b, a);

/**
 * Today reads from the latest visit down, so tonight is on top and this morning is out of the way. A
 * day that has not started yet reads from its first visit. The clock plays no part, because the
 * simulator moves it and tickets must not change places while a call is being played.
 */
function orderFor(status: JobStatus, day: DayKey, today: DayKey): Order {
  if (status === "booked") return day > today ? firstVisitFirst : lastVisitFirst;
  return status === "needs_callback" ? mostUrgentFirst : newestFirst;
}

/** The four lanes of one day, left to right. Empty lanes are included. */
export function boardFor({
  jobs,
  day,
  today,
  filter = NO_FILTER,
}: {
  jobs: readonly ResolvedJob[];
  day: DayKey;
  today: DayKey;
  filter?: BoardFilter;
}): BoardLane[] {
  const shown = jobs.filter((job) => isOnBoard(job, day) && matchesFilter(job, filter));
  return JOB_STATUSES.map((status) => {
    const lane = shown.filter((job) => job.status === status).sort(orderFor(status, day, today));
    return { status, jobs: lane, worth: lane.reduce((total, job) => total + job.value, 0) };
  });
}

/** Finishes "$3,335 …". None of these is revenue: that word belongs to `summarize`. */
const WORTH_WORDS: Record<JobStatus, string> = {
  booked: "on the books",
  needs_callback: "waiting on a call",
  quote_sent: "quoted",
  lost: "got away",
};

/** "$3,335 on the books", or "Nothing on the books". */
export function worthLine({ status, jobs, worth }: BoardLane): string {
  return `${jobs.length > 0 ? money(worth) : "Nothing"} ${WORTH_WORDS[status]}`;
}

/** What a tech is due at on one day, first visit first. */
export function visitsOn(jobs: readonly ResolvedJob[], techId: string, day: DayKey): ResolvedJob[] {
  return jobs
    .filter(
      (job) =>
        job.status === "booked" &&
        job.techId === techId &&
        job.slot !== null &&
        dayOf(job.slot.start) === day,
    )
    .sort(firstVisitFirst);
}

/* ------------------------------------------------------------------ */
/* Turning the pages                                                   */
/* ------------------------------------------------------------------ */

/** Every day from the first job up to today, then only the days ahead that have a visit. */
export function boardDays(jobs: readonly Pick<Job, "createdAt" | "slot">[], today: DayKey) {
  const cameIn = jobs.map((job) => dayOf(job.createdAt));
  const days: DayKey[] = [];
  for (
    let day = cameIn.reduce((first, other) => (other < first ? other : first), today);
    day <= today;
    day = addDays(day, 1)
  ) {
    days.push(day);
  }
  const ahead = jobs.flatMap(({ slot }) =>
    slot && dayOf(slot.start) > today ? [dayOf(slot.start)] : [],
  );
  return [...days, ...[...new Set(ahead)].sort()];
}

/**
 * The next page on either side, or null at the end. The day being shown does not have to be listed:
 * it drops off the list when its last visit is moved away.
 */
export function dayBeside(days: readonly DayKey[], day: DayKey, step: -1 | 1): DayKey | null {
  const beyond = days.filter((other) => (step < 0 ? other < day : other > day));
  return beyond.at(step < 0 ? -1 : 0) ?? null;
}

/** Which page to open for a link to one job. */
export function dayToShow(job: Pick<Job, "createdAt" | "slot">, today: DayKey): DayKey {
  if (isOnBoard(job, today)) return today;
  return dayOf(job.slot?.start ?? job.createdAt);
}

/* ------------------------------------------------------------------ */
/* Moving a job                                                        */
/* ------------------------------------------------------------------ */

/** A job that is not booked has no visit, so its slot goes and its tech is free again. */
export function moveTo(status: Exclude<JobStatus, "booked">): JobPatch {
  return { status, slot: null, techId: null };
}

/** Booked always means a time and a person. There is no other way into the lane. */
export function bookAt(slot: ArrivalSlot, techId: string): JobPatch {
  return { status: "booked", slot, techId };
}

/**
 * What puts back exactly what `patch` is about to change. Everything else is left out, so undoing a
 * move does not also undo a note written since.
 */
export function undoOf(job: Job, patch: JobPatch): JobPatch {
  const fields = Object.keys(patch) as (keyof JobPatch)[];
  return Object.fromEntries(fields.map((field) => [field, job[field]]));
}

/** Why nobody can be booked for this time, or null when they can. A visit may always keep its own. */
export function timeProblem(
  start: LocalIso,
  { current, now }: { current: ArrivalSlot | null; now: LocalIso },
): string | null {
  return start <= now && start !== current?.start
    ? "That time has passed. Pick a later one."
    : null;
}

/**
 * Says what just happened to a ticket: "NL-4128 moved to Lost". When it has left the page somebody is
 * looking at, it also says which page to turn to.
 */
export function movedLine({
  job,
  patch,
  day,
  now,
  shop,
}: {
  /** The job as it was. */
  job: ResolvedJob;
  patch: JobPatch;
  /** The day's board that is open. */
  day: DayKey;
  now: LocalIso;
  shop: Pick<Shop, "techs">;
}): string {
  const after = { ...job, ...patch };
  if (after.status === "booked" && after.slot) {
    const tech = shop.techs.find(({ id }) => id === after.techId);
    const verb = job.status === "booked" ? "changed to" : "booked for";
    return `${job.id} ${verb} ${formatSlot(after.slot, now)}${tech ? ` with ${tech.name}` : ""}`;
  }
  const elsewhere = isOnBoard(after, day) ? "" : `, on the board for ${formatDay(after.createdAt)}`;
  return `${job.id} moved to ${JOB_STATUS_LABEL[after.status]}${elsewhere}`;
}

/** The two best times for a job, counted from `now`. Its own visit, if it has one, is not in the way. */
export function suggestSlots({
  job,
  shop,
  settings,
  jobs,
  now,
}: {
  job: ResolvedJob;
  shop: Shop;
  settings: ShopSettings;
  jobs: readonly ResolvedJob[];
  now: LocalIso;
}): [SlotOffer, SlotOffer] {
  return offerSlots({
    shop,
    settings,
    jobs: jobs.filter(({ id }) => id !== job.id),
    urgency: job.urgency,
    issueId: job.issueId,
    calledAt: now,
  });
}

/**
 * The visits a tech would still be on. `isFree` judges each one, so this and the times offered can
 * never disagree about who is busy.
 */
export function jobsInTheWay({
  techId,
  slot,
  jobs,
  exceptId,
}: {
  techId: string;
  slot: ArrivalSlot;
  jobs: readonly ResolvedJob[];
  /** The job being booked. */
  exceptId: string;
}): ResolvedJob[] {
  return jobs
    .filter((job) => job.id !== exceptId && !isFree(techId, slot, [job]))
    .sort(firstVisitFirst);
}
