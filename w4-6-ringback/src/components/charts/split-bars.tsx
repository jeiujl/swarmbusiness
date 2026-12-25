import { cn } from "@/lib/cn";
import type { LegendItem } from "./legend";

export interface SplitBar {
  id: string;
  label: string;
  /** Two parts of one whole, left and right. */
  parts: readonly [SplitPart, SplitPart];
}

export interface SplitPart {
  value: number;
  /** As it is read: "41", "$13,260". */
  figure: string;
}

export interface SplitBarsProps {
  /** The two sides, in the order of the parts. */
  series: readonly [LegendItem, LegendItem];
  bars: readonly SplitBar[];
  className?: string;
}

/**
 * How two sides share several wholes. Every bar is as long as the next, so only the split is compared.
 * Both figures are printed under it.
 */
export function SplitBars({ series, bars, className }: SplitBarsProps) {
  const [left, right] = series;
  return (
    <dl className={cn("flex flex-col gap-3.5", className)}>
      {bars.map(({ id, label, parts: [first, second] }) => {
        const whole = first.value + second.value;
        const share = whole === 0 ? 0 : (first.value / whole) * 100;
        const both = first.value > 0 && second.value > 0;
        return (
          <div key={id}>
            <dt className="mb-1.5">{label}</dt>
            <dd className="grid grid-cols-2 gap-y-1">
              <svg aria-hidden="true" height="10" className="col-span-2 block w-full rounded-xs">
                {whole === 0 && <rect width="100%" height="10" fill="var(--color-steel-100)" />}
                {first.value > 0 && (
                  <rect
                    height="10"
                    fill={left.fill}
                    style={{ width: both ? `calc(${share}% - 1px)` : "100%" }}
                  />
                )}
                {second.value > 0 && (
                  <svg x={`${share}%`} width={`${100 - share}%`} height="10">
                    <rect x={both ? 1 : 0} width="100%" height="10" fill={right.fill} />
                  </svg>
                )}
              </svg>
              <span className="font-semibold tabular-nums">
                {first.figure}
                <span className="sr-only">{` ${left.label.toLowerCase()}, `}</span>
              </span>
              <span className="text-right font-semibold tabular-nums">
                {second.figure}
                <span className="sr-only">{` ${right.label.toLowerCase()}`}</span>
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
