import {
  addDays, addMonths, at, DAY, dayStart, DAYS, HOUR, isWeekend, MINUTE, MONTHS, nextWeekday,
} from "./clock";
import { only, SMALL_TALK, wordList } from "./reply";
import type { Repeat, SimTime } from "./types";

export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

export type When = {
  /** The exact moment, if the text names one ("at 5", "in 20 minutes", "tomorrow morning"). */
  at?: SimTime;
  /** Midnight of the day it names, if any. */
  day?: SimTime;
  end?: SimTime;
  repeat?: Repeat;
  part?: PartOfDay;
  explicitDay: boolean;
  explicitTime: boolean;
  /** What's left once every date and time phrase is taken out. Original casing. */
  rest: string;
};

/** Which half of the day a bare "at 7" means. Dinner is never at 7 AM. */
export type Meal = "breakfast" | "brunch" | "lunch" | "dinner";

const PART_HOUR: Record<PartOfDay, number> = { morning: 9, afternoon: 14, evening: 18, night: 20 };

const WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, "forty five": 45, "forty-five": 45,
  "a couple of": 2, "a couple": 2, "a few": 3, half: 0.5, "half a": 0.5, "half an": 0.5,
};
const NUM = String.raw`(\d+(?:\.\d+)?|half an?|a couple(?: of)?|a few|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty[- ]five)`;
const UNIT = String.raw`(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?)`;

const DAY_LONG = "sunday|monday|tuesday|wednesday|thursday|friday|saturday";
/** Short names that are never ordinary words. "sat", "sun" and "wed" need a hint. */
const DAY_SHORT = "mon|tues?|thurs?|thu|fri|weds";
const MONTH = MONTHS.map((m) => (m === "May" ? "may" : `${m.slice(0, 3).toLowerCase()}(?:${m.slice(3).toLowerCase()})?${m === "September" ? "|sept" : ""}`)).join("|");

const dayIndex = (word: string) => DAYS.findIndex((d) => d.toLowerCase().startsWith(word.toLowerCase().slice(0, 3)));
const monthIndex = (word: string) => MONTHS.findIndex((m) => m.toLowerCase().startsWith(word.toLowerCase().slice(0, 3)));
const count = (word: string) => WORDS[word.toLowerCase()] ?? Number(word);

/** Fixed-date holidays people actually plan around. */
function holiday(name: string, now: SimTime): SimTime | undefined {
  const n = name.toLowerCase().replace(/[’']/g, "");
  const year = new Date(now).getUTCFullYear();
  const on = (m: number, d: number) => {
    const t = Date.UTC(year, m, d);
    return t < dayStart(now) ? Date.UTC(year + 1, m, d) : t;
  };
  if (/christmas eve/.test(n)) return on(11, 24);
  if (/christmas/.test(n)) return on(11, 25);
  if (/new years eve|nye/.test(n)) return on(11, 31);
  if (/new years/.test(n)) return on(0, 1);
  if (/valentines/.test(n)) return on(1, 14);
  if (/halloween/.test(n)) return on(9, 31);
  if (/thanksgiving/.test(n)) {
    const fourth = (y: number) => nextWeekday(Date.UTC(y, 10, 22), 4);
    return fourth(year) < dayStart(now) ? fourth(year + 1) : fourth(year);
  }
  return undefined;
}

function calendarDate(month: number, day: number, year: number | undefined, now: SimTime): SimTime | undefined {
  const build = (y: number) => {
    const t = Date.UTC(y, month, day);
    const d = new Date(t);
    return d.getUTCMonth() === month && d.getUTCDate() === day ? t : undefined;
  };
  if (year !== undefined) return build(year < 100 ? 2000 + year : year);
  const thisYear = new Date(now).getUTCFullYear();
  const t = build(thisYear);
  if (t !== undefined && t >= dayStart(now)) return t;
  return build(thisYear + 1);
}

export function parseWhen(input: string, now: SimTime, opts: { meal?: Meal } = {}): When {
  let rest = ` ${input} `;
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(rest);
    if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return m;
  };

  let day: SimTime | undefined;
  let exact: SimTime | undefined;
  let end: SimTime | undefined;
  let repeat: Repeat | undefined;
  let part: PartOfDay | undefined;
  let hour: number | undefined;
  let minute = 0;
  let meridiem: "am" | "pm" | undefined;
  let endHour: number | undefined;
  let endMinute = 0;
  let explicitTime = false;
  let m: RegExpExecArray | null;

  /* repeats */
  if (take(/\b(?:every|each)\s+(?:week ?day|work ?day)s?\b|\bon weekdays\b|\bweekdays\b/i)) repeat = "weekdays";
  else if ((m = take(/\b(?:every|each)\s+(morning|afternoon|evening|night)\b/i))) {
    repeat = "daily";
    part = m[1].toLowerCase() as PartOfDay;
  } else if (take(/\b(?:every ?day|each day|every single day|daily)\b/i)) repeat = "daily";
  else if ((m = take(new RegExp(String.raw`\b(?:every|each)\s+(${DAY_LONG}|${DAY_SHORT}|sat|sun|wed)\b(?:\s+(morning|afternoon|evening|night))?`, "i")))) {
    repeat = "weekly";
    day = nextWeekday(now, dayIndex(m[1]));
    if (m[2]) part = m[2].toLowerCase() as PartOfDay;
  } else if ((m = take(new RegExp(String.raw`\b(?:on\s+)?(${DAY_LONG})s\b(?:\s+(morning|afternoon|evening|night)s?)?`, "i")))) {
    repeat = "weekly";
    day = nextWeekday(now, dayIndex(m[1]));
    if (m[2]) part = m[2].toLowerCase() as PartOfDay;
  } else if (take(/\b(?:every week|each week|weekly|once a week)\b/i)) repeat = "weekly";
  else if (take(/\b(?:every month|each month|monthly|once a month)\b/i)) repeat = "monthly";
  else if (take(/\b(?:every year|each year|yearly|annually)\b/i)) repeat = "yearly";

  /* relative to now */
  if ((m = take(new RegExp(String.raw`\bin\s+an?\s+hour\s+and\s+a\s+half\b`, "i")))) exact = now + 90 * MINUTE;
  else if ((m = take(new RegExp(String.raw`\bin\s+(?:about\s+)?${NUM}\s*${UNIT}\b`, "i")) ?? take(new RegExp(String.raw`\b${NUM}\s*${UNIT}\s+from\s+now\b`, "i")))) {
    const n = count(m[1]);
    const unit = m[2].toLowerCase();
    if (unit.startsWith("s")) exact = now + n * 1000;
    else if (unit.startsWith("min")) exact = now + n * MINUTE;
    else if (unit.startsWith("h")) exact = now + n * HOUR;
    else if (unit.startsWith("mon")) day = dayStart(addMonths(now, Math.max(1, Math.round(n))));
    else day = dayStart(now) + Math.max(1, Math.round(n * (unit.startsWith("w") ? 7 : 1))) * DAY;
  }

  /* days */
  if (day === undefined && exact === undefined) {
    if (take(/\b(?:the\s+)?day after (?:tomorrow|tmrw?|tmw)\b/i)) day = addDays(dayStart(now), 2);
    else if ((m = take(/\b(?:tomorrow|tmrw?|tmw)\b(?:\s+(morning|afternoon|evening|night))?/i))) {
      day = addDays(dayStart(now), 1);
      if (m[1]) part = m[1].toLowerCase() as PartOfDay;
    } else if (take(/\btonight\b|\bthis evening\b/i)) {
      day = dayStart(now);
      part = "night";
    } else if ((m = take(/\bthis (morning|afternoon)\b/i))) {
      day = dayStart(now);
      part = m[1].toLowerCase() as PartOfDay;
    } else if (take(/\blater today\b/i)) exact = Math.ceil((now + 3 * HOUR) / (30 * MINUTE)) * 30 * MINUTE;
    else if (take(/\btoday\b/i)) day = dayStart(now);
    else if (take(/\b(?:by\s+)?(?:the\s+)?end of (?:the\s+)?week\b/i)) {
      day = nextWeekday(now, 5);
      hour = 17;
    } else if (take(/\bnext weekend\b/i)) day = addDays(nextWeekday(addDays(dayStart(now), 1), 1), 5);
    else if (take(/\b(?:this|the|over the|on the)\s+weekend\b/i)) day = isWeekend(now) ? dayStart(now) : nextWeekday(now, 6);
    else if (take(/\bnext week\b/i)) day = nextWeekday(now, 1, true);
    else if (take(/\bnext month\b/i)) day = dayStart(addMonths(now, 1));
    else if (
      (m =
        take(new RegExp(String.raw`\b(?:(?:on|by|for|this|next|coming)\s+)?(?:(this|next)\s+)?(${DAY_LONG}|${DAY_SHORT})\b(?:\s+(morning|afternoon|evening|night))?`, "i")) ??
        take(/\b(?:on|by|for|this|next)\s+(?:(this|next)\s+)?(sat|sun|wed)\b(?:\s+(morning|afternoon|evening|night))?/i) ??
        take(/\b()(sat|sun|wed)\b(?=\s*(?:$|at\b|@|\d))(?:\s+(morning|afternoon|evening|night))?/i))
    ) {
      const target = dayIndex(m[2]);
      // "Next Friday" is the one in the next Monday-to-Sunday week.
      day = /\bnext\b/i.test(m[0])
        ? addDays(nextWeekday(addDays(dayStart(now), 1), 1), (target + 6) % 7)
        : nextWeekday(now, target);
      if (m[3]) part = m[3].toLowerCase() as PartOfDay;
    } else if ((m = take(new RegExp(String.raw`\b(?:(?:on|by)\s+)?(${MONTH})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4})\b)?`, "i")))) {
      day = calendarDate(monthIndex(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined, now);
    } else if ((m = take(new RegExp(String.raw`\b(?:(?:on|by)\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${MONTH})\b`, "i")))) {
      day = calendarDate(monthIndex(m[2]), Number(m[1]), undefined, now);
    } else if ((m = take(/\b(?:(?:on|by)\s+)?(1[0-2]|0?[1-9])\/(3[01]|[12]\d|0?[1-9])(?:\/(\d{4}|\d{2}))?\b/))) {
      day = calendarDate(Number(m[1]) - 1, Number(m[2]), m[3] ? Number(m[3]) : undefined, now);
    } else if ((m = take(/\b(?:(?:on|by)\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/i))) {
      const d = Number(m[1]);
      const n = new Date(now);
      if (d >= 1 && d <= 31) {
        const thisMonth = calendarDate(n.getUTCMonth(), d, n.getUTCFullYear(), now);
        day = thisMonth !== undefined && thisMonth >= dayStart(now) ? thisMonth : dayStart(addMonths(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), Math.min(d, 28)), 1));
      }
    } else if ((m = /(?<!\bfor\s)\b(?:(?:on|by|this)\s+)?(christmas eve|christmas(?: day)?|new year[’']?s eve|nye|new year[’']?s(?: day)?|valentine[’']?s(?: day)?|halloween|thanksgiving)\b/i.exec(rest))) {
      day = holiday(m[1], now);
      if (day !== undefined) rest = rest.replace(m[0], " ");
    }
  }

  /* times */
  if (exact === undefined) {
    const mer = (s?: string) => (s ? (s.toLowerCase().startsWith("a") ? "am" : "pm") : undefined);
    const AP = String.raw`(a\.?m\.?|p\.?m\.?)`;
    if (
      (m =
        take(new RegExp(String.raw`\b(?:from|between)\s+(\d{1,2})(?::(\d{2}))?\s*${AP}?\s*(?:-|–|—|to|and|until|till|til)\s*(\d{1,2})(?::(\d{2}))?\s*${AP}?(?![\d%/])`, "i")) ??
        take(new RegExp(String.raw`\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*${AP}?\s*(?:-|–|—|to|until|till|til)\s*(\d{1,2})(?::(\d{2}))?\s*${AP}(?![\d%/])`, "i")) ??
        take(/\b(?:at\s+)?(\d{1,2}):(\d{2})()\s*(?:-|–|—|to|until|till|til)\s*(\d{1,2})(?::(\d{2}))?()(?![\d%/])/i))
    ) {
      hour = Number(m[1]);
      minute = Number(m[2] || 0);
      meridiem = mer(m[3]) ?? mer(m[6]);
      endHour = Number(m[4]);
      endMinute = Number(m[5] || 0);
      // "11 to 1pm": the first half of the range is still morning.
      if (!m[3] && mer(m[6]) === "pm" && hour % 12 > endHour % 12) meridiem = "am";
      explicitTime = true;
    } else if ((m = take(new RegExp(String.raw`\b(?:(?:at|by|around|about|before|after|for)\s+|@\s*)?(\d{1,2})[:.](\d{2})\s*${AP}?(?![\d%/])(?:\s*ish)?`, "i")))) {
      hour = Number(m[1]);
      minute = Number(m[2]);
      meridiem = mer(m[3]);
      explicitTime = true;
    } else if ((m = take(new RegExp(String.raw`(?:\b(?:at|by|around|about|before|after)\s+|@\s*)?\b(\d{1,2})\s*${AP}(?![a-z])(?:\s*ish)?`, "i")))) {
      hour = Number(m[1]);
      meridiem = mer(m[2]);
      explicitTime = true;
    } else if ((m = take(/\b(?:at\s+)?(half past|quarter past|quarter to)\s+(\d{1,2})\b/i))) {
      const word = m[1].toLowerCase();
      hour = Number(m[2]);
      if (word === "half past") minute = 30;
      else if (word === "quarter past") minute = 15;
      else {
        hour = hour === 1 ? 12 : hour - 1;
        minute = 45;
      }
      explicitTime = true;
    } else if ((m = take(/(?:\b(?:at|around)\s+|@\s*)(\d{1,2})(?:\s*(?:o[’']?clock|ish))?(?![\d%$:/.]|\s*(?:percent|people|dollars|bucks))\b/i) ?? take(/\b(\d{1,2})\s*(?:o[’']?clock|ish)\b/i))) {
      hour = Number(m[1]);
      explicitTime = true;
    } else if (take(/\b(?:at\s+)?(?:noon|midday)\b/i)) {
      hour = 12;
      meridiem = "pm";
      explicitTime = true;
    } else if (take(/\b(?:at\s+)?midnight\b/i)) {
      hour = 12;
      meridiem = "am";
      explicitTime = true;
      day = addDays(day ?? dayStart(now), 1);
    } else if (take(/\b(?:by\s+|at\s+)?(?:the\s+)?(?:end of (?:the\s+)?day|eod|cob)\b/i)) hour = 17;
    else if (take(/\bfirst thing(?: in the morning)?\b/i)) hour = 8;
    else if (take(/\bafter work\b/i)) hour = 18;
    else if (take(/\bbefore (?:bed|i (?:go to )?sleep)\b/i)) hour = 22;
    else if (take(/\bafter lunch\b/i)) {
      hour = 13;
      minute = 30;
    } else if (take(/\bbefore lunch\b/i)) {
      hour = 11;
      minute = 45;
    } else if (take(/\bat lunch(?:time)?\b/i)) {
      hour = 12;
      minute = 30;
    }
    if ((m = take(/\b(?:in the|at)\s+(morning|afternoon|evening|night)\b/i))) part = m[1].toLowerCase() as PartOfDay;
    if (hour !== undefined && (hour > 24 || minute > 59)) {
      hour = undefined;
      explicitTime = false;
    }
  }

  const explicitDay = day !== undefined;

  /* put the pieces together */
  if (exact === undefined && (hour !== undefined || part !== undefined)) {
    const base = day ?? dayStart(now);
    const isToday = base === dayStart(now);
    const h = hour === undefined ? PART_HOUR[part!] : to24(hour, meridiem, part, opts.meal, { now, base, minute, free: !repeat && (!explicitDay || isToday) });
    exact = at(base, h, hour === undefined ? 0 : minute);
    if (endHour !== undefined) {
      let e = to24(endHour, undefined, undefined, undefined, { now, base, minute: endMinute, free: false });
      while (at(base, e, endMinute) <= exact && e + 12 <= 24) e += 12;
      end = at(base, e % 24, endMinute);
      if (end <= exact) end = exact + HOUR;
    }
    if (exact <= now) {
      if (repeat === "weekly" && explicitDay) exact = addDays(exact, 7);
      else if (!explicitDay) exact = addDays(exact, 1);
    }
    if (repeat === "weekdays") while (isWeekend(exact)) exact = addDays(exact, 1);
    day = dayStart(exact);
  }

  return {
    at: exact,
    day: day ?? (exact !== undefined ? dayStart(exact) : undefined),
    end,
    repeat,
    part,
    explicitDay,
    explicitTime: explicitTime || (exact !== undefined && hour === undefined && part === undefined),
    rest: tidy(rest),
  };
}

/** The moment to use when the text names a day but no hour, or a repeat and nothing else. */
export function resolveMoment(when: When, now: SimTime): SimTime | undefined {
  if (when.at !== undefined) return when.at;
  if (when.day !== undefined) {
    const nine = at(when.day, 9);
    return nine > now ? nine : Math.ceil((now + HOUR) / (30 * MINUTE)) * 30 * MINUTE;
  }
  if (when.repeat) return at(addDays(now, 1), 9);
  return undefined;
}

const HOURS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";

/** "Seven thirty" and "eight-ish" in digits. For a text that's only a time: anywhere else "one" is just a word. */
export const inDigits = (s: string) =>
  s
    .replace(new RegExp(`\\b(${HOURS})[\\s-]+(fifteen|thirty|forty[\\s-]?five)\\b`, "gi"), (_, h: string, m: string) => `${WORDS[h.toLowerCase()]}:${/^fif/i.test(m) ? 15 : /^thi/i.test(m) ? 30 : 45}`)
    .replace(new RegExp(`\\b(${HOURS})\\b(?=[\\s-]*(?:$|[?.!,]|ish\\b|o[’']?clock\\b|[ap]\\.?m\\b|please\\b|then\\b|instead\\b))`, "gi"), (h) => String(WORDS[h.toLowerCase()]))
    .replace(/(\d)[\s-]*ish\b/gi, "$1ish");

/**
 * The time in a text that is an answer and nothing more. "Lunch with Sam
 * tomorrow at 1" has a time in it too, but it's a lunch. `about` is what else
 * they might say while still talking about the same thing.
 */
export function timeOnly(raw: string, now: SimTime, about: Iterable<string> | string = "", opts: { meal?: Meal } = {}): When | null {
  // "In 10" is ten minutes. "Morning" on its own is a time of day.
  const text = inDigits(raw)
    .replace(/^(\W*(?:\w+[, ]+)?in (?:about )?\d+)(\W*)$/i, "$1 minutes$2")
    .replace(/^(\W*)(?:the )?(morning|afternoon|evening|night)(\W*)$/i, "$1in the $2$3");
  let when = parseWhen(text, now, opts);
  if (when.at === undefined && when.day === undefined && !when.repeat) {
    // "5", "7:30" and "half an hour" only make sense as an answer to "when?".
    const bare = /^\D*?(\d{1,2}(?::\d{2})?)(?:ish)?\D*$/.exec(text);
    when = parseWhen(bare && !/\b(?:minutes?|mins?|hours?|hrs?|days?|weeks?|people|of us)\b/i.test(text) ? text.replace(bare[1], `at ${bare[1]}`) : `in ${text}`, now, opts);
  }
  if (when.at === undefined && when.day === undefined && !when.repeat) return null;
  return only(when.rest, new Set([...SMALL_TALK, ...wordList(about)])) ? when : null;
}

function to24(
  h: number,
  mer: "am" | "pm" | undefined,
  part: PartOfDay | undefined,
  meal: Meal | undefined,
  ctx: { now: SimTime; base: SimTime; minute: number; free: boolean },
): number {
  if (mer === "am") return h % 12;
  if (mer === "pm") return (h % 12) + 12;
  if (h === 0 || h > 12) return h % 24;
  if (part === "morning") return h % 12 === 0 ? 12 : h;
  if (part) return (h % 12) + 12;
  if (meal === "dinner") return (h % 12) + 12;
  if (meal === "lunch" || meal === "brunch") return h >= 9 && h <= 11 ? h : (h % 12) + 12;
  if (meal === "breakfast") return h >= 5 && h <= 11 ? h : (h % 12) + 12;
  // Today, "at 8" means the next 8 o'clock you'd be awake for.
  if (ctx.free) {
    if (h >= 6 && h < 12 && at(ctx.base, h, ctx.minute) > ctx.now) return h;
    if (at(ctx.base, (h % 12) + 12, ctx.minute) > ctx.now) return (h % 12) + 12;
  }
  return h >= 7 && h <= 11 ? h : (h % 12) + 12;
}

/** Remove the prepositions a date leaves behind: "call mom on  at" becomes "call mom". */
function tidy(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim()
    .replace(/(?:\s+(?:on|at|by|for|from|of|starting|beginning|and|,))+$/i, "")
    .replace(/^(?:(?:on|at|by|and|,)\s+)+/i, "")
    .replace(/[\s,]+$/, "")
    .trim();
}

/** Party size: "for 4", "table for two", "4 people", "party of 6", "me and jake". */
export function parseParty(input: string): number | undefined {
  const s = input.toLowerCase();
  const num = (w: string) => WORDS[w] ?? Number(w);
  const N = "(\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
  const m =
    new RegExp(`\\bparty of ${N}\\b`).exec(s) ??
    new RegExp(`\\b${N}\\s+(?:people|ppl|persons?|guests|adults|of us|friends)\\b`).exec(s) ??
    new RegExp(`\\b(?:table|dinner|lunch|brunch|breakfast|reservation|booking|spot|seats?|drinks|room)\\s+for\\s+${N}\\b(?!\\s*(?:am|pm|:))`).exec(s) ??
    new RegExp(`\\bfor ${N}\\b(?!\\s*(?:am|pm|:|o[’']?clock|days?|weeks?|hours?|minutes?|mins?|\\/))`).exec(s);
  if (m) {
    const n = num(m[1]);
    return n >= 1 && n <= 200 ? n : undefined;
  }
  if (/\b(?:just me|table for one|for one|solo|by myself)\b/.test(s)) return 1;
  if (/\bdate night\b|\b(?:me and|with) (?:my )?(?:girlfriend|boyfriend|wife|husband|partner)\b/.test(s)) return 2;
  const withNames = /\b(?:me|us)?\s*(?:and|with)\s+([a-z]+(?:(?:,\s*|\s+and\s+)[a-z]+)*)\b/.exec(s);
  if (withNames && /\b(jake|sam|ana|mom|dad|priya|tom)\b/.test(withNames[1])) {
    return 1 + withNames[1].split(/,\s*|\s+and\s+/).length;
  }
  return undefined;
}

