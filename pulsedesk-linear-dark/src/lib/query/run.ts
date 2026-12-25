import type { Appointment, Lead, Quote, VerticalConfig, Workspace } from "@/lib/types";
import { STAGE_KEYS } from "@/lib/types";
import {
  type ChoiceField,
  type Clause,
  type DateField,
  type DayBound,
  type FlagField,
  isChoice,
  isDate,
  isFlag,
  type LeadQuery,
  NONE,
  type NumberField,
  type Sort,
  type SortKey,
} from "./types";

/** Local midnight of the day `offset` days from the one containing `at`. */
export type DayStart = (at: number, offset: number) => number;

const localDayStart: DayStart = (at, offset) => {
  const day = new Date(at);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset).getTime();
};

/** Everything a clause may need beyond the lead itself, indexed once per run. */
export interface QueryContext {
  now: number;
  quotes: ReadonlyMap<string, Quote[]>;
  /** Start of each lead's next appointment that is still on. */
  visits: ReadonlyMap<string, number>;
  /** Service and team names, so searching for "tarp" or "Marisol" works. */
  names: ReadonlyMap<string, string>;
  /** Pass one that knows the business's time zone when running on a server. */
  dayStart: DayStart;
}

const isOn = (appointment: Appointment) =>
  appointment.status === "held" || appointment.status === "confirmed";

export function queryContext(
  vertical: Pick<VerticalConfig, "services" | "team">,
  workspace: Pick<Workspace, "quotes" | "appointments">,
  now: number,
  dayStart: DayStart = localDayStart,
): QueryContext {
  const quotes = new Map<string, Quote[]>();
  for (const quote of workspace.quotes) {
    const list = quotes.get(quote.leadId);
    if (list) list.push(quote);
    else quotes.set(quote.leadId, [quote]);
  }
  const visits = new Map<string, number>();
  for (const appointment of workspace.appointments) {
    const { leadId, startAt } = appointment;
    if (!leadId || !isOn(appointment) || startAt < now) continue;
    visits.set(leadId, Math.min(startAt, visits.get(leadId) ?? Infinity));
  }
  const names = new Map([...vertical.services, ...vertical.team].map(({ id, name }) => [id, name]));
  return { now, quotes, visits, names, dayStart };
}

/* ------------------------------------------------------------------ */
/* Reading a lead                                                      */
/* ------------------------------------------------------------------ */

const orNone = (values: string[]) => (values.length > 0 ? values : [NONE]);

const CHOICES: Record<ChoiceField, (lead: Lead, context: QueryContext) => string[]> = {
  stage: (lead) => [lead.stage],
  kind: (lead) => [lead.kind],
  source: (lead) => [lead.source],
  service: (lead) => orNone(lead.serviceId ? [lead.serviceId] : []),
  urgency: (lead) => [lead.urgency],
  assignee: (lead) => orNone(lead.assigneeId ? [lead.assigneeId] : []),
  city: (lead) => orNone(lead.city ? [lead.city] : []),
  tag: (lead) => orNone(lead.tags),
  quote: (lead, context) => orNone((context.quotes.get(lead.id) ?? []).map((quote) => quote.status)),
  sequence: (lead) => orNone(lead.sequence ? [lead.sequence.status, lead.sequence.sequenceId] : []),
  consent: (lead) => [lead.textConsent],
  language: (lead) => [lead.language],
  lostReason: (lead) => orNone(lead.lostReason ? [lead.lostReason] : []),
};

const FLAGS: Record<FlagField, (lead: Lead, context: QueryContext) => boolean> = {
  needsPerson: (lead) => Boolean(lead.needsHuman),
  answered: (lead) => lead.firstResponseMs !== null,
  afterHours: (lead) => lead.afterHours,
  unread: (lead) => lead.unread > 0,
  hasVisit: (lead, context) => context.visits.has(lead.id),
  hasEmail: (lead) => lead.email !== "",
  duplicate: (lead) => Boolean(lead.duplicateOf),
};

const NUMBERS: Record<NumberField, (lead: Lead) => number | null> = {
  value: (lead) => lead.value,
  score: (lead) => lead.score,
  response: (lead) => (lead.firstResponseMs === null ? null : lead.firstResponseMs / 1000),
};

const DATES: Record<DateField, (lead: Lead, context: QueryContext) => number | null> = {
  created: (lead) => lead.createdAt,
  activity: (lead) => lead.lastActivityAt,
  visit: (lead, context) => context.visits.get(lead.id) ?? null,
};

/** What one lead holds for a field with choices. Used to count options too. */
export const choicesOf = (field: ChoiceField, lead: Lead, context: QueryContext): string[] =>
  CHOICES[field](lead, context);

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

/** Lower case without accents, so "nunez" finds "Núñez". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const digits = (text: string) => text.replace(/\D/g, "");

function boundStart(bound: DayBound, context: QueryContext, extraDays = 0): number {
  if ("offset" in bound) return context.dayStart(context.now, bound.offset + extraDays);
  const [year, month, day] = bound.date.split("-").map(Number);
  // Noon keeps the calendar day the same in every zone the business could be in.
  return context.dayStart(new Date(year, month - 1, day, 12).getTime(), extraDays);
}

function matchesClause(lead: Lead, clause: Clause, context: QueryContext): boolean {
  if (isChoice(clause)) {
    const held = CHOICES[clause.field](lead, context);
    const hit = clause.values.some((value) => held.includes(value));
    return clause.op === "is" ? hit : !hit;
  }
  if (isFlag(clause)) return FLAGS[clause.field](lead, context) === clause.value;
  if (isDate(clause)) {
    const at = DATES[clause.field](lead, context);
    if (at === null) return false;
    if (clause.from && at < boundStart(clause.from, context)) return false;
    return !clause.to || at < boundStart(clause.to, context, 1);
  }
  const amount = NUMBERS[clause.field](lead);
  if (amount === null) return false;
  return (clause.min === null || amount >= clause.min) && (clause.max === null || amount <= clause.max);
}

function matchesSearch(lead: Lead, search: string, context: QueryContext): boolean {
  const words = fold(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(
    [
      lead.name,
      lead.company,
      lead.need,
      lead.city,
      lead.address,
      lead.email,
      context.names.get(lead.serviceId),
      context.names.get(lead.assigneeId),
      ...lead.tags,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const phone = digits(lead.phone);
  return words.every((word) => {
    const number = digits(word);
    return text.includes(word) || (number.length >= 3 && phone.includes(number));
  });
}

/** True when a lead belongs in the list this query describes. */
export function matchesQuery(lead: Lead, query: LeadQuery, context: QueryContext): boolean {
  if (!matchesSearch(lead, query.search, context)) return false;
  if (query.clauses.length === 0) return true;
  const hit = (clause: Clause) => matchesClause(lead, clause, context);
  return query.match === "any" ? query.clauses.some(hit) : query.clauses.every(hit);
}

/* ------------------------------------------------------------------ */
/* Sorting                                                             */
/* ------------------------------------------------------------------ */

const STAGE_ORDER = new Map<string, number>(STAGE_KEYS.map((stage, i) => [stage, i]));

const SORT_VALUE: Record<SortKey, (lead: Lead, context: QueryContext) => number | string | null> = {
  activity: (lead) => lead.lastActivityAt,
  created: (lead) => lead.createdAt,
  value: (lead) => lead.value,
  name: (lead) => fold(lead.name),
  stage: (lead) => STAGE_ORDER.get(lead.stage) ?? null,
  response: (lead) => lead.firstResponseMs,
  score: (lead) => lead.score,
  visit: (lead, context) => context.visits.get(lead.id) ?? null,
};

/** Leads without a value go last in either direction; ties go to the newest. */
export function sortLeads(leads: readonly Lead[], sort: Sort, context: QueryContext): Lead[] {
  const read = SORT_VALUE[sort.key];
  const sign = sort.direction === "asc" ? 1 : -1;
  return leads
    .map((lead) => ({ lead, value: read(lead, context) }))
    .sort((a, b) => {
      if (a.value !== b.value) {
        if (a.value === null) return 1;
        if (b.value === null) return -1;
        return (a.value < b.value ? -1 : 1) * sign;
      }
      return b.lead.createdAt - a.lead.createdAt || (a.lead.id < b.lead.id ? -1 : 1);
    })
    .map(({ lead }) => lead);
}

export function runLeadQuery(leads: readonly Lead[], query: LeadQuery, context: QueryContext): Lead[] {
  return sortLeads(leads.filter((lead) => matchesQuery(lead, query, context)), query.sort, context);
}
