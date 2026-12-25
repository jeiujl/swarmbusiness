"use client";

import { useRef } from "react";
import { useCameraFrame } from "./map-context";
import { columnName, rowName, type Sheet } from "./sheet";

/** Letters and numbers in the margin, as on a street atlas. They follow the grid as the map moves. */
export function EdgeReferences({ sheet }: { sheet: Sheet }) {
  const columns = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const { bounds, cell } = sheet;
  useCameraFrame(({ scale, x, y }, { size }) => {
    place(columns.current!, bounds[0] * scale + x, cell * scale, size.width, "X");
    place(rows.current!, bounds[1] * scale + y, cell * scale, size.height, "Y");
  });
  return (
    <div aria-hidden="true" className="figure text-micro text-ink-3 max-md:hidden">
      <div ref={columns} className="absolute inset-x-(--margin) top-0 h-(--margin) overflow-hidden">
        {Array.from({ length: sheet.columns }, (_, i) => (
          <span key={i} className="absolute left-0 -ml-2 w-4 text-center leading-(--margin)">
            {columnName(i)}
          </span>
        ))}
      </div>
      <div ref={rows} className="absolute inset-y-(--margin) left-0 w-(--margin) overflow-hidden">
        {Array.from({ length: sheet.rows }, (_, i) => (
          <span
            key={i}
            className="absolute top-0 -mt-(--margin) w-full text-center leading-[calc(var(--margin)*2)]"
          >
            {rowName(i)}
          </span>
        ))}
      </div>
    </div>
  );
}

const LEAST_ROOM = 22;

/** Centres each reference on the part of its row or column that is in view. */
function place(strip: HTMLElement, start: number, step: number, length: number, axis: "X" | "Y") {
  Array.from(strip.children as HTMLCollectionOf<HTMLElement>).forEach(({ style }, i) => {
    const from = Math.max(0, start + i * step);
    const to = Math.min(length, start + (i + 1) * step);
    style.visibility = to - from < LEAST_ROOM ? "hidden" : "";
    style.transform = `translate${axis}(${((from + to) / 2).toFixed(1)}px)`;
  });
}
