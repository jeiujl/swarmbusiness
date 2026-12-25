import type { LngLat } from "../../../src/lib/types";
import { distanceMeters } from "../../../src/lib/geo/projection";

/** Points along a street where the house number and the position are both roughly known. */
type Anchor = readonly [houseNumber: number, lat: number, lng: number];

/**
 * Shopping streets of Hamilton, Ontario, set down from a handful of corners. Positions between them
 * are interpolated, so they are right to about a block and describe no particular building.
 */
const STREETS = {
  "James St N": [[1, 43.2568, -79.8691], [300, 43.2659, -79.8655], [420, 43.2699, -79.8639]],
  "James St S": [[1, 43.2566, -79.8692], [200, 43.2511, -79.8714], [300, 43.2487, -79.8724]],
  "John St S": [[1, 43.2558, -79.8661], [180, 43.2505, -79.8682]],
  "King William St": [[1, 43.2572, -79.8679], [140, 43.2562, -79.8635]],
  "King St E": [[1, 43.2567, -79.8691], [300, 43.2545, -79.861], [700, 43.2515, -79.851]],
  "King St W": [
    [1, 43.2567, -79.8692],
    [450, 43.2601, -79.883],
    [620, 43.2616, -79.8885],
    [990, 43.2613, -79.9042],
    [1080, 43.2622, -79.9095],
  ],
  "Main St E": [[1, 43.2551, -79.8697], [300, 43.253, -79.8616], [1100, 43.2424, -79.8216], [1250, 43.2412, -79.8155]],
  "Main St W": [
    [1, 43.2551, -79.8698],
    [380, 43.2573, -79.8848],
    [500, 43.2588, -79.8893],
    [1280, 43.2575, -79.9189],
    [1690, 43.2545, -79.9345],
  ],
  "Charlton Ave W": [[1, 43.2507, -79.8716], [220, 43.2524, -79.8786]],
  "Locke St S": [[90, 43.2573, -79.8848], [370, 43.2497, -79.8878]],
  "York Blvd": [[1, 43.2583, -79.8686], [300, 43.2625, -79.8782], [560, 43.2668, -79.8862]],
  "Barton St E": [
    [1, 43.2659, -79.8655],
    [200, 43.264, -79.859],
    [600, 43.2601, -79.8473],
    [800, 43.2578, -79.84],
    [1300, 43.2497, -79.8148],
    [1500, 43.2475, -79.8075],
  ],
  "Ottawa St N": [[1, 43.2418, -79.818], [340, 43.2497, -79.8148]],
  "Concession St": [[500, 43.2411, -79.853], [700, 43.239, -79.8455], [900, 43.2372, -79.8385]],
  "Upper James St": [[550, 43.234, -79.88], [800, 43.2255, -79.8835], [1000, 43.2182, -79.8866]],
  "Hatt St": [[1, 43.2646, -79.9528], [200, 43.2652, -79.9612]],
  "Dundas King St W": [[1, 43.2661, -79.9536], [140, 43.2669, -79.9594]],
} satisfies Record<string, readonly Anchor[]>;

export type StreetId = keyof typeof STREETS;

/** Dundas has its own King Street West, so the key says which one is meant and the label does not. */
export const streetName = (street: StreetId) => street.replace(/^Dundas /, "");

const FROM_CENTERLINE_M = 13;
const round = (value: number) => Number(value.toFixed(5));

/** Odd numbers on one side of the street, even numbers on the other. */
export function positionOf(street: StreetId, houseNumber: number): LngLat {
  const anchors: readonly Anchor[] = STREETS[street];
  const next = Math.max(1, anchors.findIndex(([number]) => number >= houseNumber));
  const [from, to] = [anchors[next - 1], anchors[next]];
  if (houseNumber < from[0] || houseNumber > to[0]) throw new Error(`${houseNumber} ${street} is off the map`);
  const along = (houseNumber - from[0]) / (to[0] - from[0]);
  const lat = from[1] + (to[1] - from[1]) * along;
  const lng = from[2] + (to[2] - from[2]) * along;

  const eastM = distanceMeters([from[2], lat], [to[2], lat]) * Math.sign(to[2] - from[2]);
  const northM = distanceMeters([lng, from[1]], [lng, to[1]]) * Math.sign(to[1] - from[1]);
  const side = (houseNumber % 2 === 0 ? 1 : -1) * (FROM_CENTERLINE_M / Math.hypot(eastM, northM));
  return [
    round(lng + ((to[2] - from[2]) / (eastM || 1)) * -northM * side),
    round(lat + ((to[1] - from[1]) / (northM || 1)) * eastM * side),
  ];
}
