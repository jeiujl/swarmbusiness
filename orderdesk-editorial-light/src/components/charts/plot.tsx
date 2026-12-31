"use client";

import clsx from "clsx";
import { useCallback, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/** accent is what the chart is about. quiet is what it is compared with. */
export type Tone = "accent" | "quiet";

export const FILL: Record<Tone, string> = { accent: "fill-carbon", quiet: "fill-edge" };
export const STROKE: Record<Tone, string> = { accent: "stroke-carbon", quiet: "stroke-edge" };
export const BG: Record<Tone, string> = { accent: "drawn-mark bg-carbon", quiet: "drawn-mark bg-edge" };

/** The width a chart has to work with, so its text can stay at a readable size. Zero until measured. */
export function useWidth(): [(node: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0);
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

export interface TipRow {
  name: string;
  value: string;
  tone: Tone;
}

/** What is under the pointer or the keyboard. Never the only place a number is shown, and never wider than the room beside it. */
function Tip({ x, width, title, rows }: { x: number; width: number; title: string; rows: TipRow[] }) {
  const flip = x > width / 2;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 z-10 rounded-control border border-line bg-paper px-3 py-2 shadow-pop"
      style={flip ? { right: width - x + 12 } : { left: x + 12 }}
    >
      <p className="text-micro text-pretty text-ink-3">{title}</p>
      {rows.map(({ name, value, tone }) => (
        <p key={name} className="flex items-center gap-2 text-small">
          <span className={clsx("h-0.5 w-3 shrink-0 rounded-full", BG[tone])} />
          <span className="font-medium whitespace-nowrap">{value}</span>
          <span className="text-ink-2">{name}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * A plot someone can look into, one position at a time: by pointing at it, or
 * with the arrow keys once it has focus. One stop in the tab order per chart.
 */
export function Plot({
  label,
  height,
  positions,
  titleOf,
  rowsOf,
  children,
}: {
  /** What the chart shows, for people who cannot see it. */
  label: string;
  height: number;
  /** Where each position sits, worked out from the width. */
  positions: (width: number) => number[];
  titleOf: (at: number) => string;
  rowsOf: (at: number) => TipRow[];
  children: (width: number, at: number | null) => ReactNode;
}) {
  const [box, width] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const xs = width > 0 ? positions(width) : [];
  const last = xs.length - 1;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    xs.forEach((candidate, i) => {
      if (Math.abs(candidate - x) < Math.abs(xs[nearest] - x)) nearest = i;
    });
    if (xs.length > 0) setAt(nearest);
  };

  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = at ?? last;
    const to = { ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, Home: 0, End: last }[
      event.key
    ];
    if (event.key === "Escape" && at != null) return setAt(null);
    if (to === undefined) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };

  const describe = (i: number) =>
    `${titleOf(i)}: ${rowsOf(i)
      .map((row) => `${row.name} ${row.value}`)
      .join(", ")}`;

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={Math.max(1, xs.length)}
      aria-valuenow={(at ?? Math.max(0, last)) + 1}
      aria-valuetext={xs.length > 0 ? describe(at ?? last) : undefined}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setAt(null)}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) setAt(at ?? last);
      }}
      onBlur={() => setAt(null)}
      onKeyDown={step}
      className="relative rounded-tag"
      style={{ height }}
    >
      {width > 0 ? (
        <svg width={width} height={height} aria-hidden="true" className="block overflow-visible">
          {children(width, at)}
        </svg>
      ) : null}
      {at != null && xs[at] !== undefined ? (
        <Tip x={xs[at]} width={width} title={titleOf(at)} rows={rowsOf(at)} />
      ) : null}
    </div>
  );
}

/** One position along the bottom of a chart. */
export interface Position {
  /** Under the axis: "5", "Jan 11". */
  short: string;
  /** In the details: "Week 5, starting January 11". */
  long: string;
}

/** Gridlines with their values, and as many labels along the bottom as fit. */
export function Axes({
  ticks,
  y,
  xs,
  x,
  every,
  left,
  right,
  bottom,
  format,
}: {
  ticks: number[];
  y: (value: number) => number;
  xs: number[];
  x: Position[];
  every: number;
  left: number;
  right: number;
  bottom: number;
  format: (value: number) => string;
}) {
  return (
    <g className="fill-ink-3 text-micro">
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={right}
            y1={y(tick)}
            y2={y(tick)}
            className={tick === 0 ? "stroke-line-2" : "stroke-line"}
          />
          <text x={left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
            {format(tick)}
          </text>
        </g>
      ))}
      {x.map(({ short, long }, i) =>
        i % every === 0 ? (
          <text key={long} x={xs[i]} y={bottom + 18} textAnchor="middle">
            {short}
          </text>
        ) : null,
      )}
    </g>
  );
}
