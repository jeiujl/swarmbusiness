import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = renewals(
  {
    key: "recruiter-lite", agent: "recruiting", vendor: "linkedin", category: "saas",
    item: "LinkedIn Recruiter Lite, 2 seats", itemKey: "linkedin-recruiter-lite", amountCents: 340_00, cycle: "monthly",
    justification: "Monthly renewal for Hannah and the driver recruiter.",
  },
  [
    "2026-07-13 09:08", "2026-08-12 09:11", "2026-09-11 09:07",
    "2026-10-12 09:12", "2026-11-12 09:09", "2026-12-11 09:06",
  ],
);

const JOB_ADS = bills(
  {
    key: "indeed", agent: "recruiting", vendor: "indeed", category: "advertising",
    item: "Indeed sponsored driver jobs", itemKey: "indeed-driver-jobs",
  },
  [
    {
      at: "2026-07-10 10:24", amountCents: 742_18,
      justification: "Truck driver jobs in Harrisburg and Carlisle. 46 people applied and 9 passed the first call.",
    },
    {
      at: "2026-08-04 10:29", amountCents: 801_95,
      justification: "Savannah is short four drivers, so its job now gets most of the spend.",
    },
    {
      at: "2026-08-21 10:26", amountCents: 779_63,
      justification: "Two Savannah drivers hired. The ads for the other two jobs stay up.",
    },
    {
      at: "2026-09-10 10:33", amountCents: 836_71,
      justification: "The cap went up by $50 to fill the October class.",
    },
    {
      at: "2026-10-08 10:28", amountCents: 858_90,
      justification: "The October class is full, so the ads now look for seasonal dock staff.",
    },
    {
      at: "2026-10-26 10:31", amountCents: 883_47,
      justification: "Seasonal dock jobs for November and December. 31 people applied last week.",
      verdicts: [
        approvedBy(
          "marisol-vega", "2026-10-26 13:44",
          "Over budget by $49.23 because of the October class. Fine for this month only.",
        ),
      ],
    },
    {
      at: "2026-11-13 10:22", amountCents: 842_05,
      justification: "Buffalo dock jobs are filled. Ads for the other three terminals continue.",
    },
    {
      at: "2026-12-08 10:27", amountCents: 917_66,
      justification: "The January driver class. Ads started on December 1, two weeks earlier than last year.",
    },
  ],
);

/** $69.49 each: one background check with a driving record. */
const BACKGROUND_CHECKS = bills(
  {
    key: "checkr", agent: "recruiting", vendor: "checkr", category: "data",
    item: "Background checks", itemKey: "driver-background-checks",
  },
  [
    {
      at: "2026-07-02 11:41", item: "Background checks, 17 people", amountCents: 1_181_33,
      justification: "Everyone hired in June. Each check includes a driving record.",
    },
    {
      at: "2026-08-04 11:36", item: "Background checks, 21 people", amountCents: 1_459_29,
      justification: "July hires: 16 drivers and 5 dock staff.",
    },
    {
      at: "2026-09-02 11:44", item: "Background checks, 18 people", amountCents: 1_250_82,
      justification: "August hires, including the two drivers for Savannah.",
    },
    {
      at: "2026-10-02 11:38", item: "Background checks, 34 people", amountCents: 2_362_66,
      justification: "The October class is 34 people, almost twice a normal month.",
      verdicts: [
        approvedBy("marisol-vega", "2026-10-02 13:48", "34 names on the class list, and still $69.49 each."),
      ],
    },
    {
      at: "2026-11-03 11:42", item: "Background checks, 22 people", amountCents: 1_528_78,
      justification: "8 drivers and 14 seasonal dock staff who started in October.",
    },
    {
      at: "2026-12-02 11:39", item: "Background checks, 19 people", amountCents: 1_320_31,
      justification: "November hires, mostly dock staff for the holidays.",
    },
  ],
);

const ORDERS = orders("recruiting", [
  {
    key: "referral-gift-cards", at: "2026-07-22 15:26",
    vendor: "perkwillow", category: "gift-cards", item: "Gift cards for driver referrals, 6", itemKey: "gift-cards",
    amountCents: 300_00,
    justification: "Six drivers referred someone we hired. A $50 card is quicker than adding it to payroll.",
  },
  {
    key: "interview-lunch", at: "2026-08-25 10:08",
    vendor: "kettle-and-crate", category: "events", item: "Lunch for driver interviews, 26 people",
    itemKey: "interview-day-lunch", amountCents: 429_00,
    justification: "18 candidates and 8 interviewers on August 27, at $16.50 each.",
  },
  {
    key: "class-welcome-lunch", at: "2026-10-05 10:33",
    vendor: "kettle-and-crate", category: "events", item: "Welcome lunch for the October class, 40 people",
    itemKey: "class-welcome-lunch", amountCents: 720_00,
    justification: "34 new drivers and 6 trainers on the first day.",
  },
  {
    key: "job-fair-banner", at: "2026-10-20 14:13",
    vendor: "4imprint", category: "advertising", item: "Banner and table cover for job fairs", itemKey: "job-fair-banner",
    amountCents: 384_20,
    justification: "Three job fairs before Christmas, and Marketing's set is booked for all three dates.",
  },
  {
    key: "recruiter-laptop", at: "2026-11-19 11:17",
    vendor: "dell", category: "hardware", item: "Dell Pro 14 laptop", itemKey: "dell-pro-14",
    amountCents: 1_529_00,
    justification: "The new recruiter starts on November 30 and has no computer yet.",
    verdicts: [
      deniedBy(
        "ifeoma-okafor", "2026-11-19 13:52",
        "Laptops go through Procurement. IT has a spare one ready for November 30.",
      ),
    ],
  },
  {
    key: "dispatcher-job-slots", at: "2026-12-04 09:48",
    vendor: "linkedin", category: "advertising", item: "LinkedIn job slots, 3 dispatcher roles",
    itemKey: "linkedin-job-slots", amountCents: 1_187_40, cycle: "usage",
    justification: "Three dispatchers retire by March, and their replacements should overlap with them.",
  },
  {
    key: "hiring-day-lunch", at: "2026-12-09 10:41",
    vendor: "kettle-and-crate", category: "events", item: "Lunch for the driver hiring day, 52 people",
    itemKey: "hiring-day-lunch", amountCents: 936_00,
    justification: "38 candidates and 14 staff on Saturday, December 12. $18 each.",
  },
  {
    key: "haulwick-posting", at: "2026-12-16 13:29",
    vendor: "haulwick", category: "advertising", item: "Driver job posting, 60 days, 3 terminals",
    itemKey: "haulwick-driver-posting", amountCents: 690_00,
    justification: "This board is for owner-operators, and we have signed none of those this year.",
  },
]);

export const RECRUITING: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...JOB_ADS, ...BACKGROUND_CHECKS, ...ORDERS];
