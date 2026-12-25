import { Delaunay } from "d3-delaunay";
import type { AreaGeometry, GeometryIndex, LngLat, MapPoint, Neighborhood } from "../types";
import { METERS_PER_UNIT, TORONTO_PROJECTION, distanceMeters, type Projection } from "./projection";

/** Even-odd test for a point against one polygon with holes. Works in any flat coordinate space. */
export function pointInPolygon(point: readonly [number, number], polygon: LngLat[][]): boolean {
  let inside = false;
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > point[1] !== yj > point[1]) {
        const x = ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi;
        if (point[0] < x) inside = !inside;
      }
    }
  }
  return inside;
}

export function pointInArea(point: LngLat, geometry: AreaGeometry): boolean {
  return geometry.boundary.some((polygon) => pointInPolygon(point, polygon));
}

/** Evenly spread points in a disc, always the same for the same input. */
function sunflower(center: MapPoint, radius: number, count: number): MapPoint[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const r = radius * Math.sqrt((i + 0.5) / count);
    return [center[0] + r * Math.cos(i * golden), center[1] + r * Math.sin(i * golden)];
  });
}

const DERIVED_POINT_COUNT = 48;
const DISC_SIDES = 28;

/**
 * Geometry for areas that arrive with only a centroid and a size. Each becomes a disc of the
 * right area, trimmed where it would run into a neighbor.
 */
function deriveGeometry(
  areas: Neighborhood[],
  projection: Projection,
): Record<string, AreaGeometry> {
  const centers = areas.map((area) => projection.toMap(area.centroid));
  const radii = areas.map((area) =>
    Math.max(8, (Math.sqrt(Math.max(area.areaSqKm, 0.05) / Math.PI) * 1000) / METERS_PER_UNIT),
  );
  const reach = Math.max(...radii) * 2;
  const us = centers.map((c) => c[0]);
  const vs = centers.map((c) => c[1]);
  const bounds: [number, number, number, number] = [
    Math.min(...us) - reach,
    Math.min(...vs) - reach,
    Math.max(...us) + reach,
    Math.max(...vs) + reach,
  ];
  const voronoi = centers.length > 1 ? Delaunay.from(centers).voronoi(bounds) : null;

  return Object.fromEntries(
    areas.map((area, i) => {
      const [cu, cv] = centers[i];
      const disc: MapPoint[] = Array.from({ length: DISC_SIDES }, (_, k) => {
        const angle = (k / DISC_SIDES) * Math.PI * 2;
        return [cu + radii[i] * 1.12 * Math.cos(angle), cv + radii[i] * 1.12 * Math.sin(angle)];
      });
      const cell = voronoi?.cellPolygon(i) as MapPoint[] | null | undefined;
      const outline = cell ? clipConvex(disc, cell) : disc;
      const ring = outline.map((point) => projection.toLngLat(point));
      if (ring.length > 0) ring.push(ring[0]);
      const boundary: LngLat[][][] = [[ring]];
      const residents = sunflower([cu, cv], radii[i], DERIVED_POINT_COUNT * 2)
        .filter((point) => pointInPolygon(projection.toLngLat(point), [ring]))
        .slice(0, DERIVED_POINT_COUNT);
      const geometry: AreaGeometry = {
        id: area.id,
        boundary,
        label: [cu, cv, radii[i] * 0.8],
        residents: residents.length > 0 ? residents : [[cu, cv]],
        origin: "derived",
      };
      return [area.id, geometry];
    }),
  );
}

/** Sutherland–Hodgman clip of a polygon by a convex window. */
function clipConvex(subject: MapPoint[], window: MapPoint[]): MapPoint[] {
  const ring = window.slice();
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first && last && first[0] === last[0] && first[1] === last[1]) ring.pop();
  const area = ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + (x * ny - nx * y);
  }, 0);
  const orientation = area >= 0 ? 1 : -1;

  let output = subject;
  for (let i = 0; i < ring.length && output.length > 0; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const side = ([x, y]: MapPoint) => orientation * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const current = input[j];
      const previous = input[(j + input.length - 1) % input.length];
      const c = side(current);
      const p = side(previous);
      if (c >= 0 !== p >= 0) {
        const t = p / (p - c);
        output.push([
          previous[0] + (current[0] - previous[0]) * t,
          previous[1] + (current[1] - previous[1]) * t,
        ]);
      }
      if (c >= 0) output.push(current);
    }
  }
  return output;
}

/**
 * True when a neighborhood is the one the built-in shape was drawn for, and not one in another
 * city that happens to share its id. An L-shaped neighborhood has its centroid outside its own
 * border, so being close to the middle of the shape counts too.
 */
function isSamePlace(area: Neighborhood, shape: AreaGeometry): boolean {
  if (pointInArea(area.centroid, shape)) return true;
  const middle = TORONTO_PROJECTION.toLngLat([shape.label[0], shape.label[1]]);
  const radiusM = Math.sqrt(Math.max(area.areaSqKm, 0.05) / Math.PI) * 1000;
  return distanceMeters(area.centroid, middle) < radiusM;
}

/**
 * Geometry for every neighborhood in a dataset. Built-in shapes are reused for the places they
 * were drawn for. Anything else gets a derived shape.
 */
export function resolveGeometry(
  neighborhoods: Neighborhood[],
  builtIn: GeometryIndex,
  projection: Projection,
): GeometryIndex {
  const resolved: GeometryIndex = {};
  const missing: Neighborhood[] = [];
  for (const area of neighborhoods) {
    const known = builtIn[area.id];
    if (known && isSamePlace(area, known)) resolved[area.id] = known;
    else missing.push(area);
  }
  if (missing.length > 0) Object.assign(resolved, deriveGeometry(missing, projection));
  return resolved;
}

/** SVG path for an area boundary, in map units. */
export function boundaryPath(geometry: AreaGeometry, projection: Projection): string {
  return geometry.boundary
    .flatMap((polygon) =>
      polygon.map(
        (ring) =>
          `M${ring
            .map((point) => projection.toMap(point))
            .map(([u, v]) => `${u.toFixed(1)} ${v.toFixed(1)}`)
            .join("L")}Z`,
      ),
    )
    .join("");
}
