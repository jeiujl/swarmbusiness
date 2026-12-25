import { addDays, at, DAYS, dayDiff, dayStart, fmtTime, HOUR, isWeekend, MINUTE, partOfDay, sameDay, sayAt, sayClock, sayDay, weekday } from "../clock";
import { SCENARIOS, WEATHER } from "../data";
import { ask, card, nextUp, offer, played, plural, remember, say, setEvent, setNudge, spell } from "../kit";
import { LEAD_IN, NEGATED, readReply, type Pass, type Said } from "../reply";
import { capitalize, joinNames } from "../text";
import type { AgendaItem, Ask, SimTime, Step, World } from "../types";
import { parseWhen, timeOnly } from "../when";
import { conflict, event, eventsOn, nudge, task } from "../world";
import { call } from "./call";

type BriefingAsk = Extract<Ask, { id: "briefing" }>;

export function agendaItems(w: World, day: SimTime, from = 0): AgendaItem[] {
  return eventsOn(w, day)
    .filter((e) => e.end > from)
    .map((e) => ({
      at: e.start,
      end: e.end,
      title: e.title,
      note: e.people?.length ? `with ${joinNames(e.people.map((p) => p.split(" ")[0]))}` : e.place,
      key: e.key === "marlow",
    }));
}

export const weatherFor = (w: World, day: SimTime) => (dayDiff(day, w.base) % 2 === 0 ? WEATHER.today : WEATHER.tomorrow);

export function briefing(w: World): Step[] {
  const items = agendaItems(w, w.now, w.now);
  const marlow = event(w, "marlow");
  const callAhead = marlow && sameDay(marlow.start, w.now) && marlow.start > w.now;
  const open = w.tasks.filter((x) => !x.done);
  const part = partOfDay(w.now);
  const n = items.length;

  const lead =
    n === 0
      ? `Good ${part}. Nothing left on the calendar today.`
      : callAhead
        ? n === 1
          ? `Good ${part}. One thing left today, and it matters.`
          : `Good ${part}. ${capitalize(spell(n))} things today. Your ${sayClock(marlow.start)} is the one that matters.`
        : `Good ${part}. ${n === 1 ? "One thing" : `${capitalize(spell(n))} things`} left today.`;

  const steps: Step[] = [
    played("briefing"),
    say(lead),
    card({ kind: "briefing", day: dayStart(w.now), weather: weatherFor(w, w.now), items, todo: open.slice(0, 3).map((x) => x.title) }, "briefing"),
  ];
  const daily = nudge(w, "briefing")?.status === "scheduled" ? [] : ["Send this every weekday at 7"];

  if (callAhead && !w.played.includes("call")) {
    return [
      ...steps,
      say("Priya’s still waiting on your answer about quarterly billing. Want me to prep you?"),
      ask({ id: "briefing", about: "call" }),
      offer(SCENARIOS.call.text, ...daily, "What’s tomorrow look like?"),
    ];
  }
  const passport = task(w, "passport");
  if (passport && !passport.done && !event(w, "passport-hold")) {
    return [
      ...steps,
      say(`Your passport renewal is due in ${plural(Math.max(1, dayDiff(passport.due ?? w.now, w.now)), "day")}. Want me to hold 20 minutes for it?`),
      ask({ id: "briefing", about: "passport" }),
      offer("Hold 20 minutes", ...daily, "What’s tomorrow look like?"),
    ];
  }
  return [...steps, say("Nothing’s waiting on you."), ask({ id: "briefing" }), offer(...daily, "What’s tomorrow look like?", ...nextUp(w, "briefing", 1))];
}

export function answerBriefing(w: World, a: BriefingAsk, s: Said, pass: Pass): Step[] | null {
  if (pass === "before") return null;
  const daily = dailyBriefing(w, s);
  if (daily) return daily;
  if (a.about === "call") {
    if (new RegExp(`^${LEAD_IN}(?:prep(?:are)?|brief|get) me(?: (?:ready|up to speed))?(?: (?:for (?:it|that|the call)|then|please))*$`).test(s.t)) return call(w);
    if (/^(?:what|how|why)\b.*\b(?:priya|billing|answer|quarterly|waiting)\b/.test(s.t)) return [say("They’d like to pay quarterly instead of monthly, and you said you’d check. Want me to prep you?"), ask(a), offer(SCENARIOS.call.text, ...nextUp(w, "briefing", 2).filter((x) => x !== SCENARIOS.call.text))];
  }
  switch (readReply(w, s, pass)) {
    case "yes":
      return a.about === "call" ? call(w) : a.about === "passport" ? holdPassport(w) : null;
    case "no":
    case "mine":
      return [say("Okay. Have a good one."), ask(null), offer(...nextUp(w, "briefing", 3))];
    case "wait":
      return [
        say(a.about === "passport" ? "No rush. It stays on your list." : "No rush. It’s here when you want it."),
        ask(a),
        offer(a.about === "passport" ? "Hold 20 minutes" : SCENARIOS.call.text, ...nextUp(w, "briefing", 2)),
      ];
    default:
      return null;
  }
}

const BRIEFING_WORDS = `send sending text give get schedule deliver briefing briefings brief summary rundown update morning mornings afternoon evening day days week weekend weekends
  always automatic automatically same again start starting one these those`;

/** "Send this every weekday at 7". Unless it says "briefing", nothing else may be in the text: "every weekday" could be about the bins. */
export function dailyBriefing(w: World, s: Said, named = false): Step[] | null {
  if (!/\b(?:every|each|daily|weekdays?|automatic(?:ally)?|always)\b/.test(s.t) || NEGATED.test(s.t)) return null;
  const when = named ? parseWhen(s.raw, w.now, { meal: "breakfast" }) : timeOnly(s.raw, w.now, BRIEFING_WORDS, { meal: "breakfast" });
  if (!when) return null;
  const repeat = when.repeat === "monthly" || when.repeat === "yearly" ? "weekdays" : (when.repeat ?? "weekdays");
  const clock = when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : 7 * HOUR;
  let first = (repeat === "weekly" && when.day !== undefined ? when.day : dayStart(w.now)) + clock;
  if (first <= w.now) first = addDays(first, repeat === "weekly" ? 7 : 1);
  if (repeat === "weekdays") while (isWeekend(first)) first = addDays(first, 1);
  const label = repeat === "weekdays" ? "Weekdays" : repeat === "daily" ? "Every day" : `${DAYS[weekday(first)]}s`;
  return [
    setNudge({ key: "briefing", title: "Morning briefing", at: first, repeat, status: "scheduled", detail: "Weather, calendar, one thing that matters" }),
    say(`${label} at ${fmtTime(first, "short")}, starting ${sayDay(at(first, 9), w.now)}.`),
    remember({ key: "briefing-time", topic: "routines", text: `Briefing ${repeat === "weekdays" ? "on weekdays" : repeat === "daily" ? "every day" : `on ${label}`} at ${fmtTime(first, "short")}`, quote: s.raw }),
    ask({ id: "reminder-set", key: "briefing", title: "Morning briefing", at: first }),
    offer(...(w.played.includes("call") ? [] : [SCENARIOS.call.text]), ...nextUp(w, "briefing", 2).filter((x) => x !== SCENARIOS.call.text)),
  ];
}

const HOLD = new RegExp(`^${LEAD_IN}(?:hold|block|set aside|find|keep)(?: me| off| out)? (?:(?:20|twenty)(?: ?min(?:ute)?s?)?|(?:some )?time|(?:a )?slot)\\b`);

/** "Hold 20 minutes", offered under the briefing and the to-do list, for the thing at the top of it. */
export function holdTwenty(w: World, s: Said): Step[] | null {
  if (!HOLD.test(s.t)) return null;
  const rest = s.raw.replace(/^.*?\b(?:min(?:ute)?s?|time|slot|20|twenty)\b(?:\s*min(?:ute)?s?\b)?/i, "").trim();
  const about = "for it this my passport renewal renew form";
  if (!rest) return holdPassport(w);
  const when = timeOnly(rest, w.now, about);
  if (when) return holdPassport(w, when.day, when.explicitTime ? when.at : undefined);
  return /^(?:for|to)\b.*\bpassport\b/i.test(rest) || /^for (?:it|that|this)$/i.test(rest) ? holdPassport(w) : null;
}

function holdPassport(w: World, day?: SimTime, wanted?: SimTime): Step[] {
  const minutes = 20;
  const held = event(w, "passport-hold");
  const todo = task(w, "passport");
  if (held && held.start > w.now && day === undefined) return [say(`You already have 20 minutes for it, ${sayAt(held.start, w.now)}.`), ask(null), offer("What’s tomorrow look like?", ...nextUp(w, "briefing", 2))];
  if (!todo || todo.done) return [say("Your passport’s off the list already. Nothing to hold time for."), ask(null), offer(...nextUp(w, "briefing", 3))];
  const free = wanted !== undefined && wanted > w.now && !conflict(w, wanted, wanted + minutes * MINUTE, "passport-hold");
  const start = free ? wanted : freeSlot(w, minutes, day);
  const end = start + minutes * MINUTE;
  return [
    setEvent({ key: "passport-hold", title: "Renew passport", start, end, status: "confirmed" }),
    card({ kind: "event", title: "Renew passport", start, end, state: held ? "moved" : "added", ...(held ? { was: held.start } : null) }, "passport-hold"),
    setNudge({ key: "passport-hold", title: "Passport time", at: start, detail: "20 minutes, form and photo", status: "scheduled" }),
    say(`${wanted !== undefined && !free ? "That time’s taken, so I held" : "Held"} 20 minutes ${sayDay(start, w.now)} at ${fmtTime(start, "short")}. I’ll text you when it starts.`),
    ask({ id: "event-set", key: "passport-hold" }),
    offer("What’s tomorrow look like?", ...nextUp(w, "briefing", 2)),
  ];
}

/** First gap of at least `minutes` on the quarter hour, today unless told otherwise. */
export function freeSlot(w: World, minutes: number, day: SimTime = w.now): SimTime {
  const today = sameDay(day, w.now);
  let t = today ? Math.ceil((w.now + 30 * MINUTE) / (15 * MINUTE)) * 15 * MINUTE : at(day, 10);
  const close = at(day, 17, 30);
  while (t + minutes * MINUTE <= close) {
    const hit = conflict(w, t, t + minutes * MINUTE);
    if (!hit) return t;
    t = Math.ceil(hit.end / (15 * MINUTE)) * 15 * MINUTE;
  }
  return at(addDays(day, 1), 10);
}
