/** Finds two times to offer on the real calendar, the way a good office manager would. */

import {
  type Booked,
  type Schedule,
  isFree,
  isHoliday,
  sayPick,
  saySlot,
  startsOn,
} from "@/lib/data/calendar";
import { startOfDay } from "@/lib/format";
import type { TeamMember, Urgency } from "@/lib/types";
import type { Language } from "./understand/language";
import type { TimeWish, Visit } from "./understand/types";

const MINUTE = 60_000;
/** Past three weeks out nobody wants the slot. A person should call instead. */
const SEARCH_DAYS = 21;

/** Somebody still has to drive there. */
const SOONEST = 60 * MINUTE;
/** Nobody in no hurry is offered this afternoon. */
const NOTICE_DAYS: Record<Urgency, number> = { now: 0, this_week: 1, flexible: 2 };

export interface SlotRequest {
  schedule: Schedule;
  team: readonly TeamMember[];
  booked: readonly Booked[];
  visit: Pick<Visit, "who" | "minutes" | "noticeDays">;
  urgency: Urgency;
  wish?: TimeWish;
  now: number;
}

export interface Openings {
  person: TeamMember;
  /** The best time, and a different one when there is one. */
  slots: readonly [number] | readonly [number, number];
  /** False when nothing is free at the time they asked for. */
  fitsWish: boolean;
}

function dayAfter(at: number, days: number): Date {
  const day = new Date(at);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
}

/** Midnight before the day it has to be done by. "Before Friday", said on a Friday, is a week away. */
function deadline(weekday: number, now: number): number {
  return dayAfter(now, (weekday - new Date(now).getDay() + 7) % 7 || 7).getTime();
}

function earliest({ urgency, wish, visit, now }: SlotRequest): number {
  const { inDays, beforeWeekday } = wish ?? {};
  const soonest = now + SOONEST;
  const notice = dayAfter(now, NOTICE_DAYS[urgency]).getTime();
  const isTooLate = beforeWeekday !== undefined && notice >= deadline(beforeWeekday, now);
  const asked = inDays === undefined ? (isTooLate ? soonest : notice) : dayAfter(now, inDays).getTime();
  return Math.max(soonest, asked, visit.noticeDays ? dayAfter(now, visit.noticeDays).getTime() : 0);
}

const hourOf = (at: number) => new Date(at).getHours() + new Date(at).getMinutes() / 60;
const isMorning = (at: number) => hourOf(at) < 12;

function suits(start: number, minutes: number, wish: TimeWish, now: number): boolean {
  const { weekdays, inDays, beforeWeekday, fromHour, untilHour } = wish;
  if (weekdays && !weekdays.includes(new Date(start).getDay())) return false;
  if (inDays !== undefined && startOfDay(start) !== dayAfter(now, inDays).getTime()) return false;
  if (beforeWeekday !== undefined && start >= deadline(beforeWeekday, now)) return false;
  if (fromHour !== undefined && hourOf(start) < fromHour) return false;
  return untilHour === undefined || hourOf(start) + minutes / 60 <= untilHour;
}

function freeStarts(request: SlotRequest, person: TeamMember): number[] {
  const { schedule, booked, visit } = request;
  const from = earliest(request);
  return Array.from({ length: SEARCH_DAYS }, (_, days) => dayAfter(request.now, days))
    .flatMap((day) => startsOn(schedule, day, visit.minutes))
    .filter((start) => start >= from && isFree(booked, person.id, start, visit.minutes));
}

/**
 * Something really different from the first time: the next one that day when it is
 * urgent or they named the day, otherwise a later day in the other half of the day.
 */
function anotherTime(starts: readonly number[], request: SlotRequest): number | undefined {
  const [first] = starts;
  const later = starts.filter((start) => start >= first + request.visit.minutes * MINUTE);
  if (request.urgency === "now" || request.wish?.inDays !== undefined) return later[0];
  const otherDays = later.filter((start) => startOfDay(start) !== startOfDay(first));
  return (
    otherDays.find((start) => isMorning(start) !== isMorning(first)) ?? otherDays[0] ?? later[0]
  );
}

function openingsFor(request: SlotRequest, person: TeamMember): Openings | null {
  const { wish, visit, now } = request;
  const free = freeStarts(request, person);
  const wished = wish ? free.filter((start) => suits(start, visit.minutes, wish, now)) : free;
  const fitsWish = wished.length > 0;
  const starts = fitsWish ? wished : free;
  if (starts.length === 0) return null;
  const second = anotherTime(starts, request);
  return { person, fitsWish, slots: second === undefined ? [starts[0]] : [starts[0], second] };
}

/** Whoever can do the visit and is free first, or null when everybody is full for three weeks. */
export function findOpenings(request: SlotRequest): Openings | null {
  return request.team
    .filter(({ role }) => request.visit.who.test(role))
    .map((person) => openingsFor(request, person))
    .filter((openings) => openings !== null)
    .reduce<Openings | null>((best, next) => {
      if (!best || (next.fitsWish && !best.fitsWish)) return next;
      if (next.fitsWish === best.fitsWish && next.slots[0] < best.slots[0]) return next;
      return best;
    }, null);
}

/** When somebody is at the business again: the next time it opens after a moment when it is closed. */
export function nextOpening(schedule: Schedule, at: number): number {
  for (let days = 0; days < SEARCH_DAYS; days++) {
    const day = dayAfter(at, days);
    const hours = isHoliday(day) ? null : schedule.hours[day.getDay()];
    if (!hours) continue;
    const [hour, minute] = [Math.floor(hours[0]), (hours[0] % 1) * 60];
    const opens = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).getTime();
    if (opens > at) return opens;
  }
  throw new Error(`Closed for ${SEARCH_DAYS} days in a row.`);
}

/* ------------------------------------------------------------------ */
/* Saying it                                                           */
/* ------------------------------------------------------------------ */

/** Spanish says these again with the second time: "a las 9:00 o a las 9:45". */
const REPEATED = new Set(["a", "la", "las", "de"]);

/** Two times on one day, without what they share: "10 to 12" and "1 to 3". Null on two days. */
function hoursApart(
  slots: Openings["slots"],
  now: number,
  schedule: Schedule,
  language: Language,
): [string, string] | null {
  const [first, second] = slots;
  if (second === undefined || startOfDay(first) !== startOfDay(second)) return null;
  const [a, b] = [first, second].map((at) => saySlot(at, now, schedule, language).split(" "));
  let shared = a.findIndex((word, i) => word !== b[i]);
  while (REPEATED.has(a[shared - 1])) shared--;
  return [a.slice(shared).join(" "), b.slice(shared).join(" ")];
}

/** "Monday 10 to 12 or Tuesday 1 to 3". On one day the day is said once: "Monday 10 to 12 or 1 to 3". */
export function sayChoices(
  slots: Openings["slots"],
  now: number,
  schedule: Schedule,
  language: Language,
): string {
  const [first, second] = slots.map((at) => saySlot(at, now, schedule, language));
  if (!second) return first;
  const hours = hoursApart(slots, now, schedule, language);
  return `${first} ${language === "es" ? "o" : "or"} ${hours?.[1] ?? second}`;
}

/** How somebody takes one of the two: "Monday", or "10 to 12" when both are on one day. */
export function sayTaken(
  slots: Openings["slots"],
  taken: number,
  now: number,
  schedule: Schedule,
  language: Language,
): string {
  const hours = hoursApart(slots, now, schedule, language);
  return hours ? hours[taken === slots[0] ? 0 : 1] : sayPick(taken, now, language);
}
