import type { Repeat, SimTime } from "./types";

/*
 * Simulated time is wall-clock time stored as if it were UTC. Reading it back
 * with UTC getters means the server, the visitor's browser and a shared link
 * all format it the same way, and daylight saving can never shift a dinner.
 */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Every simulated day opens at 9:41, like every iPhone in every Apple photo. */
const START = 9 * HOUR + 41 * MINUTE;

/** Used for the server render, before the visitor's own date is known. A Wednesday. */
export const FALLBACK_BASE: SimTime = Date.UTC(2026, 0, 14) + START;

export function baseFor(date: Date): SimTime {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + START;
}

export const dayStart = (t: SimTime): SimTime => Math.floor(t / DAY) * DAY;
export const at = (day: SimTime, hour: number, minute = 0): SimTime => dayStart(day) + hour * HOUR + minute * MINUTE;
export const addDays = (t: SimTime, days: number): SimTime => t + days * DAY;
export const sameDay = (a: SimTime, b: SimTime) => dayStart(a) === dayStart(b);
export const dayDiff = (t: SimTime, now: SimTime) => Math.round((dayStart(t) - dayStart(now)) / DAY);
/** 0 is Sunday. */
export const weekday = (t: SimTime) => new Date(t).getUTCDay();
export const isWeekend = (t: SimTime) => weekday(t) === 0 || weekday(t) === 6;

/** The next date that falls on `target` weekday. Today counts unless `strict`. */
export function nextWeekday(now: SimTime, target: number, strict = false): SimTime {
  let ahead = (target - weekday(now) + 7) % 7;
  if (strict && ahead === 0) ahead = 7;
  return addDays(dayStart(now), ahead);
}

/** Same day next month, clamped so 31 January becomes 28 February, not 3 March. */
export function addMonths(t: SimTime, months: number): SimTime {
  const d = new Date(t);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1);
  const f = new Date(first);
  const last = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), Math.min(d.getUTCDate(), last)) + (t - dayStart(t));
}

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** "9:41 AM". On the hour it drops the minutes in running text: "7 PM". */
export function fmtTime(t: SimTime, style: "full" | "short" | "bare" = "full"): string {
  const d = new Date(t);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const hour = h % 12 || 12;
  const suffix = h < 12 ? "AM" : "PM";
  const mm = String(m).padStart(2, "0");
  if (style === "bare") return `${hour}:${mm}`;
  if (style === "short") {
    if (m === 0 && h === 12) return "noon";
    if (m === 0 && h === 0) return "midnight";
    return m === 0 ? `${hour} ${suffix}` : `${hour}:${mm} ${suffix}`;
  }
  return `${hour}:${mm} ${suffix}`;
}

/** The way people say an evening time: "7:30", "7". */
export function fmtSpoken(t: SimTime): string {
  const d = new Date(t);
  const hour = d.getUTCHours() % 12 || 12;
  const m = d.getUTCMinutes();
  return m === 0 ? `${hour}` : `${hour}:${String(m).padStart(2, "0")}`;
}

/** "3 o’clock", "3:30" */
export const sayClock = (t: SimTime) => (new Date(t).getUTCMinutes() === 0 ? `${fmtSpoken(t)} o’clock` : fmtSpoken(t));

export function fmtRange(a: SimTime, b: SimTime): string {
  const sameHalf = new Date(a).getUTCHours() < 12 === new Date(b).getUTCHours() < 12 && sameDay(a, b);
  return sameHalf ? `${fmtTime(a, "bare")} – ${fmtTime(b)}` : `${fmtTime(a)} – ${fmtTime(b)}`;
}

/** "January 16" */
export const fmtDate = (t: SimTime) => `${MONTHS[new Date(t).getUTCMonth()]} ${new Date(t).getUTCDate()}`;

/** "Fri, Jan 16" */
export const fmtDateShort = (t: SimTime) =>
  `${DAYS[weekday(t)].slice(0, 3)}, ${MONTHS[new Date(t).getUTCMonth()].slice(0, 3)} ${new Date(t).getUTCDate()}`;

/** "Today", "Tomorrow", "Friday" within the week, then "Fri, Jan 16". */
export function fmtDay(t: SimTime, now: SimTime): string {
  const diff = dayDiff(t, now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return DAYS[weekday(t)];
  return fmtDateShort(t);
}

/** For the middle of a sentence: "today", "tomorrow", "Friday", "on January 16". */
export function sayDay(t: SimTime, now: SimTime): string {
  const diff = dayDiff(t, now);
  if (diff === 0) return new Date(t).getUTCHours() >= 17 ? "tonight" : "today";
  if (diff === 1) return "tomorrow";
  if (diff > 1 && diff < 7) return DAYS[weekday(t)];
  return `${DAYS[weekday(t)]}, ${fmtDate(t)}`;
}

/** "at 5 PM", "in 20 minutes", "tomorrow at 9 AM", "Friday at 7 PM" */
/** Under a message that's waiting for its time: "Sends at 3:35 PM", "Sends Friday at 9:00 AM". */
export const sendsLine = (t: SimTime | undefined, day?: string): string => (t === undefined ? "Scheduled" : `Sends ${day ? `${day} ` : ""}at ${fmtTime(t)}`);

export function sayAt(t: SimTime, now: SimTime): string {
  const clock = fmtTime(t, "short");
  // The midnight that ends today is tonight's, whatever the date says.
  if (clock === "midnight" && dayDiff(t, now) === 1) return "tonight at midnight";
  if (sameDay(t, now)) return t - now < HOUR ? `in ${sayDuration(t - now)}` : `at ${clock}`;
  return `${sayDay(at(t, 9), now)} at ${clock}`;
}

export function partOfDay(t: SimTime): "morning" | "afternoon" | "evening" {
  const h = new Date(t).getUTCHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

export function sayDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / MINUTE));
  if (min < 1) return "less than a minute";
  if (min < 60) return min === 1 ? "1 minute" : `${min} minutes`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h >= 24) {
    const d = Math.round(h / 24);
    return d === 1 ? "1 day" : `${d} days`;
  }
  const hours = h === 1 ? "1 hour" : `${h} hours`;
  return m < 5 ? hours : `${hours} ${m} minutes`;
}

export function sayRepeat(repeat: Repeat, t: SimTime): string {
  switch (repeat) {
    case "daily":
      return "Every day";
    case "weekdays":
      return "Weekdays";
    case "weekly":
      return `${DAYS[weekday(t)]}s`;
    case "monthly":
      return `Monthly on the ${ordinal(new Date(t).getUTCDate())}`;
    case "yearly":
      return `Every ${fmtDate(t)}`;
  }
}

export function ordinal(n: number): string {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** The next time a repeating thing happens after `now`. */
export function nextOccurrence(t: SimTime, repeat: Repeat, now: SimTime): SimTime {
  let next = t;
  for (let i = 0; next <= now && i < 1000; i++) {
    if (repeat === "weekly") next = addDays(next, 7);
    else if (repeat === "monthly") next = addMonths(t, i + 1);
    else if (repeat === "yearly") next = addMonths(t, 12 * (i + 1));
    else next = addDays(next, 1);
  }
  if (repeat === "weekdays") while (isWeekend(next)) next = addDays(next, 1);
  return next;
}
