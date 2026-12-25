import type { Vacancy } from "../../src/lib/types";
import { addresses, type PooledAddress } from "./inputs";

interface WrittenVacancy {
  areaId: string;
  /** Street number and street of an address in the pool, which gives the position and the transit. */
  address: string;
  /** What the product must handle here. Printed in docs/DATA.md. */
  why: string;
  details: Omit<Vacancy, "id" | "address" | "neighborhoodId" | "lat" | "lng" | "nearestTransit">;
}

const PLAZA_NOTE = "Commercial residential plaza site. Retail and services are allowed as of right.";

/**
 * Storefronts written by hand, because the demo and the tests lean on them or because the product
 * has to cope with them. Everything else is generated. None of them is a real listing.
 */
export const WRITTEN_VACANCIES: readonly WrittenVacancy[] = [
  {
    areaId: "the-junction",
    address: "2950 Dundas St W",
    why: "The one-minute demo. Coffee is crowded out, a gym does better and a small-format grocery wins.",
    details: {
      sqft: 9_600,
      askingRentPsf: 29,
      additionalRentPsf: 13.25,
      frontageType: "main-street",
      frontageFt: 52,
      condition: "vanilla-box",
      zoning: {
        code: "CR 2.5 (c1.0; r2.5)",
        note: "Commercial residential main street. Retail, food, fitness and clinics are allowed as of right.",
        prohibited: [],
        conditional: [],
      },
      daysVacant: 287,
      previousUse: "Furniture showroom",
      features: ["14 ft ceilings", "Rear loading door off the lane", "52 ft of glass on Dundas"],
    },
  },
  {
    areaId: "the-annex",
    address: "836 Bathurst St",
    why: "A tiny unit. At 240 sq ft every business type is too big for it.",
    details: {
      unit: "Kiosk 1",
      sqft: 240,
      askingRentPsf: 135,
      additionalRentPsf: 31.5,
      frontageType: "transit-concourse",
      frontageFt: 16,
      condition: "vanilla-box",
      zoning: {
        code: "UT 1.0",
        note: "Transit station land. Coffee, takeout and small shops only. A pharmacy needs approval, and gyms, grocery stores, clinics, laundromats and childcare are not allowed.",
        prohibited: ["gym", "grocery", "clinic", "laundromat", "childcare"],
        conditional: ["pharmacy"],
      },
      daysVacant: 96,
      previousUse: "Lottery counter",
      features: ["At the entrance to Bathurst station", "Roll-down shutter in place"],
    },
  },
  {
    areaId: "dorset-park",
    address: "1338 Kennedy Rd",
    why: "A huge unit. No business type can use all 41,800 sq ft, and small ones would be lost in it.",
    details: {
      sqft: 41_800,
      askingRentPsf: 15.5,
      additionalRentPsf: 7.9,
      frontageType: "standalone",
      frontageFt: 214,
      condition: "vanilla-box",
      zoning: { code: "CR 0.5 (c0.5; r0.5) SS3", note: PLAZA_NOTE, prohibited: [], conditional: [] },
      daysVacant: 612,
      previousUse: "Discount department store",
      features: ["Four truck-level docks", "Shared lot for 310 cars", "Landlord will divide in two or three"],
    },
  },
  {
    areaId: "mount-dennis",
    address: "1106 Weston Rd",
    why: "Vacant for more than five years, in a neighborhood with no gym at all.",
    details: {
      sqft: 2_350,
      askingRentPsf: 21,
      additionalRentPsf: 9.4,
      frontageType: "main-street",
      frontageFt: 28,
      condition: "shell",
      zoning: {
        code: "CR 2.5 (c1.0; r2.0) SS2",
        note: "Commercial residential in a heritage district. Uses are open, but signs and storefront changes need a heritage permit.",
        prohibited: [],
        conditional: [],
      },
      daysVacant: 1_934,
      previousUse: "Hardware store",
      features: ["Roof and wiring need work before opening", "Full basement, 7 ft clear"],
    },
  },
  {
    areaId: "roncesvalles",
    address: "295 Roncesvalles Ave",
    why: "Came up this week.",
    details: {
      sqft: 1_180,
      askingRentPsf: 58,
      additionalRentPsf: 19.6,
      frontageType: "main-street",
      frontageFt: 17,
      condition: "vanilla-box",
      zoning: {
        code: "CR 3.0 (c1.0; r2.5) SS2",
        note: "Commercial residential main street. Restaurants and bars are capped at 4,300 sq ft. Other uses are allowed as of right.",
        prohibited: [],
        conditional: [],
      },
      daysVacant: 3,
      previousUse: "Florist",
      features: ["Back on the market this week", "Original tin ceiling", "Rear door to the lane"],
    },
  },
  {
    areaId: "wallace-emerson",
    address: "187 Geary Ave",
    why: "Employment zoning rules out four of the seven business types.",
    details: {
      sqft: 6_400,
      askingRentPsf: 22,
      additionalRentPsf: 7.8,
      frontageType: "side-street",
      frontageFt: 48,
      condition: "vanilla-box",
      zoning: {
        code: "EL 1.0",
        note: "Employment zone. Gyms and laundromats are allowed. Grocery stores, pharmacies, clinics and childcare are not, and a café needs a variance.",
        prohibited: ["grocery", "pharmacy", "clinic", "childcare"],
        conditional: ["coffee"],
      },
      daysVacant: 74,
      previousUse: "Print shop",
      features: ["12 by 14 ft drive-in door", "17 ft clear height", "600 amp, 3-phase power"],
    },
  },
  {
    areaId: "yorkville",
    address: "119 Cumberland St",
    why: "Nothing works at the asking rent, although every business type fits and zoning is open.",
    details: {
      sqft: 3_150,
      askingRentPsf: 225,
      additionalRentPsf: 58,
      frontageType: "main-street",
      frontageFt: 36,
      condition: "vanilla-box",
      zoning: {
        code: "CR 7.8 (c4.5; r7.8) SS1",
        note: "Downtown commercial residential. All retail and services are allowed. Childcare needs approval for outdoor play space.",
        prohibited: [],
        conditional: ["childcare"],
      },
      daysVacant: 533,
      previousUse: "Fashion boutique",
      features: ["36 ft of glass on Cumberland", "15 ft ceilings", "Lower level included"],
    },
  },
  {
    areaId: "financial-district",
    address: "101 King St W",
    why: "An office district, with seventeen workers for every resident.",
    details: {
      unit: "Suite 102",
      sqft: 2_100,
      askingRentPsf: 76,
      additionalRentPsf: 38.5,
      frontageType: "main-street",
      frontageFt: 34,
      condition: "second-generation",
      zoning: {
        code: "CR 12.0 (c8.0; r11.7) SS1",
        note: "Downtown commercial residential. All retail and services are allowed. Childcare needs approval for outdoor play space.",
        prohibited: [],
        conditional: ["childcare"],
      },
      daysVacant: 204,
      previousUse: "Men's clothing store",
      features: ["Entrances from the street and the office lobby", "Door to the underground concourse"],
    },
  },
  {
    areaId: "morningside-heights",
    address: "6545 Steeles Ave E",
    why: "No transit stop within walking distance, so every customer drives.",
    details: {
      sqft: 4_300,
      askingRentPsf: 23,
      additionalRentPsf: 10.6,
      frontageType: "standalone",
      frontageFt: 72,
      condition: "vanilla-box",
      zoning: { code: "CR 0.4 (c0.4; r0.4) SS3", note: PLAZA_NOTE, prohibited: [], conditional: [] },
      daysVacant: 341,
      previousUse: "Garden center",
      features: ["64 parking spaces of its own", "Two driveways on Steeles", "Fenced yard at the rear"],
    },
  },
  {
    areaId: "mimico",
    address: "2549 Lake Shore Blvd W",
    why: "Two storefronts in one building, at the same point on the map.",
    details: {
      unit: "Unit 1",
      sqft: 1_380,
      askingRentPsf: 39,
      additionalRentPsf: 16.4,
      frontageType: "condo-podium",
      frontageFt: 31,
      condition: "shell",
      zoning: {
        code: "CR 4.0 (c2.0; r4.0) SS2",
        note: "Mixed-use tower podium. Retail and services are allowed at grade as of right.",
        prohibited: [],
        conditional: [],
      },
      daysVacant: 226,
      features: ["New building, never occupied", "17 ft ceilings to the slab", "No exhaust shaft, so no cooking"],
    },
  },
  {
    areaId: "mimico",
    address: "2549 Lake Shore Blvd W",
    why: "The larger of the two storefronts in that building.",
    details: {
      unit: "Unit 2",
      sqft: 8_900,
      askingRentPsf: 23,
      additionalRentPsf: 14.2,
      frontageType: "condo-podium",
      frontageFt: 84,
      condition: "shell",
      zoning: {
        code: "CR 4.0 (c2.0; r4.0) SS2",
        note: "Mixed-use tower podium. Retail and services are allowed at grade as of right.",
        prohibited: [],
        conditional: [],
      },
      daysVacant: 226,
      features: ["New building, never occupied", "Loading dock inside the building", "Customer parking for 38 cars below"],
    },
  },
  {
    areaId: "rexdale",
    address: "2055 Kipling Ave",
    why: "Only the required facts are known. There is no frontage, former use or feature to show.",
    details: {
      sqft: 1_640,
      askingRentPsf: 25,
      additionalRentPsf: 12.1,
      frontageType: "plaza",
      condition: "vanilla-box",
      zoning: { code: "CR 1.0 (c1.0; r1.0) SS3", note: PLAZA_NOTE, prohibited: [], conditional: [] },
      daysVacant: 118,
    },
  },
];

/** The pool address a hand-written storefront stands on. */
export function writtenAddress({ areaId, address }: WrittenVacancy): PooledAddress {
  const match = addresses[areaId].find((entry) => `${entry.number} ${entry.street}` === address);
  if (!match) throw new Error(`${address} is not in the address pool of ${areaId}`);
  return match;
}
