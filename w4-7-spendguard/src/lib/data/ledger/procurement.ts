import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = [
  ...renewals(
    {
      key: "slack", agent: "procurement", vendor: "slack", category: "saas",
      item: "Slack Pro, 118 seats", itemKey: "slack-pro", amountCents: 1_032_50, cycle: "monthly",
      justification: "Monthly renewal. The seat count matches the staff list from HR.",
    },
    [
      "2026-07-06 09:02",
      "2026-08-06 09:04",
      "2026-09-04 08:57",
      {
        at: "2026-10-06 09:11", item: "Slack Pro, 121 seats", amountCents: 1_058_75,
        justification: "Monthly renewal, plus three seats for the dispatchers who started on October 5.",
      },
      "2026-11-06 09:03",
      "2026-12-07 09:06",
    ],
  ),
  ...renewals(
    {
      key: "notion", agent: "procurement", vendor: "notion", category: "saas",
      item: "Notion Business, 35 seats", itemKey: "notion-business", amountCents: 840_00, cycle: "monthly",
      justification: "Monthly renewal. The operations handbook and the terminal checklists live here.",
    },
    ["2026-07-21 09:16", "2026-08-21 09:12", "2026-09-21 09:18", "2026-10-21 09:14", "2026-11-20 09:21"],
  ),
  ...renewals(
    {
      key: "microsoft", agent: "procurement", vendor: "microsoft", category: "saas",
      item: "Microsoft 365 Business Premium, 165 seats", itemKey: "microsoft-365-business-premium",
      amountCents: 3_630_00, cycle: "monthly",
      justification: "Monthly charge on the annual commitment. All 165 licenses are assigned.",
    },
    [
      {
        at: "2026-07-22 09:33",
        verdicts: [approvedBy("marisol-vega", "2026-07-22 11:36", "Fixed charge under the annual agreement.")],
      },
      {
        at: "2026-08-24 09:28",
        verdicts: [approvedBy("marisol-vega", "2026-08-24 10:15", "Same 165 licenses and the same price as July.")],
      },
      "2026-09-22 09:31",
      "2026-10-22 09:35",
      "2026-11-23 09:27",
    ],
  ),
];

/** Billed per truck that crosses into Canada, at CA$2.50 a manifest. */
const CUSTOMS_FILINGS = bills(
  {
    key: "descartes", agent: "procurement", vendor: "descartes", category: "saas",
    item: "Customs manifest filings", itemKey: "descartes-emanifest", currency: "CAD",
  },
  [
    {
      at: "2026-07-16 10:38", item: "Customs manifest filings, June", amountCents: 1_142_50,
      justification: "457 trucks crossed at Buffalo in June, at CA$2.50 for each manifest.",
    },
    {
      at: "2026-08-18 10:52", item: "Customs manifest filings, July", amountCents: 1_207_50,
      justification: "483 crossings in July. The count matches the dispatch log.",
    },
    {
      at: "2026-09-17 10:41", item: "Customs manifest filings, August", amountCents: 1_175_00,
      justification: "470 manifests for August, 13 fewer than July.",
    },
    {
      at: "2026-10-16 11:03", item: "Customs manifest filings, September", amountCents: 1_252_50,
      justification: "501 crossings. The paper mill contract started on September 8.",
    },
    {
      at: "2026-11-17 10:47", item: "Customs manifest filings, October", amountCents: 1_220_00,
      justification: "488 manifests for October, checked against the border receipts.",
    },
  ],
);

const STRETCH_WRAP = {
  vendor: "uline", category: "office", item: "Stretch wrap, 18 in, 3 cases", itemKey: "stretch-wrap-18in",
} as const;

const LAPTOP = { vendor: "dell", category: "hardware", itemKey: "dell-pro-14" } as const;

const ORDERS = orders("procurement", [
  {
    key: "dispatch-monitors", at: "2026-07-08 13:26",
    vendor: "cdw", category: "hardware", item: "24 in monitors for dispatch, 6", itemKey: "monitor-24in",
    amountCents: 959_94,
    justification: "Six dispatch desks still have one screen. The load board and the map need to be side by side.",
  },
  {
    key: "stretch-wrap-july", at: "2026-07-09 10:42", ...STRETCH_WRAP, amountCents: 191_49,
    justification: "Carlisle has half a case left. Three cases last about a month.",
  },
  {
    key: "laptops-july", at: "2026-07-30 11:02", ...LAPTOP, item: "Dell Pro 14 laptops, 6", amountCents: 9_174_00,
    justification: "Six people start in August and there are no spare laptops. Price is from the July quote.",
    verdicts: [
      approvedBy("tobias-lindqvist", "2026-07-30 15:48", "Six starters on the HR list, six laptops. Quote matches."),
    ],
  },
  {
    key: "closet-batteries", at: "2026-08-04 14:17",
    vendor: "cdw", category: "hardware", item: "Backup batteries for network closets, 8", itemKey: "rack-battery-backup",
    amountCents: 2_861_28,
    justification: "Two of the eight units failed the July self-test, and all eight are from 2019.",
    verdicts: [
      approvedBy("marisol-vega", "2026-08-04 16:31", "Budgeted in the spring. Eight units at $357.66 matches the quote."),
    ],
  },
  {
    key: "stretch-wrap-august", at: "2026-08-13 10:20", ...STRETCH_WRAP, amountCents: 191_49,
    justification: "The July rolls are nearly gone. About 1,140 pallets were wrapped since then.",
  },
  {
    key: "labels-procurement", at: "2026-08-17 11:20",
    vendor: "uline", category: "office", item: "Shipping labels, 4 x 6 in, 3 cases", itemKey: "shipping-labels-4x6",
    amountCents: 424_47,
    justification: "The Carlisle stock sheet shows labels below the reorder level.",
  },
  {
    key: "dispatch-chairs", at: "2026-08-26 14:35",
    vendor: "staples", category: "office", item: "Task chairs for dispatch, 6", itemKey: "task-chair",
    amountCents: 1_379_94,
    justification: "Two of the six night dispatch chairs are broken, and the model is no longer sold.",
  },
  {
    key: "license-keys", at: "2026-08-27 10:31",
    vendor: "keyharrow", category: "saas", item: "Office suite license keys, 4", itemKey: "office-suite-keys",
    amountCents: 316_00,
    justification: "Four temps start on Monday. These keys cost a third of a year of Microsoft 365.",
  },
  {
    key: "label-printers", at: "2026-09-10 10:09",
    vendor: "cdw", category: "hardware", item: "Desktop label printers, 2", itemKey: "label-printer",
    amountCents: 972_60,
    justification: "Dock 3 in Carlisle shares one printer between two lanes, and the queue holds up loading.",
  },
  {
    key: "stretch-wrap-september", at: "2026-09-17 14:08", ...STRETCH_WRAP, amountCents: 198_63,
    justification: "One week left on the shelf. A case went from $63.83 to $66.21 this month.",
  },
  {
    key: "docking-stations", at: "2026-09-29 13:44",
    vendor: "cdw", category: "hardware", item: "USB-C docking stations, 5", itemKey: "usb-c-dock",
    amountCents: 949_95,
    justification: "The five new claims desks have monitors but nothing to connect a laptop to them.",
  },
  {
    key: "laptops-october", at: "2026-10-06 10:48", ...LAPTOP, item: "Dell Pro 14 laptops, 8", amountCents: 12_232_00,
    justification: "Eight dispatch laptops are out of warranty this month. Same model and price as July.",
    verdicts: [
      approvedBy("tobias-lindqvist", "2026-10-06 14:22", "On the replacement schedule for this quarter."),
    ],
  },
  {
    key: "stretch-wrap-october", at: "2026-10-15 10:26", ...STRETCH_WRAP, amountCents: 198_63,
    justification: "Regular refill, so the shelf is full before peak season starts.",
  },
  {
    key: "network-refresh", at: "2026-10-27 14:12",
    vendor: "cdw", category: "hardware", item: "Network refresh for three terminals", itemKey: "network-refresh-2026",
    amountCents: 28_417_60,
    justification: "Switches in Buffalo, Carlisle and Savannah lose support in March. One order means one delivery date.",
  },
  {
    key: "display-cables", at: "2026-11-05 15:06",
    vendor: "amazon-business", category: "office", item: "Display cables and adapters, 9", itemKey: "display-cables",
    amountCents: 86_31,
    justification: "Nine desks were moved in October and the old cables are too short.",
  },
  {
    key: "packing-tape-procurement", at: "2026-11-12 13:51",
    vendor: "uline", category: "office", item: "Packing tape, 72 rolls", itemKey: "packing-tape",
    amountCents: 208_08,
    justification: "The Carlisle stock sheet shows two weeks of tape.",
    verdicts: [
      deniedBy(
        "marisol-vega", "2026-11-12 15:20",
        "Joanne ordered the same tape on November 3. It is already on the shelf.",
      ),
    ],
  },
  {
    key: "stretch-wrap-november", at: "2026-11-16 10:33", ...STRETCH_WRAP, amountCents: 198_63,
    justification: "Peak season uses most of a case each week, so this lasts until mid-December.",
  },
  {
    key: "switches-buffalo", at: "2026-11-17 10:26",
    vendor: "cdw", category: "hardware", item: "Network switches and access points for Buffalo", itemKey: "network-buffalo",
    amountCents: 11_486_40,
    justification: "Buffalo loses support first. This is that site alone, taken from the October quote.",
    verdicts: [
      approvedBy("marisol-vega", "2026-11-17 14:05", "Buffalo cannot wait. Carlisle and Savannah are in the 2027 plan."),
      approvedBy("tobias-lindqvist", "2026-11-18 09:22", "Agreed. Please get one quote for the other two sites in January."),
    ],
  },
  {
    key: "llm-credits", at: "2026-12-14 10:12",
    vendor: "openai", category: "api-credits", item: "LLM API credits, annual prepay", itemKey: "llm-api-credits",
    amountCents: 4_800_00, cycle: "annual",
    justification: "Prepays 2027 for the rate quote assistant, which uses about $400 of credits a month.",
  },
  {
    key: "w2-forms", at: "2026-12-17 10:06",
    vendor: "staples", category: "office", item: "W-2 forms with envelopes, 6 packs", itemKey: "w2-forms",
    amountCents: 359_94,
    justification: "288 people still want a paper W-2 by February 1. A pack holds 50 and costs $59.99.",
  },
]);

export const PROCUREMENT: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...CUSTOMS_FILINGS, ...ORDERS];
