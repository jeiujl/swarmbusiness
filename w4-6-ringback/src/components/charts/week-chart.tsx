"use client";

import { plural } from "@/lib/format";
import { ChartTooltip } from "./chart-tooltip";
import { Legend } from "./legend";
import { shadeFor, shades } from "./scale";
import { useMarks } from "./use-marks";

export interface WeekChartDay {
  /** "Friday" */
  name: string;
  /** "Fri" */
  tick: string;
  /** When the doors are open, in hours: 7.5 is half past seven. Null when they are not. */
  open: { from: number; to: number } | null;
  /** One count for every hour of the chart. */
  values: readonly number[];
}

export interface WeekChartHour {
  /** The clock hour it starts. */
  hour: number;
  /** "6 PM" */
  tick: string;
  /** "6 PM to 7 PM" */
  name: string;
}

export interface WeekChartProps {
  /** Names the chart for screen readers. */
  label: string;
  /** What is counted, for one and for many. */
  unit: readonly [one: string, many: string];
  /** Hours in a row, down the side. */
  hours: readonly WeekChartHour[];
  /** Weekdays, left to right. */
  days: readonly WeekChartDay[];
}

/** The least an hour can take. In a taller flex column the rows grow to fit. */
const ROW = 22;

/**
 * A week the way it hangs on the wall: days across, hours down, darker where there is more. The
 * outline is when the shop is open, so whatever is dark outside it was nobody's to pick up.
 */
export function WeekChart({ label, unit, hours, days }: WeekChartProps) {
  const [one, many] = unit;
  const values = days.flatMap((day) => day.values);
  const most = Math.max(0, ...values);
  const scale = shades(most);
  const fullest = most > 0 ? values.indexOf(most) : 0;
  const peak = { day: Math.floor(fullest / hours.length), hour: fullest % hours.length };
  // A number in one of several equal cells would make it look like more than the others.
  const alone = most > 1 && values.lastIndexOf(most) === fullest;
  const marks = useMarks({
    columns: days.length,
    rows: hours.length,
    start: peak.hour * days.length + peak.day,
  });

  const cellAt = (index: number) => {
    const day = days[index % days.length];
    const hour = hours[Math.floor(index / days.length)];
    const value = day?.values[Math.floor(index / days.length)] ?? 0;
    return { title: `${day?.name}, ${hour?.name}`, value };
  };
  const looking = marks.active === null ? null : cellAt(marks.active);

  return (
    <>
      <Legend
        className="mb-3"
        items={scale.map(({ from, to, fill }) => ({
          fill,
          label: `${from === to ? from : `${from} to ${to}`}${to === most ? ` ${most === 1 ? one : many}` : ""}`,
        }))}
      >
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-3.5 border-[1.5px] border-navy-950" />
          Shop open
        </li>
      </Legend>

      <div aria-hidden="true" className="flex pb-1.5 pl-12 text-center text-xs text-muted">
        {days.map((day) => (
          <span key={day.name} className="flex-1">
            {day.tick}
          </span>
        ))}
      </div>
      <div className="relative flex-1" style={{ minHeight: hours.length * ROW }}>
        <div className="absolute inset-y-0 right-0 left-12">
          <WeekDrawing
            hours={hours}
            days={days}
            active={marks.active}
            fullest={alone ? peak : null}
          />
          <div
            {...marks.plotProps}
            role="grid"
            aria-label={label}
            aria-readonly="true"
            className="absolute inset-0 flex touch-pan-y flex-col"
          >
            {hours.map((hour, row) => (
              <div key={hour.hour} role="row" className="flex flex-1">
                {days.map((day, column) => {
                  const index = row * days.length + column;
                  const { title, value } = cellAt(index);
                  return (
                    <span
                      key={day.name}
                      role="gridcell"
                      aria-label={`${title}: ${value === 0 ? `no ${many}` : plural(value, one, many)}`}
                      {...marks.markProps(index)}
                      className="flex-1 focus-visible:z-1"
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {looking && (
        <ChartTooltip
          anchor={() => marks.elementOf(marks.active ?? 0)}
          title={looking.title}
          lines={[
            {
              value: looking.value === 0 ? "No" : String(looking.value),
              label: looking.value === 1 ? one : many,
              fill: shadeFor(looking.value, scale) ?? undefined,
            },
          ]}
        />
      )}
    </>
  );
}

/** Everything is placed in percent, so the calendar fits any box. */
function WeekDrawing({
  hours,
  days,
  active,
  fullest,
}: {
  hours: readonly WeekChartHour[];
  days: readonly WeekChartDay[];
  active: number | null;
  /** The cell to print a number in. */
  fullest: { day: number; hour: number } | null;
}) {
  const scale = shades(Math.max(0, ...days.flatMap((day) => day.values)));
  const first = hours[0]?.hour ?? 0;
  const x = (day: number) => (day / days.length) * 100;
  const y = (row: number) => (row / hours.length) * 100;
  const cell = (day: number, row: number) => ({
    x: `calc(${x(day)}% + 1px)`,
    y: `calc(${y(row)}% + 1px)`,
    width: `calc(${x(1)}% - 2px)`,
    height: `calc(${y(1)}% - 2px)`,
  });

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible text-xs tabular-nums"
    >
      {hours.map(
        (hour, row) =>
          // Every third hour is enough to count from.
          hour.hour % 3 === 0 && (
            <text
              key={hour.hour}
              x="-10"
              y={`${y(row)}%`}
              dy="0.34em"
              textAnchor="end"
              fill="var(--muted)"
            >
              {hour.tick}
            </text>
          ),
      )}
      {days.map((day, column) =>
        day.values.map((value, row) => (
          <rect
            key={`${column} ${row}`}
            rx="2"
            fill={shadeFor(value, scale) ?? "var(--color-steel-100)"}
            style={cell(column, row)}
          />
        )),
      )}
      {fullest && (
        <text
          x={`${x(fullest.day + 0.5)}%`}
          y={`${y(fullest.hour + 0.5)}%`}
          dy="0.34em"
          textAnchor="middle"
          fill="var(--color-white)"
          className="font-semibold"
        >
          {days[fullest.day]?.values[fullest.hour]}
        </text>
      )}
      <g stroke="var(--color-navy-950)" strokeWidth="1.5" strokeLinecap="square">
        {outline(days.map((day) => day.open)).map((line) => (
          <line
            key={`${line.x1} ${line.y1} ${line.x2} ${line.y2}`}
            x1={`${x(line.x1)}%`}
            x2={`${x(line.x2)}%`}
            y1={`${y(line.y1 - first)}%`}
            y2={`${y(line.y2 - first)}%`}
          />
        ))}
      </g>
      {active !== null && (
        <rect
          rx="2"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          style={cell(active % days.length, Math.floor(active / days.length))}
        />
      )}
    </svg>
  );
}

type Hours = { from: number; to: number } | null;

/**
 * One line around the opening hours of a whole week. Days that open and close together share a block;
 * between days that do not, only the difference gets an edge.
 */
export function outline(week: readonly Hours[]) {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const edge = (x: number, from: number, to: number) => {
    if (from !== to) lines.push({ x1: x, y1: Math.min(from, to), x2: x, y2: Math.max(from, to) });
  };
  for (let day = 0; day <= week.length; day += 1) {
    const before = week[day - 1] ?? null;
    const after = week[day] ?? null;
    if (after) {
      lines.push({ x1: day, y1: after.from, x2: day + 1, y2: after.from });
      lines.push({ x1: day, y1: after.to, x2: day + 1, y2: after.to });
    }
    const overlap = before && after && before.from < after.to && after.from < before.to;
    if (overlap) {
      edge(day, before.from, after.from);
      edge(day, before.to, after.to);
    } else {
      if (before) edge(day, before.from, before.to);
      if (after) edge(day, after.from, after.to);
    }
  }
  return lines;
}
