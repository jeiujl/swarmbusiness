import { TRADES, type DemoShopId, type Shop, type Trade } from "@/lib/types";

/** Fictional demo shops, in switcher order. */
export const SHOPS: readonly Shop[] = [
  {
    id: "northline",
    name: "Northline Plumbing & Drain",
    shortName: "Northline",
    trade: "plumbing",
    city: "Toronto",
    region: "ON",
    code: "NL",
    techs: [
      { id: "nl-marco", name: "Marco D.", role: "Service plumber", onCall: true },
      { id: "nl-devon", name: "Devon K.", role: "Service plumber", onCall: true },
      { id: "nl-priti", name: "Priti S.", role: "Drain technician", onCall: false },
      { id: "nl-owen", name: "Owen B.", role: "Installer", onCall: false },
    ],
  },
  {
    id: "summit",
    name: "Summit Air Heating & Cooling",
    shortName: "Summit Air",
    trade: "hvac",
    city: "Calgary",
    region: "AB",
    code: "SA",
    techs: [
      { id: "sa-tomasz", name: "Tomasz W.", role: "Gas fitter", onCall: true },
      { id: "sa-leanne", name: "Leanne R.", role: "Service tech", onCall: true },
      { id: "sa-hardeep", name: "Hardeep G.", role: "Service tech", onCall: false },
      { id: "sa-curtis", name: "Curtis M.", role: "Installer", onCall: false },
    ],
  },
  {
    id: "redcedar",
    name: "Redcedar Roofing",
    shortName: "Redcedar",
    trade: "roofing",
    city: "Vancouver",
    region: "BC",
    code: "RC",
    techs: [
      { id: "rc-anton", name: "Anton V.", role: "Repair crew lead", onCall: true },
      { id: "rc-joelle", name: "Joelle P.", role: "Repair crew lead", onCall: true },
      { id: "rc-wes", name: "Wes H.", role: "Estimator", onCall: false },
    ],
  },
];

export const DEFAULT_SHOP_ID = "northline";

const BY_TRADE: Partial<Record<Trade, DemoShopId>> = {
  plumbing: "northline",
  hvac: "summit",
  roofing: "redcedar",
};

/** The trades with a month of calls to show. A prospect in any other cannot be put on the demo yet. */
export const GUEST_TRADES: readonly Trade[] = TRADES.filter((trade) => trade in BY_TRADE);

/** The demo shop in a trade, or the plumber when there is none. */
export function demoShopFor(trade: Trade): DemoShopId {
  return BY_TRADE[trade] ?? DEFAULT_SHOP_ID;
}
