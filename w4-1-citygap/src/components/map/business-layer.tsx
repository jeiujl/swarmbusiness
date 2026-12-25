"use client";

import { memo, useMemo, useRef, useState } from "react";
import { CATEGORY_MARKS } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import type { CategoryId } from "@/lib/types";
import { useCameraFrame, useMapController } from "./map-context";
import { businessMarkSize } from "./sizes";
import { stampPath } from "./stamp";

/** Redraw once the marks are this much too large or too small. */
const TOLERANCE = 1.1;
/** Marks are designed in a box of this size. */
const MARK_BOX = 10;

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
  const places = useMemo(
    () =>
      categories.map((category) => ({
        category,
        moves: model.placed
          .filter(({ business }) => business.category === category)
          .map(({ u, v }) => `M${u.toFixed(2)} ${v.toFixed(2)}`),
      })),
    [model, categories],
  );
  const size = businessMarkSize(drawnAt) / MARK_BOX / drawnAt;
  return (
    <g
      fill="var(--ink)"
      stroke="var(--paper)"
      strokeWidth={0.9}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents="none"
    >
      {places.map(({ category, moves }) => (
        <path
          key={category}
          d={stampPath(CATEGORY_MARKS[category], moves, size)}
          data-category={category}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
});
