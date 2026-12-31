import { count, moneyCompact, moneyWhole, percentWhole, plural } from "@/lib/format";
import { calculate, payback, rounded, type FieldId, type PartId, type RoiInputs } from "@/lib/roi";
import { fieldValue } from "@/lib/roi-fields";

/**
 * The model in words, step by step, with the reader's numbers in it. The page,
 * the business case and the spreadsheet all print these, so they cannot drift.
 */

/** Plain words, or a number the reader can change. */
export type Token = string | { field: FieldId; text: string };

export interface Step {
  /** "40 requests a day × 250 working days" */
  of: Token[];
  /** "10,000 requests a year" */
  gives: string;
}

export interface Part {
  id: PartId;
  title: string;
  /** What it is, in one line. */
  claim: string;
  steps: Step[];
  /** Rounded for display. */
  value: number;
}

/** Small counts keep a decimal, so that the next step still works out. */
const amount = (value: number, one: string) => {
  const said = value >= 100 || Number.isInteger(value) ? count(value) : String(Number(value.toFixed(1)));
  return `${said} ${said === "1" ? one : `${one}s`}`;
};

/** Up to two decimals: a product of two one-decimal inputs is exact at that. */
const minutes = (value: number) => `${Number(value.toFixed(2))} min`;

export const plainText = (tokens: Token[]): string =>
  tokens.map((token) => (typeof token === "string" ? token : token.text)).join("");

export function workings(inputs: RoiInputs): Part[] {
  const result = calculate(inputs);
  const shown = rounded(result);
  const { hours, first, margin } = result;
  const my = (field: FieldId, unit = ""): Token => ({ field, text: fieldValue(field, inputs[field]) + unit });
  const requests = plural(Math.round(result.requests), "request");

  const half = (full: number, value: number): Step[] =>
    inputs.cautious
      ? [{ of: [`Cautious setting: half of ${moneyWhole(full)}`], gives: moneyWhole(value) }]
      : [];
  /** Said as a step, so that a part never ends on one figure and shows another. */
  const rounding = (value: number, to: number): Step[] =>
    Math.round(value) === to
      ? []
      : [{ of: [`Rounded to the nearest ${moneyWhole(shown.step)}`], gives: moneyWhole(to) }];

  return [
    {
      id: "hours",
      title: "Hours given back",
      claim: `${plural(Math.round(hours.hours), "hour")} a year of looking up, checking and typing`,
      value: shown.hours,
      steps: [
        {
          of: [my("requestsPerDay"), inputs.requestsPerDay === 1 ? " request a day × " : " requests a day × ", my("workingDays"), " working days"],
          gives: `${requests} a year`,
        },
        {
          of: [my("linesPerRequest"), inputs.linesPerRequest === 1 ? " line × " : " lines × ", my("minutesPerLine"), " a line by hand"],
          gives: `${minutes(hours.byHand)} a request`,
        },
        {
          of: [`${minutes(hours.byHand)} − `, my("minutesPerRequest"), " with OrderDesk"],
          gives: `${minutes(hours.saved)} saved`,
        },
        {
          of: [`${requests} × ${minutes(hours.saved)} ÷ 60`],
          gives: amount(hours.hours, "hour"),
        },
        {
          of: [`${amount(hours.hours, "hour")} × `, my("hourlyCost"), " an hour"],
          gives: moneyWhole(hours.value),
        },
        ...rounding(hours.value, shown.hours),
      ],
    },
    {
      id: "first",
      title: "Quotes won by answering first",
      claim: `${amount(first.orders, "more order")} a year, at your usual margin`,
      value: shown.first,
      steps: [
        {
          of: [`${requests} × `, my("lostToFaster"), " lost to a faster answer"],
          gives: amount(first.late, "request"),
        },
        {
          of: [`${amount(first.late, "request")} × `, my("winRate"), ", your usual win rate"],
          gives: amount(first.orders, "order"),
        },
        {
          of: [`${amount(first.orders, "order")} × `, my("averageOrder"), " an order"],
          gives: `${moneyWhole(first.sales)} in sales`,
        },
        {
          of: [`${moneyWhole(first.sales)} × `, my("grossMargin"), " gross margin"],
          gives: moneyWhole(first.full),
        },
        ...half(first.full, first.value),
        ...rounding(first.value, shown.first),
      ],
    },
    {
      id: "margin",
      title: "Margin kept",
      claim: `${moneyWhole(margin.under)} of today's sales no longer sold under your floor`,
      value: shown.margin,
      steps: [
        {
          of: [`${requests} × `, my("winRate"), " you win today"],
          gives: amount(margin.orders, "order"),
        },
        {
          of: [`${amount(margin.orders, "order")} × `, my("averageOrder"), " an order"],
          gives: `${moneyWhole(margin.sales)} in sales`,
        },
        {
          of: [`${moneyWhole(margin.sales)} × `, my("linesUnderFloor"), " sold under your floor"],
          gives: moneyWhole(margin.under),
        },
        {
          of: [`${moneyWhole(margin.under)} × `, my("pointsLost"), " lost"],
          gives: moneyWhole(margin.full),
        },
        ...half(margin.full, margin.value),
        ...rounding(margin.value, shown.margin),
      ],
    },
  ];
}

/* ------------------------------------------------------------------ */
/* The price                                                           */
/* ------------------------------------------------------------------ */

export type PriceView =
  | {
      entered: false;
      /** The most a month that would still pay for itself: with everything, and on the hours alone. null when it comes to nothing. */
      most: string | null;
      onHours: string | null;
      words: string;
    }
  | {
      entered: true;
      monthly: string;
      yearly: string;
      /** What is left of the total, or short of it. */
      pays: boolean;
      net: string;
      words: string;
    };

const AT_NO_PRICE = "On these numbers OrderDesk would not pay for itself at any price.";

/** What a price does to the answer or, until there is one, what price the answer would bear. */
export function priceView(inputs: RoiInputs): PriceView {
  const shown = rounded(calculate(inputs));
  const paid = payback(inputs);
  if (!paid) {
    const monthly = (yearly: number) => {
      const most = Math.floor(yearly / 12 / 50) * 50;
      return most > 0 ? moneyWhole(most) : null;
    };
    const [most, onHours] = [monthly(shown.total), monthly(shown.hours)];
    return {
      entered: false,
      most,
      onHours,
      words: most
        ? `No price entered yet. If all of this came true, anything under ${most} a month would pay for itself${onHours ? `, or ${onHours} on the hours alone` : ""}.`
        : AT_NO_PRICE,
    };
  }
  const net = shown.total - Math.round(paid.yearly);
  const pays = net >= 0;
  return {
    entered: true,
    monthly: moneyWhole(inputs.monthlyPrice!),
    yearly: moneyWhole(paid.yearly),
    pays,
    net: moneyWhole(Math.abs(net)),
    words: pays
      ? `The year is paid for after ${plural(Math.ceil(paid.days), "working day")}. ${percentWhole(paid.needed)} of the total has to come true to break even.`
      : shown.total < 12
        ? AT_NO_PRICE
        : `At this price it does not pay for itself with these numbers. It would at ${moneyWhole(Math.floor(shown.total / 12))} a month.`,
  };
}

/** The quickest way to catch a wrong input: what the numbers say about the reader's own books. */
export function booksCheck(inputs: RoiInputs): string {
  const { orders, sales } = calculate(inputs).margin;
  return `These numbers mean ${plural(Math.round(orders), "order")} and ${moneyCompact(sales)} a year from requests you quote. If that is far off, fix the average order or the win rate first.`;
}

/** Costs and gains left out on purpose, and which way each would push the total. */
export const NOT_COUNTED: { text: string; effect: "up" | "down" }[] = [
  {
    text: "Hours are only money if you use them. If not, count that part as zero.",
    effect: "down",
  },
  {
    text: "Picking, delivering and collecting on the extra orders.",
    effect: "down",
  },
  {
    text: "Setting up, and a few slow days while people get used to it.",
    effect: "down",
  },
  {
    text: "A customer who walks away when a price is held at your floor.",
    effect: "down",
  },
  { text: "Wrong parts shipped, credits and return trips avoided. We have no number we would stand behind.", effect: "up" },
  { text: "Substitutes that keep a line on the quote when the item asked for is short.", effect: "up" },
];
