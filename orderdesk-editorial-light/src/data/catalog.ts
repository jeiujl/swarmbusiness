import type { Sku } from "@/lib/types";

/** STARTER ROWS. The dataset agent replaces this file with the full 250-item catalog. */
export const CATALOG: Sku[] = [
  {
    id: "SQD-QO120", mpn: "QO120", brand: "Square D", description: "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO",
    kind: "breaker", category: "breakers", attrs: { amps: 20, poles: 1, volts: "120/240", family: "QO" },
    uom: "EA", cost: 6.12, list: 14.8, stock: { RFD: 184, MSN: 96, DBQ: 40 }, leadDays: 3,
    aliases: ["qo 20 amp single pole", "20a sp qo"], subs: [], replaces: [],
  },
  {
    id: "SQD-QO230", mpn: "QO230", brand: "Square D", description: "BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO",
    kind: "breaker", category: "breakers", attrs: { amps: 30, poles: 2, volts: "120/240", family: "QO" },
    uom: "EA", cost: 14.35, list: 34.2, stock: { RFD: 38, MSN: 22, DBQ: 9 }, leadDays: 3,
    aliases: ["qo 30 amp double pole"], subs: [], replaces: [],
  },
  {
    id: "BUS-FRN-R-30", mpn: "FRN-R-30", brand: "Bussmann", description: "FUSE CLASS RK5 30A 250V TIME DELAY FUSETRON",
    kind: "fuse", category: "fuses", attrs: { amps: 30, volts: "250", family: "RK5" },
    uom: "EA", cost: 4.1, list: 10.9, stock: { RFD: 60, MSN: 30, DBQ: 10 }, leadDays: 4,
    aliases: ["frnr30"], subs: [], replaces: [{ brand: "Littelfuse", mpn: "FLNR030" }],
  },
];
