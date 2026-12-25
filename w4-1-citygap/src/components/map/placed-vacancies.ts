import type { CityModel } from "@/lib/engine";
import type { MapPoint, Vacancy } from "@/lib/types";

export interface PlacedVacancy {
  vacancy: Vacancy;
  at: MapPoint;
}

export interface PlacedVacancies {
  list: PlacedVacancy[];
  byId: Map<string, PlacedVacancy>;
}

/** Closer than this, in map units, two marks would cover each other even at the closest zoom. */
const TOO_CLOSE = 0.5;
/** Distance between marks that had to be moved apart. */
const SPACING = 1.1;

/**
 * Moves points that share a spot onto a small ring around it, so that each unit in one building can
 * be pointed at. Everything else stays exactly where it is.
 */
export function spreadShared(points: readonly MapPoint[]): MapPoint[] {
  const groups: { center: MapPoint; members: number[] }[] = [];
  points.forEach(([u, v], i) => {
    const group = groups.find(({ center }) => Math.hypot(center[0] - u, center[1] - v) < TOO_CLOSE);
    if (group) group.members.push(i);
    else groups.push({ center: [u, v], members: [i] });
  });
  const result = points.slice();
  for (const { center, members } of groups) {
    if (members.length < 2) continue;
    const radius = SPACING / (2 * Math.sin(Math.PI / members.length));
    members.forEach((member, k) => {
      const angle = (k / members.length) * Math.PI * 2;
      result[member] = [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
    });
  }
  return result;
}

/** The storefront closest to a place on the map, if one lies within `reach` map units. */
export function nearestVacancy(
  list: readonly PlacedVacancy[],
  [u, v]: MapPoint,
  reach: number,
): PlacedVacancy | null {
  let best: PlacedVacancy | null = null;
  let closest = reach;
  for (const item of list) {
    const distance = Math.hypot(item.at[0] - u, item.at[1] - v);
    if (distance <= closest) {
      closest = distance;
      best = item;
    }
  }
  return best;
}

const known = new WeakMap<CityModel, PlacedVacancies>();

/** Where each storefront's mark goes, worked out once per dataset. */
export function placedVacancies(model: CityModel): PlacedVacancies {
  let placed = known.get(model);
  if (!placed) {
    const { vacancies } = model.dataset;
    const points = spreadShared(
      vacancies.map(({ lng, lat }) => model.projection.toMap([lng, lat])),
    );
    const list = vacancies.map((vacancy, i) => ({ vacancy, at: points[i] }));
    placed = { list, byId: new Map(list.map((item) => [item.vacancy.id, item])) };
    known.set(model, placed);
  }
  return placed;
}
