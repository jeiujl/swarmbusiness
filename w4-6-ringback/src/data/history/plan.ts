import type { ClockTime, EscalationTrigger, JobStatus, LocalIso, Urgency } from "@/lib/types";
import { isCoolingSeason } from "../season";
import type { PlannedDay } from "./calendar";

interface CallPlan extends PlannedDay {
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
  /** The same call while air conditioners run. */
  summer?: Story;
}

/**
 * A shop's month. Grouped by how calls ended, so each list can be counted at a glance. Lists run
 * newest first, as they would in a month that ends on a Wednesday.
 */
export interface MonthPlan {
  recovered: readonly RecoveredPlan[];
  quiet: readonly QuietPlan[];
  answered: readonly AnsweredPlan[];
  spam: readonly SpamPlan[];
}

export interface ShopHistory {
  /** Number of the newest call. */
  lastCall: number;
  /** Number of the newest job. */
  lastJob: number;
  /** Newest first. The first one ends on the demo day, each of the others 30 days earlier. */
  months: readonly MonthPlan[];
}

/** What a recovered call was about, given when it came in and where the shop is. */
export function storyOn(plan: RecoveredPlan, calledAt: LocalIso, region: string): Story {
  return plan.summer && isCoolingSeason(calledAt, region) ? plan.summer : plan;
}
