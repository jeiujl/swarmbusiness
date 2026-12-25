import type { VendorListing } from "./listing";

/** Invented companies, on nobody's approved list yet. A web search found no real business with any of these names. */

/** Known to Accounts Payable before the workspace opened. */
export const UNLISTED_AT_OPENING: readonly VendorListing[] = [
  {
    id: "perkwillow", name: "Perkwillow", domain: "perkwillow.example", category: "gift-cards", risk: "medium",
    note: "Gift cards and vouchers. Turned up on an expense claim in June. No agreement.",
    usual: [100_00, 500_00, "one-time", "order"], since: "2026-06-18 14:15", by: "ifeoma-okafor",
  },
  {
    id: "leadmoor", name: "Leadmoor Direct", domain: "leadmoor.example", category: "data", risk: "medium",
    note: "Sells contact lists by the thousand. Will not say where the contacts come from.",
    usual: [1_200_00, 2_000_00, "one-time", "list"], since: "2026-06-24 10:40", by: "ifeoma-okafor",
  },
];

/** Local suppliers that came in unlisted and were approved once their papers were in order. */
export const SWATARA: VendorListing = {
  id: "swatara", name: "Swatara Pallet Exchange", domain: "swatara-pallets.example", category: "hardware", risk: "low",
  note: "Recycled pallets, 12 miles from Carlisle. Ordered by phone, delivered the next day.",
  usual: [800_00, 1_300_00, "one-time", "delivery"], since: "2026-07-15 15:20", by: "ifeoma-okafor",
};

export const KETTLE_AND_CRATE: VendorListing = {
  id: "kettle-and-crate", name: "Kettle & Crate Catering", domain: "kettleandcrate.example", category: "events", risk: "low",
  note: "Caterer in Harrisburg that delivers to the docks. Priced per person.",
  usual: [400_00, 3_200_00, "one-time", "event"], since: "2026-07-20 13:10", by: "ifeoma-okafor",
};

/** Already approved when the workspace opened. */
export const BLUE_LINDEN: VendorListing = {
  id: "blue-linden", name: "Blue Linden Coffee", domain: "bluelinden.example", category: "office", risk: "low",
  note: "Monthly coffee and filter delivery to two buildings. Cancel with 30 days' notice.",
  usual: [280_00, 340_00, "monthly", "month"], since: "2025-11-06 09:05", by: "ifeoma-okafor",
};

export const PIXELFERN: VendorListing = {
  id: "pixelfern", name: "Pixelfern", domain: "pixelfern.example", category: "saas", risk: "low",
  note: "Icon and illustration library. No earlier purchases.",
  usual: [250_00, 400_00, "annual", "year"], since: "2026-09-17 10:50", by: "ifeoma-okafor",
};

export const VOXLARK: VendorListing = {
  id: "voxlark", name: "Voxlark", domain: "voxlark.example", category: "saas", risk: "medium",
  note: "Turns recordings into text. Would hold customer calls, and nobody has checked how it stores them.",
  usual: [500_00, 700_00, "monthly", "month"], since: "2026-10-08 11:05", by: "ifeoma-okafor",
};

export const LANEGLASS: VendorListing = {
  id: "laneglass", name: "Laneglass Data", domain: "laneglass.example", category: "data", risk: "medium",
  note: "Daily rates for short-haul lanes. Two-person company with no references yet.",
  usual: [3_600_00, 4_200_00, "annual", "year"], since: "2026-11-10 09:30", by: "ifeoma-okafor",
};

export const DOCKMOSS: VendorListing = {
  id: "dockmoss", name: "Dockmoss Safety", domain: "dockmoss.example", category: "hardware", risk: "medium",
  note: "Dock lights and wheel chocks sold as a bundle. No account and no tax form on file.",
  usual: [900_00, 1_600_00, "one-time", "order"], since: "2026-12-03 13:05", by: "ifeoma-okafor",
};

export const HAULWICK: VendorListing = {
  id: "haulwick", name: "Haulwick Jobs", domain: "haulwick.example", category: "advertising", risk: "medium",
  note: "Job board for drivers. Launched this year, so there are no results to compare.",
  usual: [400_00, 800_00, "one-time", "listing"], since: "2026-12-15 16:20", by: "ifeoma-okafor",
};

export const NORTHQUILL: VendorListing = {
  id: "northquill", name: "Northquill Research", domain: "northquill.example", category: "data", risk: "low",
  note: "Survey reports on UK and Irish shippers. Invoices in pounds.",
  usual: [1_200_00, 1_900_00, "one-time", "report"], since: "2026-12-16 09:15", by: "ifeoma-okafor",
};

export const TOKENQUAY: VendorListing = {
  id: "tokenquay", name: "Tokenquay", domain: "tokenquay.example", category: "api-credits", risk: "medium",
  note: "Resells prepaid API credits. No agreement, no tax form and no earlier purchases.",
  usual: [3_000_00, 6_000_00, "annual", "year"], since: "2026-12-17 08:50", by: "ifeoma-okafor",
};

export const NOTLON: VendorListing = {
  id: "notlon", name: "Notlon", domain: "notlon.example", category: "saas", risk: "high",
  note: "The name is one letter away from Notion, which we already pay for. Check the web address first.",
  usual: [100_00, 250_00, "monthly", "month"], since: "2026-12-17 08:58", by: "ifeoma-okafor",
};
