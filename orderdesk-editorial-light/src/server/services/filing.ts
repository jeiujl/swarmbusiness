import { BRANCHES } from "@/data/company";
import { beyond, type Offer } from "@/lib/allowance";
import type { BookIndex } from "@/lib/book";
import { money, unitMoney } from "@/lib/format";
import { isSamePart, needsOwnUnit, onFile, partOf, saysOtherwise } from "@/lib/on-file";
import { marginPct, marginStatus, priceForMargin } from "@/lib/pricing";
import type { Customer, MarginRules, Quote, QuoteLine, Sku, Tier, Uom } from "@/lib/types";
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
 * from the catalog, the accounts and the rules on file. So are the words that
 * describe an item, because whoever could write those could sell one part as another.
 */

export interface CheckedQuote {
  quote: Quote;
  /** For the audit log. */
  detail: {
    /** Positions of the lines a manager let go under the floor just now. */
    belowFloor?: number[];
    /** Lines under the floor that rest on what a manager said to the revision before, and who that was. */
    allowedBefore?: { position: number; by: string }[];
    /** Costs that came along with a part to be bought in, whose word they are, and our own where the number is one of ours. */
    costEntered?: ({ position: number; cost: number; by: string } & Partial<OwnCost>)[];
  };
}

/** Our own figure beside a cost that somebody entered. */
interface OwnCost {
  itemOnFile: string;
  /** By the unit that was entered, or by the one below when our file cannot say. */
  costOnFile: number;
  uomOnFile?: Uom;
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

/** The item of ours a line is about. A part to be bought in is one when it has our maker and number. */
function ourItem(line: QuoteLine, book: BookIndex): Sku | null {
  const listed = book.sku(line.skuId);
  if (listed || !isBoughtIn(line)) return listed;
  const found = onFile(book, line)?.item;
  return found && isSamePart(found, line) ? found : null;
}

/** For the audit log. Nothing where the number is none of ours. */
export function ownCost(book: BookIndex, part: Pick<Sku, "mpn" | "uom">): OwnCost | undefined {
  const found = onFile(book, part);
  if (!found) return undefined;
  const { item, cost } = found;
  return { itemOnFile: item.id, costOnFile: cost ?? item.cost, ...(cost === null && { uomOnFile: item.uom }) };
}

/**
 * Why a cost cannot be taken: the number is one of ours, and our file has no cost by
 * that unit to hold it against. A manager may know that it is another maker's part.
 */
export function noCostToCompare(book: BookIndex, part: Pick<Sku, "mpn" | "uom">, { person }: Pick<Caller, "person">): string | null {
  const found = onFile(book, part);
  return found && found.cost === null && person?.role !== "manager" ? needsOwnUnit(found) : null;
}

const CITIES = BRANCHES.map(({ city }) => `In stock, ${city}`);
const NUMBER = String.raw`\d[\d,.]*`;
const IN_DAYS = new RegExp(
  `^(?:(?:In stock, ships|Ships|${NUMBER} now, ${NUMBER}) in|Special order,) ${NUMBER} days?$`,
);

/** Whether this says when a line is ready, in one of the forms src/lib/order.ts has for it. */
const saysWhen = (text: string): boolean => CITIES.includes(text) || IN_DAYS.test(text);

/** Why an item stands in the place of another, in the words of our own file. Null when the file does not have it so. */
function noteOnFile({ skuId, substitution }: QuoteLine, book: BookIndex): string | null {
  if (!substitution) return null;
  const { kind, note } = substitution;
  const said = ({ brand, mpn }: Pick<Sku, "brand" | "mpn">) => {
    const first = `In place of ${brand} ${mpn}.`;
    return note === first || note.startsWith(`${first} `) ? first : null;
  };
  if (kind === "cross-reference") return (book.sku(skuId)?.replaces ?? []).map(said).find(Boolean) ?? null;
  for (const original of book.skus) {
    const link = original.subs.find((sub) => sub.skuId === skuId);
    const first = link && said(original);
    if (first) return `${first} ${link.note}`;
  }
  return null;
}

function checkItems({ lines }: Quote, book: BookIndex, caller: Caller): void {
  const errors = lines.flatMap((line, i): FieldError[] => {
    const at = `lines[${i}]`;
    const listed = book.sku(line.skuId);
    const known = listed !== null || isBoughtIn(line);
    const otherwise = listed && saysOtherwise(listed, line);
    const unit = !listed && known ? noCostToCompare(book, line, caller) : null;
    return [
      ...(known ? [] : [{ path: `${at}.skuId`, message: "Is not in the catalog on the server" }]),
      ...(otherwise ? [{ path: at, message: otherwise }] : []),
      ...(unit ? [{ path: `${at}.uom`, message: unit }] : []),
      ...(known && !otherwise && line.substitution && !noteOnFile(line, book)
        ? [{ path: `${at}.substitution.note`, message: "Our file does not have this item in the place of that one" }]
        : []),
      ...(saysWhen(line.availability)
        ? []
        : [{ path: `${at}.availability`, message: 'Has to be in the words the screens use, such as "In stock, Rockford"' }]),
      ...(line.unitPrice > 0 ? [] : [{ path: `${at}.unitPrice`, message: "Has to be more than nothing" }]),
    ];
  });
  if (errors.length > 0) throw invalid("body", errors.slice(0, 50), errors.length);
}

/** Without a category there is no telling which floor a part has, so the highest one counts. */
const floorFor = (category: QuoteLine["category"], tier: Tier, rules: MarginRules): number =>
  category ? rules[category].floor[tier] : Math.max(...CATEGORY_IDS.map((id) => rules[id].floor[tier]));

/** The line as our file has it: what it is called, what it costs and which floor it has. */
function withOwnFigures(line: QuoteLine, book: BookIndex, tier: Tier, rules: MarginRules): QuoteLine {
  const ours = ourItem(line, book);
  const listed = book.sku(line.skuId);
  // A part we buy in may cost more than ours. Were it to cost less, that is one person's word,
  // and so is the maker's name. Our number alone is enough for our cost and our category.
  const found = listed ? { item: listed, cost: listed.cost } : onFile(book, line);
  const cost = listed ? listed.cost : Math.max(found?.cost ?? 0, line.cost);
  const category = found?.item.category ?? line.category;
  const { substitution, compliance: said, ...rest } = line;
  const { mpn, brand, description } = ours ?? line;
  const compliance = ours ? ours.compliance : (said ?? found?.item.compliance);
  const note = noteOnFile(line, book);
  return {
    ...rest,
    mpn,
    brand,
    description,
    cost,
    ...(category && { category }),
    floorPct: floorFor(category, tier, rules),
    marginPct: marginPct(line.unitPrice, cost),
    ...(substitution && note && { substitution: { ...substitution, note } }),
    ...(compliance && { compliance }),
  };
}

const isUnderFloor = ({ unitPrice, cost, floorPct = 0 }: QuoteLine): boolean => {
  const status = marginStatus(marginPct(unitPrice, cost), floorPct);
  return status === "below-floor" || status === "below-cost";
};

const sameCustomer = (a: Quote["customer"], b: Quote["customer"]): boolean =>
  a.id === b.id && (a.id !== null || a.name === b.name);

const floorOf = ({ cost, floorPct = 0 }: QuoteLine): number => priceForMargin(cost, floorPct);

/** A line of a quote as an offer. Both are for the same customer by the time they are compared. */
const offerOf = (line: QuoteLine): Offer => ({
  skuId: line.skuId,
  part: partOf(line),
  uom: line.uom,
  qty: line.qty,
  cost: line.cost,
  floorPrice: floorOf(line),
  customerId: null,
  unitPrice: line.unitPrice,
});

/** Whether a yes to one line also holds for another. */
const covers = (allowed: QuoteLine, line: QuoteLine): boolean =>
  beyond({ by: "", price: allowed.unitPrice, seen: offerOf(allowed) }, offerOf(line)) === null;

type Exception = NonNullable<QuoteLine["exception"]>;

/**
 * What a manager allowed on the revision before, on the lines it still holds for.
 * One yes is for one line. The largest lines choose first, and each takes the
 * highest price that covers it, so that no line takes away what only another needs.
 */
function carriedOver(under: QuoteLine[], customer: Quote["customer"], earlier: Quote | null): Map<QuoteLine, Exception> {
  const carried = new Map<QuoteLine, Exception>();
  if (!earlier || !sameCustomer(customer, earlier.customer)) return carried;
  const left = earlier.lines.filter((line) => line.exception).sort((a, b) => b.unitPrice - a.unitPrice);
  for (const line of [...under].sort((a, b) => b.qty - a.qty)) {
    const at = left.findIndex((allowed) => covers(allowed, line));
    if (at < 0) continue;
    const [{ exception }] = left.splice(at, 1);
    carried.set(line, exception!);
  }
  return carried;
}

/**
 * Refuses prices under the floor, unless a manager is asking or has said yes to them before.
 * managers are the ones whose name on a line is enough.
 */
function withExceptions(
  lines: QuoteLine[],
  { caller, managers, customer, earlier }: { caller: Caller; managers: string[]; customer: Quote["customer"]; earlier: Quote | null },
) {
  const carried = carriedOver(lines.filter(isUnderFloor), customer, earlier);
  const under = lines.filter((line) => isUnderFloor(line) && !carried.has(line));
  const isAllowed = ({ exception }: QuoteLine) => exception !== undefined && managers.includes(exception.approvedBy);
  const open = under.filter((line) => !isAllowed(line));
  const [first] = open;
  const manager =
    first &&
    requireManager(caller, {
      why: `Line ${first.position}, ${first.mpn}, is at ${unitMoney(first.unitPrice)} and its floor is ${money(floorOf(first))}.`,
      errors: open.map((line) => ({
        path: `lines[${lines.indexOf(line)}].unitPrice`,
        message: `Is under the floor of ${money(floorOf(line))}`,
      })),
    });
  return {
    belowFloor: under.map(({ position }) => position),
    allowedBefore: lines.flatMap((line) => {
      const by = carried.get(line)?.approvedBy;
      return by ? [{ position: line.position, by }] : [];
    }),
    lines: lines.map((line): QuoteLine => {
      const { exception, ...sold } = line;
      if (!isUnderFloor(line)) return sold;
      const before = carried.get(line);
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
  checkItems(given, book, caller);
  const tier = account?.tier ?? "counter";
  const customer = { ...given.customer, name: account?.name ?? given.customer.name, tier };
  const own = given.lines.map((line) => withOwnFigures(line, book, tier, rules));
  const { lines, belowFloor, allowedBefore } = withExceptions(own, { caller, managers, customer, earlier });
  const cost = cents(lines.reduce((sum, line) => sum + line.cost * line.qty, 0));
  const costEntered = given.lines
    .filter((line) => !book.sku(line.skuId))
    .map((line) => ({ position: line.position, cost: line.cost, by: caller.by, ...ownCost(book, line) }));
  return {
    quote: {
      ...given,
      customer,
      lines,
      totals: { ...given.totals, cost, marginPct: marginPct(given.totals.subtotal, cost) },
    },
    detail: {
      ...(belowFloor.length > 0 && { belowFloor }),
      ...(allowedBefore.length > 0 && { allowedBefore }),
      ...(costEntered.length > 0 && { costEntered }),
    },
  };
}

/** The words of our own file go in when a revision is filed, so what a browser wrote there instead tells nothing. */
const lineAsTold = ({
  cost: _cost,
  marginPct: _margin,
  floorPct: _floor,
  category: _category,
  exception: _exception,
  description: _description,
  compliance: _compliance,
  mpn,
  brand,
  substitution,
  ...line
}: QuoteLine) => ({ ...line, part: partOf({ mpn, brand }), substitution: substitution?.kind });

/**
 * The part of a revision the browser has the say in. Two copies that agree on it
 * are the same revision, whatever the catalog says by now.
 */
export function asTold({ customer, lines, totals, approval, events: _events, formerIds: _numbers, ...quote }: Quote) {
  return {
    ...quote,
    customer: { ...customer, name: "", tier: "" },
    approval: { ...approval, by: "" },
    totals: { ...totals, cost: 0, marginPct: 0 },
    lines: lines.map(lineAsTold),
  };
}
