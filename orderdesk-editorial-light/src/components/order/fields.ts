import { PRICE_DECIMALS } from "@/lib/pricing";
import type { Uom } from "@/lib/types";
import { qtyDecimals } from "@/lib/units-sold";

/** How a price for one and a count are typed, the same in every form. */

/** To the cent, and on to the hundredth of a cent for what is priced per hundred or thousand. */
export const PRICE_FIELD = { min: 0.0001, max: 999_999, step: 0.05, decimals: 2, maxDecimals: PRICE_DECIMALS, before: "$" };

/** Whole pieces, and parts of a foot or a pound. */
export const qtyField = (uom: Uom | undefined) => {
  const maxDecimals = qtyDecimals(uom);
  return { min: maxDecimals > 0 ? 0.01 : 1, max: 99_999, decimals: 0, maxDecimals };
};
