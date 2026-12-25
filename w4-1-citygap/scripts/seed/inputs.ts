import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { LngLat, NearestTransit, TransitMode } from "../../src/lib/types";
import { couldHoldShops } from "./streets";

const here = new URL(".", import.meta.url);

export interface AreaShape {
  id: string;
  name: string;
  district: string;
  areaKm2: number;
  centroid: LngLat;
}

/** Rough scale of each area from the City's 2021 neighborhood profiles. */
export interface Calibration {
  pop: number;
  hh: number;
  medianIncome: number;
  age: {
    under15: number;
    youth15to24: number;
    adult25to44: number;
    adult45to64: number;
    senior65plus: number;
    under5: number;
  };
  onePersonShare: number;
  renterShare: number;
  transitScore: number;
}

export type RoadClass = "major" | "minor" | "collector" | "local";

export interface PooledAddress {
  street: string;
  number: number;
  lng: number;
  lat: number;
  road: RoadClass;
  /** Business improvement area, or "" outside one. */
  district: string;
  transit: NearestTransit;
}

type RawAddress = [
  street: string,
  number: number,
  lng: number,
  lat: number,
  road: RoadClass,
  bia: string,
  transit: [mode: TransitMode, name: string, lines: string, distanceM: number, dailyRiders: number],
];

export const shapes: AreaShape[] = JSON.parse(
  readFileSync(new URL("../../src/data/geo/areas.json", here), "utf8"),
);

export const calibration: Record<string, Calibration> = JSON.parse(
  readFileSync(new URL("input/calibration.json", here), "utf8"),
);

const rawAddresses: Record<string, RawAddress[]> = JSON.parse(
  gunzipSync(readFileSync(new URL("input/address-pool.json.gz", here))).toString("utf8"),
);

/**
 * Places a storefront could stand: street numbers interpolated along real blocks, with the nearest
 * real transit stop. They are illustrative and do not come from any listing.
 */
export const addresses: Record<string, PooledAddress[]> = Object.fromEntries(
  Object.entries(rawAddresses).map(([id, rows]) => [
    id,
    rows
      .filter(([street]) => couldHoldShops(id, street))
      .map(([street, number, lng, lat, road, district, transit]) => ({
        street,
        number,
        lng,
        lat,
        road,
        district,
        transit: {
          mode: transit[0],
          name: transit[1],
          lines: transit[2] ? transit[2].split("/") : [],
          distanceM: transit[3],
          dailyRiders: transit[4],
        },
      })),
  ]),
);
