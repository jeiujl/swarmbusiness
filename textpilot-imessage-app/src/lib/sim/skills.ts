import { planById, yearlyTotal } from "@/content/pricing";
import { SITE } from "@/content/site";
import {
  addDays, at, DAY, dayDiff, DAYS, dayStart, fmtDate, fmtDay, fmtSpoken, fmtTime, HOUR, MINUTE, nextOccurrence, partOfDay, sameDay, sayDay, sayDuration, sayRepeat, weekday,
} from "./clock";
import { CONTACTS, CUISINE_WORDS, findContact, SCENARIOS } from "./data";
import { ask, card, isNo, isYes, nextUp, offer, plural, react, remember, say, setEvent, setNudge, setTask, skip, spell } from "./kit";
import { agendaItems, draft, freeSlot, moveCall, table, weatherFor } from "./scenarios";
import { capitalize, cleanForTitle, curl, joinNames, lowerFirst, money, pick, sayMoney, slug, toFact, toSecondPerson, toTitle } from "./text";
import type { Ask, CalendarEvent, MealKind, Nudge, Repeat, SimTime, Step, World } from "./types";
import { parseParty, parseWhen, type When } from "./when";
import { conflict, event, eventsOn, memory, nudge } from "./world";

/*
 * Everything the assistant can do beyond the six presets. Each skill looks at
 * the visitor's text and either answers or returns null to let the next one try.
 *
 * t:   lower-cased, shorthand expanded, polite openers removed. For matching.
 * raw: what they typed, same openers removed. For titles and messages.
 */
export type Skill = (w: World, t: string, raw: string) => Step[] | null;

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

/** "at 5 PM", "tomorrow at 9 AM", "Friday at 7 PM" */
export function sayAt(t: SimTime, now: SimTime): string {
  const clock = fmtTime(t, "short");
  if (sameDay(t, now)) return t - now < HOUR ? `in ${sayDuration(t - now)}` : `at ${clock}`;
  return `${sayDay(at(t, 9), now)} at ${clock}`;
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
    .replace(/^wake me(?: up)?\b\s*/i, "");

  // "10 minutes before my 3pm": tied to something on the calendar.
  const before = /^(?:to\s+(.+?)\s+)?(\d+|an?|half an?|five|ten|fifteen|twenty|thirty)\s*(minutes?|mins?|hours?|hrs?|days?)\s+before\s+(.+)$/i.exec(body.replace(/[\s.!?]+$/, ""));
  if (before) {
    const e = findEvent(w, before[4]);
    const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 } as Record<string, number>)[before[2].toLowerCase()] ?? Number(before[2]);
    const unit = /^d/i.test(before[3]) ? DAY : /^h/i.test(before[3]) ? HOUR : MINUTE;
    if (e && e.start - n * unit > w.now) return setReminder(w, before[1] ? title(before[1]) : e.title, { at: e.start - n * unit });
  }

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
      say(`Sure. When should I remind you to ${lowerFirst(name)}?`),
      ask({ id: "reminder-when", title: name }),
      offer("In an hour", ...(t8 > w.now ? ["Tonight at 8"] : []), "Tomorrow morning"),
    ];
  }
  const steps = setReminder(w, name, { at: moment, repeat: when.repeat });
  return wake ? steps.map((s) => (s.do === "say" ? say(`${capitalize(sayAt(moment, w.now).replace(/^at /, ""))}. I’ll keep texting until you answer.`) : s)) : steps;
};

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

/** A reminder arriving. Used by "skip ahead", and by the live clock when one comes due. */
export function fire(w: World, key: string): Step[] {
  const n = nudge(w, key);
  if (!n) return [];
  const isTimer = key === "timer";
  const lines: Record<string, string> = { timer: "Time’s up.", marlow: "Marlow in 10 minutes. Priya has a hard stop, so lead with billing.", briefing: "Morning. Your briefing’s ready." };
  const text = lines[key] ?? (key.startsWith("leave-") ? `${n.title.replace(/^Leave for/, "Time to leave for")}. Your table’s in 25 minutes.` : key === "passport-hold" ? "Passport time. Twenty minutes, form and photo, done." : `${n.title}${/[.!?]$/.test(n.title) ? "" : "."}`);
  return [
    say(text),
    n.repeat && n.at !== undefined
      ? setNudge({ ...pickNudge(n), at: nextOccurrence(n.at, n.repeat, Math.max(n.at, w.now)), status: "scheduled" })
      : { do: "nudge-status", key, status: "done" },
    ask({ id: "reminder-fired", key, title: n.title }),
    offer("Done", isTimer ? "5 more minutes" : "Snooze 10 minutes"),
  ];
}

export function answerReminder(w: World, a: Ask, t: string, raw: string): Step[] | null {
  if (a.id === "reminder-when") {
    if (isNo(t)) return [say("Okay, no reminder."), ask(null), offer(...nextUp(w, null, 3))];
    let when = parseWhen(raw, w.now);
    // "5", "7:30", "half an hour" on their own only make sense as an answer here.
    if (resolveMoment(when, w.now) === undefined) when = parseWhen(/^\d{1,2}$/.test(t) ? `at ${t}` : `in ${t}`, w.now);
    const moment = resolveMoment(when, w.now);
    if (moment === undefined || when.rest.split(" ").length > 4) return null;
    return setReminder(w, a.title === "Timer" ? `Timer, ${sayDuration(moment - w.now)}` : a.title, { at: moment, repeat: when.repeat });
  }
  if (a.id === "reminder-what") {
    if (isNo(t)) return [say("Okay, never mind."), ask(null), offer(...nextUp(w, null, 3))];
    const when = parseWhen(raw, w.now);
    const name = title(when.rest || raw);
    const moment = resolveMoment(when, w.now) ?? a.at;
    if (moment === undefined) return [say(`When should I remind you to ${lowerFirst(name)}?`), ask({ id: "reminder-when", title: name }), offer("In an hour", "Tomorrow morning")];
    return setReminder(w, name, { at: moment, repeat: when.repeat ?? a.repeat });
  }
  if (a.id === "reminder-set") {
    if (/^skip\b|\b(?:skip|jump|fast[- ]?forward) (?:ahead|to)\b/.test(t)) {
      return [skip(Math.max(1, Math.round((a.at - w.now) / MINUTE))), ...fire(w, a.key)];
    }
    if (/^(?:cancel|delete|undo|stop|scrap)(?: (?:it|that|this|(?:the|that|my) (?:reminder|timer|alarm|nudge)))?$|^never ?mind$|^nvm$/.test(t)) {
      return [{ do: "nudge-status", key: a.key, status: "cancelled" }, { do: "patch", key: a.key, card: { state: "cancelled" } }, say("Cancelled."), ask(null), offer(...nextUp(w, null, 3))];
    }
    const change = /^(?:actually|make it|change it to|no|move it to|better)\b/.test(t) ? parseWhen(raw, w.now) : null;
    const moment = change && resolveMoment(change, w.now);
    if (moment) return [{ do: "patch", key: a.key, card: { at: moment } }, setNudge({ key: a.key, title: a.title, at: moment, status: "scheduled" }), say(`Changed. I’ll text you ${sayAt(moment, w.now)}.`), ask({ ...a, at: moment }), offer(...nextUp(w, null, 3))];
    return null;
  }
  if (a.id === "reminder-fired") {
    if (/\bsnooze\b|\bmore min|\blater\b|\bnot yet\b/.test(t)) {
      const m = /(\d+)/.exec(t);
      const min = m ? Number(m[1]) : 10;
      const next = w.now + min * MINUTE;
      return [
        setNudge({ key: a.key, title: a.title, at: next, status: "scheduled" }),
        say(`Okay, again at ${fmtSpoken(next)}.`),
        ask({ id: "reminder-set", key: a.key, title: a.title, at: next }),
        offer(`Skip ahead to ${fmtTime(next, "short")}`, ...nextUp(w, null, 2)),
      ];
    }
    if (/^(?:done|did it|finished|did|completed|yes|yep|ok)\b/.test(t) || isYes(t)) {
      return [react("like"), { do: "patch", key: a.key, card: { state: "done" } }, say("Nice. Off the list."), ask(null), offer(...nextUp(w, null, 3))];
    }
  }
  return null;
}

/* -------------------------------------------------------------- calendar */

/** Find an event by name ("the dentist"), person ("my call with priya") or time ("my 3pm"). */
export function findEvent(w: World, phrase: string): CalendarEvent | undefined {
  const upcoming = w.events.filter((e) => e.status !== "cancelled" && e.end > w.now);
  const p = phrase.toLowerCase().replace(/[’]/g, "'").replace(/\b(?:my|the|a|an|today's|tomorrow's|appointment|appt|meeting|with|event)\b/g, " ").trim();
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
  if (/\bnext\b/.test(phrase.toLowerCase()) && !p.replace(/\bnext\b/, "").trim()) return upcoming[0];
  const words = p.split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !["next", "call", "for", "and"].includes(x));
  if (!words.length) return /\bcall\b/.test(p) ? upcoming.find((e) => /call/i.test(`${e.place} ${e.title}`)) : undefined;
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
    return [say(`Nothing ${today ? "left today" : sayDay(at(day, 9), w.now)}.${wx} Want to keep it that way?`), ask(null), offer(...nextUp(w, null, 3))];
  }
  return [
    card({ kind: "agenda", day, items }, `agenda-${dayStart(day) / DAY}`),
    say(`${capitalize(spell(items.length))} ${items.length === 1 ? "thing" : "things"} ${today ? "left today" : name === "Tomorrow" ? "tomorrow" : `on ${name}`}, starting at ${fmtTime(items[0].at, "short")}.${wx}`),
    ask(null),
    offer(...nextUp(w, null, 3)),
  ];
}

export const calendarQuery: Skill = (w, t, raw) => {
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
        return [say(`${same.title} is already on for ${sayDay(same.start, w.now)} at ${fmtTime(same.start, "short")}. Is this another one?`), ask({ id: "event-when", title: name }), offer("No, that’s the one", `Yes, ${sayDay(at(addDays(w.now, 2), 9), w.now)} at 10 AM`)];
      }
      if (block) {
        const start = freeSlot(w, minutes);
        return book(w, name, start, start + minutes * MINUTE);
      }
      const day = when.day !== undefined ? ` ${sayDay(at(when.day, 9), w.now)}` : "";
      return [say(day ? `What time${day}?` : "When is it?"), ask({ id: "event-when", title: name }), offer(...(day ? ["10 AM", "2 PM", "6 PM"].map((x) => `${capitalize(day.trim())} at ${x}`) : ["Tomorrow at 10 AM", "Friday at 2 PM"]))];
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
  const key = `e-${slug(name)}-${dayStart(start) / DAY}`;
  const who = people.find((p) => p !== "Mom" && p !== "Dad") ?? people[0];
  return [
    setEvent({ key, title: name, start, end, people: people.length ? people : undefined, repeat: o.repeat, status: "confirmed" }),
    card({ kind: "event", title: name, start, end, people: people.length ? people : undefined, repeat: o.repeat, state: "added" }, key),
    say(o.repeat ? `On your calendar. ${sayRepeat(o.repeat, start)} at ${fmtTime(start, "short")}, starting ${sayDay(at(start, 9), w.now)}.` : `On your calendar, ${sayDay(start, w.now)} at ${fmtTime(start, "short")}.`),
    ask(null),
    offer(...(who ? [`Tell ${who} it’s ${sayDay(start, w.now)} at ${fmtSpoken(start)}`] : []), ...nextUp(w, null, 2)),
  ];
}

export function answerEvent(w: World, a: Ask, t: string, raw: string): Step[] | null {
  if (a.id === "event-when") {
    if (isNo(t) || /\bthat's the one\b/.test(t)) return [say("Okay, leaving it as it is."), ask(null), offer(...nextUp(w, null, 3))];
    let when = parseWhen(raw, w.now);
    if (when.at === undefined && /^\d{1,2}(:\d\d)?$/.test(t)) when = parseWhen(`at ${t}`, w.now);
    if (when.at === undefined || when.rest.split(" ").length > 4) return null;
    return book(w, a.title, when.at, when.end ?? when.at + HOUR, { repeat: when.repeat });
  }
  if (a.id === "event-pick") {
    if (isNo(t) || /\bleave it\b/.test(t)) return [say("Okay, leaving it."), ask(null), offer(...nextUp(w, null, 3))];
    if (isYes(t) || /\banyway\b|\bhold it\b|\badd it\b|\bput it back\b/.test(t)) {
      if (a.title === "Marlow Goods renewal") {
        return [
          setEvent({ key: "marlow", title: a.title, start: a.start, end: a.end, place: "Video call", people: ["Priya Shah", "Tom Ellis"], status: "confirmed" }),
          say("Back on at 3."),
          ask(null),
          offer(SCENARIOS.call.text, ...nextUp(w, "call", 2)),
        ];
      }
      return book(w, a.title, a.start, a.end, { force: true });
    }
    if (/\bremind\b/.test(t)) return setReminder(w, a.title, { at: a.start });
    const when = parseWhen(/^\d{1,2}(:\d\d)?$/.test(t) ? `at ${t}` : raw.replace(/^make it\s+(\d)/i, "at $1"), a.start);
    if (when.at !== undefined && when.rest.split(" ").length <= 4) {
      const start = when.explicitDay ? when.at : dayStart(a.start) + (when.at - dayStart(when.at));
      return book(w, a.title, start, start + (a.end - a.start));
    }
  }
  return null;
}

export const calendarEdit: Skill = (w, t, raw) => {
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
      if (when.at !== undefined && when.explicitTime) start = when.explicitDay ? when.at : dayStart(e.start) + (when.at - dayStart(when.at));
      else if (when.day !== undefined) start = when.day + (e.start - dayStart(e.start));
    }
    if (start === undefined) return [say(`Move ${e.title} to when?`), ask({ id: "event-pick", title: e.title, start: e.start, end: e.end }), offer("Tomorrow at 10 AM", "Leave it")];
    return shiftEvent(w, e, start);
  }

  const cancel = /^(?:cancel|delete|remove|drop|clear|call off|get rid of|take off)\s+(.+)$/.exec(t);
  if (cancel) {
    const what = cancel[1].replace(/\s+(?:from|off) (?:my |the )?(?:calendar|list|reminders)$/, "");
    if (/^(?:everything|my day|my calendar|all my meetings|all)$/.test(what)) {
      return [say("All of it? I’d rather not guess. Which one should go?"), ask(null), offer(...eventsOn(w, w.now).filter((e) => e.end > w.now).slice(0, 3).map((e) => `Cancel ${e.title}`))];
    }
    if (/\b(?:reminder|nudge|alarm|timer|briefing)\b/.test(what)) {
      const word = what.replace(/\b(?:my|the|reminder|nudge|alarm|to|about|for)\b/g, " ").trim();
      const n = w.nudges.find((x) => (x.status === "scheduled" || x.status === "watching") && (!word || x.title.toLowerCase().includes(word) || x.key === word)) ;
      if (n) return [{ do: "nudge-status", key: n.key, status: "cancelled" }, say(`Cancelled “${n.title}”.`), ask(null), offer(...nextUp(w, null, 3))];
    }
    const e = findEvent(w, what);
    if (e) {
      const names = e.people?.map((p) => p.split(" ")[0]) ?? [];
      return [
        { do: "event-cancel", key: e.key },
        ...(e.key.startsWith("table-") ? [{ do: "patch" as const, key: "table", card: { state: "released" } }] : []),
        ...(nudge(w, `leave-${e.key}`) ? [{ do: "nudge-status" as const, key: `leave-${e.key}`, status: "cancelled" as const }] : []),
        ...(e.key === "marlow" && nudge(w, "marlow") ? [{ do: "nudge-status" as const, key: "marlow", status: "cancelled" as const }] : []),
        card({ kind: "event", title: e.title, start: e.start, end: e.end, place: e.place, people: e.people, state: "cancelled" }, `cancelled-${e.key}`),
        say(`${e.title} is off your calendar.${names.length ? ` Want me to tell ${joinNames(names)}?` : ""}`),
        ask(null),
        offer(...(names.length ? [`Tell ${names[0]} I have to cancel`] : []), ...nextUp(w, null, 2)),
      ];
    }
    const k = findTask(w, what);
    if (k) return [{ do: "task-done", key: k.key }, say(`Took “${k.title}” off your list.`), ask(null), offer(...nextUp(w, null, 3))];
    const n = w.nudges.find((x) => x.status !== "cancelled" && x.status !== "done" && what.split(" ").some((q) => q.length > 3 && x.title.toLowerCase().includes(q)));
    if (n) return [{ do: "nudge-status", key: n.key, status: "cancelled" }, say(`Cancelled “${n.title}”.`), ask(null), offer(...nextUp(w, null, 3))];
    return [say("I can’t find that. Want to see what’s on?"), ask(null), offer("What’s on my calendar today?", "What’s on my list?")];
  }
  return null;
};

function shiftEvent(w: World, e: CalendarEvent, start: SimTime): Step[] {
  if (e.key === "marlow") return moveCall(w, start);
  if (start <= w.now) return [say("That’s already gone by. What time instead?"), ask({ id: "event-pick", title: e.title, start: e.start, end: e.end }), offer("Tomorrow at 10 AM", "Leave it")];
  const end = start + (e.end - e.start);
  const busy = conflict(w, start, end, e.key);
  const names = e.people?.map((p) => p.split(" ")[0]) ?? [];
  const leave = start - 25 * MINUTE;
  return [
    setEvent({ key: e.key, title: e.title, start, end, place: e.place, people: e.people, repeat: e.repeat, status: "confirmed" }),
    ...(nudge(w, `leave-${e.key}`) && leave > w.now ? [setNudge({ ...pickNudge(nudge(w, `leave-${e.key}`)!), at: leave, status: "scheduled" })] : []),
    ...(e.key.startsWith("table-") ? [{ do: "patch" as const, key: "table", card: { start } }] : []),
    card({ kind: "event", title: e.title, start, end, place: e.place, people: e.people, repeat: e.repeat, state: "moved", was: e.start }, `moved-${e.key}`),
    say(`Moved to ${sayDay(start, w.now)} at ${fmtTime(start, "short")}.${busy ? ` Heads up, it now overlaps ${busy.title}.` : ""}`),
    ask(null),
    offer(...(names.length ? [`Tell ${names[0]} it’s now ${fmtSpoken(start)}`] : []), ...nextUp(w, null, 2)),
  ];
}

/** The parts of a nudge a step may set. */
const pickNudge = ({ key, title, detail, repeat, trigger }: Nudge) => ({ key, title, detail, repeat, trigger });

/* ----------------------------------------------------------------- tasks */

/** "today" and "tomorrow" sit mid-line; real day names keep their capitals. */
const dayInList = (t: SimTime, now: SimTime) => fmtDay(t, now).replace(/^(?:Today|Tomorrow|Yesterday)$/, (d) => d.toLowerCase());

const findTask = (w: World, phrase: string) => {
  const words = phrase.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !["the", "my", "and", "for"].includes(x));
  return w.tasks.find((k) => !k.done && words.some((x) => k.title.toLowerCase().includes(x)));
};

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
  if (!name || /^(?:it|this|that)$/i.test(name)) return null;
  const due = resolveMoment(when, w.now);
  return [
    setTask({ key: `t-${slug(name)}`, title: name, due, done: false }),
    say(due ? `Added, due ${sayDay(at(due, 9), w.now)}. Want a nudge too?` : `“${name}” is on your list. Want a nudge too?`),
    ask({ id: "reminder-when", title: name }),
    offer(...(at(w.now, 18) > w.now ? ["Tonight at 6"] : []), "Tomorrow morning", "No, that’s fine"),
  ];
};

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

  if (!body) return [say(`What should I say to ${first}?`), ask({ id: "outbound-body", to: name, via }), offer("Running 10 minutes late", "Call you tonight?", "Happy birthday!")];
  return draft(w, { key: `to-${slug(first)}`, to: name, via, body: compose(verb, body), subject: via === "email" ? subjectOf(body) : undefined, reply: known ? { from: first, text: pick(known.replies, body) } : undefined }, pick([`Here’s what I’d send ${first}. Good to go?`, "How’s this?"], body));
};

/** Turn an instruction into the message itself: "ask ana if she's coming" sends "Are you coming?" */
export function compose(verb: string, body: string): string {
  const s = cleanForTitle(body).replace(/[’‘]/g, "'");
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
  return /[.!?…)]$|\p{Extended_Pictographic}$/u.test(out) ? out : `${out}${/^(?:happy|congrat|merry|good luck|love|thank)/i.test(out) ? "!" : "."}`;
}

const subjectOf = (body: string) => {
  const words = capitalize(cleanForTitle(body).replace(/^(?:about|that|to)\s+/i, "")).split(" ");
  return curl(words.slice(0, 6).join(" ") + (words.length > 6 ? "…" : ""));
};

export function answerPeople(w: World, a: Ask, t: string, raw: string): Step[] | null {
  if (a.id !== "outbound-body") return null;
  if (isNo(t)) return [say("Okay, nothing sent."), ask(null), offer(...nextUp(w, null, 3))];
  const known = findContact(a.to);
  const first = a.to.split(" ")[0];
  return draft(w, { key: `to-${slug(first)}`, to: a.to, via: a.via, body: compose("tell", raw), subject: a.via === "email" ? subjectOf(raw) : undefined, reply: known ? { from: first, text: pick(known.replies, raw) } : undefined }, "Good to go?");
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
  if (!wants) return null;
  if (/\b(?:order|deliver|delivery|takeout|take out)\b/.test(t)) return null;
  // "Lunch with Ana tomorrow at 1" is a plan for the calendar, not a request for a table.
  if (/^(?:a )?(?:dinner|lunch|brunch|breakfast|drinks|supper|coffee)\s+with\b/.test(t)) return null;
  if (/\byesterday\b|\blast (?:night|week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.test(t)) {
    return [say("That one’s already happened. Tonight instead?"), ask(null), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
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
      say(`${x.text}. High of ${x.high}, low of ${x.low}.${/\bumbrella\b/.test(t) ? (rain ? " Take one." : " You can leave it.") : ""}${run && rain ? " Your morning run with Sam stays dry." : ""}`),
      offer(...(/\btomorrow\b/.test(t) ? [] : ["What about the weather tomorrow?"]), ...nextUp(w, null, 2)),
    ];
  }
  return null;
};

/* ---------------------------------------------------------------- memory */

const possessive = `(?:my\\s+)?(${NAME}|mom|dad|jake|sam|ana|priya|wife|husband|girlfriend|boyfriend|partner|sister|brother|daughter|son|dog|cat|boss|grandma|grandpa|roommate)[’']s`;

export const learn: Skill = (w, t, raw) => {
  const told = /^(?:remember|make a note|take a note|note down|don[’']?t forget|note|fyi|for future reference|keep in mind|just so you know|btw|by the way)(?:\s+that|\s*[:,-])?\s+(.+)$/i.exec(cleanForTitle(raw));
  const statement = told ? told[1] : cleanForTitle(raw);
  const s = statement.replace(/[’‘]/g, "'");
  if (told && /^to\s+/i.test(told[1])) return reminders(w, `remind me ${told[1].toLowerCase()}`, `remind me ${told[1]}`);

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
  if (taste && !/^i (?:like|love|hate) (?:you|this|it|that)\b/i.test(s)) {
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
  const words = phrase.toLowerCase().replace(/[’']/g, "'").split(/[^\p{L}\p{N}']+/u).filter((x) => x.length > 2 && !["the", "that", "about", "can't", "and", "you", "know", "my"].includes(x));
  const scored = w.memories.map((m) => ({ m, s: words.filter((x) => `${m.text} ${m.quote ?? ""}`.toLowerCase().includes(x)).length })).sort((a, b) => b.s - a.s);
  return scored[0]?.s ? scored[0].m : undefined;
}

export function answerForgetAll(w: World, a: Ask, t: string): Step[] | null {
  if (a.id !== "forget-all") return null;
  if (isYes(t) || /\bforget everything\b/.test(t)) {
    return [...w.memories.map((m): Step => ({ do: "forget", key: m.key })), say("Done. I don’t know a thing about you."), ask(null), offer("What do you know about me?", ...nextUp(w, null, 2))];
  }
  if (isNo(t) || /\bkeep\b/.test(t)) return [say("Keeping it."), ask(null), offer(...nextUp(w, null, 3))];
  return null;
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
      return [say("Yes. iMessage on iPhone, regular texts on everything else. Same number, same memory."), offer("How much is it?", ...nextUp(w, null, 2))];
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
  if (has(/\bwait ?list\b|\bsign (?:me )?up\b|\bjoin\b|\bearly access\b|\bhow (?:do|can) i (?:get|start|try|use|join|buy)\b|\bwhen (?:does|do|will|is) (?:it|this|you) (?:launch|available|come out|out|live)\b|\bi want (?:this|it|in)\b|\bget started\b/)) return faqAnswer(w, "waitlist");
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
  if (!m) {
    if (w.ask?.id !== "waitlist") return null;
    if (isNo(t)) return [say("No pressure."), ask(null), offer(...nextUp(w, null, 3))];
    return /@|\bdot com\b/.test(t) ? [say("That doesn’t look like an email address. Mind checking it?"), ask({ id: "waitlist" }), offer("Never mind")] : null;
  }
  if (w.ask?.id === "waitlist" || /\bwait ?list\b|\bsign\b|\bjoin\b|\bemail is\b|\badd me\b|\bin\b/.test(t) || raw.trim().length <= m[0].length + 4) return joinList(w, m[0]);
  return null;
};

/* ------------------------------------------------------------- manners */

export const partOfDayGreeting = (w: World) => capitalize(partOfDay(w.now));

