import type { SegmentId } from "../../types";
import type { Cells } from "../schema";
import { FeedError, isRecord, SkipLog, type FeedAdapter } from "./types";

export interface MapAreaQuery {
  south: number;
  west: number;
  north: number;
  east: number;
}

/** The tags that say what kind of shop a place is, and what CityGap calls it. */
const SEGMENT_BY_TAG: Readonly<Record<string, Readonly<Record<string, SegmentId>>>> = {
  shop: {
    supermarket: "supermarket",
    convenience: "convenience",
    greengrocer: "greengrocer",
    butcher: "specialty-food",
    cheese: "specialty-food",
    deli: "specialty-food",
    farm: "greengrocer",
    health_food: "specialty-food",
    seafood: "specialty-food",
    bakery: "bakery-cafe",
    pastry: "bakery-cafe",
    coffee: "cafe",
    tea: "cafe",
    laundry: "laundromat",
    dry_cleaning: "dry-cleaner",
    tailor: "tailor",
    shoe_repair: "repair",
    hairdresser: "salon",
    beauty: "salon",
    massage: "physio",
    optician: "optical",
    chemist: "pharmacy",
  },
  amenity: {
    cafe: "cafe",
    restaurant: "restaurant",
    fast_food: "takeout",
    food_court: "takeout",
    bar: "bar",
    pub: "bar",
    pharmacy: "pharmacy",
    clinic: "medical",
    doctors: "medical",
    dentist: "dental",
    childcare: "daycare",
    kindergarten: "preschool",
  },
  leisure: {
    fitness_centre: "gym",
    dance: "studio",
    sports_centre: "recreation",
    bowling_alley: "recreation",
  },
  healthcare: {
    clinic: "medical",
    doctor: "medical",
    dentist: "dental",
    physiotherapist: "physio",
    optometrist: "optical",
    pharmacy: "pharmacy",
  },
  craft: { shoemaker: "repair", tailor: "tailor", dressmaker: "tailor" },
};

/** Sports that people do in a studio rather than on machines. */
const STUDIO_SPORTS = /yoga|pilates|dance|barre|cycling|spin/;
const MARTIAL_ARTS = /martial_arts|boxing|karate|judo|taekwondo|aikido|jiu_jitsu|kickboxing/;

function segmentOf(tags: Record<string, unknown>): SegmentId | undefined {
  for (const [key, segments] of Object.entries(SEGMENT_BY_TAG)) {
    const value = tags[key];
    const segment = typeof value === "string" && Object.hasOwn(segments, value) ? segments[value] : undefined;
    if (!segment) continue;
    const sport = String(tags.sport ?? "");
    if (key === "leisure" && MARTIAL_ARTS.test(sport)) return "martial-arts";
    if (segment === "gym" && STUDIO_SPORTS.test(sport)) return "studio";
    if (segment === "salon" && /barber/.test(String(tags.hairdresser ?? tags.name ?? "").toLowerCase())) {
      return "barber";
    }
    return segment;
  }
  return undefined;
}

export const openStreetMap: FeedAdapter<MapAreaQuery> = {
  id: "openstreetmap",
  label: "OpenStreetMap",
  publisher: "OpenStreetMap contributors, through the Overpass API",
  table: "businesses",
  gives: "Name, kind, position and often the address of shops, restaurants, clinics, gyms and daycares, anywhere in Canada.",
  lacks: "Store sizes. Coverage is good downtown and thinner in the suburbs, so check a street you know.",
  licence: {
    name: "Open Database License 1.0",
    url: "https://www.openstreetmap.org/copyright",
    attribution: "© OpenStreetMap contributors",
  },
  documentation: "https://wiki.openstreetmap.org/wiki/Overpass_API",
  tested: "Not checked against the live service. The mapping is tested on an example in its format.",
  example: { south: 43.6625, west: -79.4775, north: 43.6685, east: -79.4595 },

  buildRequest: ({ south, west, north, east }) => {
    const box = [south, west, north, east].join(",");
    const filters = Object.entries(SEGMENT_BY_TAG).map(
      ([key, segments]) => `  nwr["${key}"~"^(${Object.keys(segments).join("|")})$"]["name"](${box});`,
    );
    /* "center" gives buildings a single position, as if they were points. */
    const query = ["[out:json][timeout:60];", "(", ...filters, ");", "out center tags;"].join("\n");
    return {
      method: "POST",
      url: "https://overpass-api.de/api/interpreter",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      answer: "json",
    };
  },

  map: (answer) => {
    if (!isRecord(answer) || !Array.isArray(answer.elements)) {
      throw new FeedError("Overpass did not answer with a list of places.");
    }
    const rows: Cells[] = [];
    const skipped = new SkipLog();
    for (const element of answer.elements) {
      if (!isRecord(element) || !isRecord(element.tags)) continue;
      const { tags } = element;
      const segment = segmentOf(tags);
      const position = isRecord(element.center) ? element.center : element;
      if (!segment) skipped.add("Serves none of the seven categories");
      else if (typeof tags.name !== "string") skipped.add("Has no name");
      else if (typeof position.lat !== "number" || typeof position.lon !== "number") {
        skipped.add("Has no position");
      } else {
        const address = [tags["addr:housenumber"], tags["addr:street"]];
        rows.push({
          id: `osm-${element.type}-${element.id}`,
          name: tags.name,
          category: segment,
          segment,
          size_tier: { supermarket: "large", convenience: "small" }[segment as string],
          lat: position.lat,
          lng: position.lon,
          address: address.every(Boolean) ? address.join(" ") : undefined,
        });
      }
    }
    return { rows, skipped: skipped.list() };
  },
};
