/**
 * Builds the modeled demo dataset. Run `npm run seed` after changing any input.
 * The output is deterministic: the same inputs always write the same files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { ASSUMPTIONS, businessCapacity, incomeAdjustment } from "../../src/lib/engine";
import { annualWorkerSpend } from "../../src/lib/engine/assumptions";
import {
  CATEGORY_IDS,
  type Business,
  type CategoryId,
  type FrontageType,
  type Neighborhood,
  type SegmentId,
  type SizeTier,
  type SpendingProfile,
  type UnitCondition,
  type UseId,
  type Vacancy,
  type Zoning,
} from "../../src/lib/types";
import { AREA_INPUTS } from "./area-inputs";
import { addresses, calibration, shapes, type PooledAddress } from "./inputs";
import { random, type Random } from "./random";
import { SIGNATURE_VACANCIES } from "./signature-vacancies";
import { CAFE_AREAS, SUPPLY_PATTERNS } from "./supply-patterns";

const round = (value: number, step: number) => Math.round(value / step) * step;
const share = (value: number) => Math.round(value * 1000) / 1000;

/* -------------------------------------------------------------------------- */
/* Neighborhoods and spending                                                 */
/* -------------------------------------------------------------------------- */

const neighborhoods: Neighborhood[] = shapes.map((shape) => {
  const base = calibration[shape.id];
  const inputs = AREA_INPUTS[shape.id];
  const age = {
    under15: share(base.age.under15),
    youth15to24: share(base.age.youth15to24),
    adult25to44: share(base.age.adult25to44),
    adult45to64: share(base.age.adult45to64),
    senior65plus: 0,
  };
  age.senior65plus = share(1 - age.under15 - age.youth15to24 - age.adult25to44 - age.adult45to64);
  return {
    id: shape.id,
    name: shape.name,
    district: shape.district,
    centroid: shape.centroid,
    areaSqKm: Math.round(shape.areaKm2 * 100) / 100,
    population: round(base.pop, 10),
    households: round(base.hh, 10),
    medianHouseholdIncome: round(base.medianIncome, 500),
    ageMix: age,
    householdSize: Math.round((base.pop / base.hh) * 100) / 100,
    daytimeWorkers: inputs.workers,
    transitScore: Math.round(base.transitScore),
    growthRate: inputs.growth,
    renterShare: Math.round(base.renterShare * 100) / 100,
    onePersonShare: Math.round(base.onePersonShare * 100) / 100,
  };
});

/** Household make-up moves spending before income does. */
const spending: SpendingProfile[] = neighborhoods.map((area) => {
  const under5 = calibration[area.id].age.under5;
  const size = area.householdSize / 2.4;
  const young = area.ageMix.adult25to44 / 0.32;
  const senior = area.ageMix.senior65plus / 0.17;
  const factors: Record<CategoryId, number> = {
    groceries: 0.45 + 0.55 * size,
    restaurants: 0.62 + 0.38 * young,
    fitness: 0.58 + 0.42 * young,
    clinics: 0.7 + 0.3 * senior,
    laundry: 0.55 + 0.45 * ((area.renterShare ?? 0.48) / 0.48),
    pharmacy: 0.55 + 0.45 * senior,
    childcare: 0.12 + 0.88 * ((under5 * area.householdSize) / 0.11),
  };
  return {
    neighborhoodId: area.id,
    perHousehold: Object.fromEntries(
      CATEGORY_IDS.map((category) => [
        category,
        round(ASSUMPTIONS.categories[category].defaultSpend * factors[category], 10),
      ]),
    ) as Record<CategoryId, number>,
  };
});

/* -------------------------------------------------------------------------- */
/* Businesses                                                                 */
/* -------------------------------------------------------------------------- */

/** Average share of local demand that existing shops can serve. */
const SUPPLY_LEVEL: Record<CategoryId, number> = {
  groceries: 0.78,
  restaurants: 0.84,
  fitness: 0.66,
  clinics: 0.72,
  laundry: 0.66,
  pharmacy: 0.72,
  childcare: 0.62,
};

const FORMATS: Record<CategoryId, (readonly [readonly [SegmentId, SizeTier], number])[]> = {
  groceries: [
    [["supermarket", "large"], 0.24],
    [["supermarket", "medium"], 0.22],
    [["small-grocer", "medium"], 0.12],
    [["small-grocer", "small"], 0.13],
    [["greengrocer", "small"], 0.1],
    [["specialty-food", "small"], 0.11],
    [["convenience", "small"], 0.08],
  ],
  restaurants: [
    [["cafe", "small"], 0.26],
    [["cafe", "medium"], 0.12],
    [["bakery-cafe", "small"], 0.09],
    [["restaurant", "small"], 0.2],
    [["restaurant", "medium"], 0.24],
    [["restaurant", "large"], 0.09],
    [["takeout", "small"], 0.1],
    [["bar", "medium"], 0.08],
  ],
  fitness: [
    [["gym", "large"], 0.16],
    [["gym", "medium"], 0.28],
    [["studio", "small"], 0.28],
    [["martial-arts", "small"], 0.14],
    [["recreation", "medium"], 0.14],
  ],
  clinics: [
    [["medical", "medium"], 0.2],
    [["medical", "large"], 0.06],
    [["dental", "medium"], 0.18],
    [["physio", "small"], 0.14],
    [["optical", "small"], 0.1],
    [["salon", "small"], 0.16],
    [["barber", "small"], 0.08],
    [["spa", "medium"], 0.08],
  ],
  laundry: [
    [["laundromat", "small"], 0.2],
    [["laundromat", "medium"], 0.28],
    [["dry-cleaner", "small"], 0.22],
    [["tailor", "small"], 0.12],
    [["repair", "medium"], 0.18],
  ],
  pharmacy: [
    [["pharmacy", "small"], 0.42],
    [["pharmacy", "medium"], 0.38],
    [["pharmacy", "large"], 0.2],
  ],
  childcare: [
    [["daycare", "small"], 0.22],
    [["daycare", "medium"], 0.34],
    [["daycare", "large"], 0.14],
    [["preschool", "small"], 0.18],
    [["after-school", "medium"], 0.12],
  ],
};

const KIND: Record<SegmentId, readonly string[]> = {
  supermarket: ["Fresh Market", "Food Hall", "Marketplace"],
  "small-grocer": ["Grocer", "Food Shop", "Pantry"],
  greengrocer: ["Fruit Market", "Produce"],
  "specialty-food": ["Fine Foods", "Butcher", "Cheese Shop"],
  convenience: ["Variety", "Corner Store"],
  cafe: ["Coffee", "Espresso Bar", "Coffee Roasters"],
  "bakery-cafe": ["Bakery", "Bakehouse"],
  restaurant: ["Kitchen", "Grill", "Table", "Noodle House"],
  takeout: ["Roti Shop", "Shawarma", "Pizza"],
  bar: ["Tavern", "Public House"],
  gym: ["Athletic Club", "Strength", "Fitness"],
  studio: ["Yoga", "Pilates", "Spin Studio"],
  "martial-arts": ["Jiu-Jitsu", "Boxing Club"],
  recreation: ["Climbing", "Badminton Centre"],
  medical: ["Medical Centre", "Family Health"],
  dental: ["Dental", "Dentistry"],
  physio: ["Physiotherapy", "Rehab"],
  optical: ["Optical", "Eye Care"],
  salon: ["Hair Studio", "Nail Bar"],
  barber: ["Barbershop"],
  spa: ["Spa", "Bathhouse"],
  laundromat: ["Coin Laundry", "Wash House"],
  "dry-cleaner": ["Cleaners"],
  tailor: ["Tailoring", "Alterations"],
  repair: ["Shoe Repair", "Appliance Repair"],
  pharmacy: ["Pharmacy", "Drug Mart"],
  daycare: ["Child Care Centre", "Early Learning"],
  preschool: ["Montessori", "Preschool"],
  "after-school": ["After School Club"],
};

const usedNames = new Set<string>();

function nameFor(rng: Random, segment: SegmentId, address: PooledAddress, areaName: string): string {
  const street = address.street.replace(/ (St|Ave|Rd|Blvd|Dr|Cres|Pkwy|Way|Trl|Crt|Gdns)( [EWNS])?$/, "");
  for (let attempt = 0; attempt < 12; attempt++) {
    const lead = rng.pick([street, areaName, `${street} ${rng.pick(["Village", "Corner", "Park", "Hill"])}`]);
    const name = `${lead} ${rng.pick(KIND[segment])}`;
    if (!usedNames.has(name)) {
      usedNames.add(name);
      return name;
    }
  }
  const name = `${address.number} ${street} ${rng.pick(KIND[segment])}`;
  usedNames.add(name);
  return name;
}

const businesses: Business[] = [];
const takenAddresses = new Set<string>();
const addressKey = (address: PooledAddress) => `${address.number} ${address.street}`;
for (const vacancy of SIGNATURE_VACANCIES) takenAddresses.add(vacancy.address);

const CAFE_SEGMENTS = new Set<SegmentId>(["cafe", "bakery-cafe"]);

for (const area of neighborhoods) {
  const perHousehold = spending.find((row) => row.neighborhoodId === area.id)!.perHousehold;
  const pool = random(`pool:${area.id}`).shuffle(addresses[area.id]);
  const strength = Math.exp(random(`strength:${area.id}`).normal() * 0.2);
  for (const category of CATEGORY_IDS) {
    const rng = random(`business:${area.id}:${category}`);
    const settings = ASSUMPTIONS.categories[category];
    const demand =
      area.households *
        perHousehold[category] *
        incomeAdjustment(area.medianHouseholdIncome, category, ASSUMPTIONS) +
      (category === "restaurants" ? area.daytimeWorkers * annualWorkerSpend() : 0);
    const target =
      demand *
      settings.localShare *
      SUPPLY_LEVEL[category] *
      (SUPPLY_PATTERNS[area.id]?.[category] ?? 1) *
      strength *
      Math.exp(rng.normal() * 0.38 - 0.07);
    let supply = 0;
    let count = 0;
    for (let guard = 0; supply < target * 0.92 && guard < 90; guard++) {
      const fits = FORMATS[category]
        .map(([format, weight]) => {
          const capacity = businessCapacity(
            { category, segment: format[0], sizeTier: format[1] } as Business,
            ASSUMPTIONS,
          );
          const local = CAFE_AREAS.has(area.id) && CAFE_SEGMENTS.has(format[0]) ? 2.2 : 1;
          return [{ format, capacity }, weight * local * Math.sqrt(capacity)] as const;
        })
        .filter(([{ capacity }]) => supply + capacity <= target * 1.12);
      if (fits.length === 0) break;
      const {
        format: [segment, sizeTier],
        capacity,
      } = rng.weighted(fits);
      const address = pool.find(
        (candidate) =>
          !takenAddresses.has(addressKey(candidate)) &&
          (sizeTier !== "large" || candidate.road !== "local"),
      );
      if (!address) break;
      takenAddresses.add(addressKey(address));
      supply += capacity;
      businesses.push({
        id: `${area.id}-${category}-${++count}`,
        name: nameFor(rng, segment, address, area.name),
        category,
        segment,
        sizeTier,
        neighborhoodId: area.id,
        lat: address.lat,
        lng: address.lng,
        address: addressKey(address),
      });
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Vacancies                                                                  */
/* -------------------------------------------------------------------------- */

const ZONING: readonly (readonly [Zoning, number])[] = [
  [
    {
      code: "CR 2.5 (c2.0; r2.0)",
      note: "Commercial residential. Retail and service uses at grade are allowed as of right.",
      prohibited: [],
      conditional: [],
    },
    0.62,
  ],
  [
    {
      code: "CR 1.0 (c0.8; r0.8)",
      note: "Commercial residential near homes. Gyms and childcare need a minor variance.",
      prohibited: [],
      conditional: ["gym", "childcare"],
    },
    0.2,
  ],
  [
    {
      code: "EO 1.5",
      note: "Employment office zone. Large retail and childcare are not allowed.",
      prohibited: ["grocery", "childcare"],
      conditional: ["laundromat"],
    },
    0.1,
  ],
  [
    {
      code: "CL 0.5",
      note: "Local commercial strip. No use may exceed 5,000 sq ft without approval.",
      prohibited: [],
      conditional: ["grocery", "gym"],
    },
    0.08,
  ],
];

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const vacancies: Vacancy[] = [...SIGNATURE_VACANCIES];
for (const area of neighborhoods) {
  const rng = random(`vacancy:${area.id}`);
  const count = rng.weighted([
    [1, 0.24],
    [2, 0.42],
    [3, 0.24],
    [4, 0.1],
  ] as const);
  const pool = rng
    .shuffle(addresses[area.id])
    .filter((address) => address.road !== "local" && !takenAddresses.has(addressKey(address)));
  for (const address of pool.slice(0, count)) {
    takenAddresses.add(addressKey(address));
    const sqft = rng.weighted([
      [round(rng.between(620, 1_900), 10), 0.36],
      [round(rng.between(1_900, 4_200), 25), 0.28],
      [round(rng.between(4_200, 9_800), 50), 0.22],
      [round(rng.between(9_800, 24_000), 100), 0.14],
    ]);
    const sizeDiscount = sqft > 10_000 ? 0.66 : sqft > 5_000 ? 0.78 : sqft > 2_500 ? 0.92 : 1.05;
    const base = AREA_INPUTS[area.id].rent * sizeDiscount * rng.between(0.86, 1.18);
    vacancies.push({
      id: slug(addressKey(address)),
      address: addressKey(address),
      neighborhoodId: area.id,
      lat: address.lat,
      lng: address.lng,
      sqft,
      askingRentPsf: round(base, 0.5),
      additionalRentPsf: round(8 + base * rng.between(0.18, 0.28), 0.25),
      frontageType: rng.weighted<FrontageType>([
        ["main-street", 0.46],
        ["corner", 0.16],
        ["plaza", 0.18],
        ["condo-podium", 0.12],
        ["side-street", 0.08],
      ]),
      frontageFt: round(Math.min(120, 12 + Math.sqrt(sqft) * rng.between(0.35, 0.6)), 1),
      condition: rng.weighted<UnitCondition>([
        ["vanilla-box", 0.36],
        ["second-generation", 0.38],
        ["shell", 0.2],
        ["turnkey", 0.06],
      ]),
      zoning: rng.weighted(ZONING),
      daysVacant: Math.round(Math.exp(rng.between(Math.log(18), Math.log(900)))),
      nearestTransit: address.transit,
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Output                                                                     */
/* -------------------------------------------------------------------------- */

const out = new URL("../../src/data/demo/", import.meta.url);
mkdirSync(out, { recursive: true });
/** One record per line, so a diff shows exactly which records changed. */
const write = (file: string, rows: unknown[]) =>
  writeFileSync(new URL(file, out), `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
write("neighborhoods.json", neighborhoods);
write("spending.json", spending);
write("businesses.json", businesses);
write("vacancies.json", vacancies);

const ids = new Set(vacancies.map((vacancy) => vacancy.id));
if (ids.size !== vacancies.length) throw new Error("Two vacancies share an id");

const permitted = vacancies.reduce<Record<UseId, number>>(
  (counts, vacancy) => {
    for (const use of vacancy.zoning.prohibited) counts[use] = (counts[use] ?? 0) + 1;
    return counts;
  },
  {} as Record<UseId, number>,
);
console.log(
  `${neighborhoods.length} neighborhoods, ${businesses.length} businesses, ${vacancies.length} vacancies`,
);
console.log("Vacancies where zoning rules a use out:", permitted);
