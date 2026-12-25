"use client";

import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { plural } from "@/lib/format";
import { useElementSize } from "@/lib/hooks";
import type { RoiMonth, RoiResult } from "@/lib/roi";
import { clamp } from "@/lib/utils";
import { drawPayback, tickLabel } from "./payback-geometry";
import { gain, paybackText } from "./roi-words";

const HEIGHT = 232;
const PLOT = { left: 48, top: 26, bottom: HEIGHT - 26 };

/** "ahead by $5,752", or "behind by $997" while the plan has cost more than it brought in. */
function standing({ grossProfit, cost }: RoiMonth): string {
  const difference = grossProfit - cost;
  if (difference >= 0) return `ahead by ${gain(difference)}`;
  return `behind by ${gain(Math.ceil(-difference))}`;
}

function Swatch({ isPlan }: { isPlan?: boolean }) {
  return (
    <span aria-hidden className={`h-0.5 w-3.5 shrink-0 ${isPlan ? "bg-ink-3" : "bg-ink"}`} />
  );
}

/**
 * Gross profit so far against what the plan has cost so far. The figures above the
 * chart follow the pointer, so nothing ever covers the lines themselves.
 */
export function PaybackChart({ roi, profit }: { roi: RoiResult; profit: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(box);
  const [shown, setShown] = useState<number | null>(null);
  const { months, paybackDays } = roi;
  const right = Math.max(PLOT.left + 1, width - 6);
  const { ticks, x, y, crossing, ...paths } = drawPayback(months, roi.paybackMonths, {
    ...PLOT,
    right,
  });
  const active = months.find(({ month }) => month === shown);
  const read = active ?? months[months.length - 1];

  const showAt = (event: PointerEvent<HTMLElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const month = Math.round(((at - PLOT.left) / (right - PLOT.left)) * months.length);
    setShown(clamp(month, 1, months.length));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = {
      ArrowRight: read.month + 1,
      ArrowUp: read.month + 1,
      ArrowLeft: read.month - 1,
      ArrowDown: read.month - 1,
      Home: 1,
      End: months.length,
    }[event.key];
    if (next === undefined || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    setShown(clamp(next, 1, months.length));
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <Swatch />
          <span className="text-ink-2 first-letter:uppercase">{profit}</span>
          <span className="min-w-14 font-medium tabular-nums">{gain(read.grossProfit)}</span>
        </li>
        <li className="flex items-center gap-2">
          <Swatch isPlan />
          <span className="text-ink-2">Paid for the plan</span>
          <span className="min-w-12 font-medium tabular-nums">{gain(read.cost)}</span>
        </li>
        <li className="text-ink-2 tabular-nums">
          After {plural(read.month, "month")}, {standing(read)}
        </li>
      </ul>
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label={`Month by month, ${profit} against the plan`}
        aria-valuemin={1}
        aria-valuemax={months.length}
        aria-valuenow={read.month}
        aria-valuetext={`After ${plural(read.month, "month")}: ${gain(read.grossProfit)} ${profit}, ${gain(read.cost)} paid for the plan, ${standing(read)}.`}
        className="relative mt-3 touch-pan-y rounded-md select-none"
        style={{ height: HEIGHT }}
        onKeyDown={onKeyDown}
        onBlur={() => setShown(null)}
        onPointerDown={showAt}
        onPointerMove={showAt}
        onPointerLeave={(event) => event.pointerType === "mouse" && setShown(null)}
      >
        {width > 0 && (
          <svg
            aria-hidden
            width={width}
            height={HEIGHT}
            className="absolute inset-0 overflow-visible"
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PLOT.left} x2={right} y1={y(tick)} y2={y(tick)} className="stroke-line" />
                <text
                  x={PLOT.left - 10}
                  y={y(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-ink-3 text-2xs tabular-nums"
                >
                  {tickLabel(tick)}
                </text>
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((share) => (
              <text
                key={share}
                x={x(share * months.length)}
                y={HEIGHT - 6}
                textAnchor={share === 0 ? "start" : share === 1 ? "end" : "middle"}
                className="fill-ink-3 text-2xs"
              >
                {share === 0 ? "Start" : `${share === 1 ? "Month " : ""}${share * months.length}`}
              </text>
            ))}
            {crossing && (
              <>
                <line
                  x1={crossing.x}
                  x2={crossing.x}
                  y1={14}
                  y2={crossing.y}
                  strokeDasharray="2 3"
                  className="stroke-line-strong"
                />
                <text
                  x={crossing.x}
                  y={9}
                  textAnchor={crossing.x > width / 2 ? "end" : "start"}
                  className="fill-ink-2 text-xs"
                >
                  {`Paid back after ${paybackText(paybackDays ?? 0)}`}
                </text>
              </>
            )}
            <path d={paths.cost} fill="none" strokeWidth={2} className="stroke-ink-3" />
            <path
              d={paths.profit}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              className="stroke-ink"
            />
            {crossing && (
              <circle
                cx={crossing.x}
                cy={crossing.y}
                r={4.5}
                strokeWidth={2}
                className="fill-card stroke-ink"
              />
            )}
            {active && (
              <>
                <line
                  x1={x(active.month)}
                  x2={x(active.month)}
                  y1={PLOT.top}
                  y2={PLOT.bottom}
                  className="stroke-line-strong"
                />
                <circle
                  cx={x(active.month)}
                  cy={y(active.cost)}
                  r={5}
                  strokeWidth={2}
                  className="fill-ink-3 stroke-card"
                />
                <circle
                  cx={x(active.month)}
                  cy={y(active.grossProfit)}
                  r={5}
                  strokeWidth={2}
                  className="fill-ink stroke-card"
                />
              </>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}

export function PaybackTable({ roi, profit }: { roi: RoiResult; profit: string }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Totals so far at the end of each month</caption>
      <thead className="text-left text-xs text-ink-3">
        <tr className="border-b [&>th]:py-1.5 [&>th]:align-bottom [&>th]:font-medium [&>th:not(:first-child)]:text-right">
          <th scope="col">Month</th>
          <th scope="col">
            <span className="inline-block first-letter:uppercase">{profit}</span>
          </th>
          <th scope="col">Paid for the plan</th>
          <th scope="col">Difference</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {roi.months.map(({ month, grossProfit, cost }) => (
          <tr key={month} className="border-b last:border-0 [&>*]:py-1.5 [&>td]:text-right">
            <th scope="row" className="text-left font-normal text-ink-2">
              {month}
            </th>
            <td>{gain(grossProfit)}</td>
            <td>{gain(cost)}</td>
            <td className="font-medium">{gain(grossProfit - cost)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
