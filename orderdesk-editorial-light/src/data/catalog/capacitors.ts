import type { Sku } from "@/lib/types";
import { item, shelf, type Cross, type Family, type OnHand, type Own, type Sub } from "./build";

/**
 * Packard Titan Pro. TRC is round, TOC is oval, D means dual, and F means the
 * can is rated for 440 V as well as 370 V.
 */
const TITAN: Family = {
  category: "capacitors", code: "PKD", brand: "Packard", kind: "run capacitor", leadDays: 3, listAt: 2.62,
};

type Can = readonly [mfd: string, cost: number, stock: OnHand, replaces?: Cross[], own?: Own];

const dual = (mfd: string): boolean => mfd.includes("/");

/** "45/5" as "455", "35/7.5" as "3575": how the number is printed on the can. */
const printed = (mfd: string): string => (dual(mfd) ? mfd.replace(/[/.]/g, "") : mfd);

const cans = (shape: "round" | "oval", volts: "440" | "370", rows: Can[]): Sku[] =>
  rows.map(([mfd, cost, stock, replaces = [], own]) => {
    const prefix = `T${shape === "round" ? "R" : "O"}C${volts === "440" ? "F" : ""}${dual(mfd) ? "D" : ""}`;
    const rating = volts === "440" ? "440/370V" : "370V";
    return item(
      TITAN,
      `${prefix}${printed(mfd)}`,
      `CAPACITOR RUN ${dual(mfd) ? "DUAL " : ""}${mfd} MFD ${rating} ${shape.toUpperCase()}`,
      { mfd, volts, shape },
      cost,
      stock,
      { aliases: said(mfd, shape, volts), replaces, ...own },
    );
  });

const said = (mfd: string, shape: "round" | "oval", volts: "440" | "370"): string[] => {
  const plus = mfd.replace("/", "+");
  return [
    `${mfd} ${shape} ${volts} cap`,
    ...(dual(mfd) ? [`${plus} ${shape} dual cap ${volts}`] : [`${mfd} mfd ${shape} ${volts}`]),
  ];
};

const toOval = (id: string): Sub =>
  [id, "equivalent", "Same mfd and 440 V rating in an oval can. The strap or bracket may need to change."];
const toRound = (id: string): Sub =>
  [id, "equivalent", "Same mfd and 440 V rating in a round can. Check the bracket and the height."];
const to440 = (id: string): Sub =>
  [id, "upgrade", "Same mfd and shape rated 440 V. A higher voltage rating is always safe on a 370 V circuit."];

const START = { category: "capacitors", code: "PKD", brand: "Packard", leadDays: 4, listAt: 2.5 } as const;
const SUPCO = { category: "capacitors", code: "SUP", brand: "Supco", leadDays: 4, listAt: 2.4 } as const;

export const CAPACITORS: Sku[] = [
  ...cans("round", "440", [
    ["30/5", 7.35, [34, 21, 18], [["Genteq", "C4305R"], ["Supco", "CD30+5X440R"]]],
    ["35/5", 7.62, [86, 49, 41], [["Genteq", "C4355R"], ["Supco", "CD35+5X440R"]], { subs: [toOval("PKD-TOCFD355")] }],
    ["40/5", 7.95, [93, 57, 44], [["Genteq", "C4405R"], ["Supco", "CD40+5X440R"]], { subs: [toOval("PKD-TOCFD405")] }],
    ["45/5", 8.24, [147, 88, 63], [["Genteq", "C4455R"], ["MARS", "12788"], ["Supco", "CD45+5X440R"]], {
      subs: [toOval("PKD-TOCFD455")],
    }],
    ["50/5", 8.86, [41, 26, 0], [["Genteq", "C4505R"], ["Supco", "CD50+5X440R"]], { subs: [toOval("PKD-TOCFD505")] }],
    ["55/5", 9.42, [38, 24, 17], [["Genteq", "C4555R"], ["MARS", "14292"], ["Supco", "CD55+5X440R"]]],
    ["60/5", 9.98, [47, 29, 22], [["Genteq", "C4605R"], ["Supco", "CD60+5X440R"]]],
    ["70/5", 11.6, [19, 11, 7], [["Supco", "CD70+5X440R"]]],
    ["80/5", 12.9, [16, 9, 6], [["Genteq", "C4805R"], ["Supco", "CD80+5X440R"]]],
    ["35/7.5", 8.35, [0, 0, 0], [["Supco", "CD35+7.5X440R"]]],
    ["45/7.5", 9.35, [22, 13, 9], [["Supco", "CD45+7.5X440R"]]],
  ]),
  ...cans("oval", "440", [
    ["35/5", 8.48, [27, 16, 11], [["Supco", "CD35+5X440"]], { subs: [toRound("PKD-TRCFD355")] }],
    ["40/5", 8.87, [0, 0, 0], [["MARS", "12086"], ["Supco", "CD40+5X440"]], { subs: [toRound("PKD-TRCFD405")] }],
    ["45/5", 9.16, [31, 18, 12], [["MARS", "12190"], ["Supco", "CD45+5X440"]], { subs: [toRound("PKD-TRCFD455")] }],
    ["50/5", 9.74, [9, 6, 4], [["Genteq", "C4505L"], ["Supco", "CD50+5X440"]], { subs: [toRound("PKD-TRCFD505")] }],
    ["3", 3.28, [42, 19, 16], [["MARS", "12027"], ["Supco", "CR3X440"]]],
    ["4", 3.34, [51, 28, 23], [["MARS", "12028"], ["Supco", "CR4X440"]]],
    ["5", 3.41, [128, 74, 59], [["MARS", "12029"], ["Supco", "CR5X440"]]],
    ["6", 3.62, [33, 17, 14], [["MARS", "12030"], ["Supco", "CR6X440"]]],
    ["7.5", 3.79, [104, 61, 46], [["MARS", "12031"], ["Supco", "CR7.5X440"]]],
    ["10", 4.12, [89, 52, 38], [["MARS", "12032"], ["Supco", "CR10X440"]]],
    ["12.5", 4.86, [18, 11, 7], [["MARS", "12033"], ["Supco", "CR12.5X440"]]],
    ["15", 5.27, [36, 22, 13], [["Supco", "CR15X440"]]],
    ["20", 5.94, [14, 0, 6], [["Supco", "CR20X440"]]],
  ]),
  ...cans("round", "440", [
    ["25", 5.88, [23, 14, 9], [["MARS", "12240"], ["Supco", "CR25X440R"]]],
    ["30", 6.12, [31, 18, 12], [["Supco", "CR30X440R"]]],
    ["35", 6.41, [44, 26, 17], [["Supco", "CR35X440R"]]],
    ["40", 6.73, [39, 21, 15], [["Supco", "CR40X440R"]]],
    ["45", 7.02, [35, 19, 0], [["Supco", "CR45X440R"]]],
    ["50", 7.48, [21, 13, 8], [["Supco", "CR50X440R"]]],
    ["60", 8.37, [17, 9, 5], [["Supco", "CR60X440R"]]],
    ["70", 9.55, [0, 0, 0], [["Supco", "CR70X440R"]]],
    ["80", 10.8, [11, 7, 4], [["Supco", "CR80X440R"]]],
  ]),
  ...cans("oval", "370", [
    ["5", 2.96, [26, 9, 12], [["MARS", "12005"]], { subs: [to440("PKD-TOCF5")] }],
    ["7.5", 3.31, [19, 7, 0], [["MARS", "12007"]], { subs: [to440("PKD-TOCF7.5")] }],
  ]),
  ...cans("round", "370", [
    ["35/5", 6.94, [0, 0, 0], [["Genteq", "C3355R"]], { subs: [to440("PKD-TRCFD355")] }],
    ["45/5", 7.48, [6, 4, 0], [["Genteq", "C3455R"]], { subs: [to440("PKD-TRCFD455")] }],
  ]),
  ...shelf(START, [
    ["PTMJ88", "start capacitor", "CAPACITOR START 88-108 MFD 220-250V ROUND PLASTIC",
      { mfd: "88-108", volts: "250", shape: "round" }, 6.15, [16, 9, 7], ["88-108 start cap 250v", "88 108 start capacitor"], {
        subs: [["PKD-PRMJ88", "upgrade", "Same 88 to 108 mfd rated 330 V instead of 250."]],
      }],
    ["PRMJ88", "start capacitor", "CAPACITOR START 88-108 MFD 330V ROUND PLASTIC",
      { mfd: "88-108", volts: "330", shape: "round" }, 8.4, [13, 8, 5], ["88-108 start cap 330v", "88 108 start capacitor 330"]],
  ]),
  ...shelf(SUPCO, [
    ["SPP6", "hard start kit", "HARD START KIT 2 WIRE 1/2-10HP 90-277VAC 500% TORQUE", {}, 13.9, [58, 36, 27],
      ["hard start kit", "kick start", "compressor hard start"]],
    ["SPP5", "hard start kit", "HARD START KIT 2 WIRE 1/2-10HP 90-277VAC 300% TORQUE", {}, 12.6, [14, 8, 0],
      ["300 percent hard start"], {
        subs: [["SUP-SPP6", "upgrade", "Same two-wire hookup, horsepower and voltage range with more starting torque."]],
      }],
  ]),
  ...shelf({ ...START, code: "CSR", brand: "5-2-1" }, [
    ["CSRU1", "hard start kit", "HARD START KIT POTENTIAL RELAY AND CAPACITOR 1-3 TON 208-230V", { volts: "230" }, 24.8, [9, 6, 4],
      ["521 hard start", "3 wire hard start", "compressor saver"]],
  ]),
];
