import { cn } from "@/lib/cn";

/** Four ticks from the policy strip: three routine checks, and the one that stops a purchase. In the color of the text. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg width="25" height="16" viewBox="0 0 25 16" aria-hidden className={cn("shrink-0 fill-current", className)}>
      <rect x="0" y="10" width="4" height="6" rx="0.5" />
      <rect x="7" y="10" width="4" height="6" rx="0.5" />
      <rect x="14" y="0" width="4" height="16" rx="0.5" />
      <rect x="21" y="10" width="4" height="6" rx="0.5" />
    </svg>
  );
}
