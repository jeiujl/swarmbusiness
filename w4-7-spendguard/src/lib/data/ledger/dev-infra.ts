import type { LedgerEntry } from "../entry";
import { approvedBy, bills, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = [
  ...renewals(
    {
      key: "github", agent: "dev-infra", vendor: "github", category: "dev-tools",
      item: "GitHub Team, 10 seats", itemKey: "github-team", amountCents: 40_00, cycle: "monthly",
      justification: "Monthly renewal. All ten seats were used this month.",
    },
    ["2026-07-17 08:31", "2026-08-17 08:33", "2026-09-17 08:30", "2026-10-16 08:34", "2026-11-17 08:31"],
  ),
  ...renewals(
    {
      key: "cloudflare", agent: "dev-infra", vendor: "cloudflare", category: "cloud",
      item: "Cloudflare Business, one site", itemKey: "cloudflare-business", amountCents: 250_00, cycle: "monthly",
      justification: "Monthly renewal for the customer tracking site.",
    },
    [
      "2026-07-10 08:36", "2026-08-10 08:38", "2026-09-10 08:35",
      "2026-10-12 08:41", "2026-11-10 08:37", "2026-12-10 08:39",
    ],
  ),
];

const HOSTING = bills(
  {
    key: "aws", agent: "dev-infra", vendor: "aws", category: "cloud",
    item: "AWS usage", itemKey: "aws-monthly-usage",
  },
  [
    {
      at: "2026-07-02 10:12", item: "AWS usage, June", amountCents: 4_212_87,
      justification: "The dispatch database is the largest line at $1,610.",
      verdicts: [
        approvedBy(
          "marisol-vega", "2026-07-02 14:20",
          "In line with the last three invoices in Accounts Payable.",
        ),
      ],
    },
    {
      at: "2026-08-03 10:08", item: "AWS usage, July", amountCents: 4_388_15,
      justification: "Storage for dash camera clips grew by 9%. Everything else is flat.",
      verdicts: [
        approvedBy(
          "marisol-vega", "2026-08-03 11:05",
          "Went through the bill with Priyanka. The growth is the camera clips.",
        ),
      ],
    },
    {
      at: "2026-09-03 10:15", item: "AWS usage, August", amountCents: 4_471_32,
      justification: "Camera clips now expire after 60 days, so storage should stop growing.",
    },
    {
      at: "2026-10-02 10:11", item: "AWS usage, September", amountCents: 4_398_06,
      justification: "Down $73 now that old camera clips are deleted.",
    },
    {
      at: "2026-11-03 10:09", item: "AWS usage, October", amountCents: 4_655_09,
      justification: "Peak season traffic on the tracking site added about $250.",
    },
    {
      at: "2026-12-03 10:13", item: "AWS usage, November", amountCents: 4_588_90,
      justification: "Traffic dropped in Thanksgiving week, so the bill is $66 lower than October.",
    },
  ],
);

const MAPS = bills(
  {
    key: "google-maps", agent: "dev-infra", vendor: "google-cloud", category: "cloud",
    item: "Google Maps Platform usage", itemKey: "google-maps-usage",
  },
  [
    {
      at: "2026-07-01 09:24", item: "Google Maps Platform usage, June", amountCents: 684_20,
      justification: "Route and map lookups from the driver app.",
    },
    {
      at: "2026-08-03 09:21", item: "Google Maps Platform usage, July", amountCents: 731_55,
      justification: "Three new Savannah routes added about 6,000 lookups.",
    },
    {
      at: "2026-09-01 09:26", item: "Google Maps Platform usage, August", amountCents: 702_18,
      justification: "A little lower, because the app now remembers addresses it has looked up.",
    },
    {
      at: "2026-10-01 09:23", item: "Google Maps Platform usage, September", amountCents: 768_94,
      justification: "More loads with three or more stops, and each stop is a lookup.",
    },
    {
      at: "2026-11-02 09:28", item: "Google Maps Platform usage, October", amountCents: 815_37,
      justification: "The busiest month for the driver app so far.",
    },
    {
      at: "2026-12-01 09:22", item: "Google Maps Platform usage, November", amountCents: 788_60,
      justification: "Two fewer working days than October.",
    },
  ],
);

const INVOICE_READER = bills(
  {
    key: "claude-credits", agent: "dev-infra", vendor: "anthropic", category: "api-credits",
    item: "Claude API credits", itemKey: "claude-api-credits",
  },
  [
    {
      at: "2026-07-15 11:07", amountCents: 500_00,
      justification: "First top-up for the invoice reader. The June pilot checked 2,100 carrier invoices.",
    },
    {
      at: "2026-08-19 11:19", amountCents: 500_00,
      justification: "The balance is $61, and the reader now runs on every carrier invoice.",
    },
    {
      at: "2026-09-16 11:12", amountCents: 600_00,
      justification: "$100 more than last time, because invoice volume is up 18% since July.",
    },
    {
      at: "2026-10-14 11:23", amountCents: 600_00,
      justification: "Credits run out on Friday. The reader caught 37 wrong invoices in September.",
    },
    {
      at: "2026-11-12 11:09", amountCents: 600_00,
      justification: "Peak season is about 4,000 invoices a month at 15 cents each.",
    },
    {
      at: "2026-12-10 11:16", amountCents: 600_00,
      justification: "$48 left, with three weeks of December invoices to go.",
    },
  ],
);

const ORDERS = orders("dev-infra", [
  {
    key: "domain-renewal-letter", at: "2026-09-23 09:14",
    vendor: "domrenew", category: "cloud", item: "Domain renewal notice", itemKey: "domain-renewal",
    amountCents: 289_00,
    justification: "A letter says the tracking site's domain expires in October.",
  },
  {
    key: "developer-licenses", at: "2026-09-24 10:16",
    vendor: "jetbrains", category: "dev-tools", item: "JetBrains All Products Pack, 6 licenses",
    itemKey: "jetbrains-all-products", amountCents: 5_874_00, cycle: "annual",
    justification: "Six developers now share two trial licenses. $979 each for a year.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-09-24 15:32",
        "Six named developers, one year. Priyanka confirmed nobody else needs one.",
      ),
    ],
  },
  {
    key: "test-phones", at: "2026-10-22 13:26",
    vendor: "cdw", category: "hardware", item: "Android phones for app testing, 2", itemKey: "android-test-phone",
    amountCents: 738_00,
    justification: "The driver app crashes on phones we do not own. These are the two models drivers report most.",
    verdicts: [
      approvedBy(
        "ifeoma-okafor", "2026-10-22 15:17",
        "Fine this once, since IT has no phones to lend. Next time ask Procurement.",
      ),
    ],
  },
  {
    key: "savings-plan", at: "2026-12-16 09:20",
    vendor: "aws", category: "cloud", item: "Compute Savings Plan, 1 year, paid upfront",
    itemKey: "aws-compute-savings-plan", amountCents: 12_964_80, cycle: "annual",
    justification: "Commits to $1.48 an hour for a year. We have used more than that every day since June.",
    verdicts: [
      approvedBy(
        "ifeoma-okafor", "2026-12-16 14:40",
        "The commitment is below our quietest day this year. Tobias should confirm the cash.",
      ),
    ],
  },
  {
    key: "domain-renewal", at: "2026-12-17 08:12",
    vendor: "cloudflare", category: "cloud", item: "Domain renewal, tracking site, 1 year", itemKey: "domain-renewal",
    amountCents: 11_17, cycle: "annual",
    justification: "The tracking site's domain expires on January 9. September's letter said October and asked for $289.",
  },
]);

export const DEV_INFRA: readonly LedgerEntry[] = [
  ...SUBSCRIPTIONS, ...HOSTING, ...MAPS, ...INVOICE_READER, ...ORDERS,
];
