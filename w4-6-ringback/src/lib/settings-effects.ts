import { issuesForTrade } from "@/data/issues";
import { frameAt, servesArea } from "./engine";
import { hoursOn, isAfterHours, nextOpening } from "./hours";
import { callsInRange, isMissed, isRecoveredBooking, summarize } from "./metrics";
import { resolveActivity } from "./resolve";
import { WEEK_ORDER, type WeekdayIndex } from "./settings-edit";
import { at, dayOf, parseLocal, weekday } from "./time";
import type {
  DateRange,
  IntakeQuestion,
  Issue,
  LocalIso,
  OpeningTimes,
  ResolvedCall,
  ResolvedJob,
  Shop,
  ShopSettings,
  SimRun,
  ThreadMessage,
  Trade,
} from "./types";

/*
 * What a change in Settings does, in the shop's own calls. Every count and amount comes out of
 * `summarize`, so the figures beside a setting are the figures on the dashboard.
 */

/** The same calls as if the shop had other settings. Prices set by hand on the board stay. */
export function callsUnder(
  settings: ShopSettings,
  shop: Shop,
  activity: { calls: readonly ResolvedCall[]; jobs: readonly ResolvedJob[] },
  range: DateRange,
): ResolvedCall[] {
  const { calls } = resolveActivity({
    shop,
    settings,
    calls: [...activity.calls],
    jobs: [...activity.jobs],
  });
  return callsInRange(calls, range);
}

/* ------------------------------------------------------------------ */
/* Business hours                                                      */
/* ------------------------------------------------------------------ */

export interface MissedMark {
  id: string;
  /** Minutes after midnight. */
  minute: number;
  /** The call came in while the shop was closed. */
  closed: boolean;
  /** 0, 1 or 2: marks that would touch go on lanes of their own. */
  lane: number;
}

export interface MissedDay {
  day: WeekdayIndex;
  missed: number;
  missedClosed: number;
  marks: MissedMark[];
}

const LANES = 3;
/** Closer than this, two marks would touch on a strip that holds 24 hours. */
const TOUCHING_MINUTES = 36;

/** The missed calls of a period laid over one week, Monday first. */
export function missedByWeekday(calls: readonly ResolvedCall[]): MissedDay[] {
  return WEEK_ORDER.map((day) => {
    const onDay = calls.filter((call) => weekday(dayOf(call.at)) === day);
    const { missed, afterHours } = summarize(onDay);
    return { day, missed, missedClosed: afterHours, marks: layMarks(onDay.filter(isMissed)) };
  });
}

function layMarks(calls: readonly ResolvedCall[]): MissedMark[] {
  const freeFrom = Array.from({ length: LANES }, () => 0);
  return calls
    .map((call) => {
      const time = parseLocal(call.at);
      const minute = time.getHours() * 60 + time.getMinutes();
      return { id: call.id, minute, closed: call.afterHours };
    })
    .sort((a, b) => a.minute - b.minute || a.id.localeCompare(b.id))
    .map((mark) => {
      const free = freeFrom.findIndex((minute) => minute <= mark.minute);
      const lane = free >= 0 ? free : freeFrom.indexOf(Math.min(...freeFrom));
      freeFrom[lane] = mark.minute + TOUCHING_MINUTES;
      return { ...mark, lane };
    });
}

/* ------------------------------------------------------------------ */
/* First texts                                                         */
/* ------------------------------------------------------------------ */

/**
 * The first moment from `near` on when the shop is open, or closed, so a greeting is previewed at a time
 * it would really go out. Null for a shop that never opens.
 */
export function momentWhen(
  state: "open" | "closed",
  near: LocalIso,
  opening: OpeningTimes,
): LocalIso | null {
  if (isAfterHours(near, opening) === (state === "closed")) return near;
  if (state === "open") return nextOpening(near, opening);
  // Open at `near`, so the doors close later that day. Closing time itself already counts as closed.
  const today = hoursOn(near, opening);
  return today && at(dayOf(near), today.to);
}

/* ------------------------------------------------------------------ */
/* Intake questions                                                    */
/* ------------------------------------------------------------------ */

export interface AskedQuestion {
  id: string;
  question: ThreadMessage;
  reply: ThreadMessage;
}

/** Which of the shop's questions came up in a call, with what the caller answered. */
export function askedIn(run: SimRun, questions: readonly IntakeQuestion[]): AskedQuestion[] {
  const talk = run.events.flatMap(({ message }) => (message ? [message] : []));
  const left = new Map(questions.map((question) => [question.id, question.text.trim()]));
  return talk.flatMap((question, index) => {
    const reply = talk[index + 1];
    if (question.from !== "ringback" || reply?.from !== "caller") return [];
    // A few words may stand in front: "Nice work. What’s the address?"
    const found = [...left].find(([, text]) => text !== "" && question.text.endsWith(text));
    if (!found) return [];
    left.delete(found[0]);
    return [{ id: found[0], question, reply }];
  });
}

/* ------------------------------------------------------------------ */
/* Owner alerts                                                        */
/* ------------------------------------------------------------------ */

export interface AreaDecision {
  /** The caller's answer to the address question. */
  address: ThreadMessage;
  inArea: boolean;
  /** What is said once RingBack knows whether the shop drives there. */
  after: ThreadMessage[];
}

/** The two parts of a conversation the service area decides: where the caller is, and what follows. */
export function areaDecision(
  run: SimRun,
  questions: readonly IntakeQuestion[],
): AreaDecision | null {
  const checked = run.events.findIndex(({ kind }) => kind === "area_checked");
  // Other questions may still be asked between the address and the decision.
  const address = askedIn(run, questions).find(({ id }) => id === "address")?.reply;
  if (checked < 0 || !address) return null;
  return {
    address,
    inArea: run.events[checked]?.fills.inArea === true,
    after: run.events.slice(checked).flatMap(({ message }) => message ?? []),
  };
}

export interface OwnerAlert {
  at: LocalIso;
  caller: string;
  /** Why it went out: "Emergency call." or "Job worth $1,850." */
  reason: string;
  /** The whole text the way the owner reads it. */
  text: string;
}

/** The alert a scripted call sets off under the settings it was built with. Null when none goes out. */
export function ownerAlertIn(run: SimRun): OwnerAlert | null {
  const event = run.events.find(({ kind }) => kind === "owner_alerted");
  if (!event) return null;
  // Only what was on the work order at that moment: the address usually comes later.
  const { ownerAlert, caller, maskedNumber } = frameAt(run, event.playAtMs).workOrder;
  if (!ownerAlert || !caller || !maskedNumber) return null;
  // The sheet says "Dave alerted at 7:42 PM. Emergency call." The owner knows who and when.
  const reason = ownerAlert.slice(
    ownerAlert.indexOf(". ", ownerAlert.lastIndexOf(" alerted at ")) + 2,
  );
  const said = run.events.find(({ message }) => message?.from === "caller")?.message?.text;
  return {
    at: event.at,
    caller,
    reason,
    text: `${reason} ${caller}, ${maskedNumber}${said ? `: “${said}”` : "."}`,
  };
}

/* ------------------------------------------------------------------ */
/* Service area                                                        */
/* ------------------------------------------------------------------ */

export interface OutsideWork {
  /** The places, most work first. */
  areas: string[];
  booked: number;
  revenue: number;
}

/** Recovered jobs from places that are not, or no longer, on the list. */
export function workOutside(
  calls: readonly ResolvedCall[],
  serviceAreas: readonly string[],
): OutsideWork {
  const outside = calls.filter(
    (call) =>
      isRecoveredBooking(call) &&
      call.caller.area !== null &&
      !servesArea(serviceAreas, call.caller.area),
  );
  const { booked, revenue } = summarize(outside);
  const tally = new Map<string, number>();
  for (const { caller } of outside) {
    if (caller.area) tally.set(caller.area, (tally.get(caller.area) ?? 0) + 1);
  }
  const areas = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { areas: areas.map(([area]) => area), booked, revenue };
}

/* ------------------------------------------------------------------ */
/* Job values                                                          */
/* ------------------------------------------------------------------ */

export interface IssueRevenue {
  issue: Issue;
  booked: number;
  revenue: number;
}

/** Recovered jobs and what they add up to, for everything the trade does. The rows add up to the total. */
export function revenueByIssue(calls: readonly ResolvedCall[], trade: Trade): IssueRevenue[] {
  return issuesForTrade(trade).map((issue) => {
    const { booked, revenue } = summarize(calls.filter(({ issueId }) => issueId === issue.id));
    return { issue, booked, revenue };
  });
}
