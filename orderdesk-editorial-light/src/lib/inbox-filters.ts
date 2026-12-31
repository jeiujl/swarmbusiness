import { byNextToDo, daysLeft, isMine, urgency, type InboxRow, type Standing } from "@/lib/inbox";
import type { OpenOrder, SavedView } from "@/lib/store";
import type { Channel, Person, Readiness, SourceDoc } from "@/lib/types";

/**
 * Filtering, counting and sorting the inbox. Pure: the screen keeps the filters
 * in its address and passes them in.
 */

/** Every filter as it stands in the address bar. An empty string does not narrow anything. */
export const INBOX_DEFAULTS = {
  q: "",
  state: "todo",
  /** Empty means what this person sees first: a rep their own, a manager everyone's. */
  owner: "",
  need: "",
  rush: "",
  needs: "",
  channel: "",
  value: "",
  sort: "next",
};
export type InboxFilters = typeof INBOX_DEFAULTS;
export type FilterKey = Exclude<keyof InboxFilters, "q" | "sort">;

export interface FilterContext {
  me: Person;
  now: Date;
}

const STATES: Record<string, Standing> = {
  todo: "todo",
  waiting: "waiting",
  approved: "approved",
  aside: "aside",
};

/** One test per filter: does this row pass with this value? Something not read yet cannot. */
const TESTS: Record<FilterKey, (row: InboxRow, value: string, ctx: FilterContext) => boolean> = {
  state: (row, value) => !(value in STATES) || row.standing === STATES[value],
  owner: (row, value, { me }) =>
    value === "all" ? true : value ? row.owner === value : isMine(row, me),
  need: ({ open }, value, { now }) => {
    if (!open) return false;
    const days = daysLeft(open, now);
    if (value === "now") return urgency(open, now) === 0;
    if (value === "none") return days === null;
    return days !== null && days <= Number(value);
  },
  rush: ({ open }) => open?.result.header.rush != null,
  needs: ({ open, standing }, value) =>
    standing === "todo" && open?.readiness.kind === (value as Readiness["kind"]),
  channel: ({ doc }, value) => doc.channel === (value as Channel),
  value: ({ open }, value) => open !== null && open.order.totals.total >= Number(value),
};

/** Upper case, letters and digits only, so "QO-120" finds "QO120". */
const bare = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

interface Words {
  text: string;
  /** Part numbers in it: as matched, and as the other maker prints them. */
  parts: string[];
}

const words = new WeakMap<OpenOrder | SourceDoc, Words>();

/** Everything in a request someone might look for. */
function wordsIn({ doc, open }: InboxRow): Words {
  const known = words.get(open ?? doc);
  if (known) return known;
  const lines = open?.order.lines ?? [];
  const found: Words = {
    text: [
      doc.id,
      doc.title,
      doc.from?.name,
      doc.from?.email,
      doc.attachment?.filename,
      doc.text,
      open?.order.customer?.name,
      open?.work.quoteId,
      ...lines.map((line) => line.sku?.description),
    ]
      .filter(Boolean)
      .join("\n")
      .toLowerCase(),
    parts: [
      ...lines.flatMap(({ sku }) => (sku ? [bare(sku.mpn), bare(sku.id)] : [])),
      ...(open?.result.lines ?? []).flatMap(({ crossedFrom }) => (crossedFrom ? [bare(crossedFrom.mpn)] : [])),
    ],
  };
  words.set(open ?? doc, found);
  return found;
}

export function matchesSearch(row: InboxRow, query: string): boolean {
  const looked = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (looked.length === 0) return true;
  const { text, parts } = wordsIn(row);
  const hasPart = (number: string) => number.length >= 3 && parts.some((part) => part.includes(number));
  return hasPart(bare(query)) || looked.every((word) => text.includes(word) || hasPart(bare(word)));
}

const KEYS = Object.keys(TESTS) as FilterKey[];

const applies = (key: FilterKey, value: string) => key === "owner" || value !== "";

const passes = (row: InboxRow, filters: InboxFilters, ctx: FilterContext, except?: FilterKey) =>
  KEYS.every(
    (key) => key === except || !applies(key, filters[key]) || TESTS[key](row, filters[key], ctx),
  ) && matchesSearch(row, filters.q);

const total = ({ open }: InboxRow) => open?.order.totals.total ?? -1;

/** What each sortable column compares, smallest first. */
const COLUMNS: Record<string, (now: Date) => (a: InboxRow, b: InboxRow) => number> = {
  received: () => (a, b) => a.doc.receivedAt.localeCompare(b.doc.receivedAt),
  value: () => (a, b) => total(a) - total(b),
  lines: () => (a, b) => (a.open?.order.lines.length ?? 0) - (b.open?.order.lines.length ?? 0),
  account: () => (a, b) => accountName(a).localeCompare(accountName(b)),
  need: (now) => (a, b) => due(a, now) - due(b, now),
};

const due = ({ open }: InboxRow, now: Date) => (open ? (daysLeft(open, now) ?? 9999) : 9999);

/** Who it is from: the account, or the name on the message when there is none. */
export const accountName = ({ doc, open }: Pick<InboxRow, "doc" | "open">): string =>
  open?.order.customer?.name ?? doc.from?.name ?? "Unknown sender";

/** "value" sorts smallest first, "-value" largest first, "next" is the usual order. */
export function sorter(sort: string, now: Date): (a: InboxRow, b: InboxRow) => number {
  const usual = byNextToDo(now);
  const column = COLUMNS[sort.replace(/^-/, "")]?.(now);
  if (!column) return usual;
  const sign = sort.startsWith("-") ? -1 : 1;
  return (a, b) => sign * column(a, b) || usual(a, b);
}

/** The rows to show, in the order to show them. */
export const visibleRows = (rows: InboxRow[], filters: InboxFilters, ctx: FilterContext): InboxRow[] =>
  rows.filter((row) => passes(row, filters, ctx)).sort(sorter(filters.sort, ctx.now));

/** How many rows each value of one filter would show, with all the other filters as they are. */
export function countBy(
  rows: InboxRow[],
  filters: InboxFilters,
  key: FilterKey,
  values: string[],
  ctx: FilterContext,
): Record<string, number> {
  const others = rows.filter((row) => passes(row, filters, ctx, key));
  return Object.fromEntries(
    values.map((value) => [
      value,
      others.filter((row) => !applies(key, value) || TESTS[key](row, value, ctx)).length,
    ]),
  );
}

/** Something narrows the list beyond the tab it is on. */
export const isNarrowed = (filters: InboxFilters): boolean =>
  filters.q !== "" || KEYS.some((key) => key !== "state" && filters[key] !== "");

/** What a tab shows when nothing else is set. */
export const cleared = (filters: InboxFilters): InboxFilters => ({
  ...INBOX_DEFAULTS,
  state: filters.state,
  sort: filters.sort,
});

/* ------------------------------------------------------------------ */
/* Saved views                                                         */
/* ------------------------------------------------------------------ */

/** Ones everybody has. Their ids never clash with saved ones, which are numbered by time. */
export const BUILT_IN_VIEWS: SavedView[] = [
  { id: "rush-today", name: "Rush today", query: "need=now&rush=yes" },
  { id: "ready", name: "Ready to approve", query: "needs=ready" },
  { id: "over-1000", name: "Over $1,000", query: "value=1000" },
];

/** Filters as a view keeps them. Leaves out what is not set, always in the same order. */
export function asQuery(filters: InboxFilters): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(INBOX_DEFAULTS) as (keyof InboxFilters)[]) {
    if (filters[key] !== INBOX_DEFAULTS[key]) params.set(key, filters[key]);
  }
  return params.toString();
}

/** The filters a view stands for. Anything it does not know is ignored. */
export function fromQuery(query: string): InboxFilters {
  const params = new URLSearchParams(query);
  return Object.fromEntries(
    Object.entries(INBOX_DEFAULTS).map(([key, fallback]) => [key, params.get(key) ?? fallback]),
  ) as InboxFilters;
}

/* ------------------------------------------------------------------ */
/* What is there to do?                                                */
/* ------------------------------------------------------------------ */

export interface Workload {
  todo: number;
  /** Needed today or overdue, or a rush without a date. */
  now: number;
  /** Requests by what they need from a person. */
  ready: number;
  partial: number;
  fixes: number;
  look: number;
  empty: number;
  waiting: number;
}

/** Counts what waits for this person. Every to-do row has to have been read. */
export function workload(rows: InboxRow[], { me, now }: FilterContext): Workload {
  const mine = rows.filter((row) => isMine(row, me));
  const todo = mine.filter((row) => row.standing === "todo");
  const kind = (wanted: Readiness["kind"]) =>
    todo.filter((row) => row.open?.readiness.kind === wanted).length;
  return {
    todo: todo.length,
    now: todo.filter((row) => row.open && urgency(row.open, now) === 0).length,
    ready: kind("ready"),
    partial: kind("partial"),
    fixes: kind("fixes"),
    look: kind("look"),
    empty: kind("empty"),
    waiting: mine.filter((row) => row.standing === "waiting").length,
  };
}
