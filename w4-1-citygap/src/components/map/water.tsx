"use client";

import { memo, useId } from "react";
import { drawingOf, type Bounds } from "./drawing";
import { Lines } from "./linework";
import { FAR } from "./sheet";
import type { BasemapLayers } from "./use-basemap";

/** Where the shore meets the edges of the basemap. */
const SHORE_EAST = -150;
const SHORE_WEST = 530;

/** Continues the lake past the edge of the drawn basemap. */
function openWater([minU, , maxU, maxV]: Bounds) {
  return [
    `M${-FAR} ${maxV - 1}H${FAR}V${FAR}H${-FAR}Z`,
    `M${maxU} ${SHORE_EAST}H${FAR}V${maxV}H${maxU}Z`,
    `M${-FAR} ${SHORE_WEST}H${minU}V${maxV}H${-FAR}Z`,
  ].join("");
}

/**
 * The lake with its shore. It covers the neighborhoods, whose shapes run on underneath it, and it
 * catches the pointer for the same reason.
 */
export const Water = memo(function Water({ layers }: { layers: BasemapLayers }) {
  const { basemap } = layers;
  const drawing = drawingOf(basemap);
  return (
    <>
      <g fill="var(--lake)">
        <path d={basemap.lake} fillRule="evenodd" />
        <path d={openWater(basemap.frame)} />
      </g>
      <g pointerEvents="none">
        {drawing.waterlines.map((chunks, i) => (
          <Lines
            key={i}
            chunks={chunks}
            stroke="var(--line-water)"
            strokeWidth={0.6}
            strokeOpacity={Math.max(0.05, 0.3 - i * 0.035)}
          />
        ))}
        <Lines chunks={drawing.shoreline} stroke="var(--ink)" strokeWidth={1.1} />
      </g>
    </>
  );
});

const FADE = 46;

/** The survey ends at a straight line. This lets its contours fade into the paper instead. */
export function EdgeFade({ layers }: { layers: BasemapLayers }) {
  const id = useId();
  const [minU, minV, maxU] = layers.basemap.frame;
  const strips = [
    { side: "top", x: minU, y: minV, width: maxU - minU, height: FADE, x2: 0, y2: 1 },
    { side: "left", x: minU, y: minV, width: FADE, height: SHORE_WEST - minV - 40, x2: 1, y2: 0 },
    { side: "right", x: maxU, y: minV, width: FADE, height: SHORE_EAST - minV - 40, x2: 1, y2: 0 },
  ];
  return (
    <g pointerEvents="none">
      <path d={`M${-FAR} ${-FAR}H${FAR}V${minV}H${-FAR}Z`} fill="var(--paper)" />
      {strips.map(({ side, x, y, width, height, x2, y2 }) => (
        <g
          key={side}
          transform={side === "right" ? `translate(${2 * maxU} 0) scale(-1 1)` : undefined}
        >
          <linearGradient id={`${id}${side}`} x1={0} y1={0} x2={x2} y2={y2}>
            <stop offset={0} stopColor="var(--paper)" />
            <stop offset={1} stopColor="var(--paper)" stopOpacity={0} />
          </linearGradient>
          <rect x={x} y={y} width={width} height={height} fill={`url(#${id}${side})`} />
        </g>
      ))}
    </g>
  );
}
