import type { LngLat, MapPoint } from "../types";

/**
 * The map sheet is a flat plane centred on a city. For Toronto it is turned 16.7° so that
 * Yonge Street runs straight up the page, the way the city itself draws its plans.
 *
 * One map unit is 25 metres. The v axis points down, like SVG.
 */

export const METERS_PER_UNIT = 25;
const METERS_PER_DEGREE_LAT = 111_132;
const METERS_PER_DEGREE_LNG_AT_EQUATOR = 111_320;

export interface Projection {
  origin: LngLat;
  /** Clockwise turn from north, in degrees. */
  rotationDeg: number;
  toMap(point: LngLat): MapPoint;
  toLngLat(point: MapPoint): LngLat;
}

export function createProjection(origin: LngLat, rotationDeg: number): Projection {
  const theta = (-rotationDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const kx = METERS_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((origin[1] * Math.PI) / 180);
  const ky = METERS_PER_DEGREE_LAT;

  return {
    origin,
    rotationDeg,
    toMap([lng, lat]) {
      const x = (lng - origin[0]) * kx;
      const y = (lat - origin[1]) * ky;
      return [(x * cos - y * sin) / METERS_PER_UNIT, -(x * sin + y * cos) / METERS_PER_UNIT];
    },
    toLngLat([u, v]) {
      const X = u * METERS_PER_UNIT;
      const Y = -v * METERS_PER_UNIT;
      return [origin[0] + (X * cos + Y * sin) / kx, origin[1] + (-X * sin + Y * cos) / ky];
    },
  };
}

export const TORONTO_ORIGIN: LngLat = [-79.38, 43.71];
export const TORONTO_ROTATION = 16.7;
export const TORONTO_PROJECTION = createProjection(TORONTO_ORIGIN, TORONTO_ROTATION);

/** Straight-line distance in metres. Accurate to a few metres at city scale. */
export function distanceMeters(a: LngLat, b: LngLat): number {
  const kx = METERS_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  const dx = (a[0] - b[0]) * kx;
  const dy = (a[1] - b[1]) * METERS_PER_DEGREE_LAT;
  return Math.hypot(dx, dy);
}

/** True when a dataset sits on the Toronto sheet, so the drawn basemap applies. */
export function isOnTorontoSheet(centroids: LngLat[]): boolean {
  if (centroids.length === 0) return true;
  const near = centroids.filter((point) => distanceMeters(point, TORONTO_ORIGIN) < 40_000).length;
  return near / centroids.length >= 0.5;
}

/** Toronto datasets share one sheet. Any other city gets its own, north up. */
export function projectionFor(centroids: LngLat[]): Projection {
  if (isOnTorontoSheet(centroids)) return TORONTO_PROJECTION;
  const lng = centroids.reduce((sum, point) => sum + point[0], 0) / centroids.length;
  const lat = centroids.reduce((sum, point) => sum + point[1], 0) / centroids.length;
  return createProjection([lng, lat], 0);
}
