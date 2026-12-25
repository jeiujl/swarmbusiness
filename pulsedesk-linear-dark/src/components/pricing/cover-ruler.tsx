"use client";

import { useRef } from "react";
import { LatencyRuler, type RulerSegment } from "@/components/ui";
import { textWidth } from "@/components/ui/ruler-geometry";
import { useElementSize } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/** The ruler counts in milliseconds. Here a thousand of them is a month, or one day of it. */
const UNIT = 1000;
const DAYS = 365 / 12;
/** Beyond this the stretches are hair-thin, and the first one says it all. */
const MOST = 31;

const YEAR = { units: 12, minorMs: UNIT / 4, majorMs: UNIT, every: 3, word: "months" } as const;
const MONTH = { units: 30, minorMs: UNIT, majorMs: 5 * UNIT, every: 10, word: "days" } as const;

function nth(count: number): string {
  const ending = { 1: "st", 2: "nd", 3: "rd" }[count % 10];
  return `${count}${ending && Math.floor(count / 10) !== 1 ? ending : "th"}`;
}

/**
 * A year of the plan, or one month where a win pays for less than that. Each stretch is
 * what one average win pays for, and the first one is lit.
 */
export function CoverRuler({
  months,
  noun,
  label,
  size = "md",
  className,
}: {
  /** Months of the plan one win pays for. */
  months: number;
  /** "job" */
  noun: string;
  /** Read out in place of the drawing. */
  label: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { width, rem } = useElementSize(box);
  if (months <= 0) return null;

  const { units, minorMs, majorMs, every, word } = months >= 1 ? YEAR : MONTH;
  const durationMs = units * UNIT;
  const each = (months >= 1 ? months : months * DAYS) * UNIT;
  const stretches = Math.ceil(durationMs / each);
  const segments = Array.from({ length: stretches > MOST ? 1 : stretches }, (_, i): RulerSegment => ({
    id: String(i),
    startMs: i * each,
    endMs: Math.min((i + 1) * each, durationMs),
    label: `${nth(i + 1)} ${noun}`,
    state: i === 0 ? "active" : "pending",
  }));
  const fits = ({ startMs, endMs, label: name }: RulerSegment) =>
    textWidth(name, rem * 0.75) + 8 <= ((endMs - startMs) / durationMs) * width;
  /* All of them or only the first: a half-labelled row looks like a mistake. */
  const named = segments.every(fits) ? segments : segments.slice(0, 1);
  const marks = Array.from({ length: units / every }, (_, i) => (i + 1) * every);

  return (
    <div ref={box} className={cn("@container", className)}>
      <div aria-hidden className="relative h-5 text-xs">
        {named.map((segment, i) => (
          <span
            key={segment.id}
            className={cn("absolute top-0 whitespace-nowrap", i === 0 ? "text-ink" : "text-ink-3")}
            style={{ left: `${(segment.startMs / durationMs) * 100}%` }}
          >
            {segment.label}
          </span>
        ))}
      </div>
      <LatencyRuler
        label={label}
        durationMs={durationMs}
        minorMs={minorMs}
        majorMs={majorMs}
        segments={segments}
        playheadMs={Math.min(each, durationMs)}
        showLabels={false}
        size={size}
      />
      <div aria-hidden className="relative mt-1 h-4 text-xs text-ink-3">
        {marks.map((mark, i) => {
          const isLast = i === marks.length - 1;
          return (
            <span
              key={mark}
              className={cn(
                "absolute whitespace-nowrap",
                isLast ? "right-0" : "-translate-x-1/2",
                /* A narrow ruler has no tall tick to hang the odd ones on. */
                word === "months" && i % 2 === 0 && "hidden @lg:block",
              )}
              style={isLast ? undefined : { left: `${(mark / units) * 100}%` }}
            >
              {mark} {word}
            </span>
          );
        })}
      </div>
    </div>
  );
}
