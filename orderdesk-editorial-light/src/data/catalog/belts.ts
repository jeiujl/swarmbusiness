import type { Sku } from "@/lib/types";
import { item, shelf, type Family, type OnHand, type Sub } from "./build";

const GATES: Family = { category: "belts", code: "GAT", brand: "Gates", kind: "v-belt", leadDays: 4, listAt: 2.36 };
const BROWNING = { category: "belts", code: "BRO", brand: "Browning", leadDays: 6, listAt: 2.28 } as const;

type BeltRow = readonly [code: string, cost: number, stock: OnHand, subs?: Sub[]];

interface AlsoKnown {
  /** Browning's number for the same belt. */
  browning?: string;
  /** Width by outside length, from somebody holding the old belt. */
  measures?: string;
}

/** Gates names its lines, but the counter asks by section and length, so that is what the row carries. */
const belts = (line: string, kind: string, rows: BeltRow[], also: (code: string) => AlsoKnown = () => ({})): Sku[] =>
  rows.map(([code, cost, stock, subs = []]) => {
    const { browning, measures } = also(code);
    return item({ ...GATES, kind }, code, `V-BELT ${line} ${code}`, { code }, cost, stock, {
      aliases: [`${code.toLowerCase()} belt`, ...(measures ? [`${measures} belt`] : [])],
      subs,
      replaces: browning ? [["Browning", browning]] : [],
    });
  });

/** Outside length runs 2 inches over an A number and 3 inches over a B number: A42 is 1/2 x 44, or a 4L440. */
const classical = (code: string): AlsoKnown => {
  const length = Number(code.slice(1));
  return code.startsWith("A")
    ? { browning: `4L${length + 2}0`, measures: `1/2 x ${length + 2}` }
    : { browning: `5L${length + 3}0`, measures: `5/8 x ${length + 3}` };
};

/** A 4L number is the outside length in tenths of an inch. */
const lightDuty = (code: string): AlsoKnown => ({ measures: `1/2 x ${Number(code.slice(2)) / 10}` });

const cogged = (code: string): Sub => [
  `GAT-${code}`,
  "upgrade",
  "Same section and length with a notched back. It runs cooler on small sheaves and pulls a little more.",
];

export const BELTS: Sku[] = [
  ...belts(
    "HI-POWER II A SECTION",
    "v-belt",
    [
      ["A35", 5.45, [23, 14, 19]],
      ["A38", 5.7, [19, 11, 16]],
      ["A42", 6.05, [48, 27, 33], [cogged("AX42")]],
      ["A46", 6.4, [17, 9, 12]],
      ["A48", 6.55, [26, 13, 21], [cogged("AX48")]],
      ["A51", 6.8, [14, 6, 11]],
      ["A55", 7.15, [0, 0, 0], [cogged("AX55")]],
      ["A60", 7.6, [16, 8, 13]],
    ],
    classical,
  ),
  ...belts(
    "HI-POWER II B SECTION",
    "v-belt",
    [
      ["B50", 8.7, [13, 6, 14]],
      ["B55", 9.25, [11, 5, 12]],
      ["B60", 9.8, [18, 7, 22], [cogged("BX60")]],
      ["B68", 10.7, [22, 9, 27], [cogged("BX68")]],
      ["B75", 11.6, [9, 4, 13]],
      ["B85", 12.9, [0, 0, 0]],
    ],
    classical,
  ),
  ...belts("TRI-POWER COGGED", "cogged v-belt", [
    ["AX42", 8.35, [19, 11, 8]],
    ["AX48", 9.1, [12, 7, 6]],
    ["AX55", 10.0, [9, 5, 4]],
    ["BX60", 13.6, [8, 4, 9]],
    ["BX68", 15.1, [7, 3, 11]],
  ]),
  ...belts("SUPER HC COGGED", "cogged v-belt", [
    ["3VX500", 13.4, [8, 5, 6]],
    ["3VX560", 14.7, [0, 0, 0]],
    ["5VX900", 34.2, [2, 1, 4]],
  ]),
  ...belts(
    "LIGHT DUTY FHP",
    "v-belt",
    [
      ["4L340", 4.55, [17, 9, 11]],
      ["4L360", 4.7, [21, 12, 14]],
      ["4L380", 4.85, [15, 8, 0]],
    ],
    lightDuty,
  ),
  ...shelf(BROWNING, [
    ["AK56H", "sheave", `SHEAVE 1 GROOVE A SECTION 5.45" OD CAST IRON TAKES H BUSHING`, { code: "AK56H" }, 16.4, [6, 4, 5],
      ["ak56 sheave", "ak56 pulley"]],
    ["BK60H", "sheave", `SHEAVE 1 GROOVE B SECTION 5.75" OD CAST IRON TAKES H BUSHING`, { code: "BK60H" }, 18.9, [5, 0, 7],
      ["bk60 sheave", "bk60 pulley"]],
    ["1VP40X7/8", "sheave", `SHEAVE VARIABLE PITCH 1 GROOVE 3.75" OD 7/8" BORE CAST IRON`, { code: "1VP40", size: "7/8" },
      24.1, [4, 3, 2], ["adjustable motor pulley 7/8 bore", "1vp40 7/8 bore"]],
    ["H 7/8", "bushing", `BUSHING SPLIT TAPER TYPE H 7/8" BORE KEYWAY`, { code: "H", size: "7/8" }, 9.3, [13, 7, 9],
      ["h bushing 7/8", "7/8 bore bushing"]],
    ["H 1", "bushing", `BUSHING SPLIT TAPER TYPE H 1" BORE KEYWAY`, { code: "H", size: "1" }, 9.3, [11, 6, 10],
      ["h bushing 1 inch", "1 bore bushing"]],
  ]),
];
