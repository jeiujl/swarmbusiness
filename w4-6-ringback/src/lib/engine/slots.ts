import { isAfterHours, nextOpening, opensOn } from "../hours";
import { addDays, addMinutes, addSeconds, at, dayOf, parseLocal, weekday } from "../time";
import type {
  ArrivalSlot,
  DayHours,
  DayKey,
  Job,
  LocalIso,
  Shop,
  ShopSettings,
  Tech,
  Urgency,
  WeekHours,
} from "../types";

export interface SlotOffer {
  slot: ArrivalSlot;
  /** Null when the whole crew is taken for weeks. The job then lands without a magnet. */
  tech: Tech | null;
}

/** As much of a job as it takes to know whether somebody is tied up. */
export type Commitment = Pick<Job, "status" | "techId" | "slot">;

export interface SlotQuery {
  shop: Shop;
  settings: Pick<ShopSettings, "hours">;
  /** What is on the board. Booked jobs keep their tech busy; everything else is ignored. */
  jobs: readonly Commitment[];
  urgency: Exclude<Urgency, "none">;
  /** What the job is, so the drain technician gets the drains. */
  issueId: string | null;
  calledAt: LocalIso;
}

/** Arrival windows in minutes. The more urgent the job, the tighter the promise. */
const WINDOW_MIN: Record<SlotQuery["urgency"], number> = {
  emergency: 30,
  same_day: 60,
  routine: 120,
};

/** How long a tech stays once inside. A booked job blocks its arrival window plus this. */
const ON_SITE_MIN = 90;

/** How far ahead to look for a free tech before giving up on finding one. */
const SEARCH_DAYS = 21;
const EMERGENCY_SEARCH_MIN = 48 * 60;

/** Work that belongs to somebody in particular, matched against the role on the roster. */
const SPECIALIST: Readonly<Record<string, RegExp>> = {
  clogged_drain: /drain/i,
  sewer_backup: /drain/i,
  water_heater: /install/i,
  fixture_install: /install/i,
  bathroom_rough_in: /install/i,
  thermostat: /install/i,
  system_replacement: /install/i,
  roof_inspection: /estimat/i,
  roof_replacement: /estimat/i,
};

/** A shop with no office hours at all still sends people out. These stand in for its working day. */
const WORKING_DAY: DayHours = { open: true, from: "08:00", to: "18:00" };
const EVERY_DAY: WeekHours = [
  WORKING_DAY,
  WORKING_DAY,
  WORKING_DAY,
  WORKING_DAY,
  WORKING_DAY,
  WORKING_DAY,
  WORKING_DAY,
];

/**
 * The two arrival times RingBack puts to the caller, each with a tech who is free for it. When nobody
 * is free at the natural time the offer moves later. It never books one tech twice.
 */
export function offerSlots(query: SlotQuery): [SlotOffer, SlotOffer] {
  const { shop, settings, jobs, urgency, issueId, calledAt } = query;
  const onCall = shop.techs.filter((tech) => tech.onCall);
  const hours = settings.hours.some(opensOn) ? settings.hours : EVERY_DAY;

  if (urgency === "emergency" && onCall.length > 0) {
    return pair(
      { crew: onCall, jobs, windowMin: WINDOW_MIN.emergency },
      aroundTheClock(roundUp(addMinutes(calledAt, 45), 30)),
      (first) => aroundTheClock(addMinutes(first, 45)),
    );
  }

  const crew = {
    crew: dayCrew(shop.techs, issueId),
    jobs,
    windowMin: WINDOW_MIN[urgency],
  };

  if (urgency === "routine") {
    return pair(crew, duringHours(at(nextOpenDay(calledAt, hours), "10:00"), hours), (first) =>
      duringHours(at(nextOpenDay(first, hours), "13:00"), hours),
    );
  }
  return pair(crew, duringHours(sameDayStart(calledAt, hours), hours), (first) =>
    duringHours(addMinutes(first, 120), hours),
  );
}

/* ------------------------------------------------------------------ */
/* When                                                                */
/* ------------------------------------------------------------------ */

/** Later today while the shop is open with two hours to spare, otherwise when it next opens. */
function sameDayStart(calledAt: LocalIso, hours: WeekHours): LocalIso {
  if (isAfterHours(calledAt, hours)) return nextOpening(calledAt, hours) ?? calledAt;
  const closing = at(dayOf(calledAt), hoursOn(dayOf(calledAt), hours).to);
  if (addMinutes(calledAt, 120) <= closing) return roundUp(addMinutes(calledAt, 60), 30);
  return nextOpening(closing, hours) ?? calledAt;
}

function hoursOn(day: DayKey, hours: WeekHours): DayHours {
  return hours[weekday(day) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
}

/** The first day after `value` on which the shop opens. */
function nextOpenDay(value: LocalIso, hours: WeekHours): DayKey {
  let day = addDays(dayOf(value), 1);
  for (let tries = 0; tries < 7 && !opensOn(hoursOn(day, hours)); tries += 1) day = addDays(day, 1);
  return day;
}

function roundUp(value: LocalIso, stepMin: number): LocalIso {
  const date = parseLocal(value);
  const over = (date.getMinutes() * 60 + date.getSeconds()) % (stepMin * 60);
  return over === 0 ? value : addSeconds(value, stepMin * 60 - over);
}

/** Half hours inside business hours, from `from` on. */
function* duringHours(from: LocalIso, hours: WeekHours): Generator<LocalIso> {
  for (let offset = 0; offset < SEARCH_DAYS; offset += 1) {
    const day = addDays(dayOf(from), offset);
    const today = hoursOn(day, hours);
    if (!opensOn(today)) continue;
    const opening = at(day, today.from);
    const closing = at(day, today.to);
    let start = opening > from ? opening : from;
    while (start < closing) {
      yield start;
      start = addMinutes(start, 30);
    }
  }
}

/** Quarter hours, day and night. */
function* aroundTheClock(from: LocalIso): Generator<LocalIso> {
  for (let minutes = 0; minutes < EMERGENCY_SEARCH_MIN; minutes += 15) {
    yield addMinutes(from, minutes);
  }
}

/* ------------------------------------------------------------------ */
/* Who                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Everybody who could do the work, best fit first. Equals are asked in roster order, those not on call
 * first, which keeps the night crew free for the night.
 */
function dayCrew(techs: readonly Tech[], issueId: string | null): Tech[] {
  const fits = SPECIALIST[issueId ?? ""];
  const rank = ({ role, onCall }: Tech) => {
    if (fits?.test(role)) return 0;
    const elsewhere = Object.values(SPECIALIST).some((specialist) => specialist.test(role));
    return (elsewhere ? 3 : 1) + (onCall ? 1 : 0);
  };
  // Estimators measure and quote. Nobody sends one up with a nail gun.
  const hands = techs.filter(({ role }) => fits?.test(role) || !/estimat/i.test(role));
  return [...(hands.length > 0 ? hands : techs)].sort((a, b) => rank(a) - rank(b));
}

interface Crew {
  /** In the order they are asked. */
  crew: readonly Tech[];
  jobs: readonly Commitment[];
  windowMin: number;
}

function pair(
  crew: Crew,
  firstTimes: Iterable<LocalIso>,
  secondTimes: (first: LocalIso) => Iterable<LocalIso>,
): [SlotOffer, SlotOffer] {
  const first = earliest(crew, firstTimes);
  const second = earliest(crew, secondTimes(first.start));
  // One name for both times when somebody can do either: "I have Marco at 8:30 PM or 9:15 PM."
  const both = first.free.find((tech) => second.free.includes(tech));
  const offer = ({ start, free }: Opening): SlotOffer => ({
    slot: { start, windowMin: crew.windowMin },
    tech: both ?? free[0] ?? null,
  });
  return [offer(first), offer(second)];
}

interface Opening {
  start: LocalIso;
  free: Tech[];
}

/** The first time anybody is free, or the first time asked for when nobody ever is. */
function earliest({ crew, jobs, windowMin }: Crew, times: Iterable<LocalIso>): Opening {
  let wanted: LocalIso | null = null;
  for (const start of times) {
    wanted ??= start;
    const free = crew.filter((tech) => isFree(tech.id, { start, windowMin }, jobs));
    if (free.length > 0) return { start, free };
  }
  if (wanted === null) throw new Error("A slot search needs at least one time to try.");
  return { start: wanted, free: [] };
}

/** Whether a tech can take a visit without being due somewhere else before it is done. */
export function isFree(techId: string, slot: ArrivalSlot, jobs: readonly Commitment[]): boolean {
  return !jobs.some(
    (job) =>
      job.status === "booked" &&
      job.techId === techId &&
      job.slot !== null &&
      slot.start < doneBy(job.slot) &&
      job.slot.start < doneBy(slot),
  );
}

/** Latest arrival plus the work itself. */
const doneBy = ({ start, windowMin }: ArrivalSlot) => addMinutes(start, windowMin + ON_SITE_MIN);
