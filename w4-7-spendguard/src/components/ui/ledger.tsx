import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface LedgerProps {
  /** What the statement is about, for screen readers. Give the pane a visible heading as well. */
  label: string;
  /** LedgerRow and LedgerTotal elements, in order. */
  children: ReactNode;
  className?: string;
}

/** A footed statement: labels left, figures right, one rule above the total and two below it. */
export function Ledger({ label, children, className }: LedgerProps) {
  return (
    // A container, so that the footing can measure how far to run.
    <div className={cn("@container w-full", className)}>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{label}</caption>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export interface LedgerRowProps extends Omit<ComponentProps<"tr">, "children"> {
  label: ReactNode;
  /** Already formatted: "$48,210.40". Rows align on the right, so format them all the same way. */
  value: ReactNode;
  /** A TickKey, when the line belongs to a decision. */
  tick?: ReactNode;
  /** A second line under the label: "7 purchases". */
  note?: ReactNode;
}

export function LedgerRow({ label, value, tick, note, className, ...rest }: LedgerRowProps) {
  return (
    <tr className={className} {...rest}>
      <th scope="row" className="py-1 pr-4 text-left align-baseline font-normal text-ink-2">
        <span className="flex items-baseline gap-2">
          {/* The key stands on the baseline. Taking some of its height back keeps every line equally tall. */}
          {tick ? <span className="-mt-1.5 flex">{tick}</span> : null}
          <span>
            {label}
            {note ? <span className="block text-xs text-ink-3">{note}</span> : null}
          </span>
        </span>
      </th>
      <td className="figure py-1 text-right align-baseline whitespace-nowrap">{value}</td>
    </tr>
  );
}

export interface LedgerTotalProps extends Omit<ComponentProps<"tr">, "children"> {
  label: ReactNode;
  value: ReactNode;
}

/** The last line. The single rule closes the column above it, and the double rule says nothing follows. */
export function LedgerTotal({ label, value, className, ...rest }: LedgerTotalProps) {
  return (
    <tr className={className} {...rest}>
      <th scope="row" className="pt-1.5 pr-4 pb-2.25 text-left align-baseline font-semibold">
        {label}
      </th>
      <td className="footing figure pt-1.5 pb-2.25 text-right align-baseline font-semibold whitespace-nowrap">{value}</td>
    </tr>
  );
}
