"use client";

import { SplitMark, type Split } from "./line-chart";
import { Axes, FILL, Plot, type Position, type TipRow } from "./plot";
import { centres, columnPath, labelEvery, linear, textWidth, ticksFor } from "./scale";

const TOP = 22;
const AXIS = 26;
const THICKEST = 24;

/** An amount per position: per week, per month. Starts at zero. */
export function ColumnChart({
  label,
  name,
  x,
  values,
  format,
  tick = format,
  height = 176,
  split,
  quiet,
  details,
}: {
  label: string;
  /** What is counted: "Margin kept". */
  name: string;
  x: Position[];
  values: number[];
  format: (value: number) => string;
  tick?: (value: number) => string;
  height?: number;
  split?: Split;
  /** Positions to draw quietly, such as a week that is not over. */
  quiet?: (at: number) => boolean;
  /** More lines for the details, under the value itself. */
  details?: (at: number) => TipRow[];
}) {
  const ticks = ticksFor(0, Math.max(0, ...values));
  const left = Math.max(...ticks.map((t) => textWidth(tick(t)))) + 10;
  const bottom = height - AXIS;
  const y = linear([ticks[0], ticks[ticks.length - 1]], [bottom, TOP]);
  const positions = (width: number) => centres(x.length, [left, width]);
  const longest = Math.max(0, ...x.map(({ short }) => textWidth(short)));
  const highest = values.indexOf(Math.max(...values));
  const toneOf = (at: number) => (at < (split?.at ?? 0) || quiet?.(at) ? "quiet" : "accent");

  return (
    <Plot
      label={label}
      height={height}
      positions={positions}
      titleOf={(at) => x[at].long}
      rowsOf={(at) => [{ name, value: format(values[at]), tone: toneOf(at) }, ...(details?.(at) ?? [])]}
    >
      {(width, at) => {
        const xs = positions(width);
        const slot = (width - left) / Math.max(1, x.length);
        // Two pixels of paper always show between neighbours.
        const thick = Math.max(2, Math.min(THICKEST, slot * 0.62, slot - 2));
        const named = at ?? highest;
        return (
          <>
            <Axes
              {...{ ticks, y, xs, x, left, bottom }}
              every={labelEvery(longest, slot)}
              right={width}
              format={tick}
            />
            {split ? <SplitMark x={left + slot * split.at} bottom={bottom} label={split.label} /> : null}
            {values.map((value, i) =>
              value > 0 ? (
                <path
                  key={x[i].long}
                  d={columnPath(xs[i] - thick / 2, y(value), thick, bottom)}
                  className={FILL[toneOf(i)]}
                  opacity={at == null || at === i ? 1 : 0.45}
                />
              ) : null,
            )}
            {values[named] > 0 ? (
              <text
                x={Math.min(xs[named], width - textWidth(format(values[named])) / 2)}
                y={y(values[named]) - 6}
                textAnchor="middle"
                className="fill-ink text-micro font-medium [paint-order:stroke] stroke-paper [stroke-width:3px]"
              >
                {format(values[named])}
              </text>
            ) : null}
          </>
        );
      }}
    </Plot>
  );
}
