import { fromLocal } from "@/lib/time";
import type { BillingCycle, CategoryId, Cents, Vendor } from "@/lib/types";
import { reviewerName, type ReviewerId } from "../people";

/** A vendor record as it was when the workspace opened, or when someone added it. */
export interface VendorListing {
  id: string;
  name: string;
  domain: string;
  category: CategoryId;
  risk: Vendor["riskLevel"];
  note: string;
  /** Lowest and highest usual charge, how it is billed, and what one charge is called. */
  usual: readonly [lowCents: Cents, highCents: Cents, cycle: BillingCycle, per: string];
  /** Company wall-clock time the current status was set, and who set it. */
  since: string;
  by: ReviewerId;
}

export function toVendor(listing: VendorListing, status: Vendor["status"]): Vendor {
  const [lowCents, highCents, cycle, per] = listing.usual;
  return {
    id: listing.id,
    name: listing.name,
    domain: listing.domain,
    category: listing.category,
    status,
    riskLevel: listing.risk,
    riskNote: listing.note,
    typicalPrice: { lowCents, highCents, cycle, per },
    statusChangedAt: fromLocal(listing.since),
    statusChangedBy: reviewerName(listing.by),
  };
}
