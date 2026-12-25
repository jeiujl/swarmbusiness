import { cn } from "@/lib/cn";

/** Says what the figures are, on every screen, at every size. The wording is fixed. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <p className={cn("rounded-sm border border-control px-2 py-0.5 text-xs font-medium text-ink", className)}>
      Simulated demo data — no real payments.
    </p>
  );
}
