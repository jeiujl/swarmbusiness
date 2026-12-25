import type { BookIndex } from "@/lib/book";
import { accountName } from "@/lib/inbox-filters";
import { workingOrder } from "@/lib/order";
import { marginPct, marginStatus, priceForMargin, roundCents } from "@/lib/pricing";
import type { OpenOrder } from "@/lib/store";
import type { MarginRules, Quote, QuoteLine, Tier, WorkingLine } from "@/lib/types";

/**
 * What a change to costs or floors does to work that is already on the desk and
 * to quotes that already went out. Pure: nothing is changed by asking.
 */

const isOpen = ({ work, order }: OpenOrder): boolean =>
  !work.approved && !work.setAside && order.lines.length > 0;

/** Under its floor, and nobody has allowed that. */
const isStopped = ({ removed, issues }: WorkingLine): boolean =>
  !removed && issues.some(({ code, severity }) => severity === "stop" && (code === "below-floor" || code === "below-cost"));

/* ------------------------------------------------------------------ */
/* New costs                                                           */
/* ------------------------------------------------------------------ */

interface LineBefore {
  skuId: string | null;
  cost: number;
  marginPct: number;
  stopped: boolean;
}

/** How the lines on open orders stood, by "RFQ-2050:L3". */
export type Snapshot = ReadonlyMap<string, LineBefore>;

const keyOf = (open: OpenOrder, line: WorkingLine) => `${open.doc.id}:${line.id}`;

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
}

export interface CostImpact {
  /** Lines the new costs put under their floor, the most money first. */
  stopped: MovedLine[];
  /** Lines that were under it and are not any more. */
  freed: number;
  /** Lines that had no item and now have one. */
  found: MovedLine[];
  /** Open orders with a line whose cost moved. */
  orders: number;
  /** How much more those lines cost us than before. Below zero when it is less. */
  cost: number;
}

/** What new costs did to the orders that are still open. */
export function impactOfCosts(before: Snapshot, orders: (OpenOrder | null)[]): CostImpact {
  const impact: CostImpact = { stopped: [], freed: 0, found: [], orders: 0, cost: 0 };
  for (const open of orders) {
    if (!open || !isOpen(open)) continue;
    let moved = false;
    for (const line of open.order.lines) {
      const key = keyOf(open, line);
      const then = before.get(key);
      if (!then || !line.sku || line.removed) continue;
      const short = roundCents(((line.price?.floorPrice ?? 0) - line.unitPrice) * line.qty);
      const entry: MovedLine = { key, open, line, was: then.marginPct, short };
      if (!then.skuId) impact.found.push(entry);
      if (isStopped(line) && !then.stopped) impact.stopped.push(entry);
      if (then.stopped && !isStopped(line)) impact.freed += 1;
      if (then.skuId === line.sku.id && line.sku.cost !== then.cost) {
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

export interface Shift {
  key: string;
  /** Where to read more: "/rfq/RFQ-2050" or "/quotes/Q-1042". */
  href: string;
  customer: string;
  item: string;
  qty: number;
  /** The price it was, or is, about to go out at. */
  price: number;
  marginPct: number;
  /** The floor it would be held to. */
  floorPct: number;
  /** Gained by raising it to the new floor, or given up by letting it pass. */
  money: number;
}

export interface Impact {
  /** Prices the draft would stop that pass today. */
  stopped: Shift[];
  /** Prices the draft would let through that are stopped today. */
  passed: Shift[];
}

/** What draft floors would do to orders that are still open. */
export function impactOnOrders(orders: (OpenOrder | null)[], draft: MarginRules): Impact {
  const impact: Impact = { stopped: [], passed: [] };
  for (const open of orders) {
    if (!open || !isOpen(open)) continue;
    const { doc, result, work, ctx, order } = open;
    const then = workingOrder(result, work.decisions, { ...ctx, rules: draft });
    order.lines.forEach((now, i) => {
      const next = then.lines[i];
      const [was, will] = [isStopped(now), isStopped(next)];
      if (was === will || !next.sku) return;
      const floor = (will ? next : now).price!.floorPrice;
      impact[will ? "stopped" : "passed"].push({
        key: `${doc.id}:${now.id}`,
        href: `/rfq/${doc.id}`,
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

/** What the customer had asked for or paid last, before we held the price. */
const offeredOn = ({ unitPrice, recovered, qty }: QuoteLine): number => unitPrice - recovered / qty;

const isUnder = (price: number, cost: number, floorPct: number): boolean => {
  const status = marginStatus(marginPct(price, cost), floorPct);
  return status === "below-floor" || status === "below-cost";
};

const categoryOf = (line: QuoteLine, book: BookIndex) => line.category ?? book.sku(line.skuId)?.category ?? null;

/** What draft floors would have done to quotes that went out from a day on. */
export function impactOnQuotes(
  quotes: Quote[],
  current: MarginRules,
  draft: MarginRules,
  book: BookIndex,
  since: Date,
): Impact {
  const impact: Impact = { stopped: [], passed: [] };
  const from = since.toISOString();
  for (const quote of quotes) {
    if (quote.createdAt < from) continue;
    const tier: Tier = book.customer(quote.customer.id)?.tier ?? "counter";
    for (const line of quote.lines) {
      const category = categoryOf(line, book);
      if (!category || line.qty === 0) continue;
      const [today, next] = [line.floorPct ?? current[category].floor[tier], draft[category].floor[tier]];
      if (today === next) continue;
      const { cost, qty, unitPrice } = line;
      const shift = (price: number, money: number): Shift => ({
        key: `${quote.id}:${line.position}`,
        href: `/quotes/${quote.id}`,
        customer: quote.customer.name,
        item: line.mpn,
        qty,
        price,
        marginPct: marginPct(price, cost),
        floorPct: next,
        money: roundCents(money),
      });
      if (next > today && !isUnder(unitPrice, cost, today) && isUnder(unitPrice, cost, next)) {
        impact.stopped.push(shift(unitPrice, (priceForMargin(cost, next) - unitPrice) * qty));
      }
      const offered = offeredOn(line);
      if (next < today && line.recovered > 0 && isUnder(offered, cost, today) && !isUnder(offered, cost, next)) {
        impact.passed.push(shift(offered, line.recovered));
      }
    }
  }
  return biggestFirst(impact);
}

function biggestFirst({ stopped, passed }: Impact): Impact {
  const byMoney = (a: Shift, b: Shift) => b.money - a.money || a.key.localeCompare(b.key);
  return { stopped: stopped.sort(byMoney), passed: passed.sort(byMoney) };
}

export const moneyIn = (shifts: Shift[]): number => roundCents(shifts.reduce((sum, { money }) => sum + money, 0));
