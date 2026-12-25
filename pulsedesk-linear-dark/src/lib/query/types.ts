/**
 * One filter language for the whole product. The lists, saved views, links, CSV
 * exports and `GET /api/v1/leads` all read the same query, so the same query
 * returns the same people everywhere.
 */

/** Pick from a set of values. */
export const CHOICE_FIELDS = [
  "stage",
  "kind",
  "source",
  "service",
  "urgency",
  "assignee",
  "city",
  "tag",
  "quote",
  "sequence",
  "consent",
  "language",
  "lostReason",
] as const;
export type ChoiceField = (typeof CHOICE_FIELDS)[number];

/** Yes or no. */
export const FLAG_FIELDS = [
  "needsPerson",
  "answered",
  "afterHours",
  "unread",
  "hasVisit",
  "hasEmail",
  "duplicate",
] as const;
export type FlagField = (typeof FLAG_FIELDS)[number];

/** `response` is in seconds; `value` in whole dollars. */
export const NUMBER_FIELDS = ["value", "score", "response"] as const;
export type NumberField = (typeof NUMBER_FIELDS)[number];

/** Whole local days. `visit` is the next appointment, so it can lie ahead. */
export const DATE_FIELDS = ["created", "activity", "visit"] as const;
export type DateField = (typeof DATE_FIELDS)[number];

export type QueryField = ChoiceField | FlagField | NumberField | DateField;
export const QUERY_FIELDS: readonly QueryField[] = [
  ...CHOICE_FIELDS,
  ...FLAG_FIELDS,
  ...NUMBER_FIELDS,
  ...DATE_FIELDS,
];

/** Stands for "has no value": no quote, no tag, nobody assigned. */
export const NONE = "none";

export interface ChoiceClause {
  field: ChoiceField;
  op: "is" | "not";
  values: string[];
}

export interface FlagClause {
  field: FlagField;
  value: boolean;
}

/** Both ends are included. At least one is set. */
export interface NumberClause {
  field: NumberField;
  min: number | null;
  max: number | null;
}

/** A day, either fixed or counted from today (-7 is a week ago, 1 is tomorrow). */
export type DayBound = { date: string } | { offset: number };

/** Both days are included. At least one is set. */
export interface DateClause {
  field: DateField;
  from: DayBound | null;
  to: DayBound | null;
}

export type Clause = ChoiceClause | FlagClause | NumberClause | DateClause;

export const SORT_KEYS = [
  "activity",
  "created",
  "value",
  "name",
  "stage",
  "response",
  "score",
  "visit",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface Sort {
  key: SortKey;
  direction: "asc" | "desc";
}

export interface LeadQuery {
  search: string;
  /** At most one clause per field, in the order they were added. */
  clauses: Clause[];
  match: "all" | "any";
  sort: Sort;
}

export const EMPTY_QUERY: LeadQuery = {
  search: "",
  clauses: [],
  match: "all",
  sort: { key: "activity", direction: "desc" },
};

const within = <T extends string>(set: readonly T[], field: string): field is T =>
  (set as readonly string[]).includes(field);

export const isChoiceField = (field: string): field is ChoiceField => within(CHOICE_FIELDS, field);
export const isFlagField = (field: string): field is FlagField => within(FLAG_FIELDS, field);
export const isNumberField = (field: string): field is NumberField => within(NUMBER_FIELDS, field);
export const isDateField = (field: string): field is DateField => within(DATE_FIELDS, field);

export const isChoice = (clause: Clause): clause is ChoiceClause => isChoiceField(clause.field);
export const isFlag = (clause: Clause): clause is FlagClause => isFlagField(clause.field);
export const isNumber = (clause: Clause): clause is NumberClause => isNumberField(clause.field);
export const isDate = (clause: Clause): clause is DateClause => isDateField(clause.field);

/** Adds a clause, or replaces the one already on that field in place. */
export function withClause(query: LeadQuery, clause: Clause): LeadQuery {
  const exists = query.clauses.some((current) => current.field === clause.field);
  return {
    ...query,
    clauses: exists
      ? query.clauses.map((current) => (current.field === clause.field ? clause : current))
      : [...query.clauses, clause],
  };
}

export function withoutClause(query: LeadQuery, field: QueryField): LeadQuery {
  return { ...query, clauses: query.clauses.filter((clause) => clause.field !== field) };
}

/** True when nothing narrows the list. Sorting alone does not count. */
export function isUnfiltered(query: LeadQuery): boolean {
  return query.search.trim() === "" && query.clauses.length === 0;
}
