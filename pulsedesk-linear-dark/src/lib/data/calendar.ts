/**
 * When a business is open, which days it books, and how a time is said out loud.
 *
 * Everything is in the browser's own time zone and built with calendar steps
 * (`new Date(y, m, d + n, h, min)`), never by adding 24-hour blocks, so a
 * daylight-saving change cannot turn a 9 AM visit into an 8 AM one.
 */

import type { Appointment, Lead } from "@/lib/types";

/** 24-hour local time: "9:05", "21:47". */
export type ClockTime = `${number}:${number}`;

export interface Schedule {
  /** [opens, closes] for each weekday, Sunday first. 8.5 is 8:30. null = closed. */
  hours: readonly (readonly [number, number] | null)[];
  /** Weekdays with a full office and normal appointments. */
  workdays: readonly number[];
  /** Weekdays with short hours that still take a booking, like a Saturday morning by phone. */
  halfDays?: readonly number[];
  /** Times of day a first appointment can start. */
  starts: readonly ClockTime[];
  /** Hours in the arrival window people are promised ("10 to 12"). Left out: an exact time ("10:00"). */
  windowHours?: number;
}

export type Booked = Pick<Appointment, "assigneeId" | "startAt" | "durationMin" | "status">;
type Language = Lead["language"];

interface SlotRequest {
  /** The slot may not start before this. */
  from: number;
  minutes: number;
  /** Only this person's appointments block the slot. */
  assigneeId: string;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SEARCH_DAYS = 90;

function addDays(day: Date, days: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
}

/** `time` on the local calendar day that contains `day`. */
export function timeOn(day: Date, time: ClockTime): number {
  const [hour, minute] = time.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).getTime();
}

/** `hour` may have a fraction: 8.5 is 8:30. */
function hourOn(day: Date, hour: number): number {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Math.floor(hour),
    Math.round((hour % 1) * 60),
  ).getTime();
}

/** The six days nearly every local business in the US closes, plus the Monday after a Sunday one. */
export function isHoliday(day: Date): boolean {
  const month = day.getMonth() + 1;
  const date = day.getDate();
  const weekday = day.getDay();
  const fixed = (m: number, d: number) =>
    month === m && (date === d || (weekday === 1 && date === d + 1));
  return (
    fixed(1, 1) ||
    fixed(7, 4) ||
    fixed(12, 25) ||
    (month === 5 && weekday === 1 && date > 24) ||
    (month === 9 && weekday === 1 && date < 8) ||
    (month === 11 && weekday === 4 && date > 21 && date < 29)
  );
}

function hoursOn(schedule: Schedule, day: Date): readonly [number, number] | null {
  return isHoliday(day) ? null : schedule.hours[day.getDay()];
}

/** False outside opening hours, on closed days and on holidays. */
export function isOpen(schedule: Schedule, at: number): boolean {
  const day = new Date(at);
  const hours = hoursOn(schedule, day);
  return hours !== null && at >= hourOn(day, hours[0]) && at < hourOn(day, hours[1]);
}

/**
 * The first reply to someone who just got in touch may go out at any hour. Every
 * later message nobody asked for waits for this window: weekdays, 10 to 6, never on
 * a holiday. It is the strictest rule of the states checked, so it fits all of them.
 */
const FOLLOW_UP_HOURS = [10, 18] as const;

/** `at` itself when a follow-up may go out then, otherwise the next time it may. */
export function nextFollowUpTime(at: number): number {
  for (let day = new Date(at); ; day = addDays(day, 1)) {
    if (day.getDay() === 0 || day.getDay() === 6 || isHoliday(day)) continue;
    const from = hourOn(day, FOLLOW_UP_HOURS[0]);
    if (at < hourOn(day, FOLLOW_UP_HOURS[1])) return Math.max(at, from);
  }
}

export function isWorkday(schedule: Schedule, day: Date): boolean {
  return schedule.workdays.includes(day.getDay()) && !isHoliday(day);
}

/** The calendar day `days` before today. */
export function daysBefore(now: number, days: number): Date {
  return addDays(new Date(now), -days);
}

/**
 * The nth working day after today (n > 0) or before today (n < 0). Today never
 * counts, whatever the hour, so `-1` is always in the past and `1` always ahead.
 */
export function workdayFrom(schedule: Schedule, now: number, n: number): Date {
  const step = Math.sign(n);
  let day = new Date(now);
  for (let left = Math.abs(n); left > 0; ) {
    day = addDays(day, step);
    if (isWorkday(schedule, day)) left--;
  }
  return day;
}

/** How many working days after `from` a later time falls. 0 on the same day. */
export function workdaysUntil(schedule: Schedule, from: number, at: number): number {
  let count = 0;
  for (let day = addDays(new Date(from), 1); day.getTime() <= at; day = addDays(day, 1)) {
    if (isWorkday(schedule, day)) count++;
  }
  return count;
}

/** Every start time offered on one day that leaves room for the visit before closing. */
export function startsOn(schedule: Schedule, day: Date, minutes: number): number[] {
  const hours = hoursOn(schedule, day);
  const takesBookings =
    schedule.workdays.includes(day.getDay()) || schedule.halfDays?.includes(day.getDay());
  if (!hours || !takesBookings) return [];
  const closes = hourOn(day, hours[1]);
  return schedule.starts
    .map((time) => timeOn(day, time))
    .filter((start) => start >= hourOn(day, hours[0]) && start + minutes * MINUTE <= closes);
}

/** True when that person has nothing else on during the visit. */
export function isFree(
  booked: readonly Booked[],
  assigneeId: string,
  start: number,
  minutes: number,
): boolean {
  return booked.every(
    (item) =>
      item.assigneeId !== assigneeId ||
      item.status === "cancelled" ||
      start + minutes * MINUTE <= item.startAt ||
      start >= item.startAt + item.durationMin * MINUTE,
  );
}

/** First start time at or after `from` when that person is free. */
export function nextFreeSlot(
  schedule: Schedule,
  booked: readonly Booked[],
  { from, minutes, assigneeId }: SlotRequest,
): number {
  for (let i = 0; i < SEARCH_DAYS; i++) {
    const slot = startsOn(schedule, addDays(new Date(from), i), minutes).find(
      (start) => start >= from && isFree(booked, assigneeId, start, minutes),
    );
    if (slot !== undefined) return slot;
  }
  throw new Error(`No free slot for ${assigneeId} in ${SEARCH_DAYS} days.`);
}

/**
 * The other time a good office manager offers next to `slot`: the working day after
 * (or before, with -1), in the other half of the day.
 */
export function otherOption(
  schedule: Schedule,
  slot: number,
  minutes: number,
  direction: 1 | -1 = 1,
): number {
  const isMorning = (at: number) => new Date(at).getHours() < 12;
  const starts = startsOn(schedule, workdayFrom(schedule, slot, direction), minutes);
  return starts.find((start) => isMorning(start) !== isMorning(slot)) ?? starts[0];
}

/* ------------------------------------------------------------------ */
/* Saying it                                                           */
/* ------------------------------------------------------------------ */

const DAY_NAMES: Record<Language, readonly string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
};
const MONTH_NAMES: Record<Language, readonly string[]> = {
  en: "January February March April May June July August September October November December".split(
    " ",
  ),
  es: "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(
    " ",
  ),
};

export function sayWeekday(day: Date, language: Language = "en"): string {
  return DAY_NAMES[language][day.getDay()];
}

export function sayMonth(day: Date, language: Language = "en"): string {
  return MONTH_NAMES[language][day.getMonth()];
}

/** "Jan 15", or "15 de enero". */
export function sayDate(day: Date, language: Language = "en"): string {
  const month = sayMonth(day, language);
  return language === "es"
    ? `${day.getDate()} de ${month}`
    : `${month.slice(0, 3)} ${day.getDate()}`;
}

/** Calendar days from `reference` to `at`: 1 when it is tomorrow, -1 when it was yesterday. */
export function daysApart(at: number, reference: number): number {
  const midnight = (time: number) => addDays(new Date(time), 0).getTime();
  return Math.round((midnight(at) - midnight(reference)) / DAY);
}

/** "2", or "2:30" when it is not on the hour. */
function plainHour(at: number): string {
  const time = new Date(at);
  const minute = time.getMinutes();
  return `${time.getHours() % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""}`;
}

/** "today", "tomorrow", "Thursday", and "Thursday, Jan 15" once it is a week off. */
function sayDay(at: number, reference: number, language: Language): string {
  const apart = daysApart(at, reference);
  const day = new Date(at);
  if (apart === 0) return language === "es" ? "hoy" : "today";
  if (apart === 1) return language === "es" ? "mañana" : "tomorrow";
  const name = language === "es" ? `el ${sayWeekday(day, "es")}` : sayWeekday(day);
  if (apart < 7) return name;
  return `${name}${language === "es" ? "" : ","} ${sayDate(day, language)}`;
}

/** The way people pick a day in a text: "tomorrow", "Thursday", "the 15th". */
export function sayPick(at: number, reference: number, language: Language = "en"): string {
  if (daysApart(at, reference) < 7) return sayDay(at, reference, language);
  const date = new Date(at).getDate();
  if (language === "es") return `el ${date}`;
  const ending = date > 10 && date < 14 ? "th" : (["th", "st", "nd", "rd"][date % 10] ?? "th");
  return `the ${date}${ending}`;
}

/** Time of day the way it is offered in a text: "10 to 12", or "at 2:30". */
function sayTime(at: number, schedule: Schedule, language: Language): string {
  const hour = plainHour(at);
  if (schedule.windowHours) {
    const until = plainHour(at + schedule.windowHours * 60 * MINUTE);
    return language === "es" ? `de ${hour} a ${until}` : `${hour} to ${until}`;
  }
  const exact = hour.includes(":") ? hour : `${hour}:00`;
  if (language === "es") return `a ${exact.startsWith("1:") ? "la" : "las"} ${exact}`;
  return `at ${exact}`;
}

/** Short, relative to when it is said: "tomorrow 10 to 12", "Thursday at 2:30". */
export function saySlot(
  at: number,
  reference: number,
  schedule: Schedule,
  language: Language = "en",
): string {
  const comma = daysApart(at, reference) < 7 ? "" : ",";
  return `${sayDay(at, reference, language)}${comma} ${sayTime(at, schedule, language)}`;
}

/** Two choices in one breath: "tomorrow 10 to 12 or Thursday 1 to 3". */
export function sayOffer(
  first: number,
  second: number,
  reference: number,
  schedule: Schedule,
  language: Language = "en",
): string {
  const choices = [first, second].map((at) => saySlot(at, reference, schedule, language));
  return choices.join(language === "es" ? " o " : " or ");
}

/**
 * Leaves no doubt, for a confirmation: "Thursday, Jan 15, 10 AM to noon". Work that
 * outlasts the arrival window has a start instead: "Thursday, Jan 15, starting at 8 AM".
 */
export function saySlotInFull(
  at: number,
  minutes: number,
  schedule: Schedule,
  language: Language = "en",
): string {
  const day = new Date(at);
  if (language === "es") {
    return `${sayWeekday(day, "es")} ${sayDate(day, "es")}, ${sayTime(at, schedule, "es")}`;
  }
  const withHalf = (time: number) => {
    const hour = new Date(time).getHours();
    return hour === 12 && plainHour(time) === "12"
      ? "noon"
      : `${plainHour(time)} ${hour < 12 ? "AM" : "PM"}`;
  };
  const date = `${sayWeekday(day)}, ${sayDate(day)}`;
  if (!schedule.windowHours) return `${date} at ${withHalf(at)}`;
  if (minutes > schedule.windowHours * 60) return `${date}, starting at ${withHalf(at)}`;
  const end = at + schedule.windowHours * 60 * MINUTE;
  const sameHalf = new Date(at).getHours() < 12 === new Date(end).getHours() < 12;
  return `${date}, ${sameHalf ? plainHour(at) : withHalf(at)} to ${withHalf(end)}`;
}
