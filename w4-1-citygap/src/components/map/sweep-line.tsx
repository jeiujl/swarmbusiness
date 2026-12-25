"use client";

import { useMemo, useRef } from "react";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useCameraFrame } from "./map-context";
import { sweepShare, SWEEP_MS, useRunStore, useSweepProgress } from "./run-store";
import { FAR, type Sheet } from "./sheet";

/** The drafting line that crosses the sheet during the citywide run, with a running count. */
export function SweepLine({ model, sheet }: { model: CityModel; sheet: Sheet }) {
  const sweeping = useRunStore((state) => state.phase === "sweeping");
  return sweeping ? <MovingLine model={model} sheet={sheet} /> : null;
}

function MovingLine({ model, sheet }: { model: CityModel; sheet: Sheet }) {
  const progress = useSweepProgress();
  const shares = useMemo(
    () =>
      model.dataset.vacancies.map(({ lng, lat }) =>
        sweepShare(model, model.projection.toMap([lng, lat])[0]),
      ),
    [model],
  );
  const [west, north, east] = sheet.city;
  const head = useRef<SVGGElement>(null);
  useCameraFrame(({ scale }) => {
    head.current!.setAttribute("transform", `translate(0 ${north}) scale(${1 / scale})`);
  });
  const passed = shares.filter((share) => share <= progress).length;
  return (
    <g
      className="sweep-line"
      pointerEvents="none"
      style={
        {
          "--from": `${west}px`,
          "--to": `${east}px`,
          "--sweep": `${SWEEP_MS}ms`,
        } as React.CSSProperties
      }
    >
      <path
        d={`M0 ${-FAR}V${FAR}`}
        stroke="var(--ink)"
        strokeWidth={1.4}
        vectorEffect="non-scaling-stroke"
      />
      <g ref={head}>
        <path d="M-5 -8H5L0 0Z" fill="var(--ink)" />
        <text x={9} y={-1} fontSize={11} className="figure map-halo fill-ink">
          {format.integer(passed)}
        </text>
      </g>
    </g>
  );
}
