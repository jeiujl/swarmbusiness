import { callsInRange, lastDays } from "./metrics";
import { addDays, daysBetween } from "./time";
import {
  CALL_TYPES,
  RECOVERY_OUTCOMES,
  URGENCIES,
  type CallType,
  type DateRange,
  type DayKey,
  type RecoveryOutcome,
  type ResolvedCall,
  type Urgency,
} from "./types";

/**
 * "The last 7 days" still means something in a link that is opened next week. Dates do not: the demo's
 * history is always rebuilt around today. Links between screens use days unless a date is the point.
 */
export type CallPeriod = { days: number } | DateRange;

export interface CallFilters {
  /** Every word has to appear somewhere in the call: name, number, area, issue, note, call or job ID. */
  query: string;
  /** Null shows all of the history. */
  period: CallPeriod | null;
  /** An empty list lets everything through. */
  types: readonly CallType[];
  outcomes: readonly RecoveryOutcome[];
  urgencies: readonly Urgency[];
  issueIds: readonly string[];
  /** True keeps calls from outside business hours, false keeps the rest, null keeps both. */
  afterHours: boolean | null;
}

export const NO_FILTERS: CallFilters = {
  query: "",
  period: null,
  types: [],
  outcomes: [],
  urgencies: [],
  issueIds: [],
  afterHours: null,
};

export function periodRange(period: CallPeriod | null, today: DayKey): DateRange | null {
  if (period === null) return null;
  return "days" in period ? lastDays(period.days, today) : period;
}

/** Accents, case and punctuation do not matter: "renee" finds Renée, "nl4131" finds NL-4131. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "");

/** Typing in the search box runs this on every key, so a call's text is only put together once. */
const searchable = new WeakMap<ResolvedCall, string>();

function textOf(call: ResolvedCall): string {
  let text = searchable.get(call);
  if (text === undefined) {
    const { firstName, maskedNumber, area } = call.caller;
    const parts = [firstName, maskedNumber, area, call.issueLabel, call.note, call.id, call.jobId];
    text = plain([...parts, call.job?.address, call.job?.techName].filter(Boolean).join(" \n "));
    searchable.set(call, text);
  }
  return text;
}

const allows = <Value>(list: readonly Value[], value: Value) =>
  list.length === 0 || list.includes(value);

/** The calls that match, in the order they came. */
export function filterCalls(
  calls: readonly ResolvedCall[],
  filters: CallFilters,
  today: DayKey,
): ResolvedCall[] {
  const range = periodRange(filters.period, today);
  const words = plain(filters.query).split(/\s+/).filter(Boolean);
  return (range ? callsInRange(calls, range) : [...calls]).filter(
    (call) =>
      allows(filters.types, call.type) &&
      allows(filters.outcomes, call.outcome) &&
      allows(filters.urgencies, call.urgency) &&
      (filters.issueIds.length === 0 || filters.issueIds.includes(call.issueId ?? "")) &&
      (filters.afterHours === null || call.afterHours === filters.afterHours) &&
      words.every((word) => textOf(call).includes(word)),
  );
}

/** How many separate things are being filtered on, for the badge on the filter button. */
export function countFilters({ query, period, afterHours, ...lists }: CallFilters): number {
  const picked = Object.values(lists).filter((list) => list.length > 0).length;
  return (
    picked + [query.trim() !== "", period !== null, afterHours !== null].filter(Boolean).length
  );
}

/* ------------------------------------------------------------------ */
/* In the address bar                                                  */
/* ------------------------------------------------------------------ */

/** Anything that reads like a query string, including what `useSearchParams` returns. */
type Params = Pick<URLSearchParams, "get">;

const MOST_DAYS = 366;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day. `addDays` turns "2026-02-31" into the third of March, so it comes back changed. */
const isDay = (value: string | null): value is DayKey =>
  value !== null && DAY.test(value) && addDays(value, 0) === value;

function readPeriod(params: Params): CallPeriod | null {
  const from = params.get("from");
  const to = params.get("to");
  if (isDay(from) && isDay(to) && daysBetween(from, to) >= 0) return { from, to };
  const days = Number(params.get("days"));
  return Number.isInteger(days) && days > 0 && days <= MOST_DAYS ? { days } : null;
}

function readList<Value extends string>(
  params: Params,
  name: string,
  known: readonly Value[],
): Value[] {
  const given = new Set((params.get(name) ?? "").split(","));
  return known.filter((value) => given.has(value));
}

/** Filters out of a link. Whatever it does not recognise is left out, so a mistyped link still opens. */
export function readCallFilters(params: Params): CallFilters {
  const after = params.get("after");
  return {
    query: params.get("q") ?? "",
    period: readPeriod(params),
    types: readList(params, "type", CALL_TYPES),
    outcomes: readList(params, "outcome", RECOVERY_OUTCOMES),
    urgencies: readList(params, "urgency", URGENCIES),
    issueIds: (params.get("issue") ?? "").split(",").filter((id) => /^[a-z0-9_]+$/.test(id)),
    afterHours: after === "1" ? true : after === "0" ? false : null,
  };
}

/** The same filters as a query string. Anything left at its default stays out of the link. */
export function callFilterParams(filters: CallFilters): URLSearchParams {
  const params = new URLSearchParams();
  const put = (name: string, value: string) => {
    if (value !== "") params.set(name, value);
  };
  put("q", filters.query.trim());
  if (filters.period) {
    for (const [name, value] of Object.entries(filters.period)) put(name, String(value));
  }
  put("type", filters.types.join(","));
  put("outcome", filters.outcomes.join(","));
  put("urgency", filters.urgencies.join(","));
  put("issue", filters.issueIds.join(","));
  put("after", filters.afterHours === null ? "" : filters.afterHours ? "1" : "0");
  return params;
}

/** Which call has its details open. */
const CALL = "call";
const OWN_NAMES = ["q", "days", "from", "to", "type", "outcome", "urgency", "issue", "after", CALL];

function queryString(params: URLSearchParams): string {
  const query = params.toString().replaceAll("%2C", ",");
  return query ? `?${query}` : "";
}

/** A link into the call log: `callsHref({ outcomes: ["booked"], period: { days: 30 } })`. */
export function callsHref(filters: Partial<CallFilters> = {}, callId?: string): string {
  const params = callFilterParams({ ...NO_FILTERS, ...filters });
  if (callId) params.set(CALL, callId);
  return `/calls${queryString(params)}`;
}

/**
 * The query string of the page you are on, with other filters in it. Whatever else the address says,
 * such as which shop it opens on, stays.
 */
export function replaceCallFilters(
  search: string,
  filters: CallFilters,
  callId: string | null,
): string {
  const params = callFilterParams(filters);
  if (callId) params.set(CALL, callId);
  for (const [name, value] of new URLSearchParams(search)) {
    if (!OWN_NAMES.includes(name)) params.append(name, value);
  }
  return queryString(params);
}

/** The call a link asks to have opened. Whether it exists is for the screen to find out. */
export function readOpenCall(params: Params): string | null {
  return params.get(CALL) || null;
}
