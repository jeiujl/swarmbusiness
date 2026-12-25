import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { SIZE_FILL } from "./scale";

export interface RankedBar {
  id: string;
  label: string;
  /** Sits before the label, usually a `Lamp`. */
  lead?: ReactNode;
  value: number;
  /** The value as it is read: "$5,550", "18". */
  figure: string;
  /** A second, quieter fact: "3 jobs". */
  detail?: string;
  /** Where the row goes, and what it opens when the label does not say enough. */
  href?: string;
  linkLabel?: string;
}

export interface RankedBarsProps {
  /** Names the list for screen readers. */
  label: string;
  bars: readonly RankedBar[];
  className?: string;
}

/**
 * Parts of a whole or items to rank, one row each, with every figure printed. One colour for all of
 * them, because the length already says it. In a narrow box the bar moves under its label.
 */
export function RankedBars({ label, bars, className }: RankedBarsProps) {
  const most = Math.max(1, ...bars.map((bar) => bar.value));
  const details = bars.some((bar) => bar.detail);
  return (
    <div className={cn("@container", className)}>
      <ul
        aria-label={label}
        className={cn(
          "-mx-2 grid gap-y-0.5",
          details
            ? "grid-cols-[minmax(0,1fr)_auto_auto] @lg:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
            : "grid-cols-[minmax(0,1fr)_auto] @lg:grid-cols-[auto_minmax(0,1fr)_auto]",
        )}
      >
        {bars.map((bar) => (
          <li
            key={bar.id}
            className={cn(
              "relative col-span-full grid grid-cols-subgrid items-center gap-x-4 gap-y-1 rounded-sm px-2 py-1.5 pointer-coarse:min-h-11",
              bar.href && "hover:bg-hover",
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {bar.lead}
              {bar.href ? (
                <Link
                  href={bar.href}
                  prefetch={false}
                  className="stretch-target focus-visible:outline-none focus-visible:after:rounded-sm focus-visible:after:outline-2 focus-visible:after:outline-(--ring)"
                >
                  {bar.label}
                  <span className="sr-only">
                    {`: ${[bar.figure, bar.detail].filter(Boolean).join(", ")}. ${bar.linkLabel ?? ""}`}
                  </span>
                </Link>
              ) : (
                bar.label
              )}
            </span>
            <Bar
              share={bar.value / most}
              className="order-last col-span-full @lg:order-none @lg:col-span-1"
            />
            {details && (
              <span
                aria-hidden={bar.href ? true : undefined}
                className="text-right text-sm text-muted tabular-nums"
              >
                {bar.detail}
              </span>
            )}
            <span
              aria-hidden={bar.href ? true : undefined}
              className="text-right font-semibold tabular-nums"
            >
              {bar.figure}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bar({ share, className }: { share: number; className?: string }) {
  return (
    <svg aria-hidden="true" height="14" className={cn("block w-full min-w-24", className)}>
      {share > 0 && (
        // Starts outside the box, which cuts its foot square.
        <rect
          x="-4"
          height="14"
          rx="4"
          fill={SIZE_FILL}
          style={{ width: `calc(${share * 100}% + 4px)`, minWidth: 6 }}
        />
      )}
    </svg>
  );
}
