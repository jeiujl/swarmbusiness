import { type Rule, anyOf, findFirst, toNumber } from "./match";
import type { PlainText, Span } from "./text";
import type { TimeWish } from "./types";

const WEEKDAYS: Record<string, number> = {
  ...{ sun: 0, sunday: 0, domingo: 0, mon: 1, monday: 1, lunes: 1 },
  ...{ tue: 2, tues: 2, tuesday: 2, martes: 2, wed: 3, weds: 3, wednesday: 3, miercoles: 3 },
  ...{ thu: 4, thur: 4, thurs: 4, thursday: 4, jueves: 4, fri: 5, friday: 5, viernes: 5 },
  ...{ sat: 6, saturday: 6, sabado: 6 },
};
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DAY = `(?:${Object.keys(WEEKDAYS).join("|")})s?`;
const DAYS = `(${DAY}(?: (?:or |and |o |y |to |through |a )?${DAY})*)`;
const SOON =
  "(today|tonight|tomorrow|this morning|this afternoon|this evening|hoy|esta tarde|esta noche)";
const HOUR = "(\\d{1,2}(?::\\d\\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|noon)";
const NOT_A_DURATION = "(?! (?:years?|months?|weeks?|days?|hours?|minutes?|miles?|percent|of|or|people))";
const PART = "(mornings?|afternoons?|evenings?|mananas|tardes)";

/** What people say around a day when they mean "come then", not "it happened then". */
const ASKING = `(?:anything|any openings?|openings?|availability|available|free|open|appointment|cita|come|come out|come by|get in|get me in|get us in|get it in|fit me in|fit us in|squeeze me in|see me|see us|bring it in|stop by|swing by|schedule|book|walk ?through|walk it|meet|visit|how about|what about|prefer|disponible|algo|venir|(?:can|could|have|need|send|get|is) (?:someone|somebody|anyone|anybody|yall|you|they))`;
const SUITS =
  "(?:works?|is best|are best|is better|are better|would be \\S+|would work|is good|are good|is fine|are fine|if possible|preferred|only|please|\\?)";

/** Where most times belong to the story, one only counts next to a word about meeting or calling. */
const VISIT =
  "(?:walk ?through|walk it|come look|come by|come out|meet|visit|free|available|call|call me|text me|reach me|try me|were up|im up|im home|llameme|marqueme)";

interface Rules {
  days: readonly Rule[];
  soon: readonly Rule[];
  from: readonly Rule[];
  until: readonly Rule[];
  part: readonly Rule[];
}

const EVERYWHERE: Rules = {
  days: [
    `${ASKING} .. ${DAYS}`,
    `${ASKING} ${DAYS}`,
    `${DAYS}(?: ${PART})? ${SUITS}`,
    `${DAYS} (?:after|before) ${HOUR}`,
    "(any day|(?:any )?weekdays?|entre semana|weekends?)",
  ],
  soon: [`${ASKING} .. ${SOON}`, `${ASKING} ${SOON}`, `(?:anybody|anyone|someone|somebody) ${SOON}`, `${SOON} ${SUITS}`],
  from: [
    `(?:after|past|despues de las?) ${HOUR}(?: (am|pm))?${NOT_A_DURATION}`,
    `(?:get off|off work|get home|home|salgo|out of work) .. (?:at|a las?) ${HOUR}(?: (am|pm))?`,
  ],
  until: [`(?:before|till|until|hasta las?|antes de las?) (?:about )?${HOUR}(?: (am|pm))?${NOT_A_DURATION}`],
  part: [
    `(?:prefer|only|any|weekday|ideally|por las?) ${PART}`,
    `${PART} ${SUITS}`,
    `${DAY} ${PART}`,
  ],
};
const VISITS_ONLY: Rules = {
  days: [`${VISIT} .. ${DAYS}`, `${VISIT} ${DAYS}`],
  soon: [`${VISIT} .. ${SOON}`, `${VISIT} ${SOON}`],
  from: EVERYWHERE.from.map((rule) => `${VISIT} ${rule}`),
  until: EVERYWHERE.until.map((rule) => `${VISIT} ${rule}`),
  part: [`${VISIT} (?:me )?(?:in the |any |por las? )?${PART}`],
};
const DEADLINE = [
  `(?:before|by|antes del?) (?:this |next |el )?(${DAY})`,
  `before (?:my|our|the|a|an|her|his) (?:\\w+ )?(?:party|wedding|event|meeting|reunion|birthday|trip|inspection|guests) (?:is |are )?(?:this |next |on |come |here )*(${DAY})`,
];

/** "wed or thurs" is two days, "mon wed" (typed Mon-Wed) and "monday through friday" are a stretch. */
function readDays(words: string): number[] {
  if (/^(any day|entre semana|(any )?weekdays?)$/.test(words)) return [1, 2, 3, 4, 5];
  if (/^weekends?$/.test(words)) return [6, 0];
  const days = words.split(" ").flatMap((word) => WEEKDAYS[word] ?? WEEKDAYS[word.replace(/s$/, "")] ?? []);
  const isStretch = days.length === 2 && !/ (or|and|o|y) /.test(words) && days[0] < days[1];
  return isStretch
    ? Array.from({ length: days[1] - days[0] + 1 }, (_, i) => days[0] + i)
    : [...new Set(days)];
}

/** "3" is three in the afternoon to anybody who runs a business. */
function readHour(word: string, half?: string): number {
  if (word === "noon") return 12;
  const [hour, minute = 0] = word.split(":").map(toNumber);
  const isAfternoon = half === "pm" || (!half && hour >= 1 && hour < 8);
  return (isAfternoon && hour < 12 ? hour + 12 : hour) + minute / 60;
}

function sayHour(hour: number): string {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  const minute = minutes ? `:${String(minutes).padStart(2, "0")}` : "";
  return `${whole % 12 || 12}${minute} ${whole < 12 ? "AM" : "PM"}`;
}

function sayDays(days: readonly number[]): string {
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return "Weekdays";
  if (days.length > 2) return `${DAY_NAMES[days[0]]} to ${DAY_NAMES[days[days.length - 1]]}`;
  if (days.length === 2 && days.includes(0) && days.includes(6)) return "Weekend";
  return days.map((day) => DAY_NAMES[day]).join(" or ");
}

const PARTS: [RegExp, Pick<TimeWish, "fromHour" | "untilHour"> & { label: string }][] = [
  [/^(morning|manana)/, { untilHour: 12, label: "mornings" }],
  [/^(afternoon|tarde)/, { fromHour: 12, label: "afternoons" }],
  [/^evening/, { fromHour: 17, label: "evenings" }],
];

/** When they want somebody to come, if they said. Times that belong to the story are left alone. */
export function findWish(
  text: PlainText,
  /** The trade hears many times that have nothing to do with a visit. See `Trade.storyTimes`. */
  storyTimes = false,
): TimeWish | undefined {
  const rules = storyTimes ? VISITS_ONLY : EVERYWHERE;
  const spans: Span[] = [];
  const labels: string[] = [];
  const wish: Omit<TimeWish, "label" | "spans"> = {};

  const deadline = findFirst(text, DEADLINE);
  const promised = /\b(before|by) then\b/.test(text.plain) && findFirst(text, [`(${DAY})`]);
  const due = deadline ?? (promised || undefined);
  if (due) {
    [wish.beforeWeekday] = readDays(due.groups[0] ?? "");
    labels.push(`Before ${DAY_NAMES[wish.beforeWeekday]}`);
    spans.push(due.span);
  }

  const soon = findFirst(text, rules.soon);
  const days = due || soon ? undefined : findFirst(text, rules.days);
  if (soon) {
    const said = soon.groups.find(Boolean) ?? "";
    wish.inDays = said === "tomorrow" ? 1 : 0;
    labels.push(said === "tomorrow" ? "Tomorrow" : "Today");
    spans.push(soon.span);
  } else if (days) {
    wish.weekdays = readDays(days.groups.find(Boolean) ?? "");
    labels.push(sayDays(wish.weekdays));
    spans.push(days.span);
  }

  const from = findFirst(text, rules.from);
  const until = findFirst(text, rules.until);
  const part = findFirst(text, rules.part);
  if (from) {
    wish.fromHour = readHour(from.groups[0] ?? "", from.groups[1]);
    labels.push(`after ${sayHour(wish.fromHour)}`);
    spans.push(from.span);
  }
  if (until) {
    const isBedtime = /\bup (till|until)\b/.test(text.plain);
    wish.untilHour = readHour(until.groups[0] ?? "", until.groups[1] ?? (isBedtime ? "pm" : undefined));
    labels.push(`before ${sayHour(wish.untilHour)}`);
    spans.push(until.span);
  }
  if (part && !from && !until) {
    const said = part.groups.findLast(Boolean) ?? "";
    const [, hours] = PARTS.find(([pattern]) => pattern.test(said)) ?? PARTS[0];
    wish.fromHour = hours.fromHour;
    wish.untilHour = hours.untilHour;
    labels.push(hours.label);
    spans.push(part.span);
  }

  if (labels.length === 0) return undefined;
  const label = labels.join(", ");
  return { ...wish, label: label.charAt(0).toUpperCase() + label.slice(1), spans };
}

/** "today", "asap" and the like, or "no rush": how soon they say they need it. */
export const URGENT: readonly Rule[] = [
  anyOf("asap emergency urgent urgently immediately emergencia urgente ahorita"),
  "right (?:now|away)",
  "as soon as (?:possible|yall can|you can)",
  "(?:quick|quickly|fast) as (?:you|yall) can",
  "(?:need|want|get|come|anyone|anybody|someone|somebody|in|out|here) .. (?:today|tonight)",
  "(?:anyone|anybody|someone|somebody|in|out|here) (?:today|tonight)",
  "lo antes posible",
];
export const NO_RUSH: readonly Rule[] = [
  "(?:not|isnt|no) (?:an? )?(?:emergency|urgent|rush|hurry)",
  "no (?:rush|hurry|prisa|es urgente)",
  "whenever(?: you| yall)?",
  "just (?:looking|curious|wondering|shopping|pricing)",
  "(?:some ?time|eventually|down the road|in the spring|next month|next year)",
];
