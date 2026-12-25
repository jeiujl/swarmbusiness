import type { UseSimulation } from "../types";
import { ratio } from "./math";

/** How a business does when sales come in low, as expected, or high. Rent and fit-out stay the same. */
export interface SalesCase {
  sales: number;
  visits: number;
  /** Infinity when there are no sales. */
  rentRatio: number;
  /** null when the fit-out is never repaid. */
  paybackMonths: number | null;
}

export type SalesCaseId = "low" | "base" | "high";

export function salesCases({
  revenue,
  rent,
  economics,
  fitOut,
  footTraffic,
}: UseSimulation): Record<SalesCaseId, SalesCase> {
  const at = (sales: number): SalesCase => {
    const cash = sales * economics.marginBeforeRent - rent.annual;
    return {
      sales,
      visits: footTraffic.total * ratio(sales, revenue.base),
      rentRatio: sales > 0 ? rent.annual / sales : Number.POSITIVE_INFINITY,
      paybackMonths: cash > 0 ? (fitOut.total / cash) * 12 : null,
    };
  };
  return { low: at(revenue.low), base: at(revenue.base), high: at(revenue.high) };
}
