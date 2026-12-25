import { addDays, isWeekend, weekday } from "@/lib/time";
import type {
  ClockTime,
  DayKey,
  EscalationTrigger,
  JobStatus,
  LocalIso,
  Urgency,
} from "@/lib/types";
import { isCoolingSeason } from "../season";

type Ago = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
type LongAgo = 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;
type WeekendsAgo = 0 | 1 | 2 | 3;

/**
 * A day, named by how long ago it was. W0 is the demo day, W1 the weekday before it, W20 the oldest.
 * Sat0 and Sun0 are the latest weekend. "First" is the oldest day of the 30.
 *
 * Any 30 days that end on a weekday hold at least 21 weekdays and four whole weekends, so a call
 * placed this way is inside the window whatever day the demo is opened. The counts cannot move.
 * "First" is a weekday or a Sunday depending on the demo day, so only calls that mean the same thing
 * on both belong there.
 */
export type DayRef = `W${Ago | LongAgo}` | `Sat${WeekendsAgo}` | `Sun${WeekendsAgo}` | "First";

/** Days in the seeded month, both ends included. */
export const HISTORY_DAYS = 30;

export function resolveDay(ref: DayRef, demoDay: DayKey): DayKey {
  if (ref === "First") return addDays(demoDay, 1 - HISTORY_DAYS);
  const count = Number(ref.replace(/\D/g, ""));
  if (ref.startsWith("S")) {
    // The latest Sunday or Saturday before the demo day, then back a week at a time.
    const latest = -(weekday(demoDay) || 7) - (ref.startsWith("Sat") ? 1 : 0);
    return addDays(demoDay, latest - 7 * count);
  }
  let day = demoDay;
  for (let left = count; left > 0;) {
    day = addDays(day, -1);
    if (!isWeekend(day)) left -= 1;
  }
  return day;
}

interface CallPlan {
  on: DayRef;
  at: ClockTime;
  /** Area code and last two digits, all the log ever shows: "416 27" is 416-•••-••27. */
  tel: string;
  /** What the dispatcher typed. Unique within a shop. */
  note: string;
}

/** Picked up live. */
export interface AnsweredPlan extends CallPlan {
  /** Seconds on the phone. */
  talk: number;
  name: string | null;
  area: string | null;
  issue?: string;
  urgency?: Urgency;
  /** The office wrote up a job on the spot. It uses a job number, which leaves a gap in RingBack's. */
  ticket?: true;
}

export interface SpamPlan extends CallPlan {
  ring: number;
}

interface MissedPlan extends CallPlan {
  /** Seconds the phone rang. */
  ring: number;
  /** Left a message. */
  voicemail?: true;
}

/** Texted back, but no job came of it. */
export interface QuietPlan extends MissedPlan {
  /** Seconds until the first text. Null when it could not be delivered. */
  text: number | null;
  /** Only when a voicemail or an earlier call gave it away. */
  name?: string;
  area?: string;
  issue?: string;
  result: "no_reply" | "wrong_number" | "opted_out";
  /** What the caller wrote, and how it went from there: RingBack, caller, RingBack. */
  said?: string;
  then?: readonly string[];
  /** Seconds from the first text to the end of the conversation. */
  took?: number;
}

/** The parts of a recovered call that change with the season at an HVAC shop. */
export interface Story {
  issue: string;
  note: string;
  /** What the tech needs to know before knocking. */
  jobNote: string;
  /** The caller's first text. */
  said: string;
  /** RingBack's first line back, ahead of the questions. Left out where `then` starts right away. */
  opener?: string;
  /** Answers by intake question id. The address answers itself. */
  told?: Readonly<Record<string, string>>;
  /** Caption of the photo sent with the "photo" answer. */
  photo?: string;
}

/** Texted back, wrote back, and became a job. */
export interface RecoveredPlan extends MissedPlan, Story {
  text: number;
  /** Seconds from the first text to the outcome. */
  took: number;
  name: string;
  area: string;
  urgency: Exclude<Urgency, "none">;
  status: JobStatus;
  address?: string;
  /** An existing customer, so nobody had to ask for the address. */
  onFile?: true;
  /** Which of the two offered times the caller took. */
  pick?: 1 | 2;
  /** Tech id. */
  tech?: string;
  /** An existing visit, moved by text. */
  moved?: true;
  /** A rule about the conversation that brought the owner in. */
  alert?: Extract<EscalationTrigger, "angry_caller" | "asks_for_person">;
  /** For anything but a booking: how it went from there. RingBack, caller, RingBack. */
  then?: readonly string[];
  /** The same call from May to September. */
  summer?: Story;
}

/**
 * A shop's month. Grouped by how calls ended, so each list can be counted at a glance. Lists run
 * newest first, as they would in a month that ends on a Wednesday. Conversations take their wording
 * from a row's place in its list, so rows that meet in the log belong near each other here.
 */
export interface ShopHistory {
  /** Number of the newest call. */
  lastCall: number;
  /** Number of the newest job. */
  lastJob: number;
  recovered: readonly RecoveredPlan[];
  quiet: readonly QuietPlan[];
  answered: readonly AnsweredPlan[];
  spam: readonly SpamPlan[];
}

/** What a recovered call was about, given when it came in. */
export function storyOn(plan: RecoveredPlan, calledAt: LocalIso): Story {
  return plan.summer && isCoolingSeason(calledAt) ? plan.summer : plan;
}
