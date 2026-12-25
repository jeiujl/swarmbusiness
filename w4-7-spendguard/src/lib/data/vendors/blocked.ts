import type { VendorListing } from "./listing";

/** Invented companies on the blocked list Accounts Payable kept before the workspace opened. None is a real business. */
export const BLOCKED_AT_OPENING: readonly VendorListing[] = [
  {
    id: "tonerfield", name: "Tonerfield Supply", domain: "tonerfield.example", category: "office", risk: "high",
    note: "Calls the front desk as if it were our copier company, then invoices for toner nobody ordered.",
    usual: [400_00, 600_00, "one-time", "order"], since: "2025-11-18 10:30", by: "marisol-vega",
  },
  {
    id: "domrenew", name: "Domrenew Bureau", domain: "domrenew.example", category: "cloud", risk: "high",
    note: "Mails renewal notices for domains we hold with someone else.",
    usual: [200_00, 400_00, "one-time", "notice"], since: "2026-01-27 09:10", by: "marisol-vega",
  },
  {
    id: "keyharrow", name: "Keyharrow", domain: "keyharrow.example", category: "saas", risk: "high",
    note: "Sells license keys that stop working after a few weeks. We lost $640 on them in 2025.",
    usual: [200_00, 600_00, "one-time", "order"], since: "2025-12-09 15:45", by: "ifeoma-okafor",
  },
  {
    id: "clickthresh", name: "Clickthresh Media", domain: "clickthresh.example", category: "advertising", risk: "high",
    note: "Ad network. In the spring 2026 trial, nine of ten clicks came from the same few servers.",
    usual: [600_00, 1_500_00, "one-time", "campaign"], since: "2026-05-06 13:20", by: "marisol-vega",
  },
  {
    id: "coinwick", name: "Coinwick", domain: "coinwick.example", category: "crypto", risk: "high",
    note: "Crypto exchange. Company policy rules out holding or paying in tokens.",
    usual: [100_00, 1_000_00, "one-time", "purchase"], since: "2026-04-14 11:00", by: "tobias-lindqvist",
  },
  {
    id: "fuelspar", name: "Fuelspar", domain: "fuelspar.example", category: "gift-cards", risk: "high",
    note: "Prepaid fuel cards that cannot be cancelled or traced to a truck.",
    usual: [500_00, 2_000_00, "one-time", "order"], since: "2026-03-25 14:40", by: "ifeoma-okafor",
  },
];
