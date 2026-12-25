import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { SEGMENTS } from "../catalog";
import { pointInArea } from "../geo/geometry";
import {
  CATEGORY_IDS,
  FRONTAGE_TYPES,
  SIZE_TIERS,
  TRANSIT_MODES,
  UNIT_CONDITIONS,
  USE_IDS,
  type Vacancy,
} from "../types";
import { loadBuiltInGeometry, loadDemoDataset } from "./demo";

const { dataset, geometry } = loadDemoFromDisk();
const { neighborhoods, spending, businesses, vacancies } = dataset;
const areaIds = new Set(neighborhoods.map(({ id }) => id));

const within = (value: number, min: number, max: number) => value >= min && value <= max;
const duplicates = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);
/** The PDF fonts carry these and nothing else. */
const LATIN_1 = /^[\u0020-\u007e\u00a0-\u00ff]*$/;

/** Neighborhoods the product was asked to include by name. */
const REQUESTED = [
  "Liberty Village", "Leslieville", "The Junction", "Parkdale", "North York Centre", "Scarborough Town Centre",
  "Mimico", "East York", "Willowdale", "Rexdale", "Danforth Village", "Yorkville", "Kensington Market", "Agincourt",
  "Malvern", "Downsview",
];

/** Real operators. A modeled shop must never carry one of these names. */
const REAL_BUSINESSES = [
  "Tim Hortons", "Starbucks", "Second Cup", "Loblaws", "No Frills", "Metro", "Sobeys", "FreshCo", "Food Basics",
  "Longo's", "Farm Boy", "T&T", "Foodland", "Whole Foods", "Shoppers", "Rexall", "Pharmasave", "Guardian", "IDA",
  "Neighbourly Pharmacy", "GoodLife", "Fit4Less", "Planet Fitness", "F45", "Orangetheory", "Anytime Fitness", "KFC",
  "Subway", "McDonald's", "Popeyes", "A&W", "Harvey's", "Swiss Chalet", "Pizza Pizza", "Pizza Nova", "Halibut House",
  "Over Easy", "Sunnyside Grill", "Dark Horse", "Sam James", "Jimmy's", "Balzac's", "Pilot", "Boxcar Social", "Crema",
  "Voodoo Child", "Propeller", "De Mello", "Hale", "Rooster", "Dineen", "Fahrenheit", "Page One", "Reunion", "Quantum",
  "Thor", "Early Bird", "Mallo", "The Good Neighbour", "Outpost", "Arvo", "Te Aro", "Broadview Espresso",
  "Tango Palace", "Red Rocket", "Ezra's Pound", "Manic", "Moonbean", "Jet Fuel", "Nadege", "Estia", "Terroni",
  "Piri Piri Churrasqueira", "Nova Era", "Udupi Palace", "Lahore Tikka House", "Karahi Point", "Karahi Boys",
  "Bamiyan Kabob", "Super Khorak", "Super Arzon", "Paramount", "Adonis", "Arz", "Yummy Market", "Kettleman's",
  "Stockyards", "Tournesol",
];

describe("the demo dataset", () => {
  it("is what the app loads", async () => {
    expect(await loadDemoDataset()).toEqual(dataset);
    expect(Object.keys(await loadBuiltInGeometry())).toEqual(Object.keys(geometry));
  });

  it("covers the neighborhoods that were asked for, and more", () => {
    const names = new Set(neighborhoods.map(({ name }) => name));
    expect(REQUESTED.filter((name) => !names.has(name))).toEqual([]);
    expect(neighborhoods).toHaveLength(112);
    expect(spending).toHaveLength(112);
    expect(within(businesses.length, 2_800, 3_600)).toBe(true);
    expect(within(vacancies.length, 230, 260)).toBe(true);
  });

  it("gives every record its own id, and every shop its own name", () => {
    expect(duplicates(neighborhoods.map(({ id }) => id))).toEqual([]);
    expect(duplicates(neighborhoods.map(({ name }) => name))).toEqual([]);
    expect(duplicates(businesses.map(({ id }) => id))).toEqual([]);
    expect(duplicates(businesses.map(({ name }) => name.toLowerCase()))).toEqual([]);
    expect(duplicates(vacancies.map(({ id }) => id))).toEqual([]);
    expect(duplicates(spending.map(({ neighborhoodId }) => neighborhoodId))).toEqual([]);
  });

  it("only refers to neighborhoods that exist, and leaves none without a storefront", () => {
    const used = [...spending, ...businesses, ...vacancies].map(({ neighborhoodId }) => neighborhoodId);
    expect(used.filter((id) => !areaIds.has(id))).toEqual([]);
    const withStorefronts = new Set(vacancies.map(({ neighborhoodId }) => neighborhoodId));
    expect([...areaIds].filter((id) => !withStorefronts.has(id))).toEqual([]);
  });

  it("puts every point inside its own neighborhood", () => {
    const outside = [...businesses, ...vacancies]
      .filter(({ lng, lat, neighborhoodId }) => !pointInArea([lng, lat], geometry[neighborhoodId]))
      .map(({ id }) => id);
    expect(outside).toEqual([]);
  });

  it("uses only characters the PDF fonts carry", () => {
    const texts = JSON.parse(JSON.stringify([neighborhoods, businesses, vacancies]), (_, value: unknown) =>
      value && typeof value === "object" ? Object.values(value).flat() : value,
    ) as unknown[];
    const odd = texts.flat(3).filter((value) => typeof value === "string" && !LATIN_1.test(value));
    expect(odd).toEqual([]);
  });
});

describe("neighborhood figures", () => {
  it("stay in ranges a Torontonian would accept", () => {
    for (const area of neighborhoods) {
      const label = area.id;
      const ages = Object.values(area.ageMix);
      expect(ages.reduce((sum, share) => sum + share, 0), label).toBeCloseTo(1, 6);
      expect(ages.every((share) => within(share, 0.03, 0.72)), label).toBe(true);
      expect(within(area.population, 3_000, 75_000), label).toBe(true);
      expect(within(area.population / area.households, 1.2, 4.2), label).toBe(true);
      expect(within(area.medianHouseholdIncome, 45_000, 260_000), label).toBe(true);
      expect(within(area.areaSqKm, 0.2, 40), label).toBe(true);
      expect(within(area.transitScore, 0, 100), label).toBe(true);
      expect(within(area.growthRate, -0.05, 0.35), label).toBe(true);
      expect(within(area.renterShare ?? -1, 0, 1), label).toBe(true);
      expect(within(area.onePersonShare ?? -1, 0, 1), label).toBe(true);
      expect(area.daytimeWorkers, label).toBeGreaterThan(0);
    }
  });

  it("describe each place in one sentence of its own", () => {
    const sentences = neighborhoods.map(({ character }) => character ?? "");
    for (const sentence of sentences) {
      const words = sentence.split(/\s+/).length;
      expect(sentence).toMatch(/^[A-Z0-9].*[^.]\.$/);
      expect(within(words, 10, 34), sentence).toBe(true);
      expect(sentence).not.toMatch(/\b(vibrant|bustling|up-and-coming|hidden gem|crime|safe|unsafe|gritty|eclectic)\b/i);
    }
    expect(duplicates(sentences)).toEqual([]);
  });

  it("spend a believable amount on each category", () => {
    for (const { neighborhoodId, perHousehold } of spending) {
      expect(Object.keys(perHousehold).sort(), neighborhoodId).toEqual([...CATEGORY_IDS].sort());
      const total = Object.values(perHousehold).reduce((sum, amount) => sum + amount, 0);
      expect(within(total, 9_000, 30_000), `${neighborhoodId} ${total}`).toBe(true);
    }
  });
});

describe("businesses", () => {
  it("belong to the category of their segment and stand at a full address", () => {
    for (const business of businesses) {
      expect(CATEGORY_IDS, business.id).toContain(business.category);
      expect(SIZE_TIERS, business.id).toContain(business.sizeTier);
      expect(business.segment && SEGMENTS[business.segment].category, business.id).toBe(business.category);
      expect(business.address, business.id).toMatch(/^\d+ .+/);
      expect(within(business.name.length, 3, 48), business.name).toBe(true);
    }
  });

  it("never borrow the name of a real operator", () => {
    const pattern = new RegExp(
      `^(the )?(${REAL_BUSINESSES.map((name) => name.replace(/[&.']/g, "\\$&")).join("|")})( |$)`,
      "i",
    );
    expect(businesses.filter(({ name }) => pattern.test(name)).map(({ name }) => name)).toEqual([]);
  });

  it("carry no placeholder names", () => {
    const placeholders = businesses.filter(({ name }) => /\b(acme|lorem|ipsum|test|sample|example|undefined|null)\b/i.test(name));
    expect(placeholders.map(({ name }) => name)).toEqual([]);
  });
});

describe("vacant storefronts", () => {
  const byId = new Map(vacancies.map((vacancy) => [vacancy.id, vacancy]));

  it("have complete and possible details", () => {
    for (const vacancy of vacancies) {
      const label = vacancy.id;
      expect(within(vacancy.sqft, 200, 45_000), label).toBe(true);
      expect(within(vacancy.askingRentPsf, 10, 240), label).toBe(true);
      expect(within(vacancy.additionalRentPsf, 4, 60), label).toBe(true);
      expect(within(vacancy.daysVacant, 1, 2_000), label).toBe(true);
      expect(FRONTAGE_TYPES, label).toContain(vacancy.frontageType);
      expect(UNIT_CONDITIONS, label).toContain(vacancy.condition);
      expect(vacancy.frontageFt === undefined || within(vacancy.frontageFt, 11, 230), label).toBe(true);
      expect(vacancy.zoning.code.length, label).toBeGreaterThan(1);
      expect(vacancy.zoning.note, label).toMatch(/\.$/);
      expect([...vacancy.zoning.prohibited, ...vacancy.zoning.conditional].every((use) => USE_IDS.includes(use))).toBe(true);
      expect(TRANSIT_MODES, label).toContain(vacancy.nearestTransit.mode);
      expect(vacancy.unit ?? "Unit 1", label).toMatch(/^(Unit|Suite|Kiosk) \d+$/);
    }
  });

  it("list features as fragments the brief can join with full stops", () => {
    const wrong = vacancies.flatMap(({ features = [] }) => features.filter((text) => /[.;]$/.test(text) || text.length > 56));
    expect(wrong).toEqual([]);
  });

  it("have details that agree with each other", () => {
    const wrong: string[] = [];
    const check = (ok: boolean, vacancy: Vacancy, problem: string) => ok || wrong.push(`${vacancy.id}: ${problem}`);
    for (const vacancy of vacancies) {
      const { sqft, zoning, previousUse = "", frontageType, features = [] } = vacancy;
      check(!/supermarket/i.test(previousUse) || sqft >= 10_000, vacancy, "a supermarket that small");
      check(!/^R /.test(zoning.code) || sqft <= 2_500, vacancy, "a corner store that large");
      check(!/^E(L)? /.test(zoning.code) || sqft >= 4_000, vacancy, "a workshop that small");
      check(frontageType !== "transit-concourse" || sqft <= 900, vacancy, "a kiosk that large");
      check(frontageType !== "condo-podium" || !/SS3$/.test(zoning.code), vacancy, "a podium with plaza zoning");
      check(!features.some((text) => /never occupied/.test(text)) || !previousUse, vacancy, "a new unit with a past");
      check(!vacancy.frontageFt || sqft / vacancy.frontageFt >= 15, vacancy, "wider than it is deep");
    }
    expect(wrong).toEqual([]);
  });

  it("include the cases the product has to cope with", () => {
    const get = (id: string) => {
      const vacancy = byId.get(id);
      if (!vacancy) throw new Error(`${id} is missing`);
      return vacancy;
    };
    expect(get("2950-dundas-st-w")).toMatchObject({ address: "2950 Dundas St W", neighborhoodId: "the-junction" });
    expect(get("836-bathurst-st-kiosk-1").sqft).toBeLessThan(450);
    expect(get("1338-kennedy-rd").sqft).toBeGreaterThan(40_000);
    expect(get("1106-weston-rd").daysVacant).toBeGreaterThan(5 * 365);
    expect(get("295-roncesvalles-ave").daysVacant).toBeLessThan(7);
    expect(get("187-geary-ave").zoning.prohibited.length).toBeGreaterThanOrEqual(3);
    expect(get("6545-steeles-ave-e").nearestTransit.mode).toBe("none");
    expect(get("2549-lake-shore-blvd-w-unit-1").lat).toBe(get("2549-lake-shore-blvd-w-unit-2").lat);
    expect(get("2055-kipling-ave")).not.toHaveProperty("features");
    const shops = (areaId: string, category: string) =>
      businesses.filter((business) => business.neighborhoodId === areaId && business.category === category).length;
    expect(shops("mount-dennis", "fitness")).toBe(0);
    expect(shops("highland-creek", "laundry")).toBe(0);
  });
});
