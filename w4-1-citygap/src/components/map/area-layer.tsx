"use client";

import { memo, useId } from "react";
import { useUiStore } from "@/lib/state";
import type { Choropleth } from "./choropleth";
import { useHoverStore } from "./hover-store";
import type { CityShapes } from "./shapes";

/** The neighborhoods, coloured by the metric in use. */
export const AreaLayer = memo(function AreaLayer({
  shapes,
  choropleth,
  quiet,
}: {
  shapes: CityShapes;
  choropleth: Choropleth;
  /** Steps back so that marks on top can speak. */
  quiet: boolean;
}) {
  const legend = useHoverStore((state) => state.legend);
  const selected = useUiStore((state) => state.neighborhoodId);
  const lit =
    legend === null
      ? null
      : new Set(
          legend === "full"
            ? choropleth.full
            : choropleth.classes.find((item) => item.step === legend)?.areaIds,
        );
  return (
    <g
      stroke="var(--line-border)"
      strokeWidth={0.9}
      strokeLinejoin="round"
      className="cursor-pointer"
    >
      {shapes.areas.map(({ id, d }) => (
        <path
          key={id}
          data-neighborhood-id={id}
          d={d}
          fill={choropleth.fill[id]}
          fillOpacity={
            lit
              ? lit.has(id)
                ? 0.9
                : 0.12
              : quiet
                ? 0.4
                : selected && id !== selected
                  ? 0.6
                  : 0.84
          }
          vectorEffect="non-scaling-stroke"
          className="transition-[fill,fill-opacity] duration-150"
        />
      ))}
    </g>
  );
});

/** Outlines for the neighborhood under the pointer and the selected one. */
export function AreaOutlines({ shapes }: { shapes: CityShapes }) {
  const selected = useUiStore((state) => state.neighborhoodId);
  const hovered = useHoverStore((state) =>
    state.target?.kind === "neighborhood" ? state.target.id : null,
  );
  const outline = hovered && hovered !== selected ? shapes.byId.get(hovered) : undefined;
  const boundary = selected ? shapes.byId.get(selected) : undefined;
  return (
    <g fill="none" stroke="var(--ink)" strokeLinejoin="round" pointerEvents="none">
      {outline ? <path d={outline.d} strokeWidth={1.8} vectorEffect="non-scaling-stroke" /> : null}
      {boundary ? <Boundary key={boundary.id} d={boundary.d} /> : null}
    </g>
  );
}

/** A band of wash along the inside, as on hand-coloured maps, tells it from a transit line. */
function Boundary({ d }: { d: string }) {
  const id = useId();
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path
        d={d}
        clipPath={`url(#${id})`}
        strokeWidth={15}
        strokeOpacity={0.17}
        vectorEffect="non-scaling-stroke"
      />
      <path d={d} strokeWidth={2.2} vectorEffect="non-scaling-stroke" />
    </>
  );
}
