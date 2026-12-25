import { money } from "@/lib/format";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The value, and on its own line how it is made up: "$885 a month". A lead worth
 * nothing yet says why instead of showing $0.
 * Pass `contents` in a wrapping row to keep the row's other facts beside the value.
 */
export function LeadValue({
  lead,
  className,
}: {
  lead: Pick<Lead, "value" | "valueNote">;
  className?: string;
}) {
  if (lead.value <= 0) {
    return (
      <span className={cn("min-w-0 text-ink-3", className)}>{lead.valueNote ?? "No value yet"}</span>
    );
  }
  return (
    <span className={cn("inline-flex min-w-0 flex-col", className)}>
      <span className="font-medium tabular-nums">{money(lead.value)}</span>
      {lead.valueNote && (
        <span className="order-last w-full text-xs text-ink-3">{lead.valueNote}</span>
      )}
    </span>
  );
}
