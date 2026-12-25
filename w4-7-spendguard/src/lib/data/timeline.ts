import { fromLocal } from "@/lib/time";
import type { VendorStatus } from "@/lib/types";
import type { Command, CommandOf } from "@/lib/workspace/commands";
import type { ReviewerId } from "./people";
import { SECOND_DRAFT, THIRD_DRAFT } from "./policies";
import { JETBRAINS, UPWORK } from "./vendors/approved";
import { toVendor, type VendorListing } from "./vendors/listing";
import {
  DOCKMOSS, HAULWICK, KETTLE_AND_CRATE, LANEGLASS, NORTHQUILL, NOTLON, PIXELFERN, SWATARA, TOKENQUAY, VOXLARK,
} from "./vendors/unlisted";

const listed = (listing: VendorListing, status: VendorStatus): Command => ({
  type: "addVendor",
  vendor: toVendor(listing, status),
  reviewerId: listing.by,
  at: fromLocal(listing.since),
});

const moved = (at: string, vendorId: string, status: VendorStatus, note: string): Command => ({
  type: "setVendorStatus", vendorId, status, note, reviewerId: "ifeoma-okafor" satisfies ReviewerId, at: fromLocal(at),
});

const published = (at: string, draft: CommandOf<"publishPolicy">["draft"], note: string): Command => ({
  type: "publishPolicy", draft, note, reviewerId: "marisol-vega" satisfies ReviewerId, at: fromLocal(at),
});

const exported = (at: string, month: string): Command => ({
  type: "recordExport", label: `Spend Controls Report for ${month}, PDF`,
  reviewerId: "marisol-vega" satisfies ReviewerId, at: fromLocal(at),
});

/** Everything other than purchases that people did before the demo opens. */
export const TIMELINE: readonly Command[] = [
  // Local suppliers start unlisted and are approved once their papers are in order.
  listed(SWATARA, "unknown"),
  moved("2026-07-30 10:20", "swatara", "approved", "W-9 and proof of insurance on file. Net 30 terms agreed."),
  listed(KETTLE_AND_CRATE, "unknown"),
  moved("2026-08-18 09:40", "kettle-and-crate", "approved", "Insurance papers and W-9 received. The July lunch went well."),

  // The contact list Marketing was allowed to test in August did not hold up.
  moved(
    "2026-09-08 15:10", "leadmoor", "blocked",
    "31% of the addresses from the August list bounced, and two shippers asked how we got their details.",
  ),

  listed(UPWORK, "approved"),
  listed(PIXELFERN, "unknown"),
  listed(JETBRAINS, "approved"),
  listed(VOXLARK, "unknown"),
  listed(LANEGLASS, "unknown"),
  listed(DOCKMOSS, "unknown"),
  listed(HAULWICK, "unknown"),
  listed(NORTHQUILL, "unknown"),
  listed(TOKENQUAY, "unknown"),
  listed(NOTLON, "unknown"),

  published(
    "2026-09-01 14:30", SECOND_DRAFT,
    "All 12 purchases between $2,500 and $5,000 in July and August were approved, so the review limit goes up to $5,000. "
      + "Two agents bought the same labels 12 days apart, so the duplicate window goes from 7 to 14 days. "
      + "Two months of history is enough to turn on the price, new vendor and confidence checks. "
      + "Marketing and Fleet Ops get their peak season budgets.",
  ),
  published(
    "2026-11-02 15:10", THIRD_DRAFT,
    "October showed three gaps. One scanner purchase came in as three orders, an ad order went through near midnight on a "
      + "Saturday, and one approval released $12,232 of laptops.",
  ),

  // Two gift-card attempts in 14 minutes.
  {
    type: "setAgentFrozen", agentId: "learning", frozen: true, reviewerId: "marisol-vega", at: fromLocal("2026-12-09 09:05"),
    note: "Tried to buy gift cards twice in 14 minutes. Frozen until Dana finds out what it was asked to do.",
  },
  {
    type: "editVendorNote", vendorId: "perkwillow", riskLevel: "high",
    reviewerId: "marisol-vega", at: fromLocal("2026-12-09 09:12"),
    riskNote: "Gift cards and vouchers. Three agents have tried to order here since July, and every order was denied.",
  },

  exported("2026-08-03 09:05", "July 2026"),
  exported("2026-09-01 08:50", "August 2026"),
  exported("2026-10-01 09:12", "September 2026"),
  exported("2026-11-02 09:10", "October 2026"),
  exported("2026-12-01 09:08", "November 2026"),
];
