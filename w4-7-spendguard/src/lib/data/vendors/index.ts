import type { Vendor } from "@/lib/types";
import { APPROVED_VENDORS } from "./approved";
import { BLOCKED_AT_OPENING } from "./blocked";
import { toVendor } from "./listing";
import { BLUE_LINDEN, UNLISTED_AT_OPENING } from "./unlisted";

/** The vendor list on July 1, 2026. Vendors that turned up later are added in `timeline.ts`. */
export const OPENING_VENDORS: readonly Vendor[] = [
  ...APPROVED_VENDORS.map((listing) => toVendor(listing, "approved")),
  toVendor(BLUE_LINDEN, "approved"),
  ...UNLISTED_AT_OPENING.map((listing) => toVendor(listing, "unknown")),
  ...BLOCKED_AT_OPENING.map((listing) => toVendor(listing, "blocked")),
];
