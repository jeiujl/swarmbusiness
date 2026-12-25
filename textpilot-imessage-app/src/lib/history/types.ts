import type { SimTime } from "@/lib/sim/types";

/*
 * The logbook: one entry for each thing TextPilot was asked to do and what came
 * of it. The logbook page, reports, exports and the ROI figures all read these.
 */

export const ENTRY_KINDS = [
  "booking", "reminder", "message", "split", "watch", "briefing", "package", "prep", "calendar", "list", "memory", "answer",
] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const ENTRY_STATUSES = ["done", "scheduled", "waiting", "declined", "cancelled", "failed"] as const;
/**
 * waiting: drafted, needs a yes. declined: they said no, so nothing happened.
 * cancelled: it was going to happen and then wasn't. failed: TextPilot tried and couldn't.
 */
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

/** Whether TextPilot had to ask before acting, and what it was told. */
export type Approval = "not-needed" | "yes" | "edited" | "no" | "waiting";

/** One line of the exchange behind an entry. `name` is set when someone else is speaking. */
export type EntryLine = { from: "me" | "pilot" | "them"; at: SimTime; text: string; name?: string };

export type Entry = {
  /** Belongs to the story, not to the date: tomorrow the same entry still has it, so links keep working. */
  id: string;
  /** When it was asked for. */
  at: SimTime;
  /** When it was finished, if it was. */
  doneAt?: SimTime;
  kind: EntryKind;
  status: EntryStatus;
  /** What was texted, word for word. Empty when an automation started it. */
  ask: string;
  /** What came of it, in a few words. */
  title: string;
  /** One more line of detail. */
  detail?: string;
  /** Names of the people involved, as shown. */
  people: string[];
  place?: string;
  /** Money committed, requested or refunded (negative), in the currency's smallest unit. */
  amount?: number;
  /** ISO 4217. US dollars when missing. */
  currency?: string;
  /** Money saved, in the same unit. */
  saved?: number;
  approval: Approval;
  /** How many texts the person sent about it. */
  texts: number;
  /** Set when an automation did this rather than a text. */
  automation?: string;
  /** Where they were, when it wasn't home. An IANA time zone; times are local to it. */
  timeZone?: string;
  thread: EntryLine[];
  /** Came from this visit rather than the sample history. `messageId` points into the live thread. */
  live?: { messageId: string };
};

export type EntryFilter = {
  /** Every word has to appear somewhere in the entry. */
  q?: string;
  kinds?: EntryKind[];
  statuses?: EntryStatus[];
  person?: string;
  /** Inclusive days. */
  from?: SimTime;
  to?: SimTime;
  /** Only entries that moved or saved money. */
  money?: boolean;
  /** Only what was asked for by text, or only what automations did. */
  via?: "text" | "automation";
};

export type HistorySummary = {
  from: SimTime;
  to: SimTime;
  entries: number;
  done: number;
  texts: number;
  /** Estimated minutes the finished things would have taken by hand. See TIME_BY_HAND. */
  minutes: number;
  byKind: { kind: EntryKind; count: number; minutes: number }[];
  /** One per calendar day in the range, including the empty ones. */
  byDay: { day: SimTime; count: number; minutes: number }[];
  /** Counts by weekday (0 is Sunday) and hour. */
  byHour: number[][];
  approvals: { asked: number; yes: number; edited: number; no: number; waiting: number };
  /** By currency, smallest unit. */
  spent: Record<string, number>;
  saved: Record<string, number>;
  people: { name: string; count: number }[];
  byAutomation: number;
};
