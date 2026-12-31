import type { Sku } from "@/lib/types";
import { item, shelf, type Cross, type Family, type OnHand } from "./build";

const SKF: Family = { category: "bearings", code: "SKF", brand: "SKF", kind: "bearing", leadDays: 5, listAt: 2.28 };
const MOUNTED = { category: "bearings", code: "FYH", brand: "FYH", leadDays: 7, listAt: 2.2 } as const;
const TIMKEN = { category: "bearings", code: "TIM", brand: "Timken", leadDays: 5, listAt: 2.15 } as const;
const PEER = { category: "bearings", code: "PER", brand: "Peer", leadDays: 6, listAt: 2.2 } as const;

/** Deep groove ball bearings by size: bore, outside diameter and width in millimetres. */
const MM: Record<string, string> = {
  "6201": "12x32x10",
  "6203": "17x40x12",
  "6204": "20x47x14",
  "6205": "25x52x15",
  "6206": "30x62x16",
  "6207": "35x72x17",
  "6208": "40x80x18",
  "6305": "25x62x17",
  "6308": "40x90x23",
};

/** SKF puts the RSH seal on its small bearings and the RS1 seal on the rest. */
const RSH = new Set(["6201", "6203", "6204", "6205"]);
const sealedNumber = (size: string): string => `${size}-${RSH.has(size) ? "2RSH" : "2RS1"}`;

/** Timken still sells these under the old Fafnir numbers: 205PP is a sealed 6205. */
const fafnir = (size: string): string => size.slice(1);

const sealed = (size: string, cost: number, stock: OnHand): Sku =>
  item(
    SKF,
    sealedNumber(size),
    `BEARING BALL ${size} 2RS SEALED ${MM[size].toUpperCase()}MM`,
    { code: size, dims: MM[size] },
    cost,
    stock,
    {
      aliases: [`${size} 2rs`, `${size} sealed bearing`, `${size} rubber seal`],
      replaces: [
        ["NSK", `${size}DDU`],
        ["NTN", `${size}LLU`],
        ["FAG", `${size}-2RSR`],
        ["Timken", `${fafnir(size)}PP`],
      ] satisfies Cross[],
    },
  );

const shielded = (size: string, cost: number, stock: OnHand): Sku =>
  item(
    SKF,
    `${size}-2Z`,
    `BEARING BALL ${size} 2Z SHIELDED ${MM[size].toUpperCase()}MM`,
    { code: size, dims: MM[size] },
    cost,
    stock,
    {
      aliases: [`${size} zz`, `${size} shielded bearing`],
      subs: [[
        `SKF-${sealedNumber(size)}`,
        "upgrade",
        "Same size with rubber seals instead of metal shields. Keeps dirt out better. The speed limit is about 40% lower, so check the shaft speed.",
      ]],
      replaces: [
        ["NSK", `${size}ZZ`],
        ["NTN", `${size}ZZ`],
        ["FAG", `${size}-2ZR`],
        ["Timken", `${fafnir(size)}KDD`],
      ] satisfies Cross[],
    },
  );

/** Inch bore as it is printed after the dash: sixteenths, so -23 is 1-7/16. */
const block = (
  mpn: string,
  bore: string,
  cost: number,
  stock: OnHand,
  sixteenths: string,
  ntn: string,
  dodge?: string,
): Sku =>
  item(
    { ...MOUNTED, kind: "pillow block" },
    mpn,
    `BEARING PILLOW BLOCK ${bore}" BORE 2 BOLT CAST IRON SET SCREW`,
    { code: mpn, size: bore },
    cost,
    stock,
    {
      aliases: [`${bore} pillow block`, `${bore} inch pillow block bearing`],
      replaces: [
        ...(dodge
          ? ([["Sealmaster", `NP-${sixteenths}`], ["Browning", `VPS-2${sixteenths}`], ["Dodge", dodge]] as Cross[])
          : []),
        ["NTN", ntn],
      ],
    },
  );

export const BEARINGS: Sku[] = [
  sealed("6201", 4.62, [38, 21, 26]),
  sealed("6203", 5.18, [74, 41, 53]),
  sealed("6204", 5.94, [66, 37, 44]),
  sealed("6205", 6.72, [83, 39, 58]),
  sealed("6206", 8.91, [47, 22, 31]),
  sealed("6207", 12.3, [19, 8, 14]),
  sealed("6208", 15.8, [16, 7, 11]),
  sealed("6305", 9.46, [21, 11, 0]),
  sealed("6308", 23.7, [9, 4, 6]),
  shielded("6203", 4.71, [29, 13, 17]),
  shielded("6204", 5.38, [24, 9, 15]),
  shielded("6205", 6.09, [31, 16, 22]),
  shielded("6206", 8.12, [0, 0, 0]),
  shielded("6305", 8.64, [12, 5, 8]),
  shielded("6308", 21.4, [0, 0, 0]),
  block("UCP205-16", "1", 17.6, [23, 12, 19], "16", "UCP205-100D1", "P2B-SC-100"),
  block("UCP206-19", "1-3/16", 21.4, [9, 6, 8], "19", "UCP206-103D1", "P2B-SC-103"),
  block("UCP206-20", "1-1/4", 21.4, [14, 7, 11], "20", "UCP206-104D1"),
  block("UCP207-23", "1-7/16", 28.3, [12, 5, 16], "23", "UCP207-107D1", "P2B-SC-107"),
  block("UCP208-24", "1-1/2", 33.9, [8, 4, 7], "24", "UCP208-108D1", "P2B-SC-108"),
  ...shelf(MOUNTED, [
    ["UCF205-16", "flange bearing", `BEARING FLANGE 1" BORE 4 BOLT CAST IRON SET SCREW`, { code: "UCF205-16", size: "1" },
      18.7, [11, 6, 9], ["1 inch 4 bolt flange bearing", "4 bolt flange block 1"], {
        replaces: [["Sealmaster", "SF-16"], ["Browning", "VF4S-216"], ["Dodge", "F4B-SC-100"], ["NTN", "UCF205-100D1"]],
      }],
    ["UCFL205-16", "flange bearing", `BEARING FLANGE 1" BORE 2 BOLT CAST IRON SET SCREW`, { code: "UCFL205-16", size: "1" },
      16.9, [7, 0, 5], ["1 inch 2 bolt flange bearing", "2 bolt flange block 1"], {
        replaces: [["Sealmaster", "SFT-16"], ["Browning", "VF2S-216"], ["Dodge", "F2B-SC-100"], ["NTN", "UCFL205-100D1"]],
      }],
  ]),
  ...shelf(TIMKEN, [
    ["SET2", "tapered bearing set", `BEARING TAPERED ROLLER SET 2 LM11949/LM11910 3/4" BORE CUP AND CONE`,
      { code: "LM11949/LM11910", size: "3/4" }, 9.35, [16, 5, 21], ["lm11949 lm11910", "set 2 wheel bearing"]],
    ["SET3", "tapered bearing set", `BEARING TAPERED ROLLER SET 3 M12649/M12610 27/32" BORE CUP AND CONE`,
      { code: "M12649/M12610", size: "27/32" }, 10.2, [8, 3, 12], ["m12649 m12610", "set 3 wheel bearing"]],
    ["SET4", "tapered bearing set", `BEARING TAPERED ROLLER SET 4 L44649/L44610 1-1/16" BORE CUP AND CONE`,
      { code: "L44649/L44610", size: "1-1/16" }, 9.8, [27, 9, 34], ["l44649 l44610", "set 4 wheel bearing", "trailer bearing l44649"]],
    ["SET6", "tapered bearing set", `BEARING TAPERED ROLLER SET 6 LM67048/LM67010 1-1/4" BORE CUP AND CONE`,
      { code: "LM67048/LM67010", size: "1-1/4" }, 12.7, [0, 0, 0], ["lm67048 lm67010", "set 6 wheel bearing"]],
  ]),
  ...shelf(PEER, [
    ["1641-2RS", "bearing", `BEARING BALL 1641 2RS SEALED 1" BORE X 2" OD X 9/16" WIDE`, { code: "1641", size: "1" },
      9.9, [10, 4, 8], ["1641 2rs", "1 inch bore 2 inch od bearing"]],
    ["R8-2RS", "bearing", `BEARING BALL R8 2RS SEALED 1/2" BORE X 1-1/8" OD X 5/16" WIDE`, { code: "R8", size: "1/2" },
      4.35, [15, 7, 11], ["r8 2rs", "1/2 bore 1-1/8 od bearing"]],
  ]),
];
