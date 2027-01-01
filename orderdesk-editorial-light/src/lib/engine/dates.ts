import { isoDay } from "@/lib/format";
import type { Span } from "@/lib/types";

/** Reads the day somebody needs their goods: "Thursday", "tomorrow first thing", "1/14", "end of the week". */

export interface DateWords extends Span {
  day: Date;
  /** Written with figures or a month, so it could also be some other date on the page. */
  exact: boolean;
  /** With a year or a weekday beside it, "1/4" is a day and no size. */
  sure: boolean;
  /** "Thursday, January 15", when the 15th is a Friday. */
  odd: boolean;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const SPANISH_DAYS: Record<string, number> = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?\\b\\.?";
const COUNTS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 };

const plus = (day: Date, days: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);

/** Days until a weekday comes round again. The same weekday is a week away, because today has its own word. */
const until = (today: Date, weekday: number) => (weekday - today.getDay() + 6) % 7 + 1;

/** "next Thursday" is the one in next week, counting weeks from Monday. */
function inNextWeek(today: Date, weekday: number): number {
  const monday = until(today, 1);
  return monday + ((weekday + 6) % 7);
}

/** So long after a day, "need by 1/5" is still about the one gone by, and not about next year's. */
const LATELY = 60;

/** The next time a day and month come round. A year that is written settles it. */
function calendarDay(today: Date, month: number, day: number, year?: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const years = year === undefined ? [-1, 0, 1].map((more) => today.getFullYear() + more) : [year < 100 ? 2000 + year : year];
  const dates = years.map((full) => new Date(full, month - 1, day)).filter((date) => date.getMonth() === month - 1);
  return dates.find((date) => year !== undefined || date >= plus(today, -LATELY)) ?? null;
}

type Reading = (found: RegExpMatchArray, today: Date) => Date | null;

const endOfWeek = (today: Date) => plus(today, today.getDay() === 6 ? 6 : (5 - today.getDay() + 7) % 7);

/** Every pattern has a fixed start and bounded repeats. The first that fits a place wins. */
const RELATIVE: [RegExp, Reading][] = [
  [/\b(?:day after tomorrow|pasado manana)\b/g, (_, today) => plus(today, 2)],
  [/\b(?:tomorrow|tomm?orr?ow|tmrw|tmw|tomoz)\b(?: (?:first thing|morning|afternoon|am|pm|early|eod))?|(?<!la |de )\bmanana\b/g, (_, today) => plus(today, 1)],
  [/\b(?:today|tonight|this (?:morning|afternoon|evening)|end of (?:the )?day|eod|hoy)\b/g, (_, today) => plus(today, 0)],
  [/\b(?:end|middle|mid|latter part) (?:of )?next week\b/g, ([words], today) => plus(today, inNextWeek(today, words.startsWith("mid") ? 3 : 5))],
  [/\b(?:(?:first|beginning|start|early) (?:of |part of )?)?next week\b/g, (_, today) => plus(today, inNextWeek(today, 1))],
  [/\b(?:end of (?:the |this )?week|eow|later this week|this week|by the weekend|before the weekend|fin de semana)\b/g, (_, today) => endOfWeek(today)],
  [/\b(?:end of (?:the |this )?month|eom)\b/g, (_, today) => new Date(today.getFullYear(), today.getMonth() + 1, 0)],
  [/\bfirst of (?:the |next )?month\b/g, (_, today) => new Date(today.getFullYear(), today.getMonth() + 1, 1)],
  [/\b(?:in|within) (?:a |the next |about )?(\d{1,2}|a|an|one|two|couple|three|four|five|six|seven|ten)(?: of)? (?:business |working )?(day|week)s?\b/g, ([words, n, unit], today) => {
    const count = COUNTS[n] ?? Number(n);
    return /business|working/.test(words) ? workingDays(today, count) : plus(today, unit === "week" ? count * 7 : count);
  }],
  // "We're closed Fridays" is about every one of them, and SAT-S9620 is a lamp.
  [/\b(next |this |coming )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day(?:'s|s(?= (?:truck|delivery|run|route|load)))?)?\b(?!-(?!\d{1,2}[/-])[a-z]{0,3}\d)\.?/g, ([, which, name], today) => {
    const weekday = WEEKDAYS.indexOf(name.slice(0, 3));
    return plus(today, which === "next " ? inNextWeek(today, weekday) : until(today, weekday));
  }],
  [/\b(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/g, ([, name], today) => plus(today, until(today, SPANISH_DAYS[name]))],
];

/** What may follow a day of the month: "the 20th at noon". "The 2nd floor", "the 1st shift" and "the 2nd and 3rd floors" are no days. */
const THE_NTH = new RegExp(
  String.raw`\bthe (\d{1,2})(?:st|nd|rd|th)(?=(?: ?(?:,|&|-|and|or|to|thru|through) ?(?:the )?\d{1,2}(?:st|nd|rd|th)\b){0,4}(?: ?(?:$|[.,;:!?)(-])| (?:${[
    "at|or|and|if|please|pls|plz|for|by|before|after|is|would|will|works?|should|to|in|am|pm|morning|afternoon|first thing|latest|thanks|thx|so|because|cause|when|with|on|from",
    "through|thru|until|till|the|our|my|this|that|but|since|as|not|no|unless|we|i|he|she|it|they|them|these|those|everything|can|could|you|u|instead|also|then|asap|needs?|around|about|there|here|have|has",
    "of (?:the|this|next) month",
  ].join("|")})\b))`,
  "g",
);

const EXACT: [RegExp, Reading][] = [
  [/(?<![\d/.-])(20\d{2})-(\d{1,2})-(\d{1,2})(?![\d/-])/g, ([, y, m, d], today) => calendarDay(today, +m, +d, +y)],
  // The same mark twice: 1/7/27 is a day, and 1-7/16 is a bore.
  [/(?<![\d/.-])(\d{1,2})([/-])(\d{1,2})\2(20\d{2}|\d{2})(?![\d/-])/g, ([, m, , d, y], today) => calendarDay(today, +m, +d, +y)],
  [/(?<![\d/.#-])(\d{1,2})\/(\d{1,2})(?![\d/"'x-]|\s?(?:in\b|inch|emt|awg|nm|romex|hp|v\b))/g, ([, m, d], today) => calendarDay(today, +m, +d)],
  [new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s?["'/x])(?:,? (20\\d{2}))?`, "g"), ([, m, d, y], today) => calendarDay(today, MONTHS.indexOf(m) + 1, +d, y ? +y : undefined)],
  [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}(?! ?(?:box|bx|j-?box|cover|ring|ext|plate|blank))(?:,? (20\\d{2}))?`, "g"), ([, d, m, y], today) => calendarDay(today, MONTHS.indexOf(m) + 1, +d, y ? +y : undefined)],
  [THE_NTH, ([, d], today) => {
    const month = new Date(today.getFullYear(), today.getMonth() + (+d < today.getDate() ? 1 : 0), 1);
    return calendarDay(month, month.getMonth() + 1, +d, month.getFullYear());
  }],
];

function workingDays(today: Date, count: number): Date {
  let day = plus(today, 0);
  for (let left = Math.min(count, 60); left > 0; ) {
    day = plus(day, 1);
    if (day.getDay() % 6 !== 0) left--;
  }
  return day;
}

/** Every date in plain text, in order, none inside another. */
export function datesIn(text: string, today: Date): DateWords[] {
  const found: DateWords[] = [];
  const taken = new Uint8Array(text.length);
  for (const [patterns, exact] of [[EXACT, true], [RELATIVE, false]] as const) {
    for (const [pattern, read] of patterns) {
      for (const match of text.matchAll(pattern)) {
        const span = { start: match.index, end: match.index + match[0].length };
        if (taken.subarray(span.start, span.end).includes(1)) continue;
        const day = read(match, today);
        if (!day) continue;
        found.push({ ...span, day, exact, sure: /20\d{2}|\d[/-]\d{1,2}[/-]\d/.test(match[0]), odd: false });
        taken.fill(1, span.start, span.end);
      }
    }
  }
  return joined(text, found.sort((a, b) => a.start - b.start));
}

const WEEKDAY = /^(?:(?:next|this|coming) )?(sun|mon|tue|wed|thu|fri|sat)/;

/** "Thursday, January 14" and "Jan 14 (Thu)" are one day said twice, and the date is the one that counts. */
function joined(text: string, dates: DateWords[]): DateWords[] {
  const weekdayOf = ({ start, end, exact }: DateWords) => (exact ? null : WEEKDAY.exec(text.slice(start, end)));
  const one: DateWords[] = [];
  for (const date of dates) {
    const before = one.at(-1);
    const isBeside = before !== undefined && before.exact !== date.exact && /^[ ,(-]{0,3}$/.test(text.slice(before.end, date.start));
    const name = isBeside ? (weekdayOf(before) ?? weekdayOf(date)) : null;
    if (!before || !name) {
      one.push(date);
      continue;
    }
    const { day } = before.exact ? before : date;
    one[one.length - 1] = { start: before.start, end: date.end, day, exact: true, sure: true, odd: day.getDay() !== WEEKDAYS.indexOf(name[1]) };
  }
  return one;
}

export const isoOf = (day: Date): string => isoDay(day);
