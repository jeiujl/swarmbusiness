"use client";

import { memo, useMemo, useRef, useState } from "react";
import { CATEGORY_MARKS } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import type { CategoryId } from "@/lib/types";
import { useCameraFrame, useMapController } from "./map-context";

/** Marks are drawn at this size, in pixels, from far out to close in. */
const MARK_SIZE = { far: 2.6, near: 9.5 };
const NEAR_SCALE = 5;
const FAR_SCALE = 0.4;
/** Redraw once the marks are this much too large or too small. */
const TOLERANCE = 1.16;

/** Dots from a distance, where the pattern matters, and readable shapes up close. */
export function businessMarkSize(scale: number): number {
  const t = Math.log(scale / FAR_SCALE) / Math.log(NEAR_SCALE / FAR_SCALE);
  return MARK_SIZE.far + (MARK_SIZE.near - MARK_SIZE.far) * Math.min(1, Math.max(0, t));
}

/** Moves a mark from its own 10 × 10 box to a place on the map. */
function stamp(mark: string, u: number, v: number, size: number): string {
  const n = (value: string) => (Number(value) * size).toFixed(2);
  return mark.replace(/([MLHVA])([^MLHVAZ]*)/g, (_, command: string, rest: string): string => {
    const values = rest
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    const x = (value: string) => (u + Number(value) * size).toFixed(2);
    const y = (value: string) => (v + Number(value) * size).toFixed(2);
    if (command === "H") return `H${values.map(x).join(" ")}`;
    if (command === "V") return `V${values.map(y).join(" ")}`;
    if (command === "A") {
      const [rx, ry, turn, large, sweep, endX, endY] = values;
      return `A${n(rx)} ${n(ry)} ${turn} ${large} ${sweep} ${x(endX)} ${y(endY)}`;
    }
    return command + values.map((value, i) => (i % 2 === 0 ? x(value) : y(value))).join(" ");
  });
}

/** Existing businesses: one path per category, so ten thousand shops cost seven elements. */
export const BusinessLayer = memo(function BusinessLayer({
  model,
  categories,
}: {
  model: CityModel;
  categories: readonly CategoryId[];
}) {
  const controller = useMapController();
  const [drawnAt, setDrawnAt] = useState(() => controller.camera().scale);
  const pending = useRef(drawnAt);
  useCameraFrame(({ scale }) => {
    const ratio = scale / pending.current;
    if (ratio < TOLERANCE && ratio > 1 / TOLERANCE) return;
    pending.current = scale;
    setDrawnAt(scale);
  });
  const paths = useMemo(() => {
    const size = businessMarkSize(drawnAt) / 10 / drawnAt;
    return categories.map((category) => ({
      category,
      d: model.placed
        .filter(({ business }) => business.category === category)
        .map(({ u, v }) => stamp(CATEGORY_MARKS[category], u, v, size))
        .join(""),
    }));
  }, [model, categories, drawnAt]);
  return (
    <g
      fill="var(--ink)"
      stroke="var(--paper)"
      strokeWidth={0.9}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents="none"
    >
      {paths.map(({ category, d }) => (
        <path key={category} d={d} data-category={category} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
});
