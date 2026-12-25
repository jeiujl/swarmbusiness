import type { SortKey } from "@/lib/report/leaderboard-view";

export interface Column {
  key: SortKey;
  heading: string;
  /** Figures are right-aligned. */
  numeric: boolean;
  /** What the figure means, shown on hover. */
  hint?: string;
}

export const COLUMNS: Column[] = [
  { key: "place", heading: "Rank", numeric: true, hint: "Place in the city by opportunity score" },
  { key: "storefront", heading: "Storefront", numeric: false },
  { key: "neighborhood", heading: "Neighborhood", numeric: false },
  { key: "use", heading: "Business type", numeric: false },
  {
    key: "opportunity",
    heading: "Opportunity score",
    numeric: false,
    hint: "0 to 100, from the fit with the storefront and what the neighborhood is missing",
  },
  {
    key: "sales",
    heading: "Sales a year",
    numeric: true,
    hint: "Modeled range, sorted by its middle",
  },
  {
    key: "unmet",
    heading: "Unmet spending won",
    numeric: true,
    hint: "The part of these sales that shops nearby do not serve today",
  },
  {
    key: "payback",
    heading: "Payback, months",
    numeric: true,
    hint: "How long this business takes to earn back its fit-out",
  },
  {
    key: "rentShare",
    heading: "Rent share of sales",
    numeric: true,
    hint: "Total rent as a share of modeled sales",
  },
  {
    key: "rentUplift",
    heading: "Rent uplift",
    numeric: true,
    hint: "The highest net rent this business can pay, compared with the asking rent",
  },
];
