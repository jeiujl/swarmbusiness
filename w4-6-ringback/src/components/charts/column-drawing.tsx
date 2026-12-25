import type { ReactNode } from "react";
import { count } from "@/lib/format";
import type { LegendItem } from "./legend";
import { gridlines } from "./scale";

export interface ChartColumn {
  id: string;
  /** Names the column when somebody looks at it: "Friday, December 25". */
  title: string;
  /** Printed under the axis. Leave it out of most of them when there are many. */
  tick?: string;
  /** One for every series, the one that stands on the baseline first. */
  values: readonly number[];
  /** Where a click goes. */
  href?: string;
}

export interface Guide {
  /** Counted in columns from the left: 3.5 is the middle of the fourth. */
  at: number;
  /** A few words with the number in them: "Half within 8 s". */
  words: string;
}

export interface ColumnDrawingProps {
  /** The whole chart in a sentence, when there are no marks laid over it that say more. */
  label?: string;
  series: readonly LegendItem[];
  columns: readonly ChartColumn[];
  /** Lines worth knowing about, drawn across the plot and named above it. */
  guides?: readonly Guide[];
  /** Height of the plot in pixels, without the axis. In a taller flex column it grows to fit. */
  height?: number;
  /** The column to tint. */
  active?: number | null;
  /** Laid over the plot, exactly as large. */
  children?: ReactNode;
}

/** Room above the tallest column for its figure, and below the baseline for the ticks. */
const HEAD = 20;
const FOOT = 25;
/** Every guide has a line of its own for its words, so two of them never run into each other. */
const LINE = 17;
/** Between two series in a column, and the corners of its top. */
const GAP = 2;
const ROUND = 4;

export const totalOf = (column: ChartColumn) =>
  column.values.reduce((sum, value) => sum + value, 0);
/** The value at the top gridline. */
export const topOf = (columns: readonly ChartColumn[]) =>
  gridlines(Math.max(0, ...columns.map(totalOf))).at(-1) ?? 1;

/**
 * The chart without anything to press, for paper. Everything is placed in percent and only gaps,
 * corners and text have a fixed size, so it fits any box, and a printer can lay it out again without
 * running a script.
 */
export function ColumnDrawing({
  label,
  series,
  columns,
  guides = [],
  height = 200,
  active = null,
  children,
}: ColumnDrawingProps) {
  const head = HEAD + guides.length * LINE;
  const totals = columns.map(totalOf);
  const most = Math.max(0, ...totals);
  const lines = gridlines(most);
  const top = lines.at(-1) ?? 1;
  const y = (value: number) => 100 - (value / top) * 100;
  const busiest = most > 0 ? totals.indexOf(most) : -1;
  const width = 100 / Math.max(1, columns.length);
  const words = placeWords(guides, columns.length);

  return (
    <div className="relative flex-1" style={{ minHeight: head + height + FOOT }}>
      <div className="absolute right-0 left-7" style={{ top: head, bottom: FOOT }}>
        <svg
          {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
          className="absolute inset-0 size-full overflow-visible text-xs tabular-nums"
        >
          {active !== null && (
            <rect
              x={`${active * width}%`}
              width={`${width}%`}
              height="100%"
              fill="var(--color-steel-100)"
            />
          )}
          {lines.map((line) => (
            <g key={line}>
              <line
                x2="100%"
                y1={`${y(line)}%`}
                y2={`${y(line)}%`}
                stroke={line === 0 ? "var(--color-steel-400)" : "var(--color-steel-200)"}
                shapeRendering="crispEdges"
              />
              <text x="-10" y={`${y(line)}%`} dy="0.34em" textAnchor="end" fill="var(--muted)">
                {count(line)}
              </text>
            </g>
          ))}
          {columns.map((column, index) => {
            const middle = `${(index + 0.5) * width}%`;
            return (
              <g key={column.id}>
                <Stack
                  values={column.values}
                  series={series}
                  y={y}
                  x={`calc(${middle} - min(12px, ${width * 0.36}%))`}
                  width={`min(24px, ${width * 0.72}%)`}
                />
                {index === busiest && (
                  <text
                    x={middle}
                    y={`${y(most)}%`}
                    dy="-6"
                    textAnchor="middle"
                    fill="var(--ink)"
                    className="font-semibold"
                  >
                    {count(most)}
                  </text>
                )}
                {column.tick && (
                  <text x={middle} y="100%" dy="19" textAnchor="middle" fill="var(--muted)">
                    {column.tick}
                  </text>
                )}
              </g>
            );
          })}
          {words.map(({ guide, row, side }) => {
            const at = `${guide.at * width}%`;
            const top = row * LINE - head;
            return (
              <g key={guide.words}>
                <line
                  x1={at}
                  x2={at}
                  y1={top + 2}
                  y2="100%"
                  stroke="var(--muted)"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <text
                  x={at}
                  dx={side === "left" ? -BESIDE : BESIDE}
                  y={top + 12}
                  textAnchor={side === "left" ? "end" : "start"}
                  fill="var(--ink)"
                >
                  {guide.words}
                </text>
              </g>
            );
          })}
        </svg>
        {children}
      </div>
    </div>
  );
}

/** The plot on the narrowest phone, about how wide a letter is in it, and the gap before the words. */
const NARROWEST = 272;
const LETTER = 5.8;
const BESIDE = 7;

/**
 * Which side of its line the words of a guide go, and on which row above the plot, so that no line runs
 * through any words. Worked out for the narrowest phone, because in a wider plot the lines only move
 * further apart. A line starts at its own row, so it cannot touch the words on the rows above.
 */
export function placeWords(guides: readonly Guide[], columns: number) {
  const at = (guide: Guide) => (guide.at / Math.max(1, columns)) * NARROWEST;
  const end = (guide: Guide) => at(guide) + BESIDE + guide.words.length * LETTER;
  const last = guides.at(-1);
  // With room beside the last line all words go right, the first on top, like steps going down.
  if (!last || end(last) <= NARROWEST) {
    return guides.map((guide, row) => ({ guide, row, side: "right" as const }));
  }
  return guides.map((guide, index) => {
    const next = guides[index + 1];
    const fits = next !== undefined && end(guide) <= at(next);
    return { guide, row: guides.length - 1 - index, side: fits ? "right" : ("left" as const) };
  });
}

/** One column, from the baseline up. Only the end that shows the total is rounded. */
function Stack({
  values,
  series,
  x,
  y,
  width,
}: {
  values: readonly number[];
  series: readonly LegendItem[];
  x: string;
  y: (value: number) => number;
  width: string;
}) {
  const highest = values.findLastIndex((value) => value > 0);
  return values.map((value, index) => {
    if (value === 0) return null;
    const below = values.slice(0, index).reduce((sum, part) => sum + part, 0);
    const head = y(below + value);
    const height = `${y(below) - head}% - ${below > 0 ? GAP : 0}px`;
    const fill = series[index]?.fill;
    if (index < highest) {
      return (
        <rect
          key={index}
          fill={fill}
          style={{ x, y: `${head}%`, width, height: `calc(${height})` }}
        />
      );
    }
    return (
      <g key={index} fill={fill}>
        <rect rx={ROUND} style={{ x, y: `${head}%`, width, height: `calc(${height})` }} />
        <rect
          style={{
            x,
            y: `calc(${head}% + ${ROUND}px)`,
            width,
            height: `max(0px, ${height} - ${ROUND}px)`,
          }}
        />
      </g>
    );
  });
}
