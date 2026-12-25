import type { ReactNode } from "react";
import { cn, Figures } from "@/components/ui";
import * as format from "@/lib/format";
import { PLOT } from "./plot";

export interface SalesLimit {
  label: string;
  value: number;
  /** The smaller limit, the one that sets the base case. */
  binding: boolean;
}

/** Bars longer than this many times the high case would squeeze the range, so they are cut and drawn with a break. */
const BREAK_FROM = 2.5;
const CUT_AT = 1.7;

/**
 * Why sales land where they do: what demand supports, what the space can sell, and the projected
 * range around the smaller of the two. One dollar axis from zero. The gap in the range is the base
 * case, which ends where the smaller limit does.
 */
export function SalesRangeChart({
  limits,
  low,
  base,
  high,
}: {
  limits: SalesLimit[];
  low: number;
  base: number;
  high: number;
}) {
  const longest = Math.max(high, ...limits.map(({ value }) => value));
  const axis = (longest > high * BREAK_FROM ? high * CUT_AT : longest) || 1;
  const at = (value: number) => `${Math.min(1, value / axis) * 100}%`;
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
      {limits.map(({ label, value, binding }) => (
        <Row
          key={label}
          label={
            <span className="text-ink-2">
              {label}
              {binding ? ", the limit here" : ""}
            </span>
          }
          value={<Figures>{format.money(value)}</Figures>}
        >
          <span
            className={cn("relative block h-2 border border-ink", binding && "bg-[var(--tone-1)]")}
            style={{ width: at(value) }}
          >
            {value > axis ? (
              <span className="absolute -inset-y-1 right-3 w-1 -skew-x-12 border-x border-ink bg-paper" />
            ) : null}
          </span>
        </Row>
      ))}
      <Row label={<span className="text-ink-2">Projected range</span>}>
        <span className="relative block h-3 border-b border-rule-strong">
          <span
            className="absolute inset-y-0 bg-ink"
            style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }}
          />
          <span
            className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 bg-paper"
            style={{ left: at(base) }}
          />
        </span>
      </Row>
    </dl>
  );
}

function Row({
  label,
  value,
  children,
}: {
  label: ReactNode;
  value?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="col-span-2 mb-2.5 grid grid-cols-subgrid items-baseline text-body last:mb-0">
      <dt>{label}</dt>
      <dd className="contents">
        <span className="text-right">{value}</span>
        <span aria-hidden="true" className={cn("col-span-2 mt-1 block", PLOT)}>
          {children}
        </span>
      </dd>
    </div>
  );
}
