"use client";

import { memo, useRef, type SVGProps } from "react";
import { TORONTO_PROJECTION, type Station } from "@/lib/geo";
import type { MapLayers } from "@/lib/state";
import { drawingOf, type Chunk, type Drawing } from "./drawing";
import { useCameraFrame } from "./map-context";
import { presence, ScaleFade } from "./scale-fade";
import { FAR, type Sheet } from "./sheet";
import type { BasemapLayers } from "./use-basemap";

/** The drawn sheet: land, streets and grid. Line widths are screen pixels at every zoom. */

/** Scales, in pixels per map unit, from which each kind of detail is worth its ink. */
const DETAIL = {
  minorRoads: 0.62,
  minorContours: 1,
  collectors: 1.35,
  stations: 1.35,
  streetWidths: 2.3,
};

export function Lines({
  chunks,
  growing = false,
  ...stroke
}: {
  chunks: Chunk[];
  /** The width is in map units instead of pixels. */
  growing?: boolean;
} & SVGProps<SVGGElement>) {
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round" {...stroke}>
      {chunks.map(({ d }, i) => (
        <path key={i} d={d} vectorEffect={growing ? undefined : "non-scaling-stroke"} />
      ))}
    </g>
  );
}

/** Land under the neighborhoods, with the parts of the city that are not modeled. */
export const Land = memo(function Land({ layers }: { layers: BasemapLayers }) {
  const { city, fabric } = layers.basemap;
  return (
    <g pointerEvents="none">
      <path d={city} fill="var(--land)" />
      {fabric.map(({ name, d }) => (
        <path
          key={name}
          d={d}
          fill="var(--land)"
          stroke="var(--line-road)"
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
});

/** Terrain, streets and transit, drawn over the colored neighborhoods. */
export const Streets = memo(function Streets({
  layers,
  visible,
}: {
  layers: BasemapLayers;
  visible: MapLayers;
}) {
  const drawing = drawingOf(layers.basemap);
  return (
    <g pointerEvents="none">
      {visible.contours ? (
        <>
          <ScaleFade from={DETAIL.minorContours}>
            <Lines chunks={drawing.contours.minor} stroke="var(--line-contour)" strokeWidth={0.5} />
          </ScaleFade>
          <Lines
            chunks={drawing.contours.major}
            stroke="var(--line-contour-major)"
            strokeWidth={0.6}
          />
        </>
      ) : null}
      <Lines chunks={drawing.rivers} stroke="var(--river)" strokeWidth={1.1} />
      <ScaleFade from={DETAIL.collectors}>
        <Lines chunks={drawing.roads.collector} stroke="var(--line-street)" strokeWidth={0.7} />
      </ScaleFade>
      <ScaleFade from={DETAIL.minorRoads}>
        <Lines chunks={drawing.roads.minor} stroke="var(--line-road)" strokeWidth={0.8} />
      </ScaleFade>
      <Lines chunks={drawing.roads.arterial} stroke="var(--line-arterial)" strokeWidth={0.9} />
      <ScaleFade from={DETAIL.streetWidths}>
        <StreetWidths roads={drawing.roads} />
      </ScaleFade>
      <Lines chunks={drawing.roads.expressway} stroke="var(--line-casing)" strokeWidth={3} />
      <Lines chunks={drawing.roads.expressway} stroke="var(--paper)" strokeWidth={1.6} />
      {visible.transit ? (
        <>
          <Lines
            chunks={drawing.rail}
            stroke="var(--line-casing)"
            strokeWidth={0.9}
            strokeDasharray="6 3"
          />
          {drawing.transit.map(({ line, chunks }) => (
            <g key={line}>
              <Lines chunks={chunks} stroke="var(--paper)" strokeWidth={4} strokeOpacity={0.7} />
              <Lines chunks={chunks} stroke="var(--line-transit)" strokeWidth={2} />
            </g>
          ))}
          <ScaleFade from={DETAIL.stations}>
            <Stations stations={layers.stations} />
          </ScaleFade>
        </>
      ) : null}
    </g>
  );
});

/** Close up, streets get two kerbs. Widths are map units, close to the real ones. */
const STREETS = [
  { road: "collector", width: 0.48 },
  { road: "minor", width: 0.66 },
  { road: "arterial", width: 0.94 },
] as const;
/** Both kerbs of a street together, in pixels. */
const KERBS = 1.3;

/** All kerbs go first, so that crossings stay open. */
const StreetWidths = memo(function StreetWidths({ roads }: { roads: Drawing["roads"] }) {
  const kerbs = useRef<SVGGElement>(null);
  useCameraFrame(({ scale }) => {
    if (presence(scale, DETAIL.streetWidths) === 0) return;
    kerbs.current!.style.setProperty("--kerbs", `${(KERBS / scale).toFixed(3)}px`);
  });
  return (
    <>
      <g ref={kerbs}>
        {STREETS.map(({ road, width }) => (
          <Lines
            key={road}
            chunks={roads[road]}
            growing
            stroke="var(--line-kerb)"
            style={{ strokeWidth: `calc(${width}px + var(--kerbs))` }}
          />
        ))}
      </g>
      {STREETS.map(({ road, width }) => (
        <Lines key={road} chunks={roads[road]} growing stroke="var(--street)" strokeWidth={width} />
      ))}
    </>
  );
});

/** Stops on the transit lines: dots with a round line cap, so that they keep their size. */
const Stations = memo(function Stations({ stations }: { stations: Station[] }) {
  const d = stations
    .map(({ lng, lat }) => TORONTO_PROJECTION.toMap([lng, lat]))
    .map(([u, v]) => `M${u.toFixed(2)} ${v.toFixed(2)}h0.01`)
    .join("");
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke="var(--line-transit)" strokeWidth={7} vectorEffect="non-scaling-stroke" />
      <path d={d} stroke="var(--paper)" strokeWidth={3.6} vectorEffect="non-scaling-stroke" />
    </g>
  );
});

/** Ruled squares, named along the edges of the map. */
export const Grid = memo(function Grid({ sheet }: { sheet: Sheet }) {
  const [minU, minV] = sheet.bounds;
  const lines = [
    ...Array.from(
      { length: sheet.columns + 1 },
      (_, i) => `M${minU + i * sheet.cell} ${-FAR}V${FAR}`,
    ),
    ...Array.from({ length: sheet.rows + 1 }, (_, i) => `M${-FAR} ${minV + i * sheet.cell}H${FAR}`),
  ];
  return (
    <path
      d={lines.join("")}
      stroke="var(--line-grid)"
      strokeWidth={0.6}
      vectorEffect="non-scaling-stroke"
      pointerEvents="none"
    />
  );
});
