import type { UseId, Zoning } from "../../src/lib/types";
import type { Random } from "./random";

interface ZoningRule {
  codes: readonly string[];
  note: string;
  prohibited?: readonly UseId[];
  conditional?: readonly UseId[];
}

/**
 * Zoning a broker would expect to find at each kind of storefront. The note names every type the
 * rule limits, and `scripts/seed/seed.test.ts` holds it to that. Codes follow the format of
 * Toronto's zoning by-law but do not describe any real lot.
 */
export const ZONING_RULES = {
  mainStreet: {
    codes: ["CR 2.5 (c1.0; r2.5) SS2", "CR 3.0 (c2.0; r2.5) SS2", "CR 2.5 (c2.0; r2.0) SS2", "CR 3.0 (c1.0; r3.0) SS2"],
    note: "Commercial residential main street. Shops, food, fitness, clinics and childcare are allowed as of right.",
  },
  restaurantCap: {
    codes: ["CR 3.0 (c1.0; r2.5) SS2", "CR 2.5 (c1.0; r2.0) SS2"],
    note: "Commercial residential main street. Restaurants and bars are capped at 4,300 sq ft. Other uses are allowed as of right.",
  },
  backsOntoHouses: {
    codes: ["CR 1.0 (c0.8; r0.8) SS2", "CR 2.0 (c1.0; r1.5) SS2", "CR 2.0 (c0.5; r2.0) SS2"],
    note: "Commercial residential strip that backs onto houses. Gyms and childcare need a minor variance.",
    conditional: ["gym", "childcare"],
  },
  heritage: {
    codes: ["CR 2.5 (c1.0; r2.0) SS2", "CR 3.0 (c1.0; r2.5) SS2"],
    note: "Commercial residential in a heritage district. Uses are open, but signs and storefront changes need a heritage permit.",
  },
  localStrip: {
    codes: ["CL 0.5", "CL 1.0"],
    note: "Local commercial strip for everyday shops and services. Grocery stores and gyms need a minor variance.",
    conditional: ["grocery", "gym"],
  },
  plaza: {
    codes: ["CR 1.0 (c1.0; r1.0) SS3", "CR 0.5 (c0.5; r0.5) SS3", "CR 1.5 (c1.0; r1.0) SS3"],
    note: "Commercial residential plaza site. Retail and services are allowed as of right.",
  },
  plazaParkingLimit: {
    codes: ["CR 0.4 (c0.4; r0.4) SS3", "CR 1.0 (c0.5; r1.0) SS3"],
    note: "Commercial residential plaza site at its parking limit. Gyms and childcare need a parking variance.",
    conditional: ["gym", "childcare"],
  },
  towerBase: {
    codes: ["RAC (d1.5)", "RAC (d2.0)"],
    note: "Apartment tower site. Small shops, clinics and services are allowed at grade. Gyms need a minor variance.",
    conditional: ["gym"],
  },
  podium: {
    codes: ["CR 4.0 (c2.0; r4.0) SS2", "CR 6.0 (c1.0; r6.0) SS1", "CR 5.0 (c1.5; r5.0) SS2"],
    note: "Mixed-use tower podium. Retail and services are allowed at grade as of right.",
  },
  podiumNoLaundry: {
    codes: ["CR 6.0 (c2.0; r5.5) SS1", "CR 4.5 (c1.0; r4.5) SS2"],
    note: "Mixed-use tower podium under its own by-law. Laundromats are not a permitted use, and gyms need a noise study.",
    prohibited: ["laundromat"],
    conditional: ["gym"],
  },
  downtown: {
    codes: ["CR 7.8 (c4.5; r7.8) SS1", "CR 12.0 (c8.0; r11.7) SS1", "CR 4.0 (c4.0; r1.5) SS1"],
    note: "Downtown commercial residential. All retail and services are allowed. Childcare needs approval for outdoor play space.",
    conditional: ["childcare"],
  },
  officePark: {
    codes: ["EO 1.5 (e1.5; o1.5)", "EO 2.0 (e1.5; o2.0)"],
    note: "Employment office zone. Grocery stores and childcare are not allowed, and laundromats need a minor variance.",
    prohibited: ["grocery", "childcare"],
    conditional: ["laundromat"],
  },
  employment: {
    codes: ["E 1.0", "E 2.0", "EL 1.0"],
    note: "Employment zone. Gyms and laundromats are allowed. Grocery stores, pharmacies, clinics and childcare are not, and a café needs a variance.",
    prohibited: ["grocery", "pharmacy", "clinic", "childcare"],
    conditional: ["coffee"],
  },
  mall: {
    codes: ["CR 1.5 (c1.5; r1.0) SS3", "CR 2.0 (c2.0; r1.0) SS3"],
    note: "Enclosed shopping mall. Shops, food and clinics are allowed. Childcare and laundromats need city approval.",
    conditional: ["childcare", "laundromat"],
  },
  station: {
    codes: ["UT 1.0"],
    note: "Transit station land. Coffee, takeout and small shops only. A pharmacy needs approval, and gyms, grocery stores, clinics, laundromats and childcare are not allowed.",
    prohibited: ["gym", "grocery", "clinic", "laundromat", "childcare"],
    conditional: ["pharmacy"],
  },
  cornerStore: {
    codes: ["R (d0.6)", "R (d1.0)"],
    note: "Residential street with a long-standing corner store. Shops and a café may continue. Clinics, laundromats and childcare need a variance, and gyms are not allowed.",
    prohibited: ["gym"],
    conditional: ["clinic", "laundromat", "childcare"],
  },
  formerGasStation: {
    codes: ["CR 1.0 (c1.0; r0.5) SS3", "CR 0.5 (c0.5; r0.5) SS3"],
    note: "Former gas station site. Retail and food are allowed. Childcare needs a record of site condition first.",
    conditional: ["childcare"],
  },
  floodPlain: {
    codes: ["CR 2.0 (c2.0; r2.0) SS2", "CR 1.0 (c1.0; r1.0) SS3"],
    note: "Special policy district on the flood plain. Shops, gyms and clinics are allowed at grade, childcare is not.",
    prohibited: ["childcare"],
  },
} satisfies Record<string, ZoningRule>;

export type ZoningRuleId = keyof typeof ZONING_RULES;

export function zoningFor(id: ZoningRuleId, rng: Random): Zoning {
  const rule: ZoningRule = ZONING_RULES[id];
  return {
    code: rng.pick(rule.codes),
    note: rule.note,
    prohibited: [...(rule.prohibited ?? [])],
    conditional: [...(rule.conditional ?? [])],
  };
}
