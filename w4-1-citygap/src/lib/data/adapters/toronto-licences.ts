import type { CategoryId, LngLat, SegmentId } from "../../types";
import type { Cells } from "../schema";
import { FeedError, isRecord, SkipLog, type FeedAdapter } from "./types";

export interface LicenceQuery {
  /** Licence category as the City writes it. */
  category: keyof typeof KINDS;
  limit: number;
  offset: number;
  /**
   * The position of a street address. The licence file has none, and the City publishes them
   * separately as "Address Points".
   */
  locate: (address: string, postalCode: string) => LngLat | undefined;
}

type Kind = { category: CategoryId; segment?: SegmentId };

const RESTAURANT: Kind = { category: "restaurants", segment: "restaurant" };
const TAKEOUT: Kind = { category: "restaurants", segment: "takeout" };
const GROCERY: Kind = { category: "groceries" };

/** Words in a trading name that say more than the licence does. The first match counts. */
const NAME_WORDS: readonly [pattern: RegExp, kind: Kind][] = [
  [/\b(DRUG MART|DRUGSTORE|PHARMACY|APOTHECARY)\b/, { category: "pharmacy", segment: "pharmacy" }],
  [/\b(RESTAURANT|BISTRO|CUISINE|DINER|(SUSHI|JUICE|SNACK|SALAD|NOODLE|OYSTER) BAR)\b/, RESTAURANT],
  [/\b(CAFE|CAFFE|COFFEE|ESPRESSO|TEA|ROASTERS?)\b/, { category: "restaurants", segment: "cafe" }],
  [/\b(BAKERY|BAKESHOP|PATISSERIE|PASTRY)\b/, { category: "restaurants", segment: "bakery-cafe" }],
  [/\b(BAR|PUB|TAVERN|TAPROOM|BREWERY|BREWING|LOUNGE)\b/, { category: "restaurants", segment: "bar" }],
  [/\b(PIZZA|SHAWARMA|BURGERS?|GRILL|KITCHEN|ROTI|NOODLES?|CHICKEN|SANDWICH(ES)?|WINGS)\b/, TAKEOUT],
  [/\bSUPERMARKET\b/, { category: "groceries", segment: "supermarket" }],
  [/\b(FRUITS?|PRODUCE)\b/, { category: "groceries", segment: "greengrocer" }],
  [/\b(MEATS?|BUTCHER|FISH|SEAFOOD|CHEESE|DELI)\b/, { category: "groceries", segment: "specialty-food" }],
  [/\b(CONVENIENCE|VARIETY|MINI MART|CORNER STORE|LOTTO|SMOKE)\b/, { category: "groceries", segment: "convenience" }],
  [/\b(GROCER\w*|MARKET|FOODS|FOOD MART)\b/, { category: "groceries", segment: "small-grocer" }],
];

function kindByName(name: string): Kind | undefined {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase();
  return NAME_WORDS.find(([pattern]) => pattern.test(plain))?.[1];
}

/** The licence categories that belong to one of the seven spending categories, and how to read them. */
const KINDS = {
  "EATING OR DRINKING ESTABLISHMENT": (name: string): Kind => {
    const kind = kindByName(name);
    return kind?.category === "restaurants" ? kind : RESTAURANT;
  },
  /* One licence for corner stores, grocers and counters without seats, so the extras decide. */
  "TAKE-OUT OR RETAIL FOOD ESTABLISHMENT": (name: string, endorsements: string): Kind => {
    const servesFood = endorsements.includes("EATING/DRINKING");
    const kind = kindByName(name);
    if (servesFood) return kind?.category === "restaurants" ? kind : TAKEOUT;
    if (kind) return kind;
    return endorsements.includes("CIGARETTES") ? { category: "groceries", segment: "convenience" } : GROCERY;
  },
  "HOLISTIC CENTRE": (): Kind => ({ category: "clinics", segment: "spa" }),
} as const;

/** "MCNICOLL MEAT & FISH II" → "McNicoll Meat & Fish II" */
function fromCapitals(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s(/&.-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(/\bMc(\p{L})/gu, (_, letter: string) => `Mc${letter.toUpperCase()}`)
    .replace(/\b(ii|iii|iv)\b/gi, (numeral) => numeral.toUpperCase())
    .replace(/\s+/g, " ")
    .trim();
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export const torontoLicences: FeedAdapter<LicenceQuery> = {
  id: "toronto-licences",
  label: "Toronto business licenses",
  publisher: "City of Toronto, Municipal Licensing and Standards",
  table: "businesses",
  gives: "Every licensed restaurant, bar, take-out counter, corner store, grocer and holistic center in Toronto, updated daily.",
  lacks: "Positions, which need the City's address points, and any business that needs no license: gyms, clinics, laundromats, pharmacies and daycares.",
  licence: {
    name: "Open Government Licence – Toronto",
    url: "https://open.toronto.ca/open-data-license/",
    attribution: "Contains information licensed under the Open Government Licence – Toronto.",
  },
  documentation:
    "https://open.toronto.ca/dataset/municipal-licensing-and-standards-business-licences-and-permits/",
  tested:
    "Column names, categories and address style were checked against the live portal. The mapping is tested on invented records in its format.",
  example: {
    category: "EATING OR DRINKING ESTABLISHMENT",
    limit: 100,
    offset: 0,
    locate: () => undefined,
  },

  buildRequest: ({ category, limit, offset }) => {
    const url = new URL("https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search");
    url.search = new URLSearchParams({
      resource_id: "169e90ba-3ae0-43dd-8b2f-919e87002f50",
      filters: JSON.stringify({ Category: category }),
      /* The file also names license holders and their phone numbers. Those are never asked for. */
      fields: "Licence No.,Category,Operating Name,Endorsements,Licence Address Line 1,Licence Address Line 3,Cancel Date",
      sort: "Issued desc",
      limit: String(limit),
      offset: String(offset),
    }).toString();
    return { method: "GET", url: url.toString(), headers: { Accept: "application/json" }, answer: "json" };
  },

  map: (answer, { locate }) => {
    const result = isRecord(answer) && answer.success === true ? answer.result : undefined;
    if (!isRecord(result) || !Array.isArray(result.records)) {
      throw new FeedError("The City of Toronto portal did not answer with a list of licences.");
    }
    const rows: Cells[] = [];
    const skipped = new SkipLog();
    for (const record of result.records) {
      if (!isRecord(record)) continue;
      const name = text(record["Operating Name"]);
      const address = text(record["Licence Address Line 1"]);
      const category = text(record.Category);
      if (text(record["Cancel Date"])) skipped.add("The license has ended");
      else if (!Object.hasOwn(KINDS, category)) skipped.add("Serves none of the seven categories");
      else if (!name || !address) skipped.add("Has no name or address");
      else {
        const point = locate(address, text(record["Licence Address Line 3"]));
        if (!point) {
          skipped.add("The address could not be placed on the map");
          continue;
        }
        const kind = KINDS[category as keyof typeof KINDS](name, text(record.Endorsements));
        rows.push({
          id: `licence-${text(record["Licence No."]).toLowerCase()}`,
          name: fromCapitals(name),
          category: kind.category,
          segment: kind.segment,
          lng: point[0],
          lat: point[1],
          /* What follows the comma is a unit, which is already written the way it is printed. */
          address: address.replace(/^[^,]*/, fromCapitals),
        });
      }
    }
    return { rows, skipped: skipped.list() };
  },
};
