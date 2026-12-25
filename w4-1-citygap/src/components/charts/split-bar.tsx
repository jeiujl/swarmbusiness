"use client";

import { useState } from "react";
import { cn } from "@/components/ui";
import * as format from "@/lib/format";
import { PLOT, SWATCH } from "./plot";

export interface SplitPart {
  id: string;
  label: string;
  value: number;
  /** A color token, such as "var(--tone-5)". */
  color: string;
}

/** Parts of a whole on one bar, with every part written out below it. */
export function SplitBar({
  parts,
  counted = false,
  className,
}: {
  parts: SplitPart[];
  /** The values are counts to show next to their shares, not shares themselves. */
  counted?: boolean;
  className?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const counts = format.wholeParts(parts.map((part) => part.value));
  const shares = format.wholeParts(parts.map(({ value }) => (total > 0 ? (value / total) * 100 : 0)));
  const quiet = (id: string) => active !== null && active !== id && "opacity-35";
  const track = (id: string) => ({
    onPointerEnter: () => setActive(id),
    onPointerLeave: () => setActive(null),
  });
  return (
    <div className={className}>
      <div aria-hidden="true" className={cn("flex h-3 gap-0.5", PLOT)}>
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span
              key={part.id}
              {...track(part.id)}
              className={cn("min-w-0.5 transition-opacity duration-100", quiet(part.id))}
              style={{ flexGrow: part.value, flexBasis: 0, background: part.color }}
            />
          ))}
      </div>
      <dl className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 gap-y-1">
        {parts.map((part, i) => (
          <div
            key={part.id}
            {...track(part.id)}
            className={cn(
              "col-span-3 grid grid-cols-subgrid items-baseline transition-opacity duration-100",
              quiet(part.id),
            )}
          >
            <dt className="flex items-baseline gap-2 text-body text-ink-2">
              <span
                aria-hidden="true"
                className={cn("size-2 shrink-0", SWATCH)}
                style={{ background: part.color }}
              />
              {part.label}
            </dt>
            {counted ? (
              <dd className="figure text-right text-body">{format.integer(counts[i])}</dd>
            ) : null}
            <dd
              className={cn(
                "figure text-right text-body",
                counted ? "min-w-9 text-ink-2" : "col-span-2",
              )}
            >
              {format.percent(shares[i] / 100)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
