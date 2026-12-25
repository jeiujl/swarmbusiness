import { Delaunay } from "d3-delaunay";
import type { MapPoint } from "@/lib/types";

/** Finds the point nearest to a place on the map without testing every point. */
export interface PointIndex {
  /** Position in the original list, or -1 when nothing lies within `reach` map units. */
  nearest: (at: MapPoint, reach: number) => number;
}

export function indexPoints(points: readonly MapPoint[]): PointIndex {
  if (points.length === 0) return { nearest: () => -1 };
  const triangulation = Delaunay.from(points as MapPoint[]);
  let last = 0;
  return {
    nearest([u, v], reach) {
      /* The previous answer is usually close by, which makes the walk short. */
      const found = triangulation.find(u, v, last);
      if (found < 0 || !points[found]) return -1;
      last = found;
      return Math.hypot(points[found][0] - u, points[found][1] - v) <= reach ? found : -1;
    },
  };
}
