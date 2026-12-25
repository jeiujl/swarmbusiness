import { cn } from "@/lib/cn";
import type { VendorStatus } from "@/lib/types";

export const VENDOR_STATUS_LABEL: Record<VendorStatus, string> = {
  approved: "Approved",
  unknown: "Not listed",
  blocked: "Blocked",
};

/**
 * Where a vendor stands on the company's list. The glyph is an entry on that list: filled when approved, empty when
 * missing, struck out when blocked. Only "Blocked" is colored, because it alone always decides a purchase.
 */
export function VendorStatusTag({ status, className }: { status: VendorStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap",
        status === "blocked" ? "text-deny-ink" : "text-ink-2",
        className,
      )}
    >
      <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden className="shrink-0 stroke-current">
        <rect x="0.5" y="0.5" width="8" height="8" rx="1" className={status === "approved" ? "fill-current" : "fill-none"} />
        {status === "blocked" ? <path d="M1 8 8 1" /> : null}
      </svg>
      {VENDOR_STATUS_LABEL[status]}
    </span>
  );
}
