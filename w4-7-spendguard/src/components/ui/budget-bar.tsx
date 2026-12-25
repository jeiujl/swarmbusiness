import { cn } from "@/lib/cn";
import { formatDollars, formatMoney } from "@/lib/money";
import type { Cents } from "@/lib/types";
import { Hatch } from "./hatch";

export interface BudgetBarProps {
  budgetCents: Cents;
  /** Approved spend this month. */
  committedCents: Cents;
  /** Still in review. It counts against the budget only if someone approves it. */
  waitingCents?: Cents;
  /** Who the budget belongs to, when nothing beside the bar says so. Starts the text alternative. */
  label?: string;
  /** `row` is 6px tall for tables, `large` is 12px and marks the limit. */
  size?: "row" | "large";
  className?: string;
}

/**
 * One month's budget. Solid ink is committed, hatched amber is waiting, red is over the budget. Hatched red is what
 * would go over if the waiting purchases were approved. The line marks the budget once spend can pass it.
 */
export function BudgetBar({ budgetCents, committedCents, waitingCents = 0, label, size = "row", className }: BudgetBarProps) {
  const total = committedCents + waitingCents;
  const scale = Math.max(budgetCents, total, 1);
  const committedInside = Math.min(committedCents, budgetCents);
  const waitingInside = Math.min(waitingCents, Math.max(0, budgetCents - committedCents));
  const inside = [
    { key: "committed", cents: committedInside, fill: "bg-ink-2 mark-fill" },
    { key: "waiting", cents: waitingInside, hatch: "review" as const },
    { key: "left", cents: budgetCents - committedInside - waitingInside, fill: "bg-sheet-3" },
  ];
  const outside = [
    { key: "over", cents: Math.max(0, committedCents - budgetCents), fill: "bg-deny mark-fill" },
    { key: "waiting-over", cents: waitingCents - waitingInside, hatch: "deny" as const },
  ];
  const share = (cents: Cents) => `${(cents / scale) * 100}%`;
  const over = total > budgetCents;

  return (
    <span
      role="img"
      aria-label={describeBudget({ budgetCents, committedCents, waitingCents, label })}
      className={cn("relative flex w-full items-center", size === "large" ? "h-5" : "h-3", className)}
    >
      <span className={cn("flex w-full overflow-hidden rounded-sm forced-colors:outline", size === "large" ? "h-3" : "h-1.5")}>
        {[...inside, ...outside]
          .filter(({ cents }) => cents > 0)
          .map(({ key, cents, fill, hatch }) => (
            <span
              key={key}
              // The gap is a border in the pane's own color, so the parts still add up to the full width.
              className={cn(
                "relative h-full min-w-1 border-r-2 border-sheet bg-clip-padding last:border-r-0 forced-colors:border-[Canvas]",
                fill,
              )}
              style={{ width: share(cents) }}
            >
              {hatch ? <Hatch tone={hatch} /> : null}
            </span>
          ))}
      </span>
      {over || size === "large" ? (
        <span
          aria-hidden
          className="mark-fill absolute inset-y-0 w-px bg-ink"
          style={{ left: `calc(${share(budgetCents)} - 1px)` }}
        />
      ) : null}
    </span>
  );
}

/** The bar in words: "$21,340.00 of $26,000 committed (82%). $4,800.00 waiting, which would go $140.00 over." */
export function describeBudget({
  budgetCents,
  committedCents,
  waitingCents = 0,
  label,
}: Omit<BudgetBarProps, "size" | "className">): string {
  const subject = label ? `${label}: ` : "";
  const used = budgetCents > 0 ? ` (${Math.round((committedCents / budgetCents) * 100)}%)` : "";
  const sentences = [`${subject}${formatMoney(committedCents)} of ${formatDollars(budgetCents)} committed${used}.`];
  const overNow = committedCents - budgetCents;
  const overThen = overNow + waitingCents;
  if (overNow > 0) sentences.push(`Over budget by ${formatMoney(overNow)}.`);
  if (waitingCents > 0) {
    const then = overNow <= 0 && overThen > 0 ? `, which would go ${formatMoney(overThen)} over` : "";
    sentences.push(`${formatMoney(waitingCents)} waiting for review${then}.`);
  }
  return sentences.join(" ");
}
