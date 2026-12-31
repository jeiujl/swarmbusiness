import { quantity, unitMoney } from "@/lib/format";
import type { ExceptionTerms } from "@/lib/types";
import { byUnit } from "@/lib/units-sold";

/**
 * What a manager's yes to a price under the floor covers: the line the manager saw,
 * and anything better for us. Orders and quotes both ask here, on the screens and on
 * the server, so a yes is worth the same wherever it is used.
 */

interface Seen extends ExceptionTerms {
  /** Maker and number of a part to be bought in, which has no item id of ours. */
  part?: string;
}

/** A line at a price, for an account. */
export interface Offer extends Seen {
  unitPrice: number;
}

/** Less than a hundredth of a cent is no difference in price. */
const SAME = 0.00005;

/**
 * Why a yes does not cover a line, in plain words, or null when it does. seen is what
 * the manager saw. Without anything on file about that, only the price can be compared.
 */
export function beyond({ by, price, seen }: { by: string; price: number; seen?: Seen }, now: Offer): string | null {
  const allowed = `${by} allowed ${unitMoney(price)}`;
  if (seen && (now.skuId !== seen.skuId || now.part !== seen.part)) return `${allowed} for another item.`;
  if (seen && now.customerId !== seen.customerId) return `${allowed} for another account.`;
  if (seen?.uom !== undefined && now.uom !== seen.uom) return `${allowed} ${byUnit(seen.uom)}. This is ${now.uom ? byUnit(now.uom) : "by another unit"}.`;
  if (now.unitPrice < price - SAME) return `${allowed}. This is ${unitMoney(now.unitPrice)}.`;
  if (!seen) return null;
  if (now.qty > seen.qty) return `${allowed} for ${quantity(seen.qty)}. This is ${quantity(now.qty)}.`;
  if (now.cost > seen.cost + SAME) return `${allowed} when it cost us ${unitMoney(seen.cost)}. It now costs ${unitMoney(now.cost)}.`;
  if (now.floorPrice > seen.floorPrice + SAME) return `${allowed} when our floor was ${unitMoney(seen.floorPrice)}. It is now ${unitMoney(now.floorPrice)}.`;
  return null;
}
