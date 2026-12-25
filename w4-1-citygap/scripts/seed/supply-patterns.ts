import type { CategoryId } from "../../src/lib/types";

/**
 * Local supply that departs from the city average, as a multiple of it. Anyone who works these
 * streets should recognise the pattern: too many restaurants in Little Italy, too few grocers in
 * Mount Dennis. Zero means no shop at all. Neighborhoods and categories that are not listed follow
 * the average with some noise.
 */
export const SUPPLY_PATTERNS: Record<string, Partial<Record<CategoryId, number>>> = {
  /* Restaurant streets. */
  "little-italy": { restaurants: 1.9, groceries: 1.1 },
  "king-west": { restaurants: 1.45, fitness: 1.6, groceries: 0.85 },
  "kensington-market": { restaurants: 1.4, groceries: 1.35, fitness: 0.6 },
  greektown: { restaurants: 1.9 },
  yorkville: { restaurants: 1.4, clinics: 1.9, laundry: 0.6 },
  "church-wellesley": { restaurants: 1.35, pharmacy: 1.25 },
  "west-queen-west": { restaurants: 1.35, fitness: 1.25 },
  "the-junction": { restaurants: 1.9, fitness: 0.72, groceries: 0.42, laundry: 0.85 },
  leslieville: { restaurants: 1.35, childcare: 0.75 },
  "trinity-bellwoods": { restaurants: 1.45 },
  "little-portugal": { restaurants: 1.35 },
  roncesvalles: { restaurants: 1.35 },
  "the-annex": { restaurants: 1.3 },

  /* Main streets with a full run of food shops and services. */
  "bloor-west-village": { groceries: 1.25, clinics: 1.2, pharmacy: 1.15 },
  "bedford-park": { restaurants: 1.15, clinics: 1.25 },
  davisville: { clinics: 1.2, restaurants: 1.1 },
  rosedale: { groceries: 1.15 },
  "lawrence-manor": { groceries: 1.2, clinics: 1.15 },
  wexford: { restaurants: 1.25, laundry: 1.15 },
  "dorset-park": { restaurants: 1.2 },
  newtonbrook: { groceries: 1.3 },

  /* Young condo districts: gyms everywhere, few places to leave a child or do a big shop. */
  "liberty-village": { fitness: 1.55, childcare: 0.45, laundry: 0.5 },
  cityplace: { fitness: 1.3, childcare: 0.4, groceries: 0.8 },
  "humber-bay-shores": { groceries: 0.6, childcare: 0.45, restaurants: 0.85 },
  "yonge-eglinton": { fitness: 1.8, groceries: 0.95, childcare: 0.6 },
  "regent-park": { groceries: 0.7, restaurants: 0.6 },

  /* Neighborhoods that lost a supermarket or never had one. */
  "mount-dennis": { groceries: 0.35, fitness: 0, clinics: 0.6 },
  weston: { groceries: 0.45, restaurants: 0.75 },
  "oakwood-village": { groceries: 0.5 },
  "jane-and-finch": { groceries: 0.6, clinics: 0.55, childcare: 0.6 },
  "scarborough-village": { groceries: 0.45, pharmacy: 0.7 },
  "golden-mile": { groceries: 1.3, childcare: 0.55 },
  "mount-olive": { groceries: 0.5, childcare: 0.5 },
  "highland-creek": { groceries: 0.4, restaurants: 0.7, laundry: 0 },
  malvern: { fitness: 0.45, clinics: 0.7 },

  /* Suburban centres with deep supply. */
  "the-queensway": { groceries: 1.9, fitness: 1.3 },
  "scarborough-town-centre": { restaurants: 1.3, clinics: 1.25, groceries: 1.1 },
  "north-york-centre": { restaurants: 1.35, clinics: 1.5, groceries: 1.05 },
  agincourt: { restaurants: 1.45, clinics: 1.4, groceries: 1.5 },
  milliken: { restaurants: 1.5, groceries: 1.45 },
  yorkdale: { restaurants: 1.2, groceries: 0.7 },

  /* Tower neighborhoods where laundry rooms are the gap. */
  parkdale: { laundry: 1.35, groceries: 0.85, fitness: 0.7 },
  "st-james-town": { laundry: 0.5, childcare: 0.6 },
  "thorncliffe-park": { groceries: 1.4, childcare: 0.55, laundry: 0.6 },
  "flemingdon-park": { laundry: 0.45, clinics: 0.6 },
  "crescent-town": { laundry: 0.5, fitness: 0.5 },
};

/** Streets known for independent cafés. They draw more cafés from the same restaurant budget. */
export const CAFE_AREAS = new Set([
  "the-junction",
  "leslieville",
  "kensington-market",
  "little-italy",
  "little-portugal",
  "trinity-bellwoods",
  "west-queen-west",
  "roncesvalles",
  "the-annex",
  "harbord-village",
  "greektown",
  "the-beaches",
  "wychwood",
  "bloor-west-village",
  "parkdale",
]);
