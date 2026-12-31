import type { Sku } from "@/lib/types";
import { item, shelf, type OnHand, type Own } from "./build";

const APOLLO = { category: "valves", code: "APO", brand: "Apollo", kind: "ball valve", leadDays: 5, listAt: 1.94 } as const;
const NIBCO = { category: "valves", code: "NIB", brand: "NIBCO", leadDays: 6, listAt: 1.94 } as const;
const ASCO = { category: "valves", code: "ASC", brand: "ASCO", leadDays: 10, listAt: 1.86 } as const;
/** Black iron and gas cocks are bought by size, so the numbers are ours. */
const WARD = { category: "valves", code: "WRD", brand: "Ward", leadDays: 5, listAt: 2.06 } as const;
const BLUEFIN = { category: "valves", code: "BLU", brand: "Bluefin", kind: "gas ball valve", leadDays: 6, listAt: 1.98 } as const;

type ValveRow = readonly [mpn: string, size: string, cost: number, stock: OnHand, own?: Own];

const ballValves = (printed: string, names: string[], nibco: string, watts: string, rows: ValveRow[]): Sku[] =>
  rows.map(([mpn, size, cost, stock, own]) =>
    item(APOLLO, mpn, `VALVE BALL BRONZE ${size}" ${printed} 600 WOG NOT FOR POTABLE`, { size, material: "bronze" }, cost, stock, {
      aliases: names.map((name) => `${size} ${name} ball valve`),
      replaces: [["NIBCO", `${nibco} ${size}`], ["Watts", `${watts} ${size}`]],
      ...own,
    }),
  );

const fullPort = (mpn: string): Own => ({
  subs: [[`APO-${mpn}`, "upgrade", "Same size and threads with a full port, so it passes more water. The body is a little longer."]],
});

const BLACK = { material: "black iron" } as const;

export const VALVES: Sku[] = [
  ...ballValves("STD PORT NPT", ["threaded", "brass", "ips"], "T-580-70", "B6000", [
    ["70-103-01", "1/2", 11.4, [43, 26, 38], fullPort("77C-103-01")],
    ["70-104-01", "3/4", 17.2, [51, 29, 44], fullPort("77C-104-01")],
    ["70-105-01", "1", 23.8, [27, 14, 22]],
    ["70-106-01", "1-1/4", 38.6, [8, 4, 7]],
    ["70-107-01", "1-1/2", 52.3, [6, 3, 5]],
    ["70-108-01", "2", 74.9, [5, 2, 6]],
  ]),
  ...ballValves("FULL PORT NPT", ["full port"], "T-585-70", "B6080", [
    ["77C-103-01", "1/2", 14.1, [18, 9, 13]],
    ["77C-104-01", "3/4", 21.7, [22, 11, 7]],
  ]),
  ...ballValves("STD PORT SWEAT", ["sweat", "solder", "cxc"], "S-580-70", "B6001", [
    ["70-203-01", "1/2", 11.9, [31, 17, 24]],
    ["70-204-01", "3/4", 17.8, [36, 19, 28]],
  ]),
  ...shelf(NIBCO, [
    ["T-113 3/4", "gate valve", `VALVE GATE BRONZE 3/4" NPT CLASS 125 NOT FOR POTABLE`, { size: "3/4", material: "bronze" }, 34.7, [0, 0, 0],
      ["3/4 gate valve", "bronze gate valve 3/4"], {
        subs: [["APO-77C-104-01", "equivalent",
          "Full port ball valve in the same 3/4 in threads, rated higher. A quarter turn for shutoff, not for throttling."]],
      }],
    ["T-413-B 3/4", "check valve", `VALVE CHECK SWING BRONZE 3/4" NPT CLASS 125 NOT FOR POTABLE`, { size: "3/4", material: "bronze" }, 29.8, [9, 4, 11],
      ["3/4 check valve", "swing check 3/4"]],
    ["T-413-B 1", "check valve", `VALVE CHECK SWING BRONZE 1" NPT CLASS 125 NOT FOR POTABLE`, { size: "1", material: "bronze" }, 42.5, [5, 2, 6],
      ["1 inch check valve", "swing check 1"]],
  ]),
  ...shelf(ASCO, [
    ["8210G094", "solenoid valve", `VALVE SOLENOID 2 WAY NC 1/2" NPT BRASS 120V COIL`, { size: "1/2", coil: "120", material: "brass" }, 158,
      [3, 1, 2], ["1/2 solenoid valve 120v", "red hat 1/2"]],
    ["8210G095", "solenoid valve", `VALVE SOLENOID 2 WAY NC 3/4" NPT BRASS 120V COIL`, { size: "3/4", coil: "120", material: "brass" }, 187,
      [0, 0, 0], ["3/4 solenoid valve 120v", "red hat 3/4"]],
  ]),
  ...(
    [
      ["GBV050", "1/2", 7.85, [54, 33, 47]],
      ["GBV075", "3/4", 11.6, [48, 27, 41]],
    ] as ValveRow[]
  ).map(([mpn, size, cost, stock]) =>
    item(BLUEFIN, mpn, `VALVE BALL GAS BRASS ${size}" FIP X FIP LEVER HANDLE`, { size, material: "brass" }, cost, stock, {
      aliases: [`${size} gas shutoff`, `${size} gas valve shut off`, `${size} gas cock`, `${size} gas ball valve`],
    }),
  ),
  ...shelf(WARD, [
    ["BI-90-050", "black iron elbow", `ELBOW 90 BLACK IRON 1/2" NPT 150#`, { ...BLACK, size: "1/2" }, 1.12, [213, 97, 184],
      ["1/2 black 90", "1/2 black elbow"]],
    ["BI-90-075", "black iron elbow", `ELBOW 90 BLACK IRON 3/4" NPT 150#`, { ...BLACK, size: "3/4" }, 1.47, [246, 118, 207],
      ["3/4 black 90", "3/4 black elbow"]],
    ["BI-90-100", "black iron elbow", `ELBOW 90 BLACK IRON 1" NPT 150#`, { ...BLACK, size: "1" }, 2.36, [131, 58, 112],
      ["1 inch black 90", "1 black elbow"]],
    ["BI-T-075", "black iron tee", `TEE BLACK IRON 3/4" NPT 150#`, { ...BLACK, size: "3/4" }, 2.04, [142, 63, 119],
      ["3/4 black tee"]],
    ["BI-C-075", "black iron coupling", `COUPLING BLACK IRON 3/4" NPT 150#`, { ...BLACK, size: "3/4" }, 1.68, [167, 74, 138],
      ["3/4 black coupling"]],
    ["BI-N-075-4", "black iron nipple", `NIPPLE BLACK IRON 3/4" X 4" NPT`, { ...BLACK, size: "3/4", dims: "3/4x4" }, 1.29, [188, 86, 153],
      ["3/4 x 4 black nipple"]],
    ["BI-P-075-21", "black iron pipe", `PIPE BLACK IRON 3/4" X 21FT THREADED AND COUPLED SCH 40`, { ...BLACK, size: "3/4", lengthFt: 21 }, 36.8,
      [24, 0, 31], ["3/4 black pipe", "3/4 black iron pipe stick"], { pack: { qty: 21, unit: "FT", label: "21 ft length" } }],
  ]),
];
