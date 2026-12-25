import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface RankedBar {
  id: string;
  label: ReactNode;
  value: number;
  /** The value as it should read: "$12,940.00". The plain number when left out. */
  display?: string;
  /** Quiet text after the value: "7 requests". */
  note?: string;
}

export interface RankedBarsProps {
  /** What the bars compare, for screen readers: "Rules that stopped the most purchases in December". */
  label: string;
  /** Drawn in the order given, so sort them first, largest at the top. */
  items: readonly RankedBar[];
  /** Makes each label a button, for example to filter the list beside it. */
  onSelect?: (id: string) => void;
  className?: string;
}

/** Magnitudes compared on one baseline, all in ink. A table underneath, so every value can also be read as text. */
export function RankedBars({ label, items, onSelect, className }: RankedBarsProps) {
  const largest = Math.max(1, ...items.map((item) => item.value));
  return (
    <table className={cn("w-full border-separate border-spacing-0 text-sm", className)}>
      <caption className="sr-only">{label}</caption>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="group/bar">
            <th
              scope="row"
              className="w-px py-1.5 pr-3 text-left font-normal whitespace-nowrap text-ink-2 group-hover/bar:text-ink"
            >
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="text-left underline-offset-3 hover:underline max-lg:min-h-11"
                >
                  {item.label}
                </button>
              ) : (
                item.label
              )}
            </th>
            <td aria-hidden className="border-l border-line-strong py-1.5">
              <span
                className={cn(
                  "mark-fill block h-2 min-w-0.5 rounded-r-sm bg-ink-2",
                  "transition-colors duration-150 group-hover/bar:bg-ink",
                )}
                style={{ width: `${(item.value / largest) * 100}%` }}
              />
            </td>
            <td className="figure w-px py-1.5 pl-3 text-right whitespace-nowrap">
              {item.display ?? item.value}
              {item.note ? <span className="ml-1.5 font-sans text-xs text-ink-3">{item.note}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
