import { addDays, at, dayOf, parseLocal, weekday } from "./time";
import type { DayHours, LocalIso, WeekHours } from "./types";

const minutesOf = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** A day whose closing time is not after its opening time never opens. */
export function opensOn(day: DayHours): boolean {
  return day.open && minutesOf(day.to) > minutesOf(day.from);
}

function hoursFor(value: LocalIso, week: WeekHours): DayHours {
  return week[weekday(dayOf(value)) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
}

/** Closing time is exclusive: at 6:00 PM sharp the shop is closed. */
export function isAfterHours(value: LocalIso, week: WeekHours): boolean {
  const day = hoursFor(value, week);
  if (!opensOn(day)) return true;
  const date = parseLocal(value);
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes < minutesOf(day.from) || minutes >= minutesOf(day.to);
}

/** The next time the doors open after `value`. Null when the shop is open now or never opens. */
export function nextOpening(value: LocalIso, week: WeekHours): LocalIso | null {
  if (!isAfterHours(value, week)) return null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = addDays(dayOf(value), offset);
    const hours = week[weekday(day) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
    if (!opensOn(hours)) continue;
    const opening = at(day, hours.from);
    if (opening > value) return opening;
  }
  return null;
}

/** When the shop last closed before `value`. Null when it is open now or never opens. */
export function closedSince(value: LocalIso, week: WeekHours): LocalIso | null {
  if (!isAfterHours(value, week)) return null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = addDays(dayOf(value), -offset);
    const hours = week[weekday(day) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
    if (!opensOn(hours)) continue;
    const closing = at(day, hours.to);
    if (closing <= value) return closing;
  }
  return null;
}
