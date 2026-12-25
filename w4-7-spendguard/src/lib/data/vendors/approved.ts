import type { VendorListing } from "./listing";

/**
 * Real companies, all approved. Notes describe Marrowby's own arrangement and nothing else. Where a plan and a seat
 * count are named, the price is the published list price in late 2026; every other figure is made up.
 */
export const APPROVED_VENDORS: readonly VendorListing[] = [
  {
    id: "slack", name: "Slack", domain: "slack.com", category: "saas", risk: "low",
    note: "Monthly plan for office and dispatch staff. Procurement checks the seat count each quarter.",
    usual: [950_00, 1_150_00, "monthly", "month"], since: "2025-02-10 11:20", by: "ifeoma-okafor",
  },
  {
    id: "notion", name: "Notion", domain: "notion.com", category: "saas", risk: "low",
    note: "Holds the operations handbook. Monthly plan with no end date.",
    usual: [720_00, 1_050_00, "monthly", "month"], since: "2025-04-02 14:05", by: "ifeoma-okafor",
  },
  {
    id: "microsoft", name: "Microsoft", domain: "microsoft.com", category: "saas", risk: "low",
    note: "Annual commitment billed monthly. Renews in June 2027.",
    usual: [3_300_00, 3_900_00, "monthly", "month"], since: "2024-06-17 09:40", by: "ifeoma-okafor",
  },
  {
    id: "descartes", name: "Descartes", domain: "descartes.com", category: "saas", risk: "low",
    note: "Files customs manifests for the Buffalo crossings. Billed in Canadian dollars.",
    usual: [780_00, 980_00, "usage", "month"], since: "2025-01-21 10:15", by: "ifeoma-okafor",
  },
  {
    id: "openai", name: "OpenAI", domain: "openai.com", category: "api-credits", risk: "low",
    note: "Prepaid credits on one company account, bought by Procurement and Research.",
    usual: [200_00, 500_00, "usage", "top-up"], since: "2026-03-09 13:30", by: "ifeoma-okafor",
  },
  {
    id: "anthropic", name: "Anthropic", domain: "anthropic.com", category: "api-credits", risk: "low",
    note: "Prepaid credits for the invoice reader. Auto-reload is off.",
    usual: [500_00, 700_00, "usage", "top-up"], since: "2026-02-18 15:10", by: "ifeoma-okafor",
  },
  {
    id: "aws", name: "Amazon Web Services", domain: "aws.amazon.com", category: "cloud", risk: "low",
    note: "Hosts the dispatch system and the tracking site. Billed on the third of each month.",
    usual: [4_000_00, 4_900_00, "usage", "month"], since: "2023-09-12 10:00", by: "ifeoma-okafor",
  },
  {
    id: "google-cloud", name: "Google Cloud", domain: "cloud.google.com", category: "cloud", risk: "low",
    note: "Map and routing calls for the driver app. Priyanka gets an alert at $1,000 a month.",
    usual: [650_00, 900_00, "usage", "month"], since: "2024-11-05 16:20", by: "ifeoma-okafor",
  },
  {
    id: "cloudflare", name: "Cloudflare", domain: "cloudflare.com", category: "cloud", risk: "low",
    note: "One business plan and the domain for the customer tracking site.",
    usual: [200_00, 250_00, "monthly", "month"], since: "2025-03-19 09:25", by: "ifeoma-okafor",
  },
  {
    id: "github", name: "GitHub", domain: "github.com", category: "dev-tools", risk: "low",
    note: "Ten seats for the dispatch software team. Paid monthly.",
    usual: [40_00, 60_00, "monthly", "month"], since: "2023-09-12 10:10", by: "ifeoma-okafor",
  },
  {
    id: "google-ads", name: "Google Ads", domain: "ads.google.com", category: "advertising", risk: "low",
    note: "Search ads for brokerage quotes. Caleb sets the monthly cap.",
    usual: [1_000_00, 2_600_00, "usage", "invoice"], since: "2024-01-16 13:00", by: "ifeoma-okafor",
  },
  {
    id: "linkedin", name: "LinkedIn", domain: "linkedin.com", category: "advertising", risk: "low",
    note: "Used by Marketing for ads and by Recruiting for hiring. Each team pays its own invoice.",
    usual: [1_000_00, 2_000_00, "usage", "invoice"], since: "2024-08-27 10:35", by: "ifeoma-okafor",
  },
  {
    id: "hubspot", name: "HubSpot", domain: "hubspot.com", category: "saas", risk: "low",
    note: "Six seats for marketing and inside sales. Paid monthly.",
    usual: [890_00, 1_140_00, "monthly", "month"], since: "2025-05-14 14:50", by: "ifeoma-okafor",
  },
  {
    id: "freightwaves", name: "FreightWaves", domain: "freightwaves.com", category: "data", risk: "low",
    note: "One market data seat, plus sponsorships that Marketing orders one at a time.",
    usual: [1_200_00, 1_400_00, "monthly", "month"], since: "2025-01-08 09:30", by: "ifeoma-okafor",
  },
  {
    id: "4imprint", name: "4imprint", domain: "4imprint.com", category: "advertising", risk: "low",
    note: "Printed gifts for customers and drivers. Net 30 terms.",
    usual: [350_00, 5_500_00, "one-time", "order"], since: "2025-07-29 15:15", by: "ifeoma-okafor",
  },
  {
    id: "zendesk", name: "Zendesk", domain: "zendesk.com", category: "saas", risk: "low",
    note: "Help desk for tracking and claims tickets. Paid monthly so seats can change with the season.",
    usual: [1_380_00, 1_725_00, "monthly", "month"], since: "2024-10-03 11:05", by: "ifeoma-okafor",
  },
  {
    id: "twilio", name: "Twilio", domain: "twilio.com", category: "telecom", risk: "low",
    note: "Prepaid balance for delivery texts. Top-ups are made by hand.",
    usual: [500_00, 900_00, "usage", "top-up"], since: "2025-02-25 10:55", by: "ifeoma-okafor",
  },
  {
    id: "ringcentral", name: "RingCentral", domain: "ringcentral.com", category: "telecom", risk: "low",
    note: "26 lines for support and dispatch. Agreement runs to May 2027.",
    usual: [840_00, 1_000_00, "monthly", "month"], since: "2024-05-20 13:35", by: "ifeoma-okafor",
  },
  {
    id: "verizon", name: "Verizon", domain: "verizon.com", category: "telecom", risk: "low",
    note: "Data lines for the tablets in the trucks. Wendell adds and drops lines.",
    usual: [1_100_00, 1_350_00, "usage", "month"], since: "2024-03-11 09:20", by: "ifeoma-okafor",
  },
  {
    id: "indeed", name: "Indeed", domain: "indeed.com", category: "advertising", risk: "low",
    note: "Sponsored driver and dock jobs. Billed each time spend reaches the cap.",
    usual: [700_00, 1_000_00, "usage", "invoice"], since: "2024-08-27 10:50", by: "ifeoma-okafor",
  },
  {
    id: "checkr", name: "Checkr", domain: "checkr.com", category: "data", risk: "low",
    note: "Background and driving record checks. Billed per person hired.",
    usual: [1_000_00, 1_700_00, "usage", "month"], since: "2025-06-04 16:05", by: "ifeoma-okafor",
  },
  {
    id: "statista", name: "Statista", domain: "statista.com", category: "data", risk: "low",
    note: "One market reports account for Strategy. Billed in euros.",
    usual: [205_00, 225_00, "monthly", "month"], since: "2025-10-15 14:25", by: "ifeoma-okafor",
  },
  {
    id: "samsara", name: "Samsara", domain: "samsara.com", category: "saas", risk: "low",
    note: "Trackers and cameras in 96 trucks. Three-year agreement, renews in March 2028.",
    usual: [2_900_00, 3_400_00, "monthly", "month"], since: "2025-03-03 10:45", by: "ifeoma-okafor",
  },
  {
    id: "dat", name: "DAT Freight & Analytics", domain: "dat.com", category: "saas", risk: "low",
    note: "Three load board seats for the return-load desk. Paid monthly.",
    usual: [950_00, 1_050_00, "monthly", "month"], since: "2024-02-06 11:30", by: "ifeoma-okafor",
  },
  {
    id: "cdw", name: "CDW", domain: "cdw.com", category: "hardware", risk: "low",
    note: "Business account with quoted pricing. Net 30 terms.",
    usual: [200_00, 12_000_00, "one-time", "order"], since: "2023-09-12 10:25", by: "ifeoma-okafor",
  },
  {
    id: "dell", name: "Dell", domain: "dell.com", category: "hardware", risk: "low",
    note: "Standard laptop for new starters. Prices come from a quarterly quote.",
    usual: [1_500_00, 13_000_00, "one-time", "order"], since: "2023-09-12 10:30", by: "ifeoma-okafor",
  },
  {
    id: "goodyear", name: "Goodyear", domain: "goodyear.com", category: "hardware", risk: "low",
    note: "Fleet account for truck and trailer tires. Orders need an inspection sheet.",
    usual: [2_300_00, 5_500_00, "one-time", "order"], since: "2024-04-09 15:40", by: "ifeoma-okafor",
  },
  {
    id: "grainger", name: "Grainger", domain: "grainger.com", category: "hardware", risk: "low",
    note: "Shop and safety supplies on a business account. Free delivery to Carlisle.",
    usual: [90_00, 1_400_00, "one-time", "order"], since: "2023-10-24 09:15", by: "ifeoma-okafor",
  },
  {
    id: "ryder", name: "Ryder", domain: "ryder.com", category: "contractors", risk: "low",
    note: "Trailer service at the Carlisle yard, ordered per visit.",
    usual: [900_00, 2_200_00, "one-time", "visit"], since: "2025-08-12 13:20", by: "ifeoma-okafor",
  },
  {
    id: "uline", name: "Uline", domain: "uline.com", category: "office", risk: "low",
    note: "Labels, tape and packing supplies for the docks. Next-day delivery.",
    usual: [150_00, 600_00, "one-time", "order"], since: "2023-10-24 09:25", by: "ifeoma-okafor",
  },
  {
    id: "staples", name: "Staples", domain: "staples.com", category: "office", risk: "low",
    note: "Paper, toner and furniture on a business account.",
    usual: [120_00, 1_650_00, "one-time", "order"], since: "2023-10-24 09:35", by: "ifeoma-okafor",
  },
  {
    id: "amazon-business", name: "Amazon Business", domain: "business.amazon.com", category: "office", risk: "low",
    note: "Small orders the office suppliers do not stock. Delivery to Harrisburg only.",
    usual: [30_00, 800_00, "one-time", "order"], since: "2024-01-30 14:10", by: "ifeoma-okafor",
  },
  {
    id: "delta", name: "Delta Air Lines", domain: "delta.com", category: "travel", risk: "low",
    note: "Corporate account. Main cabin fares only.",
    usual: [180_00, 2_400_00, "one-time", "booking"], since: "2024-02-20 10:05", by: "ifeoma-okafor",
  },
  {
    id: "marriott", name: "Marriott", domain: "marriott.com", category: "travel", risk: "low",
    note: "Agreed room rates in Harrisburg and Savannah through December 2027.",
    usual: [140_00, 2_900_00, "one-time", "booking"], since: "2026-05-12 11:55", by: "ifeoma-okafor",
  },
  {
    id: "enterprise", name: "Enterprise", domain: "enterprise.com", category: "travel", risk: "low",
    note: "Rental cars and vans on the company rate. Damage cover is included.",
    usual: [90_00, 700_00, "one-time", "rental"], since: "2024-02-20 10:20", by: "ifeoma-okafor",
  },
  {
    id: "amtrak", name: "Amtrak", domain: "amtrak.com", category: "travel", risk: "low",
    note: "Used for Philadelphia and New York day trips from Harrisburg.",
    usual: [50_00, 400_00, "one-time", "booking"], since: "2024-02-20 10:30", by: "ifeoma-okafor",
  },
  {
    id: "jj-keller", name: "J. J. Keller & Associates", domain: "jjkeller.com", category: "training", risk: "low",
    note: "Driver safety courses and compliance workbooks. Courses renew monthly.",
    usual: [300_00, 360_00, "monthly", "month"], since: "2024-07-08 13:45", by: "ifeoma-okafor",
  },
  {
    id: "red-cross", name: "American Red Cross", domain: "redcross.org", category: "training", risk: "low",
    note: "First aid and CPR classes, booked by the seat.",
    usual: [200_00, 1_100_00, "one-time", "class"], since: "2025-09-03 09:50", by: "ifeoma-okafor",
  },
  {
    id: "udemy", name: "Udemy Business", domain: "business.udemy.com", category: "training", risk: "low",
    note: "Online courses for office staff. Annual plan, renews in July 2027.",
    usual: [2_160_00, 3_600_00, "annual", "year"], since: "2026-06-23 15:25", by: "ifeoma-okafor",
  },
];

/** These two joined the list after the workspace opened. */
export const JETBRAINS: VendorListing = {
  id: "jetbrains", name: "JetBrains", domain: "jetbrains.com", category: "dev-tools", risk: "low",
  note: "Annual licenses for the software team. Renews in September 2027.",
  usual: [900_00, 7_000_00, "annual", "year"], since: "2026-09-22 11:45", by: "ifeoma-okafor",
};

export const UPWORK: VendorListing = {
  id: "upwork", name: "Upwork", domain: "upwork.com", category: "contractors", risk: "low",
  note: "Freelance analysts, paid by milestone. Each project needs a signed scope before work starts.",
  usual: [1_200_00, 2_000_00, "one-time", "milestone"], since: "2026-09-14 09:50", by: "ifeoma-okafor",
};
