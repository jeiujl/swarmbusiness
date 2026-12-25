import { getIssue, issuesForTrade } from "@/data/issues";
import { filterCalls, periodRange, type CallFilters, type CallPeriod } from "./call-filters";
import { CALL_TYPE_LABEL, OUTCOME_LABEL, URGENCY_LABEL } from "./labels";
import { addSeconds, dayOf, formatDay } from "./time";
import {
  CALL_TYPES,
  RECOVERY_OUTCOMES,
  URGENCIES,
  type CallType,
  type DateRange,
  type DayKey,
  type LocalIso,
  type RecoveryOutcome,
  type ResolvedCall,
  type ThreadMessage,
  type TrackStage,
  type Trade,
  type Urgency,
} from "./types";

/* ------------------------------------------------------------------ */
/* Order                                                               */
/* ------------------------------------------------------------------ */

export type CallColumn = "when" | "caller" | "area" | "issue" | "textBack" | "value";

export interface CallOrder {
  column: CallColumn;
  direction: "asc" | "desc";
}

export const NEWEST_FIRST: CallOrder = { column: "when", direction: "desc" };

const SORT_BY: Record<CallColumn, (call: ResolvedCall) => string | number | null> = {
  when: (call) => call.at,
  caller: (call) => call.caller.firstName,
  area: (call) => call.caller.area,
  issue: (call) => call.issueLabel,
  textBack: (call) => call.textBackSec,
  value: (call) => call.value,
};

const names = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Calls with nothing in the column go last either way round. Ties stay newest first. */
export function sortCalls(
  calls: readonly ResolvedCall[],
  { column, direction }: CallOrder,
): ResolvedCall[] {
  const keyOf = SORT_BY[column];
  const turn = direction === "asc" ? 1 : -1;
  return [...calls].sort((a, b) => {
    const [left, right] = [keyOf(a), keyOf(b)];
    if (left !== right) {
      if (left === null) return 1;
      if (right === null) return -1;
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : names.compare(String(left), String(right));
      if (order !== 0) return order * turn;
    }
    return b.at.localeCompare(a.at) || b.id.localeCompare(a.id);
  });
}

export interface DayOfCalls {
  day: DayKey;
  calls: ResolvedCall[];
}

/** Calls already in order of time, cut into days. */
export function groupByDay(calls: readonly ResolvedCall[]): DayOfCalls[] {
  const days: DayOfCalls[] = [];
  for (const call of calls) {
    const day = dayOf(call.at);
    const last = days.at(-1);
    if (last?.day === day) last.calls.push(call);
    else days.push({ day, calls: [call] });
  }
  return days;
}

export interface Neighbours {
  /** Counts from 1. Null when the call is not on the list, for example when a filter hides it. */
  position: number | null;
  previous: ResolvedCall | null;
  next: ResolvedCall | null;
}

/** The calls above and below one on the list. A call that is not on it leads to the top of the list. */
export function neighbours(calls: readonly ResolvedCall[], callId: string): Neighbours {
  const index = calls.findIndex((call) => call.id === callId);
  return {
    position: index < 0 ? null : index + 1,
    previous: calls[index - 1] ?? null,
    next: calls[index + 1] ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Filters in words                                                    */
/* ------------------------------------------------------------------ */

export interface FilterWord {
  id: string;
  /** "Booked", "Last 7 days", "“burst”" */
  label: string;
  /** What is left when this one is taken away. */
  without: CallFilters;
}

const drop = <Value>(list: readonly Value[], value: Value) => list.filter((item) => item !== value);

/** Everything that is being filtered on, one word at a time, in the order of the controls. */
export function filterWords(filters: CallFilters): FilterWord[] {
  const { query, period, types, outcomes, urgencies, issueIds, afterHours } = filters;
  const words: FilterWord[] = [];
  const add = (id: string, label: string, change: Partial<CallFilters>) =>
    words.push({ id, label, without: { ...filters, ...change } });

  if (query.trim()) add("query", `“${query.trim()}”`, { query: "" });
  if (period) add("period", periodLabel(period), { period: null });
  for (const type of types) add(type, CALL_TYPE_LABEL[type], { types: drop(types, type) });
  for (const outcome of outcomes) {
    add(`outcome-${outcome}`, OUTCOME_LABEL[outcome], { outcomes: drop(outcomes, outcome) });
  }
  for (const urgency of urgencies) {
    add(urgency, URGENCY_LABEL[urgency], { urgencies: drop(urgencies, urgency) });
  }
  for (const issueId of issueIds) {
    const label = getIssue(issueId)?.label ?? issueId;
    add(issueId, label, { issueIds: drop(issueIds, issueId) });
  }
  if (afterHours !== null) {
    add("after", afterHours ? "After hours" : "During business hours", { afterHours: null });
  }
  return words;
}

/** "Last 7 days", "Fri Dec 25" or "Mon Dec 21 to Fri Dec 25" */
export function periodLabel(period: CallPeriod): string {
  if ("days" in period) return period.days === 1 ? "Today" : `Last ${period.days} days`;
  const { from, to } = period;
  return from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`;
}

/** Drops jobs another trade does. A link written for a plumber may be opened on a roofer. */
export function keepToTrade(filters: CallFilters, trade: Trade): CallFilters {
  const issueIds = filters.issueIds.filter((id) => getIssue(id)?.trade === trade);
  return issueIds.length === filters.issueIds.length ? filters : { ...filters, issueIds };
}

export interface OptionCounts {
  types: Partial<Record<CallType, number>>;
  outcomes: Partial<Record<RecoveryOutcome, number>>;
  urgencies: Partial<Record<Urgency, number>>;
  issueIds: Partial<Record<string, number>>;
}

function tally<Key extends string>(
  calls: readonly ResolvedCall[],
  keyOf: (call: ResolvedCall) => Key | null,
): Partial<Record<Key, number>> {
  const counts: Partial<Record<Key, number>> = {};
  for (const call of calls) {
    const key = keyOf(call);
    if (key !== null) counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

/** How many calls stand behind each choice, given everything picked in the other filters. */
export function countOptions(
  calls: readonly ResolvedCall[],
  filters: CallFilters,
  today: DayKey,
): OptionCounts {
  const leaving = (change: Partial<CallFilters>) =>
    filterCalls(calls, { ...filters, ...change }, today);
  return {
    types: tally(leaving({ types: [] }), (call) => call.type),
    outcomes: tally(leaving({ outcomes: [] }), (call) => call.outcome),
    urgencies: tally(leaving({ urgencies: [] }), (call) => call.urgency),
    issueIds: tally(leaving({ issueIds: [] }), (call) => call.issueId),
  };
}

/** The filters that take more than one value. */
type ListFilter = "types" | "outcomes" | "urgencies" | "issueIds";

export interface FilterOption {
  value: string;
  label: string;
  /** Calls it stands for, given everything picked in the other filters. */
  count: number;
  picked: boolean;
  /** The filters once this one is pressed. */
  pressed: CallFilters;
}

export interface FilterGroup {
  id: ListFilter;
  label: string;
  options: FilterOption[];
  /** How many of them are picked. */
  picked: number;
}

/** Every list there is to pick from, ready to draw. Jobs are the ones this trade does. */
export function filterGroups(
  calls: readonly ResolvedCall[],
  filters: CallFilters,
  today: DayKey,
  trade: Trade,
): FilterGroup[] {
  const counts = countOptions(calls, filters, today);

  const group = <Id extends ListFilter>(
    id: Id,
    label: string,
    options: readonly { value: CallFilters[Id][number]; label: string }[],
  ): FilterGroup => {
    const picked = new Set<string>(filters[id]);
    const tallies: Partial<Record<string, number>> = counts[id];
    return {
      id,
      label,
      picked: picked.size,
      options: options.map((option) => {
        const { value } = option;
        const has = picked.has(value);
        // Always in the order of the list, however they were picked, so equal filters make equal links.
        const next = options.map((each) => each.value);
        const kept = next.filter((each) => (each === value ? !has : picked.has(each)));
        return {
          value,
          label: option.label,
          count: tallies[value] ?? 0,
          picked: has,
          pressed: { ...filters, [id]: kept },
        };
      }),
    };
  };

  return [
    group(
      "types",
      "Call type",
      CALL_TYPES.map((value) => ({ value, label: CALL_TYPE_LABEL[value] })),
    ),
    group(
      "outcomes",
      "Outcome",
      RECOVERY_OUTCOMES.map((value) => ({ value, label: OUTCOME_LABEL[value] })),
    ),
    group(
      "urgencies",
      "Urgency",
      URGENCIES.map((value) => ({ value, label: URGENCY_LABEL[value] })),
    ),
    group(
      "issueIds",
      "Job",
      issuesForTrade(trade).map(({ id, label }) => ({ value: id, label })),
    ),
  ];
}

export interface WayOut {
  word: FilterWord;
  /** Calls that turn up once this one filter is gone. */
  count: number;
}

/** When nothing matches: which single filter stands in the way, the one that hides the most first. */
export function waysOut(
  calls: readonly ResolvedCall[],
  filters: CallFilters,
  today: DayKey,
): WayOut[] {
  return filterWords(filters)
    .map((word) => ({ word, count: filterCalls(calls, word.without, today).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Moves one end of a period. The other end comes along rather than ending up on the wrong side. */
export function moveDate(range: DateRange, end: keyof DateRange, day: DayKey): DateRange {
  if (end === "from") return { from: day, to: day > range.to ? day : range.to };
  return { from: day < range.from ? day : range.from, to: day };
}

/** The days the log goes back over: up to today, from the oldest call there is. */
export function logRange(calls: readonly ResolvedCall[], today: DayKey): DateRange {
  const from = calls.reduce((oldest, call) => {
    const day = dayOf(call.at);
    return day < oldest ? day : oldest;
  }, today);
  return { from, to: today };
}

/** The days a file covers, for its name. */
export function exportRange(
  period: CallPeriod | null,
  calls: readonly ResolvedCall[],
  today: DayKey,
): DateRange {
  return periodRange(period, today) ?? logRange(calls, today);
}

/* ------------------------------------------------------------------ */
/* One call                                                            */
/* ------------------------------------------------------------------ */

/** Nobody leaves a name with a hang-up or a robocall. */
export function callerName({ caller, type }: ResolvedCall): string {
  return caller.firstName ?? (type === "spam" ? "Spam caller" : "Unknown caller");
}

/** "Missed on a job", "Voicemail after hours" */
export function callKind({ type, afterHours }: ResolvedCall): string {
  const label = CALL_TYPE_LABEL[type];
  return afterHours && type !== "missed_after_hours" ? `${label} after hours` : label;
}

/** Why there is no conversation to read. Null when a text went out. */
export function whyNoText(call: ResolvedCall): string | null {
  if (call.textBackSec !== null) return null;
  if (call.type === "answered") {
    return "Somebody picked up, so RingBack had nothing to text back.";
  }
  if (call.type === "spam") return "RingBack took this for spam and left it alone.";
  return "This is a landline or an office phone, and those can’t get texts. It needs a call back.";
}

/**
 * When each lamp lit. The engine lights "qualified" with the offer of times when a visit gets booked,
 * and with the last word on everything else, so both can be read back from the conversation.
 */
export function trackTimes(
  call: ResolvedCall,
  thread: readonly ThreadMessage[],
): Partial<Record<TrackStage, LocalIso>> {
  if (call.stage === null) return {};
  const times: Partial<Record<TrackStage, LocalIso>> = { missed: call.at };
  if (call.textBackSec === null) return times;
  times.texted = addSeconds(call.at, call.textBackSec);

  const replied = thread.find((message) => message.from === "caller");
  if (!replied) return times;
  times.replied = replied.at;

  const { job } = call;
  // Somebody may have moved the ticket to Booked by hand, long after the last text.
  if (job?.status === "booked") {
    const answer = thread.findLastIndex((message) => message.from === "caller");
    const offer = thread.slice(0, answer).findLast((message) => message.from === "ringback");
    times.qualified = offer?.at ?? job.createdAt;
    times.resolved = job.createdAt;
  } else if (job) {
    times.qualified = job.createdAt;
  }
  return times;
}
