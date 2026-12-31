import clsx from "clsx";
import { linear } from "./scale";
import { BG, type Tone } from "./plot";

export interface Range {
  id: string;
  label: string;
  /** The result with this input lower, and higher. Either can be the larger one. */
  lower: number;
  higher: number;
  /** What the input was moved between: "1.5 to 2.5 min". */
  note?: string;
}

/**
 * How far a result moves when one input at a time does. Both arms start at the
 * result as it stands, so the longest row is the input worth getting right.
 */
export function RangeChart({
  label,
  base,
  baseLabel,
  ranges,
  format,
  lowerName,
  higherName,
}: {
  label: string;
  base: number;
  baseLabel: string;
  ranges: Range[];
  format: (value: number) => string;
  /** The key: "A quarter lower" and "A quarter higher". */
  lowerName: string;
  higherName: string;
}) {
  const all = [base, ...ranges.flatMap(({ lower, higher }) => [lower, higher])];
  const at = linear([Math.min(...all), Math.max(...all)], [0, 100]);
  const arm = (value: number, tone: Tone) => {
    const [from, to] = [at(base), at(value)].sort((a, b) => a - b);
    return (
      <span
        className={clsx(
          "absolute inset-y-0 transition-[left,width] duration-200",
          BG[tone],
          value < base ? "rounded-l-tag" : "rounded-r-tag",
        )}
        style={{ left: `${from}%`, width: `${to - from}%` }}
      />
    );
  };

  return (
    <div className="@container">
      <p className="flex flex-wrap gap-x-5 gap-y-1 pb-4 text-small text-ink-2">
        {([["quiet", lowerName], ["accent", higherName]] as const).map(([tone, name]) => (
          <span key={tone} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={clsx("size-2.5 rounded-tag", BG[tone])} />
            {name}
          </span>
        ))}
      </p>
      <ul
        aria-label={label}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 @xl:grid-cols-[13rem_minmax(0,1fr)_auto]"
      >
        {ranges.map(({ id, label: name, lower, higher, note }) => (
          <li
            key={id}
            className="col-span-full grid grid-cols-subgrid items-center gap-y-1.5 border-t border-line py-2.5"
          >
            <span className="min-w-0 text-small">
              {name}
              {note ? <span className="block text-micro text-ink-3">{note}</span> : null}
            </span>
            <span className="relative order-last col-span-2 h-3 @xl:order-none @xl:col-span-1">
              {arm(lower, "quiet")}
              {arm(higher, "accent")}
              <span
                aria-hidden="true"
                className="drawn-mark absolute -inset-y-1.5 w-0.5 -translate-x-1/2 bg-ink ring-2 ring-paper"
                style={{ left: `${at(base)}%` }}
              />
            </span>
            <span className="text-right text-small whitespace-nowrap text-ink-2">
              {format(Math.min(lower, higher))} to {format(Math.max(lower, higher))}
            </span>
          </li>
        ))}
      </ul>
      <p className="border-t border-line pt-3 text-small text-ink-2">{baseLabel}</p>
    </div>
  );
}
