import type { Sku } from "@/lib/types";
import { item, pad3, type Cross, type Family, type OnHand, type Own } from "./build";

const BUSS: Family = {
  code: "BUS", brand: "Bussmann", category: "fuses", kind: "fuse", leadDays: 4, listAt: 2.66,
};

interface Series {
  /** "FRN-R-30" from 30. */
  mpn: (amps: number) => string;
  /** Canonical fuse class. */
  family: string;
  volts: string;
  /** Printed after the ampere and voltage rating. */
  printed: string;
  /** The same fuse from the other two makers. */
  crosses: (amps: number) => Cross[];
  /** Counter shorthand: the number run together, and the class by name. */
  said: (amps: number) => string[];
  /** The better fuse for the same clips, when we stock one. */
  better?: (amps: number) => Own["subs"];
}

const series = (
  { mpn, family, volts, printed, crosses, said, better }: Series,
  rows: [amps: number, cost: number, stock: OnHand, own?: Own][],
): Sku[] =>
  rows.map(([amps, cost, stock, own]) =>
    item(
      BUSS,
      mpn(amps),
      `FUSE CLASS ${family} ${amps}A ${volts}V ${printed}`,
      { amps, volts, family },
      cost,
      stock,
      { aliases: said(amps), subs: better?.(amps), replaces: crosses(amps), ...own },
    ),
  );

/** Ratings where the RK1 fuse is on the shelf too. */
const RK1 = new Set([30, 60, 100]);

const FRN: Series = {
  mpn: (a) => `FRN-R-${a}`,
  family: "RK5",
  volts: "250",
  printed: "TIME DELAY FUSETRON",
  crosses: (a) => [["Littelfuse", `FLNR${pad3(a)}`], ["Mersen", `TR${a}R`]],
  said: (a) => [`frnr${a}`, `frn ${a}`, `${a} amp 250v fusetron`],
  better: (a) =>
    RK1.has(a)
      ? [[
          `BUS-LPN-RK-${a}SP`,
          "upgrade",
          `Class RK1, also time delay, in the same 250 V ${a} A clips. Clears a fault faster.`,
        ]]
      : [],
};

const FRS: Series = {
  mpn: (a) => `FRS-R-${a}`,
  family: "RK5",
  volts: "600",
  printed: "TIME DELAY FUSETRON",
  crosses: (a) => [["Littelfuse", `FLSR${pad3(a)}`], ["Mersen", `TRS${a}R`]],
  said: (a) => [`frsr${a}`, `frs ${a}`, `${a} amp 600v fusetron`],
  better: (a) =>
    RK1.has(a)
      ? [[
          `BUS-LPS-RK-${a}SP`,
          "upgrade",
          `Class RK1, also time delay, in the same 600 V ${a} A clips. Clears a fault faster.`,
        ]]
      : [],
};

const LPN: Series = {
  mpn: (a) => `LPN-RK-${a}SP`,
  family: "RK1",
  volts: "250",
  printed: "TIME DELAY LOW-PEAK",
  crosses: (a) => [["Littelfuse", `LLNRK${pad3(a)}`], ["Mersen", `A2D${a}R`]],
  said: (a) => [`lpnrk${a}`, `lpn ${a}`, `${a} amp 250v low peak`],
};

const LPS: Series = {
  mpn: (a) => `LPS-RK-${a}SP`,
  family: "RK1",
  volts: "600",
  printed: "TIME DELAY LOW-PEAK",
  crosses: (a) => [["Littelfuse", `LLSRK${pad3(a)}`], ["Mersen", `A6D${a}R`]],
  said: (a) => [`lpsrk${a}`, `lps ${a}`, `${a} amp 600v low peak`],
};

const LPJ: Series = {
  mpn: (a) => `LPJ-${a}SP`,
  family: "J",
  volts: "600",
  printed: "TIME DELAY LOW-PEAK",
  crosses: (a) => [["Littelfuse", `JTD${pad3(a)}`], ["Mersen", `AJT${a}`]],
  said: (a) => [`lpj${a}`, `lpj ${a}`, `${a} amp class j`, `${a}a j fuse`],
};

/** Ratings of LP-CC on the shelf that a KTK-R can move up to. */
const LP_CC = new Set([10, 20, 30]);

const KTK: Series = {
  mpn: (a) => `KTK-R-${a}`,
  family: "CC",
  volts: "600",
  printed: "FAST ACTING LIMITRON",
  crosses: (a) => [["Littelfuse", `KLKR${pad3(a)}`], ["Mersen", `ATMR${a}`]],
  said: (a) => [`ktkr${a}`, `ktk ${a}`, `${a} amp fast class cc`],
  better: (a) =>
    LP_CC.has(a)
      ? [[
          `BUS-LP-CC-${a}`,
          "equivalent",
          "Also Class CC and 600 V, with time delay. Keep the fast one if it protects a drive or electronics.",
        ]]
      : [],
};

const FNQ: Series = {
  mpn: (a) => `FNQ-R-${a}`,
  family: "CC",
  volts: "600",
  printed: "TIME DELAY TRON CONTROL TRANSFORMER",
  crosses: (a) => [["Littelfuse", `KLDR${pad3(a)}`], ["Mersen", `ATQR${a}`]],
  said: (a) => [`fnqr${a}`, `fnq ${a}`, `${a} amp control transformer fuse`],
};

const LPCC: Series = {
  mpn: (a) => `LP-CC-${a}`,
  family: "CC",
  volts: "600",
  printed: "TIME DELAY LOW-PEAK",
  crosses: (a) => [["Littelfuse", `CCMR${pad3(a)}`], ["Mersen", `ATDR${a}`]],
  said: (a) => [`lpcc${a}`, `lp cc ${a}`, `${a} amp time delay class cc`],
};

const FNM: Series = {
  mpn: (a) => `FNM-${a}`,
  family: "MIDGET",
  volts: "250",
  printed: "13/32 X 1-1/2 TIME DELAY FUSETRON",
  crosses: (a) => [["Littelfuse", `FLM${pad3(a)}`], ["Mersen", `TRM${a}`]],
  said: (a) => [`fnm${a}`, `${a} amp midget slow blow`],
};

const oneTime = (volts: "250" | "600"): Series => {
  const [mpn, better, littelfuse] = volts === "250" ? ["NON", "FRN-R", "NLN"] : ["NOS", "FRS-R", "NLS"];
  return {
    mpn: (a) => `${mpn}-${a}`,
    family: "K5",
    volts,
    printed: "ONE-TIME GENERAL PURPOSE",
    crosses: (a) => [["Littelfuse", `${littelfuse}${pad3(a)}`]],
    said: (a) => [`${mpn.toLowerCase()}${a}`, `${a} amp ${volts}v one time fuse`],
    better: (a) => [[
      `BUS-${better}-${a}`,
      "upgrade",
      "Fits the same clips. Adds time delay for motor loads and a 200 kA interrupting rating.",
    ]],
  };
};

/** Screw-in fuses for old panels and furnace switches. */
const plug = (amps: number, cost: number, stock: OnHand): Sku =>
  item(
    { ...BUSS, kind: "plug fuse" },
    `S-${amps}`,
    `FUSE PLUG TYPE S ${amps}A 125V TIME DELAY FUSTAT`,
    { amps, volts: "125", family: "S" },
    cost,
    stock,
    {
      aliases: [`${amps} amp fustat`, `${amps} amp type s plug fuse`, `${amps}a screw in fuse`],
      replaces: [["Littelfuse", `SOO${pad3(amps)}`]],
    },
  );

/** Blade fuses for furnace and air handler control boards. */
const blade = (amps: number, color: string, cost: number, stock: OnHand): Sku =>
  item(
    { ...BUSS, kind: "blade fuse", leadDays: 3, listAt: 3.1 },
    `ATC-${amps}`,
    `FUSE BLADE ATC ${amps}A 32VDC ${color.toUpperCase()}`,
    { amps, volts: "32", family: "ATC", color },
    cost,
    stock,
    {
      aliases: [`${amps} amp board fuse`, `${amps} amp ${color} blade fuse`, `${amps}a ato fuse`],
      replaces: [["Littelfuse", `028700${amps}`]],
    },
  );

const block = (
  mpn: string,
  family: string,
  slang: string[],
  cost: number,
  stock: OnHand,
): Sku =>
  item(
    { ...BUSS, kind: "fuse block", leadDays: 6 },
    mpn,
    `FUSE BLOCK CLASS ${family} 30A 600V 3P BOX LUG`,
    { amps: 30, poles: 3, volts: "600", family },
    cost,
    stock,
    { aliases: slang },
  );

export const FUSES: Sku[] = [
  ...series(FRN, [
    [15, 3.94, [44, 18, 23]],
    [20, 3.98, [57, 26, 31]],
    [30, 4.1, [64, 29, 12]],
    [40, 6.72, [19, 8, 4]],
    [60, 7.05, [38, 21, 13]],
    [100, 16.4, [9, 6, 0]],
    [200, 37.6, [3, 0, 2]],
  ]),
  ...series(FRS, [
    [15, 8.46, [22, 9, 14]],
    [20, 8.52, [31, 17, 18]],
    [30, 8.75, [0, 0, 0]],
    [40, 13.9, [12, 0, 5]],
    [60, 14.6, [23, 11, 9]],
    [100, 29.8, [8, 3, 6]],
    [200, 61.5, [3, 1, 0]],
  ]),
  ...series(LPN, [
    [30, 7.85, [18, 6, 4]],
    [60, 13.7, [7, 3, 0]],
    [100, 30.2, [3, 0, 0]],
  ]),
  ...series(LPS, [
    [30, 14.35, [27, 12, 16]],
    [60, 24.1, [14, 5, 3]],
    [100, 49.4, [6, 0, 2]],
  ]),
  ...series(LPJ, [
    [15, 13.05, [16, 21, 3]],
    [20, 13.1, [19, 24, 6]],
    [30, 13.4, [36, 41, 9]],
    [60, 22.9, [15, 18, 2]],
    [100, 45.3, [6, 9, 0]],
    [200, 88.6, [0, 0, 0]],
  ]),
  ...series(KTK, [
    [5, 7.3, [21, 7, 4]],
    [10, 7.3, [33, 19, 11]],
    [20, 7.45, [0, 0, 0]],
    [30, 7.6, [26, 12, 8]],
  ]),
  ...series(FNQ, [
    [2, 9.6, [11, 5, 0]],
    [5, 9.6, [17, 8, 3]],
    [10, 9.75, [0, 0, 0], {
      subs: [[
        "BUS-LP-CC-10",
        "equivalent",
        "Also a Class CC 10 A time delay fuse. Confirm it holds the transformer inrush.",
      ]],
    }],
  ]),
  ...series(LPCC, [
    [10, 10.85, [13, 9, 2]],
    [15, 10.85, [18, 7, 5]],
    [20, 11.05, [12, 4, 0]],
    [30, 11.3, [22, 13, 7]],
  ]),
  ...series(FNM, [
    [5, 3.62, [16, 0, 8]],
    [10, 3.62, [24, 13, 9]],
  ]),
  ...series(oneTime("250"), [
    [30, 2.85, [41, 15, 28]],
    [60, 4.7, [17, 6, 11]],
  ]),
  ...series(oneTime("600"), [[30, 7.9, [5, 0, 3]]]),
  plug(15, 3.15, [46, 14, 39]),
  plug(20, 3.15, [38, 11, 33]),
  item({ ...BUSS, kind: "glass fuse", leadDays: 3 }, "AGC-5", "FUSE GLASS 5A 250V FAST ACTING 1/4 X 1-1/4",
    { amps: 5, volts: "250", family: "AGC" }, 0.84, [67, 23, 31], {
      aliases: ["5 amp glass fuse", "agc5"], replaces: [["Littelfuse", "0312005"]],
    }),
  item({ ...BUSS, kind: "glass fuse", leadDays: 3 }, "MDL-3", "FUSE GLASS 3A 250V SLOW BLOW 1/4 X 1-1/4",
    { amps: 3, volts: "250", family: "MDL" }, 1.96, [26, 9, 12], {
      aliases: ["3 amp slow blow glass fuse", "mdl3"], replaces: [["Littelfuse", "0313003"]],
    }),
  blade(3, "violet", 0.38, [118, 64, 53]),
  blade(5, "tan", 0.36, [134, 71, 48]),
  block("JM60030-3CR", "J", ["class j fuse block 30a", "30 amp 3 pole j block"], 41.7, [4, 2, 0]),
  block("RM60030-3CR", "R", ["class r fuse block 30a", "30 amp 3 pole r block"], 38.2, [3, 0, 1]),
];
