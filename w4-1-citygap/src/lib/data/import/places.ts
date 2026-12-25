import { pointInArea, resolveGeometry } from "../../geo/geometry";
import { distanceMeters, projectionFor } from "../../geo/projection";
import type { AreaGeometry, GeometryIndex, LngLat, Neighborhood } from "../../types";
import { plainKey } from "../text";
import type { Issue } from "./problems";

/** Canada and the United States, Hawaii and Alaska included. */
const REGION = { south: 18.9, north: 83.2, west: -168, east: -52.5 };

const isInRegion = (lat: number, lng: number) =>
  lat >= REGION.south && lat <= REGION.north && lng >= REGION.west && lng <= REGION.east;

/**
 * The position a row means. Swapped columns and a lost minus sign are put right, because each
 * leaves only one reading that lies in Canada or the United States.
 */
export function readPosition(lat: number, lng: number): { point?: LngLat; issue?: Issue } {
  if (isInRegion(lat, lng)) return { point: [lng, lat] };
  if (lat === 0 && lng === 0) {
    return {
      issue: {
        severity: "error",
        message: "The position is 0, 0, which is how many programs write a missing one.",
        fix: "Look up the latitude and longitude of the address.",
      },
    };
  }
  if (isInRegion(lat, -lng)) {
    return {
      point: [-lng, lat],
      issue: { severity: "warning", message: "The longitude had lost its minus sign, so it was put back." },
    };
  }
  if (isInRegion(lng, lat)) {
    return {
      point: [lat, lng],
      issue: { severity: "warning", message: "Latitude and longitude were swapped, so they were put back." },
    };
  }
  if (isInRegion(lng, -lat)) {
    return {
      point: [-lat, lng],
      issue: {
        severity: "warning",
        message: "Latitude and longitude were swapped and a minus sign was missing. Both were put right.",
      },
    };
  }
  return {
    issue: {
      severity: "error",
      message: "This position is not in Canada or the United States.",
      fix: "Write latitude and longitude in decimal degrees, such as 43.6656 and -79.4679.",
    },
  };
}

/** A shop just outside a drawn border, on the far side of a street, still belongs to the neighborhood. */
const BORDER_REACH_M = 200;
/** The circles that stand in for a boundary leave gaps between them. */
const CIRCLE_REACH_M = 750;
/** Neighborhoods this close under one id are the same place in two datasets. */
const SAME_PLACE_M = 2_500;

export function isSamePlace(a: Neighborhood, b: Neighborhood): boolean {
  return distanceMeters(a.centroid, b.centroid) < SAME_PLACE_M;
}

type Box = [west: number, south: number, east: number, north: number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function boxOf({ boundary }: AreaGeometry): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const polygon of boundary) {
    for (const [lng, lat] of polygon[0]) {
      box[0] = Math.min(box[0], lng);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lng);
      box[3] = Math.max(box[3], lat);
    }
  }
  return box;
}

/** The point of a border that is closest to another point. Flat geometry is exact enough for a street. */
function closestOnBorder(point: LngLat, { boundary }: AreaGeometry): LngLat {
  const [lng, lat] = point;
  const squeeze = Math.cos((lat * Math.PI) / 180) ** 2;
  let closest = boundary[0][0][0];
  let least = Infinity;
  for (const [outline] of boundary) {
    for (let i = 1; i < outline.length; i++) {
      const [[aLng, aLat], [bLng, bLat]] = [outline[i - 1], outline[i]];
      const [dx, dy] = [bLng - aLng, bLat - aLat];
      const length = dx * dx * squeeze + dy * dy || 1;
      const along = ((lng - aLng) * dx * squeeze + (lat - aLat) * dy) / length;
      const t = Math.min(1, Math.max(0, along));
      const [x, y] = [aLng + t * dx, aLat + t * dy];
      const away = (lng - x) ** 2 * squeeze + (lat - y) ** 2;
      if (away < least) [least, closest] = [away, [x, y]];
    }
  }
  return closest;
}

/** Finds the neighborhood a name or a position belongs to. */
export class Gazetteer {
  /** Neighborhoods without a boundary of their own. */
  readonly undrawn: number;
  readonly #byName = new Map<string, Neighborhood>();
  readonly #areas: { area: Neighborhood; geometry: AreaGeometry; box: Box; reachM: number }[];

  constructor(neighborhoods: readonly Neighborhood[], builtIn: GeometryIndex) {
    const all = [...neighborhoods];
    const geometry = resolveGeometry(all, builtIn, projectionFor(all.map(({ centroid }) => centroid)));
    this.#areas = all.map((area) => ({
      area,
      geometry: geometry[area.id],
      box: boxOf(geometry[area.id]),
      reachM: geometry[area.id].origin === "derived" ? CIRCLE_REACH_M : BORDER_REACH_M,
    }));
    this.undrawn = this.#areas.filter((entry) => entry.geometry.origin === "derived").length;
    /* Ids last, so an id wins where one neighborhood is named like another's id. */
    for (const area of all) this.#byName.set(plainKey(area.name) || area.name, area);
    for (const area of all) this.#byName.set(plainKey(area.id) || area.id, area);
  }

  named(text: string): Neighborhood | undefined {
    return this.#byName.get(plainKey(text) || text);
  }

  at(point: LngLat): Neighborhood | undefined {
    const [lng, lat] = point;
    const around = this.#areas.find(
      ({ box, geometry }) =>
        lng >= box[0] && lng <= box[2] && lat >= box[1] && lat <= box[3] && pointInArea(point, geometry),
    );
    if (around) return around.area;
    let nearest: Neighborhood | undefined;
    let least = Infinity;
    for (const { area, geometry, box, reachM } of this.#areas) {
      const edge: LngLat = [clamp(lng, box[0], box[2]), clamp(lat, box[1], box[3])];
      if (distanceMeters(point, edge) > reachM) continue;
      const outside = distanceMeters(point, closestOnBorder(point, geometry));
      if (outside > reachM || outside >= least) continue;
      least = outside;
      nearest = area;
    }
    return nearest;
  }
}
