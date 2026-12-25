import {
  CATEGORY_IDS,
  type Business,
  type CategoryId,
  type Neighborhood,
  type SegmentId,
  type SizeTier,
  type SpendingProfile,
  type Vacancy,
} from "../../src/lib/types";
import { fabricOf, type Fabric } from "./fabric";
import { addresses, type PooledAddress, type RoadClass } from "./inputs";
import { localDemand, MARKET, typicalSales } from "./market";
import { createNamer } from "./names/compose";
import { random, type Random } from "./random";
import { footTraffic, isShoppingStreet } from "./streets";
import { CAFE_AREAS, SUPPLY_PATTERNS } from "./supply-patterns";

interface Format {
  segment: SegmentId;
  size: SizeTier;
  /** How often a new shop in this category takes this form. */
  weight: number;
}

const format = (segment: SegmentId, size: SizeTier, weight: number): Format => ({ segment, size, weight });

const FORMATS: Record<CategoryId, readonly Format[]> = {
  groceries: [
    format("supermarket", "large", 0.24),
    format("supermarket", "medium", 0.2),
    format("small-grocer", "medium", 0.12),
    format("small-grocer", "small", 0.14),
    format("greengrocer", "small", 0.12),
    format("specialty-food", "small", 0.14),
    format("convenience", "small", 0.16),
  ],
  restaurants: [
    format("cafe", "small", 0.27),
    format("cafe", "medium", 0.08),
    format("bakery-cafe", "small", 0.12),
    format("restaurant", "small", 0.24),
    format("restaurant", "medium", 0.2),
    format("restaurant", "large", 0.06),
    format("takeout", "small", 0.21),
    format("bar", "medium", 0.08),
  ],
  fitness: [
    format("gym", "large", 0.15),
    format("gym", "medium", 0.27),
    format("studio", "small", 0.28),
    format("martial-arts", "small", 0.14),
    format("recreation", "medium", 0.14),
  ],
  clinics: [
    format("medical", "medium", 0.18),
    format("medical", "large", 0.05),
    format("dental", "medium", 0.18),
    format("physio", "small", 0.14),
    format("optical", "small", 0.1),
    format("salon", "small", 0.22),
    format("barber", "small", 0.13),
    format("spa", "medium", 0.08),
  ],
  laundry: [
    format("laundromat", "small", 0.2),
    format("laundromat", "medium", 0.26),
    format("dry-cleaner", "small", 0.24),
    format("tailor", "small", 0.12),
    format("repair", "medium", 0.18),
  ],
  pharmacy: [
    format("pharmacy", "small", 0.42),
    format("pharmacy", "medium", 0.38),
    format("pharmacy", "large", 0.2),
  ],
  childcare: [
    format("daycare", "small", 0.22),
    format("daycare", "medium", 0.34),
    format("daycare", "large", 0.14),
    format("preschool", "small", 0.18),
    format("after-school", "medium", 0.12),
  ],
};

/** Narrow old rows hold small shops, wide roads hold big ones. */
const SIZE_TILT: Record<Fabric, Record<SizeTier, number>> = {
  "main-street": { small: 1.4, medium: 0.9, large: 0.4 },
  core: { small: 1.1, medium: 1, large: 0.7 },
  condo: { small: 1, medium: 1, large: 1 },
  tower: { small: 1, medium: 1, large: 1 },
  suburban: { small: 0.85, medium: 1.1, large: 1.15 },
};

const CAFE_SEGMENTS = new Set<SegmentId>(["cafe", "bakery-cafe"]);

/** Trades that do well a few steps off the main street. */
const OFF_STREET = new Set<SegmentId>(["daycare", "preschool", "after-school", "studio", "martial-arts", "repair"]);

/** How likely a shop is to stand on each kind of street. */
const ROAD_WEIGHT: Record<RoadClass, number> = { major: 1, minor: 0.72, collector: 0.4, local: 0.14 };
const OFF_STREET_WEIGHT: Record<RoadClass, number> = { major: 0.7, minor: 0.8, collector: 1, local: 0.7 };
/** Shops cluster where a business improvement area runs the street, most of all along the old main streets. */
const BUSINESS_AREA_PULL: Record<Fabric, number> = {
  "main-street": 3.6, core: 1.5, condo: 1.6, tower: 1.8, suburban: 2.2,
};

/** Against 1 for any other main road. */
const SHOPPING_STREET_PULL = 2.6;

/** A supermarket that closed leaves a hole in the food supply around it. */
const AFTER_SUPERMARKET_CLOSED = 0.72;

/** Any neighborhood stops short of this many shops in one category. */
const MOST_SHOPS = 90;

function chooseAddress(
  areaId: string,
  taken: ReadonlySet<PooledAddress>,
  { segment, size }: Format,
  rng: Random,
): PooledAddress | null {
  const isOffStreet = OFF_STREET.has(segment);
  const byRoad = isOffStreet ? OFF_STREET_WEIGHT : ROAD_WEIGHT;
  const pull = BUSINESS_AREA_PULL[fabricOf(areaId)];
  const choices = addresses[areaId]
    .filter((address) => !taken.has(address))
    .filter((address) => size !== "large" || address.road === "major" || address.road === "minor")
    .map((address) => {
      const onShoppingStreet = isShoppingStreet(areaId, address.street);
      const street = onShoppingStreet ? (isOffStreet ? 1.4 : SHOPPING_STREET_PULL) : byRoad[address.road];
      return [address, street * Math.sqrt(footTraffic(address)) * (address.district ? pull : 1)] as const;
    });
  return choices.length > 0 ? rng.weighted(choices) : null;
}

/**
 * Fills each neighborhood with shops until they can serve the intended part of local spending, then
 * names all of them in one go. `taken` holds the addresses already in use and grows as shops open.
 */
export function buildBusinesses(
  neighborhoods: Neighborhood[],
  spending: SpendingProfile[],
  vacancies: Vacancy[],
  taken: Set<PooledAddress>,
): Business[] {
  const lostSupermarket = new Set(
    vacancies.filter(({ previousUse }) => previousUse?.toLowerCase().includes("supermarket")).map((v) => v.neighborhoodId),
  );
  const placed: { business: Business & { segment: SegmentId }; address: PooledAddress }[] = [];

  for (const [index, area] of neighborhoods.entries()) {
    const { perHousehold } = spending[index];
    const sizes = SIZE_TILT[fabricOf(area.id)];
    /* Some neighborhoods are better served than others across the board. */
    const strength = Math.exp(random(`strength:${area.id}`).normal() * 0.2);

    for (const category of CATEGORY_IDS) {
      const rng = random(`business:${area.id}:${category}`);
      const pattern = SUPPLY_PATTERNS[area.id]?.[category] ?? 1;
      const noise = Math.exp(rng.normal() * 0.38 - 0.07);
      const target =
        localDemand(category, area, perHousehold[category]) *
        MARKET[category].localShare *
        MARKET[category].supplyLevel *
        pattern *
        strength *
        noise *
        (category === "groceries" && lostSupermarket.has(area.id) ? AFTER_SUPERMARKET_CLOSED : 1);

      let supply = 0;
      for (let count = 1; supply < target * 0.92 && count <= MOST_SHOPS; count++) {
        const options = FORMATS[category]
          .map((option) => ({ option, sales: typicalSales(category, option.segment, option.size) }))
          .filter(({ sales }) => supply + sales <= target * 1.12)
          .map((entry) => {
            const { segment, size, weight } = entry.option;
            const local = CAFE_AREAS.has(area.id) && CAFE_SEGMENTS.has(segment) ? 2.2 : 1;
            return [entry, weight * local * sizes[size] * Math.sqrt(entry.sales)] as const;
          });
        if (options.length === 0) break;
        const { option, sales } = rng.weighted(options);
        const address = chooseAddress(area.id, taken, option, rng);
        if (!address) break;
        taken.add(address);
        supply += sales;
        placed.push({
          address,
          business: {
            id: `${area.id}-${category}-${count}`,
            name: "",
            category,
            segment: option.segment,
            sizeTier: option.size,
            neighborhoodId: area.id,
            lat: address.lat,
            lng: address.lng,
            address: `${address.number} ${address.street}`,
          },
        });
      }
    }
  }

  const nameShop = createNamer();
  for (const { business, address } of random("naming order").shuffle(placed)) {
    business.name = nameShop(
      { segment: business.segment, areaId: business.neighborhoodId, address },
      random(`name:${business.id}`),
    );
  }
  return placed.map(({ business }) => business);
}
