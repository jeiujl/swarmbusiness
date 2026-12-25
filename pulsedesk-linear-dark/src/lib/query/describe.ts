import { latency, money, number, shortDate } from "@/lib/format";
import type { Lead, LeadSource, Sequence, VerticalConfig } from "@/lib/types";
import { choicesOf, type QueryContext } from "./run";
import {
  type ChoiceField,
  type Clause,
  type DateClause,
  type DayBound,
  isChoice,
  isDate,
  isFlag,
  type LeadQuery,
  NONE,
  type NumberClause,
  type QueryField,
} from "./types";

export const SOURCE_LABELS: Record<LeadSource, string> = {
  missed_call: "Missed call",
  web_form: "Web form",
  google_ads: "Google Ads",
  facebook: "Facebook",
  referral: "Referral",
  chat: "Web chat",
};

type Trade = Pick<VerticalConfig, "lexicon" | "stageLabels" | "services" | "team">;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The field's name in this trade's words: "Estimate", "Next walkthrough". */
export function fieldLabel(field: QueryField, { lexicon }: Trade): string {
  const labels: Record<QueryField, string> = {
    stage: "Stage",
    kind: "Type",
    source: "Source",
    service: "Service",
    urgency: "Urgency",
    assignee: "Assigned to",
    city: "City",
    tag: "Tag",
    quote: capital(lexicon.quote),
    sequence: "Follow-up",
    consent: "Texting",
    language: "Language",
    lostReason: "Lost because",
    needsPerson: "Needs a person",
    answered: "Answered",
    afterHours: "After hours",
    unread: "Unread",
    hasVisit: `${capital(lexicon.booking)} booked`,
    hasEmail: "Has an email",
    duplicate: "Possible duplicate",
    value: lexicon.valueLabel,
    score: "Lead score",
    response: "First response",
    created: "Arrived",
    activity: "Last activity",
    visit: `Next ${lexicon.booking}`,
  };
  return labels[field];
}

/** Fixed values and their words, in the order they are offered. */
function fixedLabels(field: ChoiceField, trade: Trade): Record<string, string> {
  const { lexicon, stageLabels, services, team } = trade;
  switch (field) {
    case "stage":
      return stageLabels;
    case "kind":
      return { lead: "Lead", customer: `Existing ${lexicon.customer}`, other: "Not a lead" };
    case "source":
      return SOURCE_LABELS;
    case "service":
      return byId(services, "Not known yet");
    case "assignee":
      return byId(team, "Nobody");
    case "urgency":
      return { now: "Urgent", this_week: "This week", flexible: "Flexible" };
    case "quote":
      return {
        [NONE]: `No ${lexicon.quote}`,
        draft: "Draft",
        sent: "Sent",
        viewed: "Viewed",
        accepted: "Accepted",
        declined: "Declined",
        expired: "Expired",
      };
    case "sequence":
      return {
        [NONE]: "None",
        active: "Running",
        paused: "Paused",
        replied: "Replied",
        finished: "Finished",
      };
    case "consent":
      return {
        called_us: "They called",
        texted_us: "They texted",
        form_checkbox: "Agreed on a form",
        verbal: "Agreed by phone",
        opted_out: "Opted out",
      };
    case "language":
      return { en: "English", es: "Spanish" };
    case "city":
    case "tag":
    case "lostReason":
      return { [NONE]: "None" };
  }
}

const byId = (items: readonly { id: string; name: string }[], none: string) => ({
  ...Object.fromEntries(items.map(({ id, name }) => [id, name])),
  [NONE]: none,
});

export function choiceLabel(
  field: ChoiceField,
  value: string,
  trade: Trade,
  sequences: readonly Sequence[] = [],
): string {
  const sequence = field === "sequence" && sequences.find(({ id }) => id === value);
  return sequence ? sequence.name : (fixedLabels(field, trade)[value] ?? value);
}

export interface FieldOption {
  value: string;
  label: string;
  /** How many of the given leads have it. */
  count: number;
}

/**
 * What someone can pick for a field. Fixed values keep their natural order, words
 * from the data follow with the most common first, and values nobody has are left
 * out unless they are already chosen.
 */
export function fieldOptions(
  field: ChoiceField,
  leads: readonly Lead[],
  context: QueryContext,
  trade: Trade,
  sequences: readonly Sequence[] = [],
  chosen: readonly string[] = [],
): FieldOption[] {
  const counts = new Map<string, number>(chosen.map((value) => [value, 0]));
  for (const lead of leads) {
    for (const value of new Set(choicesOf(field, lead, context))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  const fixed = Object.keys(fixedLabels(field, trade));
  const rank = (value: string) => (fixed.includes(value) ? fixed.indexOf(value) : fixed.length);
  return [...counts]
    .map(([value, count]) => ({ value, count, label: choiceLabel(field, value, trade, sequences) }))
    .sort((a, b) => rank(a.value) - rank(b.value) || b.count - a.count || a.label.localeCompare(b.label));
}

/* ------------------------------------------------------------------ */
/* Clauses in words                                                    */
/* ------------------------------------------------------------------ */

export interface ClauseWords {
  /** "Stage" */
  field: string;
  /** "is any of" */
  relation: string;
  /** ["New lead", "Qualified"] */
  values: string[];
}

function dayWords(bound: DayBound): string {
  if ("date" in bound) {
    const [year, month, day] = bound.date.split("-").map(Number);
    return shortDate(new Date(year, month - 1, day, 12).getTime());
  }
  const { offset } = bound;
  if (offset === 0) return "today";
  if (offset === -1) return "yesterday";
  if (offset === 1) return "tomorrow";
  return offset < 0 ? `${-offset} days ago` : `${offset} days from now`;
}

function dateWords({ from, to }: DateClause): Omit<ClauseWords, "field"> {
  if (from && to) {
    const [first, last] = [dayWords(from), dayWords(to)];
    return first === last
      ? { relation: "is", values: [first] }
      : { relation: "is between", values: [first, last] };
  }
  return from
    ? { relation: "is since", values: [dayWords(from)] }
    : { relation: "is until", values: to ? [dayWords(to)] : [] };
}

const NUMBER_WORDS: Record<NumberClause["field"], (amount: number) => string> = {
  value: money,
  score: number,
  response: (seconds) => latency(seconds * 1000),
};

function numberWords({ field, min, max }: NumberClause): Omit<ClauseWords, "field"> {
  const write = NUMBER_WORDS[field];
  if (min !== null && max !== null) {
    return min === max
      ? { relation: "is", values: [write(min)] }
      : { relation: "is between", values: [write(min), write(max)] };
  }
  return min !== null
    ? { relation: "is at least", values: [write(min)] }
    : { relation: "is at most", values: max !== null ? [write(max)] : [] };
}

export function clauseWords(
  clause: Clause,
  trade: Trade,
  sequences: readonly Sequence[] = [],
): ClauseWords {
  const field = fieldLabel(clause.field, trade);
  if (isChoice(clause)) {
    const many = clause.values.length > 1;
    const relation = clause.op === "is" ? (many ? "is any of" : "is") : many ? "is none of" : "is not";
    const values = clause.values.map((value) => choiceLabel(clause.field, value, trade, sequences));
    return { field, relation, values };
  }
  if (isFlag(clause)) return { field, relation: "is", values: [clause.value ? "yes" : "no"] };
  return { field, ...(isDate(clause) ? dateWords(clause) : numberWords(clause)) };
}

/** One line for a file header or an empty state: `Stage is Qualified, and matching "leak"`. */
export function queryWords(
  query: LeadQuery,
  trade: Trade,
  sequences: readonly Sequence[] = [],
): string {
  const parts = query.clauses.map((clause) => {
    const { field, relation, values } = clauseWords(clause, trade, sequences);
    return `${field} ${relation} ${values.join(relation.includes("between") ? " and " : " or ")}`;
  });
  const joined = parts.join(query.match === "any" ? ", or " : ", and ");
  const search = query.search.trim();
  if (!search) return joined || "Everyone";
  return joined ? `${joined}, matching "${search}"` : `Matching "${search}"`;
}
