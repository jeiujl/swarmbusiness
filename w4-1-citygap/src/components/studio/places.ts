import type { CityModel } from "@/lib/engine";

/** Something the search can open. */
export interface Place {
  kind: "neighborhood" | "storefront";
  id: string;
  label: string;
  /** Tells places with similar names apart. */
  detail: string;
}

/** Everything that can be searched, neighborhoods first and the strongest at the top. */
export function placesOf(model: CityModel): Place[] {
  const neighborhoods = model.ranking.flatMap((id): Place[] => {
    const area = model.neighborhoodById.get(id);
    return area
      ? [{ kind: "neighborhood", id, label: area.name, detail: area.district ?? "Neighborhood" }]
      : [];
  });
  const storefronts = model.dataset.vacancies.map(({ id, address, neighborhoodId }): Place => ({
    kind: "storefront",
    id,
    label: address,
    detail: model.neighborhoodById.get(neighborhoodId)?.name ?? "Vacant storefront",
  }));
  return [...neighborhoods, ...storefronts];
}

/** People type addresses in full, the data has them short. */
const SHORT: Record<string, string> = {
  street: "st",
  avenue: "ave",
  road: "rd",
  boulevard: "blvd",
  drive: "dr",
  crescent: "cres",
  parkway: "pkwy",
  square: "sq",
  west: "w",
  east: "e",
  north: "n",
  south: "s",
};

/** "Étienne's St. West" → ["etiennes", "st", "w"] */
export function searchWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’.]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => SHORT[word] ?? word);
}

/** Lower is better, null when a word of the query is missing. */
function rank(place: Place, query: string[]): number | null {
  const label = searchWords(place.label);
  const all = [...label, ...searchWords(place.detail)];
  const found = (word: string, words: string[]) => words.some((known) => known.startsWith(word));
  if (!query.every((word) => found(word, all))) return null;
  if (label.join(" ").startsWith(query.join(" "))) return 0;
  return query.every((word) => found(word, label)) ? 1 : 2;
}

/** The best matches. Every word typed has to begin a word of the name, the address or the detail. */
export function findPlaces(places: readonly Place[], text: string, limit = 8): Place[] {
  const query = searchWords(text);
  if (query.length === 0) return [];
  return places
    .flatMap((place, order) => {
      const quality = rank(place, query);
      return quality === null ? [] : [{ place, quality, order }];
    })
    .sort((a, b) => a.quality - b.quality || a.order - b.order)
    .slice(0, limit)
    .map(({ place }) => place);
}
