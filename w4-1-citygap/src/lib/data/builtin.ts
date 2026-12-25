import type { AreaGeometry, Dataset, GeometryIndex, LngLat, MapPoint } from "../types";

/** Shape of one record in `src/data/geo/areas.json`. */
export interface BuiltInArea {
  id: string;
  name: string;
  district: string;
  areaKm2: number;
  centroid: LngLat;
  label: [number, number, number];
  boundary: LngLat[][][];
  residents: MapPoint[];
}

export function indexGeometry(areas: BuiltInArea[]): GeometryIndex {
  return Object.fromEntries(
    areas.map((area): [string, AreaGeometry] => [
      area.id,
      {
        id: area.id,
        boundary: area.boundary,
        label: area.label,
        residents: area.residents,
        origin: "open-data",
      },
    ]),
  );
}

export function assembleDemoDataset(
  tables: Pick<Dataset, "neighborhoods" | "spending" | "businesses" | "vacancies">,
): Dataset {
  return { id: "toronto-demo", city: "Toronto", source: { kind: "demo" }, ...tables };
}
