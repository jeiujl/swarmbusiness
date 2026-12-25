import type { ReactNode } from "react";
import { CATEGORY_MARKS } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { METERS_PER_UNIT } from "@/lib/geo";
import type { MapPoint, UseSimulation, Vacancy } from "@/lib/types";
import { boundsOf, drawingOf, intersects, parsePath, type Bounds, type Chunk } from "./drawing";
import { placeLabels, pointLabelOptions, quietest, type PointLabelBox, type Rect } from "./labels";
import { NorthArrow } from "./north-arrow";
import { scaleBar } from "./scale-bar";
import { shapesOf } from "./shapes";
import { isToronto } from "./sheet";
import { textWidth } from "./text-width";
import type { BasemapLayers } from "./use-basemap";

export interface MiniMapProps {
  model: CityModel;
  vacancy: Vacancy;
  /** Toronto's streets and transit. Left out for a storefront in any other city. */
  layers?: BasemapLayers | null;
  /** Adds the catchment ring and the competitors for this business type. */
  result?: UseSimulation;
  /** Distance from the storefront to the nearest edge of the picture. */
  radiusM?: number;
  width?: number;
  height?: number;
  className?: string;
}

const NAMED_COMPETITORS = 4;
/** Room the north arrow and the scale bar take in a corner, in pixels. */
const ARROW_ROOM = { width: 34, height: 42 };
const SCALE_ROOM = { beside: 24, height: 34 };
const TEXT = 11;
const FIGURES = "var(--font-plex-mono), monospace";

interface LabelLook {
  size: number;
  /** Radius of the mark the text has to clear. */
  clear: number;
  weight: number;
  color: string;
  font?: string;
}

const PLAIN: LabelLook = { size: TEXT, clear: 8, weight: 500, color: "var(--ink)" };
const ADDRESS: LabelLook = { size: 12, clear: 11, weight: 600, color: "var(--ink)" };
const PLACE: LabelLook = {
  size: 12,
  clear: 0,
  weight: 520,
  color: "var(--ink-3)",
  font: "var(--font-fraunces), serif",
};
const DISTANCE: LabelLook = {
  size: TEXT,
  clear: 0,
  weight: 500,
  color: "var(--ink)",
  font: FIGURES,
};

interface MiniLabel extends PointLabelBox {
  text: string;
  look: LabelLook;
}

interface Ring {
  meters: number;
  dash: string;
  opacity: number;
}

function centeredLabel(text: string, [u, v]: MapPoint, look: LabelLook, width: number): MiniLabel {
  const height = look.size * 1.2;
  return {
    text,
    look,
    u,
    v,
    width,
    height,
    dx: 0,
    dy: 0,
    from: 0,
    x: 0,
    y: look.size * 0.36,
    align: "middle",
  };
}

const placeName = (name: string, [u, v]: readonly [number, number, number]) => [
  centeredLabel(name, [u, v], PLACE, textWidth(name, PLACE.size, "serif")),
];

/** The distance can stand at the top of its ring, or further round when that spot is taken. */
function ringLabels({ meters }: Ring, [u, v]: MapPoint): MiniLabel[] {
  const text = format.distance(meters);
  const radius = meters / METERS_PER_UNIT;
  return [-90, 90, -50, -130, 50, 130, -20, 200].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const at: MapPoint = [u + radius * Math.cos(angle), v + radius * Math.sin(angle)];
    return centeredLabel(text, at, DISTANCE, text.length * DISTANCE.size * 0.6);
  });
}

/** Small boxes along the transit lines, so station names do not sit on the track. */
function trackRects(
  layers: BasemapLayers | null | undefined,
  crop: Bounds,
  toPixels: (point: MapPoint) => MapPoint,
): Rect[] {
  if (!layers) return [];
  return Object.values(layers.basemap.transit)
    .flatMap((d) => parsePath(d))
    .flatMap(({ points }) =>
      points.slice(1).flatMap((end, i): Rect[] => {
        const start = points[i];
        if (!intersects(boundsOf([start, end]), crop)) return [];
        const [x0, y0] = toPixels(start);
        const [x1, y1] = toPixels(end);
        const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
        return Array.from({ length: steps + 1 }, (_, k) => {
          const x = x0 + ((x1 - x0) * k) / Math.max(1, steps);
          const y = y0 + ((y1 - y0) * k) / Math.max(1, steps);
          return { left: x - 2, right: x + 2, top: y - 2, bottom: y + 2 };
        });
      }),
    );
}

/**
 * Still picture of one storefront and the streets around it, for reports. Renders from props alone,
 * with no effects, so it also works in print and in exported files.
 */
export function MiniMap({
  model,
  vacancy,
  layers: basemap,
  result,
  radiusM = 900,
  width = 320,
  height = 240,
  className,
}: MiniMapProps) {
  const layers = isToronto(model) ? basemap : null;
  const center = model.projection.toMap([vacancy.lng, vacancy.lat]);
  const scale = (Math.min(width, height) / 2 / radiusM) * METERS_PER_UNIT;
  const toPixels = ([u, v]: MapPoint): MapPoint => [
    width / 2 + (u - center[0]) * scale,
    height / 2 + (v - center[1]) * scale,
  ];
  const crop: Bounds = [
    center[0] - width / 2 / scale,
    center[1] - height / 2 / scale,
    center[0] + width / 2 / scale,
    center[1] + height / 2 / scale,
  ];
  const isInside = ([u, v]: MapPoint) =>
    u >= crop[0] && u <= crop[2] && v >= crop[1] && v <= crop[3];

  const stations = (layers?.stations ?? [])
    .map((station) => ({ ...station, at: model.projection.toMap([station.lng, station.lat]) }))
    .filter((station) => isInside(station.at));
  const rings: Ring[] = result
    ? [
        { meters: result.catchment.halfDistanceM, dash: "4 3", opacity: 1 },
        { meters: result.catchment.maxDistanceM, dash: "2 4", opacity: 0.55 },
      ]
    : [];
  const competitors = (result?.competitors ?? []).flatMap((rival) => {
    const business = model.businessById.get(rival.businessId);
    const at = business && model.projection.toMap([business.lng, business.lat]);
    return at && isInside(at) ? [{ ...rival, at }] : [];
  });

  const bar = scaleBar(scale, Math.min(96, width * 0.3));
  const around = (at: MapPoint, reach: number): Rect => {
    const [x, y] = toPixels(at);
    return { left: x - reach, right: x + reach, top: y - reach, bottom: y + reach };
  };
  const marks = [...stations, ...competitors].map(({ at }) => around(at, 5));
  const tracks = trackRects(layers, crop, toPixels);
  const drawn = [...marks, ...tracks];
  const corners = (room: { width: number; height: number }) => {
    const [left, right] = [0, width - room.width].map((x) => ({ left: x, right: x + room.width }));
    const [top, bottom] = [0, height - room.height].map((y) => ({
      top: y,
      bottom: y + room.height,
    }));
    return { left, right, top, bottom };
  };
  const forArrow = corners(ARROW_ROOM);
  const arrow = quietest(
    [
      { ...forArrow.right, ...forArrow.top },
      { ...forArrow.left, ...forArrow.top },
    ],
    drawn,
  );
  const forScale = corners({ width: bar.width + SCALE_ROOM.beside, height: SCALE_ROOM.height });
  const scaleMark = quietest(
    [
      { ...forScale.left, ...forScale.bottom },
      { ...forScale.right, ...forScale.bottom },
      { ...(arrow.left > 0 ? forScale.left : forScale.right), ...forScale.top },
    ],
    drawn,
  );
  const taken: Rect[] = [arrow, scaleMark, around(center, 9), ...marks];
  const beside = (text: string, at: MapPoint, look: LabelLook = PLAIN) => ({
    options: pointLabelOptions(text, at, { size: look.size, clear: look.clear, from: 0 }).map(
      (box): MiniLabel => ({ ...box, text, look }),
    ),
  });
  const labels = placeLabels(
    [
      beside(vacancy.address, center, ADDRESS),
      ...rings.map((ring) => ({ options: ringLabels(ring, center) })),
      ...stations.map(({ name, at }) => ({ ...beside(name, at), avoid: tracks })),
      ...competitors.slice(0, NAMED_COMPETITORS).map(({ name, at }) => beside(name, at)),
      ...shapesOf(model)
        .areas.filter((area) => intersects(area.bounds, crop))
        .map(({ id, name }) => ({ options: placeName(name, model.geometry[id].label) })),
    ],
    toPixels,
    { width, height, taken },
  ).filter((box) => box !== null);

  return (
    <svg
      role="img"
      aria-label={`Map of the streets around ${vacancy.address}`}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      <rect width={width} height={height} fill="var(--paper)" />
      <g
        transform={`translate(${width / 2 - center[0] * scale} ${height / 2 - center[1] * scale}) scale(${scale})`}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <Streets model={model} layers={layers} crop={crop} pixel={1 / scale} />
      </g>

      {rings.map(({ meters, dash, opacity }) => (
        <circle
          key={dash}
          cx={width / 2}
          cy={height / 2}
          r={(meters / METERS_PER_UNIT) * scale}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={1.1}
          strokeDasharray={dash}
          strokeOpacity={opacity}
        />
      ))}

      {stations.map(({ name, at }) => {
        const [x, y] = toPixels(at);
        return (
          <circle
            key={name}
            cx={x}
            cy={y}
            r={3.6}
            fill="var(--paper-raised)"
            stroke="var(--line-transit)"
            strokeWidth={1.6}
          />
        );
      })}
      {competitors.map(({ businessId, category, at }) => {
        const [x, y] = toPixels(at);
        return (
          <path
            key={businessId}
            d={CATEGORY_MARKS[category]}
            transform={`translate(${x} ${y})`}
            fill="var(--ink)"
            stroke="var(--land)"
            strokeWidth={1.5}
            paintOrder="stroke"
          />
        );
      })}

      <path
        d="M-6 -6H6V6H-6Z"
        transform={`translate(${width / 2} ${height / 2})`}
        fill="var(--signal)"
        stroke="var(--paper-raised)"
        strokeWidth={5}
        paintOrder="stroke"
      />
      <path
        d="M-6 -6H6V6H-6Z"
        transform={`translate(${width / 2} ${height / 2})`}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={1.2}
      />

      {labels.map((box) => {
        const [x, y] = toPixels([box.u, box.v]);
        return (
          <g key={`${box.text} ${box.u} ${box.v}`} transform={`translate(${x} ${y})`}>
            <rect
              x={box.dx - box.width / 2 - 1.5}
              y={box.dy - box.height / 2 + 0.5}
              width={box.width + 3}
              height={box.height - 1}
              fill="var(--land)"
              fillOpacity={0.88}
            />
            <text
              x={box.x}
              y={box.y}
              textAnchor={box.align}
              fontSize={box.look.size}
              fontWeight={box.look.weight}
              fill={box.look.color}
              style={{ fontFamily: box.look.font }}
            >
              {box.text}
            </text>
          </g>
        );
      })}

      <g transform={`translate(${arrow.left + 16} ${arrow.top + 22})`} color="var(--ink)">
        <NorthArrow rotationDeg={model.projection.rotationDeg} />
      </g>
      <ScaleMark
        x={scaleMark.left + SCALE_ROOM.beside / 2}
        y={scaleMark.bottom - SCALE_ROOM.beside / 2}
        meters={bar.meters}
        length={bar.width}
      />
      <rect
        x={0.5}
        y={0.5}
        width={width - 1}
        height={height - 1}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={1}
      />
    </svg>
  );
}

function Lines({
  chunks,
  crop,
  ...stroke
}: {
  chunks: Chunk[];
  crop: Bounds;
  stroke: string;
  strokeWidth: number;
  strokeOpacity?: number;
  strokeDasharray?: string;
}) {
  const d = chunks
    .filter((chunk) => intersects(chunk.bounds, crop))
    .map((chunk) => chunk.d)
    .join("");
  return d ? <path d={d} {...stroke} /> : null;
}

function Streets({
  model,
  layers,
  crop,
  pixel,
}: {
  model: CityModel;
  layers?: BasemapLayers | null;
  crop: Bounds;
  pixel: number;
}): ReactNode {
  const areas = shapesOf(model).areas.filter((area) => intersects(area.bounds, crop));
  const borders = (
    <g stroke="var(--ink)" strokeWidth={0.8 * pixel} strokeOpacity={0.5}>
      {areas.map((area) => (
        <path key={area.id} d={area.d} strokeDasharray={`${3 * pixel} ${2.4 * pixel}`} />
      ))}
    </g>
  );
  if (!layers) {
    return (
      <>
        <g fill="var(--land)">
          {areas.map((area) => (
            <path key={area.id} d={area.d} />
          ))}
        </g>
        {borders}
      </>
    );
  }
  const { basemap } = layers;
  const drawing = drawingOf(basemap);
  const meetsShore = drawing.shoreline.some((chunk) => intersects(chunk.bounds, crop));
  return (
    <>
      <path d={basemap.city} fill="var(--land)" />
      {borders}
      {meetsShore ? (
        <>
          <path d={basemap.lake} fill="var(--lake)" fillRule="evenodd" />
          <Lines
            chunks={drawing.shoreline}
            crop={crop}
            stroke="var(--ink)"
            strokeWidth={1.1 * pixel}
          />
        </>
      ) : null}
      <Lines
        chunks={drawing.contours.minor}
        crop={crop}
        stroke="var(--line-contour)"
        strokeWidth={0.5 * pixel}
      />
      <Lines chunks={drawing.rivers} crop={crop} stroke="var(--river)" strokeWidth={1.2 * pixel} />
      <Lines
        chunks={drawing.roads.collector}
        crop={crop}
        stroke="var(--line-road)"
        strokeWidth={0.7 * pixel}
      />
      <Lines
        chunks={drawing.roads.minor}
        crop={crop}
        stroke="var(--line-arterial)"
        strokeWidth={0.9 * pixel}
      />
      <Lines
        chunks={drawing.roads.arterial}
        crop={crop}
        stroke="var(--line-casing)"
        strokeWidth={1.6 * pixel}
      />
      <Lines
        chunks={drawing.roads.expressway}
        crop={crop}
        stroke="var(--line-casing)"
        strokeWidth={4.4 * pixel}
      />
      <Lines
        chunks={drawing.roads.expressway}
        crop={crop}
        stroke="var(--land)"
        strokeWidth={2.6 * pixel}
      />
      <Lines
        chunks={drawing.rail}
        crop={crop}
        stroke="var(--line-casing)"
        strokeWidth={1 * pixel}
        strokeDasharray={`${5 * pixel} ${3 * pixel}`}
      />
      {drawing.transit.map(({ line, chunks }) => (
        <Lines
          key={line}
          chunks={chunks}
          crop={crop}
          stroke="var(--line-transit)"
          strokeWidth={2.4 * pixel}
        />
      ))}
    </>
  );
}

function ScaleMark({
  x,
  y,
  meters,
  length,
}: {
  x: number;
  y: number;
  meters: number;
  length: number;
}) {
  return (
    <g>
      <path
        d={`M${x} ${y - 4}V${y}H${x + length}V${y - 4}`}
        fill="none"
        stroke="var(--land)"
        strokeWidth={4}
      />
      <path
        d={`M${x} ${y - 4}V${y}H${x + length}V${y - 4}`}
        fill="none"
        stroke="var(--ink)"
        strokeWidth={1.2}
      />
      <text
        x={x + length / 2}
        y={y - 6}
        textAnchor="middle"
        fontSize={TEXT}
        fill="var(--ink)"
        stroke="var(--land)"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        style={{ fontFamily: FIGURES }}
      >
        {format.mapDistance(meters)}
      </text>
    </g>
  );
}
