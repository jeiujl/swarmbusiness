import { CATEGORY_IDS } from "@/server/domain";
import type { Brand, Customer, MarginRules, Person, Sku } from "@/lib/types";

/**
 * A distributor small enough to work out in your head. The demo's catalog grows
 * and changes; these tests should not notice.
 */

export const BREAKER: Sku = {
  id: "SQD-QO120",
  mpn: "QO120",
  brand: "Square D",
  description: "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO",
  kind: "breaker",
  category: "breakers",
  attrs: { amps: 20, poles: 1, volts: "120/240", family: "QO" },
  uom: "EA",
  cost: 6,
  list: 15,
  stock: { RFD: 100, MSN: 40, DBQ: 10 },
  leadDays: 5,
  aliases: ["single pole 20 qo"],
  subs: [],
  replaces: [],
};

export const DOUBLE_BREAKER: Sku = {
  ...BREAKER,
  id: "SQD-QO230",
  mpn: "QO230",
  description: "BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO",
  attrs: { amps: 30, poles: 2, volts: "120/240", family: "QO" },
  cost: 14,
  list: 38,
  stock: { RFD: 25, MSN: 0, DBQ: 5 },
  aliases: [],
};

export const CAPACITOR: Sku = {
  id: "TIT-TRCFD455",
  mpn: "TRCFD455",
  brand: "Titan",
  description: "CAPACITOR RUN DUAL 45/5 MFD 440V ROUND",
  kind: "run capacitor",
  category: "capacitors",
  attrs: { mfd: "45/5", volts: "440", shape: "round" },
  uom: "EA",
  cost: 9.25,
  list: 31.4,
  stock: { RFD: 60, MSN: 12, DBQ: 0 },
  leadDays: 7,
  aliases: ["45/5 round cap"],
  subs: [],
  replaces: [{ brand: "Packard", mpn: "PRCFD455" }],
};

/** Out of stock everywhere, with something that can stand in for it. */
export const SCARCE_CAPACITOR: Sku = {
  ...CAPACITOR,
  id: "GEN-97F9895",
  mpn: "97F9895",
  brand: "Genteq",
  cost: 11,
  list: 36,
  stock: { RFD: 0, MSN: 0, DBQ: 0 },
  leadDays: 21,
  aliases: [],
  subs: [{ skuId: "TIT-TRCFD455", grade: "direct", note: "Same rating and can. Terminals are in the same place." }],
  replaces: [],
};

export const WIRE: Sku = {
  id: "SOU-22964158",
  mpn: "22964158",
  brand: "Southwire",
  description: "WIRE THHN 12 AWG STRANDED BLACK 500FT REEL",
  kind: "building wire",
  category: "wire",
  attrs: { awg: "12", stranding: "stranded", color: "black", lengthFt: 500 },
  uom: "RL",
  pack: { qty: 500, unit: "FT", label: "500 ft reel" },
  cost: 71.5,
  list: 160,
  stock: { RFD: 14, MSN: 8, DBQ: 3 },
  leadDays: 3,
  aliases: ["12 thhn black"],
  subs: [],
  replaces: [],
};

export const REFRIGERANT: Sku = {
  id: "HON-R410A25",
  mpn: "R410A25",
  brand: "Honeywell",
  description: "REFRIGERANT R-410A 25LB CYLINDER",
  kind: "refrigerant",
  category: "refrigerant",
  attrs: { refrigerant: "R-410A", weightLb: 25 },
  uom: "CYL",
  cost: 188,
  list: 420,
  stock: { RFD: 9, MSN: 4, DBQ: 2 },
  leadDays: 10,
  aliases: ["jug of 410"],
  subs: [],
  replaces: [],
  compliance: "epa-608",
};

export const ITEMS: Sku[] = [BREAKER, DOUBLE_BREAKER, CAPACITOR, SCARCE_CAPACITOR, WIRE, REFRIGERANT];

export const HARLAN: Customer = {
  id: "C-100",
  name: "Harlan Mechanical",
  trade: "HVAC contractor",
  tier: "contract",
  contacts: [
    { name: "Nell Harlan", email: "nell@harlanmech.example", phone: "815-555-0131" },
    { name: "Shop", email: "shop@harlanmech.example", phone: "815-555-0132" },
  ],
  domains: ["harlanmech.example"],
  branch: "RFD",
  terms: "Net 30",
  taxExempt: false,
  address: ["Harlan Mechanical", "410 Kishwaukee St", "Rockford, IL 61104"],
  lastPaid: { [BREAKER.id]: { price: 8.9, daysAgo: 30 } },
  flags: [{ kind: "po-required", note: "Pays only invoices that carry a PO number." }],
};

export const OXBOW: Customer = {
  id: "C-200",
  name: "Oxbow Electric",
  trade: "Electrical contractor",
  tier: "standard",
  contacts: [{ name: "Sam Reyes", email: "sam@oxbowelectric.example", phone: "608-555-0144" }],
  domains: ["oxbowelectric.example"],
  branch: "MSN",
  terms: "Net 15",
  taxExempt: true,
  address: ["Oxbow Electric", "22 Atwood Ave", "Madison, WI 53704"],
  lastPaid: {},
};

export const CUSTOMERS: Customer[] = [HARLAN, OXBOW];

export const REP: Person = { id: "ana", name: "Ana Ruiz", role: "rep", title: "Inside sales", branch: "RFD" };
export const MANAGER: Person = {
  id: "lou",
  name: "Lou Becker",
  role: "manager",
  title: "Branch manager",
  branch: "RFD",
};
export const STAFF: Person[] = [REP, MANAGER];

const TIERS = (margin: number) => ({ key: margin, contract: margin, standard: margin, counter: margin });

/** Aim for 40%, stop at 25%: a part that costs 6 sells for 10 and never under 8. */
export const RULES = Object.fromEntries(
  CATEGORY_IDS.map((category) => [category, { category, target: TIERS(0.4), floor: TIERS(0.25) }]),
) as MarginRules;

export const BRAND: Brand = {
  name: "Rock River Supply",
  tagline: "Electrical and HVAC parts",
  phone: "815-555-0100",
  email: "quotes@rockriver.example",
  address: ["1200 Harrison Ave", "Rockford, IL 61104"],
  accent: "#1F4E8C",
  logo: null,
};
