import { holidayOn } from "./holidays";
import { addDays, at, dayOf, parseLocal, weekday } from "./time";
import type { DayHours, DayKey, LocalIso, OpeningTimes } from "./types";

/**
 * Far enough to get past anything: a shop that opens one day a week can lose that day to Christmas
 * and to New Year's two weeks running.
 */
const SEARCH_DAYS = 28;

const minutesOf = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** A day whose closing time is not after its opening time never opens. */
export function opensOn(day: DayHours): boolean {
  return day.open && minutesOf(day.to) > minutesOf(day.from);
}

/** When the office opens and closes on one particular day. Null when it stays shut. */
export function hoursOn(
  value: LocalIso | DayKey,
  { hours, holidays }: OpeningTimes,
): DayHours | null {
  const day = dayOf(value);
  const usual = hours[weekday(day) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
  return opensOn(usual) && holidayOn(day, holidays) === null ? usual : null;
}

/** Closing time is exclusive: at 6:00 PM sharp the shop is closed. */
export function isAfterHours(value: LocalIso, opening: OpeningTimes): boolean {
  const today = hoursOn(value, opening);
  if (!today) return true;
  const date = parseLocal(value);
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes < minutesOf(today.from) || minutes >= minutesOf(today.to);
}

/** The next time the doors open after `value`. Null when the shop is open now or never opens. */
export function nextOpening(value: LocalIso, opening: OpeningTimes): LocalIso | null {
  if (!isAfterHours(value, opening)) return null;
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    const day = addDays(dayOf(value), offset);
    const hours = hoursOn(day, opening);
    if (!hours) continue;
    const doors = at(day, hours.from);
    if (doors > value) return doors;
  }
  return null;
}

/** When the shop last closed before `value`. Null when it is open now or never opens. */
export function closedSince(value: LocalIso, opening: OpeningTimes): LocalIso | null {
  if (!isAfterHours(value, opening)) return null;
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    const day = addDays(dayOf(value), -offset);
    const hours = hoursOn(day, opening);
    if (!hours) continue;
    const closing = at(day, hours.to);
    if (closing <= value) return closing;
  }
  return null;
}
