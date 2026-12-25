"use client";

import clsx from "clsx";
import { Axes, Plot, STROKE, FILL, type Position, type Tone } from "./plot";
import { centres, labelEvery, linear, linePath, textWidth, ticksFor } from "./scale";

export interface LineSeries {
  name: string;
  /** One per position. null leaves a gap. */
  values: (number | null)[];
  tone?: Tone;
}

/** A change partway along: everything before it is drawn quietly. */
export interface Split {
  /** Index of the first position after the change. */
  at: number;
  label: string;
}

const TOP = 22;
const AXIS = 26;

/** Change over time. One axis, starting at zero. */
export function LineChart({
  label,
  x,
  series,
  format,
  tick = format,
  height = 176,
  split,
}: {
  label: string;
  x: Position[];
  series: LineSeries[];
  /** A value in full, for labels and details. */
  format: (value: number) => string;
  /** A value on the axis, when that should be shorter. */
  tick?: (value: number) => string;
  height?: number;
  split?: Split;
}) {
  const known = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const ticks = ticksFor(0, Math.max(0, ...known));
  const left = Math.max(...ticks.map((t) => textWidth(tick(t)))) + 10;
  const lastOf = (values: (number | null)[]) => values.findLastIndex((v) => v != null);
  const right =
    Math.max(0, ...series.map(({ values }) => textWidth(format(values[lastOf(values)] ?? 0)))) + 10;
  const bottom = height - AXIS;
  const y = linear([ticks[0], ticks[ticks.length - 1]], [bottom, TOP]);
  const positions = (width: number) => centres(x.length, [left, width - right]);
  const longest = Math.max(0, ...x.map(({ short }) => textWidth(short)));

  return (
    <Plot
      label={label}
      height={height}
      positions={positions}
      titleOf={(at) => x[at].long}
      rowsOf={(at) =>
        series.map(({ name, values, tone = "accent" }) => {
          const value = values[at];
          return { name, value: value == null ? "None" : format(value), tone };
        })
      }
    >
      {(width, at) => {
        const xs = positions(width);
        const slot = (width - left - right) / Math.max(1, x.length);
        const edge = split ? left + slot * split.at : null;
        return (
          <>
            <Axes
              {...{ ticks, y, xs, x, left, bottom }}
              every={labelEvery(longest, slot)}
              right={width - right}
              format={tick}
            />
            {split && edge != null ? <SplitMark x={edge} bottom={bottom} label={split.label} /> : null}
            {at != null ? (
              <line x1={xs[at]} x2={xs[at]} y1={TOP} y2={bottom} className="stroke-ink-3" />
            ) : null}
            {series.map(({ name, values, tone = "accent" }) => {
              const points = values.map((v, i) => (v == null ? null : { x: xs[i], y: y(v) }));
              const from = split?.at ?? 0;
              const end = lastOf(values);
              const line = "fill-none [stroke-linecap:round] [stroke-linejoin:round]";
              return (
                <g key={name} strokeWidth={2}>
                  {from > 0 ? (
                    <path d={linePath(points.slice(0, from + 1))} className={clsx(line, STROKE.quiet)} />
                  ) : null}
                  <path d={linePath(points.slice(from))} className={clsx(line, STROKE[tone])} />
                  {points.map((point, i) =>
                    point && (i === end || i === at) ? (
                      <circle
                        key={i}
                        cx={point.x}
                        cy={point.y}
                        r={4}
                        className={clsx("stroke-paper", FILL[i < from ? "quiet" : tone])}
                      />
                    ) : null,
                  )}
                  {end >= 0 ? (
                    <text
                      x={xs[end] + 9}
                      y={points[end]!.y}
                      dy="0.32em"
                      className="fill-ink text-micro font-medium"
                    >
                      {format(values[end]!)}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </>
        );
      }}
    </Plot>
  );
}

/** Where something changed, named at the top of the plot. */
export function SplitMark({ x, bottom, label }: { x: number; bottom: number; label: string }) {
  return (
    <>
      <line x1={x} x2={x} y1={4} y2={bottom} strokeDasharray="6 4" className="stroke-ink-3" />
      <text x={x + 6} y={12} className="fill-ink-2 text-micro">
        {label}
      </text>
    </>
  );
}
