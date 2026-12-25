import { BRANCH_BY_ID } from "@/data/company";
import { plural } from "@/lib/format";
import { checkStock, needsStandIn } from "@/lib/stock";
import type { BranchId, Sku, StockCheck, SubstituteGrade, SubstituteOffer } from "@/lib/types";

/** Finds something we have for something we are out of. */

const GRADE: Record<SubstituteGrade, number> = { direct: 0, equivalent: 1, upgrade: 2 };

export interface Wanted {
  sku: Sku;
  qty: number;
  branch: BranchId;
  needByDays: number | null;
  noSubs: boolean;
}

/** Counted the same way, so the quantity on the line stays right. */
const countsAlike = (a: Sku, b: Sku) => a.uom === b.uom && a.pack?.qty === b.pack?.qty && a.pack?.unit === b.pack?.unit;

/** Why the item itself will not do, in one plain sentence. */
function reasonFor({ sku, qty, branch }: Wanted, stock: StockCheck): string {
  const { city } = BRANCH_BY_ID[branch];
  if (stock.short === 0) return `${sku.mpn} is ${plural(stock.etaDays, "day")} away from ${city}, after the date they need it.`;
  if (stock.network === 0) return `${sku.mpn} is out at all three branches, with ${plural(sku.leadDays, "day")} of lead time.`;
  return `We have ${stock.network} of the ${qty} ${sku.mpn} across all branches, ${stock.short} short.`;
}

/** The best substitute for a line that cannot be filled in time, or null. */
export function substituteFor(wanted: Wanted, skuOf: (id: string) => Sku | undefined): SubstituteOffer | null {
  const { sku, qty, branch, needByDays, noSubs } = wanted;
  const own = checkStock({ sku, qty, branch, needByDays });
  if (!needsStandIn(own)) return null;
  const offers = sku.subs.flatMap((link) => {
    const other = skuOf(link.skuId);
    if (!other || !countsAlike(sku, other)) return [];
    const stock = checkStock({ sku: other, qty, branch, needByDays });
    // It has to be better than waiting for the real thing.
    if (needsStandIn(stock) && stock.etaDays >= own.etaDays) return [];
    return [{ link, stock }];
  });
  offers.sort(
    (a, b) =>
      Number(needsStandIn(a.stock)) - Number(needsStandIn(b.stock)) ||
      GRADE[a.link.grade] - GRADE[b.link.grade] ||
      a.stock.etaDays - b.stock.etaDays,
  );
  const best = offers[0]?.link;
  return best ? { ...best, reason: reasonFor(wanted, own), blocked: noSubs } : null;
}
