import type { Basemap } from "@/lib/geo";
import type { MapPoint } from "@/lib/types";

/** [minU, minV, maxU, maxV] in map units. */
export type Bounds = readonly [number, number, number, number];

/** A piece of a drawn layer, small enough for the browser to skip when it is off the screen. */
export interface Chunk {
  d: string;
  bounds: Bounds;
}

/** Reads the path syntax the basemap uses: absolute M, relative l, optional z. */
export function parsePath(d: string): { points: MapPoint[]; closed: boolean }[] {
  return d
    .split("M")
    .slice(1)
    .map((part) => {
      const numbers = (part.match(/-?[\d.]+/g) ?? []).map(Number);
      let [u, v] = numbers;
      const points: MapPoint[] = [[u, v]];
      for (let i = 2; i + 1 < numbers.length; i += 2) {
        u += numbers[i];
        v += numbers[i + 1];
        points.push([u, v]);
      }
      return { points, closed: /z/i.test(part) };
    });
}

export function boundsOf(points: readonly MapPoint[]): Bounds {
  let minU = Infinity;
  let minV = Infinity;
  let maxU = -Infinity;
  let maxV = -Infinity;
  for (const [u, v] of points) {
    if (u < minU) minU = u;
    if (v < minV) minV = v;
    if (u > maxU) maxU = u;
    if (v > maxV) maxV = v;
  }
  return [minU, minV, maxU, maxV];
}

export function mergeBounds(all: readonly Bounds[]): Bounds {
  return boundsOf(
    all.flatMap(([a, b, c, d]): MapPoint[] => [
      [a, b],
      [c, d],
    ]),
  );
}

export function intersects(a: Bounds, b: Bounds): boolean {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

export function linePath(points: readonly MapPoint[]): string {
  return `M${points.map(([u, v]) => `${u.toFixed(1)} ${v.toFixed(1)}`).join("L")}`;
}

/** Size of a chunk in map units, about 4 km. */
const CELL = 170;
const POINTS_PER_PIECE = 40;

/**
 * Cuts one long path into chunks by place. Redrawing a chunked layer while the map moves is several
 * times cheaper than redrawing one path that spans the city.
 */
export function chunkPath(d: string, pointsPerPiece = POINTS_PER_PIECE): Chunk[] {
  const cells = new Map<string, { parts: string[]; bounds: Bounds[] }>();
  for (const { points, closed } of parsePath(d)) {
    const line = closed ? [...points, points[0]] : points;
    for (let start = 0; start < line.length - 1; start += pointsPerPiece) {
      const piece = line.slice(start, start + pointsPerPiece + 1);
      const bounds = boundsOf(piece);
      const key = `${Math.floor((bounds[0] + bounds[2]) / 2 / CELL)},${Math.floor((bounds[1] + bounds[3]) / 2 / CELL)}`;
      const cell = cells.get(key) ?? { parts: [], bounds: [] };
      cell.parts.push(linePath(piece));
      cell.bounds.push(bounds);
      cells.set(key, cell);
    }
  }
  return Array.from(cells.values(), ({ parts, bounds }) => ({
    d: parts.join(""),
    bounds: mergeBounds(bounds),
  }));
}

export interface Drawing {
  shoreline: Chunk[];
  contours: { minor: Chunk[]; major: Chunk[] };
  waterlines: Chunk[][];
  rivers: Chunk[];
  rail: Chunk[];
  roads: Record<keyof Basemap["roads"], Chunk[]>;
  transit: { line: string; chunks: Chunk[] }[];
}

const drawings = new WeakMap<Basemap, Drawing>();

/** The basemap's linework cut into chunks. Computed once per basemap. */
export function drawingOf(basemap: Basemap): Drawing {
  let drawing = drawings.get(basemap);
  if (!drawing) {
    drawing = {
      shoreline: chunkPath(basemap.shoreline),
      contours: {
        minor: chunkPath(basemap.contours.minor),
        major: chunkPath(basemap.contours.major),
      },
      waterlines: basemap.waterlines.map((line) => chunkPath(line)),
      rivers: chunkPath(basemap.rivers),
      rail: chunkPath(basemap.rail),
      roads: {
        /* Drawn thick, where a cut would show at a bend. */
        expressway: chunkPath(basemap.roads.expressway, Infinity),
        arterial: chunkPath(basemap.roads.arterial),
        minor: chunkPath(basemap.roads.minor),
        collector: chunkPath(basemap.roads.collector),
      },
      transit: Object.entries(basemap.transit).map(([line, d]) => ({
        line,
        chunks: chunkPath(d, Infinity),
      })),
    };
    drawings.set(basemap, drawing);
  }
  return drawing;
}
