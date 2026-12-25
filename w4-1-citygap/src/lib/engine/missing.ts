import { CATEGORIES, USES } from "../catalog";
import { integer, money, percent, sqft } from "../format";
import type { Business, CategoryModel, MissingBusiness, UseId } from "../types";
import type { Assumptions, UseAssumptions } from "./assumptions";
import { clamp, ratio, sum } from "./math";
import { fullStoreSalesPsf } from "./storefront";
import { businessCapacity, competitionWith } from "./supply";

/** An existing shop that takes some of the spending a business type is after. */
export interface RoomRival {
  business: Business;
  /** Yearly sales it can handle. */
  capacity: number;
  /** 1 competes head to head. */
  directness: number;
}

/**
 * Room for new shops of one type in a neighborhood. It counts only that type's own part of the
 * category: a neighborhood short of restaurants is not necessarily short of coffee shops.
 */
export interface Room {
  use: UseId;
  /** Yearly spending with this business type, close to home. */
  demand: number;
  rivals: RoomRival[];
  /** What the shops already here can serve of it. */
  served: number;
  /** What is left, and never more than the whole category has left. */
  winnable: number;
  /** Yearly sales of a full store of the usual size. */
  storeSales: number;
  /** How many of those stores the winnable spending would fill, not rounded. */
  stores: number;
}

export function measureRoom(row: CategoryModel, local: Business[], assumptions: Assumptions): Room {
  const { use } = CATEGORIES[row.category];
  const settings = assumptions.uses[use];
  const rivals = local
    .map((business) => ({
      business,
      capacity: businessCapacity(business, assumptions),
      directness: competitionWith({ assumptions }, use, business),
    }))
    .filter(({ directness }) => directness > 0);
  const demand = row.demand * row.localShare * settings.shareOfCategory;
  const served = sum(rivals.map(({ capacity, directness }) => capacity * directness));
  const winnable = clamp(demand - served, 0, row.recoverable);
  const storeSales = salesOf(settings, settings.size.ideal);
  return { use, demand, rivals, served, winnable, storeSales, stores: ratio(winnable, storeSales) };
}

/**
 * Business types with enough spending left over to fill the smallest store of their kind, those with
 * room for the most stores first.
 */
export function missingBusinesses(
  rows: CategoryModel[],
  local: (category: CategoryModel["category"]) => Business[],
  assumptions: Assumptions,
): MissingBusiness[] {
  return rows
    .filter((row) => row.recoverable > 0 && row.status !== "saturated")
    .map((row) => ({ row, room: measureRoom(row, local(row.category), assumptions) }))
    .filter(({ room: { use, winnable } }) => {
      const settings = assumptions.uses[use];
      return winnable >= salesOf(settings, settings.size.min);
    })
    .sort((a, b) => b.room.stores - a.room.stores || b.room.winnable - a.room.winnable)
    .map(({ row, room }) => ({
      use: room.use,
      category: row.category,
      recoverable: room.winnable,
      stores: Math.floor(room.stores),
      leakage: row.leakage,
      score: row.score.total,
      reason: missingReason(room, assumptions),
    }));
}

function salesOf(settings: UseAssumptions, squareFeet: number): number {
  return squareFeet * fullStoreSalesPsf(settings, squareFeet);
}

/** Past this many, the count says more about the model than about the street, so it is not shown. */
export const MOST_STORES_NAMED = 10;

function missingReason(room: Room, { uses, competitors }: Assumptions): string {
  const { use, demand, winnable } = room;
  const { plural, rival, rivalPlural } = USES[use];
  const rivals = room.rivals.filter(({ directness }) => directness >= competitors.namedFrom).length;
  const served = percent(1 - ratio(winnable, demand));
  const need = `People here would spend about ${money(demand)} a year at local ${plural}`;
  const enough = enoughFor(room, sqft(uses[use].size.ideal));
  if (rivals > 0) {
    const shops = rivals === 1 ? `one ${rival}` : `${integer(rivals)} ${rivalPlural}`;
    return `${need}, and the ${shops} here can serve ${served} of it. The other ${money(winnable)} is enough for ${enough}.`;
  }
  return served === "0%"
    ? `${need}, and there is no ${rival} yet. That is enough for ${enough}.`
    : `${need}, and there is no ${rival} yet. Other shops can serve ${served} of it, which leaves ${money(winnable)}, enough for ${enough}.`;
}

function enoughFor({ use, stores }: Room, usualSize: string): string {
  const { phrase, plural } = USES[use];
  const whole = Math.floor(stores);
  if (whole < 1) return `${phrase} smaller than the usual ${usualSize}`;
  if (whole === 1) return `${phrase} of ${usualSize}`;
  const count =
    whole > MOST_STORES_NAMED ? `more than ${integer(MOST_STORES_NAMED)}` : integer(whole);
  return `${count} ${plural} of ${usualSize}`;
}
