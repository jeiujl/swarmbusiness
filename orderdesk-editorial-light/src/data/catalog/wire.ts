import type { Attrs, Sku } from "@/lib/types";
import { item, type Family, type OnHand, type Own, type Sub } from "./build";

/** Bought by the reel from Southwire and sold by description, so the numbers here are ours. */
const WIRE: Family = {
  code: "SWR", brand: "Southwire", category: "wire", kind: "building wire", leadDays: 2, listAt: 1.62,
};

const reel = (feet: number, name = "reel") =>
  ({ uom: "RL", pack: { qty: feet, unit: "FT", label: `${feet} ft ${name}` } }) as const;

const COLORS = { BLK: "black", WHT: "white", RED: "red", BLU: "blue", GRN: "green" } as const;
type ColorCode = keyof typeof COLORS;

/** Next gauge up, where we stock it in the same colors. */
const HEAVIER: Record<string, string> = { "14": "12", "12": "10" };

/** What else could be pulled: the other stranding in the same gauge, then one gauge up. */
const thhnSwaps = (awg: string, stranding: "solid" | "stranded", code: ColorCode): Sub[] => {
  if (code === "BLU") return [];
  const subs: Sub[] = [];
  if (awg === "12") {
    subs.push(
      stranding === "solid"
        ? [`SWR-THHN-12-STR-${code}-500`, "equivalent",
          "Same gauge, insulation and color, stranded. It pulls easier; the terminals must be listed for stranded wire."]
        : [`SWR-THHN-12-SOL-${code}-500`, "equivalent",
          "Same gauge, insulation and color, solid. It is stiffer in the pipe and lands on any device screw."],
    );
  }
  if (stranding === "stranded" && HEAVIER[awg]) {
    subs.push([`SWR-THHN-${HEAVIER[awg]}-STR-${code}-500`, "upgrade",
      "One gauge heavier in the same insulation and color. Check the box and conduit fill."]);
  }
  return subs;
};

/** THHN on 500 ft reels. */
const thhn = (
  awg: string,
  stranding: "solid" | "stranded",
  rows: [color: ColorCode, cost: number, stock: OnHand][],
): Sku[] =>
  rows.map(([code, cost, stock]) => {
    const short = stranding === "solid" ? "SOL" : "STR";
    const color = COLORS[code];
    return item(
      { ...WIRE, ...reel(500) },
      `THHN-${awg}-${short}-${code}-500`,
      `WIRE THHN/THWN-2 ${awg} AWG CU ${stranding.toUpperCase()} ${color.toUpperCase()} 500FT`,
      { awg, stranding, color, material: "copper", volts: "600", lengthFt: 500 },
      cost,
      stock,
      {
        aliases: [`#${awg} ${short.toLowerCase()} ${color}`, `${awg} ${short.toLowerCase()} thhn ${color}`],
        subs: thhnSwaps(awg, stranding, code),
      },
    );
  });

/** Larger THHN, cut to length. */
const cut = (awg: string, cost: number, stock: OnHand): Sku =>
  item(
    { ...WIRE, uom: "FT", listAt: 1.7 },
    `THHN-${awg}-STR-BLK`,
    `WIRE THHN/THWN-2 ${awg} AWG CU STRANDED BLACK CUT PER FT`,
    { awg, stranding: "stranded", color: "black", material: "copper", volts: "600" },
    cost,
    stock,
    { aliases: [`#${awg} thhn cut`, `${awg} thhn by the foot`] },
  );

interface Cable {
  /** Prefix of our number: "NMB". */
  prefix: string;
  kind: string;
  printed: string;
  volts: string;
  coil: "coil" | "reel";
  said: (cable: string) => string[];
}

/** "12/2" as "12-2", the way it is said and the way our numbers carry it. */
const dashed = (cable: string) => cable.replace("/", "-");

const cable = (
  { prefix, kind, printed, volts, coil, said }: Cable,
  rows: [cable: string, cost: number, stock: OnHand, own?: Own][],
): Sku[] =>
  rows.map(([makeup, cost, stock, own]) =>
    item(
      { ...WIRE, ...reel(250, coil), kind },
      `${prefix}-${dashed(makeup)}-250`,
      `${printed.replace("*", makeup)} 250FT`,
      { cable: makeup, awg: makeup.split("/")[0], material: "copper", volts, lengthFt: 250 },
      cost,
      stock,
      { aliases: said(dashed(makeup)), ...own },
    ),
  );

const NMB: Cable = {
  prefix: "NMB", kind: "nm cable", printed: "CABLE NM-B * W/GRD CU", volts: "600", coil: "coil",
  said: (c) => [`romex ${c}`, `${c} romex`, `${c} nm`, `${c} with ground`],
};
const MC: Cable = {
  prefix: "MC", kind: "mc cable", printed: "CABLE MC * AL ARMOR W/GRD CU SOLID", volts: "600", coil: "coil",
  said: (c) => [`${c} mc`, `mc ${c}`, `${c} armored cable`],
};
const UFB: Cable = {
  prefix: "UFB", kind: "uf cable", printed: "CABLE UF-B * W/GRD CU DIRECT BURIAL", volts: "600", coil: "coil",
  said: (c) => [`${c} uf`, `uf ${c}`, `${c} direct burial`, `${c} underground`],
};
const STAT: Cable = {
  prefix: "TSTAT", kind: "thermostat wire", printed: "CABLE THERMOSTAT * CU SOLID CL2 BROWN", volts: "150", coil: "coil",
  said: (c) => [`${c} stat wire`, `${c} tstat wire`, `${c} thermostat wire`, `${c} t-stat wire`],
};

/** The same cable one gauge heavier, or with conductors to spare. */
const heavier = (id: string): Own => ({
  subs: [[id, "upgrade", "Same cable one gauge heavier. Check the box fill and the connectors."]],
});
const spare = (id: string): Own => ({
  subs: [[id, "upgrade", "Same 18 gauge solid cable with three more conductors. Leave the extras coiled."]],
});

/** Portable cord, bare copper and aluminum service cable, all cut to length. */
const byTheFoot = (
  mpn: string,
  kind: string,
  description: string,
  attrs: Attrs,
  cost: number,
  stock: OnHand,
  aliases: string[],
): Sku => item({ ...WIRE, uom: "FT", kind, listAt: 1.74, leadDays: 4 }, mpn, description, attrs, cost, stock, { aliases });

export const WIRE_AND_CABLE: Sku[] = [
  ...thhn("14", "stranded", [
    ["BLK", 54.8, [23, 14, 8]],
    ["WHT", 54.8, [17, 11, 6]],
    ["GRN", 54.8, [9, 7, 3]],
  ]),
  ...thhn("12", "stranded", [
    ["BLK", 82.4, [31, 22, 13]],
    ["WHT", 82.4, [26, 15, 11]],
    ["RED", 82.4, [18, 12, 5]],
    ["BLU", 82.4, [11, 9, 0]],
    ["GRN", 82.4, [16, 13, 7]],
  ]),
  ...thhn("12", "solid", [
    ["BLK", 80.6, [14, 6, 9]],
    ["WHT", 80.6, [12, 5, 7]],
    ["RED", 80.6, [0, 0, 0]],
    ["GRN", 80.6, [8, 4, 6]],
  ]),
  ...thhn("10", "stranded", [
    ["BLK", 127.5, [15, 9, 6]],
    ["WHT", 127.5, [11, 6, 4]],
    ["RED", 127.5, [8, 5, 0]],
    ["GRN", 127.5, [9, 4, 3]],
  ]),
  ...thhn("8", "stranded", [
    ["BLK", 212, [6, 3, 2]],
    ["GRN", 212, [3, 2, 0]],
  ]),
  ...thhn("6", "stranded", [
    ["BLK", 334, [4, 3, 1]],
    ["GRN", 334, [0, 0, 0]],
  ]),
  cut("4", 1.09, [1140, 620, 385]),
  cut("2", 1.68, [865, 410, 270]),
  cut("1/0", 2.71, [540, 385, 0]),
  cut("3/0", 4.19, [610, 295, 160]),
  cut("4/0", 5.24, [325, 170, 95]),

  ...cable(NMB, [
    ["14/2", 64.5, [38, 27, 19], heavier("SWR-NMB-12-2-250")],
    ["12/2", 95.2, [42, 31, 22]],
    ["10/2", 162, [13, 8, 7]],
    ["14/3", 98.7, [12, 9, 5], heavier("SWR-NMB-12-3-250")],
    ["12/3", 141.5, [14, 6, 8]],
    ["10/3", 238, [7, 3, 4]],
  ]),
  ...cable(MC, [
    ["14/2", 98.4, [9, 16, 2], heavier("SWR-MC-12-2-250")],
    ["12/2", 114.6, [24, 37, 5]],
    ["12/3", 163, [6, 11, 0]],
    ["10/2", 194, [4, 7, 1]],
  ]),
  ...cable(UFB, [
    ["12/2", 133.5, [5, 2, 9]],
    ["10/2", 211, [0, 0, 0]],
  ]),
  ...cable(STAT, [
    ["18/2", 29.8, [21, 12, 14], spare("SWR-TSTAT-18-5-250")],
    ["18/5", 55.4, [34, 19, 23], spare("SWR-TSTAT-18-8-250")],
    ["18/8", 91.6, [11, 8, 6]],
  ]),

  byTheFoot("NMB-6-3", "nm cable", "CABLE NM-B 6/3 W/GRD CU CUT PER FT",
    { cable: "6/3", awg: "6", material: "copper", volts: "600" },
    2.58, [415, 160, 235], ["romex 6-3", "6-3 romex", "6-3 range wire"]),
  byTheFoot("SOOW-16-3", "portable cord", "CORD SOOW 16/3 600V BLACK CUT PER FT",
    { cable: "16/3", awg: "16", stranding: "stranded", color: "black", volts: "600" },
    0.66, [735, 240, 410], ["16-3 so cord", "16/3 rubber cord"]),
  byTheFoot("SOOW-12-3", "portable cord", "CORD SOOW 12/3 600V BLACK CUT PER FT",
    { cable: "12/3", awg: "12", stranding: "stranded", color: "black", volts: "600" },
    1.24, [480, 195, 265], ["12-3 so cord", "12/3 rubber cord"]),
  byTheFoot("SOOW-10-4", "portable cord", "CORD SOOW 10/4 600V BLACK CUT PER FT",
    { cable: "10/4", awg: "10", stranding: "stranded", color: "black", volts: "600" },
    2.47, [0, 0, 0], ["10-4 so cord", "10/4 rubber cord"]),
  byTheFoot("BARE-6-SOL", "ground wire", "WIRE BARE CU 6 AWG SOLID SOFT DRAWN CUT PER FT",
    { awg: "6", stranding: "solid", material: "copper" },
    0.79, [925, 380, 640], ["#6 bare", "6 solid bare ground", "#6 bare copper"]),
  byTheFoot("BARE-4-STR", "ground wire", "WIRE BARE CU 4 AWG STRANDED SOFT DRAWN CUT PER FT",
    { awg: "4", stranding: "stranded", material: "copper" },
    1.21, [410, 0, 255], ["#4 bare", "4 stranded bare ground", "#4 bare copper"]),
  byTheFoot("SER-2-2-2-4-AL", "service cable", "CABLE SER 2-2-2-4 AL GRAY CUT PER FT",
    { awg: "2", stranding: "stranded", material: "aluminum", color: "gray", volts: "600" },
    1.38, [560, 285, 340], ["2-2-2-4 ser", "#2 aluminum ser", "100 amp ser"]),
  byTheFoot("SER-4/0-4/0-4/0-2/0-AL", "service cable", "CABLE SER 4/0-4/0-4/0-2/0 AL GRAY CUT PER FT",
    { awg: "4/0", stranding: "stranded", material: "aluminum", color: "gray", volts: "600" },
    3.02, [385, 150, 0], ["4/0 ser", "4/0 aluminum ser", "200 amp ser"]),
];
