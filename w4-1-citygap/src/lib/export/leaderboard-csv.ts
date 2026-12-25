import { FRONTAGE_LABELS, USES, VIABILITY_LABELS } from "../catalog";
import type { RankedRow } from "../report/leaderboard-view";
import { decimals, percentPoints, toCsv, whole, type CsvColumn } from "./csv";

const COLUMNS: CsvColumn<RankedRow>[] = [
  { header: "Rank", value: (row) => row.place },
  { header: "Storefront", value: (row) => row.address },
  { header: "Neighborhood", value: (row) => row.neighborhoodName },
  { header: "District", value: (row) => row.district },
  { header: "Business type", value: (row) => USES[row.use].label },
  { header: "Best fit for this storefront", value: (row) => row.isBestFit },
  { header: "Fit", value: (row) => VIABILITY_LABELS[row.viability] },
  { header: "Opportunity score (0 to 100)", value: (row) => decimals(row.opportunity, 1) },
  { header: "Fit score (0 to 100)", value: (row) => decimals(row.fitScore, 1) },
  { header: "Neighborhood score (0 to 100)", value: (row) => decimals(row.neighborhoodScore, 1) },
  { header: "Modeled sales, low (CAD per year)", value: (row) => whole(row.revenueLow) },
  { header: "Modeled sales, base (CAD per year)", value: (row) => whole(row.revenueBase) },
  { header: "Modeled sales, high (CAD per year)", value: (row) => whole(row.revenueHigh) },
  { header: "Visits (per open day)", value: (row) => whole(row.dailyVisits) },
  { header: "Unmet spending within reach (CAD per year)", value: (row) => whole(row.unmetSpend) },
  { header: "Unmet spending won (CAD per year)", value: (row) => whole(row.unmetCaptured) },
  { header: "Payback (months, blank if never)", value: (row) => decimals(row.paybackMonths, 1) },
  { header: "Rent share of sales (%)", value: (row) => percentPoints(row.rentRatio) },
  { header: "Rent uplift (%)", value: (row) => percentPoints(row.rentUplift) },
  { header: "Change in property value (CAD)", value: (row) => whole(row.valueUplift) },
  { header: "Fit-out cost (CAD)", value: (row) => whole(row.fitOutCost) },
  { header: "Unit size (sq ft)", value: (row) => whole(row.sqft) },
  { header: "Space leased (sq ft)", value: (row) => whole(row.leasedSqft) },
  {
    header: "Asking net rent (CAD per sq ft per year)",
    value: (row) => decimals(row.askingRentPsf, 2),
  },
  { header: "Days vacant", value: (row) => whole(row.daysVacant) },
  { header: "Frontage", value: (row) => FRONTAGE_LABELS[row.frontageType] },
  { header: "Storefront id", value: (row) => row.vacancyId },
];

/** The rows exactly as given, in the order given. `source` fills the last column of every record. */
export function leaderboardCsv(rows: RankedRow[], source: string): string {
  return toCsv([...COLUMNS, { header: "Data source", value: () => source }], rows);
}
