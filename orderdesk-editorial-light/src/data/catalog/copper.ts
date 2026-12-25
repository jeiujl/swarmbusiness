import type { Sku } from "@/lib/types";
import { item, shelf, type Family, type OnHand, type Own } from "./build";

/** Tube and fittings are bought by size, so the numbers are ours. */
const TUBE: Family = { category: "copper", code: "MUE", brand: "Mueller", kind: "copper tube", leadDays: 4, listAt: 1.62 };
const FITTING = { ...TUBE, listAt: 1.95 };
const CU = { material: "copper" } as const;

/** "1-1/8" as "118", "5/16" as "516": sizes without punctuation. */
const digits = (size: string): string => size.replace(/\D/g, "");

/** Refrigeration tube, sized by its outside diameter. */
const coil = (size: string, cost: number, stock: OnHand, own?: Own): Sku =>
  item(
    { ...TUBE, uom: "RL", pack: { qty: 50, unit: "FT", label: "50 ft coil" } },
    `ACR-${digits(size)}-50`,
    `TUBE COPPER ACR SOFT ${size}" OD 50FT COIL`,
    { ...CU, size, lengthFt: 50 },
    cost,
    stock,
    { aliases: [`${size} soft copper`, `${size} acr coil`, `${size} refrigeration tubing`], ...own },
  );

const lineSet = (liquid: string, suction: string, lengthFt: number, cost: number, stock: OnHand, mini = false, own?: Own): Sku =>
  item(
    { ...TUBE, kind: "line set" },
    `${mini ? "MS" : "LS"}-${digits(liquid)}-${digits(suction)}-${lengthFt}`,
    `LINE SET ${mini ? "MINI SPLIT " : ""}${liquid} X ${suction} ${lengthFt}FT ${mini ? "FLARED BOTH INSULATED" : `3/8" WALL INSULATION`}`,
    { ...CU, dims: `${liquid}x${suction}`, lengthFt },
    cost,
    stock,
    {
      aliases: mini
        ? [`mini split line set ${liquid} ${suction}`, `ductless line set ${liquid} x ${suction}`]
        : [`${lengthFt} ft line set ${liquid} ${suction}`, `${liquid} x ${suction} lineset ${lengthFt}`],
      ...own,
    },
  );

/** Straight lengths: water tube by nominal size, refrigeration tube by outside diameter. */
const straight = (type: "L" | "M" | "ACR", size: string, feet: 10 | 20, cost: number, stock: OnHand, own?: Own): Sku =>
  item(
    { ...TUBE, kind: "copper pipe", pack: { qty: feet, unit: "FT", label: `${feet} ft stick` } },
    `CT${type}-${digits(size)}-${feet}`,
    `PIPE COPPER ${type === "ACR" ? `ACR HARD ${size}" OD` : `TYPE ${type} HARD ${size}"`} X ${feet}FT`,
    { ...CU, size, lengthFt: feet, family: type },
    cost,
    stock,
    {
      aliases:
        type === "ACR"
          ? [`${size} hard acr`, `${size} hard drawn copper`]
          : [`${size} type ${type.toLowerCase()} copper`, `${size} ${type.toLowerCase()} copper pipe`],
      ...own,
    },
  );

const thicker = (size: string): Own => ({
  subs: [[`MUE-CTL-${digits(size)}-10`, "upgrade", "Same outside size, so the same fittings, with the heavier type L wall."]],
});

type FittingRow = readonly [size: string, cost: number, stock: OnHand];

/** NIBCO's numbers run by pattern, then size: 607 is a 90, 600 a coupling, 611 a tee. */
const sweat = (
  prefix: string,
  kind: string,
  printed: string,
  said: (size: string) => string[],
  nibco: string,
  rows: FittingRow[],
): Sku[] =>
  rows.map(([size, cost, stock]) =>
    item(
      { ...FITTING, kind },
      `${prefix}-${digits(size)}`,
      `${printed} COPPER ${size}" SWEAT`,
      { ...CU, size },
      cost,
      stock,
      { aliases: said(size), replaces: [["NIBCO", `${nibco} ${size}`]] },
    ),
  );

export const COPPER: Sku[] = [
  coil("1/4", 31.2, [24, 17, 13]),
  coil("5/16", 42.6, [0, 0, 0]),
  coil("3/8", 51.8, [41, 26, 19]),
  coil("1/2", 70.4, [18, 12, 9]),
  coil("5/8", 96.5, [14, 9, 7]),
  coil("3/4", 118, [22, 15, 8]),
  coil("7/8", 174, [16, 8, 6]),
  coil("1-1/8", 251, [6, 4, 2]),
  lineSet("1/4", "3/8", 50, 104, [15, 11, 7], true),
  lineSet("1/4", "1/2", 50, 126, [9, 6, 0], true),
  lineSet("3/8", "3/4", 30, 114, [0, 0, 0], false, {
    subs: [["MUE-LS-38-34-50", "upgrade", "Same tube and insulation, 20 ft longer. Cut it to length."]],
  }),
  lineSet("3/8", "3/4", 50, 186, [14, 8, 5]),
  lineSet("3/8", "7/8", 50, 247, [8, 5, 3]),
  straight("ACR", "7/8", 20, 73.5, [21, 13, 10]),
  straight("ACR", "1-1/8", 20, 104, [12, 7, 4]),
  straight("L", "1/2", 10, 22.4, [87, 64, 42]),
  straight("L", "3/4", 10, 35.6, [73, 51, 38]),
  straight("L", "1", 10, 51.3, [28, 17, 11]),
  straight("M", "1/2", 10, 16.2, [96, 43, 57], thicker("1/2")),
  straight("M", "3/4", 10, 26.1, [58, 29, 31], thicker("3/4")),
  ...sweat("CU90", "copper elbow", "ELBOW 90", (s) => [`${s} copper 90`, `${s} sweat 90`, `${s} copper ell`], "607", [
    ["1/2", 0.63, [812, 547, 463]],
    ["3/4", 1.37, [684, 391, 328]],
    ["1", 3.12, [147, 83, 61]],
  ]),
  ...sweat("CUC", "copper coupling", "COUPLING", (s) => [`${s} copper coupling`, `${s} sweat coupling`], "600", [
    ["1/2", 0.39, [736, 418, 387]],
    ["3/4", 0.78, [592, 344, 271]],
    ["1", 1.68, [0, 0, 0]],
  ]),
  ...sweat("CUT", "copper tee", "TEE", (s) => [`${s} copper tee`, `${s} sweat tee`], "611", [
    ["1/2", 1.05, [324, 218, 176]],
    ["3/4", 2.42, [241, 137, 119]],
    ["1", 5.74, [46, 22, 17]],
  ]),
  ...sweat("CU45", "copper elbow", "ELBOW 45", (s) => [`${s} copper 45`, `${s} sweat 45`], "606", [["3/4", 1.61, [163, 74, 88]]]),
  ...sweat("CUMA", "copper male adapter", "MALE ADAPTER", (s) => [`${s} copper male adapter`, `${s} cxm`], "604", [
    ["3/4", 2.18, [194, 112, 97]],
  ]),
  ...shelf(FITTING, [
    ["ACR90-38", "copper elbow", `ELBOW 90 LONG RADIUS COPPER 3/8" OD ACR`, { ...CU, size: "3/8" }, 0.94, [156, 97, 64],
      ["3/8 od 90", "3/8 acr elbow"]],
    ["ACR90-34", "copper elbow", `ELBOW 90 LONG RADIUS COPPER 3/4" OD ACR`, { ...CU, size: "3/4", family: "ACR" }, 2.06, [138, 81, 52],
      ["3/4 od 90", "3/4 od long radius 90", "3/4 acr elbow"]],
    ["ACRC-38", "copper coupling", `COUPLING COPPER 3/8" OD ACR`, { ...CU, size: "3/8" }, 0.41, [213, 144, 89],
      ["3/8 od coupling", "3/8 acr coupling"]],
    ["ACRC-34", "copper coupling", `COUPLING COPPER 3/4" OD ACR`, { ...CU, size: "3/4", family: "ACR" }, 0.98, [177, 102, 0],
      ["3/4 od coupling", "3/4 acr coupling"]],
    ["ACRR-78-34", "copper reducing coupling", `COUPLING REDUCING COPPER 7/8" X 3/4" OD ACR`, { ...CU, dims: "7/8x3/4" },
      1.34, [84, 46, 33], ["7/8 to 3/4 reducer", "7/8 x 3/4 od reducing coupling"]],
  ]),
];
