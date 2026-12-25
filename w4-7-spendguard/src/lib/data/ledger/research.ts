import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = [
  ...renewals(
    {
      key: "statista", agent: "research", vendor: "statista", category: "data",
      item: "Statista Starter account", itemKey: "statista-starter", amountCents: 199_00, currency: "EUR", cycle: "monthly",
      justification: "Monthly renewal. Strategy uses it for the quarterly lane outlook.",
    },
    [
      "2026-07-15 09:19", "2026-08-14 09:22", "2026-09-15 09:17",
      "2026-10-15 09:21", "2026-11-16 09:18", "2026-12-15 09:20",
    ],
  ),
  ...renewals(
    {
      key: "sonar", agent: "research", vendor: "freightwaves", category: "data",
      item: "FreightWaves SONAR, one seat", itemKey: "freightwaves-sonar", amountCents: 1_295_00, cycle: "monthly",
      justification: "Monthly renewal. Spot rates feed the Monday pricing sheet.",
    },
    [
      "2026-07-02 08:42", "2026-08-03 08:45", "2026-09-02 08:41",
      "2026-10-02 08:44", "2026-11-02 08:47", "2026-12-02 08:43",
    ],
  ),
];

const RATE_DIGEST = bills(
  {
    key: "openai-credits", agent: "research", vendor: "openai", category: "api-credits",
    item: "OpenAI API credits", itemKey: "openai-api-credits",
  },
  [
    {
      at: "2026-07-23 14:52", amountCents: 200_00,
      justification: "Summarizes 340 shipper interviews for the lane study.",
    },
    {
      at: "2026-09-10 14:47", amountCents: 200_00,
      justification: "$12 left. The weekly rate digest uses about $25 a week.",
    },
    {
      at: "2026-10-28 14:56", amountCents: 250_00,
      justification: "The digest covers Canadian lanes from November, so it costs a little more.",
    },
  ],
);

const ANALYST = { vendor: "upwork", category: "contractors" } as const;

const ORDERS = orders("research", [
  {
    key: "lane-study-1", at: "2026-09-15 10:24", ...ANALYST,
    item: "Freelance analyst, lane study, part 1 of 3", itemKey: "lane-study-part-1", amountCents: 1_450_00,
    justification: "Cleans two years of our own load data before the comparison starts.",
    verdicts: [
      approvedBy("marisol-vega", "2026-09-15 14:36", "Signed scope is on file: three parts at $1,450 each."),
    ],
  },
  {
    key: "lane-study-2", at: "2026-10-20 09:32", ...ANALYST,
    item: "Freelance analyst, lane study, part 2 of 3", itemKey: "lane-study-part-2", amountCents: 1_450_00,
    justification: "Elin accepted the 40 Canadian lanes on October 16.",
  },
  {
    key: "token-purchase", at: "2026-11-04 13:35",
    vendor: "coinwick", category: "crypto", item: "Tokens to pay a data seller", itemKey: "data-payment-tokens",
    amountCents: 300_00,
    justification: "A seller of port traffic data only takes payment in tokens.",
  },
  {
    key: "short-haul-rates", at: "2026-11-10 10:38",
    vendor: "laneglass", category: "data", item: "Short-haul lane rates, annual feed", itemKey: "short-haul-rate-feed",
    amountCents: 3_900_00, cycle: "annual",
    justification: "Daily rates for lanes under 250 miles, which are 40% of our loads.",
    verdicts: [
      deniedBy(
        "tobias-lindqvist", "2026-11-10 15:25",
        "We already pay for SONAR, and it has these lanes. Show me what is missing first.",
      ),
    ],
  },
  {
    key: "lane-study-3", at: "2026-11-18 11:02", ...ANALYST,
    item: "Freelance analyst, lane study, part 3 of 3", itemKey: "lane-study-part-3", amountCents: 1_450_00,
    justification: "Final part. The report and its spreadsheet were delivered on November 16.",
  },
  {
    key: "outlook-1", at: "2026-12-08 10:18", ...ANALYST,
    item: "Freelance analyst, 2027 outlook, part 1 of 2", itemKey: "outlook-2027-part-1", amountCents: 1_450_00,
    justification: "Same analyst as the lane study. The board sees the outlook on January 20.",
  },
  {
    key: "uk-shipper-survey", at: "2026-12-16 11:15",
    vendor: "northquill", category: "data", item: "UK shipper survey, winter 2026", itemKey: "uk-shipper-survey-2026",
    amountCents: 1_150_00, currency: "GBP",
    justification: "Two customers asked for quotes to Felixstowe, and we have no UK rates.",
  },
]);

export const RESEARCH: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...RATE_DIGEST, ...ORDERS];
