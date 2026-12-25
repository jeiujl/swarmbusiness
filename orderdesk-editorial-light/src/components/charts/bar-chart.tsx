import clsx from "clsx";
import type { ReactNode } from "react";
import { BG, type Tone } from "./plot";

export interface Bar {
  id: string;
  label: ReactNode;
  value: number;
  tone?: Tone;
  /** After the value, quieter: "of 41 quotes". */
  note?: ReactNode;
}

/**
 * Ranked rows: a name, a bar and the number itself. Laid out as a list, so names
 * wrap, every value is on the page and nothing depends on hovering.
 */
export function BarChart({
  label,
  bars,
  format,
  max,
}: {
  label: string;
  bars: Bar[];
  format: (value: number) => string;
  /** The end of the scale. Defaults to the longest bar. */
  max?: number;
}) {
  const end = max ?? Math.max(0, ...bars.map(({ value }) => value));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {bars.map(({ id, label: name, value, tone = "accent", note }) => (
        <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5">
          <span className="min-w-0 text-small text-ink-2">{name}</span>
          <span className="text-small whitespace-nowrap">
            <span className="font-medium">{format(value)}</span>
            {note ? <span className="text-ink-3"> {note}</span> : null}
          </span>
          <span className="col-span-2 h-2 border-l border-line-2">
            <span
              className={clsx("block h-full rounded-r-tag transition-[width] duration-200", BG[tone])}
              style={{ width: end > 0 ? `${(Math.max(0, value) / end) * 100}%` : 0 }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
