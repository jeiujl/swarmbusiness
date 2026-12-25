import {
  addDays, DAY, DAYS, dayDiff, dayStart, fmtDate, fmtDay, fmtRange, fmtTime, MONTHS, ordinal, sameDay, sayDuration, sayRepeat, weekday,
} from "@/lib/sim/clock";
import { seedEvents } from "@/lib/sim/data";
import { lowerFirst } from "@/lib/sim/text";
import type { CalendarEvent, CardMessage, Memory, MemoryTopic, Message, Nudge, Repeat, SimTime, Task, World } from "@/lib/sim/types";
import { eventsOn } from "@/lib/sim/world";

/*
 * What the companion shows, worked out from the world and nothing else: how
 * rows are ordered, what sits in the margin beside them, and how each is worded.
 */

/**
 * A selector that gives the same object back until one of the things it reads
 * has changed. The world is replaced on every message, and most of those have
 * nothing to do with any one section.
 */
function derive<T>(reads: (w: World) => readonly unknown[], make: (w: World) => T): (w: World) => T {
  let last: { deps: readonly unknown[]; value: T } | undefined;
  return (w) => {
    const deps = reads(w);
    if (!last || deps.some((d, i) => d !== last!.deps[i])) last = { deps, value: make(w) };
    return last.value;
  };
}

/** One of the visitor's texts put this here or changed it. */
export const isTheirs = (x: { messageId?: string }) => x.messageId !== undefined;

/** What the latest of those texts did. Its lines are still wet, and everything before it has dried. */
export const wet = derive<ReadonlySet<string>>(
  (w) => [w.memories, w.nudges, w.events, w.tasks, w.messages],
  (w) => {
    const turns = new Map(w.messages.map((m) => [m.id, m.turn]));
    const theirs = [...w.memories, ...w.nudges, ...w.events, ...w.tasks].filter(isTheirs).map((x) => ({ id: x.id, turn: turns.get(x.messageId!) ?? 0 }));
    const latest = Math.max(...theirs.map((x) => x.turn));
    return new Set(theirs.filter((x) => x.turn === latest).map((x) => x.id));
  },
);

/**
 * What the margin says beside a row. Only the first row of a group shows it.
 * The rest still say it to a screen reader, which can't see the gap.
 */
export type Lead = { short: string; full: string; first: boolean };

function withLeads<T>(items: T[], name: (item: T) => { short: string; full: string }): (T & { lead: Lead })[] {
  let last = "";
  return items.map((item) => {
    const { short, full } = name(item);
    const first = full !== last;
    last = full;
    return { ...item, lead: { short, full, first } };
  });
}

/** "Today", "Sat", "Jan 16": short enough for the margin. */
function shortDay(t: SimTime, now: SimTime): string {
  const ahead = dayDiff(t, now);
  if (ahead === 0) return "Today";
  if (ahead > 0 && ahead < 7) return DAYS[weekday(t)].slice(0, 3);
  return `${MONTHS[new Date(t).getUTCMonth()].slice(0, 3)} ${new Date(t).getUTCDate()}`;
}

const dayLead = (t: SimTime, now: SimTime) => ({ short: shortDay(t, now), full: fmtDay(t, now) });

/** The day as it reads in the middle of a sentence. Real day names keep their capitals. */
const midline = (day: string) => day.replace(/^(?:Today|Tomorrow|Yesterday)$/, (d) => d.toLowerCase());

/* ---------------------------------------------------------------- memories */

const TOPICS: readonly (readonly [MemoryTopic, string])[] = [
  ["you", "You"],
  ["people", "People"],
  ["preferences", "Tastes"],
  ["places", "Places"],
  ["routines", "Habits"],
  ["work", "Work"],
  ["money", "Money"],
];

export type MemoryRow = { memory: Memory; lead: Lead };

/** By topic, always in the same order, so a new fact turns up where the last one like it did. */
export const memoryRows = derive<MemoryRow[]>(
  (w) => [w.memories],
  (w) =>
    withLeads(
      TOPICS.flatMap(([topic, label]) => w.memories.filter((m) => m.topic === topic).map((memory) => ({ memory, label }))),
      ({ label }) => ({ short: label, full: label }),
    ),
);

/* ------------------------------------------------------------------ nudges */

export type NudgeRow = {
  nudge: Nudge;
  lead: Lead;
  /** The next one due. */
  next: boolean;
};
export type NudgeView = {
  rows: NudgeRow[];
  /** How many can still go off. */
  live: number;
};

const isWaiting = (n: Nudge) => n.status === "watching" || (n.status === "scheduled" && n.at === undefined);

/** Soonest first, then the ones waiting for something other than a time, then the ones that are done. */
export const nudgeView = derive<NudgeView>(
  (w) => [w.nudges, dayStart(w.now)],
  (w) => {
    const timed = w.nudges.filter((n) => n.status === "scheduled" && n.at !== undefined).sort((a, b) => a.at! - b.at!);
    const waiting = w.nudges.filter(isWaiting);
    const done = w.nudges.filter((n) => n.status === "done").sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
    const rows = withLeads(
      [...timed, ...waiting, ...done].map((nudge) => ({ nudge, next: nudge === timed[0] })),
      ({ nudge: n }) =>
        n.status === "done" ? { short: "Done", full: "Done" } : isWaiting(n) ? { short: "Waiting", full: "Waiting" } : dayLead(n.at!, w.now),
    );
    return { rows, live: timed.length + waiting.length };
  },
);

/** "in 8 hours 19 minutes" */
export const sayUntil = (t: SimTime, now: SimTime) => (t <= now ? "now" : `in ${sayDuration(t - now)}`);

/** "7:05 PM", "Sundays at 8 PM", "When the fare drops" */
export function sayNudgeTime(n: Nudge): string {
  if (isWaiting(n)) return n.trigger ?? "";
  if (n.at === undefined) return "";
  return n.repeat ? `${sayRepeat(n.repeat, n.at)} at ${fmtTime(n.at, "short")}` : fmtTime(n.at, "short");
}

/* ---------------------------------------------------------------- calendar */

/** Every day this week is worth a look. After that, only the days something first turns up on. */
const DAYS_AHEAD = 7;
/** Far enough to find the next turn of anything that repeats. */
const HORIZON = 400;

export type AgendaRow = {
  /** An event that repeats has a row for each day it lands on. */
  id: string;
  event: CalendarEvent;
  lead: Lead;
  /** The next time it happens. Only one row for each event says so. */
  first: boolean;
  over: boolean;
  /** Title of whatever it runs into. */
  clash: string | undefined;
  /** Where it was before it moved. */
  was: SimTime | undefined;
};
export type Agenda = {
  rows: AgendaRow[];
  /** Events still to come. */
  live: number;
};

type MovedCard = CardMessage & { card: Extract<CardMessage["card"], { kind: "event" }> };
const isMove = (m: Message): m is MovedCard => m.kind === "card" && m.card.kind === "event" && m.card.state === "moved";

/** The thread says where something was when it moved. Failing that, the sample week does. */
function movedFrom(w: World, e: CalendarEvent): SimTime | undefined {
  if (e.rev === 0) return undefined;
  const said = w.messages.findLast((m): m is MovedCard => isMove(m) && m.key === `moved-${e.key}`)?.card.was;
  const was = said ?? (e.seeded ? seedEvents(w.base).find((s) => s.key === e.key)?.start : undefined);
  return was === e.start ? undefined : was;
}

export const agenda = derive<Agenda>(
  (w) => [w.events, w.now, w.base, w.messages.findLast(isMove)],
  (w) => {
    const seen = new Set<string>();
    const rows: Omit<AgendaRow, "lead">[] = [];
    const live = w.events.filter((e) => e.status !== "cancelled");
    for (let i = 0; i < HORIZON && (i < DAYS_AHEAD || seen.size < live.length); i++) {
      const day = addDays(dayStart(w.now), i);
      const all = eventsOn(w, day);
      for (const event of i < DAYS_AHEAD ? all : all.filter((e) => !seen.has(e.id))) {
        const first = !seen.has(event.id);
        seen.add(event.id);
        rows.push({
          id: first ? event.id : `${event.id}@${day}`,
          event,
          first,
          over: event.end <= w.now,
          clash: all.find((x) => x.id !== event.id && x.start < event.end && x.end > event.start)?.title,
          was: movedFrom(w, w.events.find((x) => x.id === event.id)!),
        });
      }
    }
    return {
      rows: withLeads(rows, ({ event }) => dayLead(event.start, w.now)),
      live: rows.filter((r) => r.first && !r.over).length,
    };
  },
);

/** "11:00 – 11:45 AM", or while it's happening, "Now, until 11:45 AM" */
export const sayEventTime = (e: CalendarEvent, now: SimTime) =>
  e.start <= now && now < e.end ? `Now, until ${fmtTime(e.end)}` : fmtRange(e.start, e.end);

/** "3 PM" on the same day, otherwise "Tuesday at 9 AM". */
export const sayWas = (was: SimTime, start: SimTime, now: SimTime) =>
  sameDay(was, start) ? fmtTime(was, "short") : `${midline(fmtDay(was, now))} at ${fmtTime(was, "short")}`;

/* ------------------------------------------------------------------- to do */

/** Soonest first, then the ones with no date. Finished ones settle at the bottom, unless `resting` says it's too soon. */
export function orderTasks(tasks: Task[], resting: ReadonlySet<string>): Task[] {
  const sunk = (t: Task) => (resting.has(t.id) ? !t.done : t.done);
  return tasks
    .map((task, i) => ({ task, i }))
    .sort((a, b) => Number(sunk(a.task)) - Number(sunk(b.task)) || (a.task.due ?? Infinity) - (b.task.due ?? Infinity) || a.i - b.i)
    .map((x) => x.task);
}

/** "Due Monday". A late one is only ever a statement of fact. */
export const sayDue = (due: SimTime, now: SimTime) =>
  `${dayStart(due) < dayStart(now) ? "Was due" : "Due"} ${midline(fmtDay(due, now))}`;

/* ------------------------------------------------------------- automations */

export type Rule = {
  key: string;
  on: boolean;
  /** "Every Sunday at 8 PM, remind me to take the bins out" */
  text: string;
  /** What it's up to: when it next runs, or what it last saw. */
  status: string;
  /** The text that sets it up again once it's too late to undo. */
  again: string;
  nudge: Nudge;
};

const EACH: Record<Repeat, (t: SimTime) => string> = {
  daily: () => "Every day",
  weekdays: () => "Every weekday",
  weekly: (t) => `Every ${DAYS[weekday(t)]}`,
  monthly: (t) => `Every month on the ${ordinal(new Date(t).getUTCDate())}`,
  yearly: (t) => `Every ${fmtDate(t)}`,
};

/** "to take the bins out", "about rent". The visitor's own words settle which. */
function remindOf(n: Nudge, asked: string | undefined): string {
  const about = n.key.startsWith("date-") || (asked ? /\babout\b/i.test(asked) : !n.title.includes(" "));
  return `${about ? "about" : "to"} ${lowerFirst(n.title.replace(/^to /i, ""))}`;
}

function ruleFor(w: World, n: Nudge): Rule | undefined {
  const base = { key: n.key, on: n.status === "scheduled" || n.status === "watching", nudge: n };
  if (n.key === "fare") {
    return {
      ...base,
      text: `When ${n.title.replace(" under ", " drops under ")}, text me`,
      status: n.detail ?? "Checks every hour",
      again: "Watch my flight price",
    };
  }
  if (n.key === "package") {
    return {
      ...base,
      text: `When my ${lowerFirst(n.title.replace(/ delivered$/, ""))} land, text me`,
      status: n.detail ?? "Watching until they do",
      again: "Track my package",
    };
  }
  if (!n.repeat || n.at === undefined) return undefined;
  const each = EACH[n.repeat](n.at);
  const time = fmtTime(n.at, "short");
  const status = `Next one ${midline(fmtDay(n.at, w.now))} at ${time}`;
  if (n.key === "briefing") {
    return { ...base, text: `${each} at ${time}, send my briefing`, status, again: `Send me a briefing every weekday at ${time}` };
  }
  const what = remindOf(n, askedFor(w.messages, n.messageId));
  return { ...base, text: `${each} at ${time}, remind me ${what}`, status, again: `Remind me ${each.replace("Every", "every")} at ${time} ${what}` };
}

/** Whatever runs without being asked each time. One that's been switched off stays, so it can be switched back on. */
export const rules = derive<Rule[]>(
  (w) => [w.nudges, dayStart(w.now)],
  (w) => {
    const all = w.nudges
      .filter((n) => n.status !== "done")
      .map((n) => ruleFor(w, n))
      .filter((r): r is Rule => r !== undefined);
    // Asking again can make a new one beside the one that was switched off. The live one speaks for both.
    return all.filter((r) => r.on || !all.some((x) => x.on && x.text === r.text));
  },
);

export type Suggestion = {
  text: string;
  /** The nudge this sets up. */
  key: string;
};

const SUGGESTIONS: Suggestion[] = [
  { text: "Send me a briefing every weekday at 7", key: "briefing" },
  { text: "Remind me every Sunday at 6 to plan the week", key: "r-plan-the-week" },
  { text: "Watch my flight price", key: "fare" },
];

/** What isn't set up yet. */
export const suggestions = derive<Suggestion[]>(
  (w) => [w.nudges],
  (w) => SUGGESTIONS.filter((s) => !w.nudges.some((n) => n.key === s.key)),
);

/* ---------------------------------------------------------- where it's from */

/** What the visitor had texted when a message was sent. */
export function askedFor(messages: Message[], messageId: string | undefined): string | undefined {
  const source = messageId && messages.find((m) => m.id === messageId);
  if (!source) return undefined;
  if (source.from === "me" && source.kind === "text") return source.text;
  return messages.findLast((m): m is Message & { kind: "text" } => m.from === "me" && m.kind === "text" && m.turn === source.turn)?.text;
}

/** "today at 9:41 AM", "on Tuesday", "on Wed, Dec 2" */
export function sayLearned(t: SimTime, now: SimTime): string {
  const day = fmtDay(t, now);
  if (day === "Today" || day === "Yesterday") return `${midline(day)} at ${fmtTime(t)}`;
  return `on ${now - t < 7 * DAY ? DAYS[weekday(t)] : day}`;
}
