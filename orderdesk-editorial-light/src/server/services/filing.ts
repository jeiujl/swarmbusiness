import { BRANCHES } from "@/data/company";
import type { BookIndex } from "@/lib/book";
import { money, unitMoney } from "@/lib/format";
import { marginPct, marginStatus, priceForMargin } from "@/lib/pricing";
import type { Customer, MarginRules, Quote, QuoteLine, Sku, Tier } from "@/lib/types";
import { CATEGORY_IDS } from "@/server/domain";
import { invalid } from "@/server/http/body";
import { requireManager } from "@/server/http/auth";
import { ApiProblem, type FieldError } from "@/server/http/problem";
import type { DeskBook } from "@/server/services/book";
import type { Desk } from "@/server/services/desk";
import { itemOnFile, partOf, saysOtherwise } from "@/server/services/on-file";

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
    /** Costs that came along with a part to be bought in, whose word they are, and our own where we have one. */
    costEntered?: { position: number; cost: number; by: string; onFile?: number }[];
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

/** The item a line is about. A part to be bought in can be one of ours as well. */
const ourItem = (line: QuoteLine, book: BookIndex): Sku | null =>
  book.sku(line.skuId) ?? (isBoughtIn(line) ? itemOnFile(book, line) : null);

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

function checkItems({ lines }: Quote, book: BookIndex): void {
  const errors = lines.flatMap((line, i): FieldError[] => {
    const at = `lines[${i}]`;
    const ours = ourItem(line, book);
    const known = ours !== null || isBoughtIn(line);
    const otherwise = ours && saysOtherwise(ours, book.sku(line.skuId) ? line : { ...ours, uom: line.uom });
    return [
      ...(known ? [] : [{ path: `${at}.skuId`, message: "Is not in the catalog on the server" }]),
      ...(otherwise ? [{ path: at, message: otherwise }] : []),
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
  // A part we buy in may cost more than ours. Were it to cost less, that is one person's word.
  const cost = !ours ? line.cost : book.sku(line.skuId) ? ours.cost : Math.max(ours.cost, line.cost);
  const category = ours?.category ?? line.category;
  const { substitution, compliance: said, ...rest } = line;
  const { mpn, brand, description } = ours ?? line;
  const compliance = ours ? ours.compliance : said;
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

/** Whether a yes to one line also holds for another: the same item, no more of it, and no worse for us. */
const covers = (allowed: QuoteLine, line: QuoteLine): boolean =>
  allowed.skuId === line.skuId &&
  partOf(allowed) === partOf(line) &&
  line.qty <= allowed.qty &&
  line.unitPrice >= allowed.unitPrice &&
  (!isBoughtIn(line) || line.cost >= allowed.cost);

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
  const floorOf = ({ cost, floorPct = 0 }: QuoteLine) => money(priceForMargin(cost, floorPct));
  const isAllowed = ({ exception }: QuoteLine) => exception !== undefined && managers.includes(exception.approvedBy);
  const open = under.filter((line) => !isAllowed(line));
  const [first] = open;
  const manager =
    first &&
    requireManager(caller, {
      why: `Line ${first.position}, ${first.mpn}, is at ${unitMoney(first.unitPrice)} and its floor is ${floorOf(first)}.`,
      errors: open.map((line) => ({
        path: `lines[${lines.indexOf(line)}].unitPrice`,
        message: `Is under the floor of ${floorOf(line)}`,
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
  checkItems(given, book);
  const tier = account?.tier ?? "counter";
  const customer = { ...given.customer, name: account?.name ?? given.customer.name, tier };
  const own = given.lines.map((line) => withOwnFigures(line, book, tier, rules));
  const { lines, belowFloor, allowedBefore } = withExceptions(own, { caller, managers, customer, earlier });
  const cost = cents(lines.reduce((sum, line) => sum + line.cost * line.qty, 0));
  const costEntered = given.lines
    .filter((line) => !book.sku(line.skuId))
    .map((line) => {
      const onFile = itemOnFile(book, line)?.cost;
      return { position: line.position, cost: line.cost, by: caller.by, ...(onFile !== undefined && { onFile }) };
    });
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
