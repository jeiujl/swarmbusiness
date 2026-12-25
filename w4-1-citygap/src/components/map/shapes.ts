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
    };
    known.set(model, shapes);
  }
  return shapes;
}
