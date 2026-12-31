import { QUANTITY_BREAKS } from "@/data/margin-rules";
import type { MarginRules, MarginStatus, PriceBasis, PriceCheck, Sku, Tier } from "@/lib/types";

/** Within this many points above the floor, a price is flagged as thin. */
export const NEAR_FLOOR_POINTS = 0.02;

/**
 * From this many times our own price on, a price they wrote is a slip more often
 * than an offer: a point that moved, or what the whole row comes to.
 */
export const FAR_ABOVE = 1.5;

/** Guards against 0.1 + 0.2 style noise before rounding to cents. */
const EPSILON = 1e-9;

export const roundCents = (value: number): number => Math.round((value + EPSILON) * 100) / 100;

/** What we buy or sell by the hundred or the thousand costs fractions of a cent apiece. */
export const PRICE_DECIMALS = 4;

/** A unit price that somebody named, or that comes from one: $2,345 a thousand feet is $2.345 a foot. */
export const roundPrice = (value: number): number =>
  Math.round((value + EPSILON) * 10 ** PRICE_DECIMALS) / 10 ** PRICE_DECIMALS;

/**
 * The price a held one was held against. What it was worth is on file to the cent, so
 * this is the shortest price that is worth exactly that: 11.00, and not 11.0033.
 */
export function heldAgainst({ unitPrice, recovered, qty }: { unitPrice: number; recovered: number; qty: number }): number {
  const about = unitPrice - recovered / qty;
  const [cents, tenths] = [2, 3].map((digits) => Math.round(about * 10 ** digits) / 10 ** digits);
  return [cents, tenths].find((price) => roundCents((unitPrice - price) * qty) === recovered) ?? roundPrice(about);
}

/** Rounds up, so a price derived from a margin never lands under that margin. */
export const ceilCents = (value: number): number => Math.ceil(value * 100 - 1e-6) / 100;

/** Gross margin as a fraction of selling price. */
export function marginPct(price: number, cost: number): number {
  return price > 0 ? (price - cost) / price : -Infinity;
}

/** Selling price that yields a given gross margin. */
export function priceForMargin(cost: number, margin: number): number {
  return ceilCents(cost / (1 - margin));
}

export function quantityBreakPoints(extendedCost: number): number {
  return QUANTITY_BREAKS.find((b) => extendedCost >= b.minExtendedCost)?.pointsOff ?? 0;
}

export function marginStatus(margin: number, floor: number): MarginStatus {
  if (margin < 0) return "below-cost";
  if (margin < floor - EPSILON) return "below-floor";
  if (margin < floor + NEAR_FLOOR_POINTS - EPSILON) return "near-floor";
  return "healthy";
}

const isShort = (status: MarginStatus): boolean => status === "below-floor" || status === "below-cost";

/** They named this price, and it is too far above ours to go out without a word. */
export const isFarAbove = ({ basis, offered, own }: PriceCheck): boolean =>
  basis === "requested" && offered >= own * FAR_ABOVE - EPSILON;

export interface PriceInput {
  sku: Sku;
  qty: number;
  tier: Tier;
  rules: MarginRules;
  /** Price the contractor named. Wins over everything else. */
  requested?: number | null;
  /** Last price this account was invoiced for the item. */
  lastPaid?: number | null;
}

/**
 * Works out the price that would go out untouched, checks it against the floor,
 * and says what to charge instead when it falls short.
 *
 * A named price below the floor is countered at the floor: the smallest move
 * that protects margin. A stale last-paid price below the floor is replaced by
 * today's tier price, because the cost moved and nobody asked for the old one.
 */
export function checkPrice({ sku, qty, tier, rules, requested, lastPaid }: PriceInput): PriceCheck {
  const rule = rules[sku.category];
  const floorPct = rule.floor[tier];
  const targetPct = Math.max(floorPct, rule.target[tier] - quantityBreakPoints(sku.cost * qty));

  const floorPrice = priceForMargin(sku.cost, floorPct);
  const tierPrice = Math.max(floorPrice, priceForMargin(sku.cost, targetPct));

  const basis: PriceBasis =
    requested != null ? "requested" : lastPaid != null ? "last-paid" : "tier";
  const offered = roundPrice(requested ?? lastPaid ?? tierPrice);

  const offeredMargin = marginPct(offered, sku.cost);
  const status = marginStatus(offeredMargin, floorPct);
  const short = isShort(status);
  const recommended = short ? (basis === "last-paid" ? tierPrice : floorPrice) : offered;
  const isPaid = lastPaid != null && !isShort(marginStatus(marginPct(lastPaid, sku.cost), floorPct));

  return {
    basis,
    offered,
    own: isPaid ? roundPrice(lastPaid) : tierPrice,
    cost: sku.cost,
    tierPrice,
    floorPrice,
    targetPct,
    floorPct,
    marginPct: offeredMargin,
    status,
    recommended,
    exposure: roundCents(Math.max(0, recommended - offered) * qty),
  };
}
