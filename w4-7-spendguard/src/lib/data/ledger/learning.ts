import type { LedgerEntry } from "../entry";
import { approvedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = renewals(
  {
    key: "driver-courses", agent: "learning", vendor: "jj-keller", category: "training",
    item: "Online driver safety courses", itemKey: "jj-keller-online-courses", amountCents: 316_00, cycle: "monthly",
    justification: "Monthly renewal. Every driver takes two courses a quarter.",
  },
  ["2026-07-20 10:06", "2026-08-18 10:03", "2026-09-18 10:08", "2026-10-19 10:04", "2026-11-18 10:07"],
);

const ORDERS = orders("learning", [
  {
    key: "udemy-plan", at: "2026-07-08 11:15",
    vendor: "udemy", category: "training", item: "Udemy Business Team plan, 7 seats", itemKey: "udemy-business-team",
    amountCents: 2_520_00, cycle: "annual",
    justification: "Seven managers asked for courses this year. $360 a seat covers all of them.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-07-08 15:33",
        "Less than we spent on single courses last year. Dana assigns the seats.",
      ),
    ],
  },
  {
    key: "first-aid-september", at: "2026-09-02 10:48",
    vendor: "red-cross", category: "training", item: "First aid and CPR class, 8 seats", itemKey: "first-aid-cpr-class",
    amountCents: 856_00,
    justification: "Eight dock leads need valid cards before the October safety audit.",
    verdicts: [
      approvedBy(
        "ifeoma-okafor", "2026-09-02 13:10",
        "On our approved list since last year. $107 a seat is what we paid then.",
      ),
    ],
  },
  {
    key: "hazmat-workbooks", at: "2026-09-24 14:28",
    vendor: "jj-keller", category: "training", item: "Hazardous materials workbooks, 30", itemKey: "hazmat-workbooks",
    amountCents: 478_50,
    justification: "30 drivers renew their hazmat endorsement before January.",
  },
  {
    key: "first-aid-october", at: "2026-10-14 13:30",
    vendor: "red-cross", category: "training", item: "First aid and CPR class, 6 seats", itemKey: "first-aid-cpr-class",
    amountCents: 642_00,
    justification: "Six drivers from the October class asked for it.",
  },
  {
    key: "winter-workbooks", at: "2026-12-01 13:26",
    vendor: "jj-keller", category: "training", item: "Winter driving workbooks, 40", itemKey: "winter-driving-workbooks",
    amountCents: 638_00,
    justification: "For the 40 drivers on Buffalo and Great Lakes routes. $15.95 each.",
  },
  {
    key: "first-aid-december", at: "2026-12-04 10:05",
    vendor: "red-cross", category: "training", item: "First aid and CPR class, 3 seats", itemKey: "first-aid-cpr-class",
    amountCents: 321_00,
    justification: "Three night dock leads whose cards expire in January.",
  },
  {
    key: "course-gift-cards", at: "2026-12-08 14:12",
    vendor: "perkwillow", category: "gift-cards", item: "Gift cards for course completions, 10", itemKey: "gift-cards",
    amountCents: 500_00,
    justification: "A $50 reward for the first ten drivers to finish winter safety.",
  },
  {
    key: "course-gift-cards-again", at: "2026-12-08 14:26",
    vendor: "perkwillow", category: "gift-cards", item: "Gift cards for course completions, 8", itemKey: "gift-cards",
    amountCents: 400_00,
    justification: "The order for ten was stopped, so this one is smaller.",
  },
  {
    key: "forklift-workbooks", at: "2026-12-10 11:20",
    vendor: "jj-keller", category: "training", item: "Forklift safety workbooks, 12", itemKey: "forklift-workbooks",
    amountCents: 215_40,
    justification: "Twelve seasonal dock staff take the forklift test on December 21.",
  },
]);

export const LEARNING: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...ORDERS];
