import type { NearestTransit, Vacancy } from "../../../src/lib/types";
import type { StreetId } from "./streets";

/** Written by hand and invented. None of them is a listing. */
export interface HamiltonUnit
  extends Omit<Vacancy, "id" | "address" | "neighborhoodId" | "lat" | "lng" | "nearestTransit"> {
  areaId: string;
  houseNumber: number;
  street: StreetId;
  transit: readonly [stop: string, routes: string[], meters: number, dailyRiders: number, mode?: NearestTransit["mode"]];
}

const zoning = (
  code: string,
  note: string,
  { prohibited = [], conditional = [] }: Partial<Pick<Vacancy["zoning"], "prohibited" | "conditional">> = {},
): Vacancy["zoning"] => ({ code, note, prohibited, conditional });

/* Codes follow the format of Hamilton's zoning by-law but do not describe any real lot. */
const DOWNTOWN = zoning("D2", "Downtown mixed use on a pedestrian street. All retail and services are allowed at grade.");
const PEDESTRIAN = zoning(
  "C5a",
  "Mixed use on a pedestrian street. Shops, food, clinics and fitness are allowed. Childcare needs approval for outdoor play space.",
  { conditional: ["childcare"] },
);
const NEIGHBORHOOD = zoning(
  "C2",
  "Neighborhood commercial. Shops and services for the blocks around are allowed. Gyms need a minor variance.",
  { conditional: ["gym"] },
);
const ARTERIAL = zoning("C6", "District commercial with parking in front. Retail and services are allowed as of right.");
const RESIDENTIAL = zoning(
  "R1a",
  "Residential street with a long-standing corner store. Shops and a café may continue. Clinics, laundromats and childcare need a variance, and gyms are not allowed.",
  { prohibited: ["gym"], conditional: ["clinic", "laundromat", "childcare"] },
);

export const HAMILTON_UNITS: readonly HamiltonUnit[] = [
  {
    areaId: "downtown-hamilton", houseNumber: 154, street: "King St E",
    sqft: 7_800, askingRentPsf: 18, additionalRentPsf: 9.5,
    frontageType: "main-street", frontageFt: 48, condition: "vanilla-box", zoning: DOWNTOWN,
    daysVacant: 402, previousUse: "Discount clothing store",
    features: ["48 ft of glass on King", "Rear loading off the alley", "16 ft ceilings"],
    transit: ["King at Walnut", ["1", "5", "10"], 60, 6_200],
  },
  {
    areaId: "downtown-hamilton", houseNumber: 52, street: "King William St",
    sqft: 1_650, askingRentPsf: 27, additionalRentPsf: 10.75,
    frontageType: "main-street", frontageFt: 21, condition: "second-generation", zoning: DOWNTOWN,
    daysVacant: 74, previousUse: "Wine bar",
    features: ["Kitchen exhaust in place", "Patio licensed for 24 seats"],
    transit: ["James at King William", ["2", "4", "20"], 190, 5_400],
  },
  {
    areaId: "downtown-hamilton", houseNumber: 110, street: "King St W", unit: "Unit 6",
    sqft: 2_900, askingRentPsf: 24, additionalRentPsf: 14.5,
    frontageType: "condo-podium", frontageFt: 36, condition: "shell",
    zoning: zoning("D1", "Downtown tower podium. Retail and services are allowed at grade. Laundromats are not a permitted use.", { prohibited: ["laundromat"] }),
    daysVacant: 238, previousUse: "Never occupied",
    features: ["New building, 311 units above", "Tenant allowance offered"],
    transit: ["MacNab terminal", ["1", "8", "27", "33"], 210, 9_100],
  },
  {
    areaId: "james-north", houseNumber: 268, street: "James St N",
    sqft: 1_420, askingRentPsf: 29, additionalRentPsf: 9.25,
    frontageType: "main-street", frontageFt: 19, condition: "second-generation", zoning: PEDESTRIAN,
    daysVacant: 41, previousUse: "Art gallery",
    features: ["Tin ceiling", "Full basement"],
    transit: ["West Harbour GO", ["Lakeshore West"], 260, 1_900, "rail"],
  },
  {
    areaId: "james-north", houseNumber: 366, street: "James St N",
    sqft: 3_600, askingRentPsf: 25, additionalRentPsf: 8.75,
    frontageType: "corner", frontageFt: 64, condition: "vanilla-box", zoning: PEDESTRIAN,
    daysVacant: 155, previousUse: "Appliance store",
    features: ["Windows on two sides", "Drive-in door at the rear"],
    transit: ["West Harbour GO", ["Lakeshore West"], 170, 1_900, "rail"],
  },
  {
    areaId: "durand", houseNumber: 155, street: "James St S",
    sqft: 2_250, askingRentPsf: 25.5, additionalRentPsf: 11,
    frontageType: "main-street", frontageFt: 28, condition: "turnkey", zoning: DOWNTOWN,
    daysVacant: 63, previousUse: "Travel agency",
    features: ["Six private rooms built out", "Hamilton GO Centre around the corner"],
    transit: ["Hamilton GO Centre", ["Lakeshore West", "16", "18"], 240, 4_300, "rail"],
  },
  {
    areaId: "durand", houseNumber: 97, street: "Charlton Ave W",
    sqft: 780, askingRentPsf: 21, additionalRentPsf: 7.5,
    frontageType: "corner", frontageFt: 22, condition: "second-generation", zoning: RESIDENTIAL,
    daysVacant: 118, previousUse: "Corner store",
    features: ["Walk-in cooler in place"],
    transit: ["Charlton at Bay", ["6", "7"], 90, 800],
  },
  {
    areaId: "locke-street", houseNumber: 194, street: "Locke St S",
    sqft: 1_180, askingRentPsf: 37, additionalRentPsf: 10.5,
    frontageType: "main-street", frontageFt: 18, condition: "second-generation", zoning: PEDESTRIAN,
    daysVacant: 26, previousUse: "Café",
    features: ["Espresso plumbing and venting in place", "Back patio"],
    transit: ["Locke at Main", ["7", "10", "51"], 420, 2_100],
  },
  {
    areaId: "locke-street", houseNumber: 302, street: "Locke St S",
    sqft: 2_700, askingRentPsf: 31, additionalRentPsf: 9.75,
    frontageType: "main-street", frontageFt: 33, condition: "vanilla-box", zoning: PEDESTRIAN,
    daysVacant: 131, previousUse: "Home decor store",
    features: ["Four parking spaces behind the building"],
    transit: ["Aberdeen at Locke", ["6"], 310, 600],
  },
  {
    areaId: "strathcona", houseNumber: 457, street: "King St W",
    sqft: 5_200, askingRentPsf: 19, additionalRentPsf: 8,
    frontageType: "standalone", frontageFt: 70, condition: "shell", zoning: ARTERIAL,
    daysVacant: 520, previousUse: "Auto parts store",
    features: ["Own lot with 18 spaces", "14 ft clear height"],
    transit: ["King at Dundurn", ["1", "5", "10", "51"], 150, 4_800],
  },
  {
    areaId: "westdale", houseNumber: 1033, street: "King St W",
    sqft: 1_340, askingRentPsf: 34, additionalRentPsf: 11.25,
    frontageType: "main-street", frontageFt: 20, condition: "second-generation", zoning: PEDESTRIAN,
    daysVacant: 52, previousUse: "Shoe store",
    features: ["Between the cinema and the library branch"],
    transit: ["King at Sterling", ["5", "10", "51"], 80, 3_700],
  },
  {
    areaId: "ainslie-wood", houseNumber: 1510, street: "Main St W", unit: "Unit 4",
    sqft: 4_100, askingRentPsf: 26, additionalRentPsf: 10,
    frontageType: "plaza", frontageFt: 44, condition: "vanilla-box", zoning: ARTERIAL,
    daysVacant: 206, previousUse: "Video game lounge",
    features: ["Shared lot for 55 cars", "Pylon sign"],
    transit: ["Main at Emerson", ["5", "10", "51"], 230, 3_900],
  },
  {
    areaId: "barton-village", houseNumber: 420, street: "Barton St E",
    sqft: 2_050, askingRentPsf: 13, additionalRentPsf: 5.75,
    frontageType: "main-street", frontageFt: 24, condition: "shell", zoning: NEIGHBORHOOD,
    daysVacant: 1_140, previousUse: "Television repair shop",
    features: ["Apartment above, rented", "City facade grant approved"],
    transit: ["Barton at Wentworth", ["2", "12"], 70, 3_100],
  },
  {
    areaId: "barton-village", houseNumber: 585, street: "Barton St E",
    sqft: 11_200, askingRentPsf: 12.5, additionalRentPsf: 5.25,
    frontageType: "standalone", frontageFt: 96, condition: "vanilla-box", zoning: ARTERIAL,
    daysVacant: 688, previousUse: "Furniture liquidation store",
    features: ["Two dock doors", "Parking for 34 cars"],
    transit: ["Barton at Sherman", ["2"], 120, 2_800],
  },
  {
    areaId: "ottawa-street", houseNumber: 199, street: "Ottawa St N",
    sqft: 3_150, askingRentPsf: 19.5, additionalRentPsf: 7,
    frontageType: "main-street", frontageFt: 40, condition: "vanilla-box", zoning: PEDESTRIAN,
    daysVacant: 167, previousUse: "Fabric store",
    features: ["40 ft of display windows", "Market parking behind"],
    transit: ["Cannon at Ottawa", ["3", "41"], 260, 1_700],
  },
  {
    areaId: "ottawa-street", houseNumber: 1220, street: "Main St E",
    sqft: 1_900, askingRentPsf: 17, additionalRentPsf: 7.25,
    frontageType: "corner", frontageFt: 52, condition: "second-generation", zoning: NEIGHBORHOOD,
    daysVacant: 88, previousUse: "Dry cleaner",
    features: ["Floor drains and three-phase power"],
    transit: ["Main at Ottawa", ["1", "5", "10"], 110, 4_100],
  },
  {
    areaId: "concession-street", houseNumber: 575, street: "Concession St",
    sqft: 1_560, askingRentPsf: 20, additionalRentPsf: 7.5,
    frontageType: "main-street", frontageFt: 23, condition: "vanilla-box", zoning: PEDESTRIAN,
    daysVacant: 94, previousUse: "Record store",
    features: ["City lot across the street"],
    transit: ["Concession at Upper Wentworth", ["25", "26"], 180, 1_500],
  },
  {
    areaId: "upper-james", houseNumber: 760, street: "Upper James St", unit: "Unit 2",
    sqft: 21_400, askingRentPsf: 16.5, additionalRentPsf: 7.75,
    frontageType: "plaza", frontageFt: 128, condition: "vanilla-box", zoning: ARTERIAL,
    daysVacant: 335, previousUse: "Office supply store",
    features: ["Parking for 140 cars", "Two truck-level docks", "Landlord will divide"],
    transit: ["Upper James at Mohawk", ["20", "27", "41"], 280, 3_300],
  },
  {
    areaId: "upper-james", houseNumber: 894, street: "Upper James St", unit: "Unit 11",
    sqft: 1_750, askingRentPsf: 28, additionalRentPsf: 11.5,
    frontageType: "plaza", frontageFt: 25, condition: "turnkey", zoning: ARTERIAL,
    daysVacant: 37, previousUse: "Tax preparation office",
    features: ["End unit", "Four offices and a reception desk stay"],
    transit: ["Upper James at Mohawk", ["20", "27", "41"], 350, 3_300],
  },
  {
    areaId: "dundas-village", houseNumber: 83, street: "Dundas King St W",
    sqft: 1_480, askingRentPsf: 32, additionalRentPsf: 9,
    frontageType: "main-street", frontageFt: 22, condition: "second-generation", zoning: PEDESTRIAN,
    daysVacant: 58, previousUse: "Bookstore",
    features: ["Original storefront, restored", "Village parking behind"],
    transit: ["King at Sydenham", ["5", "52"], 100, 900],
  },
];
