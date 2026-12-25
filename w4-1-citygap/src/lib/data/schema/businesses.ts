import { CATEGORIES, SEGMENTS } from "../../catalog";
import {
  CATEGORY_IDS,
  SEGMENT_IDS,
  type Business,
  type CategoryId,
  type SegmentId,
  type SizeTier,
} from "../../types";
import { slug } from "../text";
import { has, numberOf, textOf, type Cells, type ColumnDef, type TableSchema } from "./types";

/** Other words for a kind of shop, beyond its own label. */
const SEGMENT_WORDS: Record<SegmentId, readonly string[]> = {
  supermarket: ["grocery store", "supermarkets", "large grocery"],
  "small-grocer": ["small grocery", "corner grocer", "grocer"],
  greengrocer: ["produce", "produce shop", "fruit market"],
  "specialty-food": ["butcher", "cheese shop", "deli", "fishmonger", "delicatessen", "seafood", "health food"],
  convenience: ["corner store", "variety store", "milk store"],
  cafe: ["coffee shop", "coffee", "cafes", "tea house"],
  "bakery-cafe": ["bakery", "patisserie", "pastry"],
  restaurant: ["restaurants", "diner", "full service restaurant"],
  takeout: ["fast food", "take out", "takeaway", "food counter", "quick service"],
  bar: ["pub", "bars", "brewery", "tavern"],
  gym: ["fitness center", "health club", "gyms", "fitness club"],
  studio: ["yoga", "pilates", "yoga studio", "spin studio", "dance studio", "dance"],
  "martial-arts": ["karate", "boxing", "martial arts school", "dojo"],
  recreation: ["bowling", "climbing gym", "sports center"],
  medical: ["doctor", "doctors", "walk in clinic", "medical", "medical clinic", "family doctor", "specialist"],
  dental: ["dentist", "dental office", "dentists", "orthodontist"],
  physio: ["physiotherapy clinic", "chiropractor", "massage", "rehab", "physiotherapist"],
  optical: ["optician", "optometrist", "eye care", "eyewear"],
  salon: ["hair salon", "nail salon", "hairdresser", "beauty salon", "beauty", "nails"],
  barber: ["barbershop", "barber shop"],
  spa: ["day spa", "aesthetics"],
  laundromat: ["coin laundry", "laundry", "laundrette"],
  "dry-cleaner": ["dry cleaning", "cleaners", "dry cleaners"],
  tailor: ["alterations", "seamstress"],
  repair: ["shoe repair", "repair shop", "phone repair", "bicycle repair"],
  pharmacy: ["drug store", "drugstore", "chemist", "pharmacies"],
  daycare: ["day care", "childcare", "child care", "childcare centre", "nursery"],
  preschool: ["montessori", "kindergarten"],
  "after-school": ["after school", "after school care", "tutoring"],
};

const CATEGORY_WORDS: Record<CategoryId, readonly string[]> = {
  groceries: ["grocery", "food store", "food retail"],
  restaurants: ["food", "food and drink", "food and beverage", "food service", "eating place", "dining"],
  fitness: ["recreation and fitness", "sports", "wellness"],
  clinics: ["health", "health care", "healthcare", "personal care", "clinic", "personal services"],
  laundry: ["household services"],
  pharmacy: [],
  childcare: ["education and childcare"],
};

const segmentOptions = Object.fromEntries(
  SEGMENT_IDS.map((id) => [id, [SEGMENTS[id].label, ...SEGMENT_WORDS[id]]]),
);

const categoryOptions = Object.fromEntries(
  CATEGORY_IDS.map((id) => [
    id,
    [
      CATEGORIES[id].label,
      CATEGORIES[id].shortLabel,
      ...CATEGORY_WORDS[id],
      ...SEGMENT_IDS.filter((segment) => SEGMENTS[segment].category === id).flatMap((segment) => [
        segment,
        ...segmentOptions[segment],
      ]),
    ],
  ]),
);

const columns: readonly ColumnDef[] = [
  {
    key: "id",
    type: "text",
    example: "junction-01",
    description: "Your own reference for the business.",
    aliases: ["business id", "licence no", "license number", "reference"],
    maxLength: 80,
    fallback: { text: "Made from the name", value: (cells) => slug(textOf(cells, "name")) },
  },
  {
    key: "name",
    type: "text",
    required: true,
    example: "Switchman's Coffee",
    description: "Trading name.",
    aliases: ["business", "business name", "operating name", "store", "store name", "shop", "company", "tenant"],
    maxLength: 80,
  },
  {
    key: "category",
    type: "choice",
    required: true,
    example: "restaurants",
    description: "The spending category the business serves. Everyday words such as “coffee shop” or “dentist” work too.",
    aliases: ["type", "business type", "kind", "sector", "industry", "class"],
    options: categoryOptions,
    hint: "Leave out businesses that serve none of the seven categories, such as banks.",
    fallback: {
      text: "Taken from the segment",
      value: ({ segment }) => (typeof segment === "string" ? SEGMENTS[segment as SegmentId].category : undefined),
    },
  },
  {
    key: "segment",
    type: "choice",
    example: "cafe",
    description: "What kind of shop it is within its category. It decides which new shops it competes with.",
    aliases: ["subcategory", "sub category", "sub type", "subtype", "detail"],
    options: segmentOptions,
    alsoReads: "category",
  },
  {
    key: "size_tier",
    type: "choice",
    example: "small",
    description: "Small, medium or large for its kind. It sets how much spending the shop can serve.",
    aliases: ["size", "scale", "store size"],
    options: {
      small: ["s", "sm", "local"],
      medium: ["m", "med", "average", "mid"],
      large: ["l", "lg", "big", "xl", "anchor"],
    },
    fallback: { text: "medium", value: () => "medium" },
  },
  {
    key: "neighborhood",
    type: "text",
    example: "the-junction",
    description: "Id or name of the neighborhood it is in.",
    aliases: ["neighborhood id", "neighborhood name", "area", "area name", "community"],
    maxLength: 80,
    fallback: { text: "Found from the location", value: () => undefined },
  },
  {
    key: "lat",
    type: "latitude",
    required: true,
    unit: "degrees",
    example: "43.66553",
    description: "Latitude of the front door.",
    aliases: ["latitude", "y"],
  },
  {
    key: "lng",
    type: "longitude",
    required: true,
    unit: "degrees",
    example: "-79.46812",
    description: "Longitude, with its minus sign.",
    aliases: ["longitude", "lon", "long", "x"],
  },
  {
    key: "address",
    type: "text",
    example: "2962 Dundas St W",
    description: "Street address, shown beside the name.",
    aliases: ["street address", "civic address", "location"],
    maxLength: 100,
  },
];

export const BUSINESSES: TableSchema<"businesses"> = {
  id: "businesses",
  label: "Businesses",
  singular: "business",
  plural: "businesses",
  row: "One shop, restaurant or service that is open today.",
  maxRows: 25_000,
  columns,
  toRecord: (cells): Business => ({
    id: textOf(cells, "id"),
    name: textOf(cells, "name"),
    category: textOf(cells, "category") as CategoryId,
    ...(has(cells, "segment") && { segment: textOf(cells, "segment") as SegmentId }),
    sizeTier: textOf(cells, "size_tier") as SizeTier,
    neighborhoodId: textOf(cells, "neighborhood"),
    lat: numberOf(cells, "lat"),
    lng: numberOf(cells, "lng"),
    ...(has(cells, "address") && { address: textOf(cells, "address") }),
  }),
  toCells: (business): Cells => ({
    id: business.id,
    name: business.name,
    category: business.category,
    segment: business.segment,
    size_tier: business.sizeTier,
    neighborhood: business.neighborhoodId,
    lat: business.lat,
    lng: business.lng,
    address: business.address,
  }),
};
