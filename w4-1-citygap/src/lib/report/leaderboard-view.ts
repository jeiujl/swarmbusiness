import { USES } from "../catalog";
import * as format from "../format";
import type { LeaderboardRow, UseId, Viability } from "../types";

/** Ranking, filtering, sorting and summing up of the citywide run, free of any screen. */

/** `best` lists each storefront once with its best business type. `pairs` lists every combination. */
export type LeaderboardScope = "best" | "pairs";

/** A row with its citywide place within the scope. Filters and sorting never change the place. */
export type RankedRow = LeaderboardRow & { place: number };

export interface LeaderboardFilters {
  query: string;
  use: UseId | "any";
  /** "any", "district:<name>" or "area:<neighborhood id>". */
  place: string;
  /** `workable` means workable or better. */
  fit: "any" | "workable" | "strong";
  minSqft: number | null;
  maxSqft: number | null;
  maxRentPsf: number | null;
  maxPaybackMonths: number | null;
  minDaysVacant: number | null;
  shortlistOnly: boolean;
}

export const NO_FILTERS: LeaderboardFilters = {
  query: "",
  use: "any",
  place: "any",
  fit: "any",
  minSqft: null,
  maxSqft: null,
  maxRentPsf: null,
  maxPaybackMonths: null,
  minDaysVacant: null,
  shortlistOnly: false,
};

export const FILTER_IDS = [
  "query",
  "use",
  "place",
  "fit",
  "size",
  "rent",
  "payback",
  "daysVacant",
  "shortlist",
] as const;
export type FilterId = (typeof FILTER_IDS)[number];

export const FILTER_NAMES: Record<FilterId, string> = {
  query: "Search",
  use: "Business type",
  place: "Neighborhood",
  fit: "Fit",
  size: "Size",
  rent: "Asking rent",
  payback: "Payback",
  daysVacant: "Days vacant",
  shortlist: "Shortlist",
};

/** What each filter holds when it is off. */
const CLEARED: Record<FilterId, Partial<LeaderboardFilters>> = {
  query: { query: NO_FILTERS.query },
  use: { use: NO_FILTERS.use },
  place: { place: NO_FILTERS.place },
  fit: { fit: NO_FILTERS.fit },
  size: { minSqft: null, maxSqft: null },
  rent: { maxRentPsf: null },
  payback: { maxPaybackMonths: null },
  daysVacant: { minDaysVacant: null },
  shortlist: { shortlistOnly: false },
};

export function clearFilter(filters: LeaderboardFilters, id: FilterId): LeaderboardFilters {
  return { ...filters, ...CLEARED[id] };
}

export function activeFilters(filters: LeaderboardFilters): FilterId[] {
  return FILTER_IDS.filter((id) =>
    Object.entries(CLEARED[id]).some(([key, off]) => {
      const value = filters[key as keyof LeaderboardFilters];
      return typeof value === "string" ? value.trim() !== off : value !== off;
    }),
  );
}

/** Numbers every storefront once, or every pair, from the strongest down. */
export function rankRows(rows: LeaderboardRow[], scope: LeaderboardScope): RankedRow[] {
  if (scope === "pairs") return rows.map((row) => ({ ...row, place: row.rank }));
  const best = new Map<string, LeaderboardRow>();
  for (const row of rows) {
    /* Rows arrive best first. A storefront with no recommended type keeps the one that comes closest. */
    if (row.isBestFit || !best.has(row.vacancyId)) best.set(row.vacancyId, row);
  }
  return [...best.values()]
    .sort((a, b) => a.rank - b.rank)
    .map((row, i) => ({ ...row, place: i + 1 }));
}

/** So "Dundas Street West" finds "Dundas St W". */
const SHORT_FORMS: Record<string, string> = {
  street: "st",
  avenue: "ave",
  road: "rd",
  boulevard: "blvd",
  drive: "dr",
  crescent: "cres",
  court: "ct",
  west: "w",
  east: "e",
  north: "n",
  south: "s",
};

function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => SHORT_FORMS[word] ?? word);
}

function matchesQuery(row: LeaderboardRow, wanted: string[]): boolean {
  if (wanted.length === 0) return true;
  const known = words(
    `${row.address} ${row.neighborhoodName} ${row.district} ${USES[row.use].label}`,
  );
  return wanted.every((want) => known.some((word) => word.startsWith(want)));
}

function matchesPlace(row: LeaderboardRow, place: string): boolean {
  if (place === "any") return true;
  return place === `district:${row.district}` || place === `area:${row.neighborhoodId}`;
}

const FIT_ALLOWS: Record<LeaderboardFilters["fit"], Viability[]> = {
  any: ["strong", "workable", "weak", "blocked"],
  workable: ["strong", "workable"],
  strong: ["strong"],
};

const atMost = (value: number | null, limit: number | null) =>
  limit === null || (value !== null && value <= limit);
const atLeast = (value: number, limit: number | null) => limit === null || value >= limit;

export function filterRows(
  rows: RankedRow[],
  filters: LeaderboardFilters,
  shortlist: ReadonlySet<string>,
): RankedRow[] {
  const wanted = words(filters.query);
  return rows.filter(
    (row) =>
      (filters.use === "any" || row.use === filters.use) &&
      FIT_ALLOWS[filters.fit].includes(row.viability) &&
      matchesPlace(row, filters.place) &&
      atLeast(row.sqft, filters.minSqft) &&
      atMost(row.sqft, filters.maxSqft) &&
      atMost(row.askingRentPsf, filters.maxRentPsf) &&
      atMost(row.paybackMonths, filters.maxPaybackMonths) &&
      atLeast(row.daysVacant, filters.minDaysVacant) &&
      (!filters.shortlistOnly || shortlist.has(row.vacancyId)) &&
      matchesQuery(row, wanted),
  );
}

export const SORT_KEYS = [
  "place",
  "storefront",
  "neighborhood",
  "use",
  "opportunity",
  "sales",
  "unmet",
  "payback",
  "rentShare",
  "rentUplift",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface LeaderboardSort {
  key: SortKey;
  descending: boolean;
}

export const DEFAULT_SORT: LeaderboardSort = { key: "place", descending: false };

/** The direction that puts the most useful rows first, used the first time a column is sorted. */
export const DESCENDING_FIRST: Record<SortKey, boolean> = {
  place: false,
  storefront: false,
  neighborhood: false,
  use: false,
  opportunity: true,
  sales: true,
  unmet: true,
  payback: false,
  rentShare: false,
  rentUplift: true,
};

const collator = new Intl.Collator("en-CA", { numeric: true });

/** Street first, then number, so one street's storefronts stay together. */
function streetFirst(address: string): string {
  const match = /^(\d\S*)\s+(.+)$/.exec(address);
  return match ? `${match[2]} ${match[1]}` : address;
}

const SORT_VALUE: Record<SortKey, (row: RankedRow) => string | number | null> = {
  place: (row) => row.place,
  storefront: (row) => streetFirst(row.address),
  neighborhood: (row) => row.neighborhoodName,
  use: (row) => USES[row.use].label,
  opportunity: (row) => row.opportunity,
  sales: (row) => row.revenueBase,
  unmet: (row) => row.unmetCaptured,
  payback: (row) => row.paybackMonths,
  rentShare: (row) => row.rentRatio,
  rentUplift: (row) => row.rentUplift,
};

/** Rows without a value, such as a payback that is never reached, stay last in both directions. */
export function sortRows(rows: RankedRow[], { key, descending }: LeaderboardSort): RankedRow[] {
  const read = SORT_VALUE[key];
  const keyed = rows.map((row) => {
    const value = read(row);
    return { row, value: typeof value === "number" && !Number.isFinite(value) ? null : value };
  });
  const direction = descending ? -1 : 1;
  return keyed
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value !== b.value) return a.value === null ? 1 : -1;
      } else {
        const order =
          typeof a.value === "string" || typeof b.value === "string"
            ? collator.compare(String(a.value), String(b.value))
            : a.value - b.value;
        if (order !== 0) return order * direction;
      }
      return a.row.place - b.row.place;
    })
    .map(({ row }) => row);
}

export interface Loosening {
  filter: FilterId;
  /** Rows that would show with this one filter off. */
  count: number;
}

/** For an empty result: which single filter to switch off, the most helpful first. */
export function waysToLoosen(
  rows: RankedRow[],
  filters: LeaderboardFilters,
  shortlist: ReadonlySet<string>,
): Loosening[] {
  return activeFilters(filters)
    .map((filter) => ({
      filter,
      count: filterRows(rows, clearFilter(filters, filter), shortlist).length,
    }))
    .filter((option) => option.count > 0)
    .sort((a, b) => b.count - a.count);
}

export interface LeaderboardSummary {
  storefronts: number;
  strong: number;
  workable: number;
  /** Wins most often among the strong storefronts, or among the workable ones if none is strong. */
  leader: { use: UseId; count: number } | null;
  /** Unmet spending the strong storefronts would win, each with its best type in the selection. */
  unmetWon: number;
  text: string;
  /** Says what the total leaves out. null when no total is given. */
  caveat: string | null;
}

/** What is true of the storefronts on screen. A storefront listed several times counts once. */
export function summarizeRows(rows: RankedRow[]): LeaderboardSummary {
  const all = bestRowOfEach(rows);
  const strong = all.filter((row) => row.viability === "strong");
  const workable = all.filter((row) => row.viability === "workable");
  const leader = leadingType(strong.length > 0 ? strong : workable);
  const unmetWon = strong.reduce((total, row) => total + row.unmetCaptured, 0);
  return {
    storefronts: all.length,
    strong: strong.length,
    workable: workable.length,
    leader,
    unmetWon,
    text: describe(all, strong, workable, leader, unmetWon),
    caveat:
      strong.length > 1
        ? "Neighboring storefronts share households, so part of this total is counted more than once."
        : null,
  };
}

const FIT_ORDER: Record<Viability, number> = { strong: 0, workable: 1, weak: 2, blocked: 3 };

function bestRowOfEach(rows: RankedRow[]): RankedRow[] {
  const best = new Map<string, RankedRow>();
  for (const row of rows) {
    const known = best.get(row.vacancyId);
    if (
      !known ||
      FIT_ORDER[row.viability] < FIT_ORDER[known.viability] ||
      (row.viability === known.viability && row.opportunity > known.opportunity)
    ) {
      best.set(row.vacancyId, row);
    }
  }
  return [...best.values()];
}

/**
 * null when two types win equally often, because then neither leads. A filter can hide the type
 * that wins a storefront, and what is left there does not count as a win.
 */
function leadingType(rows: RankedRow[]): LeaderboardSummary["leader"] {
  const wins = new Map<UseId, number>();
  for (const row of rows) if (row.isBestFit) wins.set(row.use, (wins.get(row.use) ?? 0) + 1);
  const [first, second] = [...wins].sort((a, b) => b[1] - a[1]);
  if (!first || first[1] === second?.[1]) return null;
  return { use: first[0], count: first[1] };
}

function describe(
  all: RankedRow[],
  strong: RankedRow[],
  workable: RankedRow[],
  leader: LeaderboardSummary["leader"],
  unmetWon: number,
): string {
  if (all.length === 0) return "No storefront matches these filters.";
  const won = `would win about ${format.money(unmetWon)} a year in unmet spending`;
  return all.every((row) => row.use === all[0].use)
    ? describeOneType(phraseOf(all[0]), all.length, strong.length, workable.length, won)
    : describeTypes(all.length, strong, workable, leader, won);
}

/** Every row has the same type, so the sentences are about that type and claim nothing about others. */
function describeOneType(
  type: string,
  total: number,
  strong: number,
  workable: number,
  won: string,
): string {
  const fit = `a strong fit for ${type}`;
  if (strong === 0) {
    const none = total === 1 ? `This storefront is not ${fit}.` : `${noneOf(total)} is ${fit}.`;
    return workable === 0 ? none : `${none} ${someAre(workable, total)} workable.`;
  }
  if (strong === 1) {
    const one = total === 1 ? "This storefront" : `One of ${format.integer(total)} storefronts`;
    return `${one} is ${fit}. It ${won}.`;
  }
  return `${someOf(strong, total)} are ${fit}. Together they ${won}.`;
}

function describeTypes(
  total: number,
  strong: RankedRow[],
  workable: RankedRow[],
  leader: LeaderboardSummary["leader"],
  won: string,
): string {
  const leading = leader && USES[leader.use].phrase;
  if (strong.length === 0) {
    const none = `${noneOf(total)} has a strong fit.`;
    if (workable.length === 0) return none;
    if (workable.length === 1) return `${none} One is workable as ${phraseOf(workable[0])}.`;
    const often = leading ? `, most often as ${leading}` : "";
    return `${none} ${someAre(workable.length, total)} workable${often}.`;
  }
  if (strong.length === 1) {
    return `One of ${format.integer(total)} storefronts has a strong fit. As ${phraseOf(strong[0])} it ${won}.`;
  }
  const lead = !leader
    ? ""
    : leader.count === strong.length
      ? ` The best type is ${leading} in every one.`
      : ` Among them, ${leading} wins most often, in ${format.integer(leader.count)}.`;
  return `${someOf(strong.length, total)} have a strong fit.${lead} Together they ${won}.`;
}

function phraseOf(row: RankedRow): string {
  return USES[row.use].phrase;
}

function noneOf(total: number): string {
  return total === 2 ? "Neither storefront" : `None of these ${format.integer(total)} storefronts`;
}

/** After a sentence that names the total: "It is", "One is", "3 are", "Both are" or "All are". */
function someAre(count: number, total: number): string {
  if (total === 1) return "It is";
  if (count === 1) return "One is";
  if (count < total) return `${format.integer(count)} are`;
  return total === 2 ? "Both are" : "All are";
}

function someOf(count: number, total: number): string {
  if (count < total) return `${format.integer(count)} of ${format.integer(total)} storefronts`;
  return total === 2 ? "Both storefronts" : `All ${format.integer(total)} storefronts`;
}
