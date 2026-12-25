/**
 * The simulated assistant's world. Everything here is plain, serialisable data,
 * so a conversation can be replayed from its inputs (that is how shared links
 * work) and unit-tested without a browser.
 */

/** Wall-clock time stored as UTC milliseconds. Format with clock.ts, never with local Date getters. */
export type SimTime = number;

export type ScenarioId = "dinner" | "flight" | "receipt" | "briefing" | "package" | "call";

export type Tapback = "heart" | "like" | "dislike" | "laugh" | "emphasize" | "question";

export type Repeat = "daily" | "weekdays" | "weekly" | "monthly" | "yearly";

export type MealKind = "breakfast" | "brunch" | "lunch" | "dinner" | "drinks";

/* ------------------------------------------------------------------ cards */

export type ReservationCard = {
  kind: "reservation";
  place: string;
  /** What they serve, e.g. "Handmade pasta". */
  detail: string;
  area: string;
  party: number;
  start: SimTime;
  /** Rough dollars per person. */
  price: number;
  /** Why this one, tied to something remembered. */
  why?: string;
  state: "held" | "booked" | "released";
  heldUntil?: SimTime;
};

export type EventCard = {
  kind: "event";
  title: string;
  start: SimTime;
  end: SimTime;
  place?: string;
  people?: string[];
  repeat?: Repeat;
  state: "added" | "moved" | "cancelled";
  /** Previous start, when moved. */
  was?: SimTime;
};

export type FareCard = {
  kind: "fare";
  from: string;
  to: string;
  toCity: string;
  airline: string;
  flight: string;
  depart: SimTime;
  arrive: SimTime;
  /** Dollars. */
  price: number;
  target: number;
  /** Oldest first; the last value is the current price. */
  history: number[];
  state: "watching" | "dropped" | "booked";
  seat?: string;
  code?: string;
};

/** Whose lunch it was. */
export type Eater = "you" | "Jake" | "both";
export type SplitShare = { who: string; items: string; cents: number };
export type SplitCard = {
  kind: "split";
  place: string;
  totalCents: number;
  note: string;
  shares: SplitShare[];
  state: "draft" | "requested" | "paid";
};

export type OutboundCard = {
  kind: "outbound";
  /** Names, e.g. "Jake" or "Jake, Sam and Ana". */
  to: string;
  via: "text" | "email";
  subject?: string;
  body: string;
  state: "draft" | "scheduled" | "sent" | "replied" | "discarded";
  sendAt?: SimTime;
  /** The day it goes, when that isn't the day they said yes: "Friday". */
  sendDay?: string;
  reply?: { from: string; text: string };
};

export type AgendaItem = { at: SimTime; end?: SimTime; title: string; note?: string; key?: boolean };

export type BriefingCard = {
  kind: "briefing";
  day: SimTime;
  weather: { now: number; high: number; low: number; text: string; icon: "sun" | "fog" | "rain" | "cloud" };
  items: AgendaItem[];
  todo: string[];
};

export type AgendaCard = { kind: "agenda"; day: SimTime; items: AgendaItem[] };

export type TrackingCard = {
  kind: "tracking";
  item: string;
  carrier: string;
  number: string;
  stops: { label: string; detail: string; done: boolean }[];
  window: [SimTime, SimTime];
  deliveredAt?: SimTime;
  note?: string;
  state: "moving" | "delivered";
};

export type PrepCard = {
  kind: "prep";
  title: string;
  start: SimTime;
  end: SimTime;
  people: { name: string; role: string }[];
  sections: { label: string; text: string }[];
};

export type LinkCard = {
  kind: "link";
  title: string;
  description: string;
  /** In-page anchor or route on this site. */
  href: string;
  art: "pricing" | "privacy" | "waitlist" | "contact";
};

export type FactsCard = { kind: "facts"; title: string; items: string[] };

export type ReminderCard = {
  kind: "reminder";
  title: string;
  at?: SimTime;
  repeat?: Repeat;
  trigger?: string;
  state: "set" | "done" | "cancelled";
};

export type Card =
  | ReservationCard
  | EventCard
  | FareCard
  | SplitCard
  | OutboundCard
  | BriefingCard
  | AgendaCard
  | TrackingCard
  | PrepCard
  | LinkCard
  | FactsCard
  | ReminderCard;

export type CardKind = Card["kind"];

/* --------------------------------------------------------------- messages */

export type PhotoId = "receipt" | "doorstep";

type MessageBase = {
  id: string;
  from: "me" | "pilot";
  at: SimTime;
  /** Which exchange this belongs to. Goes up by one each time the visitor sends something. */
  turn: number;
  /** Lets a later step patch this card in place. */
  key?: string;
  /** Tapback left on this message by the other person. */
  tapback?: Tapback;
  status?: "delivered" | "read";
};

export type TextMessage = MessageBase & { kind: "text"; text: string };
export type PhotoMessage = MessageBase & { kind: "photo"; photo: PhotoId; alt: string };
export type CardMessage = MessageBase & { kind: "card"; card: Card; rev: number };
/** Small centred line: a time stamp, or a receipt for something that was just remembered. */
export type MarkerMessage = MessageBase & { kind: "marker"; tone: "time" | "memory"; text: string; itemId?: string };
export type Message = TextMessage | PhotoMessage | CardMessage | MarkerMessage;

/* ----------------------------------------------------------- drawer items */

type ItemBase = {
  id: string;
  /** Stable identity: writing to the same key updates the row instead of adding one. */
  key: string;
  /** Goes up on every change, so the UI can flash the row. */
  rev: number;
  /** The message that created or last changed this, if it came from the thread. */
  messageId?: string;
  /** True for data that was there before the visitor started texting. */
  seeded?: boolean;
};

export type MemoryTopic = "people" | "preferences" | "places" | "routines" | "work" | "money" | "you";

export type Memory = ItemBase & {
  topic: MemoryTopic;
  text: string;
  /** The words it was learned from. */
  quote?: string;
  /** Where it came from when nobody said it outright, e.g. "Your last call with Marlow". */
  source?: string;
  learnedAt: SimTime;
};

export type NudgeStatus = "scheduled" | "watching" | "done" | "cancelled";

export type Nudge = ItemBase & {
  title: string;
  detail?: string;
  at?: SimTime;
  repeat?: Repeat;
  /** For nudges that wait on something other than a time, e.g. "When the fare drops". */
  trigger?: string;
  status: NudgeStatus;
};

export type CalendarEvent = ItemBase & {
  title: string;
  start: SimTime;
  end: SimTime;
  place?: string;
  people?: string[];
  /** Repeats from `start` onwards. `eventsOn` works out which days it lands on. */
  repeat?: Repeat;
  status: "confirmed" | "held" | "cancelled";
};

export type Task = ItemBase & { title: string; due?: SimTime; done: boolean };

/* ---------------------------------------------------------- conversation */

/**
 * A question the assistant is waiting on. Never a guess: if the next text does
 * not answer it, the text is handled as something new and the question stays open.
 */
export type Ask =
  /** `card` is the key of the card that shows it. Empty when there's nothing on hold yet. */
  | { id: "table"; card: string; place: string; party: number; start: SimTime; meal: MealKind; tried: string[]; jake: boolean; risky?: boolean }
  | { id: "table-done"; card: string; key: string; place: string; party: number; start: SimTime; meal: MealKind }
  | {
      id: "outbound";
      key: string;
      to: string;
      via: "text" | "email";
      body: string;
      reply?: { from: string; text: string };
      /** What to do once they answer. */
      then?: "move-call";
      start?: SimTime;
    }
  /** `side` is set when they asked for a seat other than their usual. */
  | { id: "fare"; side?: "window" | "aisle" }
  | { id: "fare-done" }
  /** `who` has the lines they moved: "Jake had the churros". */
  | { id: "receipt"; even: boolean; who?: Record<number, Eater> }
  | { id: "receipt-photo" }
  /** What a yes means here, when something was offered. */
  | { id: "briefing"; about?: "call" | "passport" }
  | { id: "package" }
  | { id: "call"; about?: "followup" | "time" }
  | { id: "reminder-when"; title: string }
  | { id: "reminder-what"; at?: SimTime; repeat?: Repeat }
  | { id: "reminder-set"; key: string; title: string; at: SimTime }
  | { id: "reminder-fired"; key: string; title: string }
  /** `day` is set when only the hour is missing. */
  | { id: "event-when"; title: string; day?: SimTime }
  /** Just put on the calendar or moved, so "make it 2" and "cancel it" are about this. */
  | { id: "event-set"; key: string }
  /** `key` is set when it's already on the calendar and only needs a new time. */
  | { id: "event-pick"; title: string; start: SimTime; end: SimTime; key?: string }
  | { id: "outbound-body"; to: string; via: "text" | "email" }
  | { id: "outbound-who"; body: string }
  | { id: "save-as"; text: string }
  /** "Want me to tell Sam?" A yes does what sending `text` would. */
  | { id: "suggest"; text: string }
  | { id: "waitlist" }
  | { id: "forget-all" };

/** Anything the visitor did that a replay needs to repeat. */
export type Input =
  | {
      t: "text";
      text: string;
      scenario?: ScenarioId;
      /** Minutes since the simulated day began. */
      m?: number;
      /** Sent by the opening demo, not by the visitor. */
      auto?: boolean;
      /** Set when signing up from the thread didn't reach a real list, so a replay doesn't claim it did. */
      outcome?: "demo" | "failed";
      /**
       * What a model answered, when one was asked. Kept so that a reload says the
       * same thing again. Never put this in a link: anyone could edit it.
       */
      answer?: Step[];
    }
  | { t: "forget"; key: string }
  | { t: "task"; key: string }
  | { t: "nudge"; key: string }
  /** A reminder that came due while the visitor was on the page. */
  | { t: "fire"; key: string; m: number }
  | { t: "react"; messageId: string; tapback: Tapback | null };

export type World = {
  /** When this simulated day started: 9:41 AM on the visitor's date. */
  base: SimTime;
  now: SimTime;
  seq: number;
  turn: number;
  messages: Message[];
  memories: Memory[];
  nudges: Nudge[];
  events: CalendarEvent[];
  tasks: Task[];
  ask: Ask | null;
  /** The last reply asked that question, rather than answering something else while it stayed open. */
  asked: boolean;
  /** Questions the visitor wandered away from, oldest first. They can still be answered. */
  parked: Ask[];
  /** Quick replies, shown as unsent texts. */
  offers: string[];
  played: ScenarioId[];
  /** Set after the visitor texts STOP, cleared by START. */
  paused: boolean;
  log: Input[];
};

/* ------------------------------------------------------------------ steps */

export type MemoryInput = { key: string; topic: MemoryTopic; text: string; quote?: string; source?: string };
export type NudgeInput = Omit<Nudge, "id" | "rev" | "messageId" | "seeded">;
export type EventInput = Omit<CalendarEvent, "id" | "rev" | "messageId" | "seeded">;
export type TaskInput = Omit<Task, "id" | "rev" | "messageId" | "seeded">;

/** One thing the assistant does. A reply is a list of these, applied in order. */
export type Step =
  | { do: "say"; text: string }
  | { do: "card"; card: Card; key?: string }
  | { do: "photo"; photo: PhotoId; alt: string }
  | { do: "patch"; key: string; card: Record<string, unknown> }
  | { do: "react"; tapback: Tapback }
  | { do: "wait"; ms: number }
  | { do: "skip"; minutes: number }
  | { do: "remember"; memory: MemoryInput }
  | { do: "forget"; key: string }
  | { do: "nudge"; nudge: NudgeInput }
  | { do: "nudge-status"; key: string; status: NudgeStatus; detail?: string }
  | { do: "event"; event: EventInput }
  | { do: "event-cancel"; key: string }
  | { do: "task"; task: TaskInput }
  | { do: "task-done"; key: string }
  | { do: "offer"; options: string[] }
  /** `again` is for a question that is still open, or open again, after a reply about something else. */
  | { do: "ask"; ask: Ask | null; again?: boolean }
  | { do: "park"; asks: Ask[] }
  | { do: "played"; scenario: ScenarioId }
  | { do: "pause"; paused: boolean }
  /**
   * The rules have no real answer to this one. The live page may ask a model
   * instead; everything else carries on with the steps that follow.
   */
  | { do: "unsure" }
  | { do: "effect"; effect: Effect };

/** Something real that only the live page does. Skipped when replaying. */
export type Effect = { type: "waitlist"; email: string };

/** How it went. "demo" means nothing is connected, so nothing was kept. */
export type Outcome = "saved" | "demo" | "failed";
