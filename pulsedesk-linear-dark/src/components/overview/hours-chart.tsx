"use client";

import { type PointerEvent, useRef, useState } from "react";
import { placeLabels, textWidth } from "@/components/ui/ruler-geometry";
import { useElementSize } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { ChartTip } from "./chart-tip";
import { Cell, DataTable, HeadCell } from "./data-table";
import { hourLabel } from "./headline";
import type { HourShare } from "./hours";
import { useRoving } from "./use-roving";

const PLOT_REM = 8.5;
/** Room above the tallest bar for the words that say which hours are closed. */
const HEAD_REM = 1.75;

const percentOf = (share: number) => `${(share * 100).toFixed(1)}%`;
const leadsOf = (share: number, monthlyLeads: number) => {
  const leads = Math.round(share * monthlyLeads);
  return leads === 0 ? "under 1" : String(leads);
};
const span = (hour: number) => `${hourLabel(hour)} to ${hourLabel(hour + 1)}`;

/** One bar per hour. The hours nobody is there to pick up are the bright ones. */
export function HoursChart({ hours, monthlyLeads }: { hours: HourShare[]; monthlyLeads: number }) {
  const plot = useRef<HTMLDivElement>(null);
  const { width, rem } = useElementSize(plot);
  const [active, setActive] = useState<number | null>(null);
  const { onKeyDown, itemProps } = useRoving(hours.map(({ hour }) => String(hour)));

  const most = Math.max(...hours.map(({ share }) => share)) || 1;
  const column = width / hours.length;
  const barWidth = Math.min(24, Math.max(4, Math.floor(column) - 2));
  const barHeight = (share: number) =>
    share === 0 ? 0 : Math.max(2, Math.round((share / most) * PLOT_REM * rem));
  const height = (HEAD_REM + PLOT_REM) * rem;

  const opens = hours.findIndex(({ isOpen }) => isOpen);
  const closes = hours.findLastIndex(({ isOpen }) => isOpen) + 1;
  const isNeverOpen = opens === -1;

  const shown = active === null ? undefined : hours[active];

  return (
    <div>
      <div
        ref={plot}
        className="relative touch-pan-y"
        style={{ height }}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          const box = event.currentTarget.getBoundingClientRect();
          setActive(Math.min(23, Math.max(0, Math.floor((event.clientX - box.left) / column))));
        }}
        onPointerLeave={() => setActive(null)}
      >
        {!isNeverOpen && (
          <>
            <ClosedBand left={0} right={opens * column} />
            <ClosedBand left={closes * column} right={width} />
          </>
        )}
        <div
          role="group"
          aria-label="Leads by hour. Arrow keys move between the hours."
          className="absolute inset-0 flex items-end border-b"
          onKeyDown={onKeyDown}
        >
          {hours.map(({ hour, share, isOpen }) => (
            <span
              key={hour}
              role="img"
              aria-label={`${span(hour)}: ${percentOf(share)} of leads, ${isOpen ? "open" : "closed"}`}
              {...itemProps(String(hour))}
              onFocus={() => setActive(hour)}
              onBlur={() => setActive(null)}
              className={cn(
                "flex h-full flex-1 items-end justify-center -outline-offset-2",
                active === hour && "bg-white/8",
              )}
            >
              <span
                className={cn(
                  "rounded-t-sm forced-colors:bg-[CanvasText]",
                  isOpen ? "bg-ink-4 forced-colors:bg-[GrayText]" : "bg-ink",
                )}
                style={{ width: barWidth, height: barHeight(share) }}
              />
            </span>
          ))}
        </div>
        {shown && width > 0 && (
          <ChartTip
            x={(shown.hour + 0.5) * column}
            y={height - barHeight(shown.share)}
            width={width}
          >
            <span className="font-medium">{span(shown.hour)}</span>
            <span className="block text-ink-2">
              {percentOf(shown.share)} of leads, {leadsOf(shown.share, monthlyLeads)} a month
            </span>
            <span className="block text-ink-3">{shown.isOpen ? "Open" : "Closed"}</span>
          </ChartTip>
        )}
      </div>
      <Boundaries
        hours={isNeverOpen ? [0, 12, 24] : [0, opens, 12, closes, 24]}
        width={width}
        rem={rem}
      />
    </div>
  );
}

function ClosedBand({ left, right }: { left: number; right: number }) {
  if (right - left < 1) return null;
  return (
    <div
      aria-hidden
      className="absolute inset-y-0 overflow-hidden bg-white/4 px-2 pt-1.5 text-xs text-ink-2"
      style={{ left, width: right - left }}
    >
      Closed
    </div>
  );
}

/** Times under the edges between bars, because opening time is an edge and not a bar. */
function Boundaries({ hours, width, rem }: { hours: number[]; width: number; rem: number }) {
  const size = 0.6875 * rem;
  const lefts = placeLabels(
    [...new Set(hours)].map((hour) => ({
      id: String(hour),
      x: (hour / 24) * width,
      width: textWidth(hourLabel(hour), size),
      weight: hour === 12 ? 0 : hour % 24 === 0 ? 1 : 2,
    })),
    width,
    8,
  );
  return (
    <div aria-hidden className="relative mt-1.5 h-4 text-2xs text-ink-3">
      {[...lefts].map(([hour, left]) => (
        <span
          key={hour}
          className={cn(
            "absolute whitespace-nowrap",
            hour === "0" ? "text-left" : hour === "24" ? "text-right" : "text-center",
          )}
          style={{ left, width: textWidth(hourLabel(Number(hour)), size) }}
        >
          {hourLabel(Number(hour))}
        </span>
      ))}
    </div>
  );
}

export function HoursTable({ hours, monthlyLeads }: { hours: HourShare[]; monthlyLeads: number }) {
  return (
    <DataTable
      caption="Leads by hour"
      head={
        <>
          <HeadCell>Hour</HeadCell>
          <HeadCell>Office</HeadCell>
          <HeadCell isNumber>Share of leads</HeadCell>
          <HeadCell isNumber>Leads a month</HeadCell>
        </>
      }
    >
      {hours.map(({ hour, share, isOpen }) => (
        <tr key={hour}>
          <Cell>{span(hour)}</Cell>
          <Cell isQuiet={isOpen}>{isOpen ? "Open" : "Closed"}</Cell>
          <Cell isNumber>
            <span className="num">{percentOf(share)}</span>
          </Cell>
          <Cell isNumber>
            <span className="num">{leadsOf(share, monthlyLeads)}</span>
          </Cell>
        </tr>
      ))}
    </DataTable>
  );
}
