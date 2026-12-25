import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = renewals(
  {
    key: "hubspot", agent: "marketing-ops", vendor: "hubspot", category: "saas",
    item: "HubSpot Marketing Hub Professional, 6 seats", itemKey: "hubspot-marketing-pro", amountCents: 1_040_00,
    cycle: "monthly", justification: "Monthly renewal. Six seats, all used in the past two weeks.",
  },
  [
    {
      at: "2026-07-13 08:48",
      justification: "The plan is $890 with three seats, and three more cost $50 each. All six are in use.",
    },
    "2026-08-13 08:51", "2026-09-14 08:46", "2026-10-13 08:49", "2026-11-13 08:52", "2026-12-14 08:47",
  ],
);

const SEARCH_ADS = bills(
  {
    key: "google-ads", agent: "marketing-ops", vendor: "google-ads", category: "advertising",
    item: "Google Ads, brokerage quotes", itemKey: "google-ads-brokerage",
  },
  [
    {
      at: "2026-07-09 09:37", amountCents: 1_986_42,
      justification: "Search ads for freight quotes, June 24 to July 8. They brought 61 quote requests.",
    },
    {
      at: "2026-07-23 09:41", amountCents: 2_104_75,
      justification: "Two more weeks of search ads. Refrigerated freight brought 22 of the 68 requests.",
    },
    {
      at: "2026-08-06 09:35", amountCents: 2_061_18,
      justification: "Late July ads. Spend is 3% under the cap Caleb set.",
    },
    {
      at: "2026-08-20 09:44", amountCents: 2_187_33,
      justification: "Ads through August 19. Port of Savannah terms were added on August 10.",
    },
    {
      at: "2026-09-08 10:03", amountCents: 2_240_96,
      justification: "Covers August 20 to September 7. Bids were paused over Labor Day weekend.",
    },
    {
      at: "2026-09-24 09:39", amountCents: 2_318_07,
      justification: "Produce season is over, so refrigerated terms were cut and dry van bids raised.",
    },
    {
      at: "2026-10-09 09:46", amountCents: 2_291_54,
      justification: "Two weeks at the cap. A quote request now costs $31, down from $34.",
    },
    {
      at: "2026-10-26 09:32", amountCents: 2_405_82,
      justification: "Peak season terms went live on October 12 and took a third of the spend.",
    },
    {
      at: "2026-11-05 09:50", amountCents: 2_372_19,
      justification: "The bill reached the threshold early. Cross-border lanes brought 19 requests at $27 each.",
    },
    {
      at: "2026-11-19 09:42", amountCents: 2_466_60,
      justification: "Ads run at the top of the cap until Thanksgiving, as planned in September.",
    },
    {
      at: "2026-12-03 09:38", amountCents: 2_418_25,
      justification: "Covers both Thanksgiving weeks: 74 quote requests, 9 of them signed so far.",
    },
    {
      at: "2026-12-15 09:45", amountCents: 2_507_91,
      justification: "Last full period before the holidays. Bids drop by half on December 21.",
    },
  ],
);

const SOCIAL_ADS = bills(
  {
    key: "linkedin-ads", agent: "marketing-ops", vendor: "linkedin", category: "advertising",
    item: "LinkedIn Ads, shipper campaign", itemKey: "linkedin-ads-shippers",
  },
  [
    {
      at: "2026-07-17 14:21", amountCents: 1_142_80,
      justification: "Sponsored posts for food and beverage shippers in the Mid-Atlantic.",
    },
    {
      at: "2026-08-17 14:26", amountCents: 1_208_35,
      justification: "Same audience as July, now with the on-time delivery case study.",
    },
    {
      at: "2026-09-17 14:19", amountCents: 1_176_92,
      justification: "Traffic managers at companies with 200 or more staff. 14 of them booked a call.",
    },
    {
      at: "2026-10-16 14:32", amountCents: 1_254_07,
      justification: "Shows the peak season offer to people who opened the case study.",
    },
    {
      at: "2026-11-17 14:24", amountCents: 1_219_44,
      justification: "Year-end capacity message, seen by about 2,900 logistics managers.",
    },
  ],
);

const CONTACT_LIST = { vendor: "leadmoor", category: "data", itemKey: "shipper-contact-list" } as const;

const NEWSLETTER = {
  vendor: "freightwaves", category: "advertising", item: "Newsletter sponsorship, two weeks",
  itemKey: "freightwaves-newsletter",
} as const;

const ORDERS = orders("marketing-ops", [
  {
    key: "newsletter-july", at: "2026-07-14 10:05", ...NEWSLETTER, amountCents: 1_850_00,
    justification: "Four issues in late July, when shippers plan their peak season capacity.",
  },
  {
    key: "banner-network", at: "2026-07-28 14:44",
    vendor: "clickthresh", category: "advertising", item: "Banner campaign, 500,000 views",
    itemKey: "banner-network-campaign", amountCents: 900_00,
    justification: "500,000 views for less than a week of search ads.",
  },
  {
    key: "contact-list-august", at: "2026-08-12 13:18", ...CONTACT_LIST, item: "Shipper contact list, 2,900 names",
    amountCents: 1_450_00,
    justification: "The sales team has called everyone on the current list twice. 50 cents a name.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-08-12 16:02",
        "One test list. Caleb reports how many addresses bounce before we buy more.",
      ),
    ],
  },
  {
    key: "driver-tumblers", at: "2026-08-20 11:52",
    vendor: "4imprint", category: "advertising", item: "Printed tumblers for drivers, 264", itemKey: "driver-tumblers",
    amountCents: 2_550_24,
    justification: "Gifts for driver appreciation week, which starts on September 13. Printing takes two weeks.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-08-20 13:27",
        "Planned since May. Stopping this for being $50 over the limit helps nobody.",
      ),
    ],
  },
  {
    key: "contact-list-september", at: "2026-09-16 10:37", ...CONTACT_LIST, item: "Shipper contact list, 3,500 names",
    amountCents: 1_750_00,
    justification: "Same supplier as August, this time with shippers in the Southeast.",
  },
  {
    key: "icon-library", at: "2026-09-17 10:58",
    vendor: "pixelfern", category: "saas", item: "Icon library, team plan", itemKey: "icon-library",
    amountCents: 348_00, cycle: "annual",
    justification: "The new lane flyers need about 40 icons, and drawing them takes a day.",
    verdicts: [
      deniedBy(
        "ifeoma-okafor", "2026-09-17 14:21",
        "We bought an icon set in April and it covers these. Ask Caleb for the folder.",
      ),
    ],
  },
  {
    key: "newsletter-september", at: "2026-09-23 10:14", ...NEWSLETTER, amountCents: 1_850_00,
    justification: "Repeats the July placement, which brought 31 quote requests.",
  },
  {
    key: "trade-show-supplies", at: "2026-09-29 11:25",
    vendor: "4imprint", category: "advertising", item: "Pens and a table cover for trade shows",
    itemKey: "trade-show-supplies", amountCents: 612_85,
    justification: "The Baltimore show is on November 5, and the old table cover has the old logo.",
  },
  {
    key: "marketing-course", at: "2026-09-30 15:37",
    vendor: "udemy", category: "training", item: "Udemy Business seat for a new hire", itemKey: "udemy-business-team",
    amountCents: 360_00, cycle: "annual",
    justification: "The new campaign manager needs the Google Ads course.",
    verdicts: [
      deniedBy("ifeoma-okafor", "2026-09-30 16:19", "Dana has a free seat on the team plan. No need to buy another."),
    ],
  },
  {
    key: "banner-network-again", at: "2026-10-01 15:22",
    vendor: "clickthresh", category: "advertising", item: "Banner campaign, 800,000 views",
    itemKey: "banner-network-campaign", amountCents: 1_200_00,
    justification: "Their sales team offers 60% more views than in July for a third more.",
  },
  {
    key: "open-house-catering", at: "2026-10-07 09:44",
    vendor: "kettle-and-crate", category: "events", item: "Catering for the customer open house, 60 people",
    itemKey: "open-house-catering", amountCents: 1_470_00,
    justification: "60 shippers visit the Carlisle yard on October 15. Lunch and coffee at $24.50 a head.",
  },
  {
    key: "ads-weekend", at: "2026-10-17 23:48",
    vendor: "google-ads", category: "advertising", item: "Google Ads, weekend boost", itemKey: "google-ads-weekend-boost",
    amountCents: 1_480_00, cycle: "usage",
    justification: "Another bidder passed us at 11 PM, so I added budget to stay on top through Sunday.",
  },
  {
    key: "conference-booth", at: "2026-11-12 10:22",
    vendor: "freightwaves", category: "events", item: "Booth and sponsorship, spring 2027 conference",
    itemKey: "conference-booth-2027", amountCents: 10_450_00,
    justification: "The early rate ends on November 30 and saves $2,300 on the same booth.",
    verdicts: [
      approvedBy("marisol-vega", "2026-11-12 15:10", "In the 2027 plan at this price. The early rate is worth taking."),
      approvedBy(
        "tobias-lindqvist", "2026-11-13 08:36",
        "Fine by me. Caleb, send me the booth staffing plan by January.",
      ),
    ],
  },
  {
    key: "gift-boxes", at: "2026-11-23 11:06",
    vendor: "4imprint", category: "advertising", item: "Holiday gift boxes for customers, 150",
    itemKey: "customer-gift-boxes", amountCents: 5_235_00,
    justification: "One box at $34.90 for each of the top 150 accounts, printed by December 11.",
  },
  {
    key: "ads-black-friday", at: "2026-11-25 19:36",
    vendor: "google-ads", category: "advertising", item: "Google Ads, Black Friday boost",
    itemKey: "google-ads-black-friday", amountCents: 1_050_00, cycle: "usage",
    justification: "Retailers search for extra trucks all weekend, and the regular budget runs out on Friday.",
    verdicts: [
      deniedBy(
        "marisol-vega", "2026-11-30 08:19",
        "The weekend is over, and this would have gone past the November budget anyway.",
      ),
    ],
  },
  {
    key: "newsletter-december", at: "2026-12-02 09:36", ...NEWSLETTER, amountCents: 2_150_00,
    justification: "December issues cost $300 more. The first one opens with our cross-border lanes.",
  },
  {
    key: "desk-calendars", at: "2026-12-08 14:02",
    vendor: "4imprint", category: "advertising", item: "Desk calendars for customers, 315", itemKey: "desk-calendars-2027",
    amountCents: 1_864_35,
    justification: "A smaller gift than the boxes that were stopped in November: $5.49 each, plus $135 shipping.",
  },
  {
    key: "homepage-takeover", at: "2026-12-15 13:47",
    vendor: "freightwaves", category: "advertising", item: "Homepage takeover, first week of January",
    itemKey: "freightwaves-homepage-takeover", amountCents: 5_400_00,
    justification: "Shippers choose carriers in the first week of January, and this week is still open.",
    verdicts: [
      deniedBy(
        "marisol-vega", "2026-12-15 16:28",
        "Not in the plan, and too much for one week. Put it in the January budget request.",
      ),
    ],
  },
]);

export const MARKETING_OPS: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...SEARCH_ADS, ...SOCIAL_ADS, ...ORDERS];
