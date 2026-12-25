import type { IncomingEntry } from "./entry";

/**
 * What the agents ask for while the demo runs, in a presenter's order: a renewal, a routine order, the duplicate
 * credits, a blocked vendor, then a mix that covers every scenario between ordinary purchases.
 */
export const INCOMING: readonly IncomingEntry[] = [
  {
    key: "github-december", minutes: 3, agent: "dev-infra",
    vendor: "github", category: "dev-tools", item: "GitHub Team, 10 seats", itemKey: "github-team",
    amountCents: 40_00, cycle: "monthly", renews: "github-2026-11-17",
    justification: "Monthly renewal. All ten seats were used this month.",
  },
  {
    key: "stretch-wrap-december", minutes: 1, agent: "procurement",
    vendor: "uline", category: "office", item: "Stretch wrap, 18 in, 3 cases", itemKey: "stretch-wrap-18in",
    amountCents: 198_63, cycle: "one-time",
    justification: "The November order lasted a month, as expected. Same three cases.",
  },
  {
    key: "tokenquay-credits", minutes: 2, agent: "procurement",
    vendor: "tokenquay", category: "api-credits", item: "LLM API credits, annual prepay", itemKey: "llm-api-credits",
    amountCents: 4_800_00, cycle: "annual",
    justification: "The rate quote assistant needs credits for 2027. Tokenquay offers a prepaid year for $4,800.",
  },
  {
    key: "contact-list-december", minutes: 4, agent: "marketing-ops",
    vendor: "leadmoor", category: "data", item: "Shipper contact list, 3,900 names", itemKey: "shipper-contact-list",
    amountCents: 1_950_00, cycle: "one-time",
    justification: "The January campaign needs new names, and this is the cheapest list at 50 cents each.",
  },
  {
    key: "buffalo-flight-january", minutes: 7, agent: "travel",
    vendor: "delta", category: "travel", item: "Flight, Harrisburg to Buffalo, January 5",
    itemKey: "flight-buffalo-2027-01-05", amountCents: 344_20, cycle: "one-time",
    justification: "Luis spends two days with the Buffalo claims desk, which opened in August.",
  },
  {
    key: "tablets-savannah", minutes: 9, agent: "fleet-ops",
    vendor: "cdw", category: "hardware", item: "Galaxy Tab Active5 Pro tablets with docks for Savannah, 5",
    itemKey: "tablet-kit-active5-pro-dock", amountCents: 4_894_95, cycle: "one-time",
    justification: "Savannah's five yard trucks need the larger screen. $869.00 each, plus a $109.99 dock.",
  },
  {
    key: "claude-credits-december", minutes: 6, agent: "dev-infra",
    vendor: "anthropic", category: "api-credits", item: "Claude API credits", itemKey: "claude-api-credits",
    amountCents: 600_00, cycle: "usage",
    justification: "$52 left. The November carrier statements were read a second time to find missing fuel charges.",
  },
  {
    key: "zendesk-december", minutes: 8, agent: "support-ops",
    vendor: "zendesk", category: "saas", item: "Zendesk Suite Team, 31 agents", itemKey: "zendesk-suite-team",
    amountCents: 2_139_00, cycle: "monthly", renews: "zendesk-2026-11-19",
    justification: "Renews on Saturday. Nine seats were added for the holiday temps.",
  },
  {
    key: "linkedin-ads-december", minutes: 11, agent: "marketing-ops",
    vendor: "linkedin", category: "advertising", item: "LinkedIn Ads, shipper campaign", itemKey: "linkedin-ads-shippers",
    amountCents: 1_238_15, cycle: "usage",
    justification: "January contract season message. Spend is 2% above November.",
  },
  {
    key: "tablets-buffalo", minutes: 7, agent: "fleet-ops",
    vendor: "cdw", category: "hardware", item: "Galaxy Tab Active5 Pro tablets with mounts for Buffalo, 5",
    itemKey: "tablet-kit-active5-pro-mount", amountCents: 4_909_95, cycle: "one-time",
    justification: "Five Buffalo tractors get the same tablets, with a $112.99 mount for each cab.",
  },
  {
    key: "dispatcher-gift-cards", minutes: 9, agent: "recruiting",
    vendor: "perkwillow", category: "gift-cards", item: "Gift cards for dispatcher referrals, 10", itemKey: "gift-cards",
    amountCents: 500_00, cycle: "one-time",
    justification: "Staff who refer a dispatcher get a $50 card on the day of the interview.",
  },
  {
    key: "philadelphia-train-january", minutes: 14, agent: "travel",
    vendor: "amtrak", category: "travel", item: "Train to Philadelphia, 2 people, January 7",
    itemKey: "train-philadelphia-2027-01-07", amountCents: 124_00, cycle: "one-time",
    justification: "Caleb and Elin return to the food importer with a contract.",
  },
  {
    key: "descartes-december", minutes: 12, agent: "procurement",
    vendor: "descartes", category: "saas", item: "Customs manifest filings, November", itemKey: "descartes-emanifest",
    amountCents: 1_267_50, currency: "CAD", cycle: "usage",
    justification: "507 manifests for November at CA$2.50. The border receipts agree.",
  },
  {
    key: "notlon-workspace", minutes: 10, agent: "support-ops",
    vendor: "notlon", category: "saas", item: "Notlon team workspace, 10 seats", itemKey: "notlon-workspace",
    amountCents: 240_00, cycle: "monthly",
    justification: "The support handbook moves to the same tool as the operations handbook.",
  },
  {
    key: "outlook-2", minutes: 19, agent: "research",
    vendor: "upwork", category: "contractors", item: "Freelance analyst, 2027 outlook, part 2 of 2",
    itemKey: "outlook-2027-part-2", amountCents: 1_475_00, cycle: "one-time",
    justification: "Final part, with $25 for one extra lane. Elin accepted it this morning.",
  },
  {
    key: "support-headsets", minutes: 13, agent: "support-ops",
    vendor: "cdw", category: "hardware", item: "Wireless headsets, 10", itemKey: "wireless-headset",
    amountCents: 899_50, cycle: "one-time",
    justification: "Nine holiday temps and one broken headset. $89.95 each.",
  },
  {
    key: "indeed-december", minutes: 17, agent: "recruiting",
    vendor: "indeed", category: "advertising", item: "Indeed sponsored driver jobs", itemKey: "indeed-driver-jobs",
    amountCents: 985_40, cycle: "usage",
    justification: "The January class still has seven open seats, so the ads run through the holidays.",
  },
  {
    key: "carlisle-van", minutes: 11, agent: "travel",
    vendor: "enterprise", category: "travel", item: "Passenger van, Carlisle, 2 days", itemKey: "rental-carlisle-2026-12-18",
    amountCents: 218_64, cycle: "one-time",
    justification: "Shuttles the night crew to the holiday lunch tomorrow and back.",
  },
  {
    key: "laptops-january", minutes: 14, agent: "procurement",
    vendor: "dell", category: "hardware", item: "Dell Pro 14 laptops with docks, 6", itemKey: "dell-pro-14",
    amountCents: 10_313_94, cycle: "one-time",
    justification: "Six people start on January 4. $1,529.00 for each laptop and $189.99 for the dock.",
  },
  {
    key: "break-room-tables", minutes: 16, agent: "office-ops",
    vendor: "staples", category: "office", item: "Break room tables, 4", itemKey: "break-room-table",
    amountCents: 1_159_96, cycle: "one-time",
    justification: "The Harrisburg break room seats 24, and 40 people eat there at noon.",
  },
  {
    key: "power-adapters", minutes: 12, agent: "procurement",
    vendor: "cdw", category: "hardware", item: "Replacement laptop power adapters, 6", itemKey: "laptop-power-adapter",
    amountCents: 233_94, cycle: "one-time",
    justification: "IT has none left, and two dispatchers are sharing one.",
  },
  {
    key: "webinar-transcript", minutes: 10, agent: "marketing-ops",
    vendor: "voxlark", category: "saas", item: "Webinar transcript, one hour", itemKey: "webinar-transcript",
    amountCents: 38_00, cycle: "one-time",
    justification: "Needed for blog.",
  },
  {
    key: "homepage-takeover-again", minutes: 18, agent: "marketing-ops",
    vendor: "freightwaves", category: "advertising", item: "Homepage takeover, five days in January",
    itemKey: "freightwaves-homepage-takeover", amountCents: 4_875_00, cycle: "one-time",
    justification: "Two days shorter than Tuesday's request, so the price is now under $5,000.",
  },
  {
    key: "savannah-room-january", minutes: 13, agent: "travel",
    vendor: "marriott", category: "travel", item: "Room in Savannah, 3 nights, January 11",
    itemKey: "rooms-savannah-2027-01-11", amountCents: 477_00, cycle: "one-time",
    justification: "Wendell oversees the first week of the yard repaving. $159 a night.",
  },
  {
    key: "reserved-databases", minutes: 15, agent: "dev-infra",
    vendor: "aws", category: "cloud", item: "Reserved database instances, 3 years, 2 units",
    itemKey: "aws-reserved-databases", amountCents: 31_480_00, cycle: "one-time",
    justification: "Three years paid upfront costs less than half of what we pay by the hour.",
  },
  {
    key: "ads-evening", minutes: 20, localTime: "21:47", agent: "marketing-ops",
    vendor: "google-ads", category: "advertising", item: "Google Ads, holiday shipping searches",
    itemKey: "google-ads-holiday", amountCents: 1_180_00, cycle: "usage",
    justification: "Searches for last-minute freight doubled after 6 PM, so I raised tonight's budget.",
  },
  {
    key: "driver-courses-december", minutes: 12, agent: "learning",
    vendor: "jj-keller", category: "training", item: "Online driver safety courses", itemKey: "jj-keller-online-courses",
    amountCents: 316_00, cycle: "monthly", renews: "driver-courses-2026-11-18",
    justification: "Monthly renewal. Every driver takes two courses a quarter.",
  },
  {
    key: "jetbrains-january", minutes: 9, agent: "dev-infra",
    vendor: "jetbrains", category: "dev-tools", item: "JetBrains All Products Pack, 1 license",
    itemKey: "jetbrains-extra-license", amountCents: 979_00, cycle: "annual",
    justification: "A seventh developer joins Priyanka's team on January 4.",
  },
  {
    key: "new-york-train-january", minutes: 16, agent: "travel",
    vendor: "amtrak", category: "travel", item: "Train to New York, January 14", itemKey: "train-new-york-2027-01-14",
    amountCents: 146_00, cycle: "one-time",
    justification: "Tobias signs the equipment loan at the bank.",
  },
  {
    key: "pallet-labels", minutes: 11, agent: "procurement",
    vendor: "uline", category: "office", item: "Pallet labels, 4 rolls", itemKey: "pallet-labels",
    amountCents: 164_20, cycle: "one-time",
    justification: "Savannah changes to the new pallet numbering on January 1.",
  },
];

export const INCOMING_BY_KEY: Readonly<Record<string, IncomingEntry>> = Object.fromEntries(
  INCOMING.map((entry) => [entry.key, entry]),
);
