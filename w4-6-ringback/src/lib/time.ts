import type { ArrivalSlot, ClockTime, DayKey, LocalIso } from "./types";

/**
 * All RingBack times are the shop's wall clock. These helpers are the only place that converts
 * between LocalIso strings and Date, so no screen ever has to think about zones.
 */

const DAY_MS = 86_400_000;

/** The moment the demo is set in: 7:42 PM, office closed, phone about to ring. */
export const DEMO_CLOCK: ClockTime = "19:42:00";

const pad = (n: number) => String(n).padStart(2, "0");

export function parseLocal(value: LocalIso | DayKey): Date {
  // A bare "YYYY-MM-DD" is parsed as UTC by the platform. Pin it to local midnight instead.
  return new Date(value.length === 10 ? `${value}T00:00:00` : value);
}

export function toDayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalIso(date: Date): LocalIso {
  return `${toDayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function dayOf(value: LocalIso): DayKey {
  return value.slice(0, 10);
}

/** Calendar arithmetic, so a daylight-saving change never shifts a day. */
export function addDays(day: DayKey, amount: number): DayKey {
  const date = parseLocal(day);
  date.setDate(date.getDate() + amount);
  return toDayKey(date);
}

export function addSeconds(value: LocalIso, seconds: number): LocalIso {
  return toLocalIso(new Date(parseLocal(value).getTime() + seconds * 1000));
}

export function addMinutes(value: LocalIso, minutes: number): LocalIso {
  return addSeconds(value, minutes * 60);
}

export function at(day: DayKey, clock: ClockTime): LocalIso {
  return `${day}T${clock.length === 5 ? `${clock}:00` : clock}`;
}

/** Whole days from `from` to `to`. */
export function daysBetween(from: DayKey, to: DayKey): number {
  return Math.round((parseLocal(to).getTime() - parseLocal(from).getTime()) / DAY_MS);
}

export function weekday(day: DayKey): number {
  return parseLocal(day).getDay();
}

export function isWeekend(day: DayKey): boolean {
  const index = weekday(day);
  return index === 0 || index === 6;
}

/**
 * The day the demo is set on: today, or the last weekday when opened on a weekend. Weekday-only
 * keeps "missed on a job" and "after 6 PM" true no matter when a rep opens the link.
 */
export function getDemoDay(now: Date = new Date()): DayKey {
  let day = toDayKey(now);
  while (isWeekend(day)) day = addDays(day, -1);
  return day;
}

export function getDemoNow(now: Date = new Date()): LocalIso {
  return at(getDemoDay(now), DEMO_CLOCK);
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

// Hand-rolled rather than Intl so the server, every browser and the PDF print identical text.

function clockParts(date: Date) {
  const hours = date.getHours();
  return { hour: hours % 12 || 12, minute: pad(date.getMinutes()), half: hours < 12 ? "AM" : "PM" };
}

/** "7:42 PM" */
export function formatTime(value: LocalIso | Date): string {
  const date = value instanceof Date ? value : parseLocal(value);
  const { hour, minute, half } = clockParts(date);
  return `${hour}:${minute} ${half}`;
}

/** "7:42:10 PM" */
export function formatTimeSeconds(value: LocalIso | Date): string {
  const date = value instanceof Date ? value : parseLocal(value);
  const { hour, minute, half } = clockParts(date);
  return `${hour}:${minute}:${pad(date.getSeconds())} ${half}`;
}

/** "6:00 PM" from "18:00" */
export function formatClock(clock: ClockTime): string {
  return formatTime(at("2026-01-01", clock));
}

/** "Fri Dec 25" */
export function formatDay(value: LocalIso | DayKey): string {
  const date = parseLocal(value);
  return `${WEEKDAY_SHORT[date.getDay()]} ${MONTH_SHORT[date.getMonth()]} ${date.getDate()}`;
}

/** "Friday, December 25" */
export function formatDayLong(value: LocalIso | DayKey): string {
  const date = parseLocal(value);
  return `${WEEKDAY_LONG[date.getDay()]}, ${MONTH_LONG[date.getMonth()]} ${date.getDate()}`;
}

/** "Dec 25, 2026" */
export function formatDate(value: LocalIso | DayKey): string {
  const date = parseLocal(value);
  return `${MONTH_SHORT[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** "Fri Dec 25 7:42 PM" */
export function formatDayTime(value: LocalIso): string {
  return `${formatDay(value)} ${formatTime(value)}`;
}

/**
 * How a dispatcher would say an arrival time out loud, relative to when it is being said:
 * "8:30 PM tonight", "3:30 PM today", "8:00 AM tomorrow", "10:00 AM Monday", "9:00 AM Mon Jan 4".
 */
export function formatSlot(slot: ArrivalSlot | LocalIso, relativeTo: LocalIso): string {
  const start = typeof slot === "string" ? slot : slot.start;
  const time = formatTime(start);
  const gap = daysBetween(dayOf(relativeTo), dayOf(start));
  const startHour = parseLocal(start).getHours();
  if (gap === 0) return `${time} ${startHour >= 17 ? "tonight" : "today"}`;
  // Nobody calling at 11 PM thinks of 1 AM as tomorrow.
  if (gap === 1 && startHour < 5 && parseLocal(relativeTo).getHours() >= 17)
    return `${time} tonight`;
  if (gap === 1) return `${time} tomorrow`;
  if (gap > 1 && gap < 7) return `${time} ${WEEKDAY_LONG[weekday(dayOf(start))]}`;
  return `${time} ${formatDay(start)}`;
}

/** "12 h 18 m", "46 m", "24 s". Joined with no-break spaces, so it never splits across two lines. */
export function formatSpan(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return span(total, "s");
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return span(minutes, "m");
  const rest = minutes % 60;
  const hours = span(Math.floor(minutes / 60), "h");
  return rest ? `${hours}${NO_BREAK}${span(rest, "m")}` : hours;
}

const NO_BREAK = "\u00A0";
const span = (amount: number, unit: string) => `${amount}${NO_BREAK}${unit}`;

export function secondsBetween(from: LocalIso, to: LocalIso): number {
  return Math.round((parseLocal(to).getTime() - parseLocal(from).getTime()) / 1000);
}
