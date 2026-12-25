import type { Iso } from "@/lib/types";

export const COMPANY_TIME_ZONE = "America/New_York";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export interface LocalParts {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 is Sunday */
  weekday: number;
  /** "2026-12-17" */
  dayKey: string;
  /** "2026-12" */
  monthKey: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
const partsCache = new Map<string, LocalParts>();

/** Wall-clock parts of an instant in the company's time zone, whatever zone the viewer or server is in. */
export function localParts(iso: Iso, timeZone: string = COMPANY_TIME_ZONE): LocalParts {
  const key = `${timeZone}|${iso}`;
  const cached = partsCache.get(key);
  if (cached) return cached;

  let format = partsFormatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    partsFormatters.set(timeZone, format);
  }

  const values: Record<string, string> = {};
  for (const part of format.formatToParts(new Date(iso))) values[part.type] = part.value;

  const parts: LocalParts = {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    weekday: WEEKDAYS.indexOf(values.weekday),
    dayKey: `${values.year}-${values.month}-${values.day}`,
    monthKey: `${values.year}-${values.month}`,
  };
  if (partsCache.size > 20_000) partsCache.clear();
  partsCache.set(key, parts);
  return parts;
}

/** Turns company wall-clock time ("2026-12-17 10:40") into a UTC instant, honoring daylight saving. */
export function fromLocal(wallClock: string, timeZone: string = COMPANY_TIME_ZONE): Iso {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(wallClock);
  if (!match) throw new Error(`Expected "YYYY-MM-DD HH:MM", got "${wallClock}"`);
  const [, y, mo, d, h, mi, s = "00"] = match;
  const target = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  let guess = target;
  // Two passes settle the offset on both sides of a daylight-saving change.
  for (let pass = 0; pass < 2; pass += 1) {
    const local = localParts(new Date(guess).toISOString(), timeZone);
    const seen = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
    guess += target - seen;
  }
  return new Date(guess).toISOString();
}

export function addMs(iso: Iso, ms: number): Iso {
  return new Date(Date.parse(iso) + ms).toISOString();
}

export function daysBetween(earlier: Iso, later: Iso): number {
  return (Date.parse(later) - Date.parse(earlier)) / DAY;
}

/** "10:40 AM" */
export function formatTime(iso: Iso, withSeconds = false): string {
  const p = localParts(iso);
  const hour = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const seconds = withSeconds ? `:${pad(p.second)}` : "";
  return `${hour}:${pad(p.minute)}${seconds} ${p.hour < 12 ? "AM" : "PM"}`;
}

/** "Dec 17" */
export function formatDay(iso: Iso): string {
  const p = localParts(iso);
  return `${MONTHS[p.month - 1]} ${p.day}`;
}

/** "Thu, Dec 17" */
export function formatWeekday(iso: Iso): string {
  const p = localParts(iso);
  return `${WEEKDAYS[p.weekday]}, ${MONTHS[p.month - 1]} ${p.day}`;
}

/** "Dec 17, 2026" */
export function formatDate(iso: Iso): string {
  const p = localParts(iso);
  return `${MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

/** "Dec 17, 2026, 10:40 AM ET" */
export function formatStamp(iso: Iso, zoneLabel = "ET"): string {
  return `${formatDate(iso)}, ${formatTime(iso)} ${zoneLabel}`;
}

/** "2026-12-17 10:40:00" in company time, for spreadsheets. */
export function formatSheetTime(iso: Iso): string {
  const p = localParts(iso);
  return `${p.dayKey} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

/** "December 2026" from "2026-12" */
export function formatMonthKey(monthKey: string, withYear = true): string {
  const [year, month] = monthKey.split("-").map(Number);
  return withYear ? `${MONTHS_LONG[month - 1]} ${year}` : MONTHS_LONG[month - 1];
}

/** "just now", "12 minutes ago", "3 hours ago", "2 days ago" */
export function formatAgo(then: Iso, now: Iso): string {
  const ms = Math.max(0, Date.parse(now) - Date.parse(then));
  if (ms < MINUTE) return "just now";
  if (ms < HOUR) return plural(Math.floor(ms / MINUTE), "minute");
  if (ms < DAY) return plural(Math.floor(ms / HOUR), "hour");
  return plural(Math.floor(ms / DAY), "day");
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

const DATE_OR_TIME = new RegExp(`\\b(${MONTHS.join("|")}) (\\d{1,2})\\b|(\\d) (AM|PM)\\b`, "g");

/**
 * A sentence whose dates and times do not break across lines. For display only: stored text keeps its plain spaces, so
 * that searching for "Dec 14" and opening a CSV both work.
 */
export function keepDatesWhole(sentence: string): string {
  return sentence.replace(DATE_OR_TIME, (whole) => whole.replace(" ", "\u00a0"));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
