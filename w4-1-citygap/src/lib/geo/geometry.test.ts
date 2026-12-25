import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import type { AreaGeometry, GeometryIndex, LngLat, MapPoint, Neighborhood } from "../types";
import {
  boundaryPath,
  METERS_PER_UNIT,
  pointInArea,
  pointInPolygon,
  projectionFor,
  resolveGeometry,
  TORONTO_PROJECTION,
  type Projection,
} from ".";

function neighborhood(id: string, centroid: LngLat, areaSqKm: number): Neighborhood {
  return {
    id,
    name: id,
    district: "Test",
    centroid,
    areaSqKm,
    population: 10_000,
    households: 4_500,
    medianHouseholdIncome: 80_000,
    ageMix: {
      under15: 0.15,
      youth15to24: 0.12,
      adult25to44: 0.31,
      adult45to64: 0.25,
      senior65plus: 0.17,
    },
    householdSize: 2.2,
    daytimeWorkers: 4_000,
    transitScore: 60,
    growthRate: 0.05,
  };
}

function resolve(areas: Neighborhood[], builtIn: GeometryIndex = {}) {
  const projection = projectionFor(areas.map((area) => area.centroid));
  return { projection, geometry: resolveGeometry(areas, builtIn, projection) };
}

/** Area of a shape in square kilometres, by the shoelace formula. */
function areaSqKm(geometry: AreaGeometry, projection: Projection): number {
  const squareUnits = geometry.boundary
    .flat()
    .map((ring) => ring.map((point) => projection.toMap(point)))
    .map((ring) =>
      Math.abs(
        ring.reduce((sum, [x, y], i) => {
          const [nx, ny] = ring[(i + 1) % ring.length];
          return sum + (x * ny - nx * y) / 2;
        }, 0),
      ),
    )
    .reduce((sum, area) => sum + area, 0);
  return (squareUnits * METERS_PER_UNIT ** 2) / 1e6;
}

describe("pointInPolygon", () => {
  const square: LngLat[] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ];
  const hole: LngLat[] = [
    [4, 4],
    [6, 4],
    [6, 6],
    [4, 6],
    [4, 4],
  ];

  it("separates inside from outside", () => {
    expect(pointInPolygon([5, 5], [square])).toBe(true);
    expect(pointInPolygon([11, 5], [square])).toBe(false);
    expect(pointInPolygon([5, -1], [square])).toBe(false);
    expect(pointInPolygon([-0.001, 5], [square])).toBe(false);
  });

  it("treats a hole as outside and an island in the hole as inside", () => {
    expect(pointInPolygon([5, 5], [square, hole])).toBe(false);
    expect(pointInPolygon([3, 5], [square, hole])).toBe(true);
    const island: LngLat[] = [
      [4.5, 4.5],
      [5.5, 4.5],
      [5.5, 5.5],
      [4.5, 5.5],
    ];
    expect(pointInPolygon([5, 5], [square, hole, island])).toBe(true);
  });

  it("does not depend on ring direction or on a repeated last point", () => {
    const open = square.slice(0, -1);
    const reversed = [...square].reverse();
    for (const ring of [open, reversed]) {
      expect(pointInPolygon([5, 5], [ring])).toBe(true);
      expect(pointInPolygon([12, 5], [ring])).toBe(false);
    }
  });

  it("follows a concave outline", () => {
    const horseshoe: LngLat[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [7, 10],
      [7, 3],
      [3, 3],
      [3, 10],
      [0, 10],
    ];
    expect(pointInPolygon([5, 1], [horseshoe])).toBe(true);
    expect(pointInPolygon([5, 7], [horseshoe])).toBe(false);
    expect(pointInPolygon([1, 9], [horseshoe])).toBe(true);
  });

  it("has nothing inside an empty outline", () => {
    expect(pointInPolygon([0, 0], [])).toBe(false);
    expect(pointInPolygon([0, 0], [[]])).toBe(false);
  });

  it("checks every part of an area made of several pieces", () => {
    const shifted = square.map(([x, y]): LngLat => [x + 100, y]);
    const area: AreaGeometry = {
      id: "two-pieces",
      boundary: [[square], [shifted]],
      label: [0, 0, 1],
      residents: [],
      origin: "open-data",
    };
    expect(pointInArea([5, 5], area)).toBe(true);
    expect(pointInArea([105, 5], area)).toBe(true);
    expect(pointInArea([50, 5], area)).toBe(false);
  });
});

describe("shapes for a city that brings none", () => {
  /* Three Hamilton neighborhoods. The first two are close enough to touch. */
  const areas = [
    neighborhood("durand", [-79.8779, 43.2502], 1.1),
    neighborhood("corktown", [-79.8648, 43.2489], 0.9),
    neighborhood("westdale", [-79.9063, 43.2622], 1.8),
  ];
  const { projection, geometry } = resolve(areas);

  it("draws one derived shape per neighborhood", () => {
    expect(Object.keys(geometry).sort()).toEqual(["corktown", "durand", "westdale"]);
    for (const shape of Object.values(geometry)) expect(shape.origin).toBe("derived");
  });

  it("closes every ring and keeps the centroid inside", () => {
    for (const area of areas) {
      const [[ring]] = geometry[area.id].boundary;
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      expect(pointInArea(area.centroid, geometry[area.id])).toBe(true);
    }
  });

  it("gives an isolated neighborhood roughly the size it reported", () => {
    const drawn = areaSqKm(geometry.westdale, projection);
    expect(drawn).toBeGreaterThan(1.8);
    expect(drawn).toBeLessThan(1.8 * 1.3);
  });

  it("spreads residents inside their own shape and nobody else's", () => {
    for (const area of areas) {
      const { residents } = geometry[area.id];
      expect(residents.length).toBeGreaterThan(12);
      for (const point of residents) {
        const place = projection.toLngLat(point);
        expect(areas.filter((other) => pointInArea(place, geometry[other.id]))).toEqual([area]);
      }
    }
  });

  it("puts the label on the centroid", () => {
    for (const area of areas) {
      const [u, v] = projection.toMap(area.centroid);
      const [labelU, labelV, radius] = geometry[area.id].label;
      expect(labelU).toBeCloseTo(u, 9);
      expect(labelV).toBeCloseTo(v, 9);
      expect(radius).toBeGreaterThan(0);
    }
  });

  it("draws the same shapes every time", () => {
    expect(resolve(areas).geometry).toEqual(geometry);
  });

  it("copes with one neighborhood, a missing size and two on the same spot", () => {
    const alone = resolve([neighborhood("solo", [-79.87, 43.25], 2)]);
    expect(areaSqKm(alone.geometry.solo, alone.projection)).toBeGreaterThan(2);

    const tiny = resolve([neighborhood("tiny", [-79.87, 43.25], 0)]);
    expect(areaSqKm(tiny.geometry.tiny, tiny.projection)).toBeGreaterThan(0.05);

    const stacked = resolve([
      neighborhood("first", [-79.87, 43.25], 1),
      neighborhood("second", [-79.87, 43.25], 1),
    ]);
    for (const id of ["first", "second"]) {
      const { boundary, residents } = stacked.geometry[id];
      expect(residents.length).toBeGreaterThan(0);
      expect([...boundary.flat(2), ...residents].flat().every(Number.isFinite)).toBe(true);
    }
  });
});

describe("resolveGeometry with Toronto's shapes", () => {
  const { dataset, geometry: builtIn } = loadDemoFromDisk();
  const junction = dataset.neighborhoods.find((area) => area.id === "the-junction")!;

  it("uses the open-data shape for every demo neighborhood", () => {
    const { geometry } = resolve(dataset.neighborhoods, builtIn);
    const redrawn = dataset.neighborhoods.filter((area) => geometry[area.id].origin === "derived");
    expect(redrawn.map((area) => area.name)).toEqual([]);
  });

  it("does not use a Toronto shape for a place that only shares its id", () => {
    const elsewhere = neighborhood("the-junction", [-79.8711, 43.2557], 1.4);
    const { projection, geometry } = resolve([elsewhere], builtIn);
    expect(geometry["the-junction"].origin).toBe("derived");
    expect(pointInArea(elsewhere.centroid, geometry["the-junction"])).toBe(true);
    expect(projection.rotationDeg).toBe(0);
  });

  it("draws a shape for an unknown neighborhood beside known ones", () => {
    const harbour = neighborhood("new-harbour", [-79.36, 43.638], 0.6);
    const { geometry } = resolve([junction, harbour], builtIn);
    expect(geometry["the-junction"].origin).toBe("open-data");
    expect(geometry["new-harbour"].origin).toBe("derived");
  });

  it("samples residents inside the open-data shape", () => {
    for (const area of dataset.neighborhoods) {
      const shape = builtIn[area.id];
      const strays = shape.residents.filter(
        (point) => !pointInArea(TORONTO_PROJECTION.toLngLat(point), shape),
      );
      /* Outlines are simplified after sampling, so a point on the edge can end up just outside. */
      expect(strays.length, area.name).toBeLessThanOrEqual(1);
    }
  });
});

describe("boundaryPath", () => {
  it("writes one closed subpath per ring, in map units", () => {
    const corners: MapPoint[] = [
      [0, 0],
      [40, 0],
      [40, 20],
      [0, 20],
    ];
    const hole: MapPoint[] = [
      [10, 5],
      [20, 5],
      [20, 10],
    ];
    const shape: AreaGeometry = {
      id: "block",
      boundary: [[corners, hole].map((ring) => ring.map(TORONTO_PROJECTION.toLngLat))],
      label: [20, 10, 8],
      residents: [],
      origin: "open-data",
    };
    const path = boundaryPath(shape, TORONTO_PROJECTION).replaceAll("-0.0", "0.0");
    expect(path).toBe(
      "M0.0 0.0L40.0 0.0L40.0 20.0L0.0 20.0ZM10.0 5.0L20.0 5.0L20.0 10.0Z",
    );
  });
});
