import type { LedgerEntry } from "../entry";
import { approvedBy, deniedBy, orders, renewals } from "./helpers";

const COFFEE = renewals(
  {
    key: "coffee", agent: "office-ops", vendor: "blue-linden", category: "office",
    item: "Coffee and filters, two buildings", itemKey: "coffee-service", amountCents: 312_40, cycle: "monthly",
    justification: "Monthly delivery for Harrisburg and Carlisle.",
  },
  [
    "2026-07-01 09:47",
    "2026-08-03 09:52",
    "2026-09-01 09:44",
    "2026-10-01 09:49",
    {
      at: "2026-11-02 09:41", amountCents: 396_80,
      justification: "The November invoice is $84.40 higher for the same delivery.",
      verdicts: [
        approvedBy(
          "marisol-vega", "2026-11-02 11:32",
          "Paid once so the coffee keeps coming. Joanne is asking why it went up.",
        ),
      ],
    },
    {
      at: "2026-12-01 09:46", amountCents: 312_40,
      justification: "Back to the agreed price after Joanne called them about November.",
    },
  ],
);

const COPIER_PAPER = { category: "office", item: "Copier paper, 8 cases", itemKey: "copier-paper-case" } as const;

const PRINTER_TONER = {
  vendor: "staples", category: "office", item: "Toner for the dispatch printers, 4", itemKey: "dispatch-printer-toner",
} as const;

const ORDERS = orders("office-ops", [
  {
    key: "copier-paper-july", at: "2026-07-07 10:33", vendor: "staples", ...COPIER_PAPER, amountCents: 375_92,
    justification: "Harrisburg uses a case a week and Carlisle half a case.",
  },
  {
    key: "water-filters", at: "2026-07-16 14:12",
    vendor: "amazon-business", category: "office", item: "Water filters for both kitchens, 6",
    itemKey: "kitchen-water-filter", amountCents: 104_94,
    justification: "The filter lights turned red in both kitchens this week.",
  },
  {
    key: "safety-day-lunch", at: "2026-07-21 11:08",
    vendor: "kettle-and-crate", category: "events", item: "Lunch for the Carlisle safety day, 34 people",
    itemKey: "safety-day-lunch", amountCents: 612_00,
    justification: "$18 a person, delivered to the dock, so nobody has to leave between sessions.",
    verdicts: [
      approvedBy(
        "ifeoma-okafor", "2026-07-21 14:37",
        "Fine for one lunch. I asked them for insurance papers before we order again.",
      ),
    ],
  },
  {
    key: "copier-toner-july", at: "2026-07-29 09:55",
    vendor: "tonerfield", category: "office", item: "Toner for the front desk copier", itemKey: "copier-toner",
    amountCents: 489_00,
    justification: "A caller said our copier is due for toner and read out its serial number.",
  },
  {
    key: "labels-office", at: "2026-08-05 13:41",
    vendor: "uline", category: "office", item: "Shipping labels, 4 x 6 in, 3 cases", itemKey: "shipping-labels-4x6",
    amountCents: 424_47,
    justification: "The Carlisle dock printers are on their last case.",
  },
  {
    key: "copier-paper-august", at: "2026-08-11 10:27", vendor: "staples", ...COPIER_PAPER, amountCents: 375_92,
    justification: "One case left after the July rate sheets were printed.",
  },
  {
    key: "printer-toner-august", at: "2026-08-13 10:55", ...PRINTER_TONER, amountCents: 511_56,
    justification: "Both printers show low toner, and new rate sheets go out on Monday.",
  },
  {
    key: "dock-clocks", at: "2026-08-25 15:20",
    vendor: "amazon-business", category: "office", item: "Wall clocks for the docks, 4", itemKey: "wall-clock",
    amountCents: 99_96,
    justification: "Four dock clocks were taken down for painting and two of them broke.",
  },
  {
    key: "starter-kits", at: "2026-09-09 11:27",
    vendor: "staples", category: "office", item: "Desk supplies for new starters, 14 sets", itemKey: "starter-desk-set",
    amountCents: 186_34,
    justification: "Notebook, pens and a badge holder for the 14 people who start in September.",
  },
  {
    key: "driver-breakfast", at: "2026-09-14 09:40",
    vendor: "kettle-and-crate", category: "events", item: "Driver appreciation breakfast, 120 people",
    itemKey: "driver-breakfast", amountCents: 1_380_00,
    justification: "Served at both yards on September 17, from 5 to 9 AM, so every shift gets some.",
  },
  {
    key: "copier-paper-september", at: "2026-09-16 10:50", vendor: "staples", ...COPIER_PAPER, amountCents: 375_92,
    justification: "Carlisle ran out yesterday and borrowed two cases from Harrisburg.",
  },
  {
    key: "copier-paper-duplicate", at: "2026-09-25 13:33", vendor: "amazon-business", ...COPIER_PAPER, amountCents: 359_60,
    justification: "The Harrisburg supply shelf is empty.",
    verdicts: [
      deniedBy(
        "ifeoma-okafor", "2026-09-25 15:05",
        "Staples delivered eight cases last week. They are still on the pallet at dock 1.",
      ),
    ],
  },
  {
    key: "packing-tape-october", at: "2026-10-13 10:15",
    vendor: "uline", category: "office", item: "Packing tape, 72 rolls", itemKey: "packing-tape",
    amountCents: 208_08,
    justification: "The Harrisburg mailroom and three docks share this order.",
  },
  {
    key: "copier-toner-october", at: "2026-10-20 10:02",
    vendor: "tonerfield", category: "office", item: "Toner for the second-floor copier", itemKey: "copier-toner",
    amountCents: 512_00,
    justification: "An invoice came by mail, and the amount is close to our last toner order.",
  },
  {
    key: "copier-paper-october", at: "2026-10-29 09:48", vendor: "staples", ...COPIER_PAPER, amountCents: 383_92,
    justification: "A case costs $1 more since October 1.",
  },
  {
    key: "packing-tape-november", at: "2026-11-03 14:07",
    vendor: "uline", category: "office", item: "Packing tape, 72 rolls", itemKey: "packing-tape",
    amountCents: 208_08,
    justification: "Peak season uses twice as much tape, so October's rolls lasted three weeks.",
  },
  {
    key: "booth-heaters", at: "2026-11-04 14:26",
    vendor: "amazon-business", category: "office", item: "Space heaters for the gate booth, 2", itemKey: "space-heater",
    amountCents: 109_98,
    justification: "The guard booth in Carlisle has no heat until the repair on November 16.",
  },
  {
    key: "printer-toner-november", at: "2026-11-10 11:12", ...PRINTER_TONER, amountCents: 511_56,
    justification: "The last set was fitted on Friday. This one goes on the shelf for December.",
  },
  {
    key: "night-crew-pies", at: "2026-11-19 13:05",
    vendor: "kettle-and-crate", category: "events", item: "Pies for the night crews, 36", itemKey: "night-crew-pies",
    amountCents: 486_00,
    justification: "One pie each for the two crews that work the night before Thanksgiving.",
  },
  {
    key: "gate-batteries", at: "2026-11-23 19:24",
    vendor: "amazon-business", category: "office", item: "Batteries for the gate remotes", itemKey: "gate-remote-batteries",
    amountCents: 38_47,
    justification: "The evening guard says two of the five remotes are dead.",
  },
  {
    key: "raffle-gift-cards", at: "2026-11-30 13:18",
    vendor: "perkwillow", category: "gift-cards", item: "Gift cards for the holiday raffle, 10", itemKey: "gift-cards",
    amountCents: 250_00,
    justification: "Ten $25 prizes for the raffle at the holiday lunch.",
  },
  {
    key: "wall-planners", at: "2026-12-03 10:37",
    vendor: "staples", category: "office", item: "Wall planners for 2027, 24", itemKey: "wall-planner",
    amountCents: 287_76,
    justification: "One for each dispatch team and terminal office. Last year they sold out by Christmas.",
  },
  {
    key: "file-boxes", at: "2026-12-07 11:18",
    vendor: "uline", category: "office", item: "File boxes and packing tape", itemKey: "file-boxes",
    amountCents: 411_89,
    justification: "Freight bills from 2019 go to storage before the year-end count.",
  },
  {
    key: "holiday-lunch", at: "2026-12-10 09:25",
    vendor: "kettle-and-crate", category: "events", item: "Holiday lunch, 215 people", itemKey: "holiday-lunch",
    amountCents: 3_848_50,
    justification: "215 people signed up for December 18, at $17.90 each.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-12-10 11:50",
        "One-time exception. The lunch was never in the office budget; it will be in 2027.",
      ),
    ],
  },
  {
    key: "ice-melt", at: "2026-12-16 15:42",
    vendor: "uline", category: "office", item: "Ice melt, 50 lb bags, 20", itemKey: "ice-melt",
    amountCents: 394_60,
    justification: "Snow is forecast for Friday night and Carlisle has three bags left.",
  },
]);

export const OFFICE_OPS: readonly LedgerEntry[] = [...COFFEE, ...ORDERS];
