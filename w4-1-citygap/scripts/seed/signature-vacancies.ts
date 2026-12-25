import type { Vacancy } from "../../src/lib/types";

/**
 * Storefronts written by hand because demos and tests lean on them. Everything else is generated.
 * Addresses are illustrative. They sit on real blocks but are not live listings.
 */
export const SIGNATURE_VACANCIES: Vacancy[] = [
  {
    /* The 60-second demo: coffee is crowded out, a gym does better, a small grocery wins. */
    id: "2950-dundas-st-w",
    address: "2950 Dundas St W",
    neighborhoodId: "the-junction",
    lat: 43.6656,
    lng: -79.46787,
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
    nearestTransit: {
      name: "Dundas St West and Pacific Ave",
      mode: "bus",
      lines: ["40"],
      distanceM: 70,
      dailyRiders: 900,
    },
    previousUse: "Furniture showroom",
    features: ["14 ft ceilings", "Rear loading door off the lane", "52 ft of glass on Dundas"],
  },
];
