import { dayDiff, DAYS, dayStart, fmtDateShort, fmtTime, isWeekend, MINUTE, nextOccurrence, sameDay, weekday } from "./clock";
import { SCENARIO_ORDER, SCENARIOS, seedEvents, seedMemories, seedNudges, seedTasks } from "./data";
import { HIDDEN, isSensitive } from "./text";
import type {
  Card, CalendarEvent, CardMessage, Input, Memory, Message, Nudge, ScenarioId, SimTime, Step, Task, World,
} from "./types";

export const PHOTO_ALT = {
  receipt: "Photo of a paper receipt from Little Comal, total $81.68",
  doorstep: "Photo of a shoebox-sized parcel tucked behind a wooden side gate",
} as const;

export const GREETING = [
  "Hi, it’s TextPilot. Text me the way you’d text a friend and I’ll take it from there.",
  "Tap one of these, or type anything.",
];

export function createWorld(base: SimTime): World {
  const world: World = {
    base,
    now: base,
    seq: 0,
    turn: 0,
    messages: [],
    memories: seedMemories(base),
    nudges: seedNudges(base),
    events: seedEvents(base),
    tasks: seedTasks(base),
    ask: null,
    asked: false,
    parked: [],
    offers: SCENARIO_ORDER.map((id) => SCENARIOS[id].text),
    played: [],
    paused: false,
    log: [],
  };
  push(world, { kind: "marker", from: "pilot", tone: "time", text: stamp(base, base) });
  for (const text of GREETING) push(world, { kind: "text", from: "pilot", text });
  return world;
}

/** "Today 9:41 AM", the way Messages writes it. */
export function stamp(t: SimTime, now: SimTime): string {
  const diff = dayDiff(t, now);
  const day = diff === 0 ? "Today" : diff === -1 ? "Yesterday" : diff > -7 && diff < 7 ? DAYS[weekday(t)] : fmtDateShort(t);
  return `${day} ${fmtTime(t)}`;
}

type NewMessage = Message extends infer M ? (M extends Message ? Omit<M, "id" | "at" | "turn"> : never) : never;

function push(w: World, m: NewMessage): Message {
  w.seq += 1;
  const message = { ...m, id: `m${w.seq}`, at: w.now, turn: w.turn } as Message;
  w.messages = [...w.messages, message];
  return message;
}

const lastOf = (w: World, from: "me" | "pilot") => {
  for (let i = w.messages.length - 1; i >= 0; i--) {
    const m = w.messages[i];
    if (m.from === from && m.kind !== "marker") return m;
  }
  return undefined;
};

/** Add or update by key. Returns the same array when nothing really changed. */
function upsert<T extends { id: string; key: string; rev: number; messageId?: string }>(
  w: World,
  list: T[],
  prefix: string,
  input: Omit<T, "id" | "rev" | "messageId" | "seeded">,
  messageId: string | undefined,
): { list: T[]; item: T; changed: boolean } {
  const i = list.findIndex((x) => x.key === input.key);
  if (i < 0) {
    w.seq += 1;
    const item = { ...input, id: `${prefix}${w.seq}`, rev: 1, messageId } as unknown as T;
    return { list: [...list, item], item, changed: true };
  }
  const old = list[i];
  const changed = Object.entries(input).some(([k, v]) => k !== "learnedAt" && JSON.stringify(old[k as keyof T]) !== JSON.stringify(v));
  if (!changed) return { list, item: old, changed: false };
  const item = { ...old, ...input, rev: old.rev + 1, messageId: messageId ?? old.messageId } as T;
  return { list: list.map((x, j) => (j === i ? item : x)), item, changed: true };
}

const patchBy = <T extends { key: string; rev: number }>(list: T[], key: string, patch: Partial<T>): T[] =>
  list.map((x) => (x.key === key ? { ...x, ...patch, rev: x.rev + 1 } : x));

/** Apply one step. Returns a new world; never mutates the one passed in. */
export function applyStep(world: World, step: Step): World {
  const w: World = { ...world };
  const mine = lastOf(w, "me")?.id;
  const latest = w.messages.findLast((m) => m.kind !== "marker")?.id;

  switch (step.do) {
    case "say":
      push(w, { kind: "text", from: "pilot", text: step.text });
      // Whatever was asked before isn't the last thing said any more. An "ask" after this puts it back.
      w.asked = false;
      break;
    case "photo":
      push(w, { kind: "photo", from: "pilot", photo: step.photo, alt: step.alt });
      break;
    case "card":
      push(w, { kind: "card", from: "pilot", card: step.card, key: step.key ?? step.card.kind, rev: 1 });
      break;
    case "patch": {
      const target = w.messages.findLast((m): m is CardMessage => m.kind === "card" && m.key === step.key);
      if (target) {
        const next: CardMessage = { ...target, card: { ...target.card, ...step.card } as Card, rev: target.rev + 1 };
        w.messages = w.messages.map((m) => (m.id === target.id ? next : m));
      }
      break;
    }
    case "react":
      w.messages = w.messages.map((m) => (m.id === mine ? { ...m, tapback: step.tapback } : m));
      break;
    case "skip":
      w.now += Math.max(0, Math.round(step.minutes)) * MINUTE;
      push(w, { kind: "marker", from: "pilot", tone: "time", text: stamp(w.now, w.base) });
      return settle(w);
    case "remember": {
      const r = upsert<Memory>(w, w.memories, "mem-", { ...step.memory, learnedAt: w.now }, mine);
      if (r.changed) {
        // Newest first, so a fresh memory lands at the top of the drawer.
        w.memories = [r.item, ...r.list.filter((x) => x.id !== r.item.id)];
        push(w, { kind: "marker", from: "pilot", tone: "memory", text: r.item.text, itemId: r.item.id });
      }
      break;
    }
    case "forget":
      w.memories = w.memories.filter((x) => x.key !== step.key);
      break;
    case "nudge":
      w.nudges = byTime(upsert<Nudge>(w, w.nudges, "nud-", step.nudge, latest).list);
      break;
    case "nudge-status":
      w.nudges = patchBy(w.nudges, step.key, { status: step.status, ...(step.detail !== undefined ? { detail: step.detail } : null) });
      break;
    case "event":
      w.events = [...upsert<CalendarEvent>(w, w.events, "ev-", step.event, latest).list].sort((a, b) => a.start - b.start);
      break;
    case "event-cancel":
      w.events = patchBy(w.events, step.key, { status: "cancelled" });
      break;
    case "task":
      w.tasks = upsert<Task>(w, w.tasks, "task-", step.task, latest).list;
      break;
    case "task-done":
      w.tasks = patchBy(w.tasks, step.key, { done: true });
      break;
    case "offer":
      w.offers = step.options;
      break;
    case "ask":
      w.ask = step.ask;
      w.asked = step.ask !== null && !step.again;
      break;
    case "park":
      w.parked = step.asks;
      break;
    case "played":
      if (!w.played.includes(step.scenario)) w.played = [...w.played, step.scenario];
      break;
    case "pause":
      w.paused = step.paused;
      break;
    case "wait":
    case "unsure":
    case "effect":
      break;
  }
  return w;
}

const byTime = (nudges: Nudge[]) => [...nudges].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));

/** After the clock jumps, one-off nudges in the past are done and repeating ones roll forward. */
export function settle(w: World): World {
  let changed = false;
  const nudges = w.nudges.map((n): Nudge => {
    if (n.status !== "scheduled" || n.at === undefined || n.at > w.now) return n;
    changed = true;
    return n.repeat ? { ...n, at: nextOccurrence(n.at, n.repeat, w.now) } : { ...n, status: "done", rev: n.rev + 1 };
  });
  return changed ? { ...w, nudges: byTime(nudges) } : w;
}

/** Longer than any text a person would send, short enough to keep matching instant. */
export const MAX_TEXT = 500;

/** The visitor's side of an exchange: their bubbles, and a new turn. */
export function receive(world: World, text: string, scenario?: ScenarioId, auto = false): World {
  const w: World = { ...world, turn: world.turn + 1, offers: [] };
  const last = w.messages.at(-1);
  if (last && w.now - last.at >= 60 * MINUTE) {
    push(w, { kind: "marker", from: "pilot", tone: "time", text: sameDay(w.now, w.base) ? stamp(w.now, w.base) : stamp(w.now, w.now) });
  }
  // Never store a card number or password, not even the visitor's own copy.
  const kept = isSensitive(text) ? HIDDEN : text.slice(0, MAX_TEXT);
  if (scenario === "receipt") push(w, { kind: "photo", from: "me", photo: "receipt", alt: PHOTO_ALT.receipt, status: "delivered" });
  push(w, { kind: "text", from: "me", text: kept, status: "delivered" });
  w.log = [...w.log, { t: "text", text: kept, ...(scenario ? { scenario } : null), m: Math.round((w.now - w.base) / MINUTE), ...(auto ? { auto } : null) }];
  return w;
}

export const markRead = (w: World): World => ({
  ...w,
  messages: w.messages.map((m) => (m.from === "me" && m.status === "delivered" ? { ...m, status: "read" as const } : m)),
});

export const record = (w: World, input: Input): World => ({ ...w, log: [...w.log, input] });

/* ---------------------------------------------------------------- lookups */

export const memory = (w: World, key: string) => w.memories.find((m) => m.key === key);
export const event = (w: World, key: string) => w.events.find((e) => e.key === key && e.status !== "cancelled");
export const nudge = (w: World, key: string) => w.nudges.find((n) => n.key === key);
export const task = (w: World, key: string) => w.tasks.find((t) => t.key === key);

/** The occurrence of an event on a given day, if it has one. Repeating events come back shifted to that day. */
export function occurrence(e: CalendarEvent, day: SimTime): CalendarEvent | undefined {
  if (e.status === "cancelled") return undefined;
  if (!e.repeat) return sameDay(e.start, day) || (e.start < dayStart(day) && e.end > dayStart(day)) ? e : undefined;
  const first = dayStart(e.start);
  const target = dayStart(day);
  if (target < first) return undefined;
  const a = new Date(first);
  const b = new Date(target);
  const lands = {
    daily: true,
    weekdays: !isWeekend(target),
    weekly: weekday(target) === weekday(first),
    monthly: a.getUTCDate() === b.getUTCDate(),
    yearly: a.getUTCDate() === b.getUTCDate() && a.getUTCMonth() === b.getUTCMonth(),
  }[e.repeat];
  return lands ? { ...e, start: e.start + (target - first), end: e.end + (target - first) } : undefined;
}

export const eventsOn = (w: World, day: SimTime) =>
  w.events
    .map((e) => occurrence(e, day))
    .filter((e): e is CalendarEvent => e !== undefined)
    .sort((a, b) => a.start - b.start);

/** Anything on the calendar that overlaps, ignoring the given key. */
export const conflict = (w: World, start: SimTime, end: SimTime, ignore?: string) =>
  eventsOn(w, start).find((e) => e.key !== ignore && e.start < end && e.end > start);

/** What the assistant has done since the visitor started, for the recap and share card. */
export function handled(w: World): { texts: number; done: number; memories: number } {
  const mine = <T extends { seeded?: boolean; rev: number }>(xs: T[]) => xs.filter((x) => !x.seeded || x.rev > 0).length;
  const sent = w.messages.filter((m) => m.kind === "card" && m.card.kind === "outbound" && (m.card.state === "sent" || m.card.state === "replied")).length;
  return {
    texts: w.log.filter((x) => x.t === "text" && !x.auto).length,
    done: mine(w.events) + mine(w.nudges) + mine(w.tasks) + sent,
    memories: mine(w.memories),
  };
}
