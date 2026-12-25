/** Shape of `src/data/geo/basemap.json`: SVG path strings in map units. See `scripts/geo`. */
export interface Basemap {
  /** Visible extent as [minU, minV, maxU, maxV]. */
  frame: [number, number, number, number];
  metersPerUnit: number;
  city: string;
  lake: string;
  shoreline: string;
  contours: { minor: string; major: string };
  waterlines: string[];
  rivers: string;
  rail: string;
  roads: { expressway: string; arterial: string; minor: string; collector: string };
  /** Keyed by line number. */
  transit: Record<string, string>;
  /** Land that is not modeled, such as the Port Lands and the Toronto Islands. */
  fabric: { name: string; d: string }[];
}

export interface Station {
  name: string;
  lines: string[];
  lng: number;
  lat: number;
  riders: number;
}
