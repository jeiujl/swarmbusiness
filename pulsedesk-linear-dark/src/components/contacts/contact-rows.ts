import { type LeadQuery, type QueryContext, runLeadQuery, type Sort, withClause, withoutClause } from "@/lib/query";
import { CONTACT_KINDS, type ContactKind, type Lead } from "@/lib/types";

/*
 * What the contact list shows and in which order. Searching and sorting are the
 * shared query's job, so a list, a link and an export agree about who is in them.
 */

export interface ContactRow {
  lead: Lead;
  /** Start of their next visit. */
  visitAt: number | null;
}

export type KindFilter = "all" | ContactKind;

export interface ContactList {
  rows: ContactRow[];
  /** How many of each kind the rest of the query finds, so an empty tab is never a surprise. */
  counts: Record<KindFilter, number>;
}

/** Which kind is picked. Anything a link can ask for beyond one kind counts as all. */
export function kindFilter(query: LeadQuery): KindFilter {
  const clause = query.clauses.find(({ field }) => field === "kind");
  if (!clause || !("values" in clause) || clause.op === "not" || clause.values.length !== 1) {
    return "all";
  }
  return CONTACT_KINDS.find((kind) => kind === clause.values[0]) ?? "all";
}

export function withKind(query: LeadQuery, kind: KindFilter): LeadQuery {
  return kind === "all"
    ? withoutClause(query, "kind")
    : withClause(query, { field: "kind", op: "is", values: [kind] });
}

export function listContacts(
  leads: readonly Lead[],
  query: LeadQuery,
  context: QueryContext,
): ContactList {
  const counts = { all: 0, lead: 0, customer: 0, other: 0 };
  for (const { kind } of runLeadQuery(leads, withoutClause(query, "kind"), context)) {
    counts.all++;
    counts[kind]++;
  }
  const found = runLeadQuery(leads, query, context);
  /* A vendor or an existing customer has no place on the board, so they follow it. */
  const ordered =
    query.sort.key === "stage"
      ? [...found.filter(isLead), ...found.filter((lead) => !isLead(lead))]
      : found;
  return {
    rows: ordered.map((lead) => ({ lead, visitAt: context.visits.get(lead.id) ?? null })),
    counts,
  };
}

const isLead = ({ kind }: Lead) => kind === "lead";

/** Columns that can be sorted, each starting with the end people look for first. */
const FIRST_LOOK = {
  name: "asc",
  stage: "asc",
  value: "desc",
  response: "desc",
  activity: "desc",
} as const satisfies Partial<Record<Sort["key"], Sort["direction"]>>;
export type ColumnKey = keyof typeof FIRST_LOOK;

/** Pressing a heading sorts by it; pressing it again turns the order around. */
export function nextSort(current: Sort, key: ColumnKey): Sort {
  if (current.key !== key) return { key, direction: FIRST_LOOK[key] };
  return { key, direction: current.direction === "asc" ? "desc" : "asc" };
}

/** The same orders as sentences, for a phone where there are no headings to press. */
export function sortChoices(valueLabel: string): { label: string; sort: Sort }[] {
  const words: Record<ColumnKey, string> = {
    activity: "Latest activity",
    name: "Name, A to Z",
    stage: "Stage, first to last",
    value: `${valueLabel}, highest first`,
    response: "First response, slowest first",
  };
  return (Object.keys(words) as ColumnKey[]).map((key) => ({
    label: words[key],
    sort: { key, direction: FIRST_LOOK[key] },
  }));
}

/** What stands under a name: where they are, or the company and where that is. */
export function whereabouts({ company, city }: Pick<Lead, "company" | "city">): string {
  return [company, city === "Unknown" ? "" : city].filter(Boolean).join(", ");
}
