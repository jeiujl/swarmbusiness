import { addDays, dayOf, weekday } from "./time";
import { HOLIDAY_CALENDARS, type DayKey, type HolidayCalendar, type LocalIso } from "./types";

/**
 * The public holidays an office closes for. Each province sets its own by law; "CANADA" has only those
 * that every province keeps, and "US" the six that nearly every trade office takes off.
 *
 * A holiday stays on its own date. What a shop does when one falls on a weekend is up to the shop.
 */

type Rule = readonly [name: string, day: (year: number) => DayKey];

export interface Holiday {
  day: DayKey;
  name: string;
}

const MONDAY = 1;
const THURSDAY = 4;

const date = (year: number, month: number, day: number): DayKey =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const on =
  (month: number, day: number) =>
  (year: number): DayKey =>
    date(year, month, day);

/** The first given weekday on or after a date: "the second Monday" is the first one from the 8th. */
const firstFrom = (index: number, month: number, day: number) => (year: number) => {
  const from = date(year, month, day);
  return addDays(from, (index - weekday(from) + 7) % 7);
};

/** Easter Sunday by the calendar rules (Meeus, Jones and Butcher), then two days back. */
function goodFriday(year: number): DayKey {
  const golden = year % 19;
  const century = Math.floor(year / 100);
  const rest = year % 100;
  const correction = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const moon = (19 * golden + century - Math.floor(century / 4) - correction + 15) % 30;
  const sunday = (32 + 2 * (century % 4) + 2 * Math.floor(rest / 4) - moon - (rest % 4)) % 7;
  const late = Math.floor((golden + 11 * moon + 22 * sunday) / 451);
  const sum = moon + sunday - 7 * late + 114;
  return addDays(date(year, Math.floor(sum / 31), (sum % 31) + 1), -2);
}

const NEW_YEAR: Rule = ["New Year’s Day", on(1, 1)];
const FAMILY: Rule = ["Family Day", firstFrom(MONDAY, 2, 15)];
const GOOD_FRIDAY: Rule = ["Good Friday", goodFriday];
/** The Monday before May 25. */
const VICTORIA: Rule = ["Victoria Day", firstFrom(MONDAY, 5, 18)];
const CANADA: Rule = ["Canada Day", on(7, 1)];
const LABOUR: Rule = ["Labour Day", firstFrom(MONDAY, 9, 1)];
const THANKSGIVING: Rule = ["Thanksgiving", firstFrom(MONDAY, 10, 8)];
const REMEMBRANCE: Rule = ["Remembrance Day", on(11, 11)];
const CHRISTMAS: Rule = ["Christmas Day", on(12, 25)];

const RULES: Readonly<Record<HolidayCalendar, readonly Rule[]>> = {
  ON: [
    NEW_YEAR,
    FAMILY,
    GOOD_FRIDAY,
    VICTORIA,
    CANADA,
    LABOUR,
    THANKSGIVING,
    CHRISTMAS,
    ["Boxing Day", on(12, 26)],
  ],
  AB: [
    NEW_YEAR,
    FAMILY,
    GOOD_FRIDAY,
    VICTORIA,
    CANADA,
    LABOUR,
    THANKSGIVING,
    REMEMBRANCE,
    CHRISTMAS,
  ],
  BC: [
    NEW_YEAR,
    FAMILY,
    GOOD_FRIDAY,
    VICTORIA,
    CANADA,
    ["B.C. Day", firstFrom(MONDAY, 8, 1)],
    LABOUR,
    ["Truth and Reconciliation Day", on(9, 30)],
    THANKSGIVING,
    REMEMBRANCE,
    CHRISTMAS,
  ],
  CANADA: [NEW_YEAR, GOOD_FRIDAY, CANADA, LABOUR, CHRISTMAS],
  US: [
    NEW_YEAR,
    ["Memorial Day", firstFrom(MONDAY, 5, 25)],
    ["Independence Day", on(7, 4)],
    ["Labor Day", firstFrom(MONDAY, 9, 1)],
    ["Thanksgiving", firstFrom(THURSDAY, 11, 22)],
    CHRISTMAS,
  ],
};

const CANADIAN = /^(?:AB|BC|MB|N[BLSTU]|ON|PE|QC|SK|YT)$/;

const isCalendar = (value: string): value is HolidayCalendar => Object.hasOwn(RULES, value);

/** Whose holidays a shop in this province or state keeps. */
export function calendarFor(region: string): HolidayCalendar {
  const code = region.trim().toUpperCase();
  if (isCalendar(code)) return code;
  return CANADIAN.test(code) ? "CANADA" : "US";
}

/** Names by day. Every call in the log is checked against it, so a year is worked out only once. */
const years = new Map<string, ReadonlyMap<DayKey, string>>();

function holidaysOf(calendar: HolidayCalendar, year: number): ReadonlyMap<DayKey, string> {
  const key = `${calendar} ${year}`;
  let known = years.get(key);
  if (!known) {
    known = new Map(RULES[calendar].map(([name, day]) => [day(year), name]));
    years.set(key, known);
  }
  return known;
}

/** The name of the holiday, or null on any other day and for a shop that keeps none. */
export function holidayOn(
  value: LocalIso | DayKey,
  calendar: HolidayCalendar | null,
): string | null {
  if (calendar === null) return null;
  const day = dayOf(value);
  return holidaysOf(calendar, Number(day.slice(0, 4))).get(day) ?? null;
}

/** Whether some office somewhere is closed for a holiday. The demo is never set on such a day. */
export function isHolidayAnywhere(day: DayKey): boolean {
  return HOLIDAY_CALENDARS.some((calendar) => holidayOn(day, calendar) !== null);
}

/** What is left of this year's holidays and the next year's, soonest first, today included. */
export function upcomingHolidays(from: DayKey, calendar: HolidayCalendar): Holiday[] {
  const year = Number(from.slice(0, 4));
  return [year, year + 1]
    .flatMap((each) => [...holidaysOf(calendar, each)])
    .map(([day, name]) => ({ day, name }))
    .filter(({ day }) => day >= from)
    .sort((a, b) => a.day.localeCompare(b.day));
}
