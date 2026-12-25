import { money, number } from "@/lib/format";
import { type RoiResult, type RoiTerms, sayRate } from "@/lib/roi";
import type { Lexicon, Prospect, RoiInputs, VerticalId } from "@/lib/types";
import { FIELDS, type RoiField } from "./roi-fields";

/* Gains are cut, costs are lifted. Nothing on this page rounds in our favour. */
const down = (value: number, places = 0) => {
  const scale = 10 ** places;
  return Math.floor(value * scale + 1e-6) / scale;
};

const LARGE: readonly [size: number, word: string][] = [
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
];

/** Every dollar up to seven figures, then words: "$12.4 million". */
export function gain(value: number): string {
  const size = Math.abs(value);
  const large = LARGE.find(([unit]) => size >= unit * (unit === 1e6 ? 10 : 1));
  if (!large) return money(down(value));
  return `${value < 0 ? "-" : ""}$${down(size / large[0], 2)} ${large[1]}`;
}

/** What comes back for one dollar of plan, to the cent: "$13.58". */
export function perDollar(multiple: number): string {
  return multiple >= 100 ? gain(multiple) : `$${down(multiple, 2).toFixed(2)}`;
}

/** A running count on the tape: "86.4", "6.22". Nobody argues with the third decimal. */
export function tapeCount(value: number): string {
  const places = value >= 100 ? 1 : value >= 1 ? 2 : 3;
  return down(value, places).toLocaleString("en-US", { maximumFractionDigits: 3 });
}

export function fieldText(field: RoiField, value: number): string {
  const { kind } = FIELDS[field];
  if (kind === "money") return money(value);
  return kind === "percent" ? `${value}%` : number(value);
}

/**
 * "5 days of profit", because the first job takes longer than that to come in. Months
 * once days stop meaning anything.
 */
export function paybackText(days: number): string {
  if (days <= 1) return "1 day of profit";
  if (days <= 60) return `${days} days of profit`;
  return `${number(Math.ceil(days / (365 / 12)))} months`;
}

interface TradeWords {
  leadsHint: string;
  closeHint: string;
  /** What `avgTicket` is here. */
  ticket: string;
  ticketHint: string;
  margin: string;
  marginHint: string;
  /** What this trade calls the money that is left. */
  profit: string;
  /** Where the money comes in long after the work is won, or a month at a time. */
  pace: (Pick<RoiTerms, "lagMonths" | "spreadMonths"> & { note: string }) | null;
  /** What this trade has to be told before it believes the answer. */
  caveat: string | null;
  /** The same thing in a text message. */
  recapCaveat: string | null;
}

export const TRADE_WORDS: Record<VerticalId, TradeWords> = {
  roofing: {
    leadsHint: "Calls, texts and web forms",
    closeHint: "Of the people you get talking",
    ticket: "Average job",
    ticketHint: "Replacements and service calls",
    margin: "Gross margin",
    marginHint: "After materials, labor and commission",
    profit: "gross profit",
    pace: null,
    caveat: null,
    recapCaveat: null,
  },
  medspa: {
    leadsHint: "Calls, texts, web forms and Instagram",
    closeHint: "Who show up, and pay for something",
    ticket: "Average first visit",
    ticketHint: "What a new patient spends that day",
    margin: "Gross margin",
    marginHint: "After product, provider pay, card fees",
    profit: "gross profit",
    pace: null,
    caveat: "First visits only. Anyone who comes back is on top of this and not counted here.",
    recapCaveat: "That's first visits only, nothing for people who come back.",
  },
  "injury-law": {
    leadsHint: "Every inquiry, wanted or not",
    closeHint: "Cases you want, and that sign",
    ticket: "Average fee per case",
    ticketHint: "Your fee, not what the case settles for",
    margin: "Margin before owner pay",
    marginHint: "After staff, marketing and case costs",
    profit: "margin before owner pay",
    pace: { lagMonths: 14, note: "paid as cases settle" },
    caveat:
      "A signed case is not money this month. The chart counts each fee when it arrives, about 14 months after signing.",
    recapCaveat: "Fees come in when the cases settle, so figure about 14 months out.",
  },
  "auto-body": {
    leadsHint: "Every new opportunity, any channel",
    closeHint: "Of the people you get talking",
    ticket: "Average repair order",
    ticketHint: "Insurance and customer-pay together",
    margin: "Gross margin",
    marginHint: "After parts, labor, paint and sublet",
    profit: "gross profit",
    pace: null,
    caveat: null,
    recapCaveat: null,
  },
  cleaning: {
    leadsHint: "Sales inquiries only, not job seekers",
    closeHint: "Qualified, walked and signed",
    ticket: "Average contract, first year",
    ticketHint: "With one-time jobs averaged in",
    margin: "Gross margin",
    marginHint: "After wages, payroll taxes and supplies",
    profit: "gross profit",
    pace: { spreadMonths: 12, note: "once a year of contracts is running" },
    caveat:
      "Contracts start one at a time and bill by the month. The chart counts the money as it comes in, so the first year brings in about half.",
    recapCaveat: "Contracts start one at a time, so figure about half that in the first year.",
  },
};

/** Everything a sentence about the result needs to know about the trade. */
export interface Trade {
  id: VerticalId;
  words: Pick<Lexicon, "win" | "winPlural">;
}

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** One sentence with the answer. It has to work when the answer is no. */
export function answerSentence(roi: RoiResult, { id, words }: Trade): string {
  const { profit, pace } = TRADE_WORDS[id];
  if (roi.wins === 0) return "On these numbers nothing comes back, so nothing pays for the plan.";
  const wins = capital(sayRate(roi.wins, `more ${words.win}`, `more ${words.winPlural}`));
  const what = `in ${profit}${pace ? `, ${pace.note}` : ""}`;
  /* "One job every five months, worth $73" would read as the price of the job. */
  const answer = wins.endsWith(" a month")
    ? `${wins}, worth ${gain(roi.grossProfit)} ${what}.`
    : `${wins}. That averages ${gain(roi.grossProfit)} a month ${what}.`;
  return roi.net >= 0 ? answer : `${answer} It does not cover the plan.`;
}

/** "one job every two months": what the plan has to bring in to pay for itself. Null when nothing could. */
export function breakEvenText(roi: RoiResult, { words }: Trade): string | null {
  if (!roi.breakEvenWins) return null;
  return sayRate(roi.breakEvenWins, words.win, words.winPlural, "up").replace(/^about /, "");
}

/** Cut to two figures, the way people write money in a text: $6,749 becomes $6,700. */
function roughly(value: number): string {
  if (value < 100) return gain(value);
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return gain(Math.floor(value / step) * step);
}

/** Reads like a text the caller would type, because that is what they will send. */
export function recapText({
  inputs,
  roi,
  setup,
  trade,
  prospect,
}: {
  inputs: RoiInputs;
  roi: RoiResult;
  setup: number;
  trade: Trade;
  prospect: Pick<Prospect, "contact" | "callerName">;
}): string {
  const { words } = trade;
  const { profit, recapCaveat } = TRADE_WORDS[trade.id];
  const to = prospect.contact.trim().split(/\s+/)[0];
  const from = prospect.callerName.trim();
  const cost = `${money(inputs.planMonthly)} a month${setup > 0 ? `, plus ${money(setup)} once to set up` : ""}`;
  const breakEven = breakEvenText(roi, trade);
  const outcome =
    roi.net >= 0 && roi.wins > 0
      ? [
          `that's ${sayRate(roi.wins, `more ${words.win}`, `more ${words.winPlural}`)}, roughly ${roughly(roi.grossProfit)} a month in ${profit}.`,
          recapCaveat,
          `The plan is ${cost}.`,
        ]
      : [
          `it doesn't cover the plan, which is ${cost}.`,
          breakEven && `You'd need ${breakEven} for that.`,
        ];
  const sentences = [
    `${to ? `Hi ${to}` : "Hi"}, here's the math we did.`,
    `You get about ${number(inputs.monthlyLeads)} leads a month and miss ${inputs.missedPct}% of them.`,
    `If we win back ${inputs.recoveryPct}% of those and you close ${inputs.closePct}%,`,
    ...outcome,
    "It's an estimate from your numbers, not a promise, so change anything that looks off.",
  ];
  return `${sentences.filter(Boolean).join(" ")}${from ? `\n\n${from}` : ""}`;
}
