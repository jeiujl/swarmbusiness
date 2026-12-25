/**
 * How sample contacts are written.
 *
 * A contact is one object that says who they are and, in `thread`, what happened,
 * in order, the way you would tell it:
 *
 *   arrived: daysAgo(1, "21:47"),
 *   visits: [{ title: "Roof inspection", with: "deshawn", when: workday(1, "10:00") }],
 *   thread: [
 *     missedCall(24),
 *     hello(),
 *     them("small brown spot on the ceiling, gets bigger when it rains"),
 *     ai("Is it wet right now, or only after rain?"),
 *     them("only after"),
 *     qualified(),
 *     ai("DeShawn can come look {offer}. Which is better?"),
 *     them("{pick} works"),
 *     booked(),
 *     ai("You're set for {slot}."),
 *   ]
 *
 * `play.ts` works out everything that follows from that: times, stage, first
 * response, after-hours, unread counts, appointments, quotes and follow-ups. So a
 * contact cannot say "booked" in one place and "new" in another.
 *
 * Tokens filled in at build time, because they depend on the calendar:
 *   {offer}        "tomorrow 10 to 12 or Thursday 1 to 3": the visit they will take, and a later one
 *   {offer:later}  the same with an earlier one first, for people who take the second choice
 *   {pick}         "tomorrow", "Thursday", "the 15th": how they take one of the two
 *   {when}         "tomorrow 10 to 12": the visit they will take, said back
 *   {slot}         "Thursday, Jan 15, 10 AM to noon": the visit last booked
 *   {day+2}        "Thursday", two working days from today; {day-1} is the last working day
 *   {date+2}       "Jan 15", the same day as a date
 *   {month+1}      "February", next month
 * Everything else ({business}, {agent}, {first}...) stays a token until it is shown.
 */

import type {
  ContactKind,
  LeadSource,
  QuoteAction,
  Sequence,
  StageKey,
  TextConsent,
  Urgency,
  VerticalConfig,
} from "@/lib/types";
import type { ClockTime, Schedule } from "./calendar";

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

export type Moment =
  /** For the newest contacts. Never mention the time of day in their messages. */
  | { minutesAgo: number }
  /** A real clock time on a calendar day before today. Weekends included. */
  | { daysAgo: number; time: ClockTime }
  /** A clock time on the nth working day before (-) or after (+) today. Never today. */
  | { workday: number; time: ClockTime };

export const minutesAgo = (minutes: number): Moment => ({ minutesAgo: minutes });
export const daysAgo = (days: number, time: ClockTime): Moment => ({ daysAgo: days, time });
export const workday = (n: number, time: ClockTime): Moment => ({ workday: n, time });

/** The first of these weekdays (0 is Sunday) at least two working days off: "drop-offs are Monday or Tuesday". */
export interface NextOn {
  nextOn: readonly number[];
  time: ClockTime;
}
export const nextOn = (weekdays: readonly number[], time: ClockTime): NextOn => ({
  nextOn: weekdays,
  time,
});

/** "40s", "12m", "2h" */
export type Gap = `${number}${"s" | "m" | "h"}`;

/* ------------------------------------------------------------------ */
/* What happened                                                       */
/* ------------------------------------------------------------------ */

export type Speaker = "ai" | "them" | "person";
type By = "ai" | "human";

interface TextOptions {
  /** Since the line before. Left out: seconds for the AI, a minute or two for people. */
  after?: Gap;
  attachments?: string[];
  /** Why it did not arrive. */
  failed?: string;
}

export type Line =
  | { do: "missed"; rang: number }
  | { do: "voicemail"; seconds: number; words: string }
  | { do: "answered"; rang: number; seconds: number; note: string }
  | { do: "form"; name: string; fields: Record<string, string> }
  | ({ do: "hello" } & Pick<TextOptions, "failed">)
  | ({ do: "text"; from: Speaker; body: string } & TextOptions)
  | ({ do: "email"; from: Speaker; subject: string; body: string } & TextOptions)
  | { do: "callout"; outcome: "answered" | "voicemail"; seconds: number; note: string; after?: Gap }
  | { do: "stage"; to: StageKey; by: By; reason?: string }
  | { do: "book"; visit: number; by: By }
  | { do: "quote"; action: QuoteAction }
  | { do: "note"; by: string; body: string; after?: Gap }
  | { do: "follow"; sequence: string }
  | { do: "stop" }
  | { do: "at"; moment: Moment };

/* How they arrived: the first line of every thread. */

/** Nobody picked up. */
export const missedCall = (rang = 24): Line => ({ do: "missed", rang });
/** Nobody picked up and they left a message. */
export const voicemail = (seconds: number, words: string): Line => ({
  do: "voicemail",
  seconds,
  words,
});
/** Someone at the business picked up. */
export const answeredCall = (rang: number, seconds: number, note: string): Line => ({
  do: "answered",
  rang,
  seconds,
  note,
});
export const webForm = (name: string, fields: Record<string, string>): Line => ({
  do: "form",
  name,
  fields,
});

/* The conversation. A text from them can also be the first line. */

export const them = (body: string, options: TextOptions = {}): Line => ({
  do: "text",
  from: "them",
  body,
  ...options,
});
/** The AI's standard first text, straight from this trade's script: for a missed call, a closed office or a form. */
export const hello = (options: Pick<TextOptions, "failed"> = {}): Line => ({
  do: "hello",
  ...options,
});
export const ai = (body: string, options: TextOptions = {}): Line => ({
  do: "text",
  from: "ai",
  body,
  ...options,
});
/** A text typed by someone at the business. */
export const person = (body: string, options: TextOptions = {}): Line => ({
  do: "text",
  from: "person",
  body,
  ...options,
});
export const email = (
  from: Speaker,
  subject: string,
  body: string,
  options: TextOptions = {},
): Line => ({ do: "email", from, subject, body, ...options });
/** Someone at the business rings them. */
export const callOut = (
  outcome: "answered" | "voicemail",
  seconds: number,
  words: string,
  after?: Gap,
): Line => ({ do: "callout", outcome, seconds, note: words, after });
/** An internal note by a team member (their id). */
export const note = (by: string, body: string, after?: Gap): Line => ({
  do: "note",
  by,
  body,
  after,
});

/* Progress. */

export const qualified = (by: By = "ai"): Line => ({ do: "stage", to: "qualified", by });
/** Books `visits[visit]` and moves the lead to the booked stage. */
export const booked = (visit = 0, by: By = "ai"): Line => ({ do: "book", visit, by });
export const won = (): Line => ({ do: "stage", to: "won", by: "human" });
export const lost = (reason: string, by: By = "human"): Line => ({
  do: "stage",
  to: "lost",
  by,
  reason,
});
/** What happened to the contact's `quote`. Sending moves the lead to quoted, accepting to won. */
export const quote = (action: QuoteAction): Line => ({ do: "quote", action });
/**
 * Starts a follow-up sequence. Its messages go into the thread at their real times
 * until the person replies, so the next line is that reply, or the thread ends here.
 */
export const follow = (sequence: string): Line => ({ do: "follow", sequence });
/** They text STOP. Consent goes to opted out and nothing may be texted after it. */
export const stop = (): Line => ({ do: "stop" });
/** Moves the clock. The next line happens at this moment. */
export const at = (moment: Moment): Line => ({ do: "at", moment });

/* ------------------------------------------------------------------ */
/* Contacts                                                            */
/* ------------------------------------------------------------------ */

export interface VisitSeed {
  title: string;
  /** Team member id. */
  with: string;
  /** "next opening" is the first free start at least an hour from now, today if there is one. */
  when: Moment | NextOn | "next opening";
  /** Left out: the service's usual length. */
  minutes?: number;
  /** Required once it is in the past. */
  outcome?: "done" | "no_show" | "cancelled";
  /** Left out: the industry's `premises`, or else the contact's own address. */
  location?: string;
  /** Pencilled in until somebody confirms it. */
  held?: boolean;
}

export type QuoteLine = [quantity: number, unit: string, unitPrice: number, description: string];

export interface QuoteSeed {
  number: string;
  lines: QuoteLine[];
  terms: string;
  validDays: number;
}

/** `false` at the end marks the answer that counts against the lead. */
export type Answer = [label: string, value: string, ok?: boolean];

export interface ContactSeed {
  name: string;
  /** Left out: "lead". */
  kind?: ContactKind;
  company?: string;
  phone: string;
  /** Partly masked, as it is stored. */
  email?: string;
  city: string;
  address?: string;
  language?: "es";
  /** Service id. */
  service: string;
  need: string;
  via: LeadSource;
  /** Left out: the permission that comes with how they arrived. */
  consent?: TextConsent;
  urgency: Urgency;
  /** Whole dollars. Left out: the quote's total, or 0 for people who are not leads. */
  value?: number;
  valueNote?: string;
  /** Team member id. */
  assignee: string;
  summary: string;
  answers?: Answer[];
  tags?: string[];
  /** Months (1 to 12) this contact makes sense in. Left out: all year. */
  months?: readonly number[];
  /** Why a person has to take over. */
  needsHuman?: string;
  /** Name of the other record for the same person. */
  duplicateOf?: string;
  /** Left out: whatever came in since the last reply, when a person is needed. */
  unread?: number;
  arrived: Moment;
  visits?: VisitSeed[];
  quote?: QuoteSeed;
  thread: Line[];
}

/** Work already on the calendar, so the week looks like a business that is open. */
export interface DiaryEntry {
  title: string;
  customer: string;
  /** Team member id. */
  with: string;
  /** Working days from today. 0 is today, when today is a working day. */
  day: number;
  /** Only when that day is one of these weekdays: pickups are Thursday and Friday. */
  on?: readonly number[];
  time: ClockTime;
  minutes: number;
  /** Left out: the industry's `premises`. */
  location?: string;
  months?: readonly number[];
}

/** Everything one industry's folder hands to the engine. */
export interface Industry {
  config: VerticalConfig;
  schedule: Schedule;
  /** Where visits happen when people come to the business. Left out: we go to them. */
  premises?: string;
  contacts: ContactSeed[];
  diary: DiaryEntry[];
  sequences: Sequence[];
}

/** Spells out a run of months that may wrap the year: months(11, 3) is Nov to Mar. */
export function months(from: number, to: number): readonly number[] {
  const length = ((to - from + 12) % 12) + 1;
  return Array.from({ length }, (_, i) => ((from - 1 + i) % 12) + 1);
}
