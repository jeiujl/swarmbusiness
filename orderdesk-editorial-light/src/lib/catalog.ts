import { CATEGORIES, CATEGORY_BY_ID, TIER_LABEL, TIERS } from "@/data/categories";
import { BRANCH_BY_ID, BRANCHES } from "@/data/company";
import type { BookIndex } from "@/lib/book";
import type { Column } from "@/lib/csv";
import { checkPrice, roundCents } from "@/lib/pricing";
import { PRICE_FILE_COLUMNS } from "@/lib/price-file";
import { searchItems } from "@/lib/search";
import { networkStock } from "@/lib/stock";
import type { OpenOrder } from "@/lib/store";
import type { BranchId, Division, MarginRules, Sku, Tier } from "@/lib/types";

/** The catalog as a list: what is in it, narrowed and sorted, at one tier's prices and one branch's stock. */

/** What the address bar holds. Several categories or makers are joined with commas. */
export const CATALOG_DEFAULTS = {
  q: "",
  division: "",
  category: "",
  maker: "",
  stock: "",
  /** Whose shelf "here" is. Empty is the branch of whoever is signed in. */
  branch: "",
  tier: "contract",
  sort: "",
  item: "",
};
export type CatalogFilters = typeof CATALOG_DEFAULTS;
export type CatalogFilterKey = "division" | "category" | "maker" | "stock";

/** Whose prices, and stock seen from where. */
export interface Lens {
  tier: Tier;
  branch: BranchId;
  rules: MarginRules;
}

export const lensOf = ({ tier, branch }: CatalogFilters, home: BranchId, rules: MarginRules): Lens => ({
  tier: TIERS.find((known) => known === tier) ?? "contract",
  branch: BRANCHES.find(({ id }) => id === branch)?.id ?? home,
  rules,
});

export interface CatalogRow {
  sku: Sku;
  /** What the search found it by, when that is not plain from the item. */
  via: string | null;
  here: number;
  elsewhere: number;
  /** Price of one, for the tier. */
  price: number;
  marginPct: number;
}

const shelf = Object.fromEntries(CATEGORIES.map(({ id }, i) => [id, i]));

/** Every item, category by category. What an import adds stands with its own kind. */
export function catalogRows(book: BookIndex, { tier, branch, rules }: Lens): CatalogRow[] {
  return book.skus
    .map((sku): CatalogRow => {
      const { tierPrice } = checkPrice({ sku, qty: 1, tier, rules });
      const here = sku.stock[branch];
      return {
        sku,
        via: null,
        here,
        elsewhere: networkStock(sku) - here,
        price: tierPrice,
        marginPct: (tierPrice - sku.cost) / tierPrice,
      };
    })
    .sort((a, b) => shelf[a.sku.category] - shelf[b.sku.category]);
}

/** The rows a question finds, best answer first. Every row when nothing is asked. */
export function searchRows(book: BookIndex, rows: CatalogRow[], query: string): CatalogRow[] {
  if (!query.trim()) return rows;
  const byId = new Map(rows.map((row) => [row.sku.id, row]));
  return searchItems(book, query, Infinity).map(({ sku, via }) => ({ ...byId.get(sku.id)!, via }));
}

const STOCK_TESTS: Record<string, (row: CatalogRow) => boolean> = {
  here: ({ here }) => here > 0,
  elsewhere: ({ here, elsewhere }) => here === 0 && elsewhere > 0,
  out: ({ here, elsewhere }) => here + elsewhere === 0,
};

export const listed = (value: string): string[] => value.split(",").filter(Boolean);

type Test = (row: CatalogRow) => boolean;

function testsFor({ division, category, maker, stock }: CatalogFilters): Partial<Record<CatalogFilterKey, Test>> {
  const [categories, makers] = [new Set(listed(category)), new Set(listed(maker))];
  const tests: Partial<Record<CatalogFilterKey, Test>> = {};
  if (division) tests.division = (row) => divisionOf(row) === division;
  if (categories.size > 0) tests.category = ({ sku }) => categories.has(sku.category);
  if (makers.size > 0) tests.maker = ({ sku }) => makers.has(sku.brand);
  if (stock in STOCK_TESTS) tests.stock = STOCK_TESTS[stock];
  return tests;
}

/** Rows that pass the filters. leaveOut skips one, to count what its other choices would show. */
export function narrow(rows: CatalogRow[], filters: CatalogFilters, leaveOut?: CatalogFilterKey): CatalogRow[] {
  const tests = Object.entries(testsFor(filters)).flatMap(([key, test]) => (key === leaveOut ? [] : [test]));
  return tests.length === 0 ? rows : rows.filter((row) => tests.every((test) => test(row)));
}

export const isNarrowed = (filters: CatalogFilters): boolean => Object.keys(testsFor(filters)).length > 0;

export const NOT_NARROWED: Partial<CatalogFilters> = { division: "", category: "", maker: "", stock: "" };

/** How many rows each choice of a filter would leave. */
export function tallyBy(rows: CatalogRow[], keyOf: (row: CatalogRow) => string): Map<string, number> {
  const tally = new Map<string, number>();
  for (const row of rows) tally.set(keyOf(row), (tally.get(keyOf(row)) ?? 0) + 1);
  return tally;
}

export const divisionOf = ({ sku }: CatalogRow): Division => CATEGORY_BY_ID[sku.category].division;
export const stockStateOf = (row: CatalogRow): string => Object.keys(STOCK_TESTS).find((state) => STOCK_TESTS[state](row))!;

const byPart = (a: CatalogRow, b: CatalogRow) =>
  a.sku.mpn.localeCompare(b.sku.mpn, "en", { numeric: true }) || a.sku.brand.localeCompare(b.sku.brand);

const COMPARE: Record<string, (a: CatalogRow, b: CatalogRow) => number> = {
  part: byPart,
  here: (a, b) => a.here - b.here || a.elsewhere - b.elsewhere,
  cost: (a, b) => a.sku.cost - b.sku.cost,
  price: (a, b) => a.price - b.price,
  margin: (a, b) => a.marginPct - b.marginPct,
};

/** Sorted by a column, "-" in front for highest first. As they came when there is none. */
export function sortRows(rows: CatalogRow[], sort: string): CatalogRow[] {
  const down = sort.startsWith("-");
  const compare = COMPARE[down ? sort.slice(1) : sort];
  if (!compare) return rows;
  return [...rows].sort((a, b) => (down ? compare(b, a) : compare(a, b)) || byPart(a, b));
}

/** The view as a file. It opens with the columns a price file has, so it can be edited and read back in. */
export function catalogColumns({ tier, rules }: Lens): Column<CatalogRow>[] {
  return [
    ...PRICE_FILE_COLUMNS.map(({ header, value }) => ({ header, value: (row: CatalogRow) => value(row.sku) })),
    { header: `${TIER_LABEL[tier]} price`, value: (row) => row.price },
    { header: "Margin %", value: (row) => roundCents(row.marginPct * 100) },
    { header: "Floor %", value: ({ sku }) => roundCents(rules[sku.category].floor[tier] * 100) },
  ];
}

/* ------------------------------------------------------------------ */
/* One item                                                            */
/* ------------------------------------------------------------------ */

/** Items that name this one as something that can stand in for them. */
export const standsInFor = (book: BookIndex, skuId: string): Sku[] =>
  book.skus.filter((sku) => sku.subs.some((link) => link.skuId === skuId));

export interface AskedFor {
  open: OpenOrder;
  qty: number;
  /** The other half of a swap: what is quoted instead, or what this one stands in for. */
  swap: { sku: Sku; gone: "out" | "in" } | null;
}

/** Requests that asked for an item, or were given it for another. Newest first. */
export function askedFor(orders: (OpenOrder | null)[], skuId: string): AskedFor[] {
  return orders
    .flatMap((open) => {
      if (!open) return [];
      return open.order.lines.flatMap((line): AskedFor[] => {
        const read = open.result.lines.find(({ id }) => id === line.id);
        // They took it back themselves.
        if (read?.leftOff && line.removed) return [];
        const asked = read?.match?.skuId ?? null;
        const given = line.sku?.id ?? null;
        if (asked !== skuId && given !== skuId) return [];
        const original = open.ctx.book.sku(asked);
        const swap =
          asked === given || !line.sku || !original
            ? null
            : asked === skuId
              ? { sku: line.sku, gone: "out" as const }
              : { sku: original, gone: "in" as const };
        return [{ open, qty: line.qty, swap }];
      });
    })
    .sort((a, b) => b.open.doc.receivedAt.localeCompare(a.open.doc.receivedAt));
}

export const branchName = (branch: BranchId): string => BRANCH_BY_ID[branch].city;
