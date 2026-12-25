import type { Projection } from "@/lib/geo";
import type { CityModel } from "@/lib/engine";
import type { AreaGeometry, MapPoint } from "@/lib/types";
import { boundsOf, linePath, mergeBounds, type Bounds } from "./drawing";

/** Every ring of a boundary in map units. */
export function ringsOf(geometry: AreaGeometry, projection: Projection): MapPoint[][] {
  return geometry.boundary.flatMap((polygon) =>
    polygon.map((ring) => ring.map((point) => projection.toMap(point))),
  );
}

export interface AreaShape {
  id: string;
  name: string;
  rings: MapPoint[][];
  bounds: Bounds;
  d: string;
}

export interface CityShapes {
  areas: AreaShape[];
  byId: Map<string, AreaShape>;
  /** Around every neighborhood. */
  bounds: Bounds;
  /** Side of the city that faces the title block. */
  southEast: MapPoint[];
}

/** The points that have no other point both further east and further south. */
export function southEastEdge(points: readonly MapPoint[]): MapPoint[] {
  const edge: MapPoint[] = [];
  let south = -Infinity;
  for (const point of points.toSorted((a, b) => b[0] - a[0] || b[1] - a[1])) {
    if (point[1] <= south) continue;
    south = point[1];
    edge.push(point);
  }
  return edge;
}

const FALLBACK_BOUNDS: Bounds = [-400, -250, 400, 250];
const known = new WeakMap<CityModel, CityShapes>();

/** Outlines of a city's neighborhoods, worked out once per dataset. */
export function shapesOf(model: CityModel): CityShapes {
  let shapes = known.get(model);
  if (!shapes) {
    const areas = model.dataset.neighborhoods.map(({ id, name }): AreaShape => {
      const rings = ringsOf(model.geometry[id], model.projection);
      return {
        id,
        name,
        rings,
        bounds: boundsOf(rings.flat()),
        d: rings.map((ring) => `${linePath(ring)}Z`).join(""),
      };
    });
    shapes = {
      areas,
      byId: new Map(areas.map((area) => [area.id, area])),
      bounds: areas.length > 0 ? mergeBounds(areas.map((area) => area.bounds)) : FALLBACK_BOUNDS,
      southEast: southEastEdge(areas.flatMap((area) => area.rings.flat())),
    };
    known.set(model, shapes);
  }
  return shapes;
}
