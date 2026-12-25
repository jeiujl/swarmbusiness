"use client";

import { memo, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { MapPoint } from "@/lib/types";
import {
  AREA_TYPE,
  areaLabelOptions,
  insideCircle,
  planLabels,
  pointLabelOptions,
  type AreaLabelBox,
  type LabelBox,
  type PointLabelBox,
} from "./labels";
import { useCameraFrame, useMapController } from "./map-context";
import { placedVacancies } from "./placed-vacancies";
import { shapesOf } from "./shapes";
import type { StorefrontFocusData } from "./storefront-focus";
import type { BasemapLayers } from "./use-basemap";
import { WATER_NAMES, waterBox } from "./water-names";

/** A name on the sheet: the places it can go, best first, and how to draw it there. */
interface Candidate<T extends LabelBox = LabelBox> {
  key: string;
  options: T[];
  draw: (box: T) => ReactNode;
  areaId?: string;
}

/** Hides the box type, so that names of different kinds can share one list. */
const candidate = <T extends LabelBox>(item: Candidate<T>) => item as unknown as Candidate;

const SMALL_TEXT = 11;
const STATION_FROM = 3.2;
const NAMED_RIVALS = 5;
/** Distances are written on the rings once the outer one has this radius, in pixels. */
const RING_FROM = 90;
/** Where on a ring its distance can stand, best first, in degrees. */
const RING_SPOTS = { half: [90, -90, 45, 135], limit: [-90, -60, -120, 135, 160, 45, 90] };
/** Half a storefront mark, in pixels. */
const MARK_REACH = 5;

const areaCandidates = new WeakMap<CityModel, Candidate[]>();

/** Fitting names into outlines is the slow part, so it is done once per dataset. */
function areaNames(model: CityModel): Candidate[] {
  let names = areaCandidates.get(model);
  if (!names) {
    const { byId } = shapesOf(model);
    names = model.dataset.neighborhoods
      .slice()
      .sort((a, b) => model.geometry[b.id].label[2] - model.geometry[a.id].label[2])
      .map(({ id, name }) =>
        candidate<AreaLabelBox>({
          key: `area ${id}`,
          areaId: id,
          options: areaLabelOptions(name, model.geometry[id].label, byId.get(id)!.rings),
          draw: ({ lines }) => (
            <text
              fontSize={AREA_TYPE.size}
              fontWeight={560}
              className="map-halo fill-ink font-serif"
            >
              {lines.map((line, i) => (
                <tspan
                  key={line}
                  x={0}
                  y={(i - (lines.length - 1) / 2) * AREA_TYPE.leading + AREA_TYPE.size * 0.34}
                >
                  {line}
                </tspan>
              ))}
            </text>
          ),
        }),
      );
    areaCandidates.set(model, names);
  }
  return names;
}

const WATER = WATER_NAMES.map((name) =>
  candidate({
    key: `water ${name.text}`,
    options: [waterBox(name)],
    draw: () => (
      <text
        fontSize={name.size}
        letterSpacing={name.spacing}
        transform={`rotate(${name.angle})`}
        y={name.size * 0.33}
        className="fill-river font-water"
        fontWeight={430}
      >
        {name.text}
      </text>
    ),
  }),
);

function pointName(
  key: string,
  text: string,
  at: MapPoint,
  { clear, from, weight = 500 }: { clear: number; from: number; weight?: number },
) {
  return candidate<PointLabelBox>({
    key,
    options: pointLabelOptions(text, at, { size: SMALL_TEXT, clear, from }),
    draw: ({ x, y, align }) => (
      <text
        x={x}
        y={y}
        textAnchor={align}
        fontSize={SMALL_TEXT}
        fontWeight={weight}
        className="map-halo fill-ink"
      >
        {text}
      </text>
    ),
  });
}

function stationNames(model: CityModel, layers: BasemapLayers): Candidate[] {
  return layers.stations
    .slice()
    .sort((a, b) => b.riders - a.riders)
    .map(({ name, lng, lat }) =>
      pointName(`station ${name}`, name, model.projection.toMap([lng, lat]), {
        clear: 8,
        from: STATION_FROM,
      }),
    );
}

/** Keeps names off a mark. */
function occupied(key: string, [u, v]: MapPoint, size: number): Candidate {
  return candidate({
    key,
    options: [{ u, v, dx: 0, dy: 0, width: size, height: size, from: 0.12 }],
    draw: () => null,
  });
}

/** The storefront in focus comes first: its address, its distances, its closest competitors. */
function focusNames({ vacancy, at, half, limit, rivals }: StorefrontFocusData): Candidate[] {
  const rings = [
    { ...half, spots: RING_SPOTS.half },
    { ...limit, spots: RING_SPOTS.limit },
  ];
  const distances = rings.map(({ meters, radius, spots }) => {
    const text = format.distance(meters);
    const width = text.length * SMALL_TEXT * 0.6 + 6;
    return candidate({
      key: `ring ${radius}`,
      options: spots.map((degrees): LabelBox => {
        const angle = (degrees * Math.PI) / 180;
        return {
          u: at[0] + radius * Math.cos(angle),
          v: at[1] + radius * Math.sin(angle),
          dx: 0,
          dy: 0,
          width,
          height: 14,
          from: RING_FROM / limit.radius,
        };
      }),
      draw: () => (
        <>
          <rect x={-width / 2} y={-7} width={width} height={14} fill="var(--paper)" />
          <text y={SMALL_TEXT * 0.34} fontSize={SMALL_TEXT} className="figure fill-ink">
            {text}
          </text>
        </>
      ),
    });
  });
  const direct = rivals.filter((rival) => rival.direct);
  return [
    occupied("storefront", at, 24),
    pointName("address", vacancy.address, at, { clear: 17, from: 0.12, weight: 650 }),
    ...distances,
    ...direct.map(({ business, at: place }) => occupied(`mark ${business.id}`, place, 6)),
    ...direct.slice(0, NAMED_RIVALS).map(({ business, at: place }) => {
      const name = pointName(`rival ${business.id}`, business.name, place, { clear: 8, from: 0.6 });
      return {
        ...name,
        options: name.options.map((box) => insideCircle(box, at, limit.radius)),
      };
    }),
  ];
}

function reveal(labels: SVGGElement, scale: number) {
  for (const { dataset } of labels.children as HTMLCollectionOf<SVGGElement>) {
    const shown = scale >= Number(dataset.from) ? "true" : "false";
    if (dataset.shown !== shown) dataset.shown = shown;
  }
}

/** Names on the sheet. They fade in one by one as the map gets close enough to carry them. */
export const LabelLayer = memo(function LabelLayer({
  model,
  layers,
  transit,
  focus,
}: {
  model: CityModel;
  layers: BasemapLayers | null;
  transit: boolean;
  focus: StorefrontFocusData | null;
}) {
  const group = useRef<SVGGElement>(null);
  const selectedId = useUiStore((state) => state.neighborhoodId);
  const labels = useMemo(() => {
    const all = [
      ...(focus ? focusNames(focus) : []),
      ...(layers ? WATER : []),
      ...areaNames(model),
      ...(layers && transit ? stationNames(model, layers) : []),
    ];
    const marks = placedVacancies(model).list.map(({ at }) => at);
    const plan = planLabels(
      all.map((item) => item.options),
      { points: marks, reach: MARK_REACH },
    );
    return all.flatMap((item, i) => {
      const planned = plan[i];
      return planned ? [{ ...item, ...planned }] : [];
    });
  }, [model, layers, transit, focus]);
  const controller = useMapController();
  useCameraFrame(({ scale }) => reveal(group.current!, scale));
  useLayoutEffect(() => reveal(group.current!, controller.camera().scale), [labels, controller]);
  return (
    <g ref={group} pointerEvents="none" textAnchor="middle">
      {labels.map(({ key, areaId, from, box, draw }) => (
        <g
          key={key}
          className="map-label"
          data-from={from}
          data-selected={areaId && areaId === selectedId ? "true" : undefined}
          data-quiet={focus && areaId && areaId !== selectedId ? "true" : undefined}
          style={{
            transform: `translate(${box.u.toFixed(2)}px, ${box.v.toFixed(2)}px) scale(calc(var(--unit) * var(--type)))`,
          }}
        >
          {draw(box)}
        </g>
      ))}
    </g>
  );
});
