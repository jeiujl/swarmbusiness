import { seedQuotes } from "@/lib/desk";
import { findRfq } from "@/lib/documents";
import { wholeDays } from "@/lib/roi-measure";
import type { Quote } from "@/lib/types";

/**
 * The quotes the calculator starts from: every whole day up to yesterday, the
 * sample company's included, so the figure for a year is the same all day long.
 */
export function deskAtMidnight(
  { quotes, filed, renumbered }: {
    /** Everything on file. */
    quotes: Quote[];
    /** What was filed in this browser. */
    filed: Quote[];
    /** Samples that gave their number away, by that number. */
    renumbered: Record<string, unknown>;
  },
  now: Date,
): Quote[] {
  // Early in the morning the sample's quotes of today are dated yesterday. They are left out at any hour.
  const samples = seedQuotes().filter(({ id, rfqId }) => !(id in renumbered) && findRfq(rfqId ?? "")?.daysAgo !== 0);
  const known = new Set([...filed, ...samples].map(({ id }) => id));
  const before = wholeDays(quotes.filter(({ id }) => known.has(id)), samples, now);
  // Always added up in the same order, so not even a rounding depends on what was clicked.
  return before.sort((a, b) => a.id.localeCompare(b.id));
}
