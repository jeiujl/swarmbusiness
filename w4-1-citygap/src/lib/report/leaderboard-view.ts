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
  /** The type that leads most often among the strong storefronts, or the workable ones if none is strong. */
  leader: { use: UseId; count: number } | null;
  /** Unmet spending the strong storefronts would win, each with its best type in the selection. */
  unmetWon: number;
  text: string;
  /** Says what the total leaves out. null when no total is given. */
  caveat: string | null;
}

const FIT_ORDER: Record<Viability, number> = { strong: 0, workable: 1, weak: 2, blocked: 3 };

function strongestType(rows: RankedRow[]): LeaderboardSummary["leader"] {
  const counts = new Map<UseId, number>();
  for (const row of rows) counts.set(row.use, (counts.get(row.use) ?? 0) + 1);
  let leader: LeaderboardSummary["leader"] = null;
  for (const [use, count] of counts) if (!leader || count > leader.count) leader = { use, count };
  return leader;
}

/** What is true of the storefronts on screen. A storefront listed several times counts once. */
export function summarizeRows(rows: RankedRow[]): LeaderboardSummary {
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
  const all = [...best.values()];
  const strong = all.filter((row) => row.viability === "strong");
  const workable = all.filter((row) => row.viability === "workable");
  const leader = strongestType(strong.length > 0 ? strong : workable);
  const unmetWon = strong.reduce((total, row) => total + row.unmetCaptured, 0);
  return {
    storefronts: all.length,
    strong: strong.length,
    workable: workable.length,
    leader,
    unmetWon,
    ...describe(all.length, strong.length, workable.length, leader, unmetWon),
  };
}

function describe(
  storefronts: number,
  strong: number,
  workable: number,
  leader: LeaderboardSummary["leader"],
  unmetWon: number,
): Pick<LeaderboardSummary, "text" | "caveat"> {
  if (storefronts === 0) return { text: "No storefront matches these filters.", caveat: null };
  const leading = leader ? USES[leader.use].phrase : "";

  if (strong === 0) {
    const none =
      storefronts === 1
        ? "This storefront has no strong fit."
        : `None of these ${format.integer(storefronts)} storefronts has a strong fit.`;
    if (workable === 0) return { text: none, caveat: null };
    return {
      text: `${none} ${
        workable === 1
          ? `${storefronts === 1 ? "It is" : "One is"} workable as ${leading}.`
          : `${format.integer(workable)} are workable, most often as ${leading}.`
      }`,
      caveat: null,
    };
  }

  if (strong === 1) {
    const which =
      storefronts === 1
        ? "This storefront has"
        : `One of ${format.integer(storefronts)} storefronts has`;
    return {
      text: `${which} a strong fit. As ${leading} it would win about ${format.money(unmetWon)} a year in unmet spending.`,
      caveat: null,
    };
  }

  const share =
    strong === storefronts
      ? `All ${format.integer(storefronts)} storefronts have a strong fit.`
      : `${format.integer(strong)} of ${format.integer(storefronts)} storefronts have a strong fit.`;
  const lead =
    leader && leader.count === strong
      ? `The best type is ${leading} in every one.`
      : `The best type is most often ${leading}, in ${format.integer(leader?.count ?? 0)}.`;
  return {
    text: `${share} ${lead} Together the strong ones would win about ${format.money(unmetWon)} a year in unmet spending.`,
    caveat:
      "Storefronts close to each other draw on the same households, so part of this total is counted more than once.",
  };
}
