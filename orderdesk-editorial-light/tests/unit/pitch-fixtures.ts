import type { Live } from "@/lib/pitch";
import type { Cast, Part, PricePart, SwapPart } from "@/lib/pitch-cast";
import { defaultsFor, withEdits } from "@/lib/roi-sources";
import type { Sku } from "@/lib/types";

/** Two desks for the scripts to talk about: one that can show everything, and one that can show nothing. */

const item = (brand: string, mpn: string, kind: string): Sku => ({
  id: `TST-${mpn}`,
  mpn,
  brand,
  description: `${kind.toUpperCase()} ${mpn}`,
  kind,
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost: 10,
  list: 30,
  stock: { RFD: 0, MSN: 0, DBQ: 0 },
  leadDays: 7,
  aliases: [],
  subs: [],
  replaces: [],
});

/** With a long name, so the time a step takes is not flattered by a short one. */
export const PART: Part = {
  docId: "RFQ-2041",
  first: "Christopher",
  customer: "Kishwaukee Prairie Mechanical",
  channel: "email",
  scan: false,
  lines: 9,
  settled: 7,
  ms: 4,
  example: {
    lineId: "L2",
    n: 2,
    typed: "half doz 30a 2 pole contactors 24v coil",
    item: "six of the Packard C230A",
  },
};

export const SCAN: Part = { ...PART, docId: "RFQ-2043", scan: true, channel: "pdf" };

export const PRICE: PricePart = {
  ...PART,
  docId: "RFQ-2049",
  lineId: "L4",
  n: 4,
  qty: 6,
  item: item("Southwire", "THHN-12-STR-BLK-500", "building wire"),
  asked: 79.95,
  named: true,
  cost: 82.4,
  floorPrice: 90.55,
  floorPct: 0.09,
  held: 90.55,
  kept: 63.6,
};

export const SWAP: SwapPart = {
  ...PART,
  docId: "RFQ-2049",
  lineId: "L7",
  n: 7,
  qty: 4,
  item: item("Square D", "QO200TR", "disconnect"),
  instead: item("Eaton", "DPU222R", "disconnect"),
  network: 0,
  short: true,
  days: 7,
};

export const FULL: Cast = {
  messy: PART,
  scan: SCAN,
  price: PRICE,
  swap: SWAP,
  final: { ...PART, docId: "RFQ-2049", moves: ["hold L4", "swap L7", "settle"], fixes: 3 },
  rep: { id: "renee", first: "Renee" },
  manager: { id: "dale", first: "Dale" },
  asks: true,
  cross: { brand: "Littelfuse", mpn: "JTD030", item: "Bussmann LPJ-30SP" },
  catalog: { items: 750, crossed: 474, swaps: 177, accounts: 26 },
  branches: 3,
};

export const BARE: Cast = {
  ...FULL,
  messy: null,
  scan: null,
  price: null,
  swap: null,
  final: null,
  asks: false,
  cross: null,
};

const inputs = withEdits(defaultsFor("regional", null), {});

export const LIVE: Live = {
  quote: { id: "Q-10432", total: 4168.71, seconds: 95 },
  todo: 8,
  waiting: 3,
  inputs,
  volumeKnown: false,
  filled: {},
};

/** The same moment with other facts: before anything was filed, with a price, on an empty list. */
export const MOMENTS: Live[] = [
  LIVE,
  { ...LIVE, quote: null, todo: 1, waiting: 1 },
  { ...LIVE, quote: { id: "Q-10432", total: 40, seconds: 3 }, todo: 0, waiting: 0 },
  { ...LIVE, inputs: { ...inputs, monthlyPrice: 900 }, volumeKnown: true, filled: { price: "$900", requests: "65" } },
  { ...LIVE, inputs: { ...inputs, monthlyPrice: 90_000, cautious: true }, filled: { price: "$90,000" } },
  { ...LIVE, inputs: { ...inputs, requestsPerDay: 0 } },
];
