import type { Brand, BranchId, Person } from "@/lib/types";

/**
 * Pecatonica Supply Co. is fictional. Phone numbers use the reserved 555-01xx
 * range and email uses the reserved .example domain, so nothing here can reach
 * a real person.
 */
export const DEFAULT_BRAND: Brand = {
  name: "Pecatonica Supply Co.",
  tagline: "Electrical, HVAC and industrial parts",
  address: ["1180 Foundry Street", "Rockford, IL 61104"],
  phone: "815-555-0140",
  email: "quotes@pecatonicasupply.example",
  accent: "#3450b5",
  logo: null,
};

/** Compared field by field: what comes back from storage is never the same object. */
export const isDefaultBrand = (brand: Brand): boolean =>
  (Object.keys(DEFAULT_BRAND) as (keyof Brand)[]).every(
    (field) => JSON.stringify(brand[field]) === JSON.stringify(DEFAULT_BRAND[field]),
  );

export interface Branch {
  id: BranchId;
  city: string;
  state: string;
  phone: string;
  /** State and local sales tax together, where the branch is. */
  salesTax: number;
  /** The state taxes the delivery charge together with the goods, on the seller's own truck too. */
  taxesDelivery: boolean;
}

export const BRANCHES: Branch[] = [
  { id: "RFD", city: "Rockford", state: "IL", phone: "815-555-0140", salesTax: 0.0875, taxesDelivery: false },
  { id: "MSN", city: "Madison", state: "WI", phone: "608-555-0172", salesTax: 0.055, taxesDelivery: true },
  { id: "DBQ", city: "Dubuque", state: "IA", phone: "563-555-0118", salesTax: 0.07, taxesDelivery: false },
];

export const BRANCH_BY_ID = Object.fromEntries(BRANCHES.map((b) => [b.id, b])) as Record<
  BranchId,
  Branch
>;

/** The demo opens signed in as the first person. The menu in the rail switches. */
export const PEOPLE: Person[] = [
  { id: "renee", name: "Renee Kowalczyk", role: "rep", title: "Inside sales", branch: "RFD" },
  { id: "tomas", name: "Tomas Reyes", role: "rep", title: "Inside sales", branch: "MSN" },
  { id: "janelle", name: "Janelle Whitaker", role: "rep", title: "Inside sales", branch: "DBQ" },
  { id: "dale", name: "Dale Brandt", role: "manager", title: "Branch manager", branch: "RFD" },
];

export const PERSON_BY_ID = Object.fromEntries(PEOPLE.map((p) => [p.id, p])) as Record<
  string,
  Person
>;

/** Freight rules, printed on the quote so there are no surprises. */
export const FREIGHT = {
  /** Our truck is free at or above this subtotal. */
  freeOver: 750,
  truck: 35,
  rush: 65,
};

/** Days a quote stands before prices need another look. */
export const QUOTE_VALID_DAYS = 30;
