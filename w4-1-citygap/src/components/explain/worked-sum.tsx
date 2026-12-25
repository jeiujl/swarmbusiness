import * as format from "@/lib/format";
import type { ExplainLine } from "@/lib/types";

/** Keeps an operator with the number after it, so a long sum breaks before "×" and never after. */
function breakable(worked: string): string {
  return worked.replace(/ ([×÷−+^]) /g, " $1\u00a0");
}

/** One sum with its numbers filled in, and its answer. */
export function WorkedSum({ label, worked, value, unit }: ExplainLine) {
  return (
    <div className="py-1.5">
      <dt className="text-caption text-ink-2">{label}</dt>
      <dd className="figure text-caption wrap-anywhere">
        {breakable(worked)} <span className="whitespace-nowrap">=&nbsp;<span className="font-medium">{format.quantity(value, unit)}</span></span>
      </dd>
    </div>
  );
}
