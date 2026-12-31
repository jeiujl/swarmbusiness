import { count, moneyWhole, plural } from "@/lib/format";
import type { FieldId, RoiInputs } from "@/lib/roi";
import { FIELD_IDS, fitted } from "@/lib/roi-fields";
import type { DeskMeasure } from "@/lib/roi-measure";

/**
 * Where every number starts, and why. A default is either measured from the
 * quotes on this desk, taken from a public table, or a round assumption that says
 * it is one.
 */

/** Public tables, read for this page. */
export const CITED = {
  pay: {
    short: "BLS, September 2026",
    label: "BLS, Employer Costs for Employee Compensation, September 2026, table 4",
    url: "https://www.bls.gov/news.release/archives/ecec_12162026.pdf",
  },
  margins: {
    short: "Census Bureau, 2022",
    label: "Census Bureau, Annual Wholesale Trade Survey 2022, table 4",
    url: "https://www2.census.gov/programs-surveys/awts/tables/2022revised/2022_awts_purchmarg_nomsbo_table4.xlsx",
  },
  firms: {
    short: "Census Bureau, 2022",
    label: "Census Bureau, Statistics of U.S. Businesses 2022, receipts size",
    url: "https://www2.census.gov/programs-surveys/susb/tables/2022/us_6digitnaics_rcptsize_2022.xlsx",
  },
} as const;

/** sample: measured too, but on the made-up quotes the demonstration comes with. */
export type SourceKind = "yours" | "measured" | "sample" | "public" | "assumed";

export interface Source {
  kind: SourceKind;
  note: string;
  cite?: (typeof CITED)[keyof typeof CITED];
}

export const SOURCE_LABEL: Record<SourceKind, string> = {
  yours: "Yours",
  measured: "Measured on this desk",
  sample: "Sample desk",
  public: "Public figure",
  assumed: "Our assumption",
};

/** Fewer quotes than this say too little to base a year on. */
const ENOUGH_QUOTES = 5;

export type StartId = "counter" | "regional" | "house";

interface Start {
  id: StartId;
  label: string;
  /** Who it describes, for the note under the choice. */
  about: string;
  values: Partial<Record<FieldId, number>>;
}

/** Where the sizes differ. Everything else comes from the desk or from BASE. */
export const STARTS: Start[] = [
  {
    id: "counter",
    label: "Small counter",
    about: "One branch, about $5M a year, two or three people quoting.",
    values: { requestsPerDay: 12, linesPerRequest: 5, averageOrder: 450, grossMargin: 31, winRate: 45, lostToFaster: 4 },
  },
  {
    id: "regional",
    label: "Regional",
    about: "Three branches, about $20M a year, like the sample company on this desk.",
    values: { requestsPerDay: 40, lostToFaster: 5 },
  },
  {
    id: "house",
    label: "Larger house",
    about: "Eight or so branches, about $50M a year, bigger jobs and thinner prices.",
    values: { requestsPerDay: 110, linesPerRequest: 11, averageOrder: 1150, grossMargin: 26, winRate: 30, lostToFaster: 6 },
  },
];

export const startOf = (id: StartId): Start => STARTS.find((start) => start.id === id)!;

/** Used when a size says nothing about it and the desk has not measured it. */
const BASE: Record<FieldId, number> = {
  requestsPerDay: 40,
  linesPerRequest: 7,
  minutesPerLine: 2,
  minutesPerRequest: 3,
  hourlyCost: 37,
  averageOrder: 700,
  grossMargin: 28,
  winRate: 35,
  lostToFaster: 5,
  linesUnderFloor: 6,
  pointsLost: 4,
  workingDays: 250,
};

/** Read after the label, so none of them repeats that it is an assumption. */
const ASSUMED: Record<FieldId, string> = {
  requestsPerDay: "Count yesterday's emails and voicemails.",
  linesPerRequest: "Open five requests and count.",
  minutesPerLine: "Finding the item, checking stock and price, typing it in. Time one of your own.",
  minutesPerRequest: "Measured once this desk has quotes.",
  hourlyCost: "",
  averageOrder: "For a house this size, before tax and freight.",
  grossMargin: "The average is 27.5% in electrical goods and 32.3% in hardware, plumbing and heating.",
  winRate: "For a house this size.",
  lostToFaster: "We found no study we would trust. Of the last ten you lost, how many had already bought?",
  linesUnderFloor: "Last month's invoices will tell you.",
  pointsLost: "The same invoices will tell you.",
  workingDays: "52 weeks of five days, less ten holidays.",
};

/** An out-of-date price goes up to today's, which is more than the floor and more than we count. */
function pointsNote({ value, toFloor, sales }: DeskMeasure["held"]["onWon"]): string {
  const [counted, all] = [toFloor, value].map((part) => fitted("pointsLost", (part / sales) * 100));
  return `${moneyWhole(toFloor)} of ${moneyWhole(sales)} on won quotes, counted up to the floor only.${all > counted ? ` Out-of-date prices went up further, to today's: ${all} points in all.` : ""}`;
}

/** What the desk can answer by itself, and how it knows. Where there is a choice, the careful one. */
function measured(desk: DeskMeasure): Partial<Record<FieldId, { value: number; note: string }>> {
  const onFile = plural(desk.quotes, "quote");
  const { onWon } = desk.held;
  return {
    linesPerRequest: { value: desk.linesPerQuote, note: `The average of ${onFile}.` },
    minutesPerRequest: { value: desk.secondsAverage / 60, note: "The average, opening to approving." },
    averageOrder: {
      value: desk.valueMiddle,
      note: `The middle quote; average ${moneyWhole(desk.valueAverage)}.`,
    },
    grossMargin: { value: desk.marginPct * 100, note: `Across ${onFile}.` },
    ...(desk.won + desk.lost >= ENOUGH_QUOTES
      ? {
          winRate: {
            value: (desk.won / desk.quotes) * 100,
            note: `${count(desk.won)} won of ${count(desk.quotes)}, open ones included.`,
          },
        }
      : {}),
    // Held prices win less often than others, so only what was won counts.
    ...(desk.won >= ENOUGH_QUOTES && onWon.lines > 0
      ? {
          linesUnderFloor: {
            value: (onWon.sales / desk.wonSales) * 100,
            note: `By value, on won quotes: ${moneyWhole(onWon.sales)} of ${moneyWhole(desk.wonSales)}.`,
          },
          pointsLost: { value: (onWon.toFloor / onWon.sales) * 100, note: pointsNote(onWon) },
        }
      : {}),
  };
}

export interface Defaults {
  inputs: Record<FieldId, number>;
  sources: Record<FieldId, Source>;
}

/**
 * Every field's starting value for one size of house, with where it came from.
 * sample: there are made-up quotes among those the desk was measured on.
 */
export function defaultsFor(start: StartId, desk: DeskMeasure | null, sample = false): Defaults {
  const known = desk && desk.quotes >= ENOUGH_QUOTES ? measured(desk) : {};
  const sized = startOf(start).values;
  const inputs = {} as Record<FieldId, number>;
  const sources = {} as Record<FieldId, Source>;
  for (const id of FIELD_IDS) {
    const size = sized[id];
    const own = known[id];
    if (id === "hourlyCost") {
      inputs[id] = BASE[id];
      sources[id] = {
        kind: "public",
        note: "Office staff in wholesale trade cost $36.71 an hour with benefits. Senior inside sales costs more.",
        cite: CITED.pay,
      };
    } else if (size === undefined && own) {
      inputs[id] = fitted(id, own.value);
      sources[id] = { kind: sample ? "sample" : "measured", note: own.note };
    } else {
      inputs[id] = size ?? BASE[id];
      sources[id] = { kind: "assumed", note: ASSUMED[id], ...(id === "grossMargin" ? { cite: CITED.margins } : {}) };
    }
  }
  return { inputs, sources };
}

/** How many numbers still come from the sample desk. */
export const fromSample = (sources: Record<FieldId, Source>, isEdited: (id: FieldId) => boolean): number =>
  FIELD_IDS.filter((id) => sources[id].kind === "sample" && !isEdited(id)).length;

/** The numbers in force: what the reader entered, over what we started them with. */
export const withEdits = (defaults: Defaults, edits: Partial<RoiInputs>): RoiInputs => ({
  ...defaults.inputs,
  monthlyPrice: null,
  cautious: false,
  ...edits,
});
