import { isAdded } from "@/lib/added-lines";
import type { BookIndex } from "@/lib/book";
import { floorKey, type FloorChange } from "@/lib/floors";
import { accountName } from "@/lib/inbox-filters";
import { outgrown, workingOrder } from "@/lib/order";
import { heldAgainst, marginPct, marginStatus, priceForMargin, roundCents } from "@/lib/pricing";
import type { OpenOrder } from "@/lib/store";
import type { CategoryId, IssueCode, MarginRules, Quote, Tier, WorkingLine } from "@/lib/types";

/**
 * What a change to costs or floors does to work that is already on the desk, and
 * would have done to quotes that are approved. Pure: nothing is changed by asking.
 */

const isOpen = ({ work, order }: OpenOrder): boolean =>
  !work.approved && !work.setAside && order.lines.length > 0;

const stoppedBy = ({ removed, issues }: WorkingLine, ...codes: IssueCode[]): boolean =>
  !removed && issues.some(({ code, severity }) => severity === "stop" && codes.includes(code));

/** Under its floor, and nobody has done anything about it. */
const isStopped = (line: WorkingLine): boolean => stoppedBy(line, "below-floor", "below-cost");

/** Under its floor, whether or not a manager has been asked. */
const isHeld = (line: WorkingLine): boolean => stoppedBy(line, "below-floor", "below-cost", "awaiting-approval");

/* ------------------------------------------------------------------ */
/* New costs                                                           */
/* ------------------------------------------------------------------ */

interface LineBefore {
  skuId: string | null;
  cost: number;
  marginPct: number;
  stopped: boolean;
}

/** How the lines on open orders stood, by where their words are: "RFQ-2050:112-131". */
export type Snapshot = ReadonlyMap<string, LineBefore>;

/** The number of a line is no use here: a new item can make a line of a row that was none, and then the rest are counted anew. */
const keyOf = ({ doc }: OpenOrder, { id, source: { start, end } }: WorkingLine) =>
  `${doc.id}:${isAdded({ id }) ? id : `${start}-${end}`}`;

export const snapshotOf = (orders: (OpenOrder | null)[]): Snapshot =>
  new Map(
    orders.flatMap((open) =>
      open && isOpen(open)
        ? open.order.lines.map((line): [string, LineBefore] => [
            keyOf(open, line),
            { skuId: line.sku?.id ?? null, cost: line.sku?.cost ?? 0, marginPct: line.marginPct, stopped: isStopped(line) },
          ])
        : [],
    ),
  );

export interface MovedLine {
  key: string;
  open: OpenOrder;
  line: WorkingLine;
  /** The margin on it before. */
  was: number;
  /** What raising it to the floor is worth. */
  short: number;
  /** Why a manager's yes no longer covers it: "Dale Brandt allowed $44.50 when it cost us $39.60. ..." */
  lapsed: string | null;
}

export interface CostImpact {
  /** Lines the new costs put under their floor, the most money first. */
  stopped: MovedLine[];
  /** Lines that were under it and are not any more. */
  freed: number;
  /** Lines that had no item and now have one, and rows that are lines only now. */
  found: MovedLine[];
  /** Open orders with a line whose cost moved. */
  orders: number;
  /** How much more those lines cost us than before. Below zero when it is less. */
  cost: number;
}

/** What new costs did to the orders that are still open. */
export function impactOfCosts(before: Snapshot, orders: (OpenOrder | null)[]): CostImpact {
  const impact: CostImpact = { stopped: [], freed: 0, found: [], orders: 0, cost: 0 };
  const known = new Set([...before.keys()].map((key) => key.slice(0, key.lastIndexOf(":"))));
  for (const open of orders) {
    if (!open || !isOpen(open)) continue;
    let moved = false;
    for (const line of open.order.lines) {
      const key = keyOf(open, line);
      const then = before.get(key);
      if (!line.sku || line.removed || (!then && !known.has(open.doc.id))) continue;
      const short = roundCents(((line.price?.floorPrice ?? 0) - line.unitPrice) * line.qty);
      const lapsed = outgrown(line, open.work.decisions[line.id]?.exception, open.ctx);
      const entry: MovedLine = { key, open, line, was: then?.marginPct ?? 0, short, lapsed };
      if (!then?.skuId) impact.found.push(entry);
      if (isStopped(line) && !then?.stopped) impact.stopped.push(entry);
      if (then?.stopped && !isStopped(line)) impact.freed += 1;
      if (then?.skuId === line.sku.id && line.sku.cost !== then.cost) {
        moved = true;
        impact.cost += (line.sku.cost - then.cost) * line.qty;
      }
    }
    if (moved) impact.orders += 1;
  }
  impact.cost = roundCents(impact.cost);
  impact.stopped.sort((a, b) => b.short - a.short);
  return impact;
}

/* ------------------------------------------------------------------ */
/* New floors                                                          */
/* ------------------------------------------------------------------ */

/** A line as it was quoted. */
export interface Sold {
  /** "Q-10431:3" */
  key: string;
  quoteId: string;
  customer: string;
  item: string;
  category: CategoryId;
  tier: Tier;
  qty: number;
  cost: number;
  price: number;
  marginPct: number;
  /** The price they had asked for or paid last, when we held it at a higher one. */
  asked: number | null;
  /** The floor it was held to. */
  floorPct: number;
  /** A manager approved it under that floor. */
  allowed: boolean;
}

const isUnder = (price: number, cost: number, floorPct: number): boolean => {
  const status = marginStatus(marginPct(price, cost), floorPct);
  return status === "below-floor" || status === "below-cost";
};

/** The price that met the floor: what they had asked for, or what a manager approved. */
const wantedPrice = ({ asked, allowed, price }: Sold): number | null => asked ?? (allowed ? price : null);

/** What another floor would have done to a line that was quoted. */
export function heldTo(line: Sold, floorPct: number): "stops" | "passes" | null {
  const { cost, price } = line;
  if (!isUnder(price, cost, line.floorPct) && isUnder(price, cost, floorPct)) return "stops";
  // Held then, or let through by a manager: either way nobody would have had to look at it.
  const wanted = wantedPrice(line);
  return wanted !== null && isUnder(wanted, cost, line.floorPct) && !isUnder(wanted, cost, floorPct) ? "passes" : null;
}

/** Every line quoted from a day on. */
export function soldSince(quotes: Quote[], since: Date, rules: MarginRules, book: BookIndex): Sold[] {
  const from = since.toISOString();
  return quotes.flatMap((quote) =>
    quote.createdAt < from
      ? []
      : quote.lines.flatMap((line): Sold[] => {
          const category = line.category ?? book.sku(line.skuId)?.category;
          if (!category || line.qty === 0) return [];
          const { tier, name } = quote.customer;
          const { cost, qty, unitPrice, recovered } = line;
          return [
            {
              key: `${quote.id}:${line.position}`,
              quoteId: quote.id,
              customer: name,
              item: line.mpn,
              category,
              tier,
              qty,
              cost,
              price: unitPrice,
              marginPct: marginPct(unitPrice, cost),
              asked: recovered > 0 ? heldAgainst(line) : null,
              floorPct: line.floorPct ?? rules[category].floor[tier],
              allowed: line.exception !== undefined,
            },
          ];
        }),
  );
}

export interface Shift {
  key: string;
  /** Where to read more: "/rfq/RFQ-2050" or "/quotes/Q-1042". Null for pasted requests, which have no address. */
  href: string | null;
  docId?: string;
  customer: string;
  item: string;
  qty: number;
  /** The price it was quoted at, or is about to be, or that they had asked for. */
  price: number;
  marginPct: number;
  /** The floor it would be held to. */
  floorPct: number;
  /** Gained by raising it to the new floor, or given up by letting it pass. */
  money: number;
}

export interface Impact {
  /** Under the new floors, and not under the old ones. */
  stopped: Shift[];
  /** Under the old floors, and not under the new ones. */
  passed: Shift[];
}

/** What changed floors would do to orders that are still open. */
export function impactOnOrders(orders: (OpenOrder | null)[], draft: MarginRules): Impact {
  const impact: Impact = { stopped: [], passed: [] };
  for (const open of orders) {
    if (!open || !isOpen(open)) continue;
    const { doc, result, work, ctx, order } = open;
    const then = workingOrder(result, work.decisions, { ...ctx, rules: draft });
    order.lines.forEach((now, i) => {
      const next = then.lines[i];
      const [was, will] = [isHeld(now), isHeld(next)];
      if (was === will || !next.sku) return;
      const floor = (will ? next : now).price!.floorPrice;
      impact[will ? "stopped" : "passed"].push({
        key: keyOf(open, now),
        href: doc.origin === "rfq" ? `/rfq/${doc.id}` : null,
        docId: doc.id,
        customer: accountName({ doc, open }),
        item: next.sku.mpn,
        qty: next.qty,
        price: next.unitPrice,
        marginPct: next.marginPct,
        floorPct: next.price!.floorPct,
        money: roundCents((floor - next.unitPrice) * next.qty),
      });
    });
  }
  return biggestFirst(impact);
}

/** What changed floors would have done to lines that are quoted already. */
export function impactOnSold(sold: Sold[], changes: FloorChange[]): Impact {
  const impact: Impact = { stopped: [], passed: [] };
  const next = new Map(changes.map(({ key, to }) => [key, to]));
  for (const line of sold) {
    const floorPct = next.get(floorKey(line.category, line.tier));
    if (floorPct === undefined) continue;
    const fate = heldTo(line, floorPct);
    if (!fate) continue;
    const { key, quoteId, customer, item, qty, cost, price } = line;
    const at = fate === "stops" ? price : wantedPrice(line)!;
    impact[fate === "stops" ? "stopped" : "passed"].push({
      key,
      href: `/quotes/${quoteId}`,
      customer,
      item,
      qty,
      price: at,
      marginPct: marginPct(at, cost),
      floorPct,
      money: roundCents((fate === "stops" ? priceForMargin(cost, floorPct) - price : price - at) * qty),
    });
  }
  return biggestFirst(impact);
}

function biggestFirst({ stopped, passed }: Impact): Impact {
  const byMoney = (a: Shift, b: Shift) => b.money - a.money || a.key.localeCompare(b.key);
  return { stopped: stopped.sort(byMoney), passed: passed.sort(byMoney) };
}

export const moneyIn = (shifts: Shift[]): number =>
  roundCents(shifts.reduce((sum, { money }) => sum + money, 0));

/** What the floors have been worth: prices they held, and the ones a manager let go under them. */
export function floorsAtWork(sold: Sold[]): { held: number; kept: number; allowed: number; givenUp: number } {
  const held = sold.filter(({ asked }) => asked !== null);
  const allowed = sold.filter((line) => line.allowed);
  const total = (lines: Sold[], of: (line: Sold) => number) => roundCents(lines.reduce((sum, line) => sum + of(line), 0));
  return {
    held: held.length,
    kept: total(held, ({ price, asked, qty }) => (price - asked!) * qty),
    allowed: allowed.length,
    givenUp: total(allowed, ({ cost, floorPct, price, qty }) => Math.max(0, priceForMargin(cost, floorPct) - price) * qty),
  };
}
