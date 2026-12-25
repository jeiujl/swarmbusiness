import { CONTACT_KINDS, STAGE_KEYS } from "@/lib/types";
import {
  type Clause,
  type ChoiceField,
  type DateField,
  type DayBound,
  EMPTY_QUERY,
  isChoice,
  isChoiceField,
  isDate,
  isDateField,
  isFlag,
  isFlagField,
  isNumberField,
  type LeadQuery,
  NONE,
  type NumberField,
  QUERY_FIELDS,
  type QueryField,
  SORT_KEYS,
  type SortKey,
} from "./types";

/*
 * A query as URL parameters, readable enough to type by hand and to document for
 * the API:
 *
 *   ?q=leak                    search
 *   ?stage=new,qualified       any of these
 *   ?source=!referral          none of these
 *   ?needsPerson=yes
 *   ?value=5000..              at least; ..5000 at most; 1000..5000 between
 *   ?created=7d..              since 7 days ago; ..5d until 5 days ago; 0d..0d today
 *   ?visit=0d..%2B7d           in the coming week
 *   ?created=2026-12-01..2026-12-24
 *   ?match=any  ?sort=-value
 */

const QUOTE_VALUES = [NONE, "draft", "sent", "viewed", "accepted", "declined", "expired"];

/** Fields whose values are fixed. The others hold ids and words from the data. */
const ALLOWED: Partial<Record<ChoiceField, readonly string[]>> = {
  stage: STAGE_KEYS,
  kind: CONTACT_KINDS,
  source: ["missed_call", "web_form", "google_ads", "facebook", "referral", "chat"],
  urgency: ["now", "this_week", "flexible"],
  quote: QUOTE_VALUES,
  consent: ["called_us", "form_checkbox", "texted_us", "verbal", "opted_out"],
  language: ["en", "es"],
};

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

function writeBound(bound: DayBound | null): string {
  if (!bound) return "";
  if ("date" in bound) return bound.date;
  return bound.offset > 0 ? `+${bound.offset}d` : `${Math.abs(bound.offset)}d`;
}

function writeClause(clause: Clause): string {
  // Commas separate values, so a comma inside one has to be escaped first.
  if (isChoice(clause)) {
    const values = clause.values.map((value) => value.replace(/%/g, "%25").replace(/,/g, "%2C"));
    return (clause.op === "not" ? "!" : "") + values.join(",");
  }
  if (isFlag(clause)) return clause.value ? "yes" : "no";
  if (isDate(clause)) return `${writeBound(clause.from)}..${writeBound(clause.to)}`;
  return `${clause.min ?? ""}..${clause.max ?? ""}`;
}

/** Only what differs from the default is written, so an unfiltered list has a clean URL. */
export function encodeQuery(query: LeadQuery): URLSearchParams {
  const params = new URLSearchParams();
  const search = query.search.trim();
  if (search) params.set("q", search);
  for (const clause of query.clauses) params.set(clause.field, writeClause(clause));
  if (query.match === "any" && query.clauses.length > 1) params.set("match", "any");
  const { key, direction } = query.sort;
  if (key !== EMPTY_QUERY.sort.key || direction !== EMPTY_QUERY.sort.direction) {
    params.set("sort", (direction === "desc" ? "-" : "") + key);
  }
  return params;
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

export interface DecodedQuery {
  query: LeadQuery;
  /** One sentence per parameter that could not be used. The app ignores them; the API answers 400. */
  problems: string[];
}

const RANGE = /^(.*?)\.\.(.*)$/;

/** A plus sign typed straight into an address bar arrives as a space. */
const restorePlus = (text: string) => text.replace(/(^|\.\.)\s(?=\d+d)/g, "$1+");

function splitRange(text: string): [string, string] | null {
  const match = RANGE.exec(text);
  return match && (match[1] || match[2]) ? [match[1].trim(), match[2].trim()] : null;
}

function readNumber(field: NumberField, text: string): Clause | string {
  const range = splitRange(text) ?? (text ? [text, text] : null);
  if (!range) return `${field} needs a number or a range such as 1000..5000`;
  const [min, max] = range.map((part) => (part === "" ? null : Number(part)));
  if ([min, max].some((part) => part !== null && !Number.isFinite(part))) {
    return `${field} needs a number or a range such as 1000..5000`;
  }
  if (min !== null && max !== null && min > max) return `${field} has its lowest number last`;
  return { field, min, max };
}

function readBound(text: string): DayBound | null | undefined {
  if (text === "") return null;
  const relative = /^([+-]?)(\d{1,4})d$/.exec(text);
  if (relative) {
    const days = Number(relative[2]);
    return { offset: relative[1] === "+" ? days : days === 0 ? 0 : -days };
  }
  const fixed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!fixed) return undefined;
  const [year, month, day] = fixed.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? { date: text } : undefined;
}

function readDate(field: DateField, text: string): Clause | string {
  const hint = `${field} needs days such as 7d.., 0d..0d or 2026-12-01..2026-12-24`;
  const range = splitRange(text) ?? (text ? [text, text] : null);
  if (!range) return hint;
  const [from, to] = range.map(readBound);
  if (from === undefined || to === undefined) return hint;
  return isBackwards(from, to) ? `${field} has its first day last` : { field, from, to };
}

/** Only two days of the same kind can be compared without knowing what today is. */
function isBackwards(from: DayBound | null, to: DayBound | null): boolean {
  if (!from || !to) return false;
  if ("offset" in from && "offset" in to) return from.offset > to.offset;
  return "date" in from && "date" in to && from.date > to.date;
}

function readChoice(field: ChoiceField, text: string): Clause | string {
  const op = text.startsWith("!") ? "not" : "is";
  const values = (op === "not" ? text.slice(1) : text)
    .split(",")
    .map((value) => value.trim().replace(/%2C/gi, ",").replace(/%25/g, "%"))
    .filter(Boolean);
  if (values.length === 0) return `${field} needs at least one value`;
  const allowed = ALLOWED[field];
  const unknown = allowed ? values.filter((value) => !allowed.includes(value)) : [];
  if (unknown.length > 0) return `${field} cannot be "${unknown[0]}"; use ${allowed?.join(", ")}`;
  return { field, op, values: [...new Set(values)] };
}

function readClause(field: QueryField, text: string): Clause | string {
  if (isChoiceField(field)) return readChoice(field, text);
  if (isNumberField(field)) return readNumber(field, text);
  if (isDateField(field)) return readDate(field, text);
  if (!isFlagField(field)) return `${field} is not a field`;
  if (text === "yes" || text === "true" || text === "1") return { field, value: true };
  if (text === "no" || text === "false" || text === "0") return { field, value: false };
  return `${field} has to be yes or no`;
}

/** Longest search anyone would type. Keeps a hostile link from doing much work. */
const MAX_SEARCH = 120;

export function decodeQuery(params: URLSearchParams): DecodedQuery {
  const problems: string[] = [];
  const clauses: Clause[] = [];
  const seen = new Set<string>();
  for (const [name, text] of params) {
    if (!(QUERY_FIELDS as readonly string[]).includes(name) || seen.has(name)) continue;
    seen.add(name);
    const clause = readClause(name as QueryField, restorePlus(text).trim());
    if (typeof clause === "string") problems.push(clause);
    else clauses.push(clause);
  }

  const sort = { ...EMPTY_QUERY.sort };
  const sortText = params.get("sort");
  if (sortText) {
    const key = sortText.replace(/^-/, "");
    if ((SORT_KEYS as readonly string[]).includes(key)) {
      sort.key = key as SortKey;
      sort.direction = sortText.startsWith("-") ? "desc" : "asc";
    } else {
      problems.push(`sort has to be one of ${SORT_KEYS.join(", ")}, with a minus for descending`);
    }
  }

  const match = params.get("match");
  if (match && match !== "any" && match !== "all") problems.push("match has to be all or any");

  return {
    query: {
      search: (params.get("q") ?? "").slice(0, MAX_SEARCH).trim(),
      clauses,
      match: match === "any" ? "any" : "all",
      sort,
    },
    problems,
  };
}
