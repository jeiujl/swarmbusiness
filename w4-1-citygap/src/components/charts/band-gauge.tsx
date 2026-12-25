import { cn } from "@/components/ui";
import * as format from "@/lib/format";
import { PLOT } from "./plot";

/** One share against the range that is healthy for it, for example rent as a share of sales. */
export function BandGauge({
  value,
  low,
  high,
  label,
}: {
  value: number;
  low: number;
  high: number;
  /** What the gauge measures, read out with the figures. */
  label: string;
}) {
  const axis = Math.max(high * 1.75, Math.min(value * 1.08, high * 3));
  const at = (share: number) => `${Math.min(1, share / axis) * 100}%`;
  const limit = (share: number) => format.quantity(share, "percent");
  const beyond = value > axis;
  return (
    <div
      role="img"
      aria-label={`${label}: ${format.percent(value, 1)}. Healthy is ${limit(low)} to ${limit(high)}.`}
      className={cn("relative h-11", PLOT)}
    >
      <span className="absolute inset-x-0 top-2.5 h-px bg-rule-strong" />
      <span
        className="absolute top-1 h-3 border-x border-ink-3 bg-[var(--tone-1)]"
        style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }}
      />
      <span
        className="absolute top-0 h-5 w-0.75 -translate-x-1/2 bg-ink ring-2 ring-paper"
        style={{ left: at(value) }}
      />
      {beyond ? <span className="absolute top-0 right-0 h-5 w-0.75 bg-ink" /> : null}
      {[low, high].map((share) => (
        <span
          key={share}
          className="figure absolute top-6 -translate-x-1/2 text-micro text-ink-3"
          style={{ left: at(share) }}
        >
          {limit(share)}
        </span>
      ))}
    </div>
  );
}
