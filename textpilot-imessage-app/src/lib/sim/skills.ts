import { planById, yearlyTotal } from "@/content/pricing";
import { SITE } from "@/content/site";
import {
  addDays, at, DAY, dayDiff, DAYS, dayStart, fmtDate, fmtDay, fmtSpoken, fmtTime, HOUR, MINUTE, nextOccurrence, partOfDay, sameDay, sayAt, sayDay, sayDuration, sayRepeat, weekday,
} from "./clock";
import { CONTACTS, CUISINE_WORDS, findContact, SCENARIOS } from "./data";
import { ask, card, nextUp, offer, patch, plural, react, remember, say, setEvent, setNudge, setTask, skip, spell } from "./kit";
import { LEAD_IN, NEGATED, only, readFor, readReply, SMALL_TALK, wordList, type Pass, type Said } from "./reply";
import { agendaItems, bookingCard, cancelFlight, draft, dueToSend, freeSlot, lastBody, moveCall, subjectOf, table, weatherFor } from "./scenarios";
import { capitalize, cleanForTitle, curl, joinNames, lowerFirst, money, pick, sayMoney, slug, toFact, toSecondPerson, toTitle } from "./text";
import type { Ask, CalendarEvent, MealKind, Nudge, Repeat, SimTime, Step, World } from "./types";
import { parseParty, parseWhen, resolveMoment, timeOnly, type When } from "./when";
import { conflict, event, eventsOn, memory, nudge } from "./world";

/*
 * Everything the assistant can do beyond the six presets. Each skill looks at
 * the visitor's text and either answers or returns null to let the next one try.
 *
 * t:    lower-cased, shorthand expanded, polite openers removed. For matching.
 * raw:  what they typed, same openers removed. For titles and messages.
 * said: both of those and the openers, for telling a yes from a no.
 */
export type Skill = (w: World, t: string, raw: string, said: Said) => Step[] | null;

const NAME = "[A-Z][\\p{L}’'-]+";
const FAMILY = ["mom", "dad"];
const PEOPLE = new RegExp(`\\b(?:${CONTACTS.map((c) => c.name.split(" ")[0].toLowerCase()).filter((n) => !FAMILY.includes(n)).join("|")})\\b`, "g");
const CALENDAR = /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|january|february|april|june|july|august|september|october|november|december|(?:march|may)(?=\s+\d))\b/g;

/** Capitalise people and days typed in lower case: "call mom friday" reads "Call Mom Friday". */
export const properNames = (s: string) =>
  s
    .replace(/\b(called|named)\s+(\p{Ll}[\p{L}'’-]*)/gu, (_, v: string, n: string) => `${v} ${capitalize(n)}`)
    .replace(PEOPLE, capitalize)
    .replace(CALENDAR, capitalize)
    .replace(/(?<!\b(?:my|your|his|her|their|our)\s)\b(?:mom|dad)\b/g, capitalize);

export const title = (s: string) => properNames(toTitle(s));
const NAMES_FIRST = new RegExp(`^(?:I\\b|[A-Z]{2}|(?:${[...CONTACTS.map((c) => c.name.split(" ")[0]), ...DAYS].join("|")})\\b)`);
/** "Call Mom" in the middle of a sentence. Titles start with a verb, so only a name or a day keeps its capital. */
export const asAction = (s: string) => (!s || NAMES_FIRST.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/* --------------------------------------------------------- amounts of time */

const HOW_MANY: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, "forty five": 45, "forty-five": 45, "a couple": 2, "a couple of": 2, "a few": 3, half: 0.5, "half a": 0.5, "half an": 0.5 };
const AMOUNT = "(\\d+(?:\\.\\d+)?|half an?|a couple(?: of)?|a few|an?|one|two|three|five|ten|fifteen|twenty|thirty|forty[- ]five)";
const UNIT = "(min(?:ute)?s?|hours?|hrs?|days?)";
const span = (n: string, unit: string, more?: string) =>
  ((HOW_MANY[n.toLowerCase()] ?? Number(n)) + (more ? 0.5 : 0)) * (/^d/i.test(unit) ? DAY : /^h/i.test(unit) ? HOUR : MINUTE);

const SHIFT = new RegExp(
  `^${LEAD_IN}(?:(?:make|move|push|shift|bump|slide|delay|set|bring|put)(?: (?:it|that|this))?(?: (back|up|forward|out))?(?: by)? )?${AMOUNT} ${UNIT}( and a half)?(?: (later|earlier|sooner|back|forward|up|before that|after that))?$`,
);
const NUDGED = new RegExp(`^${LEAD_IN}(?:(?:make|move|push) (?:it|that|this) )?(?:a (?:bit|little|touch) |slightly )?(later|earlier|sooner|back)(?: (?:please|on))*$`);

/** "An hour later", "push it back 30 minutes", "a bit earlier": how far, and which way. */
function shiftIn(t: string): number | undefined {
  const m = SHIFT.exec(t);
  const way = m && (m[1] ?? m[5]);
  if (m && way) return (/^(?:up|forward|earlier|sooner|before that)$/.test(way) ? -1 : 1) * span(m[2], m[3], m[4]);
  const little = /\b(?:bit|little|touch|slightly|make|move|push)\b/.test(t) ? NUDGED.exec(t) : null;
  return little ? (/^(?:earlier|sooner)$/.test(little[1]) ? -30 : 30) * MINUTE : undefined;
}

const ANCHOR = new RegExp(`^(?:(?:right|just|shortly) )?(?:${AMOUNT} ${UNIT} )?(before|after)(?:hand)?(?: (.+))?$`, "i");
const THAT = /^(?:it|that|this|then|it starts|it's over|the (?:call|meeting|event))$/i;

/** "10 minutes before my 3pm", "after the call", "beforehand": a moment tied to something on the calendar. */
function anchored(w: World, phrase: string): { at: SimTime; event: CalendarEvent } | undefined {
  const m = ANCHOR.exec(phrase.trim().replace(/[\s.!?]+$/, "").replace(/[’]/g, "'"));
  if (!m) return undefined;
  const [, n, unit, side, what] = m;
  const e = !what || THAT.test(what) ? (lastEvent(w) ?? (what ? findEvent(w, what) : undefined)) : n || /\bmy\b|^the\b/i.test(what) ? findEvent(w, what) : undefined;
  if (!e) return undefined;
  const early = /^before/i.test(side);
  const gap = n ? span(n, unit) : (early ? 10 : 5) * MINUTE;
  const moment = early ? e.start - gap : e.end + gap;
  return moment > w.now ? { at: moment, event: e } : undefined;
}

/* ------------------------------------------------------------- reminders */

export function setReminder(w: World, name: string, when: { at: SimTime; repeat?: Repeat }): Step[] {
  const key = `r-${slug(name) || "reminder"}`;
  const { at: t, repeat } = when;
  const lead = repeat ? `Okay. ${sayRepeat(repeat, t)} at ${fmtTime(t, "short")}, starting ${sayDay(at(t, 9), w.now)}.` : `Okay. I’ll text you ${sayAt(t, w.now)}.`;
  return [
    setNudge({ key, title: name, at: t, repeat, status: "scheduled" }),
    card({ kind: "reminder", title: name, at: t, repeat, state: "set" }, key),
    say(lead),
    ask({ id: "reminder-set", key, title: name, at: t }),
    offer(...(t - w.now <= 3 * DAY ? [`Skip ahead to ${sameDay(t, w.now) ? fmtTime(t, "short") : `${sayDay(at(t, 9), w.now)}`}`] : []), ...nextUp(w, null, 2)),
  ];
}

const LIST_NUDGES = /^(?:(?:what|which|how many)(?: other)? (?:reminders?|nudges?|alarms?|timers?)\b|what (?:are|were) (?:my|the|all my) (?:other )?(?:reminders|nudges|alarms|timers)\b|what(?:'s| is| do i have)(?: my)? (?:reminder|set|coming up from you)\b|what (?:reminders? )?did you set\b|(?:show|list|see|check|read)(?: me)?(?: all)?(?: of)?(?: my| the)? (?:reminders?|nudges?|alarms?)\b|(?:my |any )?(?:reminders|nudges|alarms)\??$|what (?:are|will) you (?:going to )?(?:remind|nudge|text|ping)(?:ing)? me\b|(?:do i have|have i got|are there) any (?:reminders?|nudges?|alarms?)\b)/;

/** "What reminders do I have?" */
export const listNudges: Skill = (w, t) => {
  if (!LIST_NUDGES.test(t)) return null;
  const items = w.nudges.filter((n) => n.status === "scheduled" || n.status === "watching").sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  if (!items.length) return [say("None right now. Give me something to keep an eye on."), ask(null), offer("Remind me to call Mom at 6", ...nextUp(w, null, 2))];
  const line = (n: Nudge) => `${n.title}, ${n.at === undefined ? lowerFirst(n.trigger ?? "when it happens") : `${dayInList(n.at, w.now)} at ${fmtTime(n.at, "short")}`}`;
  return [
    card({ kind: "facts", title: "What I’ll text you about", items: items.slice(0, 8).map(line) }, "nudges"),
    say(items.length === 1 ? "Just the one." : `${capitalize(spell(items.length))} of them. Say “cancel” and any of it goes.`),
    ask(null),
    offer(...nextUp(w, null, 3)),
  ];
};

const DROP_NUDGE = new RegExp(
  `^${LEAD_IN}(?:(?:don't|do not|stop|no need to|you (?:don't|do not) (?:have|need) to) (?:remind|nudge|ping|alert)(?:ing)? me|(?:i )?(?:don't|do not|no longer) (?:need|want) (?:a |the |that |any )?(?:reminder|nudge|alarm)s?)\\b(?: any ?more)?(?: (?:to|about|for|of))?(?: (.+))?$`,
);
const active = (w: World) => w.nudges.filter((n) => n.status === "scheduled" || n.status === "watching");

/** The nudge a phrase is about. Small words don't count: "with Sam" is in half of them. */
function findNudge(w: World, phrase: string): Nudge | undefined {
  const words = phrase.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !SMALL.has(x));
  return active(w).find((n) => words.some((x) => n.title.toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(x)));
}
const SMALL = new Set(["the", "my", "and", "for", "with", "from", "about", "that", "this", "them", "your", "our", "reminder", "nudge", "alarm", "any", "anymore", "more", "off", "out"]);

const DROP_BRIEFING = new RegExp(`^${LEAD_IN}(?:(?:stop|cancel|end|kill|pause|delete|turn off|switch off|no more|(?:don't|do not) (?:send|give) me|i (?:don't|do not) want)(?: sending)?(?: me)?)(?: (?:the|my|those|these|any|a))?(?: (?:more|daily|morning|weekday|every ?day))* (?:briefings?|summar(?:y|ies)|rundowns?)\\b`);

/** "Don't remind me about the bins" has "remind me" in it, and means the opposite. */
export const dropNudge: Skill = (w, t) => {
  if (DROP_BRIEFING.test(t)) {
    const daily = nudge(w, "briefing");
    if (daily?.status === "scheduled") return cancelNudge(w, daily);
    return [say("There’s no daily briefing set, so nothing’s coming."), ask(null), offer("What’s on my calendar today?", ...nextUp(w, null, 2))];
  }
  const m = DROP_NUDGE.exec(t);
  if (!m) return null;
  const about = (m[1] ?? "").replace(/\b(?:any ?more|please|thanks|it|that|this)\b/g, " ").trim();
  const n = about ? findNudge(w, about) : active(w).findLast((x) => !x.seeded);
  if (!n) return [say(about ? "There’s no reminder for that, so you won’t hear from me about it." : "Nothing’s set, so you won’t hear from me."), ask(null), offer(...nextUp(w, null, 3))];
  return cancelNudge(w, n);
};

const cancelNudge = (w: World, n: Nudge): Step[] => [
  { do: "nudge-status", key: n.key, status: "cancelled" },
  ...(w.messages.some((m) => m.kind === "card" && m.key === n.key && m.card.kind === "reminder") ? [patch(n.key, { state: "cancelled" })] : []),
  say(`Cancelled “${n.title}”.`),
  ask(null),
  offer(...nextUp(w, null, 3)),
];

const REMIND = /\b(?:remind me|nudge me|ping me|alert me|give me a (?:nudge|reminder)|don't let me forget)\b/;

export const reminders: Skill = (w, t, raw) => {
  const wake = /^wake me(?: up)?\b/.test(t);
  const timer = /\b(?:set|start)?\s*(?:a |an )?(?:timer|countdown)\b/.test(t) && /\btimer|countdown\b/.test(t);
  const make = /^(?:set|create|add|make|new)\s+(?:me\s+)?(?:a |an )?(?:reminder|alarm)\b|^reminder\b|^alarm\b/.test(t);
  const textMe = /^(?:text|message|tell) me\b/.test(t) && /\b(?:at|in|when|tomorrow|tonight|every|on)\b/.test(t) && !/\bjoke|about yourself\b/.test(t);
  if (!REMIND.test(t) && !wake && !timer && !make && !textMe) return null;

  if (timer) {
    const m = /(\d+(?:\.\d+)?|an?|half an?|one|two|three|five|ten|fifteen|twenty|thirty)\s*(?:-\s*)?(minutes?|mins?|min|hours?|hrs?|h|seconds?|secs?)\b/.exec(t);
    if (!m) return [say("How long?"), ask({ id: "reminder-when", title: "Timer" }), offer("In 5 minutes", "In 20 minutes", "In an hour")];
    const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5, one: 1, two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 } as Record<string, number>)[m[1]] ?? Number(m[1]);
    const ms = m[2].startsWith("s") ? MINUTE : n * (m[2].startsWith("h") ? HOUR : MINUTE);
    const length = sayDuration(ms);
    const name = `Timer, ${length}`;
    return [
      setNudge({ key: "timer", title: name, at: w.now + ms, status: "scheduled" }),
      say(`${capitalize(length)}, starting now. Stay on this page and it’ll really go off.`),
      ask({ id: "reminder-set", key: "timer", title: name, at: w.now + ms }),
      offer(`Skip ahead to ${fmtTime(w.now + ms, "short")}`, "Cancel the timer"),
    ];
  }

  const body = raw
    .replace(/^.*?\b(?:remind me|nudge me|ping me|alert me|give me a (?:nudge|reminder)|don[’']?t let me forget|(?:text|message|tell) me)\b[\s,:]*/i, "")
    .replace(/^(?:set|create|add|make|new)\s+(?:me\s+)?(?:an?\s+)?(?:reminder|alarm)\b[\s,:]*/i, "")
    .replace(/^(?:reminder|alarm)\b[\s,:]*/i, "")
    .replace(/^wake me(?: up)?\b\s*/i, "")
    .replace(/^for\s+/i, "at ");

  // "10 minutes before my 3pm", "after the call to email Tom": tied to something on the calendar.
  const tied = /^(?:to\s+(.+?)\s+)?((?:(?:right|just|shortly)\s+)?(?:\S+(?:\s+an?)?\s*(?:minutes?|mins?|hours?|hrs?|days?)\s+)?(?:before|after)(?:hand)?\b.*?)(?:\s+to\s+(.+))?$/i.exec(body.replace(/[\s.!?]+$/, ""));
  const spot = tied && anchored(w, tied[2].replace(/(\d)(min|hour|hr|day)/i, "$1 $2"));
  if (spot) return setReminder(w, tied[1] || tied[3] ? title(tied[1] ?? tied[3]) : spot.event.title, { at: spot.at });

  // "Remind me when I get home to water the plants": waits on something other than the clock.
  const trigger = /^(?:to\s+(.+?)\s+)?((?:when|as soon as|once|next time)\s+i(?:'m| am|’m)?\s+(?:get|leave|arrive|am|at|reach|finish|land|wake|see|go|back)?\b[^,]*?)(?:,|\s+to\s+(.+)|$)/i.exec(body);
  if (trigger && !/\d/.test(trigger[2])) {
    const what = trigger[1] ?? trigger[3];
    if (what) {
      const name = title(what);
      const cue = curl(capitalize(toSecondPerson(trigger[2].trim())));
      return [
        setNudge({ key: `r-${slug(name)}`, title: name, trigger: cue, status: "watching" }),
        card({ kind: "reminder", title: name, trigger: cue, state: "set" }, `r-${slug(name)}`),
        say(`Okay. ${cue}, I’ll text you.`),
        ask(null),
        offer(...nextUp(w, null, 3)),
      ];
    }
  }

  const when = parseWhen(body, w.now, wake ? { meal: "breakfast" } : {});
  let name = title(when.rest);
  if (wake) name = "Wake up";
  else if (!name && /\balarm\b/.test(t)) name = "Alarm";
  const generic = !name || /^(?:it|that|this|about it|about that|something|me)$/i.test(name);
  const moment = resolveMoment(when, w.now);

  if (generic && !wake) {
    return [
      say(moment ? `${capitalize(sayAt(moment, w.now))}, got it. What should I remind you about?` : "Sure. About what?"),
      ask({ id: "reminder-what", at: moment, repeat: when.repeat }),
      offer("Call my mom", "Take the bread out", "Stretch"),
    ];
  }
  if (!moment) {
    const t8 = at(w.now, 20);
    return [
      say(`Sure. When should I remind you to ${asAction(name)}?`),
      ask({ id: "reminder-when", title: name }),
      offer("In an hour", ...(t8 > w.now ? ["Tonight at 8"] : []), "Tomorrow morning"),
    ];
  }
  const steps = setReminder(w, name, { at: moment, repeat: when.repeat });
  return wake ? steps.map((s) => (s.do === "say" ? say(`${capitalize(sayAt(moment, w.now).replace(/^at /, ""))}. I’ll keep texting until you answer.`) : s)) : steps;
};

/** The calendar entry they were just looking at. */
function lastEvent(w: World): CalendarEvent | undefined {
  if (w.ask?.id === "event-set" || w.ask?.id === "table-done") return event(w, w.ask.key);
  const m = w.messages.findLast((x) => x.kind === "card" && (x.card.kind === "prep" || x.card.kind === "event" || x.card.kind === "reservation"));
  const c = m?.kind === "card" ? m.card : undefined;
  const start = c?.kind === "prep" || c?.kind === "event" || c?.kind === "reservation" ? c.start : undefined;
  return w.events.find((e) => e.status !== "cancelled" && e.start === start && e.start > w.now);
}

/** Something coming due, live or while the clock skips ahead. */
export function fire(w: World, key: string): Step[] {
  const n = nudge(w, key);
  if (!n) return [];
  // A message they already said yes to, with a time on it.
  const message = dueToSend(w, key);
  if (message) return [say(message.line), patch(message.key, { state: "sent", sendAt: undefined }), { do: "nudge-status", key, status: "done" }];
  const isTimer = key === "timer";
  const lines: Record<string, string> = { timer: "Time’s up.", marlow: "Marlow in 10 minutes. Priya has a hard stop, so lead with billing.", briefing: "Morning. Your briefing’s ready.", "passport-hold": "Passport time. Twenty minutes, form and photo, done." };
  const text =
    lines[key] ??
    (key.startsWith("leave-")
      ? `${n.title.replace(/^Leave for/, "Time to leave for")}. Your table’s in 25 minutes.`
      : key.startsWith("date-")
        ? `${n.title} is ${n.detail?.startsWith("A week") ? "a week away" : "today"}.`
        : `${n.title}${/[.!?]$/.test(n.title) ? "" : "."}`);
  return [
    say(text),
    n.repeat && n.at !== undefined
      ? setNudge({ ...pickNudge(n), at: nextOccurrence(n.at, n.repeat, Math.max(n.at, w.now)), status: "scheduled" })
      : { do: "nudge-status", key, status: "done" },
    ask({ id: "reminder-fired", key, title: n.title }),
    offer("Done", isTimer ? "5 more minutes" : "Snooze 10 minutes"),
  ];
}

/** "Skip ahead to 6 PM", for whatever is waiting for that time. */
export const skipAhead: Skill = (w, t, raw) => {
  if (!/^(?:skip|jump|fast[- ]?forward)\b/.test(t) || !SKIP_AHEAD.test(t)) return null;
  const when = timeOnly(raw, w.now, "skip jump fast forward ahead to");
  const goal = when ? (when.explicitDay && !when.explicitTime ? at(when.day!, 23, 59) : resolveMoment(when, w.now)) : undefined;
  const due = w.nudges.filter((n) => n.status === "scheduled" && n.at !== undefined && n.at > w.now).sort((a, b) => a.at! - b.at!);
  const next = goal === undefined ? due[0] : (due.find((n) => n.at === goal) ?? due.find((n) => n.at! <= goal));
  if (!next) return [say("Nothing’s waiting for you then, so I’d only be skipping your day."), offer(...nextUp(w, null, 3))];
  const rang = fire(w, next.key);
  // A message going out asks nothing, so there's no reply to suggest unless we do it here.
  return [skip(Math.max(1, Math.round((next.at! - w.now) / MINUTE))), ...rang, ...(rang.some((s) => s.do === "offer") ? [] : [offer(...nextUp(w, null, 3))])];
};

/** Words that start something new, whatever was just asked. */
const COMMAND =
  /^(?:(?:remind|nudge|wake) me|book|reserve|find (?:me|us|an?)\b|(?:add|put)\b.*\b(?:list|calendar)|schedule|block|cancel|delete|reschedule|show me|track|split|prep me|forget|what(?:'s| is| do i have| did i)\b.*\bmy\b|what do you (?:know|remember|cost|do)|how much (?:do|does|is|are) (?:you|it|this)|how do you work|(?:tell|text|message|email|ask) (?!me\b|you\b)\p{L}+ )/u;
const ABOUT_THEM = /^(?:i(?:'m|'ve| am| have| like| love| hate| live| prefer)|my\b.*\b(?:is|are)|(?:lunch|dinner|brunch|breakfast|drinks|coffee|meeting) (?:with|at|on|tomorrow))\b/;
export const isCommand = (t: string) => COMMAND.test(t);

const SNOOZE = new RegExp(`^${LEAD_IN}(?:snooze(?: (?:it|that|this))?|remind me(?: again)?|ping me(?: again)?|again|give me)?(?: (?:for|in))? ?(?:(\\d+|an?|five|ten|fifteen|twenty|thirty|half an?)(?: more)? (min(?:ute)?s?|hours?|hrs?)(?: more)?)$`);
const SKIP_AHEAD = /^(?:(?:ok|yes|please|now)[, ]+)*(?:skip|jump|fast[- ]?forward)(?: ahead)?(?: to .+)?$/;
const UNSET = new RegExp(`^${LEAD_IN}(?:(?:cancel|delete|undo|stop|scrap|remove|skip|drop|forget)(?: (?:it|that|this|(?:the|that|my) (?:reminder|timer|alarm|nudge)))?|never ?mind|(?:don't|do not|no need to) (?:remind|nudge|text) me(?: (?:about (?:it|that|this)|any ?more))*)$`);
const DONE = new RegExp(`^${LEAD_IN}(?:(?:already|just|all|i(?:'ve| have)?(?: already| just)?) )?(?:done|did(?: it| that)?|finished(?: it)?|completed|sorted|handled|on it|doing it(?: now)?|took care of it)(?: (?:already|now|thanks|yesterday|earlier))*$`);

export function answerReminder(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  if (pass === "before") return null;
  if (a.id === "reminder-when") {
    const again = (words: string) => [say(words), ask(a), offer("In an hour", ...(at(w.now, 20) > w.now ? ["Tonight at 8"] : []), "Tomorrow morning")];
    const listed = pass === "now" ? aboutTask(w, a.title, s) : null;
    if (listed) return listed;
    const tied = anchored(w, t);
    if (tied) return setReminder(w, a.title, { at: tied.at });
    // "Soon" and "when she's awake" are how people talk, and neither rings a bell.
    if (/^(?:(?:right )?now|asap|soon(?:ish)?|sometime(?: soon)?|whenever(?: works)?|any ?time|eventually|(?:when|once|as soon as|next time) .+)$/.test(t) && !timeOnly(raw, w.now, a.title)) return again("I need a time to hold on to. When?");
    // "5", "7:30" and "half an hour" on their own only make sense as an answer here.
    const when = timeOnly(raw, w.now, `${a.title} remind nudge text ping me`);
    const loose = pass === "last" && !NEGATED.test(t) ? parseWhen(raw, w.now) : null;
    const found = when ?? (loose?.explicitTime && loose.rest.split(" ").length <= 4 ? loose : null);
    const moment = found ? resolveMoment(found, w.now) : undefined;
    if (found && moment !== undefined) return setReminder(w, a.title === "Timer" ? `Timer, ${sayDuration(moment - w.now)}` : a.title, { at: moment, repeat: found.repeat });
    switch (readReply(w, s, pass)) {
      case "no":
      case "mine":
        return [say("Okay, no reminder."), ask(null), offer(...nextUp(w, null, 3))];
      case "yes":
        return again("When?");
      case "wait":
        return again("No rush. Say when.");
      default:
        return null;
    }
  }
  if (a.id === "reminder-what") {
    const said = readReply(w, s, pass);
    if (said === "no" || said === "mine") return [say("Okay, never mind."), ask(null), offer(...nextUp(w, null, 3))];
    if (said === "yes" || said === "wait" || said === "weak" || /^(?:h+m+|u+h+m*|e+r+m*|well|let'?s see|good question)$/.test(t)) return [say(said === "yes" ? "About what?" : "Take your time. About what?"), ask(a), offer("Call my mom", "Take the bread out", "Never mind")];
    if (said) return null;
    if (/\?\s*$/.test(raw) || (pass === "now" && (isCommand(t) || ABOUT_THEM.test(t)))) return null;
    const when = parseWhen(raw, w.now);
    const name = title(when.rest || raw);
    const moment = resolveMoment(when, w.now) ?? a.at;
    if (moment === undefined) return [say(`When should I remind you to ${asAction(name)}?`), ask({ id: "reminder-when", title: name }), offer("In an hour", "Tomorrow morning")];
    return setReminder(w, name, { at: moment, repeat: when.repeat ?? a.repeat });
  }
  if (a.id === "reminder-set") return answerSet(w, a, s, pass);
  if (a.id === "reminder-fired") {
    if (pass === "now" && /^(?:what|huh|wut|\?+|what(?:'s| is| was) (?:this|that|it)(?: (?:for|about))?|what for|sorry|come again)$/.test(t)) return [say(`You asked me to text you: ${asAction(a.title)}.`), ask(a), offer("Done", "Snooze 10 minutes")];
    const m = SNOOZE.exec(t.replace(/^(snooze(?: (?:it|that|this))?(?: for)? \d+)$/, "$1 minutes"));
    const said = readReply(w, s, pass);
    const named = timeOnly(raw, w.now, "snooze remind ping text nudge me again more");
    if (m || named || said === "wait" || /^snooze\b/.test(t)) {
      const min = m ? (HOW_MANY[m[1]] ?? Number(m[1])) * (m[2].startsWith("h") ? 60 : 1) : 10;
      const next = (!m && named && resolveMoment(named, w.now)) || w.now + min * MINUTE;
      return [
        setNudge({ key: a.key, title: a.title, at: next, status: "scheduled" }),
        say(`Okay, again ${sayAt(next, w.now)}.`),
        ask({ id: "reminder-set", key: a.key, title: a.title, at: next }),
        offer(...(next - w.now <= 3 * DAY ? [`Skip ahead to ${sameDay(next, w.now) ? fmtTime(next, "short") : sayDay(at(next, 9), w.now)}`] : []), ...nextUp(w, null, 2)),
      ];
    }
    if (DONE.test(t) || said === "yes" || said === "mine") return [react("like"), patch(a.key, { state: "done" }), say("Nice. Off the list."), ask(null), offer(...nextUp(w, null, 3))];
    if (said === "no") return [say("Okay, I’ll let it go."), ask(null), offer(...nextUp(w, null, 3))];
  }
  return null;
}

type SetAsk = Extract<Ask, { id: "reminder-set" }>;
const RENAME = new RegExp(`^${LEAD_IN}(?:(?:i )?meant?|(?:make|change) (?:it|that)(?: to)?|call it|it should (?:say|be))\\s+(?:to\\s+)?(.+)$`);

/** After "Okay. I'll text you at 6.": "make it 7", "an hour later", "every day", "cancel it". */
function answerSet(w: World, a: SetAsk, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  const set = nudge(w, a.key);
  const carded = w.messages.some((m) => m.kind === "card" && m.key === a.key && m.card.kind === "reminder");
  const onCard = (c: Record<string, unknown>) => (carded ? [patch(a.key, c)] : []);
  const timer = a.key === "timer";

  if (SKIP_AHEAD.test(t)) return [skip(Math.max(1, Math.round((a.at - w.now) / MINUTE))), ...fire(w, a.key)];
  if (UNSET.test(t)) return [{ do: "nudge-status", key: a.key, status: "cancelled" }, ...onCard({ state: "cancelled" }), say("Cancelled."), ask(null), offer(...nextUp(w, null, 3))];
  if (set?.status !== "scheduled") return null;
  if (DONE.test(t)) return [react("like"), { do: "nudge-status", key: a.key, status: "done" }, ...onCard({ state: "done" }), say("Already? Off the list, then."), ask(null), offer(...nextUp(w, null, 3))];

  const change = (at: SimTime, repeat = set.repeat, title = a.title): Step[] => [
    ...onCard({ at, repeat, title }),
    setNudge({ ...pickNudge(set), title, at, repeat, status: "scheduled" }),
    say(repeat && repeat !== set.repeat ? `Changed. ${sayRepeat(repeat, at)} at ${fmtTime(at, "short")}.` : repeat ? `Changed. ${sayRepeat(repeat, at)} at ${fmtTime(at, "short")}, starting ${sayDay(at, w.now)}.` : `Changed. I’ll text you ${sayAt(at, w.now)}.`),
    ask({ ...a, at, title }),
    offer(...nextUp(w, null, 3)),
  ];
  const again = (words: string) => [say(words), ask(a), offer("Cancel it", "Make it an hour later", ...nextUp(w, null, 1))];

  const by = shiftIn(t) ?? (/^snooze(?: (?:it|that|this))?$/.test(t) ? 10 * MINUTE : undefined);
  if (by !== undefined) return a.at + by > w.now ? change(a.at + by) : again(`That’s already gone by. It’s set for ${fmtTime(a.at, "short")}.`);
  const tied = anchored(w, t);
  if (tied) return change(tied.at);
  // "Make it 10" is ten minutes on a timer, and ten o'clock anywhere else.
  const minutes = timer ? new RegExp(`^${LEAD_IN}(?:(?:make|change|set) (?:it|that)(?: to| for)? )?(?:for )?(\\d{1,3})(?: min(?:ute)?s?)?(?: instead)?$`).exec(t) : null;
  if (minutes) {
    const at = w.now + Number(minutes[1]) * MINUTE;
    return Number(minutes[1]) > 0 ? change(at, undefined, `Timer, ${sayDuration(at - w.now)}`) : null;
  }
  const when = timeOnly(raw, w.now, `${a.title} change move set remind text nudge ping me earlier later`);
  if (when) {
    let next = movedTo(a.at, when, raw);
    if (next <= w.now) next = addDays(next, 1);
    return change(next, when.repeat);
  }
  if (pass === "now" && /^(?:no+|nope|nah|wait)$/.test(t)) return again("Cancel it, or change the time?");
  if (/^(?:when|what time|how long|how much time|is it|is that|did you|what did you)\b/.test(t) && /\b(?:set|on|left|go|going|ring|time|when|long|until|remind(?:ing)?)\b/.test(t) && t.split(" ").length <= 7) {
    return again(timer ? `${capitalize(sayDuration(a.at - w.now))} to go.` : `It’s set. ${a.title}, ${repeatOr(set, a.at, w.now)}.`);
  }
  if (timer && /^(?:pause|hold)\b/.test(t)) return again("I can’t pause one, only cancel it or change it.");
  const renamed = pass === "now" ? RENAME.exec(raw.replace(/[’‘]/g, "'").toLowerCase()) : null;
  if (renamed && !timer) {
    const name = title(renamed[1].replace(/\s+instead$/, ""));
    return name && !/^(?:it|that|this|stop|work|quick)$/i.test(name) ? change(a.at, undefined, name) : null;
  }
  return null;
}
const repeatOr = (n: Nudge, t: SimTime, now: SimTime) => (n.repeat ? `${lowerFirst(sayRepeat(n.repeat, t))} at ${fmtTime(t, "short")}` : sayAt(t, now));

/* -------------------------------------------------------------- calendar */

/** Kinds of things people have on a calendar. "Lunch with Ana" isn't her wedding, even though she's at both. */
const OCCASION = /\b(?:breakfast|brunch|lunch|dinner|drinks|coffee|wedding|run|party|interview|haircut|dentist|review|gym|yoga|class|flight|concert|movie|game|market|passport)\b/g;

/** Find an event by name ("the dentist"), person ("my call with priya") or time ("my 3pm"). */
export function findEvent(w: World, phrase: string): CalendarEvent | undefined {
  const lower = phrase.toLowerCase().replace(/[’]/g, "'");
  const kinds = (lower.match(OCCASION) ?? []) as string[];
  const day = parseWhen(phrase, w.now);
  const upcoming = w.events.filter(
    (e) =>
      e.status !== "cancelled" && e.end > w.now &&
      kinds.every((k) => e.title.toLowerCase().includes(k)) &&
      (!/\bcall\b/.test(lower) || /\bcall\b|renewal/i.test(`${e.title} ${e.place ?? ""}`)) &&
      (!day.explicitDay || sameDay(e.start, day.day!)),
  );
  const p = lower.replace(/\b(?:my|the|a|an|today's|tomorrow's|appointment|appt|meeting|with|from|about|event|today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day(?:'s)?)\b/g, " ").trim();
  const clock = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|o'clock)?\b/.exec(p);
  if (clock) {
    const h = Number(clock[1]) % 12;
    const m = Number(clock[2] ?? 0);
    const hit = upcoming.find((e) => {
      const d = new Date(e.start);
      return d.getUTCHours() % 12 === h && d.getUTCMinutes() === m && (!clock[3]?.match(/[ap]m/) || (clock[3] === "pm") === d.getUTCHours() >= 12);
    });
    if (hit) return hit;
  }
  if (/\bnext\b/.test(lower) && !p.replace(/\bnext\b/, "").trim()) return upcoming[0];
  const words = p.split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !["next", "call", "for", "and"].includes(x));
  if (!words.length) return /\bcall\b/.test(p) || day.explicitDay ? upcoming[0] : undefined;
  const score = (e: CalendarEvent) => {
    const hay = `${e.title} ${e.people?.join(" ") ?? ""} ${e.place ?? ""}`.toLowerCase();
    return words.filter((x) => hay.includes(x)).length;
  };
  const best = upcoming.map((e) => ({ e, s: score(e) })).sort((a, b) => b.s - a.s || a.e.start - b.e.start)[0];
  return best && best.s > 0 && best.s >= words.length / 2 ? best.e : undefined;
}

export function agenda(w: World, day: SimTime): Step[] {
  const today = sameDay(day, w.now);
  const items = agendaItems(w, day, today ? w.now : 0);
  const name = fmtDay(day, w.now);
  const wx = Math.abs(dayDiff(day, w.now)) <= 1 ? ` ${weatherFor(w, day).text}.` : "";
  if (!items.length) {
    return [say(`Nothing ${today ? "left today" : sayDay(at(day, 9), w.now)}.${wx} Enjoy the quiet.`), ask(null), offer(...nextUp(w, null, 3))];
  }
  return [
    card({ kind: "agenda", day, items }, `agenda-${dayStart(day) / DAY}`),
    say(`${capitalize(spell(items.length))} ${items.length === 1 ? "thing" : "things"} ${today ? "left today" : name === "Tomorrow" ? "tomorrow" : `on ${name}`}, starting at ${fmtTime(items[0].at, "short")}.${wx}`),
    ask(null),
    offer(...nextUp(w, null, 3)),
  ];
}

export const calendarQuery: Skill = (w, t, raw) => {
  // "What's at 3?"
  const spot = /^what(?:'s| is| do i have)(?: (?:on|happening|going on|there))? (?:at|around) (?=\d|noon)/.test(t) ? parseWhen(raw, w.now) : null;
  if (spot?.at !== undefined && spot.explicitTime) {
    const hit = conflict(w, spot.at, spot.at + 30 * MINUTE);
    return [say(hit ? `${hit.title}, ${fmtSpoken(hit.start)} to ${fmtSpoken(hit.end)}${sameDay(hit.start, w.now) ? "" : ` ${sayDay(hit.start, w.now)}`}.` : `Nothing. You’re free ${sayDay(spot.at, w.now)} at ${fmtSpoken(spot.at)}.`), offer(...nextUp(w, null, 3))];
  }
  if (/^what(?:'s| is| time is) (?:my )?first(?: thing| up| meeting| call| event| appointment)?$|^what time (?:is|does|do i have) my first\b/.test(t)) return nextThing(w);
  if (/\bam i (?:free|busy|available|open)\b|\bdo i have (?:time|anything|something|plans)\b|\bis .* free\b|\bfree (?:at|on|this|tomorrow|tonight)\b/.test(t)) {
    const when = parseWhen(raw, w.now);
    if (when.at !== undefined && when.explicitTime) {
      const hit = conflict(w, when.at, when.at + HOUR);
      const label = `${sayDay(when.at, w.now)} at ${fmtSpoken(when.at)}`;
      if (hit) return [say(`Not quite. You have ${hit.title} from ${fmtSpoken(hit.start)} to ${fmtSpoken(hit.end)}.`), ask(null), offer(`What’s ${sayDay(at(when.at, 9), w.now)} look like?`, ...nextUp(w, null, 2))];
      return [say(`You’re free ${label}. Want me to hold it?`), ask({ id: "event-pick", title: "Held", start: when.at, end: when.at + HOUR }), offer("Hold it", "No thanks")];
    }
    return agenda(w, when.day ?? w.now);
  }
  if (
    /\b(?:calendar|schedule|agenda|plans)\b.*\?*$/.test(t) && /\b(?:what|what's|show|see|check|look|how|open|my)\b/.test(t) && !/^(?:add|put|schedule|block|book|move|cancel)\b/.test(t) ||
    /\bwhat(?:'s| is| do i have| have i got| am i doing)\b.*\b(?:today|tomorrow|tonight|this week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next|coming up|on my plate|happening)\b/.test(t) && !/\b(?:weather|date|day is it|time|spend|cost|birthday)\b/.test(t) ||
    /\b(?:how|what)(?:'s| is| does)\b.*\b(?:today|tomorrow|my day|my week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.*\b(?:look|looking|like)\b/.test(t)
  ) {
    if (/\bnext (?:meeting|event|thing|appointment|call)\b|\bwhat's next\b/.test(t)) return nextThing(w);
    if (/\bweek\b/.test(t) && !/\bweekend\b/.test(t)) return week(w);
    return agenda(w, parseWhen(raw, w.now).day ?? w.now);
  }
  const eating = /^where (?:am i|are we) (?:eating|going|supposed to be|meeting|headed)\b/.test(t);
  if (eating) return agenda(w, parseWhen(raw, w.now).day ?? w.now);
  if (/^what (?:did|have) (?:you|we) (?:book(?:ed)?|schedule[d]?|plan(?:ned)?|add(?:ed)?|do(?:ne)?|set up|handle[d]?)\b/.test(t)) return recap(w);
  if (/\bwhat's next\b|\bnext (?:meeting|event|appointment|thing|call)\b/.test(t) && /\b(?:when|what|what's|who)\b/.test(t)) return nextThing(w);
  const find = /^(?:when(?:'s| is| do i have)|what time(?:'s| is)|where(?:'s| is))\s+(?:my |the )?(.+)$/.exec(t);
  if (find && !/\b(?:package|order|delivery|parcel)\b/.test(find[1])) {
    const e = findEvent(w, find[1]);
    if (e) return [say(`${e.title} is ${sayDay(e.start, w.now)}, ${fmtTime(e.start)} to ${fmtTime(e.end)}${e.place ? `, ${/^\d/.test(e.place) ? "" : "at "}${e.place.replace(/^Video call$/, "a video call").replace(/^at a/, "a")}` : ""}.`.replace("at a video call", "by video")), ask(null), offer(...nextUp(w, null, 2))];
  }
  return null;
};

/** Everything arranged in this conversation, in the order it happens. */
function recap(w: World): Step[] {
  const items = [
    ...w.events.filter((e) => !e.seeded && e.status !== "cancelled").map((e) => ({ at: e.start, text: `${e.title}, ${dayInList(e.start, w.now)} at ${fmtTime(e.start, "short")}` })),
    ...w.nudges.filter((n) => !n.seeded && n.status !== "cancelled" && !n.key.startsWith("leave-")).map((n) => ({ at: n.at ?? Infinity, text: n.status === "done" ? `${n.title}, done` : n.title })),
    ...w.tasks.filter((k) => !k.seeded).map((k) => ({ at: k.due ?? Infinity, text: k.done ? `${k.title}, done` : k.title })),
  ].sort((a, b) => a.at - b.at);
  if (!items.length) return [say("Nothing yet. Give me something to do."), ask(null), offer(...nextUp(w, null, 3))];
  return [card({ kind: "facts", title: "So far today", items: items.slice(0, 8).map((x) => x.text) }, "recap"), say("All of it can still be changed. Just say so."), ask(null), offer(...nextUp(w, null, 3))];
}

function nextThing(w: World): Step[] {
  const e = w.events.find((x) => x.status !== "cancelled" && x.start > w.now);
  if (!e) return [say("Your calendar’s clear."), offer(...nextUp(w, null, 3))];
  const who = e.people?.length ? ` with ${joinNames(e.people.map((p) => p.split(" ")[0]))}` : "";
  return [say(`${e.title}${who}, ${sayAt(e.start, w.now)}.`), ask(null), offer(...(e.key === "marlow" && !w.played.includes("call") ? [SCENARIOS.call.text] : []), ...nextUp(w, null, 2))].map((s) =>
    s.do === "offer" ? { ...s, options: [...new Set(s.options)] } : s,
  );
}

function week(w: World): Step[] {
  const days = Array.from({ length: 7 }, (_, i) => addDays(dayStart(w.now), i));
  const items = days.flatMap((d) => eventsOn(w, d).filter((e) => e.end > w.now).map((e) => `${fmtDay(e.start, w.now)}, ${fmtTime(e.start, "short")}: ${e.title}`));
  return [card({ kind: "facts", title: "The next seven days", items }, "week"), say(`${capitalize(spell(items.length))} things in the next week. The rest is yours.`), ask(null), offer(...nextUp(w, null, 3))];
}

const FROM_NOW = /\bin\s+(?:about\s+)?(?:\S+\s+){0,3}?(?:min(?:ute)?s?|hours?|hrs?|sec(?:ond)?s?)\b|\bfrom now\b|\blater today\b|^\W*(?:\w+[, ]+)?in \d+\W*$/i;

/** Where a new time puts something that already had one. "Friday" keeps the hour, and "10:30" keeps the day. */
function movedTo(from: SimTime, when: When, raw: string): SimTime {
  if (when.at !== undefined && FROM_NOW.test(raw)) return when.at;
  return (when.explicitDay ? when.day! : dayStart(from)) + (when.at !== undefined ? clockNear(from, when, raw) : from - dayStart(from));
}

/** "Make it 9" for a 7:30 AM run is 9 in the morning. Unless they say, a new time is the one nearest the old one. */
function clockNear(from: SimTime, when: When, raw: string): number {
  const clock = when.at! - dayStart(when.at!);
  if (!when.explicitTime || when.part || /\d\s*[ap]\.?m\b|\b(?:noon|midnight|midday|morning|afternoon|evening|tonight|night)\b|\b(?:1[3-9]|2[0-3]):\d\d/i.test(raw)) return clock;
  const was = from - dayStart(from);
  const other = clock >= 12 * HOUR ? clock - 12 * HOUR : clock + 12 * HOUR;
  // Nobody means 5 AM by "make it 5".
  return other >= 6 * HOUR && other <= 22 * HOUR && Math.abs(other - was) < Math.abs(clock - was) ? other : clock;
}

const EVENT_NOUN = "meeting|call|appointment|event|coffee|lunch|dinner|brunch|breakfast|drinks|gym|workout|yoga|class|date|party|interview|haircut|checkup|check-up|dentist|doctor|review|standup|stand-up|sync|focus time|focus|run|session|flight|movie|concert|game|practice|pickup|pick up";

export const calendarCreate: Skill = (w, t, raw) => {
  const verb = /^(?:add|put|schedule|block(?: off| out)?|set up|create|make|pencil in|plan|book)\b/.test(t) && !/^make a note\b/.test(t);
  const toCalendar = /\b(?:to|on|in|onto) (?:my |the )?calendar\b/.test(t);
  const bare = new RegExp(`^(?:a |an |my )?(?:${EVENT_NOUN})\\b`).test(t);
  const noun = new RegExp(`\\b(?:${EVENT_NOUN})\\b`).test(t);
  const block = /^block\b/.test(t);
  if (/^i(?:'ve| have) (?:a |an )/.test(t) && noun) return create(raw.replace(/^i(?:[’']ve| have)\s+/i, ""));
  if (!(verb && (toCalendar || noun || block)) && !(bare && noun)) return null;
  if (/\breminder\b|\blist\b|\btable\b|\breservation\b/.test(t)) return null;
  return create(raw);

  function create(source: string): Step[] | null {
    const body = source
      .replace(/^(?:add|put|schedule|block(?: off| out)?|set up|create|make|pencil in|plan|book)\s+(?:me\s+)?/i, "")
      .replace(/\b(?:to|on|in|onto)\s+(?:my |the )?calendar\b/i, "")
      .replace(/^(?:an?|some|my)\s+/i, "");
    const when = parseWhen(body, w.now);
    if (bare && when.at === undefined && when.day === undefined) return null;
    const len =
      /\bfor\s+(\d+(?:\.\d+)?|an?|half an?|two|three)\s*(minutes?|mins?|hours?|hrs?)\b/i.exec(when.rest) ??
      /^(\d+(?:\.\d+)?|an?|half an?|two|three)[\s-]*(minutes?|mins?|hours?|hrs?)\b(?:\s+(?:for|of))?/i.exec(when.rest);
    let rest = when.rest;
    let minutes = /\b(?:lunch|dinner|brunch|drinks|party|concert|movie|game|date)\b/i.test(rest) ? 90 : /\b(?:call|coffee|sync|standup|stand-up)\b/i.test(rest) ? 30 : 60;
    if (len) {
      const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5, two: 2, three: 3 } as Record<string, number>)[len[1].toLowerCase()] ?? Number(len[1]);
      minutes = Math.max(5, Math.round(n * (/^h/i.test(len[2]) ? 60 : 1)));
      rest = rest.replace(len[0], "").replace(/\s+/g, " ").trim();
    }
    let name = title(rest.replace(/^for\s+/i, ""));
    if (!name || /^(?:time|it|that|this|out|off)$/i.test(name)) name = block ? "Focus time" : "Held";
    if (when.at === undefined) {
      const same = findEvent(w, name);
      if (same && same.title.toLowerCase().includes(name.toLowerCase())) {
        return [say(`${same.title} is already on for ${sayDay(same.start, w.now)} at ${fmtTime(same.start, "short")}. Is this another one?`), ask({ id: "event-when", title: name, day: when.day }), offer("No, that’s the one", `Yes, ${sayDay(at(when.day ?? addDays(w.now, 2), 9), w.now)} at 10 AM`)];
      }
      if (block) {
        const start = freeSlot(w, minutes);
        return book(w, name, start, start + minutes * MINUTE);
      }
      const day = when.day !== undefined ? ` ${sayDay(at(when.day, 9), w.now)}` : "";
      return [say(day ? `What time${day}?` : "When is it?"), ask({ id: "event-when", title: name, day: when.day }), offer(...(day ? ["10 AM", "2 PM", "6 PM"].map((x) => `${capitalize(day.trim())} at ${x}`) : ["Tomorrow at 10 AM", "Friday at 2 PM"]))];
    }
    return book(w, name, when.at, when.end ?? when.at + minutes * MINUTE, { repeat: when.repeat });
  }
};

export function book(w: World, name: string, start: SimTime, end: SimTime, o: { force?: boolean; repeat?: Repeat } = {}): Step[] {
  const busy = conflict(w, start, end);
  if (busy && !o.force) {
    if (busy.title.toLowerCase() === name.toLowerCase()) {
      return [say(`That’s already on your calendar, ${sayDay(busy.start, w.now)}, ${fmtSpoken(busy.start)} to ${fmtSpoken(busy.end)}.`), ask(null), offer(...nextUp(w, null, 3))];
    }
    const later = Math.ceil(busy.end / (15 * MINUTE)) * 15 * MINUTE;
    return [
      say(`That runs into ${busy.title}, ${fmtSpoken(busy.start)} to ${fmtSpoken(busy.end)}. Add it anyway?`),
      ask({ id: "event-pick", title: name, start, end }),
      offer("Add it anyway", `Make it ${fmtSpoken(later)}`, "Never mind"),
    ];
  }
  const people = w && [...name.matchAll(/\b(Jake|Sam|Ana|Priya|Tom|Mom|Dad)\b/g)].map((m) => m[1]);
  const base = `e-${slug(name)}-${dayStart(start) / DAY}`;
  const key = event(w, base) ? `${base}-2` : base;
  const who = people.find((p) => p !== "Mom" && p !== "Dad") ?? people[0];
  return [
    setEvent({ key, title: name, start, end, people: people.length ? people : undefined, repeat: o.repeat, status: "confirmed" }),
    card({ kind: "event", title: name, start, end, people: people.length ? people : undefined, repeat: o.repeat, state: "added" }, key),
    say(o.repeat ? `On your calendar. ${sayRepeat(o.repeat, start)} at ${fmtTime(start, "short")}, starting ${sayDay(at(start, 9), w.now)}.` : `On your calendar, ${sayDay(start, w.now)} at ${fmtTime(start, "short")}.`),
    ask({ id: "event-set", key }),
    offer(...(who ? [tellThem(w, who, start)] : []), ...nextUp(w, null, 2)),
  ];
}
const tellThem = (w: World, who: string, start: SimTime) => `Tell ${who} it’s ${sayDay(start, w.now)} at ${fmtSpoken(start)}`;

const DROP_IT = new RegExp(`^${LEAD_IN}(?:(?:cancel|delete|undo|remove|scrap|drop|clear|call off|forget|never ?mind) ?(?:it|that|this|the (?:event|meeting))?|take (?:it|that) (?:off|out|down)(?: (?:my|the) calendar)?|(?:i )?changed my mind)(?: (?:please|actually|then))*$`);
const LENGTH = new RegExp(`^${LEAD_IN}(?:(?:make|set) (?:it|that)|for|it's|it'll (?:be|take)|it (?:lasts|takes))?(?: for)?(?: only| just| about)? ?${AMOUNT}[ -]${UNIT}( and a half)?(?: long)?$`);
const UNTIL = new RegExp(`^${LEAD_IN}(?:(?:make it |it )?(?:go(?:es)? |run(?:s)? )?(?:until|till|til)|(?:it )?(?:ends?|ending|finish(?:es)?)(?: at)?) (.+)$`);
const PLACE = /^(?:(?:actually|and|it's|it’s|it is|put it|we're (?:meeting|eating|going)|let's do it|make it|have it)\s+)*at\s+(?!\d|noon|midnight|night|lunch)(.{2,40}?)[.!]*$/i;
const NAMED = new RegExp(`^${LEAD_IN}(?:call|name|title|rename) (?:it|that|this)(?: to)? (.+)$`);
const BRING = new RegExp(`^${LEAD_IN}(?:invite|add|include|bring) (?:my )?([\\p{L}'-]{2,20})(?: (?:too|as well|along|to (?:it|that|this)))*$`, "u");
const TELL = new RegExp(`^${LEAD_IN}(?:tell|text|let|message|email) (?:my )?([\\p{L}'-]{2,20})(?: know)?(?: (?:about (?:it|that|this)|the (?:new )?time|when|when it is|(?:that )?it's (?:now |moved to )?(?:today |tonight |tomorrow |\\p{L}+day )?(?:at )?[\\d:]+|(?:that )?(?:it|we|i) moved(?: it)?))?$`, "u");

/** After "On your calendar, tomorrow at 1.": "make it 2", "for two hours", "at Osteria Lena", "invite Sam", "cancel it". */
function answerAdded(w: World, a: Extract<Ask, { id: "event-set" }>, s: Said, pass: Pass): Step[] | null {
  const e = event(w, a.key);
  if (pass === "before" || !e || e.end <= w.now) return null;
  const { t } = s;
  const raw = s.raw.trim();
  const people = e.people?.map((p) => p.split(" ")[0]) ?? [];
  const change = (to: Partial<Pick<CalendarEvent, "title" | "end" | "place" | "people" | "repeat">>, line: string): Step[] => [
    setEvent({ ...pickEvent(e), ...to }),
    ...(w.messages.some((m) => m.kind === "card" && m.key === e.key && m.card.kind === "event") ? [patch(e.key, to)] : []),
    say(line),
    ask(a),
    offer(...(people[0] ? [tellThem(w, people[0], e.start)] : []), ...nextUp(w, null, 2)),
  ];

  // "Undo" takes back the last thing: the move if it was moved, the event if it's new.
  const shown = w.messages.findLast((m) => m.kind === "card" && m.card.kind === "event");
  const was = shown?.kind === "card" && shown.key === `moved-${e.key}` && shown.card.kind === "event" ? shown.card.was : undefined;
  if (was !== undefined && was > w.now && new RegExp(`^${LEAD_IN}(?:undo(?: (?:it|that|this|the move))?|(?:move|put|change|switch|set) (?:it|that) back(?: (?:to (?:where|how|what|when) it was|please))*|back to (?:where|how|what|when) it was|(?:leave|keep) it (?:where|how|when|as) it was)$`).test(t)) return shiftEvent(w, e, was);
  if (pass === "now" && DROP_IT.test(t)) return cancelEvent(w, e);
  const by = shiftIn(t);
  if (by !== undefined) return shiftEvent(w, e, e.start + by);

  const long = pass === "now" ? LENGTH.exec(t) : null;
  if (long && !/^\W*in\b/.test(t)) {
    const ms = span(long[1], long[2], long[3]);
    return ms >= 5 * MINUTE && ms <= DAY ? change({ end: e.start + ms }, `${capitalize(sayDuration(ms))}, then. It ends at ${fmtTime(e.start + ms, "short")}.`) : null;
  }
  const until = pass === "now" ? UNTIL.exec(t) : null;
  const stop = until && timeOnly(until[1], w.now);
  if (stop?.at !== undefined) {
    const end = dayStart(e.start) + clockNear(e.start + HOUR, stop, until![1]);
    return end > e.start ? change({ end }, `Okay, until ${fmtTime(end, "short")}.`) : null;
  }

  const when = timeOnly(raw, w.now, `${e.title} move put change switch reschedule start on calendar`);
  if (when && (when.at !== undefined || when.explicitDay)) return shiftEvent(w, e, movedTo(e.start, when, raw));
  if (when?.repeat) return change({ repeat: when.repeat }, `${sayRepeat(when.repeat, e.start)} at ${fmtTime(e.start, "short")}, starting ${sayDay(e.start, w.now)}.`);
  if (pass !== "now") return null;

  const named = NAMED.exec(t);
  if (named) return change({ title: title(raw.slice(-named[1].length)) }, "Renamed.");
  const place = PLACE.exec(raw);
  if (place) return change({ place: curl(capitalize(place[1])) }, `Got it, at ${curl(capitalize(place[1]))}.`);

  const bring = BRING.exec(t);
  const guest = bring && findContact(bring[1]);
  if (guest) {
    const first = guest.name.split(" ")[0];
    if (people.includes(first)) return [say(`${first}’s already on it.`), ask(a), offer(tellThem(w, first, e.start), ...nextUp(w, null, 2))];
    const body = `${e.title}, ${sayDay(e.start, w.now)} at ${fmtSpoken(e.start)}. Are you in?`;
    return [
      setEvent({ ...pickEvent(e), people: [...(e.people ?? []), guest.name] }),
      ...draft(w, { key: `to-${slug(first)}`, to: guest.name, via: guest.via, body, subject: guest.via === "email" ? e.title : undefined, reply: { from: first, text: pick(guest.replies, body) } }, `Added ${first}. Send this?`),
    ];
  }
  const tell = TELL.exec(t);
  const who = tell && (/^(?:him|her|them|everyone)$/.test(tell[1]) ? people[0] : findContact(tell[1])?.name.split(" ")[0]);
  const contact = who ? findContact(who) : undefined;
  if (who && contact) {
    // They aren't in this thread, so "it" would mean nothing to them.
    const body = `${e.title.replace(/ with .+$/i, "")} is ${was !== undefined ? "now " : ""}${sayDay(e.start, w.now)} at ${fmtSpoken(e.start)}.`;
    return draft(w, { key: `to-${slug(who)}`, to: contact.name, via: contact.via, body, subject: contact.via === "email" ? e.title : undefined, reply: { from: who, text: pick(contact.replies, body) } }, `Here’s what I’d send ${who}. Good to go?`);
  }

  const about = only(t, wordList(SMALL_TALK, e.title, "when when's time day date what what's where where's who who's how long does is are going coming place address free busy after before start end finish until last with on calendar"));
  if (about && /^(?:and )?(?:when|what|where|who|how long)/.test(t)) {
    const line = /^(?:and )?how long|\b(?:end|finish|until)\b/.test(t)
      ? `${capitalize(sayDuration(e.end - e.start))}, until ${fmtTime(e.end, "short")}.`
      : /\bwhere|\bplace\b|\baddress\b/.test(t)
        ? e.place ? `${capitalize(e.place)}.` : "You haven’t said yet. Text me “at” and the place, and I’ll add it."
        : /\bwho/.test(t)
          ? people.length ? `You and ${joinNames(people)}.` : "Just you so far. Say “invite Sam” and I’ll write to them."
          : `${capitalize(sayDay(e.start, w.now))} at ${fmtTime(e.start, "short")}.`;
    return [say(line), ask(a), offer(...(people[0] ? [tellThem(w, people[0], e.start)] : []), ...nextUp(w, null, 2))];
  }
  return null;
}
const pickEvent = ({ key, title, start, end, place, people, repeat }: CalendarEvent) => ({ key, title, start, end, place, people, repeat, status: "confirmed" as const });

export function answerEvent(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  if (a.id === "event-set") return answerAdded(w, a, s, pass);
  if (a.id === "event-when") {
    if (pass === "before") return null;
    if (/^(?:all day|any ?time|whenever|the whole day|sometime)$/.test(t)) return [say("I need a time to put it on the calendar. When?"), ask(a), offer(...(a.day !== undefined ? ["10 AM", "2 PM", "6 PM"].map((x) => `${capitalize(sayDay(at(a.day!, 9), w.now))} at ${x}`) : ["Tomorrow at 10 AM", "Never mind"]))];
    if (/^(?:(?:no|yes|yeah)[, ]+)?that's the (?:one|same one)\b/.test(t)) return [say("Okay, leaving it as it is."), ask(null), offer(...nextUp(w, null, 3))];
    const when = timeOnly(raw, w.now, a.title);
    if (when?.at !== undefined) {
      const start = a.day !== undefined && !when.explicitDay ? a.day + (when.at - dayStart(when.at)) : when.at;
      if (start <= w.now) return [say("That’s already gone by. When instead?"), ask(a), offer("Tomorrow at 10 AM", "Never mind")];
      return book(w, a.title, start, when.end ?? start + HOUR, { repeat: when.repeat });
    }
    if (when?.day !== undefined) {
      const name = sayDay(at(when.day, 9), w.now);
      return [say(`What time ${name}?`), ask({ ...a, day: when.day }), offer(...["10 AM", "2 PM", "6 PM"].map((x) => `${capitalize(name)} at ${x}`))];
    }
    switch (readReply(w, s, pass)) {
      case "no":
      case "mine":
        return [say("Okay, leaving your calendar as it is."), ask(null), offer(...nextUp(w, null, 3))];
      case "yes":
        return [say("When is it?"), ask(a), offer("Tomorrow at 10 AM", "Friday at 2 PM")];
      case "wait":
        return [say("No rush. Say when."), ask(a), offer("Tomorrow at 10 AM", "Never mind")];
      default:
        return null;
    }
  }
  if (a.id !== "event-pick") return null;

  // Already on the calendar, so a new time moves it instead of adding a second one.
  const existing = (a.key ? event(w, a.key) : undefined) ?? w.events.find((e) => e.status !== "cancelled" && e.title === a.title && e.start === a.start);
  const said = readFor(w, a, s, pass);
  if (pass !== "last") {
    if (said === "yes" || (pass === "now" && /^(?:(?:yes|yeah|ok)[, ]+)?(?:(?:add|put|book|hold) (?:it|that) )?(?:anyway|back)$/.test(t))) {
      if (existing) return [say("To when?"), ask(a), offer("Tomorrow at 10 AM", "Leave it")];
      if (a.title === "Marlow Goods renewal") {
        return [
          setEvent({ key: "marlow", title: a.title, start: a.start, end: a.end, place: "Video call", people: ["Priya Shah", "Tom Ellis"], status: "confirmed" }),
          say(`Back on at ${fmtSpoken(a.start)}.`),
          ask(null),
          offer(SCENARIOS.call.text, ...nextUp(w, "call", 2)),
        ];
      }
      return book(w, a.title, a.start, a.end, { force: true });
    }
    if (said === "no" || said === "mine" || (pass === "now" && /^(?:leave|keep) (?:it|that)\b(?: (?:as (?:it )?is|there|alone|off))?$/.test(t))) return [say("Okay, leaving it."), ask(null), offer(...nextUp(w, null, 3))];
    if (said === "wait") return [say("No rush. Nothing’s changed yet."), ask(a), offer(existing ? "Tomorrow at 10 AM" : "Add it", "Never mind")];
    if (pass === "now" && new RegExp(`^${LEAD_IN}(?:just |only )*remind me(?: (?:instead|then|about (?:it|that)|before))*$`).test(t)) return setReminder(w, a.title, { at: a.start });
  }
  if (pass === "before") return null;
  const options = existing ? ["Tomorrow at 10 AM", "Leave it"] : ["Add it", "Never mind"];
  const named = pass === "now" && !existing ? NAMED.exec(t) : null;
  if (named) {
    const name = title(raw.slice(-named[1].length));
    return [say(`“${name}”, then, ${sayDay(a.start, w.now)} at ${fmtTime(a.start, "short")}. Add it?`), ask({ ...a, title: name }), offer(...options)];
  }
  const by = shiftIn(t);
  const long = pass === "now" && by === undefined ? LENGTH.exec(t) : null;
  if (long && !existing) {
    const end = a.start + span(long[1], long[2], long[3]);
    return [say(`${capitalize(sayDay(a.start, w.now))}, ${fmtSpoken(a.start)} to ${fmtSpoken(end)}. Add it?`), ask({ ...a, end }), offer(...options)];
  }
  const when = by === undefined ? timeOnly(raw, w.now, `${a.title} move put add book hold change`) : null;
  if (by === undefined && (!when || (when.at === undefined && !when.explicitDay))) return null;
  const start = by !== undefined ? a.start + by : movedTo(a.start, when!, raw);
  if (existing) return shiftEvent(w, existing, start);
  if (start <= w.now) return [say("That’s already gone by. What time instead?"), ask(a), offer("Tomorrow at 10 AM", "Never mind")];
  return book(w, a.title, start, start + (a.end - a.start));
}

export const calendarEdit: Skill = (w, t, raw) => {
  // "Clear my list" is about the list.
  if (EMPTY_LIST.test(t)) return null;
  if (/^(?:move|push|reschedule|shift|bump)\s+(?:everything|all\b.*|my (?:whole )?day)\b/.test(t)) {
    const today = eventsOn(w, w.now).filter((e) => e.end > w.now).slice(0, 2);
    return [say("One at a time, so nobody gets stood up. Which goes first?"), ask(null), offer(...today.map((e) => `Move ${e.title} to tomorrow at ${fmtTime(e.start, "short")}`), "Leave it")];
  }
  // "Push my 3pm back 30 minutes", "move the design review up an hour"
  const slide = /^(?:move|push|shift|bump|delay)\s+(.+?)\s+(?:(back|forward|up|out)\s+)?(?:by\s+)?(\d+|an?|half an?)\s*(minutes?|mins?|hours?|hrs?)(?:\s+(later|earlier|back|forward|up))?$/.exec(t);
  if (slide) {
    const e = findEvent(w, slide[1]);
    if (e) {
      const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5 } as Record<string, number>)[slide[3]] ?? Number(slide[3]);
      const sign = /^(?:up|forward|earlier)$/.test(slide[2] ?? slide[5] ?? "") ? -1 : 1;
      return shiftEvent(w, e, e.start + sign * n * (slide[4].startsWith("h") ? HOUR : MINUTE));
    }
  }
  const move = /^(?:move|push|reschedule|shift|change|bump|switch|delay)\s+(?:back\s+)?(.+?)\s+(?:back\s+)?(?:to|until|till|for|by|from .+ to)\s+(.+)$/.exec(t);
  if (move || /^(?:move|push|reschedule|shift|bump|delay)\b/.test(t)) {
    const phrase = move ? move[1] : t.replace(/^\w+\s+/, "");
    const e = findEvent(w, phrase);
    if (!e) return move && !/\b(?:my|the|call|meeting|appointment)\b/.test(phrase) ? null : [say("I can’t find that on your calendar. Which one?"), ask(null), offer("What’s on my calendar today?", "What’s tomorrow look like?")];
    const target = move ? /\b(?:to|until|till|for|by)\s+(.+)$/i.exec(raw.replace(/^.*?\b(?:move|push|reschedule|shift|change|bump|switch|delay)\b/i, "").replace(/\bfrom .+? to\b/i, "to"))?.[1] ?? move[2] : "";
    const by = /^(?:by\s+)?(\d+|an?|half an?)\s*(minutes?|mins?|hours?|hrs?)$/i.exec(target);
    let start: SimTime | undefined;
    if (by) {
      const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5 } as Record<string, number>)[by[1].toLowerCase()] ?? Number(by[1]);
      start = e.start + n * (/^h/i.test(by[2]) ? HOUR : MINUTE);
    } else if (target) {
      const when = parseWhen(/^\d{1,2}(:\d\d)?$/.test(target) ? `at ${target}` : target, sameDay(e.start, w.now) ? w.now : dayStart(e.start));
      if (when.at !== undefined || when.day !== undefined) start = movedTo(e.start, when, target);
    }
    if (start === undefined) return [say(`Move ${e.title} to when?`), ask({ id: "event-pick", title: e.title, start: e.start, end: e.end, key: e.key }), offer("Tomorrow at 10 AM", "Leave it")];
    return shiftEvent(w, e, start);
  }

  const cancel = /^(?:cancel|delete|remove|drop|clear|call off|get rid of|take off)\s+(.+)$/.exec(t);
  if (cancel) {
    const what = cancel[1].replace(/\s+(?:from|off) (?:my |the )?(?:calendar|list|reminders)$/, "");
    if (/^(?:everything|my day|my calendar|all my meetings|all)$/.test(what)) {
      return [say("All of it? I’d rather not guess. Which one should go?"), ask(null), offer(...eventsOn(w, w.now).filter((e) => e.end > w.now).slice(0, 3).map((e) => `Cancel ${e.title}`))];
    }
    if (/\b(?:reminder|nudge|alarm|timer|briefing)s?\b/.test(what)) {
      const word = what.replace(/\b(?:my|the|reminder|nudge|alarm|to|about|for)\b/g, " ").trim();
      const n = active(w).find((x) => x.key === word) ?? (word ? findNudge(w, word) : active(w).findLast((x) => !x.seeded) ?? active(w)[0]);
      if (n) return cancelNudge(w, n);
    }
    const e = findEvent(w, what);
    if (e) return cancelEvent(w, e);
    const k = findTask(w, what);
    if (k) return [{ do: "task-done", key: k.key }, say(`Took “${k.title}” off your list.`), ask(null), offer(...nextUp(w, null, 3))];
    const n = findNudge(w, what);
    if (n) return cancelNudge(w, n);
    return [say("I can’t find that. Want to see what’s on?"), ask(null), offer("What’s on my calendar today?", "What’s on my list?")];
  }
  return null;
};

function cancelEvent(w: World, e: CalendarEvent): Step[] {
  if (e.key === "flight-ny") return cancelFlight(w);
  const names = e.people?.map((p) => p.split(" ")[0]) ?? [];
  const table = bookingCard(w, e);
  const tell = names.length ? `Tell ${names[0]} I have to cancel` : undefined;
  return [
    { do: "event-cancel", key: e.key },
    ...(table ? [patch(table, { state: "released" })] : []),
    ...[`leave-${e.key}`, e.key].filter((k) => nudge(w, k)?.status === "scheduled").map((k) => ({ do: "nudge-status" as const, key: k, status: "cancelled" as const })),
    card({ kind: "event", title: e.title, start: e.start, end: e.end, place: e.place, people: e.people, state: "cancelled" }, `cancelled-${e.key}`),
    say(`${e.title} is off your calendar.${tell ? ` Want me to tell ${names[0]}?` : ""}`),
    ask(tell ? { id: "suggest", text: tell } : null),
    offer(...(tell ? [tell] : []), ...nextUp(w, null, 2)),
  ];
}

const PUT_BACK = new RegExp(`^${LEAD_IN}(?:undo(?: (?:it|that|this))?|(?:put|add|bring) (?:it|that|this) back(?: (?:on|in))?(?: (?:my|the) calendar)?|(?:restore|uncancel|un-cancel|reinstate) (?:it|that|this)|keep (?:it|that)(?: (?:after all|then|on))*|(?:don't|do not) cancel (?:it|that))$`);

/** "Actually, keep it", right after something came off the calendar or a reminder was cancelled. */
export const restoreEvent: Skill = (w, t) => {
  if (!PUT_BACK.test(t)) return null;
  const m = w.messages.findLast((x) => x.kind === "card");
  if (m?.kind === "card" && m.card.kind === "reminder" && m.card.state === "cancelled" && m.card.at !== undefined && m.card.at > w.now && m.key) {
    const { title, at, repeat } = m.card;
    return [patch(m.key, { state: "set" }), setNudge({ key: m.key, title, at, repeat, status: "scheduled" }), say(`Back on. I’ll text you ${sayAt(at, w.now)}.`), ask({ id: "reminder-set", key: m.key, title, at }), offer(...nextUp(w, null, 3))];
  }
  const key = m?.kind === "card" && m.card.kind === "event" && m.card.state === "cancelled" ? m.key?.replace(/^cancelled-/, "") : undefined;
  const e = w.events.find((x) => x.key === key && x.status === "cancelled");
  if (!e || e.start <= w.now || bookingCard(w, e)) return null;
  const heads = nudge(w, e.key);
  return [
    setEvent(pickEvent(e)),
    patch(`cancelled-${e.key}`, { state: "added" }),
    ...(heads?.at !== undefined && heads.at > w.now ? [setNudge({ ...pickNudge(heads), at: heads.at, status: "scheduled" })] : []),
    say(`Back on your calendar, ${sayDay(e.start, w.now)} at ${fmtTime(e.start, "short")}.`),
    ask({ id: "event-set", key: e.key }),
    offer(...nextUp(w, null, 3)),
  ];
};

function shiftEvent(w: World, e: CalendarEvent, start: SimTime): Step[] {
  if (e.key === "marlow") return moveCall(w, start);
  if (start <= w.now) return [say("That’s already gone by. What time instead?"), ask({ id: "event-pick", title: e.title, start: e.start, end: e.end, key: e.key }), offer("Tomorrow at 10 AM", "Leave it")];
  const end = start + (e.end - e.start);
  const table = bookingCard(w, e);
  const busy = conflict(w, start, end, e.key);
  const names = e.people?.map((p) => p.split(" ")[0]) ?? [];
  const leave = start - 25 * MINUTE;
  return [
    setEvent({ key: e.key, title: e.title, start, end, place: e.place, people: e.people, repeat: e.repeat, status: "confirmed" }),
    ...(nudge(w, `leave-${e.key}`) && leave > w.now ? [setNudge({ ...pickNudge(nudge(w, `leave-${e.key}`)!), at: leave, status: "scheduled" })] : []),
    ...(table ? [patch(table, { start })] : []),
    card({ kind: "event", title: e.title, start, end, place: e.place, people: e.people, repeat: e.repeat, state: "moved", was: e.start }, `moved-${e.key}`),
    say(`Moved to ${sayDay(start, w.now)} at ${fmtTime(start, "short")}.${busy ? ` Heads up, it now overlaps ${busy.title}.` : ""}`),
    ask({ id: "event-set", key: e.key }),
    offer(...(names.length ? [`Tell ${names[0]} it’s now ${fmtSpoken(start)}`] : []), ...nextUp(w, null, 2)),
  ];
}

/** The parts of a nudge a step may set. */
const pickNudge = ({ key, title, detail, repeat, trigger }: Nudge) => ({ key, title, detail, repeat, trigger });

/* ----------------------------------------------------------------- tasks */

/** "today" and "tomorrow" sit mid-line; real day names keep their capitals. */
const dayInList = (t: SimTime, now: SimTime) => fmtDay(t, now).replace(/^(?:Today|Tomorrow|Yesterday)$/, (d) => d.toLowerCase());

const findTask = (w: World, phrase: string) => {
  const words = phrase.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !SMALL.has(x));
  return w.tasks.find((k) => !k.done && words.some((x) => k.title.toLowerCase().includes(x)));
};

const EMPTY_LIST = /^(?:clear|empty|delete|wipe|erase)(?: out)?(?: (?:everything|all)(?: (?:on|from|off))?)?(?: of)? (?:my|the) (?:whole |entire )?(?:list|to[- ]?dos?|to[- ]do list|tasks)$/;

export const tasks: Skill = (w, t, raw) => {
  if (/\b(?:what(?:'s| is| do i)?|show|see|read|check|anything|something)\b.*\b(?:on my list|my list|to[- ]?dos?|to[- ]do list|tasks?|have to do|need to do|supposed to do)\b|^(?:my )?(?:to[- ]?dos?|tasks?|list|to[- ]do list)$/.test(t)) {
    const open = w.tasks.filter((k) => !k.done);
    if (!open.length) return [say("Your list is empty. Enjoy it."), ask(null), offer(...nextUp(w, null, 3))];
    return [
      card({ kind: "facts", title: "Your list", items: open.map((k) => (k.due ? `${k.title}, ${dayInList(k.due, w.now)}` : k.title)) }, "list"),
      say(open.length === 1 ? "Just the one." : `${capitalize(spell(open.length))} things. ${open[0].title} is the one I’d do first.`),
      ask(null),
      offer("Hold 20 minutes", ...nextUp(w, null, 2)),
    ];
  }
  if (EMPTY_LIST.test(t)) {
    const open = w.tasks.filter((k) => !k.done);
    if (!open.length) return [say("It’s already empty. Enjoy it."), ask(null), offer(...nextUp(w, null, 3))];
    return [say(`${open.length === 1 ? "There’s one thing on it, and it isn’t done." : `There are ${spell(open.length)} things on it, and they aren’t done.`} Tell me which to take off.`), ask(null), offer(...open.slice(0, 3).map((k) => `Mark “${k.title}” done`))];
  }
  const done = /^(?:i(?:'ve| have)?\s+)?(?:just\s+)?(?:did|done with|finished|completed|already did|returned|renewed|bought|paid|sent|handled|crossed off|check off|mark)\s+(.+?)(?:\s+(?:as\s+)?(?:done|complete))?$/.exec(t);
  if (done) {
    const k = findTask(w, done[1]);
    if (k) return [react("like"), { do: "task-done", key: k.key }, say(`Nice. “${k.title}” is off your list.`), ask(null), offer(...nextUp(w, null, 3))];
  }
  const add =
    /^(?:add|put|stick|throw)\s+(.+?)\s+(?:to|on|onto|in)\s+(?:my\s+|the\s+)?(?:(grocery|shopping|to[- ]?do|packing|work)\s+)?list$/i.exec(cleanForTitle(raw)) ??
    /^(?:to[- ]?do|task|add (?:a )?task|new task)\s*[:,-]?\s+(?:to\s+)?(.+)$/i.exec(cleanForTitle(raw)) ??
    /^note to self\s*[:,-]?\s+(?:to\s+)?(.+)$/i.exec(cleanForTitle(raw)) ??
    /^i\s+(?:need|have|got|ought)\s+to\s+(.+)$/i.exec(cleanForTitle(raw)) ??
    /^i\s+(?:should|must|really should)\s+(.+)$/i.exec(cleanForTitle(raw)) ??
    /^(?:buy|pick up|get)\s+(?!me\b)(.+)$/i.exec(cleanForTitle(raw).replace(/^(buy|pick up|get)\s(?!me\b)/i, "$1 $1 "));
  if (!add) return null;
  if (/\bto (?:eat|talk)\b|\bhelp\b/.test(t) && !/list$/.test(t)) return null;
  const when = parseWhen(add[1], w.now);
  let name = title(when.rest);
  if (add[2] && /grocery|shopping/i.test(add[2])) name = `Buy ${lowerFirst(name)}`;
  if (add[2] && /packing/i.test(add[2])) name = `Pack ${lowerFirst(name)}`;
  if (!name) return null;
  if (/^(?:get|buy|pick up|take|grab|have|do) (?:it|this|that|them|one)$/i.test(name)) return null;
  if (/^(?:it|this|that)$/i.test(name)) return [say("Add what? Text me the thing and it’s on there."), offer("What’s on my list?", ...nextUp(w, null, 2))];
  return addTask(w, name, resolveMoment(when, w.now));
};

const plainly = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\b(?:my|your|the|a|an|some)\b/g, " ").replace(/\s+/g, " ").trim();
const taskNudge = (w: World, title: string) => [ask({ id: "reminder-when", title }), offer(...(at(w.now, 18) > w.now ? ["Tonight at 6"] : []), "Tomorrow morning", "No, that’s fine")];

function addTask(w: World, name: string, due?: SimTime): Step[] {
  const already = w.tasks.find((k) => !k.done && plainly(k.title) === plainly(name));
  if (already) return [say(`That’s already on your list${already.due ? `, due ${dayInList(already.due, w.now)}` : ""}. Want a nudge?`), ...taskNudge(w, already.title)];
  return [
    setTask({ key: `t-${slug(name)}`, title: name, due, done: false }),
    say(due ? `Added, due ${sayDay(at(due, 9), w.now)}. Want a nudge too?` : `“${name}” is on your list. Want a nudge too?`),
    ...taskNudge(w, name),
  ];
}

/** Right after something went on the list: "and eggs", "make it oat milk", "take it off", "by Friday". */
function aboutTask(w: World, title_: string, s: Said): Step[] | null {
  const k = w.tasks.find((x) => x.key === `t-${slug(title_)}` && !x.done);
  if (!k) return null;
  if (DROP_IT.test(s.t) || /^(?:take|cross) (?:it|that) off(?: (?:my|the) list)?$/.test(s.t)) return [{ do: "task-done", key: k.key }, say(`Okay, “${k.title}” is off your list.`), ask(null), offer(...nextUp(w, null, 3))];
  const raw = s.raw.trim().replace(/[.!]+$/, "");
  const more = /^(?:and|also|plus)(?: also)?(?: add)? (?!remind|text|tell|nudge|book|then\b)(.{2,40}?)(?: (?:too|as well))?$/i.exec(s.all.replace(/[.!]+$/, ""));
  if (more && !/\b(?:at|on|by|in) \d|\btomorrow\b|\btonight\b/i.test(more[1])) return addTask(w, title(more[1]));
  const renamed = /^(?:(?:no|actually|sorry|wait)[, ]+)*(?:make (?:it|that)|i mean(?:t)?|it should (?:say|be)|change (?:it|that) to) (.{2,40})$/i.exec(raw);
  if (renamed && !timeOnly(renamed[1], w.now)) {
    const name = title(renamed[1]);
    return [setTask({ key: k.key, title: name, due: k.due, done: false }), say(`Changed to “${name}”. Want a nudge too?`), ...taskNudge(w, name)];
  }
  const by = /^(?:it's )?(?:by|due|before)(?: on| by)? (.+)$/i.exec(raw);
  const when = by && timeOnly(by[1], w.now);
  const due = when ? resolveMoment(when, w.now) : undefined;
  return due !== undefined ? [setTask({ key: k.key, title: k.title, due, done: false }), say(`Due ${sayDay(at(due, 9), w.now)}, then. Want a nudge too?`), ...taskNudge(w, k.title)] : null;
}

/* -------------------------------------------------------- texting people */

const FILLER = new Set(["me", "you", "us", "it", "them", "him", "her", "the", "a", "an", "my", "your", "about", "that", "to", "when", "what", "who", "how", "if", "someone", "somebody", "everyone", "everybody", "anyone", "jokes", "yourself", "something", "again", "back"]);

export const messagePeople: Skill = (w, t, raw) => {
  // Money goes through "I ask for it, I don't send it".
  if (/^(?:send|text)\s+\p{L}+\s+\$?\d+(?:\.\d+)?(?:\s*(?:bucks|dollars))?$/u.test(t)) return null;
  const all = /^(?:text|tell|message|let|ask|remind)\s+(?:the (?:group|guys|gang|others)|everyone|everybody|my friends)\b\s*[:,]?\s*(?:know\s+)?(.+)$/i.exec(raw.trim());
  if (all) {
    return draft(w, { key: "to-group", to: "Jake, Sam and Ana", via: "text", body: compose(/^(?:ask|remind)/i.exec(raw)?.[0] ?? "tell", all[1]), reply: { from: "Sam", text: "all good, see you soon" } }, "Going to Jake, Sam and Ana. Good to go?");
  }
  const m =
    /^(tell|text|message|msg|imessage|dm|ask|remind|email|e-mail|write(?: to)?|ping|let|send(?: a (?:text|message|note|email))?(?: to)?|shoot)\s+((?:my\s+)?[\p{L}’'-]+(?:\s+shah|\s+ellis)?)(?:\s*[:,]?\s+(?:a\s+(?:text|message|note|email)\s*)?(.*))?$/iu.exec(raw.trim());
  if (!m) return null;
  const verb = m[1].toLowerCase();
  const who = m[2].replace(/^my\s+/i, "").trim();
  let body = (m[3] ?? "").trim();
  if (verb === "let" && !/^know\b/i.test(body)) return null;
  if (FILLER.has(who.toLowerCase())) return null;
  // "text the group" and "send it" belong to an open question, not to a person called Group.
  if (/^(?:group|it|that|this|send|now|later|package|money|photo|list|joke|story|flowers)$/i.test(who)) return null;
  const known = findContact(m[2]) ?? findContact(who);
  if (!known && !/^\p{L}{2,20}$/u.test(who)) return null;

  const via = /mail/.test(verb) || (known?.via === "email" && verb === "email") ? "email" : "text";
  const name = known?.name ?? capitalize(who);
  const first = name.split(" ")[0];
  body = body
    .replace(/^know\s*/i, "")
    .replace(/^(?:that|to say|saying|and say|and tell (?:him|her|them)|,|:|-)\s*/i, "")
    .replace(/^(?:that)\s+/i, "")
    .replace(/^["“'‘](.+)["”'’]$/, "$1")
    .trim();

  // "Tell Jake too": the same words again.
  const again = /^(?:(?:that|it|this) )?(?:too|also|as well|instead)$|^the same(?: thing)?$/i.test(body);
  const same = again ? lastBody(w) : undefined;
  if (again && !same) body = "";
  if (same) return draft(w, { key: `to-${slug(first)}`, to: name, via, body: same, subject: via === "email" ? subjectOf(same) : undefined, reply: known ? { from: first, text: pick(known.replies, same) } : undefined }, `Same words to ${first}. Good to go?`);
  if (!body) return [say(`What should I say to ${first}?`), ask({ id: "outbound-body", to: name, via }), offer("Running 10 minutes late", "Call you tonight?", "Happy birthday!")];
  return draft(w, { key: `to-${slug(first)}`, to: name, via, body: compose(verb, body), subject: via === "email" ? subjectOf(body) : undefined, reply: known ? { from: first, text: pick(known.replies, body) } : undefined }, pick([`Here’s what I’d send ${first}. Good to go?`, "How’s this?"], body));
};

/** Turn an instruction into the message itself: "ask ana if she's coming" sends "Are you coming?" */
export function compose(verb: string, body: string): string {
  const s = cleanForTitle(body).replace(/[’‘]/g, "'");
  const asks = /\?\s*$/.test(body) || /^(?:(?:hey|hi)[, ]+)?(?:are|is|do|does|did|can|could|will|would|should|what|what's|when|when's|where|where's|who|who's|why|how|how's)\b(?!.*[.!])/i.test(s);
  const q = (x: string) => curl(properNames(capitalize(x.replace(/\?+$/, "")) + "?"));
  const flip = (x: string) => x.replace(/\b(?:he|she|they)'s\b/gi, "you’re").replace(/\b(?:he|she|they)'(?:re|ll)\b/gi, (y) => (/ll$/i.test(y) ? "you’ll" : "you’re")).replace(/\b(?:he|she|they) (?:is|are)\b/gi, "you are").replace(/\b(?:he|she) (wants|needs|has|likes)\b/gi, (_, v: string) => `you ${v === "has" ? "have" : v.replace(/s$/, "")}`).replace(/\b(?:he|she|they)\b/gi, "you").replace(/\b(?:him|her|them)\b(?!\s+\p{L})/giu, "you").replace(/\b(?:his|her|their)\b/gi, "your");
  if (/^ask/i.test(verb) || /^(?:if|whether)\b/i.test(s)) {
    let m = /^(?:if|whether)\s+(?:he|she|they)(?:'s|'re|\s+is|\s+are)\s+(.+)$/i.exec(s);
    if (m) return q(`Are you ${flip(m[1])}`);
    m = /^(?:if|whether)\s+(?:he|she|they)\s+(can|could|will|would|has|have|had|did|got|should)\s+(.+)$/i.exec(s);
    if (m) return q(m[1].toLowerCase() === "has" ? `Have you ${flip(m[2])}` : m[1].toLowerCase() === "got" ? `Did you get ${flip(m[2])}` : `${m[1]} you ${flip(m[2])}`);
    m = /^(?:if|whether)\s+(?:he|she|they)\s+(wants?|needs?|likes?|knows?|remembers?|thinks?)\s+(.+)$/i.exec(s);
    if (m) return q(`Do you ${m[1].toLowerCase().replace(/s$/, "")} ${flip(m[2])}`);
    m = /^(?:if|whether)\s+(i|we)\s+(can|could|should)\s+(.+)$/i.exec(s);
    if (m) return q(`${m[2]} ${m[1].toLowerCase() === "i" ? "I" : "we"} ${flip(m[3])}`);
    m = /^(what|when|where|why|how|who|what time|which)\b\s+(.*?)\s*(?:he|she|they)(?:'s|'re|\s+is|\s+are)\s*(.*)$/i.exec(s);
    if (m) return q(`${m[1]} ${m[2] ? `${m[2]} ` : ""}are you ${flip(m[3])}`.trim());
    m = /^(what|when|where|why|how|who|which)\b\s+(.*?)\s*(?:he|she|they)\s+(wants?|needs?|likes?|thinks?)\s*(.*)$/i.exec(s);
    if (m) return q(`${m[1]} ${m[2] ? `${m[2]} ` : ""}do you ${m[3].toLowerCase().replace(/s$/, "")} ${flip(m[4])}`.trim());
    m = /^(?:him|her|them)\s+(.+)$/i.exec(s);
    if (m) return compose(verb, m[1]);
    if (/^(?:to|for)\s/i.test(s)) return q(`Could you ${flip(s.replace(/^to\s+/i, "")).replace(/^for\s+/i, "send me ")}`);
    if (/^about\s/i.test(s)) return q(`Any news ${flip(s)}`);
    return q(flip(s.replace(/^(?:if|whether)\s+/i, "")));
  }
  if (/^remind/i.test(verb)) {
    const about = /^(?:about|of)\s+(.+)$/i.exec(s)?.[1] ?? /^(to\s.+)$/i.exec(s)?.[1];
    return `${curl(properNames(about ? `Don't forget ${flip(about)}` : `Just a reminder that ${lowerFirst(flip(s))}`))}.`;
  }
  let out = s.replace(/^to\s+(.+)$/i, (_, x: string) => `Could you ${flip(x)}?`).replace(/^about\s+(.+)$/i, (_, x: string) => `Quick note about ${x}.`);
  out = flip(out).replace(/\bi\b/g, "I").replace(/\bi'(m|ll|ve|d)\b/gi, "I’$1").replace(/\bim\b/gi, "I’m");
  out = curl(properNames(capitalize(out))).replace(/\s+and to (.+)$/, (_, x: string) => `. Could you ${x}?`);
  return /[.!?…)]$|\p{Extended_Pictographic}$/u.test(out) ? out : `${out}${asks ? "?" : /^(?:happy|congrat|merry|good luck|love|thank)/i.test(out) ? "!" : "."}`;
}

export function answerPeople(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  if (a.id !== "outbound-body" || pass === "before") return null;
  const { t, raw } = s;
  const first = a.to.split(" ")[0];
  const said = readReply(w, s, pass);
  if (said === "no" || said === "mine") return [say("Okay, nothing sent."), ask(null), offer(...nextUp(w, null, 3))];
  if (said === "wait") return [say("Take your time."), ask(a), offer("Running 10 minutes late", "Never mind")];
  if (said === "yes") return [say("Sure. What should it say?"), ask(a), offer("Running 10 minutes late", "Call you tonight?", "Never mind")];
  // Almost anything can be the message. A request to TextPilot can't.
  if (isCommand(t)) return null;
  const known = findContact(a.to);
  const words = raw.replace(/^(?:just )?(?:say|tell (?:him|her|them)(?: that)?)[: ]+(?=\S)/i, "");
  return draft(w, { key: `to-${slug(first)}`, to: a.to, via: a.via, body: compose("tell", words), subject: a.via === "email" ? subjectOf(words) : undefined, reply: known ? { from: first, text: pick(known.replies, words) } : undefined }, "Good to go?");
}

/* ------------------------------------------------------- food and places */

export const eatOut: Skill = (w, t, raw) => {
  const mealWord = /\b(breakfast|brunch|lunch|dinner|supper|drinks|happy hour)\b/.exec(t)?.[1];
  const cuisine = CUISINE_WORDS.find(([re]) => re.test(t))?.[1];
  const wants =
    /\b(?:book|reserve|find|get|grab|make|need|want|arrange|organi[sz]e|plan|set up)\b.*\b(?:table|reservation|restaurant|dinner|lunch|brunch|breakfast|drinks|supper|somewhere to eat|place to eat|spot|food)\b/.test(t) ||
    /^(?:a )?(?:table|reservation|dinner|lunch|brunch|breakfast|drinks|supper)\b.*\b(?:for|at|on|tonight|tomorrow|friday|saturday|sunday|monday|tuesday|wednesday|thursday)\b/.test(t) ||
    /\bwhere (?:should|can|could) (?:i|we) (?:eat|go for|get|grab|have)\b|\bi(?:'m| am) (?:hungry|starving)\b|\bdate night\b|\bsomewhere (?:nice |good |new )?to eat\b/.test(t) ||
    (cuisine !== undefined && /\b(?:tonight|tomorrow|friday|saturday|sunday|place|craving|feel like|for (?:\d|two|three|four))\b/.test(t));
  // "Another table tomorrow", once there's been a first.
  const second = /^(?:(?:book|reserve|get|find|make)(?: me| us)? )?another (?:one|table|reservation|booking)\b.*\b(?:for|at|on|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/.test(t) && w.messages.some((m) => m.kind === "card" && m.card.kind === "reservation");
  if (!wants && !second) return null;
  if (/\b(?:order|deliver|delivery|takeout|take out)\b/.test(t)) return null;
  // "Lunch with Ana tomorrow at 1" is a plan for the calendar, not a request for a table.
  if (/^(?:a )?(?:dinner|lunch|brunch|breakfast|drinks|supper|coffee)\s+with\b/.test(t)) return null;
  if (/\byesterday\b|\blast (?:night|week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.test(t)) {
    return [say("That one’s already happened. Tonight instead?"), ask({ id: "suggest", text: "Book dinner for 2 tonight" }), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
  }
  const meal: MealKind = mealWord === "supper" || !mealWord ? "dinner" : mealWord === "happy hour" ? "drinks" : (mealWord as MealKind);
  const when = parseWhen(raw, w.now, { meal: meal === "drinks" ? "dinner" : meal });
  const under = /\b(?:under|below|less than|max(?:imum)?|around)\s+\$?(\d{2,3})\b(?!\s*(?:am|pm|:))/.exec(t);
  const cap = under ? Number(under[1]) : /\b(?:cheap|inexpensive|affordable|budget|not (?:too )?expensive)\b/.test(t) ? 25 : undefined;
  return table(w, { cap, party: parseParty(raw), when: when.day !== undefined || when.at !== undefined ? when : undefined, cuisine, meal, withJake: /\bjake\b/.test(t) ? true : undefined });
};

/* ---------------------------------------------------------------- money */

const amountIn = (s: string) => {
  const m = /\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/.exec(s);
  return m ? Number(m[1].replace(/,/g, "")) * 100 + Number((m[2] ?? "0").padEnd(2, "0")) : undefined;
};

export const maths: Skill = (w, t, raw) => {
  const tip = /(\d+(?:\.\d+)?)\s*%\s*(?:tip\s*)?(?:on|of|for)\s*(\$?\s*[\d,.]+)/.exec(t);
  if (tip || (/\btip\b/.test(t) && /\d/.test(t))) {
    const pct = tip ? Number(tip[1]) : Number(/(\d+(?:\.\d+)?)\s*%/.exec(t)?.[1] ?? 20);
    const base = amountIn(tip ? tip[2] : t.replace(/\d+(?:\.\d+)?\s*%/, ""));
    if (base !== undefined && pct <= 1000) {
      const cut = Math.round((base * pct) / 100);
      if (/\btip\b/.test(t)) return [say(`${pct}% is ${money(cut)}, so ${money(base + cut)} all in.`), offer(`Split ${sayMoney(base + cut)} between 2`, ...nextUp(w, null, 2))];
      return [say(`${pct}% of ${raw.includes("$") ? sayMoney(base) : trim(base / 100)} is ${raw.includes("$") ? money(cut) : trim((base * pct) / 10000)}.`), offer(...nextUp(w, null, 2))];
    }
  }
  if (/^split\b|\bsplit\b.*\$?\d/.test(t) && !/\breceipt\b/.test(t)) {
    const words = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    t = t.replace(new RegExp(`\\b(${words.join("|")})\\b`, "g"), (x) => String(words.indexOf(x) + 2));
    const total = amountIn(t.replace(/\b(?:between|among|by|into)\s+\d+|\d+\s*-?\s*(?:ways?|people|of us)/g, ""));
    if (total === undefined) return null;
    const names = [...t.matchAll(/\b(jake|sam|ana|mom|dad)\b/g)].map((m) => capitalize(m[1]));
    const n = Number(/\b(?:between|among|by|into)\s+(\d+)/.exec(t)?.[1] ?? /(\d+)\s*(?:-|\s)?(?:ways?|people|of us)/.exec(t)?.[1] ?? names.length + 1);
    if (n < 2 || n > 100) return [say("Split between how many?"), offer(`Split ${sayMoney(total)} between 2`, `Split ${sayMoney(total)} between 4`)];
    const each = Math.floor(total / n);
    const extra = total - each * n;
    if (names.length) {
      const who = joinNames(names);
      return [
        card({ kind: "split", place: "Split", totalCents: total, note: "Split evenly", shares: [{ who: "You", items: "Your share", cents: total - each * names.length }, ...names.map((x) => ({ who: x, items: "Even share", cents: each }))], state: "draft" }, "quick-split"),
        ...draft(w, { key: "split-text", to: who, via: "text", body: `That was ${sayMoney(total)}, so ${sayMoney(each)} each.`, reply: { from: names[0], text: "sent 💸" } }, `${sayMoney(each)} each. Text ${who}?`),
      ];
    }
    return [say(`${sayMoney(each)} each${extra ? `, and someone throws in ${plural(extra, "cent")}` : ""}.`), offer(...nextUp(w, null, 3))];
  }
  const expr = t.replace(/^(?:what(?:'s| is)|how much is|calculate|compute|solve)\s+/, "").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(?:times|multiplied by)\b/g, "*").replace(/\b(?:divided by|over)\b/g, "/").replace(/×/g, "*").replace(/÷/g, "/").replace(/(\d)\s*x\s*(?=\d)/g, "$1*").replace(/[$,=]/g, "").trim();
  if (/^[\d\s+\-*/().]+$/.test(expr) && /\d\s*[+\-*/]\s*[\d(]/.test(expr) && !/^\d{1,2}\/\d{1,2}(?:\/\d+)?$/.test(expr) && !/^\+?\d[\d\s().-]{8,}$/.test(expr)) {
    const value = calculate(expr);
    if (value !== null) return [say(Number.isFinite(value) ? `${trim(value)}.` : "Dividing by zero is above my pay grade."), offer(...nextUp(w, null, 3))];
  }
  return null;
};

const trim = (n: number) => Number(n.toFixed(4)).toLocaleString("en-US", { maximumFractionDigits: 4 });

/** Small recursive-descent calculator, so nothing the visitor types is ever evaluated as code. */
export function calculate(input: string): number | null {
  const s = input.replace(/\s+/g, "");
  let i = 0;
  const number = (): number | null => {
    if (s[i] === "(") {
      i++;
      const v = sum();
      if (s[i] !== ")") return null;
      i++;
      return v;
    }
    if (s[i] === "-") {
      i++;
      const v = number();
      return v === null ? null : -v;
    }
    const m = /^\d+(?:\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const product = (): number | null => {
    let v = number();
    while (v !== null && (s[i] === "*" || s[i] === "/")) {
      const op = s[i++];
      const r = number();
      if (r === null) return null;
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  function sum(): number | null {
    let v = product();
    while (v !== null && (s[i] === "+" || s[i] === "-")) {
      const op = s[i++];
      const r = product();
      if (r === null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  const v = sum();
  return i === s.length ? v : null;
}

/* ------------------------------------------------- time, date and weather */

export const clockAndSky: Skill = (w, t) => {
  if (/\bwhat(?:'s the| is the)? time (?:is it )?in (?!the\b|my\b|\d)/.test(t)) return [say(`It’s ${fmtTime(w.now)} here. Other time zones are past this demo.`), offer(...nextUp(w, null, 3))];
  if (/\bwhat time is it\b|\bwhat's the time\b|\bcurrent time\b|^time\??$/.test(t)) return [say(`${fmtTime(w.now)}, on this phone anyway.`), offer(...nextUp(w, null, 3))];
  if (/\bwhat(?:'s| is)? (?:the )?(?:day|date)\b|\bwhat day is it\b|\btoday's date\b|\bwhat's today\b/.test(t)) {
    const day = parseWhen(t.replace(/^.*?\b(?:day|date)\b/, ""), w.now).day ?? w.now;
    return [say(`${DAYS[weekday(day)]}, ${fmtDate(day)}.`), offer(...nextUp(w, null, 3))];
  }
  const until = /\bhow (?:long|many days) (?:until|till|to|before)\s+(.+)$/.exec(t);
  if (until) {
    const e = findEvent(w, until[1]);
    const day = e?.start ?? parseWhen(until[1], w.now).day;
    if (day !== undefined) {
      const d = dayDiff(day, w.now);
      return [say(d === 0 ? `It’s today${e ? `, at ${fmtTime(e.start, "short")}` : ""}.` : `${capitalize(plural(d, "day"))}.${e ? ` ${e.title} is ${sayDay(at(day, 9), w.now)}.` : ""}`), offer(...nextUp(w, null, 3))];
    }
  }
  if (/\bweather\b|\bumbrella\b|\bforecast\b|\bis it (?:going to )?(?:rain|raining|cold|hot|warm|sunny)\b|\bwill it rain\b|\bdo i need a (?:jacket|coat|sweater)\b|\btemperature\b/.test(t)) {
    const day = /\btomorrow\b/.test(t) ? addDays(w.now, 1) : w.now;
    const x = weatherFor(w, day);
    const rain = x.icon === "rain";
    const run = /\btomorrow\b/.test(t) && event(w, "run");
    return [
      say(`${/\brain/.test(t) ? (rain ? "Yes. " : "No. ") : ""}${x.text}. High of ${x.high}, low of ${x.low}.${/\bumbrella\b/.test(t) ? (rain ? " Take one." : " You can leave it.") : ""}${run && rain ? " Your morning run with Sam stays dry." : ""}`),
      offer(...(/\btomorrow\b/.test(t) ? [] : ["What about the weather tomorrow?"]), ...nextUp(w, null, 2)),
    ];
  }
  return null;
};

/* ---------------------------------------------------------------- memory */

const possessive = `(?:my\\s+)?(${NAME}|mom|dad|jake|sam|ana|priya|wife|husband|girlfriend|boyfriend|partner|sister|brother|daughter|son|dog|cat|boss|grandma|grandpa|roommate)[’']s`;

export const learn: Skill = (w, t, raw, said) => {
  if (/^(?:remember|note|save|keep) (?:it|this|that)$|^(?:remember|make a note|take a note|note this down|note)$/.test(t)) return [say("Remember what? Text me the thing and I’ll keep it."), offer("I’m vegetarian", "My mom’s birthday is March 3", ...nextUp(w, null, 1))];
  const told = /^(?:remember|make a note|take a note|note down|don[’']?t forget|note|fyi|for future reference|keep in mind|just so you know|btw|by the way)(?:\s+that|\s*[:,-])?\s+(.+)$/i.exec(cleanForTitle(raw));
  const statement = told ? told[1] : cleanForTitle(raw);
  const s = statement.replace(/[’‘]/g, "'");
  if (told && /^to\s+/i.test(told[1])) return reminders(w, `remind me ${told[1].toLowerCase()}`, `remind me ${told[1]}`, said);

  const bday = new RegExp(`^(?:it's\\s+)?(?:${possessive}|(my))\\s+(birthday|anniversary)\\s*(?:is|:|on|falls on)?\\s*(?:on\\s+)?(.+)$`, "iu").exec(s);
  if (bday) {
    const when = parseWhen(bday[4], w.now);
    if (when.day !== undefined) {
      const mine = Boolean(bday[2]);
      const who = mine ? "Your" : `${properNames(capitalize(bday[1].toLowerCase()))}’s`;
      const named = !mine && /^[a-z]/.test(bday[1]) && !findContact(bday[1]) ? `Your ${bday[1]}’s` : who;
      const what = bday[3].toLowerCase();
      const heads = at(addDays(when.day, -7), 9);
      const first = heads > w.now ? heads : at(when.day, 9);
      const name = `${named} ${what}`;
      return [
        remember({ key: `date-${slug(name)}`, topic: mine ? "you" : "people", text: `${name} is ${fmtDate(when.day)}`, quote: raw }),
        setNudge({ key: `date-${slug(name)}`, title: name, at: first, repeat: "yearly", detail: first === heads ? "A week ahead, so there’s time" : "On the day", status: "scheduled" }),
        say(mine && what === "birthday" ? `${fmtDate(when.day)}. I’ll act surprised.` : `Got it, ${fmtDate(when.day)}. I’ll text you a week before, every year.`),
        ask(null),
        offer(...nextUp(w, null, 3)),
      ];
    }
  }

  const name = /^(?:my name is|my name's|i'm called|call me|i go by)\s+([\p{L}'-]{2,24})$/iu.exec(s);
  if (name) {
    const n = capitalize(name[1]);
    return [remember({ key: "name", topic: "you", text: `Goes by ${n}`, quote: raw }), say(`Nice to meet you, ${n}.`), ask(null), offer(...nextUp(w, null, 3))];
  }

  const diet = /^(?:i'm|i am|we're)\s+(?:a |an )?(?:now |mostly )?(vegetarian|vegan|pescatarian)$/i.exec(s) ?? /^i (?:don't|do not|can't) eat meat$/i.exec(s);
  if (diet) {
    const d = capitalize(diet[1]?.toLowerCase() ?? "vegetarian");
    return [remember({ key: "diet", topic: "preferences", text: d, quote: raw }), say("Noted. From now on I’ll only suggest places that do it well."), ask(null), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
  }
  const allergy = /^(?:i'm|i am|i'm really|i am very) allergic to (.+)$/i.exec(s) ?? /^i have an? (.+) allergy$/i.exec(s);
  if (allergy) {
    const what = toSecondPerson(allergy[1]);
    return [remember({ key: `allergy-${slug(what)}`, topic: "you", text: curl(`Allergic to ${what}`), quote: raw }), say(`Noted, and I’ll be strict about it. Nothing with ${what} gets past me.`), ask(null), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
  }
  const other = /^([\p{L}'-]+) (?:is (?:allergic to|vegan|vegetarian|pescatarian)|can't (?:eat|have|drink)|doesn't (?:eat|like|drink)|hates|loves|likes|prefers)\b.*$/iu.exec(s);
  if (other && !/^(?:it|this|that|he|she|they|who|what|everyone|nobody|someone|which|there|here)$/i.test(other[1]) && (told || findContact(other[1]) || /^\p{Lu}/u.test(statement))) {
    const fact = curl(properNames(capitalize(s)));
    const shell = /jake/i.test(other[1]) && /shellfish|shrimp/i.test(s);
    return [remember({ key: shell ? "jake-shellfish" : `about-${slug(s)}`, topic: "people", text: fact, quote: raw }), say(`Got it. I’ll keep that in mind when ${properNames(capitalize(other[1]))}’s around.`), ask(null), offer(...nextUp(w, null, 3))];
  }
  const home = /^i live (?:in|on|at|near)\s+(.+)$/i.exec(s) ?? /^(?:home is|my address is|i(?:'m| am) moving to|i moved to)\s+(.+)$/i.exec(s);
  if (home) {
    const place = curl(home[1].replace(/^(?:in|on|at)\s+/i, "").replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(?:The|Of|And|In|On|At)\b/g, (x) => x.toLowerCase()));
    return [remember({ key: "home", topic: "places", text: `Home is ${place}`, quote: raw }), say("Updated. I’ll look closer to there from now on."), ask(null), offer(...nextUp(w, null, 3))];
  }
  const seat = /\b(aisle|window|middle)(?: seat)?\b/i.exec(s);
  if (seat && /\b(?:prefer|like|always|love|want|hate|seat)\b/i.test(s) && !/\bhate\b/i.test(s)) {
    const which = seat[1].toLowerCase();
    const flight = event(w, "flight-ny");
    return [
      ...(which === "window" ? [remember({ key: "seat-window", topic: "preferences", text: "Window seat, always", quote: raw })] : [{ do: "forget" as const, key: "seat-window" }, remember({ key: "seat-aisle", topic: "preferences", text: `${capitalize(which)} seat, always`, quote: raw })]),
      ...(flight && which === "window" ? [{ do: "patch" as const, key: "fare", card: { seat: "14A" } }, setEvent({ key: "flight-ny", title: flight.title, start: flight.start, end: flight.end, place: "SFO, seat 14A", status: "confirmed" }), say("Noted for good, and I moved you to 14A for New York.")] : [say(which === "middle" ? "Nobody has ever said that before. Noted." : `Noted. ${capitalize(which)} from now on.`)]),
      ask(null),
      offer(...nextUp(w, null, 3)),
    ];
  }
  const fav = /^my fav(?:ou?rite)?\s+(.+?)\s+(?:is|are)\s+(.+)$/i.exec(s);
  if (fav) {
    const text = curl(properNames(`Favorite ${toSecondPerson(fav[1])}: ${toSecondPerson(fav[2])}`));
    return [remember({ key: `fav-${slug(fav[1])}`, topic: "preferences", text, quote: raw }), say("Good to know. I’ll use that."), ask(null), offer(...nextUp(w, null, 3))];
  }
  const attribute = /^my\s+(.{2,40}?)\s+(?:is|are|=)\s+(.+)$/i.exec(s);
  if (attribute && !/^(?:day|life|back|head|battery|phone|flight|package|order|boss|house)$/i.test(attribute[1]) && !/\b(?:broken|dead|dying|late|killing|hurting|annoying|sick)\b/i.test(attribute[2])) {
    const text = curl(properNames(`Your ${toSecondPerson(attribute[1])} is ${toSecondPerson(attribute[2])}`));
    return [remember({ key: `my-${slug(attribute[1])}`, topic: "you", text, quote: raw }), say("I’ll remember that."), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
  }
  const taste = /^i\s+(?:really\s+|absolutely\s+|always\s+|never\s+)?(?:love|like|hate|prefer|enjoy|avoid|drink|eat|take|wear|work|run|play|study|teach|own|drive|don't (?:like|eat|drink|do|want|work)|can't (?:eat|have|stand))\s+(.+)$/i.exec(s);
  const passing = /^i\s+(?:\w+\s+)?(?:like|love|hate|want|do|eat|drink|take|prefer|have|stand)\s+(?:you|this|it|that|them|these|those|one|any|anything)\b|^i\s+(?:don't|do not)\s+(?:want|do)\b/i;
  if (taste && !passing.test(s)) {
    return [remember({ key: `fact-${slug(s.replace(/^i\s+/i, ""))}`, topic: /\bwork\b/i.test(s) ? "work" : /\balways|every|never\b/i.test(s) ? "routines" : "preferences", text: properNames(toFact(statement)), quote: raw }), say(pick(["Noted.", "Good to know. I’ll use that.", "Got it, that’s in memory."], s)), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
  }
  if (told) {
    return [remember({ key: `note-${slug(s)}`, topic: "you", text: properNames(toFact(told[1])), quote: raw }), say("I’ll remember that."), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
  }
  return null;
};

export const recall: Skill = (w, t) => {
  if (/\bwhat (?:do|did|have) (?:you|u) (?:know|remember|learn(?:ed)?|have|got|saved?)(?: (?:about|on) me| so far)?$|\bwhat do you know\b|\bwhat have you (?:learned|saved)\b|\bshow (?:me )?(?:your|my) memor(?:y|ies)\b/.test(t)) {
    if (!w.memories.length) return [say("Nothing. You cleared it."), ask(null), offer("I’m vegetarian", "I live in Oakland")];
    return [
      card({ kind: "facts", title: "What I remember", items: w.memories.slice(0, 8).map((m) => m.text) }, "memory"),
      say(w.memories.length > 8 ? `Those are the latest eight of ${w.memories.length}. Say “forget” and any of it goes.` : "That’s all of it, and it’s yours. Say “forget” and any of it goes."),
      ask(null),
      offer(memory(w, "seat-window") ? "Forget the window seat" : `Forget “${w.memories[0].text}”`, "How do you know that about Jake?"),
    ].map((s) => (s.do === "offer" && !memory(w, "jake-shellfish") ? { ...s, options: s.options.slice(0, 1) } : s));
  }
  const how = /\b(?:how do you know|how did you know|why do you (?:think|say)|where did you (?:get|hear|learn)|who told you)\b(.*)$/.exec(t);
  if (how) {
    const m = findMemory(w, how[1]) ?? w.memories[0];
    if (!m) return [say("I don’t have anything saved."), offer(...nextUp(w, null, 3))];
    return [say(m.quote ? `You told me ${dayDiff(w.now, m.learnedAt) === 0 ? "today" : `on ${fmtDate(m.learnedAt)}`}: “${curl(m.quote)}”` : `${m.source ?? "You told me"}. That’s where I got “${m.text}”.`), ask(null), offer(`Forget “${m.text}”`, ...nextUp(w, null, 2))];
  }
  const forget = /^(?:please )?(?:forget|delete|erase|unlearn|clear)\b(?: about| that| the memory(?: that| about)?)?\s*(.*)$/.exec(t);
  if (forget && (/^(?:forget|unlearn|erase)/.test(t) || /\bmemor/.test(t))) {
    const what = forget[1].replace(/[“”"]/g, "").trim();
    if (/^(?:everything|all(?: of it| my data)?|it all|me|my data|all memories|your memory|memory|my memory)$/.test(what)) {
      return [say(`Everything? That’s ${plural(w.memories.length, "thing")}, and there’s no undo.`), ask({ id: "forget-all" }), offer("Yes, forget everything", "No, keep it")];
    }
    const m = !what || /^(?:it|that|this|last one)$/.test(what) ? w.memories[0] : findMemory(w, what);
    if (!m) return [say("I don’t have that saved, so there’s nothing to forget."), ask(null), offer("What do you know about me?")];
    return [{ do: "forget", key: m.key }, say(`Forgotten: “${m.text}”.`), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
  }
  return null;
};

function findMemory(w: World, phrase: string) {
  const words = phrase.toLowerCase().replace(/\ballerg(?:y|ies|ic)\b/g, "allergic can't eat").replace(/[’']/g, "'").split(/[^\p{L}\p{N}']+/u).filter((x) => x.length > 2 && !["the", "that", "about", "can't", "and", "you", "know", "my"].includes(x));
  const scored = w.memories.map((m) => ({ m, s: words.filter((x) => `${m.text} ${m.quote ?? ""}`.toLowerCase().includes(x)).length })).sort((a, b) => b.s - a.s);
  return scored[0]?.s ? scored[0].m : undefined;
}

export function answerForgetAll(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  if (a.id !== "forget-all" || pass === "last") return null;
  if (pass === "now") {
    // "Just the allergy thing"
    const one = /^(?:no[, ]+)?(?:just|only)(?: forget)? (?:the |about |that )*(.+?)(?: (?:thing|one|part|bit|memory))?$/.exec(s.all);
    const m = one && !/^(?:it|that|this|do it|yes|forget)$/.test(one[1]) ? findMemory(w, one[1]) : undefined;
    if (m) return [{ do: "forget", key: m.key }, say(`Only that one, then. Forgotten: “${m.text}”.`), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
    if (/^(?:why|what (?:would|will) (?:you|i|that|it)|what do (?:you|i) (?:lose|forget|delete|erase)|what(?:'s| is) everything|like what)\b/.test(s.t)) return [say(/^why/.test(s.t) ? "Because there’s no undo. I’d hate to lose something you still want." : `That’s ${plural(w.memories.length, "thing")} you’ve told me. Your calendar and reminders stay.`), ask(a), offer("Yes, forget everything", "No, keep it", "What do you know about me?")];
  }
  switch (readFor(w, a, s, pass)) {
    case "yes":
      return [...w.memories.map((m): Step => ({ do: "forget", key: m.key })), say("Done. I don’t know a thing about you."), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
    case "no":
    case "mine":
      return [say("Keeping it."), ask(null), offer(...nextUp(w, null, 3))];
    case "wait":
      return [say("No rush. Nothing’s gone."), ask(a), offer("Yes, forget everything", "No, keep it")];
    default:
      return null;
  }
}

/* ----------------------------------------------------- about the product */

export type Topic = "price" | "privacy" | "android" | "waitlist" | "how" | "cancel" | "integrations" | "number" | "approve";

export function faqAnswer(w: World, topic: Topic): Step[] {
  const plus = planById("plus");
  const home = planById("household");
  switch (topic) {
    case "price":
      return [
        say(`Free for 50 texts a month. Plus is $${plus.monthly} a month, or $${plus.yearly} if you pay for the year ($${yearlyTotal(plus)}). A household of five is $${home.monthly}.`),
        card({ kind: "link", title: "Plans", description: "Start free. Pay when it’s saving you time.", href: "#pricing", art: "pricing" }, "plans"),
        offer("Join the waitlist", ...nextUp(w, null, 2)),
      ];
    case "privacy":
      return [
        say("Your texts aren’t sold and don’t train anyone’s model. You can see everything I remember, and delete any of it."),
        card({ kind: "link", title: "You’re in charge", description: "What it keeps, what it asks first, how to erase it.", href: "#control", art: "privacy" }, "control"),
        offer("What do you know about me?", ...nextUp(w, null, 2)),
      ];
    case "android":
      return [say("Yes. iMessage on iPhone, regular texts on everything else. Same number, same memory."), offer("What do you cost?", ...nextUp(w, null, 2))];
    case "how":
      return [say("You save me as a contact and text me. There’s no app and nothing to learn."), say("I ask before anything leaves your hands: a booking, a payment, a message to someone else."), offer(...nextUp(w, null, 3))];
    case "cancel":
      return [say("Text STOP and it stops. No forms, no phone call. You can export or erase everything first."), offer(...nextUp(w, null, 3))];
    case "integrations":
      return [say("Your calendar, mail, contacts and to-do list. You pick which, and you can unplug any of them."), offer("Is it private?", ...nextUp(w, null, 2))];
    case "number":
      return [
        say(`${SITE.phoneDisplay}. It’s a demo number, so texts to it won’t land, but you can save the card.`),
        card({ kind: "link", title: "TextPilot", description: SITE.phoneDisplay, href: "/api/contact", art: "contact" }, "contact"),
        offer("Join the waitlist", ...nextUp(w, null, 2)),
      ];
    case "approve":
      return [say("Nothing goes out without your yes. I draft, you decide."), offer(...nextUp(w, null, 3))];
    case "waitlist":
      return [say("Text me your email and I’ll put you on the list."), ask({ id: "waitlist" }), offer("Never mind")];
  }
}

export const faq: Skill = (w, t) => {
  const has = (re: RegExp) => re.test(t);
  if (has(/\bhow much (?:is|are|does|do|would|will) (?:it|this|you|textpilot|that|the app|plus)\b|\bpric(?:e|es|ing)\b|\bcost\b|\bsubscription\b(?!.*cancel)|\bis (?:it|this) free\b|\bfree (?:plan|trial|version)\b|\bplans? (?:do you|are)\b/) && !has(/\bflight|fare|ticket|cancel\b/)) return faqAnswer(w, "price");
  if (has(/\bprivacy\b|\bprivate\b|\bsecure\b|\bsafe\b.*\b(?:data|info|this|it|you)\b|\bis (?:it|this) safe\b|\bmy data\b|\bsell(?:ing)? my\b|\bread my (?:texts|messages|email)\b|\bwho can see\b|\bencrypt/)) return faqAnswer(w, "privacy");
  if (has(/\bandroid\b|\bwhatsapp\b|\bsms\b|\bgreen bubble|\bwithout an? iphone\b|\bipad\b|\bmac\b|\bworks? on\b/)) return faqAnswer(w, "android");
  if (has(/\bcancel (?:my )?(?:subscription|account|plan|anytime)\b|\bhow do i (?:cancel|quit|unsubscribe|leave)\b/)) return faqAnswer(w, "cancel");
  if (has(/\bwait ?list\b|\bsign (?:me )?up\b|\bjoin\b|\bearly access\b|\bhow (?:do|can) i (?:(?:get|try|use|buy|have) (?:it|this|you|one|textpilot|access|started|in|on)|start|join)\b|\bwhen (?:does|do|will|is) (?:it|this|you) (?:launch|available|come out|out|live)\b|\bi want (?:this|it|in)\b|\bget started\b/)) return faqAnswer(w, "waitlist");
  if (has(/\bgoogle calendar\b|\boutlook\b|\bintegrat|\bconnect (?:to|with|my)\b|\bwork with\b|\bslack\b|\bnotion\b|\bgmail\b/)) return faqAnswer(w, "integrations");
  if (has(/\byour (?:phone )?number\b|\bcontact card\b|\bsave you\b|\badd you\b|\bvcard\b/)) return faqAnswer(w, "number");
  if (has(/\b(?:do|will|would) you (?:ask|check|send|buy|spend|book)\b.*\b(?:first|without|before|permission)\b|\bwithout (?:asking|my permission|telling me)\b/)) return faqAnswer(w, "approve");
  if (has(/\bhow (?:do you|does (?:it|this|that)) work\b|\bdo i need an? app\b|\bdownload\b|\bapp store\b/)) return faqAnswer(w, "how");
  return null;
};

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;

export function joinList(w: World, email: string): Step[] {
  return [
    { do: "effect", effect: { type: "waitlist", email } },
    say("Thanks. I’ll email you the minute there’s a spot."),
    say("While you wait, keep testing me."),
    ask(null),
    offer(...nextUp(w, null, 3)),
  ];
}

export const waitlist: Skill = (w, t, raw) => {
  const m = EMAIL.exec(raw);
  if (!m) return null;
  return /\bwait ?list\b|\bsign\b|\bjoin\b|\bemail is\b|\badd me\b|\bin\b/.test(t) || raw.trim().length <= m[0].length + 4 ? joinList(w, m[0]) : null;
};

/** "Text me your email." */
export function answerWaitlist(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  if (a.id !== "waitlist" || pass === "before") return null;
  const m = EMAIL.exec(s.raw);
  if (m) return joinList(w, m[0]);
  const spoken = /^(?:(?:it's|its|my email is|that's)\s+)?([a-z0-9._%+-]+) at ([a-z0-9-]+(?:\.[a-z0-9-]+)*(?:\.| dot )[a-z]{2,})$/i.exec(s.raw.trim().replace(/[’]/g, "'"));
  if (spoken) return joinList(w, `${spoken[1]}@${spoken[2].replace(/ dot /g, ".")}`.toLowerCase());
  if (pass === "now" && /^(?:why|what for|what(?:'s| is) (?:it|that|this) for|what (?:do|will) you do with|do i have to|is (?:it|that) (?:free|safe|private)|will you (?:spam|sell)|what happens)\b/.test(s.t)) {
    return [say(/\bfree\b/.test(s.t) ? "Joining is free, and so are your first 50 texts a month." : "Only to tell you when there’s a spot. One email, and nothing else."), ask(a), offer("Never mind")];
  }
  if (/@|\bdot com\b/.test(s.t)) return [say("That doesn’t look like an email address. Mind checking it?"), ask(a), offer("Never mind")];
  switch (readReply(w, s, pass)) {
    case "no":
    case "mine":
      return [say("No pressure."), ask(null), offer(...nextUp(w, null, 3))];
    case "yes":
      return [say("Then all I need is your email."), ask(a), offer("Never mind")];
    case "wait":
      return [say("No rush. The offer stands."), ask(a), offer("Never mind")];
    default:
      return null;
  }
}

/* ------------------------------------------------------------- manners */

export const partOfDayGreeting = (w: World) => capitalize(partOfDay(w.now));

