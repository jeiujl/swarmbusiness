import { describe, expect, it } from "vitest";
import type { LngLat } from "../types";
import {
  createProjection,
  distanceMeters,
  isOnTorontoSheet,
  METERS_PER_UNIT,
  projectionFor,
  TORONTO_ORIGIN,
  TORONTO_PROJECTION,
} from ".";

const CITY_HALL: LngLat = [-79.3839, 43.6534];
const UNION_STATION: LngLat = [-79.3807, 43.6453];
const CN_TOWER: LngLat = [-79.3871, 43.6426];
const CASA_LOMA: LngLat = [-79.4094, 43.678];
const JUNCTION_STOREFRONT: LngLat = [-79.46787, 43.6656];
const YONGE_AND_QUEEN: LngLat = [-79.3792, 43.6525];
const YONGE_AND_BLOOR: LngLat = [-79.3867, 43.6702];
const KIPLING_STATION: LngLat = [-79.5353, 43.6372];
const KENNEDY_STATION: LngLat = [-79.2637, 43.7325];
const HAMILTON_CITY_HALL: LngLat = [-79.8711, 43.2557];
const MISSISSAUGA_CITY_HALL: LngLat = [-79.6441, 43.589];

const TORONTO_LANDMARKS = [
  CITY_HALL,
  UNION_STATION,
  CN_TOWER,
  CASA_LOMA,
  JUNCTION_STOREFRONT,
  KIPLING_STATION,
  KENNEDY_STATION,
];

describe("distanceMeters", () => {
  /* Reference values are geodesics on the WGS84 ellipsoid (Vincenty), not this formula. */
  it.each([
    ["City Hall to Union Station", CITY_HALL, UNION_STATION, 936.3],
    ["Yonge and Queen to Yonge and Bloor", YONGE_AND_QUEEN, YONGE_AND_BLOOR, 2_057.5],
    ["CN Tower to Casa Loma", CN_TOWER, CASA_LOMA, 4_324.9],
    ["2950 Dundas St W to City Hall", JUNCTION_STOREFRONT, CITY_HALL, 6_907.6],
    ["Kipling station to Kennedy station", KIPLING_STATION, KENNEDY_STATION, 24_324.4],
  ])("%s", (_name, a, b, geodesic) => {
    const error = Math.abs(distanceMeters(a, b) - geodesic) / geodesic;
    expect(error).toBeLessThan(0.002);
  });

  it("is zero for one place and the same in both directions", () => {
    expect(distanceMeters(CITY_HALL, CITY_HALL)).toBe(0);
    expect(distanceMeters(CITY_HALL, CASA_LOMA)).toBe(distanceMeters(CASA_LOMA, CITY_HALL));
  });
});

describe("Toronto sheet", () => {
  it("puts its origin at 0, 0", () => {
    const [u, v] = TORONTO_PROJECTION.toMap(TORONTO_ORIGIN);
    expect(u).toBeCloseTo(0, 9);
    expect(v).toBeCloseTo(0, 9);
  });

  it.each(TORONTO_LANDMARKS)("returns to the same place after a round trip (%f, %f)", (lng, lat) => {
    const [backLng, backLat] = TORONTO_PROJECTION.toLngLat(TORONTO_PROJECTION.toMap([lng, lat]));
    expect(backLng).toBeCloseTo(lng, 9);
    expect(backLat).toBeCloseTo(lat, 9);
  });

  it("returns to the same sheet position after a round trip the other way", () => {
    for (let u = -900; u <= 900; u += 300) {
      for (let v = -500; v <= 500; v += 250) {
        const [backU, backV] = TORONTO_PROJECTION.toMap(TORONTO_PROJECTION.toLngLat([u, v]));
        expect(backU).toBeCloseTo(u, 6);
        expect(backV).toBeCloseTo(v, 6);
      }
    }
  });

  it("keeps distances: one unit is 25 metres anywhere in the city", () => {
    for (const a of TORONTO_LANDMARKS) {
      for (const b of TORONTO_LANDMARKS) {
        if (a === b) continue;
        const [ua, va] = TORONTO_PROJECTION.toMap(a);
        const [ub, vb] = TORONTO_PROJECTION.toMap(b);
        const onSheet = Math.hypot(ua - ub, va - vb) * METERS_PER_UNIT;
        expect(Math.abs(onSheet / distanceMeters(a, b) - 1)).toBeLessThan(0.002);
      }
    }
  });

  it("draws downtown Yonge Street straight up the page", () => {
    const [uQueen, vQueen] = TORONTO_PROJECTION.toMap(YONGE_AND_QUEEN);
    const [uBloor, vBloor] = TORONTO_PROJECTION.toMap(YONGE_AND_BLOOR);
    const lean = (Math.atan2(uBloor - uQueen, vQueen - vBloor) * 180) / Math.PI;
    expect(Math.abs(lean)).toBeLessThan(1);
    expect(vBloor).toBeLessThan(vQueen);
  });

  it("puts the west end on the left and the lake at the bottom", () => {
    const [uKipling] = TORONTO_PROJECTION.toMap(KIPLING_STATION);
    const [uKennedy] = TORONTO_PROJECTION.toMap(KENNEDY_STATION);
    expect(uKipling).toBeLessThan(uKennedy);
    const [, vCasaLoma] = TORONTO_PROJECTION.toMap(CASA_LOMA);
    const [, vTower] = TORONTO_PROJECTION.toMap(CN_TOWER);
    expect(vTower).toBeGreaterThan(vCasaLoma);
  });
});

describe("createProjection", () => {
  it("draws north up when there is no turn", () => {
    const projection = createProjection(HAMILTON_CITY_HALL, 0);
    const [lng, lat] = HAMILTON_CITY_HALL;
    const [uNorth, vNorth] = projection.toMap([lng, lat + 0.01]);
    expect(uNorth).toBeCloseTo(0, 6);
    expect(vNorth).toBeLessThan(0);
    const [uEast, vEast] = projection.toMap([lng + 0.01, lat]);
    expect(uEast).toBeGreaterThan(0);
    expect(vEast).toBeCloseTo(0, 6);
  });

  it("turns the sheet clockwise, so north points right of straight up", () => {
    const [lng, lat] = TORONTO_ORIGIN;
    const [u, v] = createProjection(TORONTO_ORIGIN, 30).toMap([lng, lat + 0.01]);
    expect((Math.atan2(u, -v) * 180) / Math.PI).toBeCloseTo(30, 6);
  });
});

describe("projectionFor", () => {
  it("keeps the drawn Toronto sheet for Toronto and for its suburbs", () => {
    expect(projectionFor(TORONTO_LANDMARKS)).toBe(TORONTO_PROJECTION);
    expect(projectionFor([MISSISSAUGA_CITY_HALL])).toBe(TORONTO_PROJECTION);
  });

  it("gives another city its own sheet, centered and north up", () => {
    const other: LngLat = [-79.8311, 43.2357];
    const projection = projectionFor([HAMILTON_CITY_HALL, other]);
    expect(projection).not.toBe(TORONTO_PROJECTION);
    expect(projection.rotationDeg).toBe(0);
    const [uA, vA] = projection.toMap(HAMILTON_CITY_HALL);
    const [uB, vB] = projection.toMap(other);
    expect(uA + uB).toBeCloseTo(0, 6);
    expect(vA + vB).toBeCloseTo(0, 6);
  });

  it("decides by where most neighborhoods are, and defaults to Toronto for none", () => {
    expect(isOnTorontoSheet([CITY_HALL, CASA_LOMA, HAMILTON_CITY_HALL])).toBe(true);
    expect(isOnTorontoSheet([CITY_HALL, HAMILTON_CITY_HALL, HAMILTON_CITY_HALL])).toBe(false);
    expect(isOnTorontoSheet([])).toBe(true);
  });
});
