import { marginPct, marginStatus, priceForMargin } from "@/lib/pricing";
import type { Customer, MarginRules, Quote, QuoteLine, Sku, Tier } from "@/lib/types";
import { CATEGORY_IDS } from "@/server/domain";
import { invalid } from "@/server/http/body";
import { requireManager } from "@/server/http/auth";
import { ApiProblem, type FieldError } from "@/server/http/problem";
import type { DeskBook } from "@/server/services/book";
import type { Desk } from "@/server/services/desk";

/**
 * What the server makes of a quote that was approved in a browser.
 *
 * The browser says what was sold, to whom and at which price. What it cost, the
 * margin that leaves, the floor, and who may go under it are worked out here,
 * from the catalog, the accounts and the rules on file.
 */

export interface CheckedQuote {
  quote: Quote;
  /** For the audit log. */
  detail: {
    /** Positions of the lines a manager let go under the floor just now. */
    belowFloor?: number[];
    /** Costs the server has no figure of its own for, and whose word they are. */
    costEntered?: { position: number; cost: number; by: string }[];
  };
}

type Caller = Desk["caller"];

const isBoughtIn = (line: QuoteLine): boolean => line.vendor !== undefined || line.skuId.startsWith("SPECIAL-");

const cents = (value: number) => Math.round(value * 100) / 100;

function accountOf(quote: Quote, book: DeskBook["book"]): Customer | null {
  const { id } = quote.customer;
  if (id === null) return null;
  const account = book.customer(id);
  if (account) return account;
  throw new ApiProblem("validation-failed", `There is no account ${id}.`, {
    errors: [{ path: "customer.id", message: "Is not one of your accounts" }],
  });
}

function checkItems({ lines }: Quote, book: DeskBook["book"]): void {
  const errors = lines.flatMap((line, i): FieldError[] => [
    ...(book.sku(line.skuId) || isBoughtIn(line)
      ? []
      : [{ path: `lines[${i}].skuId`, message: "Is not in the catalog on the server" }]),
    ...(line.unitPrice > 0 ? [] : [{ path: `lines[${i}].unitPrice`, message: "Has to be more than nothing" }]),
  ]);
  if (errors.length > 0) throw invalid("body", errors.slice(0, 50), errors.length);
}

/** Without a category there is no telling which floor a part has, so the highest one counts. */
const floorFor = (category: QuoteLine["category"], tier: Tier, rules: MarginRules): number =>
  category ? rules[category].floor[tier] : Math.max(...CATEGORY_IDS.map((id) => rules[id].floor[tier]));

function withOwnFigures(line: QuoteLine, item: Sku | null, tier: Tier, rules: MarginRules): QuoteLine {
  const cost = item?.cost ?? line.cost;
  const category = item?.category ?? line.category;
  return {
    ...line,
    cost,
    ...(category && { category }),
    floorPct: floorFor(category, tier, rules),
    marginPct: marginPct(line.unitPrice, cost),
  };
}

const isUnderFloor = ({ unitPrice, cost, floorPct = 0 }: QuoteLine): boolean => {
  const status = marginStatus(marginPct(unitPrice, cost), floorPct);
  return status === "below-floor" || status === "below-cost";
};

/** What a manager allowed on the revision before still holds for the same item at that price or a better one. */
const allowedBefore = (line: QuoteLine, earlier: Quote | null) =>
  earlier?.lines.find(
    ({ skuId, mpn, brand, unitPrice, cost, exception }) =>
      exception !== undefined &&
      skuId === line.skuId &&
      mpn === line.mpn &&
      brand === line.brand &&
      line.unitPrice >= unitPrice &&
      (!isBoughtIn(line) || line.cost >= cost),
  )?.exception;

const money = (value: number) => `$${value.toFixed(2)}`;

/**
 * Refuses prices under the floor, unless a manager is asking or has said yes to them before.
 * managers are the ones whose name on a line is enough.
 */
function withExceptions(lines: QuoteLine[], earlier: Quote | null, caller: Caller, managers: string[]) {
  const under = lines.filter((line) => isUnderFloor(line) && !allowedBefore(line, earlier));
  const floorOf = ({ cost, floorPct = 0 }: QuoteLine) => money(priceForMargin(cost, floorPct));
  const isAllowed = ({ exception }: QuoteLine) => exception !== undefined && managers.includes(exception.approvedBy);
  const open = under.filter((line) => !isAllowed(line));
  const [first] = open;
  const manager =
    first &&
    requireManager(caller, {
      why: `Line ${first.position}, ${first.mpn}, is at ${money(first.unitPrice)} and its floor is ${floorOf(first)}.`,
      errors: open.map((line) => ({
        path: `lines[${lines.indexOf(line)}].unitPrice`,
        message: `Is under the floor of ${floorOf(line)}`,
      })),
    });
  return {
    belowFloor: under.map(({ position }) => position),
    lines: lines.map((line): QuoteLine => {
      const { exception, ...sold } = line;
      if (!isUnderFloor(line)) return sold;
      const before = allowedBefore(line, earlier);
      if (before) return { ...sold, exception: before };
      if (isAllowed(line)) return line;
      const reason = exception?.reason ?? "No reason was given";
      return { ...sold, exception: { reason, approvedBy: manager!.name } };
    }),
  };
}

/** Works out every figure the server can answer for. earlier is the revision on file, when there is one. */
export function checkFigures(
  given: Quote,
  earlier: Quote | null,
  { book, rules }: DeskBook,
  caller: Caller,
  managers: string[],
): CheckedQuote {
  const account = accountOf(given, book);
  checkItems(given, book);
  const tier = account?.tier ?? "counter";
  const own = given.lines.map((line) => withOwnFigures(line, book.sku(line.skuId), tier, rules));
  const { lines, belowFloor } = withExceptions(own, earlier, caller, managers);
  const cost = cents(lines.reduce((sum, line) => sum + line.cost * line.qty, 0));
  const entered = lines.filter((line) => !book.sku(line.skuId));
  return {
    quote: {
      ...given,
      customer: { ...given.customer, name: account?.name ?? given.customer.name, tier },
      lines,
      totals: { ...given.totals, cost, marginPct: marginPct(given.totals.subtotal, cost) },
    },
    detail: {
      ...(belowFloor.length > 0 && { belowFloor }),
      ...(entered.length > 0 && {
        costEntered: entered.map((line) => ({ position: line.position, cost: line.cost, by: caller.by })),
      }),
    },
  };
}

/**
 * The part of a revision the browser has the say in. Two copies that agree on it
 * are the same revision, whatever the catalog says by now.
 */
export function asTold({ customer, lines, totals, approval, events: _, ...quote }: Quote) {
  return {
    ...quote,
    customer: { ...customer, name: "", tier: "" },
    approval: { ...approval, by: "" },
    totals: { ...totals, cost: 0, marginPct: 0 },
    lines: lines.map(({ cost: _cost, marginPct: _margin, floorPct: _floor, category: _category, exception: _exception, ...line }) => line),
  };
}
