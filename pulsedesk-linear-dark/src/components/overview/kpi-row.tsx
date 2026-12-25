"use client";

import { useState } from "react";
import { Sparkline } from "@/components/ui";
import { latency, money, moneyCompact, number } from "@/lib/format";
import type { Kpi } from "@/lib/types";
import { cn } from "@/lib/utils";

function read(value: number, format: Kpi["format"]): string {
  if (format === "ms") return value > 0 ? latency(value) : "None yet";
  if (format === "money") return moneyCompact(value);
  return number(value);
}

/** The change in words that say which way is good, so no colour has to. */
function change({ value, deltaPct, format }: Kpi): string {
  if (format === "ms" && value <= 0) return "Nobody has been answered yet";
  const rounded = Math.round(deltaPct);
  if (rounded === 0) return "Same as the 30 days before";
  const [up, down] = format === "ms" ? ["slower", "faster"] : ["more", "less"];
  return `${Math.abs(rounded)}% ${rounded > 0 ? up : down} than the 30 days before`;
}

/** What the last run added, when it added anything worth a line. */
function gained(value: number | undefined, format: Kpi["format"]): string | null {
  if (!value || format === "ms") return null;
  const amount = format === "money" ? money(Math.abs(value)) : number(Math.abs(value));
  return amount === "0" ? null : `${value > 0 ? "+" : "-"}${amount} from the simulator`;
}

/** Four numbers on one surface. The hairlines are the gaps, so any number of columns works. */
export function KpiRow({
  kpis,
  simulated,
  className,
}: {
  kpis: Kpi[];
  /** Part of each number that came from the simulator. */
  simulated: Partial<Record<Kpi["key"], number>>;
  className?: string;
}) {
  return (
    <section
      aria-label="Key numbers"
      className={cn(
        "grid w-full gap-px overflow-hidden rounded-lg border bg-line sm:grid-cols-2 xl:grid-cols-4",
        className,
      )}
    >
      {kpis.map((kpi) => (
        <div
          key={kpi.key}
          data-testid={`kpi-${kpi.key}`}
          className="flex flex-col bg-card px-4 py-3.5"
        >
          <h2 className="text-sm text-ink-2">{kpi.label}</h2>
          <div className="mt-1 flex items-center justify-between gap-3">
            <Changing value={read(kpi.value, kpi.format)} />
            {/* Half of the points are the 30 days that the change compares with. */}
            <Sparkline values={kpi.spark} since={kpi.spark.length / 2} className="shrink-0" />
          </div>
          <Change kpi={kpi} simulated={simulated[kpi.key]} />
          <p className="mt-1 text-xs text-pretty text-ink-3">{kpi.hint}</p>
        </div>
      ))}
    </section>
  );
}

/** Moves only when the number changes while somebody is looking at it. */
function Changing({ value }: { value: string }) {
  const [first] = useState(value);
  return (
    <span
      key={value}
      className={cn(
        "text-2xl font-semibold whitespace-nowrap",
        value !== first && "animate-rise-in",
      )}
    >
      {value}
    </span>
  );
}

/** Right after a run, what it added matters more than last month. Same line, so nothing moves. */
function Change({ kpi, simulated }: { kpi: Kpi; simulated: number | undefined }) {
  const added = gained(simulated, kpi.format);
  if (added === null) return <p className="mt-1.5 text-xs text-ink-2">{change(kpi)}</p>;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
      <span aria-hidden className="size-2.5 shrink-0 rounded-full border-[1.5px] border-ink" />
      {added}
    </p>
  );
}
